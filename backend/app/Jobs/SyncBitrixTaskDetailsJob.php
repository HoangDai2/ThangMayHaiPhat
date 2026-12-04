<?php

namespace App\Jobs;

use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Foundation\Bus\Dispatchable;
use App\Models\BitrixTask;
use App\Models\BitrixTaskComment;
use App\Models\BitrixTaskFile;
use App\Services\BitrixService;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;

class SyncBitrixTaskDetailsJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    protected $localTaskId;
    protected $bitrixTaskId;

    public $timeout = 120;
    public $tries = 3;

    public function __construct($localTaskId, $bitrixTaskId)
    {
        $this->localTaskId = $localTaskId;
        $this->bitrixTaskId = $bitrixTaskId;
    }

    public function handle(BitrixService $bitrixService): void
    {
        try {
            $comments = $bitrixService->getTaskComments($this->bitrixTaskId);

            foreach ($comments as $comment) {
                $localComment = BitrixTaskComment::updateOrCreate(
                    ['bitrix_id' => $comment['ID']],
                    [
                        'task_id' => $this->localTaskId,
                        'post_message' => $comment['POST_MESSAGE'] ?? null,
                        'author_id' => $comment['AUTHOR_ID'] ?? null,
                        'author_name' => $comment['AUTHOR_NAME'] ?? null,
                        'created_at' => !empty($comment['POST_DATE']) ? date('Y-m-d H:i:s', strtotime($comment['POST_DATE'])) : null,
                        'raw_data' => json_encode($comment),
                    ]
                );

                if (!empty($comment['ATTACHED_OBJECTS'])) {
                    foreach ($comment['ATTACHED_OBJECTS'] as $fileId => $fileInfo) {
                        $this->persistBitrixFile(
                            $bitrixService,
                            (string) $fileId,
                            $localComment->id,
                            $fileInfo['NAME'] ?? "file_{$fileId}",
                            $fileInfo['DOWNLOAD_URL'] ?? null,
                            (int) ($fileInfo['SIZE'] ?? 0),
                            $fileInfo
                        );
                    }
                }
            }

            $taskInfo = $bitrixService->getTaskFullDetails($this->bitrixTaskId);

            if (!empty($taskInfo['ufTaskWebdavFiles'])) {
                foreach ($taskInfo['ufTaskWebdavFiles'] as $fileId) {
                    $fileKey = (string) $fileId;
                    $existingFile = BitrixTaskFile::where('bitrix_id', $fileKey)->first();
                    if ($existingFile && $bitrixService->fileExists($existingFile->local_path)) {
                        continue;
                    }

                    $attached = $bitrixService->call('disk.attachedObject.get', ['id' => $fileId]);
                    $item = $attached['result'] ?? [];
                    $this->persistBitrixFile(
                        $bitrixService,
                        $fileKey,
                        null,
                        $item['NAME'] ?? "task_file_{$fileId}",
                        $item['DOWNLOAD_URL'] ?? null,
                        (int) ($item['SIZE'] ?? 0),
                        $item
                    );
                }
            }

            if (!empty($taskInfo['chatId'])) {
                $chatData = $bitrixService->getTaskChatMessages($taskInfo['chatId']);
                $messages = $chatData['messages'] ?? [];
                $users = $chatData['users'] ?? [];
                $files = $chatData['files'] ?? [];

                $userMap = [];
                foreach ($users as $u) {
                    $userMap[$u['id']] = $u['name'];
                }

                $fileMap = [];
                foreach ($files as $f) {
                    $fileMap[$f['id']] = $f;
                }

                foreach ($messages as $msg) {
                    $authorId = $msg['author_id'] ?? null;
                    $authorName = $authorId && isset($userMap[$authorId]) ? $userMap[$authorId] : null;
                    if ($authorId == 0) {
                        $authorName = 'System';
                    }

                    $localComment = BitrixTaskComment::updateOrCreate(
                        ['bitrix_id' => 'im_' . $msg['id']],
                        [
                            'task_id' => $this->localTaskId,
                            'post_message' => $msg['text'] ?? null,
                            'author_id' => $authorId,
                            'author_name' => $authorName,
                            'created_at' => !empty($msg['date']) ? date('Y-m-d H:i:s', strtotime($msg['date'])) : null,
                            'raw_data' => json_encode($msg),
                        ]
                    );

                    if (!empty($msg['params']['FILE_ID'])) {
                        foreach ($msg['params']['FILE_ID'] as $fileId) {
                            $fileKey = (string) $fileId;
                            if (!isset($fileMap[$fileId])) {
                                continue;
                            }

                            $existingFile = BitrixTaskFile::where('bitrix_id', $fileKey)->first();
                            if ($existingFile && $bitrixService->fileExists($existingFile->local_path)) {
                                continue;
                            }

                            $fInfo = $fileMap[$fileId];
                            $diskInfo = $bitrixService->call('disk.file.get', ['id' => $fileId]);
                            $downloadUrl = $diskInfo['result']['DOWNLOAD_URL'] ?? null;

                            $this->persistBitrixFile(
                                $bitrixService,
                                $fileKey,
                                $localComment->id,
                                $fInfo['name'] ?? "file_{$fileId}",
                                $downloadUrl,
                                (int) ($fInfo['size'] ?? 0),
                                $fInfo
                            );
                        }
                    }
                }
            }

            $task = BitrixTask::find($this->localTaskId);
            if ($task) {
                $updates = ['details_synced_at' => now()];
                if (is_array($taskInfo)) {
                    $mergedRaw = array_merge($task->decodedRawData(), $taskInfo);
                    $updates['raw_data'] = json_encode($mergedRaw);
                }
                $task->update($updates);
            }
        } catch (\Exception $e) {
            Log::error("Failed to sync details for task {$this->bitrixTaskId}: " . $e->getMessage());
            throw $e;
        }
    }

    protected function persistBitrixFile(
        BitrixService $bitrixService,
        string $bitrixFileId,
        ?int $commentId,
        string $fileName,
        ?string $downloadUrl,
        int $fileSize,
        array $rawPayload
    ): void {
        if (empty($downloadUrl)) {
            return;
        }

        try {
            $existingFile = BitrixTaskFile::where('bitrix_id', $bitrixFileId)->first();
            if ($existingFile && $bitrixService->fileExists($existingFile->local_path)) {
                return;
            }

            $stored = $bitrixService->downloadTaskFile($downloadUrl, $fileName);
            if (!$stored) {
                return;
            }

            BitrixTaskFile::updateOrCreate(
                ['bitrix_id' => $bitrixFileId],
                [
                    'task_id' => $this->localTaskId,
                    'comment_id' => $commentId,
                    'file_name' => $fileName,
                    'file_url' => $downloadUrl,
                    'local_path' => $stored['local_path'],
                    'file_type' => $stored['file_type'],
                    'file_size' => $fileSize,
                    'raw_data' => json_encode($rawPayload),
                ]
            );
        } catch (\Throwable $fe) {
            Log::warning("Could not process file {$bitrixFileId} for task {$this->bitrixTaskId}: " . $fe->getMessage());
        }
    }
}
