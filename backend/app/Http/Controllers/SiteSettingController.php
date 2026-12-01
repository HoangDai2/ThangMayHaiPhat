<?php

namespace App\Http\Controllers;

use App\Models\SiteSetting;
use Illuminate\Http\Request;

class SiteSettingController extends Controller
{
    public function publicIndex()
    {
        return response()->json([
            'drawing_tool_enabled' => SiteSetting::getBool('drawing_tool_enabled', false),
        ]);
    }

    public function update(Request $request)
    {
        $validated = $request->validate([
            'drawing_tool_enabled' => 'required|boolean',
        ]);

        SiteSetting::setBool('drawing_tool_enabled', (bool) $validated['drawing_tool_enabled']);

        return response()->json([
            'drawing_tool_enabled' => SiteSetting::getBool('drawing_tool_enabled', false),
        ]);
    }
}
