<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Storage;

class CalibrationPersonnel extends Model
{
    use HasFactory;

    protected $table = 'calibration_personnel';

    protected $fillable = [
        'role_type',
        'name',
        'position',
        'signature_path',
    ];

    protected $appends = [
        'signature_url',
    ];

    public function getSignatureUrlAttribute(): ?string
    {
        if (!$this->signature_path) {
            return null;
        }
        if (str_starts_with($this->signature_path, 'http://') || str_starts_with($this->signature_path, 'https://')) {
            return $this->signature_path;
        }
        return url(Storage::url($this->signature_path));
    }
}
