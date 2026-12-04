<?php

namespace Tests\Feature;

use App\Models\Permission;
use App\Models\Role;
use App\Models\User;
use Database\Seeders\PermissionsTableSeeder;
use Database\Seeders\RolesTableSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class RolePermissionTest extends TestCase
{
    use RefreshDatabase;

    protected Role $adminRole;
    protected User $adminUser;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(PermissionsTableSeeder::class);
        $this->seed(RolesTableSeeder::class);

        $this->adminRole = Role::where('name', 'Admin')->firstOrFail();
        $this->adminUser = User::factory()->create([
            'email' => 'superadmin@example.com',
        ]);
        $this->adminUser->roles()->attach($this->adminRole->id);
    }

    public function test_permissions_seeder_has_updated_permissions_including_faqs_and_settings(): void
    {
        $names = Permission::pluck('name')->all();

        $this->assertContains('manage-faqs', $names);
        $this->assertContains('manage-settings', $names);
        $this->assertContains('manage-users', $names);
        $this->assertNotContains('manage-services', $names);
        $this->assertNotContains('manage-banners', $names);
    }

    public function test_admin_can_create_update_and_delete_role_with_synced_permissions(): void
    {
        Sanctum::actingAs($this->adminUser);

        $faqsPerm = Permission::where('name', 'manage-faqs')->firstOrFail();
        $articlesPerm = Permission::where('name', 'manage-articles')->firstOrFail();

        // Create role with manage-faqs
        $createRes = $this->postJson('/api/roles', [
            'name' => 'Biên tập viên',
            'description' => 'Quản lý nội dung và FAQs',
            'permissions' => [$faqsPerm->id],
        ]);

        $createRes->assertStatus(201)
            ->assertJsonPath('name', 'Biên tập viên')
            ->assertJsonCount(1, 'permissions');

        $roleId = $createRes->json('id');

        // Update role permissions to manage-articles
        $updateRes = $this->putJson("/api/roles/{$roleId}", [
            'name' => 'Biên tập viên cấp cao',
            'permissions' => [$articlesPerm->id, $faqsPerm->id],
        ]);

        $updateRes->assertStatus(200)
            ->assertJsonPath('name', 'Biên tập viên cấp cao')
            ->assertJsonCount(2, 'permissions');

        // List roles returns permissions relationship
        $listRes = $this->getJson('/api/roles');
        $listRes->assertStatus(200);
        $found = collect($listRes->json())->firstWhere('id', $roleId);
        $this->assertNotNull($found);
        $this->assertCount(2, $found['permissions']);

        // Cannot rename or delete default Admin role
        $this->putJson("/api/roles/{$this->adminRole->id}", ['name' => 'Other'])
            ->assertStatus(403);
        $this->deleteJson("/api/roles/{$this->adminRole->id}")
            ->assertStatus(403);

        // Delete custom role succeeds
        $this->deleteJson("/api/roles/{$roleId}")->assertStatus(204);
        $this->assertDatabaseMissing('roles', ['id' => $roleId]);
    }

    public function test_user_inherits_permissions_from_assigned_roles_and_direct_permissions(): void
    {
        $faqsPerm = Permission::where('name', 'manage-faqs')->firstOrFail();
        $settingsPerm = Permission::where('name', 'manage-settings')->firstOrFail();

        $faqRole = Role::create([
            'id' => (string) Str::uuid(),
            'name' => 'Hỗ trợ FAQs',
            'description' => 'Chỉ quản lý FAQs',
        ]);
        $faqRole->permissions()->sync([$faqsPerm->id]);

        // Admin creates staff with role + direct permission
        Sanctum::actingAs($this->adminUser);
        $createUserRes = $this->postJson('/api/users', [
            'name' => 'Nhân viên A',
            'email' => 'staff@example.com',
            'password' => 'secret123',
            'roles' => [$faqRole->id],
            'permissions' => [$settingsPerm->id],
        ]);
        $createUserRes->assertStatus(201)
            ->assertJsonCount(1, 'roles')
            ->assertJsonCount(1, 'permissions');

        $staff = User::where('email', 'staff@example.com')->firstOrFail();

        Sanctum::actingAs($staff);

        // /api/user returns roles.permissions and direct permissions
        $this->getJson('/api/user')
            ->assertStatus(200)
            ->assertJsonCount(1, 'roles')
            ->assertJsonCount(1, 'roles.0.permissions')
            ->assertJsonCount(1, 'permissions');

        // Permitted via role: /api/faqs
        $this->getJson('/api/faqs')->assertStatus(200);

        // Permitted via direct permission: PUT /api/settings
        $this->putJson('/api/settings', ['drawing_tool_enabled' => true])->assertStatus(200);

        // Forbidden: /api/projects & /api/users
        $this->getJson('/api/projects')->assertStatus(403);
        $this->getJson('/api/users')->assertStatus(403);
    }

    public function test_non_admin_with_manage_users_cannot_alter_admin_or_assign_admin_role(): void
    {
        $manageUsersPerm = Permission::where('name', 'manage-users')->firstOrFail();
        $manager = User::factory()->create(['email' => 'hr@example.com']);
        $manager->permissions()->sync([$manageUsersPerm->id]);

        Sanctum::actingAs($manager);

        // Can list users
        $this->getJson('/api/users')->assertStatus(200);

        // Cannot create user with Admin role
        $this->postJson('/api/users', [
            'name' => 'Fake Admin',
            'email' => 'fakeadmin@example.com',
            'password' => 'secret123',
            'roles' => [$this->adminRole->id],
        ])->assertStatus(403);

        // Cannot edit or delete existing Admin user
        $this->putJson("/api/users/{$this->adminUser->id}", [
            'name' => 'Hacked Admin',
        ])->assertStatus(403);

        $this->deleteJson("/api/users/{$this->adminUser->id}")
            ->assertStatus(403);

        // Can create normal staff
        $this->postJson('/api/users', [
            'name' => 'Normal Staff',
            'email' => 'normal@example.com',
            'password' => 'secret123',
            'roles' => [],
            'permissions' => [],
        ])->assertStatus(201);
    }

    public function test_admin_cannot_remove_own_admin_role_or_delete_self(): void
    {
        Sanctum::actingAs($this->adminUser);

        $this->putJson("/api/users/{$this->adminUser->id}", [
            'roles' => [],
        ])->assertStatus(400);

        $this->deleteJson("/api/users/{$this->adminUser->id}")
            ->assertStatus(400);
    }
}
