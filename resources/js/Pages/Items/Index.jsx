import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import ItemCard from '@/Components/Catalog/ItemCard';
import LocationManagementModal from '@/Components/Catalog/LocationManagementModal';
import PhotoGalleryModal from '@/Components/Catalog/PhotoGalleryModal';
import StockOpnameModal from '@/Components/Catalog/StockOpnameModal';
import { Head, Link, router, usePage } from '@inertiajs/react';
import axios from 'axios';
import { useEffect, useMemo, useRef, useState } from 'react';

const levenshteinDistance = (a, b) => {
    const m = a.length;
    const n = b.length;
    if (m === 0) return n;
    if (n === 0) return m;
    const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
    for (let i = 0; i <= m; i++) dp[i][0] = i;
    for (let j = 0; j <= n; j++) dp[0][j] = j;
    for (let i = 1; i <= m; i++) {
        for (let j = 1; j <= n; j++) {
            const cost = a[i - 1] === b[j - 1] ? 0 : 1;
            dp[i][j] = Math.min(
                dp[i - 1][j] + 1,
                dp[i][j - 1] + 1,
                dp[i - 1][j - 1] + cost
            );
        }
    }
    return dp[m][n];
};

const isSubsequence = (needle, haystack) => {
    let i = 0;
    for (let j = 0; j < haystack.length && i < needle.length; j++) {
        if (needle[i] === haystack[j]) i++;
    }
    return i === needle.length;
};

const renderHighlightedText = (text, query) => {
    if (!text) return null;
    const trimmed = (query || '').trim();
    if (trimmed.length < 2) return text;

    const tokens = trimmed
        .split(/\s+/)
        .filter((t) => t.length >= 2)
        .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));

    if (tokens.length > 0) {
        const regex = new RegExp(`(${tokens.join('|')})`, 'gi');
        const parts = text.split(regex);
        if (parts.length > 1) {
            return parts.map((part, idx) =>
                idx % 2 === 1 ? (
                    <span
                        key={idx}
                        className="font-extrabold text-primary bg-primary/10 px-0.5 rounded"
                    >
                        {part}
                    </span>
                ) : (
                    part
                )
            );
        }
    }

    // Fallback: highlight word(s) that fuzzy-match compactQuery (e.g. "lodcel" -> "Load Cell")
    const compactQuery = trimmed.toLowerCase().replace(/[\s\-_]+/g, '');
    const segments = text.split(/(\s+)/);
    const wordIndices = segments
        .map((seg, idx) => ({ seg, idx }))
        .filter((item) => item.seg.trim().length > 0);

    const matchedWordIndices = new Set();
    for (let i = 0; i < wordIndices.length; i++) {
        const w1 = wordIndices[i].seg.toLowerCase().replace(/[^a-z0-9]/g, '');
        if (w1 && levenshteinDistance(compactQuery, w1) <= Math.max(1, Math.floor(Math.max(compactQuery.length, w1.length) * 0.45))) {
            matchedWordIndices.add(wordIndices[i].idx);
        }
        if (i < wordIndices.length - 1) {
            const w2 = wordIndices[i + 1].seg.toLowerCase().replace(/[^a-z0-9]/g, '');
            const pair = w1 + w2;
            if (pair && levenshteinDistance(compactQuery, pair) <= Math.max(1, Math.floor(Math.max(compactQuery.length, pair.length) * 0.45))) {
                matchedWordIndices.add(wordIndices[i].idx);
                matchedWordIndices.add(wordIndices[i + 1].idx);
            }
        }
    }

    if (matchedWordIndices.size === 0) return text;

    return segments.map((seg, idx) =>
        matchedWordIndices.has(idx) ? (
            <span
                key={idx}
                className="font-extrabold text-primary bg-primary/10 px-0.5 rounded"
            >
                {seg}
            </span>
        ) : (
            seg
        )
    );
};

export default function Index({ items, filters = {}, locations = [], workAreas = [], types = [], units = [], sapClassifications = [], requesterNames, purposeNotes = [], searchSuggestions = [], selectedSapItemIds = [] }) {
    const { auth } = usePage().props;
    const user = auth.user;

    const [search, setSearch] = useState(filters.search || '');
    const [isSearchFocused, setIsSearchFocused] = useState(false);
    const searchBoxRef = useRef(null);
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
    const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);

    const [isGalleryOpen, setIsGalleryOpen] = useState(false);
    const [galleryItem, setGalleryItem] = useState(null);

    const [isOpnameOpen, setIsOpnameOpen] = useState(false);
    const [opnameItem, setOpnameItem] = useState(null);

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
        const handleClickOutside = (e) => {
            if (searchBoxRef.current && !searchBoxRef.current.contains(e.target)) {
                setIsSearchFocused(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
        };
    }, []);

    const computedSuggestions = useMemo(() => {
        const rawQuery = search.trim().toLowerCase();
        if (rawQuery.length < 2 || !searchSuggestions?.length) return [];

        const compactQuery = rawQuery.replace(/[\s\-_]+/g, '');
        const queryTokens = rawQuery.split(/\s+/).filter(Boolean);

        const scored = [];
        for (const item of searchSuggestions) {
            const name = (item.item_name || '').trim();
            const sap = (item.sap_description || '').trim();
            const mn = (item.mn_code || '').trim();
            const haystack = `${name} ${sap} ${mn}`.toLowerCase();
            const compactName = name.toLowerCase().replace(/[\s\-_]+/g, '');

            let score = Infinity;
            let isFuzzy = false;

            if (name.toLowerCase().includes(rawQuery) || mn.toLowerCase().includes(rawQuery)) {
                score = name.toLowerCase().startsWith(rawQuery) ? 0 : 1;
            } else if (sap.toLowerCase().includes(rawQuery)) {
                score = 2;
            } else if (compactName.includes(compactQuery)) {
                score = 3;
                isFuzzy = true;
            } else {
                // Sliding window / token fuzzy match (e.g. "lodcel" -> "load cell")
                isFuzzy = true;
                const words = haystack.split(/[\s\-_/]+/).filter((w) => w.length >= 2);

                // Check joined 2-word pairs too (so "lodcel" matches "load" + "cell" = "loadcell")
                const candidates = [...words];
                for (let i = 0; i < words.length - 1; i++) {
                    candidates.push(words[i] + words[i + 1]);
                }

                let bestDist = Infinity;
                for (const cand of candidates) {
                    const dist = levenshteinDistance(compactQuery, cand);
                    const maxAllowed = Math.max(1, Math.floor(Math.max(compactQuery.length, cand.length) * 0.45));
                    if (dist <= maxAllowed && dist < bestDist) {
                        bestDist = dist;
                    }
                }

                // Also check multi-word query tokens individually
                if (bestDist === Infinity && queryTokens.length > 1) {
                    const allMatch = queryTokens.every((qt) =>
                        candidates.some((c) => c.includes(qt) || levenshteinDistance(qt, c) <= 2)
                    );
                    if (allMatch) bestDist = 3;
                }

                if (bestDist !== Infinity) {
                    score = 10 + bestDist;
                } else if (compactQuery.length >= 4 && isSubsequence(compactQuery, compactName)) {
                    score = 20;
                }
            }

            if (score < Infinity) {
                scored.push({ ...item, score, isFuzzy });
            }
        }

        scored.sort((a, b) => a.score - b.score || a.item_name.localeCompare(b.item_name));

        const seen = new Set();
        const unique = [];
        for (const s of scored) {
            const key = s.item_name.toLowerCase();
            if (!seen.has(key)) {
                seen.add(key);
                unique.push(s);
                if (unique.length >= 8) break;
            }
        }
        return unique;
    }, [search, searchSuggestions]);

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
    const goToCheckout = () => router.visit(route('checkout.index'));

    return (
        <AuthenticatedLayout cartCount={totalCartCount} onOpenCart={goToCheckout}>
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
                            onClick={goToCheckout}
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
                                <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                                </svg>
                                <span>Kelola Lokasi Rak</span>
                            </button>
                        )}

                        {/* SAP Export Button */}
                        {/* <a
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
                        </a> */}

                        {/* Add Item Button for TKO and Admin */}
                        {(user?.role === 'tkno_admin' || user?.role === 'tko') && (
                            <Link
                                href={route('items.create')}
                                className="btn btn-primary btn-sm text-white font-semibold gap-1.5 shadow-sm"
                            >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
                                </svg>
                                <span>Tambah Barang Baru</span>
                            </Link>
                        )}

                        {/* Cart Page Button */}
                        {/* <button
                            onClick={goToCheckout}
                            className="btn btn-neutral btn-sm font-semibold gap-2 shadow-sm relative"
                        >
                            <span>🛒 Keranjang</span>
                            {totalCartCount > 0 && (
                                <span className="badge badge-primary badge-sm font-mono font-bold text-white">
                                    {totalCartCount}
                                </span>
                            )}
                        </button> */}
                    </div>
                </div>

                {/* Sticky Filters (Desktop), Search & Admin Multi-select Wrapper */}
                <div className="md:sticky md:top-16 z-20 space-y-3 bg-slate-50/95 backdrop-blur-sm py-2">
                    {/* Filters & Instant Search Bar */}
                    <div className="bg-base-100 p-4 rounded-2xl border border-base-300 shadow-sm space-y-3">
                        <form onSubmit={handleSearchSubmit}>
                            {/* Search Input */}
                            <div className='flex flex-col gap-3'>

                                <div ref={searchBoxRef} className="relative flex-1">
                                    <input
                                        type="text"
                                        value={search}
                                        onFocus={() => setIsSearchFocused(true)}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Escape') setIsSearchFocused(false);
                                        }}
                                        onChange={(e) => {
                                            setIsSearchFocused(true);
                                            handleSearchChange(e.target.value);
                                        }}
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

                                    {isSearchFocused && search.trim().length >= 2 && computedSuggestions.length > 0 && (
                                        <div className="absolute left-0 right-0 mt-1 bg-base-100 border border-base-300 rounded-xl shadow-xl z-40 max-h-64 overflow-y-auto divide-y divide-base-200">
                                            <div className="px-3 py-1.5 bg-base-200/50 text-[10px] font-semibold text-base-content/60 flex items-center justify-between">
                                                <span className="inline-flex items-center gap-1">
                                                    {computedSuggestions.some((s) => s.isFuzzy) ? (
                                                        <>
                                                            <svg className="w-3.5 h-3.5 text-amber-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                                                            </svg>
                                                            <span>Mungkin maksud Anda:</span>
                                                        </>
                                                    ) : (
                                                        <>
                                                            <svg className="w-3.5 h-3.5 text-primary shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                                                            </svg>
                                                            <span>Saran Pencarian</span>
                                                        </>
                                                    )}
                                                </span>
                                                <span>{computedSuggestions.length} hasil</span>
                                            </div>
                                            {computedSuggestions.map((s) => (
                                                <button
                                                    key={s.id}
                                                    type="button"
                                                    onClick={() => {
                                                        if (searchTimeoutRef.current) {
                                                            clearTimeout(searchTimeoutRef.current);
                                                        }
                                                        setSearch(s.item_name);
                                                        setIsSearchFocused(false);
                                                        applyFilters({ search: s.item_name });
                                                    }}
                                                    className="w-full text-left px-3 py-2 hover:bg-primary/10 transition flex items-center justify-between gap-2 text-xs"
                                                >
                                                    <div className="min-w-0 flex-1">
                                                        <div className="font-medium text-base-content truncate">
                                                            {renderHighlightedText(s.item_name, search)}
                                                        </div>
                                                        {s.sap_description && (
                                                            <div className="text-[10px] text-base-content/50 truncate">
                                                                SAP: {renderHighlightedText(s.sap_description, search)}
                                                            </div>
                                                        )}
                                                    </div>
                                                    {s.mn_code && (
                                                        <span className="badge badge-ghost badge-xs font-mono shrink-0">
                                                            {renderHighlightedText(s.mn_code, search)}
                                                        </span>
                                                    )}
                                                </button>
                                            ))}
                                        </div>
                                    )}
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
                                        <option value="consumable_part">Sparepart (Consumable)</option>
                                        <option value="tool">Tools (Returnable)</option>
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
                                onEdit={(item) => router.visit(`${route('items.edit', item.id)}${window.location.search || ''}`)}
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
                        <svg className="w-12 h-12 mx-auto mb-3 text-base-content/30" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                        </svg>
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
        </AuthenticatedLayout>
    );
}

