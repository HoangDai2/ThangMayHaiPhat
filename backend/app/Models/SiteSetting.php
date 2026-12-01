<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SiteSetting extends Model
{
    protected $fillable = ['key', 'value'];

    public static function getBool(string $key, bool $default = false): bool
    {
        $row = static::where('key', $key)->first();
        if (!$row) {
            return $default;
        }
        return in_array(strtolower((string) $row->value), ['1', 'true', 'on', 'yes'], true);
    }

    public static function setBool(string $key, bool $enabled): void
    {
        static::updateOrCreate(
            ['key' => $key],
            ['value' => $enabled ? '1' : '0']
        );
    }
}
