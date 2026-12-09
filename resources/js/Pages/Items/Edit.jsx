import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { compressImages } from '@/Utils/imageCompressor';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { useState } from 'react';

export default function Edit({
    item,
    returnFilters = {},
    locations = [],
    workAreas = [],
    types = [],
    units = [],
    sapClassifications = [],
}) {
    const { auth } = usePage().props;
    const user = auth.user;

    const defaultUnits =
        units.length > 0
            ? units
            : [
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

    const [activeTab, setActiveTab] = useState('workshop');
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

    const normalizePoNumbers = (itemData) => {
        if (itemData?.po_numbers && Array.isArray(itemData.po_numbers) && itemData.po_numbers.length > 0) {
            return itemData.po_numbers;
        }
        if (itemData?.no_po) {
            return [{ number: itemData.no_po, date: '' }];
        }
        return [{ number: '', date: '' }];
    };

    const { data, setData, post, processing, errors } = useForm({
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
        system_stock: item?.system_stock ?? 0,
        actual_stock: item?.actual_stock ?? 0,
        last_stock_opname_at: item?.last_stock_opname_at
            ? item.last_stock_opname_at.slice(0, 16)
            : getCurrentDateTimeLocal(),
        location_id: item?.location_id ?? (locations[0]?.id || ''),
        owner_work_area_id: item?.owner_work_area_id ?? (workAreas[0]?.id || ''),
        notes: item?.notes ?? '',
        images: [],
        incoming_qty: '',
        incoming_po_number: '',
        incoming_arrival_date: '',
        incoming_photo: null,
    });

    const handleFileChange = async (e) => {
        const files = Array.from(e.target.files);
        if (!files.length) return;

        setIsCompressing(true);
        try {
            const compressedFiles = await compressImages(files, {
                maxWidth: 1600,
                maxHeight: 1600,
                quality: 0.75,
                outputType: 'image/jpeg',
            });
            setSelectedFiles(compressedFiles);
            setData('images', compressedFiles);
            setPreviewUrls(compressedFiles.map((file) => URL.createObjectURL(file)));
        } catch (error) {
            console.error('Error compressing images:', error);
            setSelectedFiles(files);
            setData('images', files);
            setPreviewUrls(files.map((file) => URL.createObjectURL(file)));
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

    const handleSetPrimary = (image) => {
        router.post(
            route('item-images.set-primary', image.id),
            {},
            { preserveScroll: true }
        );
    };

    const handleDeleteImage = (image) => {
        if (confirm('Hapus foto ini?')) {
            router.delete(route('item-images.destroy', image.id), {
                preserveScroll: true,
            });
        }
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        const queryParams = {};
        Object.entries(returnFilters || {}).forEach(([k, v]) => {
            if (v !== null && v !== '') {
                queryParams[`return_${k}`] = v;
            }
        });
        post(route('items.update', { item: item.id, ...queryParams }), {
            forceFormData: true,
        });
    };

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
        ]
            .filter(Boolean)
            .join(' • '),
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
        <AuthenticatedLayout>
            <Head title={`Edit Barang: ${item.item_name}`} />

            <div className="max-w-4xl mx-auto space-y-6">
                {/* Page Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                    <div className="min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                            <span className="badge badge-warning badge-sm font-semibold">
                                Mode Edit Barang
                            </span>
                            {item.mn_code && (
                                <span className="badge badge-outline font-mono text-xs">
                                    MN: {item.mn_code}
                                </span>
                            )}
                        </div>
                        <h1 className="text-xl font-extrabold text-slate-900 tracking-tight truncate">
                            {item.item_name}
                        </h1>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Perbarui informasi barang, tambah barang masuk, data SAP/PO, atau foto produk.
                        </p>
                    </div>

                    <Link
                        href={route('items.index', returnFilters)}
                        className="btn btn-sm btn-outline border-slate-300 text-slate-700 hover:bg-slate-100 hover:text-slate-900 text-xs font-semibold shrink-0"
                    >
                        ← Kembali ke Katalog
                    </Link>
                </div>

                <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                    {/* Tabs Navigation */}
                    <div className="tabs tabs-boxed mb-5 bg-base-200/70 p-1 rounded-xl">
                        <button
                            type="button"
                            onClick={() => setActiveTab('workshop')}
                            className={`tab flex-1 font-semibold text-xs transition gap-1.5 ${
                                activeTab === 'workshop' ? 'tab-active !bg-primary !text-white shadow-sm' : ''
                            }`}
                        >
                            <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                            </svg>
                            <span>Workshop & Stok</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveTab('sap')}
                            className={`tab flex-1 font-semibold text-xs transition gap-1.5 ${
                                activeTab === 'sap' ? 'tab-active !bg-primary !text-white shadow-sm' : ''
                            }`}
                        >
                            <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                            </svg>
                            <span>Data Master SAP & PO</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveTab('photos')}
                            className={`tab flex-1 font-semibold text-xs transition gap-1.5 ${
                                activeTab === 'photos' ? 'tab-active !bg-primary !text-white shadow-sm' : ''
                            }`}
                        >
                            <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                            </svg>
                            <span>Foto Produk ({item?.images?.length || 0})</span>
                        </button>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-4">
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
                                        className="input input-bordered input-sm w-full"
                                    />
                                    {errors.item_name && (
                                        <span className="text-error text-xs">{errors.item_name}</span>
                                    )}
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
                                            Tipe Instrumen / Teknik <span className="text-error">*</span>
                                        </span>
                                    </label>
                                    <select
                                        value={data.type}
                                        onChange={(e) => setData('type', e.target.value)}
                                        className="select select-bordered w-full"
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
                                            Unit Satuan <span className="text-error">*</span>
                                        </span>
                                    </label>
                                    <select
                                        value={data.unit}
                                        onChange={(e) => setData('unit', e.target.value)}
                                        className="select select-bordered w-full font-semibold"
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
                                        className="select select-bordered w-full"
                                    >
                                        <option value="">-- Pilih Lokasi Rak --</option>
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
                                        className="select select-bordered w-full"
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
                                </div>

                                <div>
                                    <label className="label py-1">
                                        <span className="label-text font-bold text-xs text-base-content">
                                            Stok Sistem (Current Available) <span className="text-error">*</span>
                                            {Number(data.incoming_qty) > 0 && (
                                                <span className="ml-1.5 text-emerald-600 font-mono">
                                                    (+{Number(data.incoming_qty)} →{' '}
                                                    {Number(data.system_stock || 0) + Number(data.incoming_qty)})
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
                                    {errors.system_stock && (
                                        <span className="text-error text-xs">{errors.system_stock}</span>
                                    )}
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
                                    {errors.actual_stock && (
                                        <span className="text-error text-xs">{errors.actual_stock}</span>
                                    )}
                                </div>

                                {/* Tambah Barang Masuk (Opsional) */}
                                <div className="sm:col-span-2 bg-emerald-50/50 rounded-xl border border-emerald-200 p-3.5 space-y-3">
                                    <div>
                                        <span className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
                                            <svg className="w-4 h-4 text-emerald-700 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                                            </svg>
                                            <span>Tambah Barang Masuk (Opsional)</span>
                                        </span>
                                        <span className="text-[11px] text-emerald-700/80 block">
                                            Isi jika ada barang datang baru. Qty akan otomatis ditambahkan ke stok sistem saat disimpan.
                                        </span>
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
                                            {errors.incoming_qty && (
                                                <span className="text-error text-[11px]">{errors.incoming_qty}</span>
                                            )}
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
                                        {errors.incoming_photo && (
                                            <span className="text-error text-[11px] block mt-1">
                                                {errors.incoming_photo}
                                            </span>
                                        )}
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

                                {/* Log Masuk dan Keluar */}
                                <div className="sm:col-span-2 bg-base-200/40 rounded-lg border border-base-300 p-3 space-y-2">
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-bold text-base-content flex items-center gap-1.5">
                                            <svg className="w-4 h-4 text-base-content/70 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
                                            </svg>
                                            <span>Log Masuk dan Keluar</span>
                                        </span>
                                        <span className="text-[11px] text-base-content/60">
                                            {combinedLogs.length} riwayat
                                        </span>
                                    </div>
                                    {combinedLogs.length > 0 ? (
                                        <div className="max-h-44 overflow-y-auto divide-y divide-base-200 bg-base-100 rounded border border-base-200">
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
                                                                className="text-[10px] text-primary hover:underline inline-flex items-center gap-1"
                                                            >
                                                                <svg className="w-3 h-3 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                                                                </svg>
                                                                <span>Foto</span>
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

                                <div>
                                    <label className="label py-1">
                                        <span className="label-text font-bold text-xs text-base-content">
                                            Catatan Operasional / Notes
                                        </span>
                                    </label>
                                    <textarea
                                        value={data.notes}
                                        onChange={(e) => setData('notes', e.target.value)}
                                        rows="2"
                                        className="textarea textarea-bordered text-xs w-full"
                                    />
                                </div>
                            </div>
                        )}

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
                                        className="input input-bordered input-sm w-full font-mono"
                                    />
                                </div>

                                <div>
                                    <label className="label py-1">
                                        <span className="label-text font-bold text-xs text-base-content">
                                            Deskripsi Resmi SAP
                                        </span>
                                    </label>
                                    <input
                                        type="text"
                                        value={data.sap_description}
                                        onChange={(e) => setData('sap_description', e.target.value)}
                                        className="input input-bordered input-sm w-full font-mono text-xs"
                                    />
                                </div>

                                <div className="sm:col-span-2 p-3 bg-base-200/50 rounded-xl border border-base-300 space-y-2.5">
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <label className="font-bold text-xs text-base-content block">
                                                Daftar Nomor PO & Tanggal PO (Nullable)
                                            </label>
                                            <span className="text-[11px] text-base-content/60 block">
                                                Satu produk dapat memiliki banyak nomor PO beserta tanggal PO.
                                            </span>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setData('po_numbers', [
                                                    ...(data.po_numbers || []),
                                                    { number: '', date: '' },
                                                ])
                                            }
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
                                                            updated[index] = {
                                                                ...updated[index],
                                                                number: e.target.value,
                                                            };
                                                            setData('po_numbers', updated);
                                                            if (index === 0) setData('no_po', e.target.value);
                                                        }}
                                                        placeholder={`Nomor PO #${index + 1}`}
                                                        className="input input-bordered input-sm w-full font-mono text-xs"
                                                    />
                                                </div>
                                                <div className="w-40 sm:w-48">
                                                    <input
                                                        type="text"
                                                        value={po.date || ''}
                                                        onChange={(e) => {
                                                            const updated = [...(data.po_numbers || [])];
                                                            updated[index] = {
                                                                ...updated[index],
                                                                date: e.target.value,
                                                            };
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
                                                            const updated = (data.po_numbers || []).filter(
                                                                (_, i) => i !== index
                                                            );
                                                            setData('po_numbers', updated);
                                                            if (index === 0) {
                                                                setData('no_po', updated[0]?.number || '');
                                                            }
                                                        }}
                                                        className="btn btn-xs btn-ghost btn-circle text-error"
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
                                            Klasifikasi SAP
                                        </span>
                                    </label>
                                    <select
                                        value={data.sap_classification}
                                        onChange={(e) => setData('sap_classification', e.target.value)}
                                        className="select select-bordered w-full"
                                    >
                                        <option value="">-- Pilih Klasifikasi SAP --</option>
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
                                        className="select select-bordered w-full"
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

                        {activeTab === 'photos' && (
                            <div className="space-y-4">
                                <div className="p-4 bg-base-200/50 rounded-xl border border-dashed border-base-300 text-center">
                                    <input
                                        type="file"
                                        multiple
                                        accept="image/*"
                                        onChange={handleFileChange}
                                        className="file-input file-input-bordered file-input-sm w-full max-w-md"
                                    />
                                    <span className="text-[11px] text-base-content/60 mt-2 block">
                                        Pilih satu atau lebih foto baru (otomatis dikompresi).
                                    </span>
                                </div>

                                {previewUrls.length > 0 && (
                                    <div>
                                        <span className="text-xs font-semibold text-primary block mb-2">
                                            Foto baru yang akan diunggah ({previewUrls.length}):
                                        </span>
                                        <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
                                            {previewUrls.map((url, i) => (
                                                <div
                                                    key={i}
                                                    className="relative rounded-lg overflow-hidden border border-base-300 h-24"
                                                >
                                                    <img
                                                        src={url}
                                                        alt="Preview"
                                                        className="w-full h-full object-cover"
                                                    />
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {item.images && item.images.length > 0 && (
                                    <div className="border-t border-base-200 pt-4">
                                        <span className="text-xs font-bold text-base-content block mb-2">
                                            Foto yang sudah tersimpan:
                                        </span>
                                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                            {item.images.map((img) => (
                                                <div
                                                    key={img.id}
                                                    className={`relative rounded-lg overflow-hidden border-2 p-1 bg-base-100 ${
                                                        img.is_primary
                                                            ? 'border-primary ring-2 ring-primary/20'
                                                            : 'border-base-300'
                                                    }`}
                                                >
                                                    <div className="h-28 rounded overflow-hidden">
                                                        <img
                                                            src={img.image_url}
                                                            alt="Item"
                                                            className="w-full h-full object-cover"
                                                        />
                                                    </div>
                                                    <div className="mt-2 flex items-center justify-between gap-1">
                                                        {img.is_primary ? (
                                                            <span className="badge badge-primary badge-xs text-[10px]">
                                                                Utama
                                                            </span>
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
                            <div className="alert alert-error text-xs py-2.5 rounded-xl text-white">
                                <span>Gagal menyimpan: {Object.values(errors)[0]}</span>
                            </div>
                        )}

                        <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-2.5">
                            <Link
                                href={route('items.index', returnFilters)}
                                className="btn btn-sm btn-ghost text-slate-500"
                            >
                                Batal
                            </Link>
                            <button
                                type="submit"
                                disabled={processing || isCompressing}
                                className="btn btn-sm btn-primary font-semibold text-white px-6"
                            >
                                {isCompressing
                                    ? 'Mengompres Foto...'
                                    : processing
                                        ? 'Menyimpan...'
                                        : 'Simpan Perubahan'}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
