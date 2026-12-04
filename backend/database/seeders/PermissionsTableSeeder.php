<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

class PermissionsTableSeeder extends Seeder
{
    /**
     * Auto generated seed file
     *
     * @return void
     */
    public function run()
    {
        \DB::table('permissions')->delete();

        \DB::table('permissions')->insert([
            [
                'id' => 'b64cb00d-4e5a-45b1-a3a8-d7c42f8e6c45',
                'name' => 'manage-contacts',
                'description' => 'Quản lý liên hệ',
                'created_at' => '2026-10-09 08:42:19',
                'updated_at' => '2026-10-09 08:42:19',
            ],
            [
                'id' => '3f8872c1-012a-4d97-aab0-4913c841a445',
                'name' => 'manage-promotions',
                'description' => 'Quản lý khuyến mãi',
                'created_at' => '2026-10-09 08:42:19',
                'updated_at' => '2026-10-09 08:42:19',
            ],
            [
                'id' => 'b2e28f28-acc8-4d85-b22a-7f9f8f00a6f2',
                'name' => 'manage-projects',
                'description' => 'Quản lý dự án',
                'created_at' => '2026-10-09 08:42:19',
                'updated_at' => '2026-10-09 08:42:19',
            ],
            [
                'id' => '12ee9fe1-be14-4bfd-a04b-edef8c825bb8',
                'name' => 'manage-products',
                'description' => 'Quản lý sản phẩm',
                'created_at' => '2026-10-09 08:42:19',
                'updated_at' => '2026-10-09 08:42:19',
            ],
            [
                'id' => '8f0b4f37-b56f-4a87-9114-2940b96b8178',
                'name' => 'manage-articles',
                'description' => 'Quản lý bài viết',
                'created_at' => '2026-10-09 08:42:19',
                'updated_at' => '2026-10-09 08:42:19',
            ],
            [
                'id' => '4f2d8a10-6c3e-4b71-9a2e-1c5d7e9f0101',
                'name' => 'manage-faqs',
                'description' => 'Quản lý câu hỏi thường gặp (FAQs)',
                'created_at' => '2026-12-02 03:30:00',
                'updated_at' => '2026-12-02 03:30:00',
            ],
            [
                'id' => 'd8ef9e12-ae4d-4fd5-8651-1a71794000e3',
                'name' => 'manage-reviews',
                'description' => 'Quản lý đánh giá',
                'created_at' => '2026-10-09 08:42:19',
                'updated_at' => '2026-10-09 08:42:19',
            ],
            [
                'id' => '3560afe6-a321-44d4-8209-36b56605ba73',
                'name' => 'manage-images',
                'description' => 'Quản lý hình ảnh',
                'created_at' => '2026-10-09 08:42:19',
                'updated_at' => '2026-10-09 08:42:19',
            ],
            [
                'id' => '3014f3ad-99b9-4162-be16-aacb1be00169',
                'name' => 'manage-users',
                'description' => 'Quản lý tài khoản',
                'created_at' => '2026-10-09 08:42:19',
                'updated_at' => '2026-10-09 08:42:19',
            ],
            [
                'id' => '7a9c3e21-8b4d-4f62-8e1a-2d6f8a0b0202',
                'name' => 'manage-settings',
                'description' => 'Quản lý cài đặt hệ thống',
                'created_at' => '2026-12-02 03:30:00',
                'updated_at' => '2026-12-02 03:30:00',
            ],
        ]);
    }
}
