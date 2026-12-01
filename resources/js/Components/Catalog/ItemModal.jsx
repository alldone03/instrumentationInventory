import { router, useForm } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import { compressImages } from '@/Utils/imageCompressor';

export default function ItemModal({ isOpen, onClose, item = null, user = null, locations = [], workAreas = [], types = [], units = [], sapClassifications = [] }) {
    const defaultUnits = units.length > 0 ? units : [
        'Eaches (EA)',
        'Pieces (PCS)',
        'Kilogram (KG)',
        'Liter (L)',
        'Set (SET)',
        'Roll (ROLL)',
        'Meter (M)',
        'Box (BOX)',
        'Unit (UNT)',
    ];

    const isEdit = Boolean(item);
    const [activeTab, setActiveTab] = useState('workshop'); // 'workshop', 'sap', 'photos'
    const [selectedFiles, setSelectedFiles] = useState([]);
    const [previewUrls, setPreviewUrls] = useState([]);
    const [incomingPhotoPreview, setIncomingPhotoPreview] = useState(null);
    const [isCompressing, setIsCompressing] = useState(false);

    const getCurrentDateTimeLocal = () => {
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const day = String(now.getDate()).padStart(2, '0');
        const hours = String(now.getHours()).padStart(2, '0');
        const minutes = String(now.getMinutes()).padStart(2, '0');
        return `${year}-${month}-${day}T${hours}:${minutes}`;
    };

    const getInitialCreateData = () => {
        let history = {};
        try {
            const saved = localStorage.getItem('item_modal_last_selections');
            if (saved) {
                history = JSON.parse(saved);
            }
        } catch (e) {
            console.error('Failed to parse saved item selections:', e);
        }

        return {
            mn_code: '',
            item_name: '',
            sap_description: '',
            item_category: history.item_category ?? 'consumable_part',
            type: history.type ?? (types[0] || 'Control Valve'),
            unit: history.unit ?? 'Pieces (PCS)',
            no_po: '',
            po_numbers: [{ number: '', date: '' }],
            sap_classification: history.sap_classification ?? '',
            sap_status: history.sap_status ?? '',
            reorder_point: 0,
            min_lot_size: 0,
            system_stock: 1,
            actual_stock: 1,
            last_stock_opname_at: getCurrentDateTimeLocal(),
            location_id: history.location_id ?? (locations[0]?.id || ''),
            owner_work_area_id: history.owner_work_area_id ?? (workAreas[0]?.id || ''),
            notes: '',
            images: [],
            incoming_qty: '',
            incoming_po_number: '',
            incoming_arrival_date: '',
            incoming_photo: null,
        };
    };

    const normalizePoNumbers = (itemData) => {
        if (itemData?.po_numbers && Array.isArray(itemData.po_numbers) && itemData.po_numbers.length > 0) {
            return itemData.po_numbers;
        }
        if (itemData?.no_po) {
            return [{ number: itemData.no_po, date: '' }];
        }
        return [{ number: '', date: '' }];
    };

    const { data, setData, post, processing, errors, reset } = useForm({
        mn_code: item?.mn_code ?? '',
        item_name: item?.item_name ?? '',
        sap_description: item?.sap_description ?? '',
        item_category: item?.item_category ?? 'consumable_part',
        type: item?.type ?? (types[0] || 'Control Valve'),
        unit: item?.unit ?? 'Pieces (PCS)',
        no_po: item?.no_po ?? '',
        po_numbers: normalizePoNumbers(item),
        sap_classification: item?.sap_classification ?? '',
        sap_status: item?.sap_status ?? '',
        reorder_point: item?.reorder_point ?? 0,
        min_lot_size: item?.min_lot_size ?? 0,
        system_stock: item?.system_stock ?? 1,
        actual_stock: item?.actual_stock ?? 1,
        last_stock_opname_at: item?.last_stock_opname_at ? item.last_stock_opname_at.slice(0, 16) : getCurrentDateTimeLocal(),
        location_id: item?.location_id ?? (locations[0]?.id || ''),
        owner_work_area_id: item?.owner_work_area_id ?? (workAreas[0]?.id || ''),
        notes: item?.notes ?? '',
        images: [],
        incoming_qty: '',
        incoming_po_number: '',
        incoming_arrival_date: '',
        incoming_photo: null,
    });

    useEffect(() => {
        if (item) {
            setData({
                mn_code: item.mn_code ?? '',
                item_name: item.item_name ?? '',
                sap_description: item.sap_description ?? '',
                item_category: item.item_category ?? 'consumable_part',
                type: item.type ?? (types[0] || 'Control Valve'),
                unit: item.unit ?? 'Pieces (PCS)',
                no_po: item.no_po ?? '',
                po_numbers: normalizePoNumbers(item),
                sap_classification: item.sap_classification ?? '',
                sap_status: item.sap_status ?? '',
                reorder_point: item.reorder_point ?? 0,
                min_lot_size: item.min_lot_size ?? 0,
                system_stock: item.system_stock ?? 0,
                actual_stock: item.actual_stock ?? 0,
                last_stock_opname_at: item.last_stock_opname_at ? item.last_stock_opname_at.slice(0, 16) : getCurrentDateTimeLocal(),
                location_id: item.location_id ?? (locations[0]?.id || ''),
                owner_work_area_id: item.owner_work_area_id ?? (workAreas[0]?.id || ''),
                notes: item.notes ?? '',
                images: [],
                incoming_qty: '',
                incoming_po_number: '',
                incoming_arrival_date: '',
                incoming_photo: null,
            });
        } else {
            setData(getInitialCreateData());
        }
        setSelectedFiles([]);
        setPreviewUrls([]);
        setIncomingPhotoPreview(null);
    }, [item, isOpen]);

    const handleFileChange = async (e) => {
        const files = Array.from(e.target.files);
        if (!files.length) return;

        setIsCompressing(true);
        try {
            // Compress images client-side before setting to state/form
            const compressedFiles = await compressImages(files, {
                maxWidth: 1600,
                maxHeight: 1600,
                quality: 0.75,
                outputType: 'image/jpeg',
            });

            setSelectedFiles(compressedFiles);
            setData('images', compressedFiles);

            const urls = compressedFiles.map((file) => URL.createObjectURL(file));
            setPreviewUrls(urls);
        } catch (error) {
            console.error('Error compressing images:', error);
            // Fallback to original files if error occurs
            setSelectedFiles(files);
            setData('images', files);
            const urls = files.map((file) => URL.createObjectURL(file));
            setPreviewUrls(urls);
        } finally {
            setIsCompressing(false);
        }
    };

    const handleIncomingPhotoChange = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setIsCompressing(true);
        try {
            const [compressedFile] = await compressImages([file], {
                maxWidth: 1600,
                maxHeight: 1600,
                quality: 0.75,
                outputType: 'image/jpeg',
            });
            setData('incoming_photo', compressedFile || file);
            setIncomingPhotoPreview(URL.createObjectURL(compressedFile || file));
        } catch (error) {
            console.error('Error compressing incoming photo:', error);
            setData('incoming_photo', file);
            setIncomingPhotoPreview(URL.createObjectURL(file));
        } finally {
            setIsCompressing(false);
        }
    };

    const handleRemoveIncomingPhoto = () => {
        setData('incoming_photo', null);
        setIncomingPhotoPreview(null);
    };

    const saveSelectionHistory = () => {
        try {
            const historyToSave = {
                item_category: data.item_category,
                type: data.type,
                unit: data.unit,
                location_id: data.location_id,
                owner_work_area_id: data.owner_work_area_id,
                sap_classification: data.sap_classification,
                sap_status: data.sap_status,
            };
            localStorage.setItem('item_modal_last_selections', JSON.stringify(historyToSave));
        } catch (e) {
            console.error('Failed to save selection history:', e);
        }
    };

    const handleSubmit = (e) => {
        e.preventDefault();

        // Save selected dropdown history (kategori, type, unit, lokasi, work area, dsb.)
        saveSelectionHistory();

        if (isEdit) {
            // Use POST with FormData to support file upload in Laravel
            post(route('items.update', item.id), {
                forceFormData: true,
                onSuccess: () => {
                    reset();
                    onClose();
                },
            });
        } else {
            post(route('items.store'), {
                forceFormData: true,
                onSuccess: () => {
                    reset();
                    onClose();
                },
            });
        }
    };

    const handleSetPrimary = (image) => {
        router.post(route('item-images.set-primary', image.id), {}, {
            preserveScroll: true,
        });
    };

    const handleDeleteImage = (image) => {
        if (confirm('Hapus foto ini?')) {
            router.delete(route('item-images.destroy', image.id), {
                preserveScroll: true,
                onSuccess: () => {
                    reset();
                    onClose();
                },
            });
        }
    };

    if (!isOpen) return null;

    return (
        <div className="modal modal-open">
            <div className="modal-box max-w-4xl p-6 bg-base-100 shadow-2xl relative">
                <button
                    onClick={onClose}
                    className="btn btn-sm btn-circle btn-ghost absolute right-4 top-4 text-base-content/70 hover:bg-base-200"
                >
                    ✕
                </button>

                <div className="mb-4">
                    <span className="badge badge-primary badge-sm font-semibold">
                        {isEdit ? 'Mode Edit Barang' : 'Tambah Barang Baru'}
                    </span>
                    <h3 className="font-extrabold text-xl text-base-content mt-1">
                        {isEdit ? item.item_name : 'Master Barang, Sparepart & Tools'}
                    </h3>
                </div>

                {/* Tabs */}
                <div className="tabs tabs-boxed mb-6 bg-base-200 p-1 flex gap-1">
                    <button
                        type="button"
                        onClick={() => setActiveTab('workshop')}
                        className={`tab flex-1 font-semibold text-xs transition ${activeTab === 'workshop' ? 'tab-active !bg-primary !text-white shadow-sm' : ''
                            }`}
                    >
                        🏢 Info Workshop & Fisik
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveTab('sap')}
                        className={`tab flex-1 font-semibold text-xs transition ${activeTab === 'sap' ? 'tab-active !bg-primary !text-white shadow-sm' : ''
                            }`}
                    >
                        🏷️ SAP Master Data
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveTab('photos')}
                        className={`tab flex-1 font-semibold text-xs transition ${activeTab === 'photos' ? 'tab-active !bg-primary !text-white shadow-sm' : ''
                            }`}
                    >
                        📸 Foto Produk ({isEdit ? item?.images?.length || 0 : selectedFiles.length})
                    </button>
                </div>

                <form onSubmit={handleSubmit}>
                    {/* TAB 1: WORKSHOP & STOCK INFO */}
                    {activeTab === 'workshop' && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div className="sm:col-span-2">
                                <label className="label py-1">
                                    <span className="label-text font-bold text-xs text-base-content">
                                        Deskripsi Internal / Nama Barang <span className="text-error">*</span>
                                    </span>
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={data.item_name}
                                    onChange={(e) => setData('item_name', e.target.value)}
                                    placeholder="Contoh: IDD IIIA Flame Detector Amplifier"
                                    className="input input-bordered input-sm w-full"
                                />
                                {errors.item_name && <span className="text-error text-xs">{errors.item_name}</span>}
                            </div>

                            <div>
                                <label className="label py-1">
                                    <span className="label-text font-bold text-xs text-base-content">
                                        Kategori Barang <span className="text-error">*</span>
                                    </span>
                                </label>
                                <select
                                    value={data.item_category}
                                    onChange={(e) => setData('item_category', e.target.value)}
                                    className="select select-bordered w-full"
                                >
                                    <option value="consumable_part">Sparepart / Material Habis Pakai</option>
                                    <option value="tool">Tools / Alat Kerja (Wajib Dikembalikan)</option>
                                </select>
                            </div>

                            <div>
                                <label className="label py-1">
                                    <span className="label-text font-bold text-xs text-base-content">
                                        Technical Type <span className="text-error">*</span>
                                    </span>
                                </label>
                                <select
                                    value={data.type}
                                    onChange={(e) => setData('type', e.target.value)}
                                    className="select select-bordered  w-full"
                                >
                                    {types.map((t) => (
                                        <option key={t} value={t}>
                                            {t}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="label py-1">
                                    <span className="label-text font-bold text-xs text-base-content">
                                        Satuan Unit <span className="text-error">*</span>
                                    </span>
                                </label>
                                <select
                                    value={data.unit}
                                    onChange={(e) => setData('unit', e.target.value)}
                                    className="select select-bordered  w-full"
                                >
                                    {defaultUnits.map((u) => (
                                        <option key={u} value={u}>
                                            {u}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="label py-1">
                                    <span className="label-text font-bold text-xs text-base-content">
                                        Lokasi Rak / Gudang
                                    </span>
                                </label>
                                <select
                                    value={data.location_id}
                                    onChange={(e) => setData('location_id', e.target.value)}
                                    className="select select-bordered  w-full"
                                >
                                    <option value="">Pilih Lokasi...</option>
                                    {locations.map((loc) => (
                                        <option key={loc.id} value={loc.id}>
                                            {loc.name}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="label py-1">
                                    <span className="label-text font-bold text-xs text-base-content">
                                        Area Kepemilikan (Owner Work Area) <span className="text-error">*</span>
                                    </span>
                                </label>
                                <select
                                    value={data.owner_work_area_id}
                                    onChange={(e) => setData('owner_work_area_id', e.target.value)}
                                    className="select select-bordered  w-full"
                                >
                                    {workAreas
                                        .filter((area) => {
                                            const isShop = area.name.toLowerCase().trim() === 'shop';
                                            if (isShop) {
                                                return user?.role === 'tkno_admin';
                                            }
                                            return true;
                                        })
                                        .map((area) => (
                                            <option key={area.id} value={area.id}>
                                                {area.name} {area.name.toLowerCase().trim() === 'shop' ? '(Only TKNO Admin)' : ''}
                                            </option>
                                        ))}
                                </select>
                                <span className="text-[11px] text-base-content/60 mt-1 block">
                                    *Pilih "Umum / Shared" agar dapat diambil bebas tanpa persetujuan lintas-area. Area "Shop" khusus dikelola oleh Super Admin (TKNO Admin).
                                </span>
                            </div>

                            <div>
                                <label className="label py-1">
                                    <span className="label-text font-bold text-xs text-base-content">
                                        Stok Sistem (Current Available) <span className="text-error">*</span>
                                        {isEdit && Number(data.incoming_qty) > 0 && (
                                            <span className="ml-1.5 text-emerald-600 font-mono">
                                                (+{Number(data.incoming_qty)} → {Number(data.system_stock || 0) + Number(data.incoming_qty)})
                                            </span>
                                        )}
                                    </span>
                                </label>
                                <input
                                    type="number"
                                    min="0"
                                    required
                                    value={data.system_stock}
                                    onChange={(e) => setData('system_stock', e.target.value)}
                                    className="input input-bordered input-sm w-full font-mono"
                                />
                                {errors.system_stock && <span className="text-error text-xs">{errors.system_stock}</span>}
                            </div>

                            <div>
                                <label className="label py-1">
                                    <span className="label-text font-bold text-xs text-base-content">
                                        Stok Fisik Aktual (Stock Opname)
                                    </span>
                                </label>
                                <input
                                    type="number"
                                    min="0"
                                    value={data.actual_stock}
                                    onChange={(e) => setData('actual_stock', e.target.value)}
                                    className="input input-bordered input-sm w-full font-mono"
                                />
                                {errors.actual_stock && <span className="text-error text-xs">{errors.actual_stock}</span>}
                            </div>

                            {item && (
                                <div className="md:col-span-3 bg-emerald-50/50 rounded-xl border border-emerald-200 p-3.5 space-y-3">
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <span className="text-xs font-bold text-emerald-900 block">
                                                📦 Tambah Barang Masuk (Opsional)
                                            </span>
                                            <span className="text-[11px] text-emerald-700/80 block">
                                                Isi jika ada barang datang baru. Qty akan otomatis ditambahkan ke stok sistem saat disimpan.
                                            </span>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                        <div>
                                            <label className="label py-0.5">
                                                <span className="label-text font-semibold text-[11px] text-base-content">
                                                    Nomor PO (Opsional)
                                                </span>
                                            </label>
                                            <input
                                                type="text"
                                                value={data.incoming_po_number ?? ''}
                                                onChange={(e) => setData('incoming_po_number', e.target.value)}
                                                placeholder="e.g. 519870237840"
                                                className="input input-bordered input-sm w-full font-mono text-xs bg-white"
                                            />
                                        </div>
                                        <div>
                                            <label className="label py-0.5">
                                                <span className="label-text font-semibold text-[11px] text-base-content">
                                                    Tanggal Kedatangan (Opsional)
                                                </span>
                                            </label>
                                            <input
                                                type="text"
                                                value={data.incoming_arrival_date ?? ''}
                                                onChange={(e) => setData('incoming_arrival_date', e.target.value)}
                                                placeholder="Tgl (e.g. 01/12/2026)"
                                                className="input input-bordered input-sm w-full font-mono text-xs bg-white"
                                            />
                                        </div>
                                        <div>
                                            <label className="label py-0.5">
                                                <span className="label-text font-semibold text-[11px] text-base-content">
                                                    Qty Datang ({item.unit || 'PCS'})
                                                </span>
                                            </label>
                                            <input
                                                type="number"
                                                min="0"
                                                value={data.incoming_qty ?? ''}
                                                onChange={(e) => setData('incoming_qty', e.target.value)}
                                                placeholder="0"
                                                className="input input-bordered input-sm w-full font-mono text-xs bg-white"
                                            />
                                            {errors.incoming_qty && <span className="text-error text-[11px]">{errors.incoming_qty}</span>}
                                        </div>
                                    </div>

                                    <div>
                                        <label className="label py-0.5">
                                            <span className="label-text font-semibold text-[11px] text-base-content">
                                                Foto Bukti Kedatangan (Tidak Wajib)
                                            </span>
                                        </label>
                                        <input
                                            type="file"
                                            accept="image/*"
                                            capture="environment"
                                            onChange={handleIncomingPhotoChange}
                                            className="file-input file-input-bordered file-input-xs w-full bg-white text-xs"
                                        />
                                        {errors.incoming_photo && <span className="text-error text-[11px] block mt-1">{errors.incoming_photo}</span>}
                                        {incomingPhotoPreview && (
                                            <div className="mt-2 relative inline-block rounded-lg overflow-hidden border border-emerald-300 h-20 bg-slate-900">
                                                <img
                                                    src={incomingPhotoPreview}
                                                    alt="Bukti Barang Masuk"
                                                    className="h-full w-auto object-contain"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={handleRemoveIncomingPhoto}
                                                    className="btn btn-xs btn-circle btn-error text-white absolute top-1 right-1"
                                                >
                                                    ✕
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}

                            {item && (() => {
                                const inLogs = (item?.stock_opname_logs || []).map((log) => ({
                                    key: `in-${log.id}`,
                                    direction: log.type === 'incoming' ? 'masuk' : 'opname',
                                    date: log.opname_at || log.created_at,
                                    actor: log.user?.name || '-',
                                    qtyText: log.incoming_qty
                                        ? `+${log.incoming_qty} ${item.unit || 'PCS'}`
                                        : `${log.previous_system_stock} → ${log.new_actual_stock} ${item.unit || 'PCS'}`,
                                    meta: [
                                        log.po_number ? `PO: ${log.po_number}` : null,
                                        log.arrival_date ? `Tgl: ${log.arrival_date}` : null,
                                    ].filter(Boolean).join(' • '),
                                    photoUrl: log.photo_url || null,
                                }));

                                const outLogs = (item?.transaction_items || []).map((t) => ({
                                    key: `out-${t.id}`,
                                    direction: 'keluar',
                                    date: t.inventory_transaction?.created_at || t.created_at,
                                    actor: t.inventory_transaction?.requester_name || '-',
                                    qtyText: `-${t.quantity || 0} ${item.unit || 'PCS'}`,
                                    meta: t.inventory_transaction?.purpose_notes || '',
                                    photoUrl: t.inventory_transaction?.checkout_photo_url || null,
                                }));

                                const combinedLogs = [...inLogs, ...outLogs].sort(
                                    (a, b) => new Date(b.date || 0) - new Date(a.date || 0)
                                );

                                return (
                                    <div className="md:col-span-3 bg-base-200/40 rounded-lg border border-base-300 p-3 space-y-2">
                                        <div className="flex items-center justify-between">
                                            <span className="text-xs font-bold text-base-content">
                                                📋 Log Masuk dan Keluar
                                            </span>
                                            <span className="text-[11px] text-base-content/60">
                                                {combinedLogs.length} riwayat
                                            </span>
                                        </div>
                                        {combinedLogs.length > 0 ? (
                                            <div className="max-h-40 overflow-y-auto divide-y divide-base-200 bg-base-100 rounded border border-base-200">
                                                {combinedLogs.map((log) => (
                                                    <div
                                                        key={log.key}
                                                        className="px-3 py-1.5 flex items-center justify-between gap-2 text-[11px]"
                                                    >
                                                        <div className="min-w-0 flex-1">
                                                            <div className="flex items-center gap-1.5 flex-wrap">
                                                                <span
                                                                    className={`badge badge-xs font-semibold ${
                                                                        log.direction === 'masuk'
                                                                            ? 'badge-success text-white'
                                                                            : log.direction === 'keluar'
                                                                                ? 'badge-warning'
                                                                                : 'badge-ghost'
                                                                    }`}
                                                                >
                                                                    {log.direction === 'masuk'
                                                                        ? 'Masuk'
                                                                        : log.direction === 'keluar'
                                                                            ? 'Keluar'
                                                                            : 'Opname'}
                                                                </span>
                                                                <span className="font-mono text-base-content/70">
                                                                    {log.date
                                                                        ? new Date(log.date).toLocaleString('id-ID', {
                                                                              dateStyle: 'medium',
                                                                              timeStyle: 'short',
                                                                          })
                                                                        : '-'}
                                                                </span>
                                                                {log.actor && log.actor !== '-' && (
                                                                    <span className="text-base-content/60">
                                                                        oleh <b>{log.actor}</b>
                                                                    </span>
                                                                )}
                                                            </div>
                                                            {log.meta && (
                                                                <div className="text-[10px] text-base-content/60 truncate mt-0.5">
                                                                    {log.meta}
                                                                </div>
                                                            )}
                                                        </div>
                                                        <div className="flex items-center gap-2 shrink-0">
                                                            {log.photoUrl && (
                                                                <a
                                                                    href={log.photoUrl}
                                                                    target="_blank"
                                                                    rel="noreferrer"
                                                                    className="text-[10px] text-primary hover:underline"
                                                                >
                                                                    📷 Foto
                                                                </a>
                                                            )}
                                                            <span
                                                                className={`font-mono font-bold ${
                                                                    log.direction === 'masuk'
                                                                        ? 'text-success'
                                                                        : log.direction === 'keluar'
                                                                            ? 'text-warning'
                                                                            : 'text-primary'
                                                                }`}
                                                            >
                                                                {log.qtyText}
                                                            </span>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        ) : (
                                            <p className="text-[11px] text-base-content/50 italic">
                                                Belum ada riwayat masuk dan keluar untuk barang ini.
                                            </p>
                                        )}
                                    </div>
                                );
                            })()}

                            <div>
                                <label className="label py-1">
                                    <span className="label-text font-bold text-xs text-base-content">
                                        Tanggal Terakhir Stok Opname
                                    </span>
                                </label>
                                <input
                                    type="datetime-local"
                                    value={data.last_stock_opname_at}
                                    onChange={(e) => setData('last_stock_opname_at', e.target.value)}
                                    className="input input-bordered input-sm w-full font-mono text-xs"
                                />
                            </div>

                            <div className="sm:col-span-2">
                                <label className="label py-1">
                                    <span className="label-text font-bold text-xs text-base-content">
                                        Catatan Operasional / Notes
                                    </span>
                                </label>
                                <textarea
                                    value={data.notes}
                                    onChange={(e) => setData('notes', e.target.value)}
                                    placeholder="Contoh: hanya di incenerator 02/06 (saat ini)..."
                                    rows="2"
                                    className="textarea textarea-bordered text-xs w-full"
                                ></textarea>
                            </div>
                        </div>
                    )}

                    {/* TAB 2: SAP MASTER DATA */}
                    {activeTab === 'sap' && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className="label py-1">
                                    <span className="label-text font-bold text-xs text-base-content">
                                        Nomor SAP / MN Code (Nullable)
                                    </span>
                                </label>
                                <input
                                    type="text"
                                    value={data.mn_code}
                                    onChange={(e) => setData('mn_code', e.target.value)}
                                    placeholder="Contoh: 6193311 (Kosongkan jika belum ada)"
                                    className="input input-bordered input-sm w-full font-mono"
                                />
                                <span className="text-[11px] text-base-content/60 mt-1 block">
                                    *Kosongkan bila barang/tools belum terdaftar di SAP.
                                </span>
                            </div>

                            {/* Multi PO Inputs */}
                            <div className="sm:col-span-2 p-3 bg-base-200/50 rounded-xl border border-base-300 space-y-2.5">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <label className="font-bold text-xs text-base-content block">
                                            Daftar Nomor PO & Tanggal PO (Nullable)
                                        </label>
                                        <span className="text-[11px] text-base-content/60 block">
                                            Satu produk dapat memiliki banyak nomor PO beserta tanggal PO (contoh tanggal tulis manual: 19/11/2026).
                                        </span>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setData('po_numbers', [
                                                ...(data.po_numbers || []),
                                                { number: '', date: '' },
                                            ]);
                                        }}
                                        className="btn btn-xs btn-outline btn-primary font-semibold gap-1"
                                    >
                                        + Tambah PO
                                    </button>
                                </div>

                                <div className="space-y-2">
                                    {(data.po_numbers || [{ number: '', date: '' }]).map((po, index) => (
                                        <div key={index} className="flex items-center gap-2">
                                            <div className="flex-1">
                                                <input
                                                    type="text"
                                                    value={po.number || ''}
                                                    onChange={(e) => {
                                                        const updated = [...(data.po_numbers || [])];
                                                        updated[index] = { ...updated[index], number: e.target.value };
                                                        setData('po_numbers', updated);
                                                        // Sync first PO to no_po for backward compatibility
                                                        if (index === 0) {
                                                            setData('no_po', e.target.value);
                                                        }
                                                    }}
                                                    placeholder={`Nomor PO #${index + 1} (e.g. 519870237840)`}
                                                    className="input input-bordered input-sm w-full font-mono text-xs"
                                                />
                                            </div>
                                            <div className="w-40 sm:w-48">
                                                <input
                                                    type="text"
                                                    value={po.date || ''}
                                                    onChange={(e) => {
                                                        const updated = [...(data.po_numbers || [])];
                                                        updated[index] = { ...updated[index], date: e.target.value };
                                                        setData('po_numbers', updated);
                                                    }}
                                                    placeholder="Tgl (e.g. 19/11/2026)"
                                                    className="input input-bordered input-sm w-full font-mono text-xs"
                                                />
                                            </div>
                                            {(data.po_numbers || []).length > 1 && (
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        const updated = (data.po_numbers || []).filter((_, i) => i !== index);
                                                        setData('po_numbers', updated);
                                                        if (index === 0) {
                                                            setData('no_po', updated[0]?.number || '');
                                                        }
                                                    }}
                                                    className="btn btn-xs btn-ghost btn-circle text-error hover:bg-error/10"
                                                    title="Hapus baris PO ini"
                                                >
                                                    ✕
                                                </button>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <div>
                                <label className="label py-1">
                                    <span className="label-text font-bold text-xs text-base-content">
                                        Deskripsi Standar SAP
                                    </span>
                                </label>
                                <input
                                    type="text"
                                    value={data.sap_description}
                                    onChange={(e) => setData('sap_description', e.target.value)}
                                    placeholder="Contoh: IDD IIIA FLAME DETECTOR AMMPLIFIER -- D-"
                                    className="input input-bordered input-sm w-full font-mono text-xs"
                                />
                            </div>

                            <div>
                                <label className="label py-1">
                                    <span className="label-text font-bold text-xs text-base-content">
                                        SAP Klasifikasi
                                    </span>
                                </label>
                                <select
                                    value={data.sap_classification}
                                    onChange={(e) => setData('sap_classification', e.target.value)}
                                    className="select select-bordered  w-full"
                                >
                                    <option value="">Pilih Klasifikasi...</option>
                                    {sapClassifications.map((sc) => (
                                        <option key={sc} value={sc}>
                                            {sc}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="label py-1">
                                    <span className="label-text font-bold text-xs text-base-content">
                                        SAP MRP Status
                                    </span>
                                </label>
                                <select
                                    value={data.sap_status}
                                    onChange={(e) => setData('sap_status', e.target.value)}
                                    className="select select-bordered  w-full"
                                >
                                    <option value="">None / Tidak Ada</option>
                                    <option value="PD">PD (Standard MRP)</option>
                                    <option value="ND">ND (No Planning)</option>
                                    <option value="VB">VB (Manual Reorder Point)</option>
                                </select>
                            </div>

                            <div>
                                <label className="label py-1">
                                    <span className="label-text font-bold text-xs text-base-content">
                                        Reorder Point
                                    </span>
                                </label>
                                <input
                                    type="number"
                                    min="0"
                                    value={data.reorder_point}
                                    onChange={(e) => setData('reorder_point', e.target.value)}
                                    className="input input-bordered input-sm w-full font-mono"
                                />
                            </div>

                            <div>
                                <label className="label py-1">
                                    <span className="label-text font-bold text-xs text-base-content">
                                        Min Lot Size
                                    </span>
                                </label>
                                <input
                                    type="number"
                                    min="0"
                                    value={data.min_lot_size}
                                    onChange={(e) => setData('min_lot_size', e.target.value)}
                                    className="input input-bordered input-sm w-full font-mono"
                                />
                            </div>
                        </div>
                    )}

                    {/* TAB 3: PRODUCT PHOTOS */}
                    {activeTab === 'photos' && (
                        <div className="space-y-4">
                            <div>
                                <label className="label py-1">
                                    <span className="label-text font-bold text-xs text-base-content">
                                        Unggah Foto Produk Baru (Multi-Foto)
                                    </span>
                                </label>
                                <input
                                    type="file"
                                    multiple
                                    accept="image/*"
                                    disabled={isCompressing}
                                    onChange={handleFileChange}
                                    className="file-input file-input-bordered file-input-sm w-full"
                                />
                                {isCompressing && (
                                    <div className="flex items-center gap-2 mt-1.5 text-xs text-primary font-medium">
                                        <span className="loading loading-spinner loading-xs"></span>
                                        <span>Mengompres foto sebelum diunggah...</span>
                                    </div>
                                )}
                                <span className="text-[11px] text-base-content/60 mt-1 block">
                                    Pilih satu atau lebih file foto (foto akan otomatis dioptimasi & dikompresi agar ukuran kecil dan cepat diunggah).
                                </span>
                            </div>

                            {/* Preview of newly selected files */}
                            {previewUrls.length > 0 && (
                                <div>
                                    <span className="text-xs font-semibold text-primary block mb-2">
                                        Foto baru yang akan diunggah ({previewUrls.length}):
                                    </span>
                                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
                                        {previewUrls.map((url, i) => (
                                            <div key={i} className="relative rounded-lg overflow-hidden border border-base-300 h-24">
                                                <img src={url} alt="Preview" className="w-full h-full object-cover" />
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Existing photos for edit mode */}
                            {isEdit && item.images && item.images.length > 0 && (
                                <div className="mt-4 border-t border-base-200 pt-4">
                                    <span className="text-xs font-bold text-base-content block mb-2">
                                        Foto yang sudah tersimpan:
                                    </span>
                                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                        {item.images.map((img) => (
                                            <div
                                                key={img.id}
                                                className={`relative rounded-lg overflow-hidden border-2 p-1 bg-base-100 ${img.is_primary ? 'border-primary ring-2 ring-primary/20' : 'border-base-300'
                                                    }`}
                                            >
                                                <div className="h-28 rounded overflow-hidden">
                                                    <img src={img.image_url} alt="Item" className="w-full h-full object-cover" />
                                                </div>
                                                <div className="mt-2 flex items-center justify-between gap-1">
                                                    {img.is_primary ? (
                                                        <span className="badge badge-primary badge-xs text-[10px]">Utama</span>
                                                    ) : (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleSetPrimary(img)}
                                                            className="btn btn-xs btn-outline btn-primary text-[10px] h-6 min-h-0"
                                                        >
                                                            Set Utama
                                                        </button>
                                                    )}
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDeleteImage(img)}
                                                        className="btn btn-xs btn-error btn-ghost text-[10px] h-6 min-h-0 text-error"
                                                    >
                                                        Hapus
                                                    </button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {Object.keys(errors).length > 0 && (
                        <div className="alert alert-error text-xs py-2.5 mt-4 rounded-xl text-white">
                            <span>Gagal menyimpan: {Object.values(errors)[0]}</span>
                        </div>
                    )}

                    <div className="modal-action border-t border-base-200 pt-4 mt-6">
                        <button type="button" onClick={onClose} className="btn btn-sm btn-ghost">
                            Batal
                        </button>
                        <button
                            type="submit"
                            disabled={processing || isCompressing}
                            className="btn btn-sm btn-primary font-semibold text-white px-6"
                        >
                            {isCompressing ? 'Mengompres Foto...' : processing ? 'Menyimpan...' : isEdit ? 'Simpan Perubahan' : 'Tambah Barang'}
                        </button>
                    </div>
                </form>
            </div>
            <div className="modal-backdrop bg-black/50" onClick={onClose}></div>
        </div>
    );
}

