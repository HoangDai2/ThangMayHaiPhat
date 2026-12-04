<?php

namespace App\Console\Commands;

use App\Services\BitrixSyncService;
use Illuminate\Console\Command;

class SyncBitrixData extends Command
{
    protected $signature = 'bitrix:sync-all
        {--track : Cập nhật tiến trình vào Cache cho giao diện quản trị}
        {--only-changed : Chỉ đẩy job đồng bộ chi tiết cho tác vụ mới hoặc thay đổi}
        {--full : Đồng bộ lại toàn bộ dữ liệu thay vì chỉ dữ liệu mới}';

    protected $description = 'Kéo và đồng bộ dữ liệu từ Bitrix24 (Users, Projects, Tasks, Comments)';

    public function handle(BitrixSyncService $syncService): int
    {
        $track = (bool) $this->option('track');
        $onlyChanged = (bool) $this->option('only-changed');
        $onlyNew = !(bool) $this->option('full');

        if ($track) {
            $syncService->updateSyncStatus(
                'running',
                'init',
                $onlyNew ? 'Đang bắt đầu đồng bộ dữ liệu mới từ Bitrix24...' : 'Đang bắt đầu đồng bộ toàn bộ dữ liệu từ Bitrix24...'
            );
        }

        try {
            if ($track) {
                $summary = $syncService->syncAll($onlyChanged, function (string $stage, string $message) use ($syncService) {
                    $syncService->updateSyncStatus('running', $stage, $message);
                }, $onlyNew);

                $syncService->updateSyncStatus(
                    'completed',
                    'done',
                    $onlyNew ? 'Đồng bộ dữ liệu mới từ Bitrix24 thành công.' : 'Đồng bộ dữ liệu từ Bitrix24 thành công.',
                    $summary
                );

                return 0;
            }

            $this->info($onlyNew ? 'Bắt đầu quá trình đồng bộ dữ liệu mới từ Bitrix24...' : 'Bắt đầu quá trình đồng bộ dữ liệu từ Bitrix24...');

            $this->info('Đang kéo thông tin Nhân viên (Users)...');
            $usersCount = $syncService->syncUsers($onlyNew);
            $this->info("Đã đồng bộ {$usersCount} nhân viên.");

            $this->info('Đang kéo thông tin Khách hàng (Contacts) từ API...');
            $customersCount = $syncService->syncCustomers(function ($page, $count, $totalLoaded, $total) {
                $this->info("   -> API Trang {$page}: Đã tải {$totalLoaded}" . ($total ? "/{$total}" : '') . ' khách hàng');
            }, $onlyNew);
            $this->info("Đã đồng bộ {$customersCount} khách hàng.");

            $this->info('Đang kéo thông tin Dự án (Workgroups) từ API...');
            $projectsCount = $syncService->syncProjects(function ($page, $count, $totalLoaded, $total) {
                $this->info("   -> API Trang {$page}: Đã tải {$totalLoaded}" . ($total ? "/{$total}" : '') . ' dự án');
            }, $onlyNew);
            $this->info("Đã đồng bộ {$projectsCount} dự án.");

            $this->info('Đang kéo thông tin Tác vụ (Tasks) từ API...');
            $taskStats = $syncService->syncTasks(function ($page, $count, $totalLoaded, $total) {
                $this->info("   -> API Trang {$page}: Đã tải {$totalLoaded}" . ($total ? "/{$total}" : '') . ' tác vụ');
            }, [], null, $onlyChanged, $onlyNew);
            $this->info("Đã đồng bộ {$taskStats['tasks']} tác vụ (đã đẩy {$taskStats['queued_details']} job chi tiết).");

            $syncService->updateMissingProjectEndDates();

            $this->info('Đồng bộ hoàn tất! Xin vui lòng chạy `php artisan queue:work` để hệ thống tải ảnh và comment ẩn dưới nền.');
            return 0;
        } catch (\Throwable $e) {
            if ($track) {
                $syncService->updateSyncStatus('failed', 'error', $e->getMessage());
            }
            $this->error('Đồng bộ thất bại: ' . $e->getMessage());
            return 1;
        }
    }
}
