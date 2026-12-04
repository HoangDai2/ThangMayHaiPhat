<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class BitrixTaskFile extends Model
{
    use HasFactory;
    protected $guarded = [];
    protected $hidden = ['raw_data'];

    protected $appends = ['url'];

    public function getUrlAttribute()
    {
        return $this->file_url;
    }
}

