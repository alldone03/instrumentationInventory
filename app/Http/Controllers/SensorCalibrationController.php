<?php

namespace App\Http\Controllers;

use App\Models\SensorCalibration;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class SensorCalibrationController extends Controller
{
    public function index(Request $request): Response
    {
        $search = trim((string) $request->input('search', ''));
        $status = trim((string) $request->input('approval_status', ''));

        $query = SensorCalibration::with(['user', 'approver'])
            ->orderByDesc('calibration_date')
            ->orderByDesc('id');

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('tag_number', 'like', "%{$search}%")
                    ->orWhere('instrument_name', 'like', "%{$search}%")
                    ->orWhere('document_number', 'like', "%{$search}%")
                    ->orWhere('location', 'like', "%{$search}%")
                    ->orWhere('calibrator_name', 'like', "%{$search}%");
            });
        }

        if ($status !== '') {
            $query->where('approval_status', $status);
        }

        $calibrations = $query->paginate(15)->withQueryString();

        return Inertia::render('Calibrations/Index', [
            'calibrations' => $calibrations,
            'filters' => [
                'search' => $search,
                'approval_status' => $status,
            ],
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('Calibrations/Create');
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $this->validateCalibration($request);
        $validated['user_id'] = $request->user()->id;
        $validated['approval_status'] = 'pending';

        $calibration = SensorCalibration::create($validated);

        return redirect()
            ->route('calibrations.show', $calibration->id)
            ->with('success', "Lembar kalibrasi {$calibration->tag_number} berhasil disimpan dan menunggu persetujuan.");
    }

    public function show(SensorCalibration $calibration): Response
    {
        $calibration->load(['user', 'approver']);

        return Inertia::render('Calibrations/Show', [
            'calibration' => $calibration,
        ]);
    }

    public function edit(Request $request, SensorCalibration $calibration): Response
    {
        if (!$request->user() || !$request->user()->canManageItems()) {
            abort(403, 'Hanya Admin / Supervisor yang dapat mengedit data kalibrasi.');
        }

        return Inertia::render('Calibrations/Edit', [
            'calibration' => $calibration,
        ]);
    }

    public function update(Request $request, SensorCalibration $calibration): RedirectResponse
    {
        if (!$request->user() || !$request->user()->canManageItems()) {
            abort(403, 'Hanya Admin / Supervisor yang dapat mengedit data kalibrasi.');
        }

        $validated = $this->validateCalibration($request);
        $calibration->update($validated);

        return redirect()
            ->route('calibrations.show', $calibration->id)
            ->with('success', "Data kalibrasi {$calibration->tag_number} berhasil diperbarui.");
    }

    public function approve(Request $request, SensorCalibration $calibration): RedirectResponse
    {
        $user = $request->user();
        if (!$user || !$user->canManageItems()) {
            abort(403, 'Anda tidak memiliki hak akses untuk menyetujui kalibrasi ini.');
        }

        $validated = $request->validate([
            'action' => ['required', 'in:approve,reject'],
            'approver_name' => ['nullable', 'string', 'max:255'],
            'approver_position' => ['nullable', 'string', 'max:255'],
            'approver_date' => ['nullable', 'date'],
            'rejection_reason' => ['required_if:action,reject', 'nullable', 'string', 'min:3'],
        ]);

        if ($validated['action'] === 'approve') {
            $calibration->update([
                'approval_status' => 'approved',
                'approved_by' => $user->id,
                'approver_name' => $validated['approver_name'] ?: $user->name,
                'approver_position' => $validated['approver_position'] ?: strtoupper($user->role),
                'approver_date' => $validated['approver_date'] ?: now()->toDateString(),
                'rejection_reason' => null,
            ]);

            return redirect()->back()->with('success', "Kalibrasi {$calibration->tag_number} berhasil disetujui.");
        }

        $calibration->update([
            'approval_status' => 'rejected',
            'approved_by' => $user->id,
            'approver_name' => $validated['approver_name'] ?: $user->name,
            'approver_position' => $validated['approver_position'] ?: strtoupper($user->role),
            'approver_date' => $validated['approver_date'] ?: now()->toDateString(),
            'rejection_reason' => $validated['rejection_reason'],
        ]);

        return redirect()->back()->with('success', "Kalibrasi {$calibration->tag_number} ditolak.");
    }

    public function destroy(Request $request, SensorCalibration $calibration): RedirectResponse
    {
        if (!$request->user() || !$request->user()->isTknoAdmin()) {
            abort(403, 'Hanya TKNO Admin yang dapat menghapus data kalibrasi.');
        }

        $tag = $calibration->tag_number;
        $calibration->delete();

        return redirect()->route('calibrations.index')->with('success', "Data kalibrasi {$tag} berhasil dihapus.");
    }

    private function validateCalibration(Request $request): array
    {
        return $request->validate([
            'document_number' => ['nullable', 'string', 'max:100'],
            'revision_number' => ['nullable', 'string', 'max:50'],
            'issue_date' => ['nullable', 'date'],
            'tag_number' => ['required', 'string', 'max:100'],
            'instrument_name' => ['required', 'string', 'max:255'],
            'location' => ['nullable', 'string', 'max:255'],
            'lrv' => ['nullable', 'string', 'max:50'],
            'urv' => ['nullable', 'string', 'max:50'],
            'range_unit' => ['nullable', 'string', 'max:50'],
            'manufacturer' => ['nullable', 'string', 'max:150'],
            'model_type' => ['nullable', 'string', 'max:150'],
            'serial_number' => ['nullable', 'string', 'max:150'],
            'output_signal' => ['nullable', 'string', 'max:100'],
            'calibration_date' => ['nullable', 'date'],
            'due_date' => ['nullable', 'date'],
            'tolerance_percent' => ['nullable', 'numeric', 'min:0'],
            'ambient_condition' => ['nullable', 'string', 'max:150'],
            'reference_standards' => ['nullable', 'array'],
            'test_points' => ['nullable', 'array'],
            'max_error_as_found' => ['nullable', 'numeric'],
            'max_error_as_left' => ['nullable', 'numeric'],
            'status_as_found' => ['nullable', 'string', 'max:50'],
            'status_as_left' => ['nullable', 'string', 'max:50'],
            'suitability_status' => ['nullable', 'string', 'max:100'],
            'adjustment_notes' => ['nullable', 'string'],
            'recommendation_notes' => ['nullable', 'string'],
            'calibrator_name' => ['nullable', 'string', 'max:255'],
            'calibrator_position' => ['nullable', 'string', 'max:255'],
            'calibrator_date' => ['nullable', 'date'],
        ]);
    }
}
