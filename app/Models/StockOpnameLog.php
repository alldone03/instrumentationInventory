<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Storage;

class StockOpnameLog extends Model
{
    use HasFactory;

    protected $fillable = [
        'item_id',
        'user_id',
        'type',
        'previous_system_stock',
        'previous_actual_stock',
        'new_actual_stock',
        'incoming_qty',
        'po_number',
        'arrival_date',
        'photo_path',
        'opname_at',
    ];

    protected $casts = [
        'previous_system_stock' => 'integer',
        'previous_actual_stock' => 'integer',
        'new_actual_stock' => 'integer',
        'incoming_qty' => 'integer',
        'opname_at' => 'datetime',
    ];

    protected $appends = [
        'photo_url',
    ];

    public function getPhotoUrlAttribute(): ?string
    {
        if (!$this->photo_path) {
            return null;
        }
        if (str_starts_with($this->photo_path, 'http://') || str_starts_with($this->photo_path, 'https://')) {
            return $this->photo_path;
        }
        return Storage::url($this->photo_path);
    }

    public function item(): BelongsTo
    {
        return $this->belongsTo(Item::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
