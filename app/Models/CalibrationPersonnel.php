<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class CalibrationPersonnel extends Model
{
    use HasFactory;

    protected $table = 'calibration_personnel';

    protected $fillable = [
        'role_type',
        'name',
        'position',
    ];
}
