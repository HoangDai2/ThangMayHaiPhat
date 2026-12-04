<?php

namespace App\Http\Controllers;

use App\Models\Permission;

class PermissionController extends Controller
{
    public function index()
    {
        $permissions = Permission::orderBy('created_at', 'asc')
            ->orderBy('name', 'asc')
            ->get();

        return response()->json($permissions);
    }
}
