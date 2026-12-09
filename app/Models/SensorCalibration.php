<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SensorCalibration extends Model
{
    use HasFactory;

    protected $fillable = [
        'user_id',
        'document_number',
        'revision_number',
        'issue_date',
        'tag_number',
        'instrument_name',
        'location',
        'lrv',
        'urv',
        'range_unit',
        'manufacturer',
        'model_type',
        'serial_number',
        'output_signal',
        'calibration_date',
        'due_date',
        'tolerance_percent',
        'ambient_condition',
        'reference_standards',
        'test_points',
        'max_error_as_found',
        'max_error_as_left',
        'status_as_found',
        'status_as_left',
        'suitability_status',
        'adjustment_notes',
        'recommendation_notes',
        'calibrator_name',
        'calibrator_position',
        'calibrator_date',
        'approval_status',
        'approved_by',
        'approver_name',
        'approver_position',
        'approver_date',
        'rejection_reason',
    ];

    protected $casts = [
        'issue_date' => 'date:Y-m-d',
        'calibration_date' => 'date:Y-m-d',
        'due_date' => 'date:Y-m-d',
        'calibrator_date' => 'date:Y-m-d',
        'approver_date' => 'date:Y-m-d',
        'tolerance_percent' => 'float',
        'max_error_as_found' => 'float',
        'max_error_as_left' => 'float',
        'reference_standards' => 'array',
        'test_points' => 'array',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function approver(): BelongsTo
    {
        return $this->belongsTo(User::class, 'approved_by');
    }
}
