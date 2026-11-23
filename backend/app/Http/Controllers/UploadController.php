<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Carbon\Carbon;
use App\Models\Project;
use App\Models\Product;
use App\Models\Service;
use App\Models\Article;
use App\Models\Banner;
use App\Models\Promotion;
use App\Models\Review;

class UploadController extends Controller
{
    private function getMetadataFilePath(): string
    {
        return storage_path('app/image_metadata.json');
    }

    private function loadMetadata(): array
    {
        $file = $this->getMetadataFilePath();
        if (file_exists($file)) {
            $content = @file_get_contents($file);
            $json = json_decode($content, true);
            if (is_array($json)) {
                return $json;
            }
        }
        return [];
    }

    private function saveMetadata(array $data): void
    {
        try {
            $file = $this->getMetadataFilePath();
            $dir = dirname($file);
            if (!is_dir($dir)) {
                @mkdir($dir, 0775, true);
            }
            @file_put_contents($file, json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE));
        } catch (\Throwable $e) {
            \Log::warning('Lỗi lưu image metadata: ' . $e->getMessage());
        }
    }

    // List all images across the website (Projects, Products, Services, Articles, Banners, Promotions, Reviews, Uploads)
    public function index(Request $request)
    {
        $imagesMap = [];
        $metadata = $this->loadMetadata();

        $helper = function ($url, $category, $source, $type, $modelId, $field) use (&$imagesMap, &$metadata) {
            if (empty($url) || !is_string($url)) return;
            $url = trim($url);
            if ($url === '' || (!filter_var($url, FILTER_VALIDATE_URL) && !str_starts_with($url, '/'))) return;

            if (!isset($imagesMap[$url])) {
                $rawPath = parse_url($url, PHP_URL_PATH) ?: $url;
                $basename = basename($rawPath);
                if (empty($basename) || strlen($basename) < 3) {
                    $basename = strtolower($type) . '-' . substr(md5($url), 0, 8) . '.jpg';
                }

                $path = null;
                if (str_contains($rawPath, '/storage/')) {
                    $path = substr($rawPath, strpos($rawPath, '/storage/') + strlen('/storage/'));
                }

                $meta = ($path && isset($metadata[$path])) ? $metadata[$path] : ($metadata[$url] ?? ($metadata[$basename] ?? null));
                $displayName = !empty($meta['display_name']) ? $meta['display_name'] : (!empty($meta['original_name']) ? $meta['original_name'] : urldecode($basename));
                $originalName = !empty($meta['original_name']) ? $meta['original_name'] : urldecode($basename);

                $imagesMap[$url] = [
                    'id' => md5($url),
                    'name' => $displayName,
                    'original_name' => $originalName,
                    'file_name' => $basename,
                    'url' => $url,
                    'size' => ($path && Storage::disk('public')->exists($path)) ? Storage::disk('public')->size($path) : 0,
                    'lastModified' => Carbon::now()->toIso8601String(),
                    'source' => $source,
                    'category' => $category,
                    'model_type' => $type,
                    'model_id' => $modelId,
                    'path' => $path,
                    'usage_count' => 0,
                    'usages' => [],
                ];
            } else {
                if ($imagesMap[$url]['category'] === 'Tải lên') {
                    $imagesMap[$url]['category'] = $category;
                }
            }

            $imagesMap[$url]['usages'][] = [
                'type' => $type,
                'id' => $modelId,
                'source' => $source,
                'field' => $field,
                'label' => $source . ' (' . $field . ')'
            ];
            $imagesMap[$url]['usage_count']++;
        };

        // 1. Storage files in public disk (uploads, promotions, images, banners)
        $folders = ['uploads', 'promotions', 'images', 'banners'];
        foreach ($folders as $folder) {
            if (Storage::disk('public')->exists($folder)) {
                $files = Storage::disk('public')->allFiles($folder);
                foreach ($files as $file) {
                    $ext = strtolower(pathinfo($file, PATHINFO_EXTENSION));
                    if (!in_array($ext, ['jpg', 'jpeg', 'png', 'webp', 'gif', 'svg', 'avif', 'bmp'])) continue;
                    $url = asset('storage/' . $file);
                    
                    $meta = $metadata[$file] ?? ($metadata[$url] ?? ($metadata[basename($file)] ?? null));
                    $displayName = !empty($meta['display_name']) ? $meta['display_name'] : (!empty($meta['original_name']) ? $meta['original_name'] : basename($file));
                    $originalName = !empty($meta['original_name']) ? $meta['original_name'] : basename($file);

                    $imagesMap[$url] = [
                        'id' => md5($url),
                        'name' => $displayName,
                        'original_name' => $originalName,
                        'file_name' => basename($file),
                        'url' => $url,
                        'size' => Storage::disk('public')->size($file),
                        'lastModified' => Carbon::createFromTimestamp(Storage::disk('public')->lastModified($file))->toIso8601String(),
                        'source' => 'Tải lên: ' . $folder,
                        'category' => 'Tải lên',
                        'model_type' => 'storage',
                        'model_id' => null,
                        'path' => $file,
                        'usage_count' => 0,
                        'usages' => [],
                    ];
                }
            }
        }

        // 2. Projects (Main image & Gallery)
        try {
            foreach (Project::all() as $p) {
                $helper($p->image, 'Dự án', 'Dự án: ' . $p->title, 'project', $p->id, 'Ảnh chính');
                if (!empty($p->gallery) && is_array($p->gallery)) {
                    foreach ($p->gallery as $g) {
                        $helper($g, 'Dự án', 'Dự án: ' . $p->title, 'project', $p->id, 'Bộ sưu tập');
                    }
                }
            }
        } catch (\Throwable $e) {
            \Log::warning('Error loading project images: ' . $e->getMessage());
        }

        // 3. Products (Main image & Gallery)
        try {
            foreach (Product::all() as $pr) {
                $helper($pr->image, 'Sản phẩm', 'Sản phẩm: ' . $pr->title, 'product', $pr->id, 'Ảnh chính');
                if (!empty($pr->gallery) && is_array($pr->gallery)) {
                    foreach ($pr->gallery as $g) {
                        $helper($g, 'Sản phẩm', 'Sản phẩm: ' . $pr->title, 'product', $pr->id, 'Bộ sưu tập');
                    }
                }
            }
        } catch (\Throwable $e) {
            \Log::warning('Error loading product images: ' . $e->getMessage());
        }

        // 4. Services
        try {
            foreach (Service::all() as $s) {
                $helper($s->image, 'Dịch vụ', 'Dịch vụ: ' . $s->title, 'service', $s->id, 'Ảnh chính');
            }
        } catch (\Throwable $e) {
            \Log::warning('Error loading service images: ' . $e->getMessage());
        }

        // 5. Articles
        try {
            foreach (Article::all() as $a) {
                $img = $a->cover_image ?: $a->image;
                $helper($img, 'Bài viết', 'Bài viết: ' . $a->title, 'article', $a->id, 'Ảnh đại diện');
            }
        } catch (\Throwable $e) {
            \Log::warning('Error loading article images: ' . $e->getMessage());
        }

        // 6. Banners
        try {
            foreach (Banner::all() as $b) {
                $helper($b->image_url, 'Banner', 'Banner: ' . $b->title, 'banner', $b->id, 'Ảnh banner');
            }
        } catch (\Throwable $e) {
            \Log::warning('Error loading banner images: ' . $e->getMessage());
        }

        // 7. Promotions
        try {
            foreach (Promotion::all() as $pm) {
                $helper($pm->image_url, 'Khuyến mãi', 'Khuyến mãi: ' . $pm->title, 'promotion', $pm->id, 'Ảnh khuyến mãi');
            }
        } catch (\Throwable $e) {
            \Log::warning('Error loading promotion images: ' . $e->getMessage());
        }

        // 8. Reviews
        try {
            foreach (Review::all() as $r) {
                $helper($r->avatar, 'Đánh giá', 'Đánh giá: ' . $r->name, 'review', $r->id, 'Avatar');
            }
        } catch (\Throwable $e) {
            \Log::warning('Error loading review images: ' . $e->getMessage());
        }

        // 9. Static assets in frontend/public (Logos, Brand images)
        $frontendPublic = base_path('../frontend/public');
        if (is_dir($frontendPublic)) {
            $files = @scandir($frontendPublic);
            if ($files) {
                foreach ($files as $file) {
                    if ($file === '.' || $file === '..') continue;
                    $ext = strtolower(pathinfo($file, PATHINFO_EXTENSION));
                    if (!in_array($ext, ['jpg', 'jpeg', 'png', 'webp', 'svg', 'gif', 'avif', 'bmp'])) continue;
                    $url = '/' . $file;
                    $fullPath = $frontendPublic . DIRECTORY_SEPARATOR . $file;
                    if (!isset($imagesMap[$url])) {
                        $imagesMap[$url] = [
                            'id' => md5($url),
                            'name' => $file,
                            'original_name' => $file,
                            'file_name' => $file,
                            'url' => $url,
                            'size' => file_exists($fullPath) ? filesize($fullPath) : 0,
                            'lastModified' => file_exists($fullPath) ? Carbon::createFromTimestamp(filemtime($fullPath))->toIso8601String() : Carbon::now()->toIso8601String(),
                            'source' => 'Ảnh hệ thống (public/' . $file . ')',
                            'category' => 'Hệ thống',
                            'model_type' => 'static',
                            'model_id' => null,
                            'path' => null,
                            'usage_count' => 1,
                            'usages' => [
                                ['type' => 'static', 'id' => null, 'source' => 'Thư mục public/', 'field' => 'static', 'label' => 'Ảnh logo & hệ thống: ' . $file]
                            ],
                        ];
                    }
                }
            }
        }

        $images = array_values($imagesMap);

        // Sort by last modified descending
        usort($images, function ($a, $b) {
            return strcmp($b['lastModified'] ?? '', $a['lastModified'] ?? '');
        });

        return response()->json($images);
    }

    // Upload an image
    public function store(Request $request)
    {
        if (!$request->hasFile('file')) {
            return response()->json([
                'message' => 'Không tìm thấy tập tin ảnh tải lên. Vui lòng kiểm tra dung lượng ảnh (tối đa 30MB).'
            ], 422);
        }

        $request->validate([
            'file' => 'required|file|image|mimes:jpeg,png,jpg,webp,svg,gif,avif,bmp|max:30720', // max 30MB
            'folder' => 'nullable|string|regex:/^[a-zA-Z0-9_\-]+$/',
            'name' => 'nullable|string|max:255',
        ], [
            'file.required' => 'Vui lòng chọn tập tin ảnh.',
            'file.file' => 'Tập tin tải lên không hợp lệ.',
            'file.image' => 'Tập tin phải là một hình ảnh.',
            'file.mimes' => 'Hình ảnh chỉ hỗ trợ các định dạng: JPEG, PNG, JPG, WEBP, SVG, GIF, AVIF, BMP.',
            'file.max' => 'Dung lượng hình ảnh không được vượt quá 30MB.',
        ]);

        $uploadedFile = $request->file('file');
        if (!$uploadedFile->isValid()) {
            return response()->json([
                'message' => 'Lỗi tải lên tập tin: ' . $uploadedFile->getErrorMessage()
            ], 422);
        }

        $folder = preg_replace('/[^a-zA-Z0-9_\-]/', '', $request->input('folder', 'uploads')) ?: 'uploads';

        // Tên tệp gốc được người dùng chọn
        $clientOriginalName = $request->input('name') ?: $uploadedFile->getClientOriginalName();
        $ext = strtolower($uploadedFile->getClientOriginalExtension() ?: pathinfo($clientOriginalName, PATHINFO_EXTENSION) ?: 'jpg');
        $rawBaseName = pathinfo($clientOriginalName, PATHINFO_FILENAME);

        // Tạo slug an toàn cho file system và URL, đồng thời dễ tìm kiếm
        $slug = Str::slug($rawBaseName);
        if (empty($slug)) {
            $slug = 'image-' . date('Ymd-His');
        }
        $slug = substr($slug, 0, 80);

        // Tránh trùng tên khi tải lên
        $candidateName = $slug . '.' . $ext;
        if (Storage::disk('public')->exists($folder . '/' . $candidateName)) {
            $candidateName = $slug . '-' . time() . '-' . strtolower(Str::random(4)) . '.' . $ext;
        }

        try {
            $path = $uploadedFile->storeAs($folder, $candidateName, 'public');
            if (!$path) {
                return response()->json([
                    'message' => 'Không thể lưu tập tin vào storage/app/public/' . $folder . '. Vui lòng kiểm tra quyền ghi (write permission) của www-data trên VPS.'
                ], 500);
            }
        } catch (\Throwable $e) {
            \Log::error('Lỗi khi lưu ảnh lên storage: ' . $e->getMessage());
            return response()->json([
                'message' => 'Lỗi hệ thống khi lưu tệp tin: ' . $e->getMessage() . '. Vui lòng kiểm tra phân quyền thư mục storage trên VPS.'
            ], 500);
        }

        // Lưu metadata
        $metadata = $this->loadMetadata();
        $displayName = $rawBaseName ?: basename($path);
        $metadata[$path] = [
            'original_name' => $clientOriginalName,
            'display_name' => $displayName,
            'file_name' => basename($path),
            'uploaded_at' => Carbon::now()->toIso8601String(),
            'size' => Storage::disk('public')->size($path),
            'folder' => $folder,
        ];
        $this->saveMetadata($metadata);

        return response()->json([
            'url' => asset('storage/' . $path),
            'path' => $path,
            'name' => $displayName,
            'original_name' => $clientOriginalName,
            'file_name' => basename($path),
            'size' => Storage::disk('public')->size($path),
            'lastModified' => Carbon::now()->toIso8601String(),
            'category' => 'Tải lên',
            'source' => 'Tải lên: ' . $folder,
        ]);
    }

    // Rename an image display title
    public function rename(Request $request)
    {
        $request->validate([
            'url' => 'nullable|string',
            'path' => 'nullable|string',
            'name' => 'required|string|max:255',
        ], [
            'name.required' => 'Vui lòng nhập tên mới cho hình ảnh.',
            'name.max' => 'Tên hình ảnh không được vượt quá 255 ký tự.',
        ]);

        $path = $request->input('path');
        $url = $request->input('url');
        $newName = trim($request->input('name'));

        if (empty($path) && !empty($url)) {
            $rawPath = parse_url($url, PHP_URL_PATH) ?: $url;
            if (str_contains($rawPath, '/storage/')) {
                $path = substr($rawPath, strpos($rawPath, '/storage/') + strlen('/storage/'));
            }
        }

        $metadata = $this->loadMetadata();
        $key = $path ?: $url;

        if ($key) {
            if (!isset($metadata[$key])) {
                $metadata[$key] = [
                    'original_name' => $newName,
                    'file_name' => basename($key),
                ];
            }
            $metadata[$key]['display_name'] = $newName;
            $metadata[$key]['updated_at'] = Carbon::now()->toIso8601String();
            $this->saveMetadata($metadata);

            return response()->json([
                'success' => true,
                'message' => 'Đổi tên hình ảnh thành công',
                'name' => $newName
            ]);
        }

        return response()->json([
            'message' => 'Không tìm thấy thông tin hình ảnh để đổi tên.'
        ], 404);
    }

    // Delete an image
    public function destroy(Request $request)
    {
        $request->validate([
            'url' => 'nullable|string',
            'name' => 'nullable|string',
            'path' => 'nullable|string',
            'folder' => 'nullable|string|regex:/^[a-zA-Z0-9_\-]+$/'
        ]);

        $url = $request->input('url');
        $path = $request->input('path');
        $name = $request->input('name');
        $folder = preg_replace('/[^a-zA-Z0-9_\-]/', '', $request->input('folder', 'uploads')) ?: 'uploads';

        $deletedFromStorage = false;

        // 1. Delete from storage if path exists
        if (!empty($path) && Storage::disk('public')->exists($path)) {
            Storage::disk('public')->delete($path);
            $deletedFromStorage = true;
        } elseif (!empty($name)) {
            $safeName = basename($name);
            $checkPath = $folder . '/' . $safeName;
            if (Storage::disk('public')->exists($checkPath)) {
                Storage::disk('public')->delete($checkPath);
                $deletedFromStorage = true;
            }
        }

        // Clean metadata
        $metadata = $this->loadMetadata();
        $keysToClean = array_filter([$path, $url, $folder . '/' . basename($name ?? ''), basename($name ?? '')]);
        $changed = false;
        foreach ($keysToClean as $k) {
            if (isset($metadata[$k])) {
                unset($metadata[$k]);
                $changed = true;
            }
        }
        if ($changed) {
            $this->saveMetadata($metadata);
        }

        // 2. If URL provided, detach/clean from database models
        if (!empty($url)) {
            // Projects
            try {
                foreach (Project::all() as $p) {
                    $dirty = false;
                    if ($p->image === $url) {
                        $p->image = '';
                        $dirty = true;
                    }
                    if (is_array($p->gallery) && in_array($url, $p->gallery)) {
                        $p->gallery = array_values(array_filter($p->gallery, fn($g) => $g !== $url));
                        $dirty = true;
                    }
                    if ($dirty) $p->save();
                }
            } catch (\Throwable $e) {}

            // Products
            try {
                foreach (Product::all() as $pr) {
                    $dirty = false;
                    if ($pr->image === $url) {
                        $pr->image = '';
                        $dirty = true;
                    }
                    if (is_array($pr->gallery) && in_array($url, $pr->gallery)) {
                        $pr->gallery = array_values(array_filter($pr->gallery, fn($g) => $g !== $url));
                        $dirty = true;
                    }
                    if ($dirty) $pr->save();
                }
            } catch (\Throwable $e) {}

            // Services
            try {
                foreach (Service::all() as $s) {
                    if ($s->image === $url) {
                        $s->image = '';
                        $s->save();
                    }
                }
            } catch (\Throwable $e) {}

            // Articles
            try {
                foreach (Article::all() as $a) {
                    $dirty = false;
                    if ($a->cover_image === $url) {
                        $a->cover_image = '';
                        $dirty = true;
                    }
                    if ($a->image === $url) {
                        $a->image = '';
                        $dirty = true;
                    }
                    if ($dirty) $a->save();
                }
            } catch (\Throwable $e) {}

            // Banners
            try {
                foreach (Banner::all() as $b) {
                    if ($b->image_url === $url) {
                        $b->image_url = '';
                        $b->save();
                    }
                }
            } catch (\Throwable $e) {}

            // Promotions
            try {
                foreach (Promotion::all() as $pm) {
                    if ($pm->image_url === $url) {
                        $pm->image_url = '';
                        $pm->save();
                    }
                }
            } catch (\Throwable $e) {}

            // Reviews
            try {
                foreach (Review::all() as $r) {
                    if ($r->avatar === $url) {
                        $r->avatar = '';
                        $r->save();
                    }
                }
            } catch (\Throwable $e) {}
        }

        return response()->json([
            'success' => true,
            'message' => 'Đã xóa hoặc gỡ liên kết hình ảnh thành công'
        ]);
    }
}
