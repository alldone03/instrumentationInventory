import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { compressImages } from '@/Utils/imageCompressor';
import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { useState } from 'react';

export default function Create({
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

    const getSavedHistory = () => {
        try {
            const saved = localStorage.getItem('item_modal_last_selections');
            return saved ? JSON.parse(saved) : {};
        } catch {
            return {};
        }
    };

    const history = getSavedHistory();

    const { data, setData, post, processing, errors } = useForm({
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

    const saveSelectionHistory = () => {
        try {
            localStorage.setItem(
                'item_modal_last_selections',
                JSON.stringify({
                    item_category: data.item_category,
                    type: data.type,
                    unit: data.unit,
                    location_id: data.location_id,
                    owner_work_area_id: data.owner_work_area_id,
                    sap_classification: data.sap_classification,
                    sap_status: data.sap_status,
                })
            );
        } catch (e) {
            console.error('Failed to save selection history:', e);
        }
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        saveSelectionHistory();
        post(route('items.store'), {
            forceFormData: true,
        });
    };

    return (
        <AuthenticatedLayout>
            <Head title="Tambah Barang Baru" />

            <div className="max-w-4xl mx-auto space-y-6">
                {/* Page Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                    <div>
                        <div className="flex items-center gap-2 mb-1">
                            <span className="badge badge-primary font-mono text-xs">
                                Workshop Inventory
                            </span>
                        </div>
                        <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">
                            Tambah Barang / Sparepart Baru
                        </h1>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Lengkapi informasi workshop, data SAP/PO, dan foto produk.
                        </p>
                    </div>

                    <Link
                        href={route('items.index')}
                        className="btn btn-sm btn-outline border-slate-300 text-slate-700 hover:bg-slate-100 hover:text-slate-900 text-xs font-semibold"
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
                            className={`tab flex-1 font-semibold text-xs transition ${
                                activeTab === 'workshop' ? 'tab-active !bg-primary !text-white shadow-sm' : ''
                            }`}
                        >
                            🛠️ Workshop & Stok
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveTab('sap')}
                            className={`tab flex-1 font-semibold text-xs transition ${
                                activeTab === 'sap' ? 'tab-active !bg-primary !text-white shadow-sm' : ''
                            }`}
                        >
                            📊 Data Master SAP & PO
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveTab('photos')}
                            className={`tab flex-1 font-semibold text-xs transition ${
                                activeTab === 'photos' ? 'tab-active !bg-primary !text-white shadow-sm' : ''
                            }`}
                        >
                            📸 Foto Produk ({selectedFiles.length})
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
                                        placeholder="Contoh: IDD IIIA Flame Detector Amplifier"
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
                                            Stok Sistem (Awal) <span className="text-error">*</span>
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
                                        placeholder="Contoh: 6193311 (Kosongkan jika belum ada)"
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
                                        placeholder="Contoh: AMPLIFIER FLAME IDD IIIA"
                                        className="input input-bordered input-sm w-full font-mono text-xs"
                                    />
                                </div>

                                {/* Multi PO Inputs */}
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
                                        Pilih satu atau lebih foto produk (otomatis dikompresi).
                                    </span>
                                </div>

                                {previewUrls.length > 0 && (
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
                                href={route('items.index')}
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
                                        : 'Tambah Barang'}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
