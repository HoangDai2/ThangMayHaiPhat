<?php

namespace Tests\Feature;

use App\Jobs\SyncBitrixTaskDetailsJob;
use App\Models\BitrixCustomer;
use App\Models\BitrixProject;
use App\Models\BitrixTask;
use App\Models\BitrixUser;
use App\Models\Permission;
use App\Models\Role;
use App\Models\User;
use App\Services\BitrixService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class BitrixSyncTest extends TestCase
{
    use RefreshDatabase;

    protected function actingAsAuthorizedUser(): User
    {
        $user = User::factory()->create();
        $permission = Permission::create([
            'id' => (string) Str::uuid(),
            'name' => 'manage-projects',
            'description' => 'Quản lý dự án',
        ]);
        $user->permissions()->attach($permission->id);
        Sanctum::actingAs($user);

        return $user;
    }

    public function test_bitrix_endpoints_require_authentication(): void
    {
        $this->getJson('/api/admin/bitrix/projects')->assertStatus(401);
        $this->postJson('/api/admin/bitrix/sync')->assertStatus(401);
        $this->postJson('/api/haiphat/bitrix/sync')->assertStatus(401);
        $this->postJson('/api/admin/bitrix/projects/1/sync')->assertStatus(401);
    }

    public function test_bitrix_endpoints_require_manage_projects_permission(): void
    {
        Sanctum::actingAs(User::factory()->create());

        $this->getJson('/api/admin/bitrix/projects')->assertStatus(403);
        $this->getJson('/api/admin/bitrix/tasks')->assertStatus(403);
        $this->postJson('/api/admin/bitrix/sync')->assertStatus(403);

        // Admin role also passes
        $admin = User::factory()->create();
        $adminRole = Role::create([
            'id' => (string) Str::uuid(),
            'name' => 'Admin',
            'description' => 'Administrator',
        ]);
        $admin->roles()->attach($adminRole->id);
        Sanctum::actingAs($admin);

        $this->getJson('/api/admin/bitrix/projects')->assertStatus(200);
    }

    public function test_sync_all_returns_422_when_webhook_url_is_missing(): void
    {
        config(['services.bitrix.inbound_webhook' => null]);
        $this->actingAsAuthorizedUser();

        $response = $this->postJson('/api/admin/bitrix/sync');

        $response->assertStatus(422)
            ->assertJson([
                'status' => 'error',
            ]);
    }

    public function test_sync_all_pulls_and_persists_users_customers_projects_and_tasks(): void
    {
        config(['services.bitrix.inbound_webhook' => 'https://example.bitrix24.vn/rest/1/secret/']);
        $this->actingAsAuthorizedUser();

        Http::fake([
            'https://example.bitrix24.vn/rest/1/secret/user.get.json' => Http::response([
                'result' => [
                    [
                        'ID' => '10',
                        'NAME' => 'Nguyen',
                        'LAST_NAME' => 'Van A',
                        'EMAIL' => 'a@haiphat.vn',
                        'WORK_POSITION' => 'Ky thuat',
                    ],
                ],
            ], 200),
            'https://example.bitrix24.vn/rest/1/secret/crm.contact.list.json' => Http::response([
                'result' => [
                    [
                        'ID' => '20',
                        'NAME' => 'Tran',
                        'LAST_NAME' => 'Thi B',
                        'PHONE' => [['VALUE' => '0901234567']],
                        'EMAIL' => [['VALUE' => 'b@customer.vn']],
                    ],
                ],
            ], 200),
            'https://example.bitrix24.vn/rest/1/secret/sonet_group.get.json' => Http::response([
                'result' => [
                    [
                        'ID' => '30',
                        'NAME' => 'Du an Thang May A',
                        'DESCRIPTION' => 'Bao tri dinh ky',
                        'PROJECT_DATE_START' => '2026-01-01T00:00:00+07:00',
                    ],
                ],
            ], 200),
            'https://example.bitrix24.vn/rest/1/secret/tasks.task.list.json' => Http::response([
                'result' => [
                    'tasks' => [
                        [
                            'id' => '40',
                            'groupId' => '30',
                            'title' => 'Kiem tra cap tai',
                            'description' => 'Chi tiet kiem tra',
                            'status' => '3',
                            'createdBy' => '10',
                            'responsibleId' => '10',
                            'deadline' => '2026-02-15T17:00:00+07:00',
                            'activityDate' => '2026-02-10T09:00:00+07:00',
                            'newCommentsCount' => 2,
                        ],
                    ],
                ],
            ], 200),
        ]);

        $response = $this->postJson('/api/admin/bitrix/sync');

        $response->assertStatus(200)
            ->assertJson([
                'status' => 'success',
                'summary' => [
                    'users' => 1,
                    'customers' => 1,
                    'projects' => 1,
                    'tasks' => 1,
                ],
            ]);

        $this->assertDatabaseHas('bitrix_users', [
            'bitrix_id' => '10',
            'name' => 'Nguyen Van A',
        ]);
        $this->assertDatabaseHas('bitrix_customers', [
            'bitrix_id' => '20',
            'name' => 'Tran Thi B',
            'phone' => '0901234567',
        ]);

        $project = BitrixProject::where('bitrix_id', '30')->first();
        $this->assertNotNull($project);
        $this->assertSame('Du an Thang May A', $project->name);
        $this->assertNotNull($project->end_date);

        $this->assertDatabaseHas('bitrix_tasks', [
            'bitrix_id' => '40',
            'project_id' => $project->id,
            'title' => 'Kiem tra cap tai',
            'new_comments_count' => 2,
        ]);
    }

    public function test_sync_project_pulls_tasks_for_specific_project(): void
    {
        config(['services.bitrix.inbound_webhook' => 'https://example.bitrix24.vn/rest/1/secret/']);
        $this->actingAsAuthorizedUser();

        $project = BitrixProject::create([
            'bitrix_id' => '99',
            'name' => 'Du an B',
        ]);

        Http::fake([
            'https://example.bitrix24.vn/rest/1/secret/tasks.task.list.json' => Http::response([
                'result' => [
                    'tasks' => [
                        [
                            'id' => '501',
                            'groupId' => '99',
                            'title' => 'Tac vu moi tu Bitrix',
                            'status' => '2',
                            'createdBy' => '1',
                            'responsibleId' => '2',
                            'deadline' => '2026-03-01T12:00:00+07:00',
                            'activityDate' => '2026-02-20T10:00:00+07:00',
                            'newCommentsCount' => 0,
                        ],
                    ],
                ],
            ], 200),
        ]);

        $response = $this->postJson("/api/haiphat/bitrix/projects/{$project->id}/sync");

        $response->assertStatus(200)
            ->assertJson([
                'status' => 'success',
                'summary' => [
                    'tasks' => 1,
                ],
            ]);

        $this->assertDatabaseHas('bitrix_tasks', [
            'bitrix_id' => '501',
            'project_id' => $project->id,
            'title' => 'Tac vu moi tu Bitrix',
        ]);

        $project->refresh();
        $this->assertNotNull($project->end_date);
    }

    public function test_sync_all_returns_502_when_bitrix_api_fails(): void
    {
        config(['services.bitrix.inbound_webhook' => 'https://example.bitrix24.vn/rest/1/secret/']);
        $this->actingAsAuthorizedUser();

        Http::fake([
            'https://example.bitrix24.vn/rest/1/secret/*' => Http::response(['error' => 'INVALID_CREDENTIALS'], 401),
        ]);

        $response = $this->postJson('/api/admin/bitrix/sync');

        $response->assertStatus(502)
            ->assertJson([
                'status' => 'error',
            ]);
    }

    public function test_read_endpoints_hide_raw_data_and_support_per_page_and_skip_resync_when_already_synced(): void
    {
        config(['services.bitrix.inbound_webhook' => 'https://example.bitrix24.vn/rest/1/secret/']);
        $this->actingAsAuthorizedUser();

        $customer = BitrixCustomer::create([
            'bitrix_id' => '700',
            'name' => 'Khach hang X',
            'phone' => '0988888888',
        ]);

        $project = BitrixProject::create([
            'bitrix_id' => '800',
            'name' => 'Du an X',
            'raw_data' => json_encode(['secret_blob' => 'huge']),
        ]);

        for ($i = 1; $i <= 15; $i++) {
            BitrixTask::create([
                'bitrix_id' => (string) (900 + $i),
                'project_id' => $project->id,
                'title' => "Task {$i}",
                'status' => '5',
                'details_synced_at' => now(),
                'raw_data' => json_encode([
                    'ufCrmTask' => ['C_700'],
                    'commentsCount' => 0,
                ]),
            ]);
        }

        Http::fake();

        $projectsRes = $this->getJson('/api/admin/bitrix/projects')->assertStatus(200);
        $this->assertArrayNotHasKey('raw_data', $projectsRes->json('data.0'));

        $tasksRes = $this->getJson("/api/admin/bitrix/tasks?project_id={$project->id}&per_page=10&page=2")
            ->assertStatus(200);
        $this->assertSame(10, $tasksRes->json('per_page'));
        $this->assertSame(2, $tasksRes->json('current_page'));
        $this->assertCount(5, $tasksRes->json('data'));
        $this->assertArrayNotHasKey('raw_data', $tasksRes->json('data.0'));
        $this->assertSame('Khach hang X', $tasksRes->json('data.0.customer_data.name'));

        $firstTaskId = $tasksRes->json('data.0.id');
        $detailRes = $this->getJson("/api/admin/bitrix/tasks/{$firstTaskId}")->assertStatus(200);
        $this->assertArrayNotHasKey('raw_data', $detailRes->json());

        // Because details_synced_at is set, no external Bitrix HTTP requests should be made
        Http::assertNothingSent();
    }

    public function test_sync_task_details_job_stores_non_image_attachments(): void
    {
        Storage::fake('public');
        config(['services.bitrix.inbound_webhook' => 'https://example.bitrix24.vn/rest/1/secret/']);

        $task = BitrixTask::create([
            'bitrix_id' => '555',
            'title' => 'Task co PDF',
            'raw_data' => json_encode([]),
        ]);

        Http::fake([
            'https://example.bitrix24.vn/rest/1/secret/task.commentitem.getlist.json' => Http::response([
                'result' => [
                    [
                        'ID' => '1001',
                        'POST_MESSAGE' => 'Gui bien ban nghiem thu',
                        'AUTHOR_ID' => '1',
                        'AUTHOR_NAME' => 'Ky thuat',
                        'POST_DATE' => '2026-03-01T10:00:00+07:00',
                        'ATTACHED_OBJECTS' => [
                            '888' => [
                                'NAME' => 'bien-ban.pdf',
                                'DOWNLOAD_URL' => 'https://example.bitrix24.vn/download/bien-ban.pdf',
                                'SIZE' => 2048,
                            ],
                        ],
                    ],
                ],
            ], 200),
            'https://example.bitrix24.vn/rest/1/secret/tasks.task.get.json' => Http::response([
                'result' => [
                    'task' => [
                        'id' => '555',
                        'auditorsData' => [],
                    ],
                ],
            ], 200),
            'https://example.bitrix24.vn/download/bien-ban.pdf' => Http::response('%PDF-1.4 fake pdf content', 200, [
                'Content-Type' => 'application/pdf',
            ]),
        ]);

        (new SyncBitrixTaskDetailsJob($task->id, $task->bitrix_id))->handle(app(BitrixService::class));

        $this->assertDatabaseHas('bitrix_task_files', [
            'bitrix_id' => '888',
            'task_id' => $task->id,
            'file_name' => 'bien-ban.pdf',
            'file_type' => 'pdf',
        ]);

        $file = $task->files()->first();
        Storage::disk('public')->assertExists($file->local_path);
        $this->assertNotNull($task->fresh()->details_synced_at);
    }

    public function test_webhook_rejects_invalid_token_when_configured(): void
    {
        config(['services.bitrix.outbound_token' => 'secret-token']);

        $this->postJson('/api/bitrix/webhook', [
            'event' => 'ONTASKUPDATE',
            'auth' => ['application_token' => 'wrong'],
        ])->assertStatus(403);
    }

    public function test_sync_all_only_syncs_new_records_with_id_greater_than_existing_max(): void
    {
        config(['services.bitrix.inbound_webhook' => 'https://example.bitrix24.vn/rest/1/secret/']);
        $this->actingAsAuthorizedUser();

        // Include '9' and '10' to verify numeric MAX comparison (10 > 9, not string '9' > '10')
        BitrixUser::create(['bitrix_id' => '9', 'name' => 'Old User 9']);
        BitrixUser::create(['bitrix_id' => '10', 'name' => 'Old User 10']);
        BitrixCustomer::create(['bitrix_id' => '20', 'name' => 'Old Customer 20']);
        $oldProject = BitrixProject::create(['bitrix_id' => '30', 'name' => 'Old Project 30']);
        BitrixTask::create([
            'bitrix_id' => '40',
            'project_id' => $oldProject->id,
            'title' => 'Old Task 40',
        ]);

        Http::fake([
            'https://example.bitrix24.vn/rest/1/secret/user.get.json' => Http::response([
                'result' => [
                    // Simulate endpoint returning an old user even with filter
                    ['ID' => '10', 'NAME' => 'Modified', 'LAST_NAME' => 'User 10'],
                    ['ID' => '11', 'NAME' => 'New', 'LAST_NAME' => 'User 11'],
                ],
            ], 200),
            'https://example.bitrix24.vn/rest/1/secret/crm.contact.list.json' => Http::response([
                'result' => [
                    ['ID' => '21', 'NAME' => 'New', 'LAST_NAME' => 'Customer 21'],
                ],
            ], 200),
            'https://example.bitrix24.vn/rest/1/secret/sonet_group.get.json' => Http::response([
                'result' => [
                    ['ID' => '31', 'NAME' => 'New Project 31'],
                ],
            ], 200),
            'https://example.bitrix24.vn/rest/1/secret/tasks.task.list.json' => Http::response([
                'result' => [
                    'tasks' => [
                        [
                            'id' => '41',
                            'groupId' => '31',
                            'title' => 'New Task 41',
                            'status' => '2',
                        ],
                    ],
                ],
            ], 200),
        ]);

        $response = $this->postJson('/api/admin/bitrix/sync');

        $response->assertStatus(200)
            ->assertJson([
                'status' => 'success',
                'summary' => [
                    'users' => 1,
                    'customers' => 1,
                    'projects' => 1,
                    'tasks' => 1,
                    'only_new' => true,
                ],
            ]);

        Http::assertSent(function ($request) {
            return str_ends_with($request->url(), 'user.get.json')
                && ($request->data()['filter']['>ID'] ?? null) === 10;
        });
        Http::assertSent(function ($request) {
            return str_ends_with($request->url(), 'crm.contact.list.json')
                && ($request->data()['filter']['>ID'] ?? null) === 20;
        });
        Http::assertSent(function ($request) {
            return str_ends_with($request->url(), 'sonet_group.get.json')
                && ($request->data()['FILTER']['>ID'] ?? null) === 30;
        });
        Http::assertSent(function ($request) {
            return str_ends_with($request->url(), 'tasks.task.list.json')
                && ($request->data()['filter']['>ID'] ?? null) === 40;
        });

        // Existing record was NOT overwritten
        $this->assertDatabaseHas('bitrix_users', [
            'bitrix_id' => '10',
            'name' => 'Old User 10',
        ]);
        // New records were inserted
        $this->assertDatabaseHas('bitrix_users', ['bitrix_id' => '11', 'name' => 'New User 11']);
        $this->assertDatabaseHas('bitrix_customers', ['bitrix_id' => '21', 'name' => 'New Customer 21']);
        $newProject = BitrixProject::where('bitrix_id', '31')->first();
        $this->assertNotNull($newProject);
        $this->assertDatabaseHas('bitrix_tasks', [
            'bitrix_id' => '41',
            'project_id' => $newProject->id,
            'title' => 'New Task 41',
        ]);
    }

    public function test_sync_all_with_full_flag_updates_existing_records(): void
    {
        config(['services.bitrix.inbound_webhook' => 'https://example.bitrix24.vn/rest/1/secret/']);
        $this->actingAsAuthorizedUser();

        BitrixProject::create(['bitrix_id' => '30', 'name' => 'Old Project Name']);

        Http::fake([
            'https://example.bitrix24.vn/rest/1/secret/user.get.json' => Http::response(['result' => []], 200),
            'https://example.bitrix24.vn/rest/1/secret/crm.contact.list.json' => Http::response(['result' => []], 200),
            'https://example.bitrix24.vn/rest/1/secret/sonet_group.get.json' => Http::response([
                'result' => [
                    ['ID' => '30', 'NAME' => 'Updated Project Name'],
                ],
            ], 200),
            'https://example.bitrix24.vn/rest/1/secret/tasks.task.list.json' => Http::response(['result' => ['tasks' => []]], 200),
        ]);

        $response = $this->postJson('/api/admin/bitrix/sync?full=1');

        $response->assertStatus(200)
            ->assertJson([
                'status' => 'success',
                'summary' => [
                    'projects' => 1,
                    'only_new' => false,
                ],
            ]);

        Http::assertSent(function ($request) {
            return str_ends_with($request->url(), 'sonet_group.get.json')
                && !isset($request->data()['FILTER']);
        });

        $this->assertDatabaseHas('bitrix_projects', [
            'bitrix_id' => '30',
            'name' => 'Updated Project Name',
        ]);
    }

    public function test_bitrix_service_uses_r2_disk_when_configured_and_falls_back_when_incomplete(): void
    {
        Storage::fake('public');
        Storage::fake('bitrix_r2');

        config([
            'services.bitrix.disk' => 'bitrix_r2',
            'filesystems.disks.bitrix_r2.key' => '',
            'filesystems.disks.bitrix_r2.secret' => '',
            'filesystems.disks.bitrix_r2.bucket' => '',
            'filesystems.disks.bitrix_r2.endpoint' => '',
        ]);

        $service = app(BitrixService::class);
        $this->assertSame('public', $service->getStorageDiskName());

        config([
            'filesystems.disks.bitrix_r2.key' => 'test-key',
            'filesystems.disks.bitrix_r2.secret' => 'test-secret',
            'filesystems.disks.bitrix_r2.bucket' => 'haiphat-bitrix',
            'filesystems.disks.bitrix_r2.endpoint' => 'https://example.r2.cloudflarestorage.com',
        ]);

        $this->assertSame('bitrix_r2', $service->getStorageDiskName());

        Http::fake([
            'https://example.bitrix24.vn/download/sample.pdf' => Http::response('%PDF-1.4 content', 200, [
                'Content-Type' => 'application/pdf',
            ]),
        ]);

        $stored = $service->downloadTaskFile('https://example.bitrix24.vn/download/sample.pdf', 'sample.pdf');

        $this->assertNotNull($stored);
        Storage::disk('bitrix_r2')->assertExists($stored['local_path']);
        Storage::disk('public')->assertMissing($stored['local_path']);
        $this->assertTrue($service->fileExists($stored['local_path']));
    }
}
