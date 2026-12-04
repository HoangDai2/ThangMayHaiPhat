<?php

namespace App\Http\Controllers;

use App\Models\Role;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

class UserController extends Controller
{
    public function index()
    {
        $users = User::with(['roles.permissions', 'permissions'])
            ->latest()
            ->get();

        return response()->json($users);
    }

    public function show($id)
    {
        $user = User::with(['roles.permissions', 'permissions'])->findOrFail($id);
        return response()->json($user);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'required|string|email|max:255|unique:users,email',
            'password' => 'required|string|min:6',
            'roles' => 'nullable|array',
            'roles.*' => 'uuid|exists:roles,id',
            'permissions' => 'nullable|array',
            'permissions.*' => 'uuid|exists:permissions,id',
        ], [
            'name.required' => 'Vui lòng nhập họ tên.',
            'email.required' => 'Vui lòng nhập email.',
            'email.email' => 'Email không đúng định dạng.',
            'email.unique' => 'Email này đã được sử dụng.',
            'password.required' => 'Vui lòng nhập mật khẩu.',
            'password.min' => 'Mật khẩu phải có ít nhất 6 ký tự.',
        ]);

        if (!empty($validated['roles']) && !$request->user()->isAdmin()) {
            $adminRole = Role::where('name', 'Admin')->first();
            if ($adminRole && in_array($adminRole->id, $validated['roles'], true)) {
                return response()->json([
                    'message' => 'Chỉ Quản trị viên cấp cao mới có quyền gán vai trò Admin.'
                ], 403);
            }
        }

        $user = User::create([
            'name' => trim($validated['name']),
            'email' => strtolower(trim($validated['email'])),
            'password' => Hash::make($validated['password']),
        ]);

        if (array_key_exists('roles', $validated)) {
            $user->roles()->sync($validated['roles'] ?? []);
        }

        if (array_key_exists('permissions', $validated)) {
            $user->permissions()->sync($validated['permissions'] ?? []);
        }

        return response()->json($user->load(['roles.permissions', 'permissions']), 201);
    }

    public function update(Request $request, $id)
    {
        $user = User::findOrFail($id);

        // Prevent non-admin users with 'manage-users' from altering Admin accounts
        if ($user->isAdmin() && !$request->user()->isAdmin()) {
            return response()->json([
                'message' => 'Chỉ Quản trị viên cấp cao mới có quyền sửa tài khoản Admin.'
            ], 403);
        }

        $validated = $request->validate([
            'name' => 'sometimes|required|string|max:255',
            'email' => 'sometimes|required|string|email|max:255|unique:users,email,' . $id,
            'password' => 'nullable|string|min:6',
            'roles' => 'sometimes|array',
            'roles.*' => 'uuid|exists:roles,id',
            'permissions' => 'sometimes|array',
            'permissions.*' => 'uuid|exists:permissions,id',
        ], [
            'name.required' => 'Họ tên không được để trống.',
            'email.required' => 'Email không được để trống.',
            'email.email' => 'Email không đúng định dạng.',
            'email.unique' => 'Email này đã được sử dụng.',
            'password.min' => 'Mật khẩu phải có ít nhất 6 ký tự.',
        ]);

        $adminRole = Role::where('name', 'Admin')->first();
        if (array_key_exists('roles', $validated)) {
            $newRoles = $validated['roles'] ?? [];
            if ($adminRole) {
                $assigningAdmin = in_array($adminRole->id, $newRoles, true);
                if ($assigningAdmin && !$request->user()->isAdmin()) {
                    return response()->json([
                        'message' => 'Chỉ Quản trị viên cấp cao mới có quyền gán vai trò Admin.'
                    ], 403);
                }
                if ($user->id === $request->user()->id && $user->isAdmin() && !$assigningAdmin) {
                    return response()->json([
                        'message' => 'Bạn không thể tự gỡ vai trò Admin của chính mình.'
                    ], 400);
                }
            }
        }

        $data = [];
        if (array_key_exists('name', $validated)) {
            $data['name'] = trim($validated['name']);
        }
        if (array_key_exists('email', $validated)) {
            $data['email'] = strtolower(trim($validated['email']));
        }
        if (!empty($validated['password'])) {
            $data['password'] = Hash::make($validated['password']);
        }

        if (!empty($data)) {
            $user->update($data);
        }

        if (array_key_exists('roles', $validated)) {
            $user->roles()->sync($validated['roles'] ?? []);
        }

        if (array_key_exists('permissions', $validated)) {
            $user->permissions()->sync($validated['permissions'] ?? []);
        }

        return response()->json($user->load(['roles.permissions', 'permissions']));
    }

    public function destroy(Request $request, $id)
    {
        $user = User::findOrFail($id);

        if ($user->isAdmin() && !$request->user()->isAdmin()) {
            return response()->json([
                'message' => 'Bạn không thể xóa tài khoản Quản trị viên.'
            ], 403);
        }

        if ($user->id === $request->user()->id) {
            return response()->json([
                'message' => 'Bạn không thể tự xóa tài khoản của chính mình.'
            ], 400);
        }

        $user->permissions()->detach();
        $user->roles()->detach();
        $user->tokens()->delete();
        $user->delete();

        return response()->json(null, 204);
    }
}
