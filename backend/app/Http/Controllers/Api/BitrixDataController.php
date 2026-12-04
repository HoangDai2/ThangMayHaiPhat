<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Jobs\SyncBitrixTaskDetailsJob;
use App\Models\BitrixCustomer;
use App\Models\BitrixProject;
use App\Models\BitrixTask;
use App\Models\BitrixUser;
use App\Services\BitrixService;
use App\Services\BitrixSyncService;
use Illuminate\Http\Request;
use InvalidArgumentException;
use RuntimeException;

class BitrixDataController extends Controller
{
    /**
     * Lấy danh sách Dự án từ Bitrix
     */
    public function getProjects(Request $request)
    {
        $query = BitrixProject::with('customer')->orderBy('id', 'desc');

        if ($request->filled('search')) {
            $query->where('name', 'like', '%' . $request->search . '%');
        }

        $projects = $query->paginate(20);

        $response = $projects->toArray();
        $response['total_projects_count'] = BitrixProject::count();
        $response['total_tasks_count'] = BitrixTask::count();

        return response()->json($response);
    }

    /**
     * Lấy danh sách Tác vụ (hỗ trợ lọc theo Dự án)
     */
    public function getTasks(Request $request)
    {
        $query = BitrixTask::with(['project.customer', 'creator', 'responsible'])
            ->withCount(['comments', 'files']);

        if ($request->filled('project_id')) {
            $query->where('project_id', $request->project_id);
        }

        $perPage = max(1, min(100, (int) $request->get('per_page', 50)));
        $tasks = $query->orderBy('deadline', 'desc')->paginate($perPage);

        $this->preloadCrmCustomersForTasks($tasks->getCollection());

        return response()->json($tasks);
    }

    /**
     * Lấy chi tiết Tác vụ (kèm Comments và Files)
     */
    public function getTaskDetails($id)
    {
        $relations = [
            'project.customer',
            'comments' => function ($q) {
                $q->orderBy('created_at', 'asc')->with('files');
            },
            'files',
            'creator',
            'responsible',
        ];

        $task = BitrixTask::with($relations)->findOrFail($id);
        $forceSync = request()->boolean('force_sync');

        if ($forceSync || ($task->details_synced_at === null && $task->comments->isEmpty())) {
            try {
                (new SyncBitrixTaskDetailsJob($task->id, $task->bitrix_id))->handle(app(BitrixService::class));
                $task->refresh();
                $task->load($relations);
            } catch (\Exception $e) {
                \Log::warning("Could not sync details on-demand for task {$task->bitrix_id}: " . $e->getMessage());
            }
        }

        // Auto-link project customer if null but task has ufCrmTask
        if ($task->project && !$task->project->customer_id) {
            $contactBitrixId = $task->extractCrmContactBitrixId();
            if ($contactBitrixId !== null) {
                $contact = BitrixCustomer::where('bitrix_id', $contactBitrixId)->first();
                if ($contact) {
                    $task->project->update(['customer_id' => $contact->id]);
                    $task->project->setRelation('customer', $contact);
                    $task->setResolvedCustomer($contact);
                }
            }
        }

        // Auto-match unassigned task files when exact number of "đã thêm một tập tin" comments exist
        $unassignedFiles = $task->files->whereNull('comment_id')->values();
        if ($unassignedFiles->count() > 0) {
            $fileComments = $task->comments->filter(function ($c) {
                return str_contains((string) $c->post_message, 'thêm một tập tin') && $c->files->isEmpty();
            })->values();

            if ($unassignedFiles->count() === $fileComments->count()) {
                foreach ($unassignedFiles as $idx => $file) {
                    $file->update(['comment_id' => $fileComments[$idx]->id]);
                }
                $task->load([
                    'comments' => function ($q) {
                        $q->orderBy('created_at', 'asc')->with('files');
                    },
                    'files',
                ]);
            }
        }

        return response()->json($task);
    }

    /**
     * Lấy danh sách Nhân viên
     */
    public function getUsers()
    {
        return response()->json(BitrixUser::orderBy('name', 'asc')->get());
    }

    /**
     * Lấy danh sách Khách hàng
     */
    public function getCustomers()
    {
        return response()->json(BitrixCustomer::orderBy('name', 'asc')->get());
    }

    /**
     * Kéo và đồng bộ toàn bộ dữ liệu từ Bitrix24 (chạy nền trên web UI để tránh block server)
     */
    public function syncAll(Request $request, BitrixService $bitrixService, BitrixSyncService $syncService)
    {
        if (!$bitrixService->isConfigured()) {
            return response()->json([
                'status' => 'error',
                'message' => 'Chưa cấu hình Bitrix Inbound Webhook URL (BITRIX_INBOUND_WEBHOOK_URL).',
            ], 422);
        }

        $onlyNew = !$request->boolean('full');

        // Cho phép chạy đồng bộ trực tiếp trong unit test hoặc khi truyền sync_now=1
        if (app()->runningUnitTests() || $request->boolean('sync_now')) {
            if (function_exists('set_time_limit')) {
                @set_time_limit(300);
            }

            try {
                $summary = $syncService->syncAll(true, null, $onlyNew);

                return response()->json([
                    'status' => 'success',
                    'message' => $onlyNew
                        ? 'Đồng bộ dữ liệu mới từ Bitrix24 thành công.'
                        : 'Đồng bộ dữ liệu từ Bitrix24 thành công.',
                    'summary' => $summary,
                ]);
            } catch (InvalidArgumentException $e) {
                return response()->json(['status' => 'error', 'message' => $e->getMessage()], 422);
            } catch (RuntimeException $e) {
                return response()->json(['status' => 'error', 'message' => $e->getMessage()], 502);
            } catch (\Throwable $e) {
                \Log::error('Bitrix syncAll failed: ' . $e->getMessage(), ['exception' => $e]);
                return response()->json([
                    'status' => 'error',
                    'message' => 'Đồng bộ dữ liệu từ Bitrix24 thất bại: ' . $e->getMessage(),
                ], 500);
            }
        }

        $currentStatus = $syncService->getSyncStatus();
        if (($currentStatus['status'] ?? 'idle') === 'running') {
            $updatedAt = !empty($currentStatus['updated_at']) ? strtotime($currentStatus['updated_at']) : 0;
            if ($updatedAt && (time() - $updatedAt) < 600) {
                return response()->json([
                    'status' => 'running',
                    'message' => $currentStatus['message'] ?? 'Đang có tiến trình đồng bộ Bitrix24 chạy dưới nền.',
                    'sync_status' => $currentStatus,
                ], 202);
            }
        }

        $syncService->updateSyncStatus(
            'running',
            'init',
            $onlyNew
                ? 'Đang khởi chạy tiến trình đồng bộ dữ liệu mới Bitrix24 dưới nền...'
                : 'Đang khởi chạy tiến trình đồng bộ Bitrix24 dưới nền...'
        );
        $this->spawnBackgroundSyncAll($onlyNew);

        return response()->json([
            'status' => 'running',
            'message' => $onlyNew
                ? 'Đã khởi chạy đồng bộ dữ liệu mới Bitrix24 dưới nền.'
                : 'Đã khởi chạy đồng bộ toàn bộ dữ liệu Bitrix24 dưới nền.',
            'sync_status' => $syncService->getSyncStatus(),
        ], 202);
    }

    /**
     * Trả về trạng thái đồng bộ toàn hệ thống
     */
    public function getSyncStatus(BitrixSyncService $syncService)
    {
        $status = $syncService->getSyncStatus();
        if (($status['status'] ?? 'idle') === 'completed') {
            $status['total_projects_count'] = BitrixProject::count();
            $status['total_tasks_count'] = BitrixTask::count();
        }

        return response()->json($status);
    }

    /**
     * Kéo và đồng bộ danh sách tác vụ của một dự án từ Bitrix24
     */
    public function syncProject($id, BitrixSyncService $syncService)
    {
        $project = BitrixProject::findOrFail($id);

        if (function_exists('set_time_limit')) {
            @set_time_limit(120);
        }

        try {
            $summary = $syncService->syncProjectTasks($project);
            $project->refresh();

            return response()->json([
                'status' => 'success',
                'message' => 'Đã đồng bộ tác vụ của dự án từ Bitrix24.',
                'summary' => $summary,
                'project' => $project->load('customer'),
            ]);
        } catch (InvalidArgumentException $e) {
            return response()->json([
                'status' => 'error',
                'message' => $e->getMessage(),
            ], 422);
        } catch (RuntimeException $e) {
            return response()->json([
                'status' => 'error',
                'message' => $e->getMessage(),
            ], 502);
        } catch (\Throwable $e) {
            \Log::error("Bitrix syncProject {$id} failed: " . $e->getMessage(), ['exception' => $e]);
            return response()->json([
                'status' => 'error',
                'message' => 'Đồng bộ dự án từ Bitrix24 thất bại: ' . $e->getMessage(),
            ], 500);
        }
    }

    protected function preloadCrmCustomersForTasks($tasks): void
    {
        $contactIds = [];
        foreach ($tasks as $task) {
            if ($task->project && $task->project->customer) {
                continue;
            }
            $contactId = $task->extractCrmContactBitrixId();
            if ($contactId !== null) {
                $contactIds[] = $contactId;
            }
        }

        $contactIds = array_values(array_unique($contactIds));
        $customerMap = !empty($contactIds)
            ? BitrixCustomer::whereIn('bitrix_id', $contactIds)->get()->keyBy('bitrix_id')
            : collect();

        foreach ($tasks as $task) {
            if ($task->project && $task->project->customer) {
                continue;
            }
            $contactId = $task->extractCrmContactBitrixId();
            $task->setResolvedCustomer($contactId !== null ? $customerMap->get($contactId) : null);
        }
    }

    protected function spawnBackgroundSyncAll(bool $onlyNew = true): void
    {
        $phpBin = $this->resolvePhpCliBinary();
        $artisan = base_path('artisan');
        $extraFlags = $onlyNew ? '' : ' --full';

        if (PHP_OS_FAMILY === 'Windows') {
            $cmd = 'start "" /B ' . escapeshellarg($phpBin) . ' ' . escapeshellarg($artisan) . ' bitrix:sync-all --track --only-changed' . $extraFlags . ' > NUL 2>&1';
            @pclose(@popen($cmd, 'r'));
            return;
        }

        $cmd = escapeshellarg($phpBin) . ' ' . escapeshellarg($artisan) . ' bitrix:sync-all --track --only-changed' . $extraFlags . ' > /dev/null 2>&1 &';
        @pclose(@popen($cmd, 'r'));
    }

    protected function resolvePhpCliBinary(): string
    {
        $binary = PHP_BINARY;
        if (str_contains(strtolower(basename($binary)), 'fpm')) {
            $candidate = PHP_BINDIR . DIRECTORY_SEPARATOR . 'php';
            return is_executable($candidate) ? $candidate : 'php';
        }
        return $binary;
    }
}
