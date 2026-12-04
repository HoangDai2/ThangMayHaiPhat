<?php

namespace App\Http\Controllers;

use App\Models\Role;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class RoleController extends Controller
{
    public function index()
    {
        $roles = Role::with('permissions')
            ->orderBy('created_at', 'asc')
            ->get();

        return response()->json($roles);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255|unique:roles,name',
            'description' => 'nullable|string|max:500',
            'permissions' => 'nullable|array',
            'permissions.*' => 'uuid|exists:permissions,id',
        ], [
            'name.required' => 'Vui lòng nhập tên vai trò.',
            'name.unique' => 'Tên vai trò đã tồn tại.',
        ]);

        $role = Role::create([
            'id' => (string) Str::uuid(),
            'name' => trim($validated['name']),
            'description' => $validated['description'] ?? null,
        ]);

        if (array_key_exists('permissions', $validated)) {
            $role->permissions()->sync($validated['permissions'] ?? []);
        }

        return response()->json($role->load('permissions'), 201);
    }

    public function show($id)
    {
        $role = Role::with('permissions')->findOrFail($id);
        return response()->json($role);
    }

    public function update(Request $request, $id)
    {
        $role = Role::findOrFail($id);

        $validated = $request->validate([
            'name' => 'sometimes|required|string|max:255|unique:roles,name,' . $id,
            'description' => 'nullable|string|max:500',
            'permissions' => 'sometimes|array',
            'permissions.*' => 'uuid|exists:permissions,id',
        ], [
            'name.required' => 'Vui lòng nhập tên vai trò.',
            'name.unique' => 'Tên vai trò đã tồn tại.',
        ]);

        if ($role->name === 'Admin' && isset($validated['name']) && trim($validated['name']) !== 'Admin') {
            return response()->json([
                'message' => 'Không thể đổi tên vai trò Admin mặc định.'
            ], 403);
        }

        $updateData = [];
        if (array_key_exists('name', $validated)) {
            $updateData['name'] = trim($validated['name']);
        }
        if (array_key_exists('description', $validated)) {
            $updateData['description'] = $validated['description'];
        }

        if (!empty($updateData)) {
            $role->update($updateData);
        }

        if (array_key_exists('permissions', $validated) && $role->name !== 'Admin') {
            $role->permissions()->sync($validated['permissions'] ?? []);
        }

        return response()->json($role->load('permissions'));
    }

    public function destroy($id)
    {
        $role = Role::findOrFail($id);

        if ($role->name === 'Admin') {
            return response()->json([
                'message' => 'Không thể xóa vai trò Admin mặc định.'
            ], 403);
        }

        $role->permissions()->detach();
        $role->users()->detach();
        $role->delete();

        return response()->json(null, 204);
    }
}
