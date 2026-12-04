<?php

namespace App\Services;

use App\Jobs\SyncBitrixTaskDetailsJob;
use App\Models\BitrixCustomer;
use App\Models\BitrixProject;
use App\Models\BitrixTask;
use App\Models\BitrixUser;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use InvalidArgumentException;
use RuntimeException;

class BitrixSyncService
{
    public const SYNC_STATUS_CACHE_KEY = 'bitrix_sync_all_status';
    protected const UPSERT_CHUNK_SIZE = 500;

    public function __construct(protected BitrixService $bitrixService)
    {
    }

    /**
     * Đồng bộ dữ liệu từ Bitrix24 (mặc định chỉ đồng bộ dữ liệu mới có ID lớn hơn trong DB).
     */
    public function syncAll(bool $onlyChangedDetails = true, ?callable $stageCallback = null, bool $onlyNew = true): array
    {
        $this->ensureConfigured();

        $modeLabel = $onlyNew ? ' mới' : '';

        if ($stageCallback) {
            $stageCallback('users', "Đang đồng bộ nhân viên{$modeLabel} từ Bitrix24...");
        }
        $usersCount = $this->syncUsers($onlyNew);

        if ($stageCallback) {
            $stageCallback('customers', "Đang đồng bộ khách hàng{$modeLabel} từ Bitrix24...");
        }
        $customersCount = $this->syncCustomers(null, $onlyNew);

        if ($stageCallback) {
            $stageCallback('projects', "Đang đồng bộ dự án{$modeLabel} từ Bitrix24...");
        }
        $projectsCount = $this->syncProjects(null, $onlyNew);

        if ($stageCallback) {
            $stageCallback('tasks', "Đang đồng bộ tác vụ{$modeLabel} từ Bitrix24...");
        }
        $taskStats = $this->syncTasks(null, [], null, $onlyChangedDetails, $onlyNew);
        $this->updateMissingProjectEndDates();

        return [
            'users' => $usersCount,
            'customers' => $customersCount,
            'projects' => $projectsCount,
            'tasks' => $taskStats['tasks'],
            'queued_details' => $taskStats['queued_details'],
            'only_new' => $onlyNew,
        ];
    }

    /**
     * Đồng bộ danh sách tác vụ của một dự án cụ thể từ Bitrix24.
     */
    public function syncProjectTasks(BitrixProject $project): array
    {
        $this->ensureConfigured();

        if (empty($project->bitrix_id)) {
            throw new InvalidArgumentException('Dự án này chưa có mã Bitrix ID để đồng bộ.');
        }

        $taskStats = $this->syncTasks(
            null,
            ['GROUP_ID' => $project->bitrix_id],
            $project->id,
            true
        );

        $this->updateMissingProjectEndDates($project->id);

        return $taskStats;
    }

    public function syncUsers(bool $onlyNew = false): int
    {
        $this->ensureConfigured();

        $minId = $onlyNew ? $this->getMaxBitrixId('bitrix_users') : null;
        $filter = $minId !== null ? ['>ID' => $minId] : [];
        $users = $this->bitrixService->getUsers(null, $filter);
        $this->throwIfApiFailed();
        $users = $this->filterNewItems($users, 'ID', $minId);

        $now = now()->format('Y-m-d H:i:s');
        $rows = [];
        foreach ($users as $user) {
            $rows[] = [
                'bitrix_id' => (string) $user['ID'],
                'name' => trim(($user['NAME'] ?? '') . ' ' . ($user['LAST_NAME'] ?? '')),
                'email' => $user['EMAIL'] ?? null,
                'position' => $user['WORK_POSITION'] ?? null,
                'raw_data' => json_encode($user),
                'created_at' => $now,
                'updated_at' => $now,
            ];
        }

        foreach (array_chunk($rows, self::UPSERT_CHUNK_SIZE) as $chunk) {
            BitrixUser::upsert($chunk, ['bitrix_id'], ['name', 'email', 'position', 'raw_data', 'updated_at']);
        }

        return count($users);
    }

    public function syncCustomers(?callable $progressCallback = null, bool $onlyNew = false): int
    {
        $this->ensureConfigured();

        $minId = $onlyNew ? $this->getMaxBitrixId('bitrix_customers') : null;
        $filter = $minId !== null ? ['>ID' => $minId] : [];
        $customers = $this->bitrixService->getCustomers($progressCallback, $filter);
        $this->throwIfApiFailed();
        $customers = $this->filterNewItems($customers, 'ID', $minId);

        $now = now()->format('Y-m-d H:i:s');
        $rows = [];
        foreach ($customers as $customer) {
            $rows[] = [
                'bitrix_id' => (string) $customer['ID'],
                'type' => 'contact',
                'name' => trim(($customer['NAME'] ?? '') . ' ' . ($customer['LAST_NAME'] ?? '')),
                'phone' => $customer['PHONE'][0]['VALUE'] ?? null,
                'email' => $customer['EMAIL'][0]['VALUE'] ?? null,
                'raw_data' => json_encode($customer),
                'created_at' => $now,
                'updated_at' => $now,
            ];
        }

        foreach (array_chunk($rows, self::UPSERT_CHUNK_SIZE) as $chunk) {
            BitrixCustomer::upsert($chunk, ['bitrix_id'], ['type', 'name', 'phone', 'email', 'raw_data', 'updated_at']);
        }

        return count($customers);
    }

    public function syncProjects(?callable $progressCallback = null, bool $onlyNew = false): int
    {
        $this->ensureConfigured();

        $minId = $onlyNew ? $this->getMaxBitrixId('bitrix_projects') : null;
        $filter = $minId !== null ? ['>ID' => $minId] : [];
        $projects = $this->bitrixService->getProjects($progressCallback, $filter);
        $this->throwIfApiFailed();
        $projects = $this->filterNewItems($projects, 'ID', $minId);

        $now = now()->format('Y-m-d H:i:s');
        $rows = [];
        foreach ($projects as $project) {
            $startDate = $this->formatDate($project['PROJECT_DATE_START'] ?? ($project['DATE_CREATE'] ?? null));
            $endDate = $this->formatDate($project['PROJECT_DATE_FINISH'] ?? null);

            $rows[] = [
                'bitrix_id' => (string) $project['ID'],
                'name' => $project['NAME'] ?? null,
                'description' => $project['DESCRIPTION'] ?? null,
                'start_date' => $startDate,
                'end_date' => $endDate,
                'raw_data' => json_encode($project),
                'created_at' => $now,
                'updated_at' => $now,
            ];
        }

        foreach (array_chunk($rows, self::UPSERT_CHUNK_SIZE) as $chunk) {
            BitrixProject::upsert($chunk, ['bitrix_id'], ['name', 'description', 'start_date', 'end_date', 'raw_data', 'updated_at']);
        }

        return count($projects);
    }

    public function syncTasks(
        ?callable $progressCallback = null,
        array $filter = [],
        ?int $forcedProjectId = null,
        bool $onlyChangedDetails = true,
        bool $onlyNew = false
    ): array {
        $this->ensureConfigured();

        $minId = $onlyNew ? $this->getMaxBitrixId('bitrix_tasks') : null;
        if ($minId !== null && !isset($filter['>ID'])) {
            $filter['>ID'] = $minId;
        }

        $tasks = $this->bitrixService->getTasks($progressCallback, $filter);
        $this->throwIfApiFailed();
        $tasks = $this->filterNewItems($tasks, 'id', $minId);

        $projectMap = $forcedProjectId === null
            ? BitrixProject::pluck('id', 'bitrix_id')->all()
            : [];

        $shouldQueueDetails = config('queue.default') !== 'sync';
        $queuedDetailsCount = 0;
        $now = now()->format('Y-m-d H:i:s');

        foreach (array_chunk($tasks, self::UPSERT_CHUNK_SIZE) as $chunk) {
            $chunkBitrixIds = array_map(fn ($t) => (string) $t['id'], $chunk);
            $existingActivities = DB::table('bitrix_tasks')
                ->whereIn('bitrix_id', $chunkBitrixIds)
                ->pluck('activity_date', 'bitrix_id')
                ->all();

            $rows = [];
            $candidateDetailIds = [];

            foreach ($chunk as $task) {
                $bitrixId = (string) $task['id'];
                $localProjectId = $forcedProjectId;
                if ($localProjectId === null && !empty($task['groupId'])) {
                    $localProjectId = $projectMap[$task['groupId']] ?? null;
                }

                $activityRaw = !empty($task['activityDate'])
                    ? $task['activityDate']
                    : ($task['changedDate'] ?? null);
                $formattedActivity = $this->formatDate($activityRaw);

                $rows[] = [
                    'bitrix_id' => $bitrixId,
                    'project_id' => $localProjectId,
                    'title' => $task['title'] ?? null,
                    'description' => $task['description'] ?? null,
                    'status' => $task['status'] ?? null,
                    'created_by' => $task['createdBy'] ?? null,
                    'responsible_id' => $task['responsibleId'] ?? null,
                    'deadline' => $this->formatDate($task['deadline'] ?? null),
                    'activity_date' => $formattedActivity,
                    'new_comments_count' => (int) ($task['newCommentsCount'] ?? 0),
                    'raw_data' => json_encode($task),
                    'created_at' => $now,
                    'updated_at' => $now,
                ];

                if ($shouldQueueDetails) {
                    $isNew = !array_key_exists($bitrixId, $existingActivities);
                    $activityChanged = !$isNew && $existingActivities[$bitrixId] !== $formattedActivity;
                    if (!$onlyChangedDetails || $isNew || $activityChanged) {
                        $candidateDetailIds[] = $bitrixId;
                    }
                }
            }

            BitrixTask::upsert(
                $rows,
                ['bitrix_id'],
                [
                    'project_id',
                    'title',
                    'description',
                    'status',
                    'created_by',
                    'responsible_id',
                    'deadline',
                    'activity_date',
                    'new_comments_count',
                    'raw_data',
                    'updated_at',
                ]
            );

            if ($shouldQueueDetails && !empty($candidateDetailIds)) {
                $localIds = DB::table('bitrix_tasks')
                    ->whereIn('bitrix_id', $candidateDetailIds)
                    ->pluck('id', 'bitrix_id');

                foreach ($localIds as $bitrixId => $localId) {
                    SyncBitrixTaskDetailsJob::dispatch($localId, $bitrixId);
                    $queuedDetailsCount++;
                }
            }
        }

        return [
            'tasks' => count($tasks),
            'queued_details' => $queuedDetailsCount,
        ];
    }

    /**
     * Cập nhật ngày kết thúc dự án từ hạn chót của các tác vụ nếu dự án chưa có ngày kết thúc riêng.
     */
    public function updateMissingProjectEndDates(?int $onlyProjectId = null): void
    {
        $query = BitrixTask::whereNotNull('project_id')
            ->whereNotNull('deadline')
            ->selectRaw('project_id, MAX(deadline) as max_deadline')
            ->groupBy('project_id');

        if ($onlyProjectId !== null) {
            $query->where('project_id', $onlyProjectId);
        }

        $maxDeadlines = $query->pluck('max_deadline', 'project_id');
        if ($maxDeadlines->isEmpty()) {
            return;
        }

        $projects = BitrixProject::whereNull('end_date')
            ->whereIn('id', $maxDeadlines->keys())
            ->get(['id', 'end_date']);

        foreach ($projects as $project) {
            $project->update(['end_date' => $maxDeadlines[$project->id]]);
        }
    }

    public function getSyncStatus(): array
    {
        return Cache::get(self::SYNC_STATUS_CACHE_KEY, [
            'status' => 'idle',
            'stage' => null,
            'message' => null,
            'summary' => null,
            'updated_at' => null,
        ]);
    }

    public function updateSyncStatus(string $status, ?string $stage, ?string $message, ?array $summary = null): void
    {
        Cache::put(self::SYNC_STATUS_CACHE_KEY, [
            'status' => $status,
            'stage' => $stage,
            'message' => $message,
            'summary' => $summary,
            'updated_at' => now()->toIso8601String(),
        ], now()->addHours(2));
    }

    protected function ensureConfigured(): void
    {
        if (!$this->bitrixService->isConfigured()) {
            throw new InvalidArgumentException('Chưa cấu hình Bitrix Inbound Webhook URL (BITRIX_INBOUND_WEBHOOK_URL).');
        }
    }

    protected function throwIfApiFailed(): void
    {
        $error = $this->bitrixService->getLastError();
        if ($error !== null) {
            throw new RuntimeException($error);
        }
    }

    protected function getMaxBitrixId(string $table): ?int
    {
        $driver = DB::connection()->getDriverName();

        if ($driver === 'sqlite') {
            $max = DB::table($table)
                ->selectRaw('MAX(CAST(bitrix_id AS INTEGER)) as max_id')
                ->value('max_id');
        } elseif (in_array($driver, ['mysql', 'mariadb'], true)) {
            $max = DB::table($table)
                ->whereRaw("bitrix_id REGEXP '^[0-9]+$'")
                ->selectRaw('MAX(CAST(bitrix_id AS UNSIGNED)) as max_id')
                ->value('max_id');
        } else {
            $max = DB::table($table)
                ->pluck('bitrix_id')
                ->filter(fn ($id) => ctype_digit((string) $id))
                ->map(fn ($id) => (int) $id)
                ->max();
        }

        return ($max !== null && (int) $max > 0) ? (int) $max : null;
    }

    protected function filterNewItems(array $items, string $idKey, ?int $minId): array
    {
        if ($minId === null) {
            return $items;
        }

        return array_values(array_filter(
            $items,
            fn ($item) => (int) ($item[$idKey] ?? 0) > $minId
        ));
    }

    protected function formatDate(?string $date): ?string
    {
        if (empty($date)) {
            return null;
        }

        $timestamp = strtotime($date);
        return $timestamp !== false ? date('Y-m-d H:i:s', $timestamp) : null;
    }
}
