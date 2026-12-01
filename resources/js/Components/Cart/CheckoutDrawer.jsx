import { useForm } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import CreatableSelect from '../CreatableSelect';

export default function CheckoutDrawer({
    isOpen,
    onClose,
    cartItems,
    user,
    onUpdateQuantity,
    onRemoveFromCart,
    onClearCart,
    requesterNames,
    purposeNotes = [],
}) {
    const fileInputRef = useRef(null);
    const [photoPreview, setPhotoPreview] = useState(null);

    const toolItems = cartItems.filter((item) => item.item_category === 'tool');
    const materialItems = cartItems.filter((item) => item.item_category !== 'tool');

    const hasTools = toolItems.length > 0;
    const hasMaterials = materialItems.length > 0;

    const { data, setData, post, processing, errors, reset, transform } = useForm({
        purpose_notes: '',
        requester_name: '',
        checkout_photo: null,
        items: cartItems.map((item) => ({ id: item.id, quantity: item.quantity })),
    });

    const namaUserOptions = requesterNames.map((name) => ({
        value: name.requester_name,
        label: name.requester_name,
    }));
    const [NamaUser, setNamaUser] = useState([...namaUserOptions]);
    const [selectedNamaUser, setSelectedNamaUser] = useState(null);

    const purposeOptionsList = purposeNotes.map((note) => ({
        value: note,
        label: note,
    }));
    const [purposeOptions, setPurposeOptions] = useState([...purposeOptionsList]);
    const [selectedPurposeNote, setSelectedPurposeNote] = useState(null);

    useEffect(() => {
        if (selectedNamaUser) {
            setData('requester_name', selectedNamaUser.value);
        }
    }, [selectedNamaUser]);

    useEffect(() => {
        if (selectedPurposeNote) {
            setData('purpose_notes', selectedPurposeNote.value);
        }
    }, [selectedPurposeNote]);

    const handleCreateNamaUser = (newOption) => {
        setNamaUser((prev) => [...prev, newOption]);
    };

    const handleCreatePurposeNote = (newOption) => {
        setPurposeOptions((prev) => [...prev, newOption]);
    };

    const requiresApproval = cartItems.some((item) => item.requires_approval);

    const handlePhotoChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            setData('checkout_photo', file);
            setPhotoPreview(URL.createObjectURL(file));
        }
    };

    const handleRemovePhoto = () => {
        setData('checkout_photo', null);
        setPhotoPreview(null);
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };

    const handleSelectSuggestion = (suggestion) => {
        const current = (data.purpose_notes || '').trim();
        if (!current) {
            setData('purpose_notes', `${suggestion} - `);
            return;
        }
        if (current.toLowerCase().includes(suggestion.toLowerCase())) {
            return;
        }
        setData('purpose_notes', `${current}, ${suggestion}`);
    };

    const handleSubmit = (e) => {
        e.preventDefault();

        const payloadItems = cartItems.map((item) => ({
            id: item.id,
            quantity: item.quantity,
        }));

        transform((formData) => ({
            ...formData,
            items: payloadItems,
        }));

        post(route('transactions.store'), {
            forceFormData: true,
            onSuccess: () => {
                reset();
                setSelectedNamaUser(null);
                setSelectedPurposeNote(null);
                setPhotoPreview(null);
                onClearCart();
                onClose();
            },
        });
    };

    const renderItemRow = (item, accent = 'blue') => {
        const isTool = accent === 'purple';
        return (
            <div
                key={item.id}
                className="p-3 bg-white rounded-xl border border-slate-200 hover:border-slate-300 transition flex items-center justify-between gap-3"
            >
                <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 mb-1">
                        <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                            {item.mn_code || 'NO MN'}
                        </span>
                        <span
                            className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                                isTool
                                    ? 'bg-purple-50 text-purple-700'
                                    : 'bg-blue-50 text-blue-700'
                            }`}
                        >
                            {isTool ? 'Tool' : 'Part'}
                        </span>
                    </div>
                    <h4 className="font-semibold text-xs text-slate-800 truncate">
                        {item.item_name}
                    </h4>
                    <span className="text-[11px] text-slate-400">
                        Stok: {item.system_stock} {item.unit || 'PCS'}
                    </span>
                </div>

                {/* Qty Stepper */}
                <div className="flex items-center gap-1.5 shrink-0">
                    <div className="flex items-center bg-slate-50 border border-slate-200 rounded-lg p-0.5">
                        <button
                            type="button"
                            onClick={() => onUpdateQuantity(item.id, item.quantity - 1)}
                            className="w-6 h-6 flex items-center justify-center rounded-md text-slate-600 hover:bg-white hover:shadow-sm transition text-xs font-bold"
                            title="Kurangi"
                        >
                            -
                        </button>
                        <div className="px-2 text-center min-w-[2.25rem]">
                            <span className="font-mono font-bold text-xs text-slate-800 block leading-none">
                                {item.quantity}
                            </span>
                            <span className="text-[9px] text-slate-400 font-medium leading-none">
                                {item.unit || 'PCS'}
                            </span>
                        </div>
                        <button
                            type="button"
                            onClick={() => onUpdateQuantity(item.id, item.quantity + 1)}
                            disabled={item.quantity >= item.system_stock}
                            className="w-6 h-6 flex items-center justify-center rounded-md text-slate-600 hover:bg-white hover:shadow-sm transition text-xs font-bold disabled:opacity-40"
                            title="Tambah"
                        >
                            +
                        </button>
                    </div>
                    <button
                        type="button"
                        onClick={() => onRemoveFromCart(item.id)}
                        className="w-7 h-7 flex items-center justify-center rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition text-xs"
                        title="Hapus item"
                    >
                        ✕
                    </button>
                </div>
            </div>
        );
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 overflow-hidden">
            <div
                className="absolute inset-0 bg-slate-900/40 transition-opacity backdrop-blur-sm"
                onClick={onClose}
            />

            <div className="fixed inset-y-0 right-0 max-w-full flex pl-0 sm:pl-10">
                <div className="w-screen sm:max-w-md bg-slate-50 shadow-2xl flex flex-col sm:border-l border-slate-200">
                    {/* Header */}
                    <div className="px-4 py-3.5 bg-white border-b border-slate-200 flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center text-base">
                                🛒
                            </div>
                            <div>
                                <h2 className="font-bold text-sm text-slate-800 leading-tight">
                                    Checkout Barang
                                </h2>
                                <p className="text-[11px] text-slate-400">
                                    {cartItems.length} item dipilih
                                </p>
                            </div>
                        </div>
                        <button
                            onClick={onClose}
                            className="btn btn-sm btn-circle btn-ghost text-slate-400 hover:bg-slate-100"
                        >
                            ✕
                        </button>
                    </div>

                    {/* Content */}
                    <div className="flex-1 overflow-y-auto p-4 space-y-4">
                        {cartItems.length === 0 ? (
                            <div className="h-64 flex flex-col items-center justify-center text-slate-400 text-center bg-white rounded-2xl border border-slate-200 p-6">
                                <span className="text-4xl mb-2">📦</span>
                                <p className="font-semibold text-sm text-slate-600">
                                    Keranjang Anda masih kosong
                                </p>
                                <p className="text-xs text-slate-400 mt-1">
                                    Pilih barang dari katalog untuk melakukan checkout.
                                </p>
                            </div>
                        ) : (
                            <form id="checkout-form" onSubmit={handleSubmit} className="space-y-4">
                                {/* Compact Status Strip */}
                                <div className="flex flex-wrap items-center gap-1.5">
                                    {hasTools && hasMaterials && (
                                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-indigo-50 text-indigo-700 border border-indigo-200">
                                            ⚡ Pisah 2 Log (Tool & Material)
                                        </span>
                                    )}
                                    {requiresApproval ? (
                                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200">
                                            ⚠️ Perlu Approval TKO Area
                                        </span>
                                    ) : (
                                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                                            ✅ Auto-Approved
                                        </span>
                                    )}
                                </div>

                                {/* Daftar Barang */}
                                <div className="space-y-3">
                                    <div className="flex items-center justify-between px-0.5">
                                        <span className="text-xs font-bold text-slate-700">
                                            Daftar Barang
                                        </span>
                                        <button
                                            type="button"
                                            onClick={onClearCart}
                                            className="text-red-500 hover:text-red-600 hover:underline text-[11px] font-medium"
                                        >
                                            Kosongkan
                                        </button>
                                    </div>

                                    {toolItems.length > 0 && (
                                        <div className="space-y-2">
                                            <div className="flex items-center justify-between text-[11px] font-semibold text-purple-800 px-1">
                                                <span>🔧 Peminjaman Alat ({toolItems.length})</span>
                                                <span className="text-[10px] text-purple-600 font-normal">
                                                    Wajib Kembali
                                                </span>
                                            </div>
                                            {toolItems.map((item) => renderItemRow(item, 'purple'))}
                                        </div>
                                    )}

                                    {materialItems.length > 0 && (
                                        <div className="space-y-2">
                                            <div className="flex items-center justify-between text-[11px] font-semibold text-blue-800 px-1">
                                                <span>📦 Pengambilan Material ({materialItems.length})</span>
                                                <span className="text-[10px] text-blue-600 font-normal">
                                                    Habis Pakai
                                                </span>
                                            </div>
                                            {materialItems.map((item) => renderItemRow(item, 'blue'))}
                                        </div>
                                    )}
                                </div>

                                {/* Form Details Card */}
                                <div className="bg-white p-3.5 rounded-2xl border border-slate-200 space-y-3.5">
                                    {/* Purpose Notes Dropdown */}
                                    <div>
                                        <label className="block font-bold text-xs text-slate-700 mb-1.5">
                                            Keperluan / Tag No / Work Order{' '}
                                            <span className="text-red-500">*</span>
                                        </label>

                                        <div className="w-full">
                                            <CreatableSelect
                                                options={purposeOptions}
                                                value={selectedPurposeNote}
                                                onChange={setSelectedPurposeNote}
                                                onCreateOption={handleCreatePurposeNote}
                                                placeholder="Pilih atau ketik keperluan / Tag No / WO..."
                                            />
                                        </div>
                                        {errors.purpose_notes && (
                                            <span className="text-red-500 text-xs mt-1 block">
                                                {errors.purpose_notes}
                                            </span>
                                        )}
                                    </div>

                                    {/* Nama Pengambil */}
                                    <div>
                                        <label className="block font-bold text-xs text-slate-700 mb-1.5">
                                            Nama Pengambil <span className="text-red-500">*</span>
                                        </label>
                                        <div className="w-full">
                                            <CreatableSelect
                                                options={NamaUser}
                                                value={selectedNamaUser}
                                                onChange={setSelectedNamaUser}
                                                onCreateOption={handleCreateNamaUser}
                                                placeholder="Pilih atau ketik nama pengambil..."
                                            />
                                        </div>
                                        {errors.requester_name && (
                                            <span className="text-red-500 text-xs mt-1 block">
                                                {errors.requester_name}
                                            </span>
                                        )}
                                    </div>

                                    {/* Optional Photo Upload */}
                                    <div>
                                        <div className="flex items-center justify-between mb-1">
                                            <label className="font-bold text-xs text-slate-700">
                                                Foto Bukti Fisik Barang
                                            </label>
                                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 font-medium">
                                                Opsional
                                            </span>
                                        </div>
                                        <p className="text-[11px] text-slate-400 mb-2">
                                            Unggah foto barang/alat saat diambil (jika diperlukan).
                                        </p>

                                        <input
                                            ref={fileInputRef}
                                            type="file"
                                            accept="image/*"
                                            capture="environment"
                                            onChange={handlePhotoChange}
                                            className="file-input file-input-bordered file-input-sm w-full bg-slate-50 border-slate-200 text-xs rounded-xl"
                                        />
                                        {errors.checkout_photo && (
                                            <span className="text-red-500 text-xs mt-1 block">
                                                {errors.checkout_photo}
                                            </span>
                                        )}

                                        {photoPreview && (
                                            <div className="mt-2.5 relative rounded-xl overflow-hidden border border-slate-200 h-32 bg-slate-900">
                                                <img
                                                    src={photoPreview}
                                                    alt="Bukti Checkout"
                                                    className="w-full h-full object-contain"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={handleRemovePhoto}
                                                    className="btn btn-xs btn-circle btn-error text-white absolute top-2 right-2 shadow"
                                                >
                                                    ✕
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </form>
                        )}
                    </div>

                    {/* Footer / Submit */}
                    {cartItems.length > 0 && (
                        <div className="p-3 sm:p-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-white border-t border-slate-200 flex items-center justify-between gap-2 sm:gap-3">
                            <button
                                type="button"
                                onClick={onClose}
                                className="btn btn-sm btn-ghost text-slate-500 shrink-0"
                            >
                                Tutup
                            </button>
                            <button
                                type="submit"
                                form="checkout-form"
                                disabled={processing || cartItems.length === 0}
                                className={`btn btn-sm h-auto min-h-9 py-2 text-xs sm:text-sm leading-tight text-white font-semibold flex-1 shadow-sm rounded-xl ${
                                    hasTools && hasMaterials
                                        ? 'btn-primary bg-gradient-to-r from-purple-600 to-blue-600 border-0'
                                        : hasTools
                                            ? 'btn-secondary'
                                            : 'btn-primary'
                                }`}
                            >
                                {processing ? (
                                    <span className="loading loading-spinner loading-xs"></span>
                                ) : hasTools && hasMaterials ? (
                                    'Proses Checkout (2 Log) 🚀'
                                ) : hasTools ? (
                                    'Pinjam Alat 🔧'
                                ) : (
                                    'Ambil Material 📦'
                                )}
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
