import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import ItemCard from '@/Components/Catalog/ItemCard';
import ItemModal from '@/Components/Catalog/ItemModal';
import LocationManagementModal from '@/Components/Catalog/LocationManagementModal';
import PhotoGalleryModal from '@/Components/Catalog/PhotoGalleryModal';
import StockOpnameModal from '@/Components/Catalog/StockOpnameModal';
import CheckoutDrawer from '@/Components/Cart/CheckoutDrawer';
import { Head, router, usePage } from '@inertiajs/react';
import axios from 'axios';
import { useEffect, useRef, useState } from 'react';

export default function Index({ items, filters = {}, locations = [], workAreas = [], types = [], units = [], sapClassifications = [], requesterNames, purposeNotes = [], selectedSapItemIds = [] }) {
    const { auth } = usePage().props;
    const user = auth.user;

    const [search, setSearch] = useState(filters.search || '');
    const [selectedType, setSelectedType] = useState(filters.type || '');
    const [selectedLocation, setSelectedLocation] = useState(filters.location_id || '');
    const [selectedArea, setSelectedArea] = useState(filters.owner_work_area_id || '');
    const [selectedCategory, setSelectedCategory] = useState(filters.item_category || '');

    // Infinite scroll state
    const [allItems, setAllItems] = useState(items.data || []);
    const [nextPageUrl, setNextPageUrl] = useState(items.next_page_url);
    const [isLoadingMore, setIsLoadingMore] = useState(false);
    const isLoadingMoreRef = useRef(false);

    useEffect(() => {
        setAllItems(items.data || []);
        setNextPageUrl(items.next_page_url);
    }, [items]);

    useEffect(() => {
        if (!nextPageUrl) return;
        const observer = new IntersectionObserver(
            (entries) => {
                if (entries[0].isIntersecting && nextPageUrl && !isLoadingMoreRef.current) {
                    isLoadingMoreRef.current = true;
                    setIsLoadingMore(true);
                    axios
                        .get(nextPageUrl, { headers: { Accept: 'application/json' } })
                        .then((res) => {
                            const incoming = res.data?.data || [];
                            setAllItems((prev) => {
                                const existingIds = new Set(prev.map((item) => item.id));
                                return [...prev, ...incoming.filter((item) => !existingIds.has(item.id))];
                            });
                            setNextPageUrl(res.data?.next_page_url || null);
                        })
                        .catch((err) => console.error('Failed to load more items', err))
                        .finally(() => {
                            isLoadingMoreRef.current = false;
                            setIsLoadingMore(false);
                        });
                }
            },
            { rootMargin: '0px', threshold: 0.1 }
        );

        const el = loadMoreRef.current;
        if (el) observer.observe(el);
        return () => observer.disconnect();
    }, [nextPageUrl]);

    // Refs
    const debounceRef = useRef(null);
    const loadMoreRef = useRef(null);

    // Cleanup debounce on unmount
    useEffect(() => {
        return () => {
            if (debounceRef.current) clearTimeout(debounceRef.current);
        };
    }, []);

    // Cart state persisted in localStorage
    const [cart, setCart] = useState(() => {
        try {
            const saved = localStorage.getItem('instrument_inventory_cart');
            return saved ? JSON.parse(saved) : [];
        } catch {
            return [];
        }
    });

    useEffect(() => {
        try {
            localStorage.setItem('instrument_inventory_cart', JSON.stringify(cart));
        } catch (e) {
            console.error('Failed to save cart', e);
        }
    }, [cart]);

    // Modals
    const [isItemModalOpen, setIsItemModalOpen] = useState(false);
    const [editingItem, setEditingItem] = useState(null);

    const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);

    const [isGalleryOpen, setIsGalleryOpen] = useState(false);
    const [galleryItem, setGalleryItem] = useState(null);

    const [isOpnameOpen, setIsOpnameOpen] = useState(false);
    const [opnameItem, setOpnameItem] = useState(null);

    const [isCheckoutDrawerOpen, setIsCheckoutDrawerOpen] = useState(false);
    const [toastMessage, setToastMessage] = useState(null);

    // Selected products for SAP Export (TKNO Admin only)
    const [selectedItemIds, setSelectedItemIds] = useState(
        user?.role === 'tkno_admin' ? selectedSapItemIds : []
    );

    useEffect(() => {
        if (user?.role === 'tkno_admin') {
            setSelectedItemIds(selectedSapItemIds);
        } else {
            setSelectedItemIds([]);
        }
    }, [selectedSapItemIds, user?.role]);

    const persistSapSelection = (payload) => {
        if (user?.role !== 'tkno_admin') return;
        axios
            .post(route('items.sap-selection'), payload)
            .then((res) => {
                if (Array.isArray(res.data?.selected_ids)) {
                    setSelectedItemIds(res.data.selected_ids);
                }
            })
            .catch((err) => console.error('Failed to save SAP selection', err));
    };

    const toggleSelectItem = (id) => {
        const isCurrentlySelected = selectedItemIds.includes(id);
        const nextSelected = !isCurrentlySelected;
        setSelectedItemIds((prev) =>
            nextSelected ? Array.from(new Set([...prev, id])) : prev.filter((item) => item !== id)
        );
        persistSapSelection({ ids: [id], selected: nextSelected });
    };

    const handleSelectAllOnPage = () => {
        if (!allItems || allItems.length === 0) return;
        const loadedIds = allItems.map((item) => item.id);
        const allSelected = loadedIds.every((id) => selectedItemIds.includes(id));

        if (allSelected) {
            // Unselect all loaded items
            setSelectedItemIds((prev) => prev.filter((id) => !loadedIds.includes(id)));
            persistSapSelection({ ids: loadedIds, selected: false });
        } else {
            // Select all loaded items
            setSelectedItemIds((prev) => Array.from(new Set([...prev, ...loadedIds])));
            persistSapSelection({ ids: loadedIds, selected: true });
        }
    };

    const handleClearSelected = () => {
        setSelectedItemIds([]);
        persistSapSelection({ clear: true });
    };

    const handleDeleteItem = (item) => {
        if (confirm(`Apakah Anda yakin ingin menghapus barang "${item.item_name}"? Tindakan ini tidak dapat dibatalkan.`)) {
            router.delete(route('items.destroy', item.id), {
                preserveScroll: true,
                onSuccess: () => {
                    setToastMessage(`✓ Barang "${item.item_name}" berhasil dihapus`);
                    setTimeout(() => {
                        setToastMessage((current) => (current ? null : current));
                    }, 3500);
                },
            });
        }
    };

    // Filter Trigger
    const searchTimeoutRef = useRef(null);

    useEffect(() => {
        return () => {
            if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
        };
    }, []);

    const applyFilters = (newFilters) => {
        router.get(
            route('items.index'),
            {
                ...filters,
                ...newFilters,
            },
            {
                preserveState: true,
                preserveScroll: true,
                replace: true,
            }
        );
    };

    const handleSearchChange = (value) => {
        setSearch(value);
        if (searchTimeoutRef.current) {
            clearTimeout(searchTimeoutRef.current);
        }
        searchTimeoutRef.current = setTimeout(() => {
            applyFilters({ search: value });
        }, 1000);
    };

    const handleSearchSubmit = (e) => {
        e.preventDefault();
        if (searchTimeoutRef.current) {
            clearTimeout(searchTimeoutRef.current);
        }
        applyFilters({ search });
    };

    const handleResetFilters = () => {
        if (searchTimeoutRef.current) {
            clearTimeout(searchTimeoutRef.current);
        }
        setSearch('');
        setSelectedType('');
        setSelectedLocation('');
        setSelectedArea('');
        setSelectedCategory('');
        router.get(route('items.index'), {}, { preserveScroll: true });
    };

    // Cart handlers
    const handleAddToCart = (item) => {
        let addedCount = 1;
        setCart((prev) => {
            const existing = prev.find((i) => i.id === item.id);
            if (existing) {
                if (existing.quantity < item.system_stock) {
                    addedCount = existing.quantity + 1;
                    return prev.map((i) =>
                        i.id === item.id ? { ...i, quantity: i.quantity + 1 } : i
                    );
                }
                return prev;
            }
            return [...prev, { ...item, quantity: 1 }];
        });

        const actionText = item.item_category === 'tool' ? 'Peminjaman alat' : 'Pengambilan material';
        setToastMessage(`✓ ${actionText} "${item.item_name}" berhasil dimasukkan ke keranjang`);
        setTimeout(() => {
            setToastMessage((current) => (current ? null : current));
        }, 3500);
    };

    const handleUpdateQuantity = (itemId, quantity) => {
        if (quantity <= 0) {
            handleRemoveFromCart(itemId);
            return;
        }
        setCart((prev) =>
            prev.map((i) => (i.id === itemId ? { ...i, quantity } : i))
        );
    };

    const handleRemoveFromCart = (itemId) => {
        setCart((prev) => prev.filter((i) => i.id !== itemId));
    };

    const handleClearCart = () => {
        setCart([]);
        console.log("cleared");
    };

    const totalCartCount = cart.reduce((acc, curr) => acc + curr.quantity, 0);

    return (
        <AuthenticatedLayout cartCount={totalCartCount} onOpenCart={() => setIsCheckoutDrawerOpen(true)}>
            <Head title="Katalog Barang & Tools" />

            {/* Toast Notification Top Right */}
            {toastMessage && (
                <div className="fixed top-20 right-6 z-50 animate-bounce-short">
                    <div className="bg-slate-900 text-white px-4 py-3 rounded-xl shadow-xl flex items-center gap-3 border border-slate-700/60 max-w-sm">
                        <div className="w-7 h-7 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0 font-bold text-sm">
                            ✓
                        </div>
                        <div className="flex-1 min-w-0">
                            <p className="text-xs font-medium text-slate-100 line-clamp-2">
                                {toastMessage}
                            </p>
                        </div>
                        <button
                            onClick={() => setIsCheckoutDrawerOpen(true)}
                            className="btn btn-xs bg-blue-600 hover:bg-blue-500 text-white border-0 font-semibold shrink-0"
                        >
                            Lihat
                        </button>
                        <button
                            onClick={() => setToastMessage(null)}
                            className="text-slate-400 hover:text-white text-xs ml-1"
                        >
                            ✕
                        </button>
                    </div>
                </div>
            )}

            <div className="max-w-7xl mx-auto space-y-6">
                {/* Header & Quick Action Bar */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-base-100 p-5 rounded-2xl border border-base-300 shadow-sm">
                    <div>

                        <div className="flex items-center gap-2 mb-1">
                            <span className="badge badge-primary font-mono text-xs">Workshop Inventory</span>
                            <span className="badge badge-outline text-xs">SAP Synchronized</span>
                        </div>
                        <h1 className="text-2xl font-black text-base-content tracking-tight">
                            Katalog Gudang, Sparepart & Tools
                        </h1>
                        <p className="text-xs text-base-content/60 mt-1">
                            Sistem pengelolaan pengambilan sparepart dan peminjaman alat kerja instrumen lapangan.
                        </p>
                    </div>

                    <div className="flex items-center flex-wrap gap-2.5">
                        {/* Location Management Button for TKO and Admin */}
                        {(user?.role === 'tkno_admin' || user?.role === 'tko') && (
                            <button
                                onClick={() => setIsLocationModalOpen(true)}
                                className="btn btn-outline btn-sm font-semibold gap-1.5 hover:bg-slate-700 hover:text-white transition"
                                title="Kelola Lokasi & Rak Gudang"
                            >
                                <span>📍</span>
                                <span>Kelola Lokasi Rak</span>
                            </button>
                        )}

                        {/* SAP Export Button */}
                        <a
                            href={
                                selectedItemIds.length > 0
                                    ? `${route('items.export-sap')}?ids=${selectedItemIds.join(',')}`
                                    : route('items.export-sap')
                            }
                            className={`btn btn-sm font-semibold gap-1.5 transition ${selectedItemIds.length > 0
                                ? 'btn-success text-white shadow-sm'
                                : 'btn-outline hover:bg-success hover:text-white hover:border-success'
                                }`}
                            title={
                                selectedItemIds.length > 0
                                    ? `Unduh ${selectedItemIds.length} produk terpilih sesuai format SAP`
                                    : 'Unduh seluruh data sesuai format SAP'
                            }
                        >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                            </svg>
                            <span>
                                {selectedItemIds.length > 0
                                    ? `Export SAP (${selectedItemIds.length} Dipilih)`
                                    : 'Export SAP (CSV)'}
                            </span>
                        </a>

                        {/* Add Item Button for TKO and Admin */}
                        {(user?.role === 'tkno_admin' || user?.role === 'tko') && (
                            <button
                                onClick={() => {
                                    setEditingItem(null);
                                    setIsItemModalOpen(true);
                                }}
                                className="btn btn-primary btn-sm text-white font-semibold gap-1.5 shadow-sm"
                            >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
                                </svg>
                                <span>Tambah Barang Baru</span>
                            </button>
                        )}

                        {/* Floating Cart Open Button */}
                        <button
                            onClick={() => setIsCheckoutDrawerOpen(true)}
                            className="btn btn-neutral btn-sm font-semibold gap-2 shadow-sm relative"
                        >
                            <span>🛒 Keranjang</span>
                            {totalCartCount > 0 && (
                                <span className="badge badge-primary badge-sm font-mono font-bold text-white">
                                    {totalCartCount}
                                </span>
                            )}
                        </button>
                    </div>
                </div>

                {/* Sticky Filters, Search & Admin Multi-select Wrapper */}
                <div className="sticky top-16 z-20 space-y-3 bg-slate-50/95 backdrop-blur-sm py-2">
                    {/* Filters & Instant Search Bar */}
                    <div className="bg-base-100 p-4 rounded-2xl border border-base-300 shadow-sm space-y-3">
                        <form onSubmit={handleSearchSubmit}>
                            {/* Search Input */}
                            <div className='flex flex-col gap-3'>

                                <div className="relative flex-1">
                                    <input
                                        type="text"
                                        value={search}
                                        onChange={(e) => handleSearchChange(e.target.value)}
                                        placeholder="Cari nama barang, deskripsi SAP, atau nomor MN (e.g. 6193311)..."
                                        className="input input-bordered input-sm w-full pl-9 text-xs"
                                    />
                                    <svg
                                        className="w-4 h-4 absolute left-3 top-2.5 text-base-content/40"
                                        fill="none"
                                        stroke="currentColor"
                                        viewBox="0 0 24 24"
                                    >
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            strokeWidth="2"
                                            d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                                        />
                                    </svg>
                                </div>

                                <div className='flex flex-col gap-3 md:flex-row justify-between'>

                                    {/* Filter Category */}
                                    <select
                                        value={selectedCategory}
                                        onChange={(e) => {
                                            setSelectedCategory(e.target.value);
                                            applyFilters({ item_category: e.target.value });
                                        }}
                                        className="select select-bordered select-sm text-xs w-full  "
                                    >
                                        <option value="">Semua Kategori</option>
                                        <option value="consumable_part">📦 Sparepart (Consumable)</option>
                                        <option value="tool">🔧 Tools (Returnable)</option>
                                    </select>

                                    {/* Filter Type */}
                                    <select
                                        value={selectedType}
                                        onChange={(e) => {
                                            setSelectedType(e.target.value);
                                            applyFilters({ type: e.target.value });
                                        }}
                                        className="select select-bordered select-sm text-xs w-full  "
                                    >
                                        <option value="">Semua Tipe Teknik</option>
                                        {types.map((t) => (
                                            <option key={t} value={t}>
                                                {t}
                                            </option>
                                        ))}
                                    </select>

                                    {/* Filter Area */}
                                    <select
                                        value={selectedArea}
                                        onChange={(e) => {
                                            setSelectedArea(e.target.value);
                                            applyFilters({ owner_work_area_id: e.target.value });
                                        }}
                                        className="select select-bordered select-sm text-xs w-full  "
                                    >
                                        <option value="">Semua Area Pemilik</option>
                                        {workAreas.map((area) => (
                                            <option key={area.id} value={area.id}>
                                                {area.name}
                                            </option>
                                        ))}
                                    </select>

                                    {/* Filter Location */}
                                    <select
                                        value={selectedLocation}
                                        onChange={(e) => {
                                            setSelectedLocation(e.target.value);
                                            applyFilters({ location_id: e.target.value });
                                        }}
                                        className="select select-bordered select-sm text-xs w-full  "
                                    >
                                        <option value="">Semua Lokasi Rak</option>
                                        {locations.map((loc) => (
                                            <option key={loc.id} value={loc.id}>
                                                {loc.name}
                                            </option>
                                        ))}
                                    </select>

                                    <div className="flex gap-2">
                                        <button type="submit" className="btn btn-sm btn-primary text-white text-xs px-4">
                                            Cari
                                        </button>
                                        {(search || selectedType || selectedLocation || selectedArea || selectedCategory) && (
                                            <button
                                                type="button"
                                                onClick={handleResetFilters}
                                                className="btn btn-sm btn-ghost text-xs"
                                            >
                                                Reset
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </div>

                        </form>
                    </div>

                    {/* Admin Multi-select Toolbar for SAP Export */}
                    {user?.role === 'tkno_admin' && allItems && allItems.length > 0 && (
                        <div className="flex items-center justify-between flex-wrap gap-2 px-4 py-2.5 bg-base-100 rounded-xl border border-base-300 shadow-sm text-xs">
                            <div className="flex items-center gap-2">
                                <span className="font-semibold text-base-content">
                                    Seleksi Ekspor SAP:
                                </span>
                                <button
                                    type="button"
                                    onClick={handleSelectAllOnPage}
                                    className="btn btn-xs btn-outline btn-primary"
                                >
                                    {allItems.every((item) => selectedItemIds.includes(item.id))
                                        ? `Batalkan Seleksi (${allItems.length} Item)`
                                        : `Pilih Semua (${allItems.length} Item)`}
                                </button>
                                {selectedItemIds.length > 0 && (
                                    <button
                                        type="button"
                                        onClick={handleClearSelected}
                                        className="btn btn-xs btn-ghost text-error"
                                    >
                                        Reset Pilihan ({selectedItemIds.length})
                                    </button>
                                )}
                            </div>
                            <div className="text-base-content/60 text-[11px]">
                                {selectedItemIds.length > 0 ? (
                                    <span className="text-primary font-bold">
                                        {selectedItemIds.length} produk siap diekspor ke SAP
                                    </span>
                                ) : (
                                    'Centang kotak pada foto produk untuk memilih sebagian produk'
                                )}
                            </div>
                        </div>
                    )}
                </div>

                {/* Items Grid */}
                {allItems && allItems.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                        {allItems.map((item) => (
                            <ItemCard
                                key={item.id}
                                item={item}
                                user={user}
                                onAddToCart={handleAddToCart}
                                onEdit={(item) => {
                                    setEditingItem(item);
                                    setIsItemModalOpen(true);
                                }}
                                onDelete={handleDeleteItem}
                                onStockOpname={(item) => {
                                    setOpnameItem(item);
                                    setIsOpnameOpen(true);
                                }}
                                onViewGallery={(item) => {
                                    setGalleryItem(item);
                                    setIsGalleryOpen(true);
                                }}
                                isSelected={selectedItemIds.includes(item.id)}
                                onToggleSelect={user?.role === 'tkno_admin' ? toggleSelectItem : null}
                            />
                        ))}
                    </div>
                ) : (
                    <div className="bg-base-100 rounded-2xl border border-base-300 p-12 text-center shadow-sm">
                        <span className="text-5xl block mb-3">🔍</span>
                        <h3 className="font-bold text-lg text-base-content">Tidak ada barang yang ditemukan</h3>
                        <p className="text-xs text-base-content/60 mt-1 max-w-md mx-auto">
                            Coba ubah kata kunci pencarian atau bersihkan filter yang sedang aktif.
                        </p>
                        <button
                            onClick={handleResetFilters}
                            className="btn btn-sm btn-outline mt-4 text-xs font-semibold"
                        >
                            Bersihkan Semua Filter
                        </button>
                    </div>
                )}

                {/* Auto Load on Scroll */}
                <div ref={loadMoreRef} className="flex justify-center py-4">
                    {isLoadingMore ? (
                        <span className="text-xs text-base-content/60 flex items-center gap-2">
                            <span className="loading loading-spinner loading-xs"></span>
                            Memuat barang lainnya...
                        </span>
                    ) : nextPageUrl ? (
                        <span className="text-[11px] text-base-content/40">
                            Scroll ke bawah untuk memuat lebih banyak
                        </span>
                    ) : allItems.length > 0 ? (
                        <span className="text-[11px] text-base-content/40">
                            Semua barang telah ditampilkan ({allItems.length})
                        </span>
                    ) : null}
                </div>
            </div>

            {/* Modals & Drawer */}
            <LocationManagementModal
                isOpen={isLocationModalOpen}
                onClose={() => setIsLocationModalOpen(false)}
                locations={locations}
            />

            <ItemModal
                isOpen={isItemModalOpen}
                item={editingItem}
                user={user}
                onClose={() => {
                    setIsItemModalOpen(false);
                    setEditingItem(null);
                }}
                locations={locations}
                workAreas={workAreas}
                types={types}
                units={units}
                sapClassifications={sapClassifications}
            />

            <StockOpnameModal
                isOpen={isOpnameOpen}
                item={opnameItem}
                onClose={() => {
                    setIsOpnameOpen(false);
                    setOpnameItem(null);
                }}
            />

            <PhotoGalleryModal
                isOpen={isGalleryOpen}
                item={galleryItem}
                onClose={() => {
                    setIsGalleryOpen(false);
                    setGalleryItem(null);
                }}
            />

            <CheckoutDrawer
                isOpen={isCheckoutDrawerOpen}
                onClose={() => setIsCheckoutDrawerOpen(false)}
                cartItems={cart}
                user={user}
                onUpdateQuantity={handleUpdateQuantity}
                onRemoveFromCart={handleRemoveFromCart}
                onClearCart={handleClearCart}
                requesterNames={requesterNames}
                purposeNotes={purposeNotes}

            />
        </AuthenticatedLayout>
    );
}

