<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public const MANAGE_FAQS_ID = '4f2d8a10-6c3e-4b71-9a2e-1c5d7e9f0101';
    public const MANAGE_SETTINGS_ID = '7a9c3e21-8b4d-4f62-8e1a-2d6f8a0b0202';

    /**
     * Run the migrations.
     */
    public function up(): void
    {
        $now = now();

        // Remove deprecated permissions that no longer have admin UI modules
        $obsoleteIds = DB::table('permissions')
            ->whereIn('name', ['manage-services', 'manage-banners'])
            ->pluck('id')
            ->all();

        if (!empty($obsoleteIds)) {
            DB::table('role_permissions')->whereIn('permission_id', $obsoleteIds)->delete();
            DB::table('user_permissions')->whereIn('permission_id', $obsoleteIds)->delete();
            DB::table('permissions')->whereIn('id', $obsoleteIds)->delete();
        }

        // Upsert new permissions for FAQs and Site Settings
        $newPermissions = [
            [
                'id' => self::MANAGE_FAQS_ID,
                'name' => 'manage-faqs',
                'description' => 'Quản lý câu hỏi thường gặp (FAQs)',
            ],
            [
                'id' => self::MANAGE_SETTINGS_ID,
                'name' => 'manage-settings',
                'description' => 'Quản lý cài đặt hệ thống',
            ],
        ];

        foreach ($newPermissions as $perm) {
            $exists = DB::table('permissions')->where('name', $perm['name'])->exists();
            if (!$exists) {
                DB::table('permissions')->insert([
                    'id' => $perm['id'],
                    'name' => $perm['name'],
                    'description' => $perm['description'],
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);
            }
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        $now = now();

        $addedIds = DB::table('permissions')
            ->whereIn('name', ['manage-faqs', 'manage-settings'])
            ->pluck('id')
            ->all();

        if (!empty($addedIds)) {
            DB::table('role_permissions')->whereIn('permission_id', $addedIds)->delete();
            DB::table('user_permissions')->whereIn('permission_id', $addedIds)->delete();
            DB::table('permissions')->whereIn('id', $addedIds)->delete();
        }

        $legacyPermissions = [
            [
                'id' => '0af5c3be-5fea-477d-8f80-9895d3cc8308',
                'name' => 'manage-services',
                'description' => 'Quản lý dịch vụ',
            ],
            [
                'id' => 'e871d317-2ab4-4a75-be00-2157a00a491e',
                'name' => 'manage-banners',
                'description' => 'Quản lý banner',
            ],
        ];

        foreach ($legacyPermissions as $perm) {
            if (!DB::table('permissions')->where('name', $perm['name'])->exists()) {
                DB::table('permissions')->insert([
                    'id' => $perm['id'],
                    'name' => $perm['name'],
                    'description' => $perm['description'],
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);
            }
        }
    }
};
