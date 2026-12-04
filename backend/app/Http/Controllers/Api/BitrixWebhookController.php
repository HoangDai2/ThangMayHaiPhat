<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Jobs\SyncBitrixTaskDetailsJob;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use App\Services\BitrixService;
use App\Models\BitrixTask;
use App\Models\BitrixProject;

class BitrixWebhookController extends Controller
{
    /**
     * Nhận sự kiện từ Bitrix Outbound Webhook
     */
    public function handle(Request $request, BitrixService $bitrixService)
    {
        $expectedToken = config('services.bitrix.outbound_token');
        if (!empty($expectedToken)) {
            $providedToken = (string) $request->input('auth.application_token', '');
            if ($providedToken === '' || !hash_equals((string) $expectedToken, $providedToken)) {
                Log::warning('Bitrix Webhook rejected: invalid application_token');
                return response()->json(['status' => 'error', 'message' => 'Invalid webhook token.'], 403);
            }
        }

        $event = $request->input('event');
        $data = $request->input('data');

        Log::info('Bitrix Webhook Received:', ['event' => $event, 'data' => $data]);

        if (in_array($event, ['ONTASKADD', 'ONTASKUPDATE']) && isset($data['FIELDS']['ID'])) {
            $taskId = $data['FIELDS']['ID'];

            $response = $bitrixService->call('tasks.task.get', [
                'taskId' => $taskId,
                'select' => ['*', 'UF_*'],
            ]);

            if (!empty($response['result']['task'])) {
                $task = $response['result']['task'];

                $localProjectId = null;
                if (!empty($task['groupId'])) {
                    $localProject = BitrixProject::where('bitrix_id', $task['groupId'])->first();
                    if ($localProject) {
                        $localProjectId = $localProject->id;
                    }
                }

                $activityRaw = !empty($task['activityDate'])
                    ? $task['activityDate']
                    : ($task['changedDate'] ?? null);

                $localTask = BitrixTask::updateOrCreate(
                    ['bitrix_id' => $task['id']],
                    [
                        'project_id' => $localProjectId,
                        'title' => $task['title'] ?? null,
                        'description' => $task['description'] ?? null,
                        'status' => $task['status'] ?? null,
                        'created_by' => $task['createdBy'] ?? null,
                        'responsible_id' => $task['responsibleId'] ?? null,
                        'deadline' => !empty($task['deadline']) ? date('Y-m-d H:i:s', strtotime($task['deadline'])) : null,
                        'activity_date' => !empty($activityRaw) ? date('Y-m-d H:i:s', strtotime($activityRaw)) : null,
                        'new_comments_count' => $task['newCommentsCount'] ?? 0,
                        'raw_data' => json_encode($task),
                    ]
                );

                if (config('queue.default') !== 'sync') {
                    SyncBitrixTaskDetailsJob::dispatch($localTask->id, $task['id']);
                }
            }
        }

        return response()->json(['status' => 'success']);
    }
}
