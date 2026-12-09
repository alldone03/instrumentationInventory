import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import CreatableSelect from '@/Components/CreatableSelect';
import { Head, Link, useForm } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';

const CART_STORAGE_KEY = 'instrument_inventory_cart';

export default function CheckoutIndex({ requesterNames = [], purposeNotes = [] }) {
    const fileInputRef = useRef(null);
    const [photoPreview, setPhotoPreview] = useState(null);

    const [cartItems, setCartItems] = useState(() => {
        try {
            const saved = localStorage.getItem(CART_STORAGE_KEY);
            return saved ? JSON.parse(saved) : [];
        } catch {
            return [];
        }
    });

    useEffect(() => {
        try {
            localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cartItems));
        } catch (e) {
            console.error('Failed to save cart', e);
        }
    }, [cartItems]);

    const toolItems = cartItems.filter((item) => item.item_category === 'tool');
    const materialItems = cartItems.filter((item) => item.item_category !== 'tool');

    const hasTools = toolItems.length > 0;
    const hasMaterials = materialItems.length > 0;
    const requiresApproval = cartItems.some((item) => item.requires_approval);
    const totalCartCount = cartItems.reduce((acc, curr) => acc + curr.quantity, 0);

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
    const [namaUserList, setNamaUserList] = useState([...namaUserOptions]);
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
        setNamaUserList((prev) => [...prev, newOption]);
    };

    const handleCreatePurposeNote = (newOption) => {
        setPurposeOptions((prev) => [...prev, newOption]);
    };

    const handleUpdateQuantity = (itemId, quantity) => {
        if (quantity <= 0) {
            handleRemoveFromCart(itemId);
            return;
        }
        setCartItems((prev) =>
            prev.map((i) => (i.id === itemId ? { ...i, quantity } : i))
        );
    };

    const handleRemoveFromCart = (itemId) => {
        setCartItems((prev) => prev.filter((i) => i.id !== itemId));
    };

    const handleClearCart = () => {
        setCartItems([]);
    };

    const handlePhotoChange = (e) => {
        const file = e.target.files?.[0];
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
                setCartItems([]);
                localStorage.removeItem(CART_STORAGE_KEY);
            },
        });
    };

    const renderItemRow = (item, accent = 'blue') => {
        const isTool = accent === 'purple';
        return (
            <div
                key={item.id}
                className="p-3.5 bg-white rounded-xl border border-slate-200 hover:border-slate-300 transition flex items-center justify-between gap-3"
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
                    <h4 className="font-semibold text-xs sm:text-sm text-slate-800 truncate">
                        {item.item_name}
                    </h4>
                    <span className="text-[11px] text-slate-400">
                        Stok tersedia: {item.system_stock} {item.unit || 'PCS'}
                    </span>
                </div>

                {/* Qty Stepper */}
                <div className="flex items-center gap-1.5 shrink-0">
                    <div className="flex items-center bg-slate-50 border border-slate-200 rounded-lg p-0.5">
                        <button
                            type="button"
                            onClick={() => handleUpdateQuantity(item.id, item.quantity - 1)}
                            className="w-7 h-7 flex items-center justify-center rounded-md text-slate-600 hover:bg-white hover:shadow-sm transition text-xs font-bold"
                            title="Kurangi"
                        >
                            -
                        </button>
                        <div className="px-2.5 text-center min-w-[2.5rem]">
                            <span className="font-mono font-bold text-xs text-slate-800 block leading-none">
                                {item.quantity}
                            </span>
                            <span className="text-[9px] text-slate-400 font-medium leading-none">
                                {item.unit || 'PCS'}
                            </span>
                        </div>
                        <button
                            type="button"
                            onClick={() => handleUpdateQuantity(item.id, item.quantity + 1)}
                            disabled={item.quantity >= item.system_stock}
                            className="w-7 h-7 flex items-center justify-center rounded-md text-slate-600 hover:bg-white hover:shadow-sm transition text-xs font-bold disabled:opacity-40"
                            title="Tambah"
                        >
                            +
                        </button>
                    </div>
                    <button
                        type="button"
                        onClick={() => handleRemoveFromCart(item.id)}
                        className="w-7 h-7 flex items-center justify-center rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition text-xs"
                        title="Hapus item"
                    >
                        ✕
                    </button>
                </div>
            </div>
        );
    };

    return (
        <AuthenticatedLayout cartCount={totalCartCount}>
            <Head title="Checkout Barang" />

            <div className="max-w-5xl mx-auto space-y-6">
                {/* Page Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
                            </svg>
                        </div>
                        <div>
                            <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">
                                Checkout Barang
                            </h1>
                            <p className="text-xs text-slate-500">
                                Periksa daftar barang dan lengkapi detail pengambilan atau peminjaman.
                            </p>
                        </div>
                    </div>

                    <Link
                        href={route('items.index')}
                        className="btn btn-sm btn-outline border-slate-300 text-slate-700 hover:bg-slate-100 hover:text-slate-900 text-xs font-semibold"
                    >
                        ← Kembali ke Katalog
                    </Link>
                </div>

                {cartItems.length === 0 ? (
                    <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center shadow-sm">
                        <svg className="w-12 h-12 mx-auto mb-3 text-slate-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                        </svg>
                        <h3 className="font-bold text-base text-slate-800">
                            Keranjang Anda masih kosong
                        </h3>
                        <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                            Pilih barang atau alat kerja dari katalog terlebih dahulu untuk melakukan checkout.
                        </p>
                        <Link
                            href={route('items.index')}
                            className="btn btn-sm btn-primary text-white mt-5 text-xs font-semibold"
                        >
                            Jelajahi Katalog Barang
                        </Link>
                    </div>
                ) : (
                    <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                        {/* Left Column: Daftar Barang */}
                        <div className="lg:col-span-7 space-y-4">
                            {/* Compact Status Strip */}
                            <div className="flex flex-wrap items-center gap-2">
                                {hasTools && hasMaterials && (
                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-indigo-50 text-indigo-700 border border-indigo-200">
                                        <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z" />
                                        </svg>
                                        <span>Pisah 2 Log (Tool & Material)</span>
                                    </span>
                                )}
                                {requiresApproval ? (
                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200">
                                        <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                                        </svg>
                                        <span>Perlu Approval TKO Area</span>
                                    </span>
                                ) : (
                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                                        <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                                        </svg>
                                        <span>Auto-Approved</span>
                                    </span>
                                )}
                            </div>

                            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-4">
                                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                                    <span className="text-sm font-bold text-slate-800">
                                        Daftar Barang ({cartItems.length} Item)
                                    </span>
                                    <button
                                        type="button"
                                        onClick={handleClearCart}
                                        className="text-red-500 hover:text-red-600 hover:underline text-xs font-medium"
                                    >
                                        Kosongkan Keranjang
                                    </button>
                                </div>

                                {toolItems.length > 0 && (
                                    <div className="space-y-2">
                                        <div className="flex items-center justify-between text-xs font-semibold text-purple-800 px-1">
                                            <span className="inline-flex items-center gap-1.5">
                                                <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                                </svg>
                                                <span>Peminjaman Alat ({toolItems.length})</span>
                                            </span>
                                            <span className="text-[11px] text-purple-600 font-normal">
                                                Wajib Kembali
                                            </span>
                                        </div>
                                        {toolItems.map((item) => renderItemRow(item, 'purple'))}
                                    </div>
                                )}

                                {materialItems.length > 0 && (
                                    <div className="space-y-2">
                                        <div className="flex items-center justify-between text-xs font-semibold text-blue-800 px-1">
                                            <span className="inline-flex items-center gap-1.5">
                                                <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                                                </svg>
                                                <span>Pengambilan Material ({materialItems.length})</span>
                                            </span>
                                            <span className="text-[11px] text-blue-600 font-normal">
                                                Habis Pakai
                                            </span>
                                        </div>
                                        {materialItems.map((item) => renderItemRow(item, 'blue'))}
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Right Column: Form Details & Submit */}
                        <div className="lg:col-span-5 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
                            <h3 className="text-sm font-bold text-slate-800 border-b border-slate-100 pb-3">
                                Detail Pengambilan / Peminjaman
                            </h3>

                            {/* Purpose Notes Dropdown */}
                            <div>
                                <label className="block font-bold text-xs text-slate-700 mb-1.5">
                                    Keperluan / Tag No / Work Order{' '}
                                    <span className="text-red-500">*</span>
                                </label>
                                <CreatableSelect
                                    options={purposeOptions}
                                    value={selectedPurposeNote}
                                    onChange={setSelectedPurposeNote}
                                    onCreateOption={handleCreatePurposeNote}
                                    placeholder="Pilih atau ketik keperluan / Tag No / WO..."
                                />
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
                                <CreatableSelect
                                    options={namaUserList}
                                    value={selectedNamaUser}
                                    onChange={setSelectedNamaUser}
                                    onCreateOption={handleCreateNamaUser}
                                    placeholder="Pilih atau ketik nama pengambil..."
                                />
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
                                    <div className="mt-2.5 relative rounded-xl overflow-hidden border border-slate-200 h-36 bg-slate-900">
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

                            <div className="pt-2 border-t border-slate-100 flex items-center gap-2.5">
                                <Link
                                    href={route('items.index')}
                                    className="btn btn-sm btn-ghost text-slate-500"
                                >
                                    Batal
                                </Link>
                                <button
                                    type="submit"
                                    disabled={processing || cartItems.length === 0}
                                    className={`btn btn-sm h-auto min-h-10 py-2 text-xs sm:text-sm leading-tight text-white font-semibold flex-1 shadow-sm rounded-xl ${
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
                                        'Proses Checkout (2 Log)'
                                    ) : hasTools ? (
                                        'Pinjam Alat'
                                    ) : (
                                        'Ambil Material'
                                    )}
                                </button>
                            </div>
                        </div>
                    </form>
                )}
            </div>
        </AuthenticatedLayout>
    );
}
