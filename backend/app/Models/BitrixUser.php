<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class BitrixUser extends Model
{
    use HasFactory;
    protected $guarded = [];
    protected $hidden = ['raw_data'];
}
