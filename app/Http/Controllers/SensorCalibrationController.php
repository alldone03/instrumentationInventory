<?php

namespace App\Http\Controllers;

use App\Models\CalibrationPersonnel;
use App\Models\SensorCalibration;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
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
                    ->orWhere('calibrator_name', 'like', "%{$search}%")
                    ->orWhere('approver_name', 'like', "%{$search}%");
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
        return Inertia::render('Calibrations/Create', $this->getFormSuggestions());
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $this->validateCalibration($request, true);
        $uutPhoto = $request->file('uut_photo');
        unset($validated['uut_photo'], $validated['remove_uut_photo']);

        $calibration = DB::transaction(function () use ($request, $validated, $uutPhoto) {
            $validated['user_id'] = $request->user()->id;
            $validated['document_number'] = $this->generateDocumentNumber();
            $validated['instrument_name'] = $validated['instrument_name'] ?? $validated['tag_number'];
            $validated['approval_status'] = 'pending';

            if ($uutPhoto) {
                $validated['uut_photo_path'] = $uutPhoto->store('calibrations', 'public');
            }

            $this->syncPersonnel('calibrator', $validated['calibrator_name'] ?? null, $validated['calibrator_position'] ?? null, $validated['calibrator_signature'] ?? null);
            $this->syncPersonnel('supervisor', $validated['approver_name'] ?? null, $validated['approver_position'] ?? null, $validated['approver_signature'] ?? null);

            return SensorCalibration::create($validated);
        });

        return redirect()
            ->route('calibrations.show', $calibration->id)
            ->with('success', "Lembar kalibrasi {$calibration->document_number} ({$calibration->tag_number}) berhasil disimpan.");
    }

    public function show(SensorCalibration $calibration): Response
    {
        $calibration->load(['user', 'approver']);

        return Inertia::render('Calibrations/Show', array_merge(
            ['calibration' => $calibration],
            $this->getFormSuggestions()
        ));
    }

    public function edit(Request $request, SensorCalibration $calibration): Response
    {
        if (!$request->user() || !$request->user()->canManageItems()) {
            abort(403, 'Hanya Admin / Supervisor yang dapat mengedit data kalibrasi.');
        }

        return Inertia::render('Calibrations/Edit', array_merge(
            ['calibration' => $calibration],
            $this->getFormSuggestions()
        ));
    }

    public function update(Request $request, SensorCalibration $calibration): RedirectResponse
    {
        if (!$request->user() || !$request->user()->canManageItems()) {
            abort(403, 'Hanya Admin / Supervisor yang dapat mengedit data kalibrasi.');
        }

        $validated = $this->validateCalibration($request, false);
        $uutPhoto = $request->file('uut_photo');
        $removePhoto = $request->boolean('remove_uut_photo');
        unset($validated['uut_photo'], $validated['remove_uut_photo']);

        // Jangan timpa document_number otomatis jika kosong
        if (empty($validated['document_number'])) {
            unset($validated['document_number']);
        }
        $validated['instrument_name'] = $validated['instrument_name'] ?? $validated['tag_number'];

        if ($removePhoto && $calibration->uut_photo_path) {
            Storage::disk('public')->delete($calibration->uut_photo_path);
            $validated['uut_photo_path'] = null;
        }
        if ($uutPhoto) {
            if ($calibration->uut_photo_path) {
                Storage::disk('public')->delete($calibration->uut_photo_path);
            }
            $validated['uut_photo_path'] = $uutPhoto->store('calibrations', 'public');
        }

        $this->syncPersonnel('calibrator', $validated['calibrator_name'] ?? null, $validated['calibrator_position'] ?? null, $validated['calibrator_signature'] ?? null);
        $this->syncPersonnel('supervisor', $validated['approver_name'] ?? null, $validated['approver_position'] ?? null, $validated['approver_signature'] ?? null);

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
            'approver_name' => ['required', 'string', 'max:255'],
            'approver_position' => ['nullable', 'string', 'max:255'],
            'approver_date' => ['nullable', 'date'],
            'approver_signature' => ['nullable', 'string'],
            'rejection_reason' => ['required_if:action,reject', 'nullable', 'string', 'min:3'],
        ], [
            'approver_name.required' => 'Nama Supervisor / Engineer wajib diisi.',
        ]);

        $this->syncPersonnel('supervisor', $validated['approver_name'], $validated['approver_position'] ?? null, $validated['approver_signature'] ?? null);

        if ($validated['action'] === 'approve') {
            $calibration->update([
                'approval_status' => 'approved',
                'approved_by' => $user->id,
                'approver_name' => $validated['approver_name'],
                'approver_position' => $validated['approver_position'] ?: strtoupper($user->role),
                'approver_date' => $validated['approver_date'] ?: now()->toDateString(),
                'approver_signature' => $validated['approver_signature'] ?: $calibration->approver_signature,
                'rejection_reason' => null,
            ]);

            return redirect()->back()->with('success', "Kalibrasi {$calibration->tag_number} berhasil disetujui.");
        }

        $calibration->update([
            'approval_status' => 'rejected',
            'approved_by' => $user->id,
            'approver_name' => $validated['approver_name'],
            'approver_position' => $validated['approver_position'] ?: strtoupper($user->role),
            'approver_date' => $validated['approver_date'] ?: now()->toDateString(),
            'approver_signature' => $validated['approver_signature'] ?: $calibration->approver_signature,
            'rejection_reason' => $validated['rejection_reason'],
        ]);

        return redirect()->back()->with('success', "Kalibrasi {$calibration->tag_number} ditolak.");
    }

    public function storePersonnel(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'role_type' => ['required', 'in:calibrator,supervisor'],
            'name' => ['required', 'string', 'max:255'],
            'position' => ['nullable', 'string', 'max:255'],
            'signature' => ['nullable', 'file', 'image', 'max:5120'],
            'signature_url' => ['nullable', 'url', 'max:2000'],
        ], [
            'signature.image' => 'File TTD harus berupa gambar (PNG/JPG/WEBP).',
            'signature_url.url' => 'Format link TTD tidak valid. Pastikan diawali https:// atau http://.',
        ]);

        $cleanName = trim($validated['name']);
        $cleanPos = trim((string) ($validated['position'] ?? ''));

        $personnel = CalibrationPersonnel::firstOrNew([
            'role_type' => $validated['role_type'],
            'name' => $cleanName,
        ]);

        if ($cleanPos !== '') {
            $personnel->position = $cleanPos;
        }

        if ($request->hasFile('signature')) {
            if ($personnel->signature_path && !str_starts_with($personnel->signature_path, 'http')) {
                Storage::disk('public')->delete($personnel->signature_path);
            }
            $personnel->signature_path = $request->file('signature')->store('signatures', 'public');
        } elseif (!empty($validated['signature_url'])) {
            if ($personnel->signature_path && !str_starts_with($personnel->signature_path, 'http')) {
                Storage::disk('public')->delete($personnel->signature_path);
            }
            $personnel->signature_path = trim($validated['signature_url']);
        }

        $personnel->save();

        return response()->json([
            'personnel' => $personnel->fresh(),
        ]);
    }

    public function destroy(Request $request, SensorCalibration $calibration): RedirectResponse
    {
        if (!$request->user() || !$request->user()->isTknoAdmin()) {
            abort(403, 'Hanya TKNO Admin yang dapat menghapus data kalibrasi.');
        }

        if ($calibration->uut_photo_path) {
            Storage::disk('public')->delete($calibration->uut_photo_path);
        }

        $tag = $calibration->tag_number;
        $calibration->delete();

        return redirect()->route('calibrations.index')->with('success', "Data kalibrasi {$tag} berhasil dihapus.");
    }

    private function generateDocumentNumber(): string
    {
        $datePrefix = date('Ymd');
        $prefix = "CAL-INS2-{$datePrefix}-";

        $latest = SensorCalibration::where('document_number', 'like', "{$prefix}%")
            ->lockForUpdate()
            ->orderByDesc('document_number')
            ->value('document_number');

        $next = 1;
        if ($latest && preg_match('/-(\d+)$/', $latest, $m)) {
            $next = ((int) $m[1]) + 1;
        }

        do {
            $code = sprintf('%s%04d', $prefix, $next);
            $next++;
        } while (SensorCalibration::where('document_number', $code)->exists());

        return $code;
    }

    private function syncPersonnel(string $roleType, ?string $name, ?string $position = null, ?string $signature = null): void
    {
        $cleanName = trim((string) $name);
        if ($cleanName === '') {
            return;
        }

        $cleanPos = trim((string) $position);
        $cleanSig = trim((string) $signature);
        $isExternalUrl = $cleanSig !== ''
            && (str_starts_with($cleanSig, 'http://') || str_starts_with($cleanSig, 'https://'))
            && !str_contains($cleanSig, '/storage/signatures/');

        $existing = CalibrationPersonnel::where('role_type', $roleType)
            ->where('name', $cleanName)
            ->first();

        if ($existing) {
            $updates = [];
            if ($cleanPos !== '' && $existing->position !== $cleanPos) {
                $updates['position'] = $cleanPos;
            }
            if ($isExternalUrl && $existing->signature_path !== $cleanSig) {
                if ($existing->signature_path && !str_starts_with($existing->signature_path, 'http')) {
                    Storage::disk('public')->delete($existing->signature_path);
                }
                $updates['signature_path'] = $cleanSig;
            }
            if (!empty($updates)) {
                $existing->update($updates);
            }
        } else {
            CalibrationPersonnel::create([
                'role_type' => $roleType,
                'name' => $cleanName,
                'position' => $cleanPos !== '' ? $cleanPos : null,
                'signature_path' => $isExternalUrl ? $cleanSig : null,
            ]);
        }
    }

    private function getFormSuggestions(): array
    {
        $calibrators = CalibrationPersonnel::where('role_type', 'calibrator')
            ->orderBy('name')
            ->get(['id', 'name', 'position', 'signature_path'])
            ->toArray();

        $supervisors = CalibrationPersonnel::where('role_type', 'supervisor')
            ->orderBy('name')
            ->get(['id', 'name', 'position', 'signature_path'])
            ->toArray();

        $refNames = SensorCalibration::whereNotNull('reference_standards')
            ->pluck('reference_standards')
            ->flatMap(function ($list) {
                if (!is_array($list)) return [];
                return collect($list)->pluck('name')->filter()->map(fn ($v) => trim((string) $v));
            })
            ->filter()
            ->unique()
            ->sort()
            ->values()
            ->all();

        $locations = SensorCalibration::whereNotNull('location')
            ->where('location', '!=', '')
            ->distinct()
            ->orderBy('location')
            ->pluck('location')
            ->values()
            ->all();

        $manufacturers = SensorCalibration::whereNotNull('manufacturer')
            ->where('manufacturer', '!=', '')
            ->distinct()
            ->orderBy('manufacturer')
            ->pluck('manufacturer')
            ->values()
            ->all();

        $models = SensorCalibration::whereNotNull('model_type')
            ->where('model_type', '!=', '')
            ->distinct()
            ->orderBy('model_type')
            ->pluck('model_type')
            ->values()
            ->all();

        return [
            'calibratorOptions' => $calibrators,
            'supervisorOptions' => $supervisors,
            'referenceStandardOptions' => $refNames,
            'locationOptions' => $locations,
            'manufacturerOptions' => $manufacturers,
            'modelOptions' => $models,
        ];
    }

    private function validateCalibration(Request $request, bool $isCreate): array
    {
        return $request->validate([
            'document_number' => ['nullable', 'string', 'max:100'],
            'issue_date' => ['nullable', 'date'],
            'tag_number' => ['required', 'string', 'max:100'],
            'instrument_name' => ['nullable', 'string', 'max:255'],
            'location' => ['nullable', 'string', 'max:255'],
            'lrv' => ['nullable', 'string', 'max:50'],
            'urv' => ['nullable', 'string', 'max:50'],
            'range_unit' => ['nullable', 'string', 'max:50'],
            'manufacturer' => ['nullable', 'string', 'max:150'],
            'model_type' => ['nullable', 'string', 'max:150'],
            'output_signal' => ['nullable', 'string', 'max:100'],
            'calibration_date' => ['nullable', 'date'],
            'tolerance_percent' => ['nullable', 'numeric', 'min:0'],
            'uut_photo' => ['nullable', 'file', 'image', 'max:5120'],
            'remove_uut_photo' => ['nullable', 'boolean'],
            'reference_standards' => ['nullable', 'array'],
            'test_points' => ['nullable', 'array'],
            'max_error_as_found' => ['nullable', 'numeric'],
            'max_error_as_left' => ['nullable', 'numeric'],
            'status_as_found' => ['nullable', 'string', 'max:50'],
            'status_as_left' => ['nullable', 'string', 'max:50'],
            'suitability_status' => ['nullable', 'string', 'max:100'],
            'adjustment_notes' => ['nullable', 'string'],
            'recommendation_notes' => ['nullable', 'string'],
            'calibrator_name' => ['required', 'string', 'max:255'],
            'calibrator_position' => ['nullable', 'string', 'max:255'],
            'calibrator_date' => ['nullable', 'date'],
            'calibrator_signature' => [$isCreate ? 'required' : 'nullable', 'string'],
            'approver_name' => ['nullable', 'string', 'max:255'],
            'approver_position' => ['nullable', 'string', 'max:255'],
            'approver_date' => ['nullable', 'date'],
            'approver_signature' => ['nullable', 'string'],
        ], [
            'tag_number.required' => 'Tag Number wajib diisi.',
            'calibrator_name.required' => 'Nama Calibrator / Technician wajib diisi.',
            'calibrator_signature.required' => 'TTD Calibrator (upload gambar atau link URL) wajib diisi.',
        ]);
    }
}
