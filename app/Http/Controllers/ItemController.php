<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreItemRequest;
use App\Http\Requests\UpdateItemRequest;
use App\Models\InventoryTransaction;
use App\Models\Item;
use App\Models\ItemImage;
use App\Models\Location;
use App\Models\StockOpnameLog;
use App\Models\WorkArea;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ItemController extends Controller
{
    public function index(Request $request): Response|\Illuminate\Http\JsonResponse
    {
        $user = $request->user();
        $filters = $request->only(['search', 'type', 'location_id', 'owner_work_area_id', 'item_category']);

        $itemsQuery = Item::query()
            ->with(['location', 'ownerWorkArea', 'images', 'stockOpnameLogs.user'])
            ->filter($filters)
            ->latest('id');

        // Jika user bukan tkno_admin, jangan tampilkan barang dengan area kepemilikan 'Shop'
        if (!$user || !$user->isTknoAdmin()) {
            $itemsQuery->whereDoesntHave('ownerWorkArea', function ($q) {
                $q->whereRaw('LOWER(TRIM(name)) = ?', ['shop']);
            });
        }

        $items = $itemsQuery->paginate(12)->withQueryString();

        // Append approval check helper for currently logged-in user
        $items->getCollection()->transform(function ($item) use ($user) {
            $item->requires_approval = $item->requiresApprovalFor($user);
            return $item;
        });

        if ($request->wantsJson() && !$request->header('X-Inertia')) {
            return response()->json($items);
        }
        $no_po = $request->input('no_po');

        $options = $this->getFormOptions($user);

        $requester_name = InventoryTransaction::select('requester_name')->distinct()->where('requester_name', '!=', null)->get();
        $purposeNotes = InventoryTransaction::select('purpose_notes')
            ->distinct()
            ->whereNotNull('purpose_notes')
            ->where('purpose_notes', '!=', '')
            ->pluck('purpose_notes')
            ->values();

        $searchSuggestionsQuery = Item::query()->orderBy('item_name');
        if (!$user || !$user->isTknoAdmin()) {
            $searchSuggestionsQuery->whereDoesntHave('ownerWorkArea', function ($q) {
                $q->whereRaw('LOWER(TRIM(name)) = ?', ['shop']);
            });
        }
        $searchSuggestions = $searchSuggestionsQuery->get(['id', 'item_name', 'sap_description', 'mn_code']);

        return Inertia::render('Items/Index', [
            'items' => $items,
            'filters' => $filters,
            'locations' => $options['locations'],
            'workAreas' => $options['workAreas'],
            'types' => $options['types'],
            'units' => $options['units'],
            'no_po' => $no_po,
            'sapClassifications' => $options['sapClassifications'],
            'requesterNames' => $requester_name,
            'purposeNotes' => $purposeNotes,
            'searchSuggestions' => $searchSuggestions,
            'transactionItems' => $items->load('transactionItems')->toArray(),
            'selectedSapItemIds' => $user && $user->role === 'tkno_admin'
                ? Item::where('is_sap_selected', true)->pluck('id')->values()->all()
                : [],
        ]);
    }

    public function create(Request $request): Response
    {
        if (!$request->user() || !$request->user()->canManageItems()) {
            abort(403, 'Unauthorized action.');
        }

        return Inertia::render('Items/Create', $this->getFormOptions($request->user()));
    }

    public function edit(Request $request, Item $item): Response
    {
        if (!$request->user() || !$request->user()->canManageItems()) {
            abort(403, 'Unauthorized action.');
        }

        $item->load([
            'location',
            'ownerWorkArea',
            'images',
            'stockOpnameLogs.user',
            'transactionItems.inventoryTransaction',
        ]);

        $returnFilters = array_filter(
            $request->only(['search', 'type', 'location_id', 'owner_work_area_id', 'item_category']),
            fn ($v) => $v !== null && $v !== ''
        );

        return Inertia::render('Items/Edit', array_merge(
            [
                'item' => $item,
                'returnFilters' => $returnFilters,
            ],
            $this->getFormOptions($request->user())
        ));
    }

    private function getFormOptions($user): array
    {
        $locations = Location::withCount('items')->orderBy('name')->get();

        $workAreasQuery = WorkArea::orderBy('name');
        if (!$user || !$user->isTknoAdmin()) {
            $workAreasQuery->whereRaw('LOWER(TRIM(name)) != ?', ['shop']);
        }
        $workAreas = $workAreasQuery->get(['id', 'name']);

        $types = [
            'Control Valve',
            'Pressure',
            'Flow',
            'Level',
            'Analyzer',
            'PLC/DCS',
            'Pagging',
            'Burner',
            'Dosometer',
            'Accessories / Sparepart',
            'Bagging & Bagcode',
            'Safety Device',
        ];

        $sapClassifications = [
            'PAGGING',
            'DOSOMETER',
            'Bagging',
            'PLC & DCS',
            'Analyzer',
            'CONTROL VALVE DAN SOV',
            'Other',
        ];

        $units = [
            'Pieces (PCS)',
            'Eaches (EA)',
            'Kilogram (KG)',
            'Liter (L)',
            'Set (SET)',
            'Roll (ROLL)',
            'Meter (M)',
            'Box (BOX)',
            'Unit (UNT)',
        ];

        return compact('locations', 'workAreas', 'types', 'units', 'sapClassifications');
    }

    public function store(StoreItemRequest $request): RedirectResponse
    {
        $validated = $request->validated();
        $images = $request->file('images', []);
        unset($validated['images']);

        // Filter valid po_numbers
        if (isset($validated['po_numbers']) && is_array($validated['po_numbers'])) {
            $filteredPo = array_values(array_filter($validated['po_numbers'], function ($po) {
                return !empty(trim($po['number'] ?? '')) || !empty(trim($po['date'] ?? ''));
            }));
            $validated['po_numbers'] = !empty($filteredPo) ? $filteredPo : null;
            if (!empty($filteredPo) && empty($validated['no_po'])) {
                $validated['no_po'] = $filteredPo[0]['number'] ?? null;
            }
        }

        DB::transaction(function () use ($validated, $images) {
            $item = Item::create($validated);

            if (!empty($images)) {
                foreach ($images as $index => $file) {
                    $path = $file->store('items', 'public');
                    ItemImage::create([
                        'item_id' => $item->id,
                        'image_path' => $path,
                        'is_primary' => $index === 0,
                    ]);
                }
            }
        });

        return redirect()->route('items.index')->with('success', 'Barang / Sparepart berhasil ditambahkan.');
    }

    public function update(UpdateItemRequest $request, Item $item): RedirectResponse
    {
        $validated = $request->validated();
        $newImages = $request->file('images', []);
        $incomingPhoto = $request->file('incoming_photo');
        $incomingQty = (int) ($validated['incoming_qty'] ?? 0);
        $incomingPoNumber = trim($validated['incoming_po_number'] ?? '');
        $incomingArrivalDate = trim($validated['incoming_arrival_date'] ?? '');

        unset(
            $validated['images'],
            $validated['incoming_qty'],
            $validated['incoming_po_number'],
            $validated['incoming_arrival_date'],
            $validated['incoming_photo']
        );

        // Filter valid po_numbers
        if (isset($validated['po_numbers']) && is_array($validated['po_numbers'])) {
            $filteredPo = array_values(array_filter($validated['po_numbers'], function ($po) {
                return !empty(trim($po['number'] ?? '')) || !empty(trim($po['date'] ?? ''));
            }));
            $validated['po_numbers'] = !empty($filteredPo) ? $filteredPo : null;
            if (!empty($filteredPo) && empty($validated['no_po'])) {
                $validated['no_po'] = $filteredPo[0]['number'] ?? null;
            }
        }

        // Jika ada input PO atau tanggal kedatangan pada form barang masuk, tambahkan ke po_numbers jika belum ada
        $hasIncomingFormInput = $incomingQty > 0 || $incomingPoNumber !== '' || $incomingArrivalDate !== '' || $incomingPhoto !== null;
        if ($incomingPoNumber !== '' || $incomingArrivalDate !== '') {
            $existingPoList = is_array($validated['po_numbers'] ?? null)
                ? $validated['po_numbers']
                : (is_array($item->po_numbers) ? $item->po_numbers : []);
            $newEntryKey = $incomingPoNumber . '|' . $incomingArrivalDate;
            $alreadyExists = collect($existingPoList)->contains(function ($po) use ($newEntryKey) {
                return (trim($po['number'] ?? '') . '|' . trim($po['date'] ?? '')) === $newEntryKey;
            });
            if (!$alreadyExists) {
                $existingPoList[] = [
                    'number' => $incomingPoNumber,
                    'date' => $incomingArrivalDate,
                ];
            }
            $validated['po_numbers'] = $existingPoList;
            if (empty($validated['no_po']) && $incomingPoNumber !== '') {
                $validated['no_po'] = $incomingPoNumber;
            }
        }

        DB::transaction(function () use ($request, $item, $validated, $newImages, $hasIncomingFormInput, $incomingQty, $incomingPoNumber, $incomingArrivalDate, $incomingPhoto) {
            $oldPoList = is_array($item->po_numbers) ? $item->po_numbers : [];
            $oldPoKeys = collect($oldPoList)
                ->map(fn ($po) => trim($po['number'] ?? '') . '|' . trim($po['date'] ?? ''))
                ->filter(fn ($key) => $key !== '|')
                ->all();

            $newPoList = is_array($validated['po_numbers'] ?? null) ? $validated['po_numbers'] : [];
            $newlyAddedPo = collect($newPoList)->first(function ($po) use ($oldPoKeys) {
                $num = trim($po['number'] ?? '');
                $date = trim($po['date'] ?? '');
                if ($num === '' || $date === '') {
                    return false;
                }
                return !in_array($num . '|' . $date, $oldPoKeys, true);
            });

            $prevSystemStock = (int) $item->system_stock;
            $prevActualStock = (int) $item->actual_stock;

            if ($incomingQty > 0) {
                $validated['system_stock'] = (int) ($validated['system_stock'] ?? $prevSystemStock) + $incomingQty;
            }

            if ($hasIncomingFormInput) {
                $photoPath = $incomingPhoto ? $incomingPhoto->store('incoming-items', 'public') : null;
                StockOpnameLog::create([
                    'item_id' => $item->id,
                    'user_id' => $request->user()?->id,
                    'type' => 'incoming',
                    'previous_system_stock' => $prevSystemStock,
                    'previous_actual_stock' => $prevActualStock,
                    'new_actual_stock' => (int) ($validated['actual_stock'] ?? $prevActualStock),
                    'incoming_qty' => $incomingQty > 0 ? $incomingQty : null,
                    'po_number' => $incomingPoNumber !== '' ? $incomingPoNumber : ($newlyAddedPo['number'] ?? null),
                    'arrival_date' => $incomingArrivalDate !== '' ? $incomingArrivalDate : ($newlyAddedPo['date'] ?? null),
                    'photo_path' => $photoPath,
                    'opname_at' => now(),
                ]);
            } elseif ($newlyAddedPo) {
                StockOpnameLog::create([
                    'item_id' => $item->id,
                    'user_id' => $request->user()?->id,
                    'type' => 'incoming',
                    'previous_system_stock' => $prevSystemStock,
                    'previous_actual_stock' => $prevActualStock,
                    'new_actual_stock' => (int) ($validated['actual_stock'] ?? $prevActualStock),
                    'po_number' => trim($newlyAddedPo['number'] ?? '') ?: null,
                    'arrival_date' => trim($newlyAddedPo['date'] ?? '') ?: null,
                    'opname_at' => now(),
                ]);
            }

            $item->update($validated);

            if (!empty($newImages)) {
                $hasPrimary = $item->images()->where('is_primary', true)->exists();
                foreach ($newImages as $index => $file) {
                    $path = $file->store('items', 'public');
                    ItemImage::create([
                        'item_id' => $item->id,
                        'image_path' => $path,
                        'is_primary' => !$hasPrimary && $index === 0,
                    ]);
                }
            }
        });

        $returnFilters = array_filter(
            $request->only(['return_search', 'return_type', 'return_location_id', 'return_owner_work_area_id', 'return_item_category']),
            fn ($v) => $v !== null && $v !== ''
        );
        $redirectParams = [];
        foreach ($returnFilters as $key => $val) {
            $redirectParams[str_replace('return_', '', $key)] = $val;
        }

        return redirect()->route('items.index', $redirectParams)->with('success', 'Data barang berhasil diperbarui.');
    }

    public function destroy(Request $request, Item $item): RedirectResponse
    {
        if (!$request->user()->canManageItems()) {
            abort(403, 'Unauthorized action.');
        }

        DB::transaction(function () use ($item) {
            foreach ($item->images as $img) {
                if (!str_starts_with($img->image_path, 'http')) {
                    Storage::disk('public')->delete($img->image_path);
                }
            }
            $item->delete();
        });

        return redirect()->back()->with('success', 'Barang berhasil dihapus.');
    }

    public function updateStockOpname(Request $request, Item $item): RedirectResponse
    {
        if (!$request->user()->canManageItems()) {
            abort(403, 'Unauthorized action.');
        }

        $validated = $request->validate([
            'actual_stock' => ['required', 'integer', 'min:0'],
            'last_stock_opname_at' => ['required', 'date'],
        ]);

        DB::transaction(function () use ($request, $item, $validated) {
            StockOpnameLog::create([
                'item_id' => $item->id,
                'user_id' => $request->user()?->id,
                'previous_system_stock' => (int) $item->system_stock,
                'previous_actual_stock' => (int) $item->actual_stock,
                'new_actual_stock' => (int) $validated['actual_stock'],
                'opname_at' => $validated['last_stock_opname_at'],
            ]);

            $item->update([
                'actual_stock' => $validated['actual_stock'],
                'system_stock' => $validated['actual_stock'],
                'last_stock_opname_at' => $validated['last_stock_opname_at'],
            ]);
        });

        return redirect()->back()->with('success', 'Stok Opname berhasil diperbarui dan Stok Sistem telah disesuaikan.');
    }

    public function updateSapSelection(Request $request)
    {
        if ($request->user()?->role !== 'tkno_admin') {
            abort(403, 'Unauthorized');
        }

        if ($request->boolean('clear')) {
            Item::query()->update(['is_sap_selected' => false]);
        } else {
            $validated = $request->validate([
                'ids' => ['required', 'array'],
                'ids.*' => ['integer', 'exists:items,id'],
                'selected' => ['required', 'boolean'],
            ]);

            Item::whereIn('id', $validated['ids'])
                ->update(['is_sap_selected' => $validated['selected']]);
        }

        return response()->json([
            'selected_ids' => Item::where('is_sap_selected', true)->pluck('id')->values()->all(),
        ]);
    }

    public function exportSap(Request $request): StreamedResponse
    {
        $selectedIds = $request->input('ids');
        if (is_string($selectedIds)) {
            $selectedIds = array_filter(explode(',', $selectedIds));
        }

        $headers = [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Content-Disposition' => 'attachment; filename="SAP_Items_Export_' . date('Ymd_His') . '.csv"',
            'Pragma' => 'no-cache',
            'Cache-Control' => 'must-revalidate, post-check=0, pre-check=0',
            'Expires' => '0',
        ];

        return response()->stream(function () use ($selectedIds) {
            $handle = fopen('php://output', 'w');
            // Write UTF-8 BOM so Excel opens it with proper encoding
            fputs($handle, "\xEF\xBB\xBF");

            // Header matching workorder requirements:
            // MN | PO Code | Deskripsi | Deskripsi SAP | Klasifikasi | Status | Reorder point | Min lot size | Notes
            fputcsv($handle, [
                'MN',
                'Nomor PO',
                'Deskripsi',
                'Deskripsi SAP',
                'Klasifikasi',
                'Status',
                'Reorder point',
                'Min lot size',
                'Unit Satuan',
                'System Stock',
                'Actual Stock',
                'Lokasi',
                'Owner Area',
                'Notes',
            ]);

            $query = Item::with(['location', 'ownerWorkArea']);

            $currentUser = auth()->user();
            if (!$currentUser || !$currentUser->isTknoAdmin()) {
                $query->whereDoesntHave('ownerWorkArea', function ($q) {
                    $q->whereRaw('LOWER(TRIM(name)) = ?', ['shop']);
                });
            }

            if (!empty($selectedIds)) {
                $query->whereIn('id', $selectedIds);
            }

            $query->chunk(200, function ($items) use ($handle) {
                foreach ($items as $item) {
                    $poText = '';
                    if (!empty($item->po_numbers) && is_array($item->po_numbers)) {
                        $poList = [];
                        foreach ($item->po_numbers as $po) {
                            $num = trim($po['number'] ?? '');
                            $dt = trim($po['date'] ?? '');
                            if ($num || $dt) {
                                $poList[] = $dt ? "{$num} ({$dt})" : $num;
                            }
                        }
                        $poText = implode(', ', $poList);
                    }
                    if (!$poText) {
                        $poText = $item->no_po ?? '';
                    }

                    fputcsv($handle, [
                        $item->mn_code ?? 'NO MN',
                        $poText,
                        $item->item_name,
                        $item->sap_description ?? '',
                        $item->sap_classification ?? '',
                        $item->sap_status ?? '',
                        $item->reorder_point,
                        $item->min_lot_size,
                        $item->unit ?? 'PCS',
                        $item->system_stock,
                        $item->actual_stock,
                        $item->location?->name ?? '',
                        $item->ownerWorkArea?->name ?? '',
                        $item->notes ?? '',
                    ]);
                }
            });

            fclose($handle);
        }, 200, $headers);
    }
}

