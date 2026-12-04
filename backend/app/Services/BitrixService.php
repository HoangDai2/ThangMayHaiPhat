<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Log;
use Intervention\Image\ImageManager;
use Intervention\Image\Drivers\Gd\Driver;

class BitrixService
{
    protected $webhookUrl;
    protected ?string $lastError = null;

    public function __construct()
    {
        $this->webhookUrl = config('services.bitrix.inbound_webhook');
    }

    public function isConfigured(): bool
    {
        return !empty($this->webhookUrl);
    }

    public function getLastError(): ?string
    {
        return $this->lastError;
    }

    /**
     * Resolve the configured filesystem disk used to store Bitrix attachments.
     */
    public function getStorageDiskName(): string
    {
        $disk = (string) config('services.bitrix.disk', 'public');
        if ($disk === '' || !config("filesystems.disks.{$disk}")) {
            return 'public';
        }

        if ($disk === 'bitrix_r2') {
            $r2Config = config('filesystems.disks.bitrix_r2', []);
            if (
                empty($r2Config['key']) ||
                empty($r2Config['secret']) ||
                empty($r2Config['bucket']) ||
                empty($r2Config['endpoint'])
            ) {
                return 'public';
            }
        }

        return $disk;
    }

    /**
     * Check whether a downloaded Bitrix attachment exists on the configured disk.
     */
    public function fileExists(?string $localPath): bool
    {
        if (empty($localPath)) {
            return false;
        }

        $cleanPath = ltrim(preg_replace('#^/?storage/#', '', $localPath), '/');
        return Storage::disk($this->getStorageDiskName())->exists($cleanPath);
    }

    /**
     * Gọi API Bitrix
     */
    public function call($method, $params = [])
    {
        $this->lastError = null;

        if (!$this->webhookUrl) {
            $this->lastError = 'Chưa cấu hình Bitrix Inbound Webhook URL (BITRIX_INBOUND_WEBHOOK_URL).';
            Log::error('Bitrix Inbound Webhook URL chưa được cấu hình.');
            return null;
        }

        $url = rtrim($this->webhookUrl, '/') . '/' . $method . '.json';
        
        try {
            $maxRetries = 3;
            $attempt = 0;
            $response = null;

            do {
                $attempt++;
                $response = Http::post($url, $params);

                if ($response->successful()) {
                    return $response->json();
                }

                if (str_contains($response->body(), 'QUERY_LIMIT_EXCEEDED')) {
                    // Chờ và thử lại với rate limit Bitrix
                    usleep(1500000 * $attempt);
                    continue;
                }

                break;
            } while ($attempt <= $maxRetries);

            $this->lastError = "Lỗi gọi API Bitrix ({$method})" . ($response ? " [HTTP {$response->status()}]" : '');
            Log::error("Lỗi gọi API Bitrix: {$method}", ['response' => $response ? $response->body() : 'No response']);
            return null;
        } catch (\Exception $e) {
            $this->lastError = "Lỗi kết nối API Bitrix ({$method}): " . $e->getMessage();
            Log::error("Exception khi gọi API Bitrix: {$method}", ['error' => $e->getMessage()]);
            return null;
        }
    }

    /**
     * Gọi API Bitrix và lấy toàn bộ dữ liệu (xử lý Pagination tự động)
     */
    public function callPaginated($method, $params = [], $resultKey = 'result', $progressCallback = null)
    {
        $allData = [];
        $start = 0;
        $page = 1;

        do {
            $currentParams = array_merge($params, ['start' => $start]);
            $response = $this->call($method, $currentParams);

            if (!$response) {
                break;
            }

            // Dữ liệu trả về có thể nằm ở 'result' hoặc lồng bên trong (như tasks.task.list)
            $data = $response['result'] ?? [];
            if ($resultKey !== 'result' && isset($response['result'][$resultKey])) {
                $data = $response['result'][$resultKey];
            }

            if (!is_array($data) || empty($data)) {
                break;
            }

            // Gộp dữ liệu mới vào mảng tổng
            foreach ($data as $item) {
                $allData[] = $item;
            }

            // Gọi callback để báo tiến trình
            if (is_callable($progressCallback)) {
                $progressCallback($page, count($data), count($allData), $response['total'] ?? null);
            }

            // Bitrix trả về 'next' nếu còn trang tiếp theo
            if (isset($response['next'])) {
                $start = $response['next'];
                $page++;
            } else {
                $start = null; // Hết trang
            }
        } while ($start !== null);

        return $allData;
    }

    public function getUsers($callback = null, array $filter = [])
    {
        $params = [];
        if (!empty($filter)) {
            $params['filter'] = $filter;
        }

        return $this->callPaginated('user.get', $params, 'result', $callback);
    }

    public function getCustomers($callback = null, array $filter = [])
    {
        // Example for CRM Contacts
        $params = [
            'select' => ['ID', 'NAME', 'LAST_NAME', 'PHONE', 'EMAIL']
        ];
        if (!empty($filter)) {
            $params['filter'] = $filter;
        }

        return $this->callPaginated('crm.contact.list', $params, 'result', $callback);
    }

    public function getProjects($callback = null, array $filter = [])
    {
        $params = [];
        if (!empty($filter)) {
            $params['FILTER'] = $filter;
        }

        return $this->callPaginated('sonet_group.get', $params, 'result', $callback);
    }

    public function getTasks($callback = null, array $filter = [])
    {
        $params = [
            'select' => [
                'ID', 'TITLE', 'DESCRIPTION', 'STATUS', 'CREATED_BY', 'RESPONSIBLE_ID', 'DEADLINE', 'GROUP_ID',
                'ACTIVITY_DATE', 'CHANGED_DATE', 'CREATED_DATE', 'CLOSED_DATE', 'COMMENTS_COUNT', 'NEW_COMMENTS_COUNT',
                'REPLICATE', 'FORKED_BY_TEMPLATE_ID', 'UF_TASK_WEBDAV_FILES'
            ]
        ];

        if (!empty($filter)) {
            $params['filter'] = $filter;
        }

        return $this->callPaginated('tasks.task.list', $params, 'tasks', $callback);
    }

    public function getTaskComments($taskId)
    {
        // Comments might not have many pages, but we can safely paginate or just call once. 
        // Bitrix task.commentitem.getlist does not use 'start' standard pagination, it uses its own. We just call it normally for now.
        $response = $this->call('task.commentitem.getlist', [
            'TASKID' => $taskId
        ]);
        return $response['result'] ?? [];
    }

    public function getTaskChatMessages($chatId)
    {
        // Get messages from IM dialog
        $response = $this->call('im.dialog.messages.get', [
            'DIALOG_ID' => 'chat' . $chatId
        ]);
        return $response['result'] ?? [];
    }

    public function getTaskFullDetails($taskId)
    {
        $response = $this->call('tasks.task.get', [
            'taskId' => $taskId,
            'select' => ['*', 'UF_*']
        ]);
        return $response['result']['task'] ?? null;
    }

    /**
     * Tải file từ Bitrix: nếu là ảnh thì chuyển thành WebP, nếu là tệp khác thì lưu nguyên bản.
     *
     * @return array{local_path: string, file_type: string}|null
     */
    public function downloadTaskFile(string $url, string $originalName = ''): ?array
    {
        if (empty($url)) {
            return null;
        }

        if (!preg_match('/^https?:\/\//i', $url)) {
            $parsedUrl = parse_url((string) $this->webhookUrl);
            $host = ($parsedUrl['scheme'] ?? 'https') . '://' . ($parsedUrl['host'] ?? 'thangmayhaiphat.bitrix24.vn');
            $url = $host . (str_starts_with($url, '/') ? '' : '/') . $url;
        }

        try {
            $response = Http::timeout(30)->get($url);
            if (!$response->successful()) {
                Log::error('Không thể tải file từ Bitrix', ['url' => $url, 'status' => $response->status()]);
                return null;
            }

            $fileContents = $response->body();
            $ext = strtolower(pathinfo($originalName ?: (string) parse_url($url, PHP_URL_PATH), PATHINFO_EXTENSION));
            $contentType = strtolower((string) $response->header('Content-Type'));
            $isImage = in_array($ext, ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp']) || str_starts_with($contentType, 'image/');

            if ($isImage) {
                try {
                    $manager = new ImageManager(new Driver());
                    $image = $manager->decode($fileContents);
                    $encoded = $image->encode(new \Intervention\Image\Encoders\WebpEncoder(quality: 80));
                    $fileName = 'bitrix/images/' . uniqid('bx_img_') . '.webp';
                    $diskName = $this->getStorageDiskName();
                    if (!Storage::disk($diskName)->put($fileName, $encoded->toString())) {
                        Log::error('Không thể lưu ảnh Bitrix lên storage disk', ['disk' => $diskName, 'path' => $fileName]);
                        return null;
                    }

                    return [
                        'local_path' => $fileName,
                        'file_type' => 'webp',
                    ];
                } catch (\Throwable $imgErr) {
                    Log::warning('Không thể convert ảnh sang WebP, lưu file gốc', [
                        'url' => $url,
                        'error' => $imgErr->getMessage(),
                    ]);
                }
            }

            $safeExt = preg_replace('/[^a-z0-9]/i', '', $ext) ?: 'bin';
            $rawFileName = 'bitrix/files/' . uniqid('bx_file_') . '.' . $safeExt;
            $diskName = $this->getStorageDiskName();
            if (!Storage::disk($diskName)->put($rawFileName, $fileContents)) {
                Log::error('Không thể lưu file Bitrix lên storage disk', ['disk' => $diskName, 'path' => $rawFileName]);
                return null;
            }

            return [
                'local_path' => $rawFileName,
                'file_type' => $safeExt,
            ];
        } catch (\Throwable $e) {
            Log::error('Lỗi khi tải file từ Bitrix', ['url' => $url, 'error' => $e->getMessage()]);
            return null;
        }
    }

    /**
     * Tải file ảnh từ Bitrix và chuyển thành chuẩn WebP.
     */
    public function downloadAndConvertImageToWebP($url)
    {
        $result = $this->downloadTaskFile((string) $url);
        return $result['local_path'] ?? null;
    }
}
