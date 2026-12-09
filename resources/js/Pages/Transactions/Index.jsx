import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import RejectModal from '@/Components/Transactions/RejectModal';
import { Head, router, usePage } from '@inertiajs/react';
import axios from 'axios';
import { useEffect, useRef, useState } from 'react';

export default function Index({
    pendingTransactions = [],
    historyTransactions = { data: [] },
    borrowedCount = 0,
    availableItems = [],
    requesterNames = [],
    stockLogs = [],
    filters = {},
}) {
    const { auth } = usePage().props;
    const user = auth.user;

    const [activeTab, setActiveTab] = useState('history'); // 'pending', 'history'

    const [search, setSearch] = useState(filters.search || '');
    const [sortBy, setSortBy] = useState(filters.sort_by || 'created_at');
    const [sortDir, setSortDir] = useState(filters.sort_dir || 'desc');
    const [statusFilter, setStatusFilter] = useState(filters.status || '');
    const searchTimeoutRef = useRef(null);

    const [selectedRejectTrx, setSelectedRejectTrx] = useState(null);
    const [isRejectModalOpen, setIsRejectModalOpen] = useState(false);

    const [previewPhoto, setPreviewPhoto] = useState(null);

    // Infinite scroll state for unified transaction log
    const [allHistory, setAllHistory] = useState(historyTransactions.data || []);
    const [nextHistoryUrl, setNextHistoryUrl] = useState(historyTransactions.next_page_url);
    const [isLoadingMoreHistory, setIsLoadingMoreHistory] = useState(false);
    const isLoadingMoreHistoryRef = useRef(false);
    const loadMoreHistoryRef = useRef(null);

    useEffect(() => {
        setAllHistory(historyTransactions.data || []);
        setNextHistoryUrl(historyTransactions.next_page_url);
    }, [historyTransactions]);

    useEffect(() => {
        if (activeTab !== 'history' || !nextHistoryUrl) return;
        const observer = new IntersectionObserver(
            (entries) => {
                if (entries[0].isIntersecting && nextHistoryUrl && !isLoadingMoreHistoryRef.current) {
                    isLoadingMoreHistoryRef.current = true;
                    setIsLoadingMoreHistory(true);
                    axios
                        .get(nextHistoryUrl, { headers: { Accept: 'application/json' } })
                        .then((res) => {
                            const incoming = res.data?.data || [];
                            setAllHistory((prev) => {
                                const existingIds = new Set(prev.map((item) => item.id));
                                return [...prev, ...incoming.filter((item) => !existingIds.has(item.id))];
                            });
                            setNextHistoryUrl(res.data?.next_page_url || null);
                        })
                        .catch((err) => console.error('Failed to load more transactions', err))
                        .finally(() => {
                            isLoadingMoreHistoryRef.current = false;
                            setIsLoadingMoreHistory(false);
                        });
                }
            },
            { rootMargin: '0px', threshold: 0.1 }
        );

        const el = loadMoreHistoryRef.current;
        if (el) observer.observe(el);
        return () => observer.disconnect();
    }, [activeTab, nextHistoryUrl]);

    const handleDeleteTransaction = (trx) => {
        if (confirm(`Apakah Anda yakin ingin menghapus transaksi ${trx.transaction_code}? Stok barang akan disesuaikan kembali.`)) {
            router.delete(route('transactions.destroy', trx.id), {
                preserveScroll: true,
            });
        }
    };

    useEffect(() => {
        return () => {
            if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
        };
    }, []);

    const applyFilters = (next = {}) => {
        router.get(
            route('transactions.index'),
            {
                search,
                sort_by: sortBy,
                sort_dir: sortDir,
                status: statusFilter,
                ...next,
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
        if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
        searchTimeoutRef.current = setTimeout(() => {
            applyFilters({ search: value });
        }, 400);
    };

    const handleSearchSubmit = (e) => {
        e.preventDefault();
        if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
        applyFilters({ search });
    };

    const handleSortColumn = (column) => {
        const nextDir = sortBy === column && sortDir === 'asc' ? 'desc' : 'asc';
        setSortBy(column);
        setSortDir(nextDir);
        applyFilters({ sort_by: column, sort_dir: nextDir });
    };

    const handleResetFilters = () => {
        if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
        setSearch('');
        setSortBy('created_at');
        setSortDir('desc');
        setStatusFilter('');
        router.get(route('transactions.index'), {}, { preserveState: true, preserveScroll: true });
    };

    const renderSortIndicator = (column) => {
        if (sortBy !== column) return <span className="opacity-30 ml-1">⇅</span>;
        return <span className="text-primary ml-1">{sortDir === 'asc' ? '▲' : '▼'}</span>;
    };

    const handleApprove = (trx) => {
        if (confirm(`Setujui transaksi ${trx.transaction_code}? Stok sistem akan langsung dipotong.`)) {
            router.post(route('transactions.approve', trx.id));
        }
    };

    const handleOpenReject = (trx) => {
        setSelectedRejectTrx(trx);
        setIsRejectModalOpen(true);
    };

    const handleOpenReturn = (trx) => {
        router.visit(route('transactions.return.edit', trx.id));
    };

    const getStatusBadge = (status) => {
        switch (status) {
            case 'pending_approval':
                return <span className="badge badge-warning text-xs h-full text-center font-semibold">Menunggu Approval</span>;
            case 'borrowed':
                return <span className="badge badge-info text-white text-xs h-full text-center font-semibold">Sedang Dipinjam</span>;
            case 'partially_returned':
                return <span className="badge badge-warning text-xs h-full text-center font-semibold">Dikembalikan Sebagian</span>;
            case 'completed':
                return <span className="badge badge-success text-white h-full text-center text-xs font-semibold">Selesai</span>;
            case 'returned':
                return <span className="badge badge-primary text-white h-full text-center text-xs font-semibold">Dikembalikan</span>;
            case 'rejected':
                return <span className="badge badge-error text-white h-full text-center text-xs font-semibold">Ditolak</span>;
            default:
                return <span className="badge badge-ghost text-xs">{status}</span>;
        }
    };

    const isUnreturnedTool = (trx) =>
        trx.status === 'borrowed' || trx.status === 'partially_returned';

    const canSelfReturnSharedTool = (trx) => {
        if (!isUnreturnedTool(trx) || trx.transaction_type !== 'tool_borrow' || !trx.items || trx.items.length === 0) {
            return false;
        }
        return trx.items.every((tItem) => {
            const areaName = (tItem.item?.owner_work_area?.name || '').toLowerCase();
            return areaName.includes('umum') || areaName.includes('shared');
        });
    };

    const showHistoryActionColumn = user?.role !== 'tkno' || allHistory.some(canSelfReturnSharedTool);

    return (
        <AuthenticatedLayout>
            <Head title="Approval Center & Log Transaksi" />

            <div className="max-w-7xl mx-auto space-y-6">
                {/* Header */}
                <div className="bg-base-100 p-5 rounded-2xl border border-base-300 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <div className="flex items-center gap-2 mb-1">
                            <span className="badge badge-neutral font-mono text-xs">Approval & Audit Trail</span>
                        </div>
                        <h1 className="text-2xl font-black text-base-content tracking-tight">
                            Pusat Persetujuan & Log Transaksi
                        </h1>
                        <p className="text-xs text-base-content/60 mt-1">
                            Verifikasi otorisasi pengambilan material lintas-area, pemantauan pengembalian alat kerja di lapangan, dan riwayat audit.
                        </p>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                        {borrowedCount > 0 && (
                            <span className="badge badge-info text-white text-xs py-3 px-3 font-semibold gap-1.5">
                                <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                </svg>
                                <span>{borrowedCount} Alat Sedang Dipinjam</span>
                            </span>
                        )}
                        {user?.work_area && (
                            <span className="badge badge-outline text-xs py-3 px-3 gap-1">
                                <svg className="w-3.5 h-3.5 text-primary shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                                </svg>
                                <span>Area Kerja Anda:</span>
                                <b className="text-primary">{user.work_area.name}</b>
                            </span>
                        )}
                    </div>
                </div>

                {/* Search & Sorting Toolbar */}
                <div className="bg-base-100 p-4 rounded-2xl border border-base-300 shadow-sm">
                    <form onSubmit={handleSearchSubmit} className="flex flex-col lg:flex-row gap-2.5">
                        <div className="relative flex-1">
                            <input
                                type="text"
                                value={search}
                                onChange={(e) => handleSearchChange(e.target.value)}
                                placeholder="Cari No. Transaksi, pemohon, nama barang, atau catatan..."
                                className="input input-bordered input-sm w-full pl-9 text-xs"
                            />
                            <svg
                                className="w-4 h-4 absolute left-3 top-2 text-base-content/40"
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

                        {activeTab === 'history' && (
                            <select
                                value={statusFilter}
                                onChange={(e) => {
                                    setStatusFilter(e.target.value);
                                    applyFilters({ status: e.target.value });
                                }}
                                className="select select-bordered select-sm text-xs"
                            >
                                <option value="">Semua Status</option>
                                <option value="borrowed">Sedang Dipinjam</option>
                                <option value="partially_returned">Dikembalikan Sebagian</option>
                                <option value="returned">Dikembalikan</option>
                                <option value="completed">Selesai (Material)</option>
                                <option value="rejected">Ditolak</option>
                            </select>
                        )}

                        <select
                            value={`${sortBy}:${sortDir}`}
                            onChange={(e) => {
                                const [col, dir] = e.target.value.split(':');
                                setSortBy(col);
                                setSortDir(dir);
                                applyFilters({ sort_by: col, sort_dir: dir });
                            }}
                            className="select select-bordered select-sm text-xs"
                        >
                            <option value="created_at:desc">Urutkan: Terbaru</option>
                            <option value="created_at:asc">Urutkan: Terlama</option>
                            <option value="transaction_code:asc">No. Transaksi (A-Z)</option>
                            <option value="transaction_code:desc">No. Transaksi (Z-A)</option>
                            <option value="requester_name:asc">Pemohon (A-Z)</option>
                            <option value="requester_name:desc">Pemohon (Z-A)</option>
                            <option value="status:asc">Status (A-Z)</option>
                        </select>

                        <div className="flex gap-1.5">
                            <button type="submit" className="btn btn-sm btn-primary text-white text-xs px-4">
                                Cari
                            </button>
                            {(search || statusFilter || sortBy !== 'created_at' || sortDir !== 'desc') && (
                                <button
                                    type="button"
                                    onClick={handleResetFilters}
                                    className="btn btn-sm btn-ghost text-xs"
                                >
                                    Reset
                                </button>
                            )}
                        </div>
                    </form>
                </div>

                {/* Tabs (Pending Approvals, Unified Log Transaksi & Log Keluar Masuk) */}
                <div className="tabs tabs-boxed bg-base-100 p-1.5 rounded-xl border border-base-300 shadow-sm flex flex-wrap gap-1">
                    <button
                        onClick={() => setActiveTab('pending')}
                        className={`tab flex-1 font-bold text-xs py-3 transition gap-1.5 ${activeTab === 'pending' ? 'tab-active !bg-warning !text-neutral-900 shadow-sm' : ''
                            }`}
                    >
                        <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        <span>Menunggu Persetujuan</span>
                        {pendingTransactions.length > 0 && (
                            <span className="badge badge-error text-white badge-xs ml-1 font-mono">
                                {pendingTransactions.length}
                            </span>
                        )}
                    </button>
                    <button
                        onClick={() => setActiveTab('history')}
                        className={`tab flex-1 font-bold text-xs py-3 transition gap-1.5 ${activeTab === 'history' ? 'tab-active !bg-primary !text-white shadow-sm' : ''
                            }`}
                    >
                        <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                        </svg>
                        <span>Log Transaksi &amp; Alat Lapangan ({historyTransactions.total || historyTransactions.data.length})</span>
                        {borrowedCount > 0 && (
                            <span className="badge badge-info text-white badge-xs ml-1 font-mono">
                                {borrowedCount} Dipinjam
                            </span>
                        )}
                    </button>

                    <button
                        onClick={() => setActiveTab('stock_logs')}
                        className={`tab flex-1 font-bold text-xs py-3 transition gap-1.5 ${activeTab === 'stock_logs' ? 'tab-active !bg-emerald-600 !text-white shadow-sm' : ''
                            }`}
                    >
                        <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                        </svg>
                        <span>Log Keluar Masuk Barang ({stockLogs.length})</span>
                    </button>
                </div>

                {/* TAB 1: PENDING APPROVALS */}
                {activeTab === 'pending' && (
                    <div className="bg-base-100 rounded-2xl border border-base-300 shadow-sm overflow-hidden">
                        <div className="p-4 border-b border-base-200 bg-base-200/40 flex items-center justify-between">
                            <span className="text-xs font-bold text-base-content">
                                Permintaan Checkout Lintas-Area Yang Membutuhkan Otorisasi
                            </span>
                            <span className="text-xs text-base-content/60">
                                {pendingTransactions.length} Pengajuan
                            </span>
                        </div>

                        {pendingTransactions.length > 0 ? (
                            <div className="overflow-x-auto">
                                <table className="table table-sm text-xs">
                                    <thead>
                                        <tr className="bg-base-200/50 text-base-content/70">
                                            <th
                                                onClick={() => handleSortColumn('transaction_code')}
                                                className="cursor-pointer select-none hover:text-base-content"
                                            >
                                                No. Transaksi {renderSortIndicator('transaction_code')}
                                            </th>
                                            <th
                                                onClick={() => handleSortColumn('created_at')}
                                                className="cursor-pointer select-none hover:text-base-content"
                                            >
                                                Tanggal {renderSortIndicator('created_at')}
                                            </th>
                                            <th
                                                onClick={() => handleSortColumn('requester_name')}
                                                className="cursor-pointer select-none hover:text-base-content"
                                            >
                                                Pemohon & Area {renderSortIndicator('requester_name')}
                                            </th>
                                            <th>Daftar Barang & Qty</th>
                                            <th>Keperluan / WO</th>
                                            <th>Bukti Foto</th>
                                            <th className="text-center">Aksi</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {pendingTransactions.map((trx) => (
                                            <tr key={trx.id} className="hover:bg-base-200/30">
                                                <td className="font-mono font-bold text-primary">
                                                    {trx.transaction_code}
                                                    <div className="mt-0.5">
                                                        {trx.transaction_type === 'tool_borrow' ? (
                                                            <span className="badge badge-secondary badge-xs">Peminjaman Tool</span>
                                                        ) : (
                                                            <span className="badge badge-ghost badge-xs">Material Habis Pakai</span>
                                                        )}
                                                    </div>
                                                </td>
                                                <td className="text-base-content/70 whitespace-nowrap">
                                                    {new Date(trx.created_at).toLocaleString('id-ID', {
                                                        dateStyle: 'medium',
                                                        timeStyle: 'short',
                                                    })}
                                                </td>
                                                <td>
                                                    <div className="font-bold text-base-content">
                                                        {trx.requester_name || trx.user?.name}
                                                    </div>
                                                    {/* <div className="text-[11px] text-base-content/60">
                                                        {trx.requester_work_area?.name || 'Area Umum'}
                                                    </div> */}
                                                    {trx.user?.badge_number && (
                                                        <div className="text-[10px] font-mono text-base-content/40">
                                                            NIK: {trx.user.badge_number}
                                                        </div>
                                                    )}
                                                </td>
                                                <td>
                                                    <div className="space-y-1">
                                                        {trx.items?.map((tItem) => (
                                                            <div key={tItem.id} className="flex items-center gap-1.5">
                                                                <span className="font-mono font-bold text-primary">
                                                                    {tItem.quantity} {tItem.item?.unit || 'unit'}
                                                                </span>
                                                                <span className="font-medium text-base-content">
                                                                    {tItem.item?.item_name}
                                                                </span>
                                                                <span className="badge badge-xs badge-outline">
                                                                    {tItem.item?.owner_work_area?.name}
                                                                </span>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </td>
                                                <td className="max-w-xs">
                                                    <p className="line-clamp-2 text-base-content/80">
                                                        {trx.purpose_notes}
                                                    </p>
                                                </td>
                                                <td>
                                                    {trx.checkout_photo_url && (
                                                        <button
                                                            onClick={() => setPreviewPhoto({
                                                                title: `Bukti Pengambilan: ${trx.transaction_code}`,
                                                                url: trx.checkout_photo_url,
                                                            })}
                                                            className="w-12 h-12 rounded-lg overflow-hidden border border-base-300 relative group"
                                                        >
                                                            <img
                                                                src={trx.checkout_photo_url}
                                                                alt="Bukti"
                                                                className="w-full h-full object-cover group-hover:scale-110 transition"
                                                            />
                                                        </button>
                                                    )}
                                                </td>
                                                <td className="text-center">
                                                    {(user?.role === 'tkno_admin' || user?.role === 'tko') ? (
                                                        <div className="flex items-center justify-center gap-1.5">
                                                            <button
                                                                onClick={() => handleApprove(trx)}
                                                                className="btn btn-success btn-xs text-white font-semibold shadow-sm"
                                                            >
                                                                ✓ Setujui
                                                            </button>
                                                            <button
                                                                onClick={() => handleOpenReject(trx)}
                                                                className="btn btn-error btn-xs text-white font-semibold shadow-sm"
                                                            >
                                                                ✕ Tolak
                                                            </button>
                                                        </div>
                                                    ) : (
                                                        <span className="text-base-content/50 italic text-[11px]">
                                                            Menunggu Otorisasi Supervisor
                                                        </span>
                                                    )}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        ) : (
                            <div className="p-12 text-center text-base-content/50">
                                <span className="text-4xl block mb-2">🎉</span>
                                <h4 className="font-bold text-sm">Tidak ada permintaan yang menunggu persetujuan</h4>
                                <p className="text-xs text-base-content/60 mt-1">
                                    Semua transaksi telah disetujui atau diproses secara otomatis.
                                </p>
                            </div>
                        )}
                    </div>
                )}

                {/* TAB 2: UNIFIED TRANSACTION & BORROWED TOOLS LOG */}
                {activeTab === 'history' && (
                    <div className="bg-base-100 rounded-2xl border border-base-300 shadow-sm overflow-hidden">
                        <div className="p-4 border-b border-base-200 bg-base-200/40 flex items-center justify-between flex-wrap gap-2">
                            <span className="text-xs font-bold text-base-content">
                                Log Audit Transaksi Pengambilan, Peminjaman Lapangan & Pengembalian
                            </span>
                            <span className="text-xs text-base-content/60">
                                Menampilkan {historyTransactions.data?.length || 0} dari {historyTransactions.total || 0} transaksi
                            </span>
                        </div>

                        {allHistory.length > 0 ? (
                            <>
                                <div className="overflow-x-auto">
                                    <table className="table table-sm text-xs">
                                        <thead>
                                            <tr className="bg-base-200/50 text-base-content/70">
                                                <th
                                                    onClick={() => handleSortColumn('transaction_code')}
                                                    className="cursor-pointer select-none hover:text-base-content"
                                                >
                                                    No. Transaksi {renderSortIndicator('transaction_code')}
                                                </th>
                                                <th
                                                    onClick={() => handleSortColumn('created_at')}
                                                    className="cursor-pointer select-none hover:text-base-content"
                                                >
                                                    Waktu {renderSortIndicator('created_at')}
                                                </th>
                                                <th
                                                    onClick={() => handleSortColumn('requester_name')}
                                                    className="cursor-pointer select-none hover:text-base-content"
                                                >
                                                    Pemohon {renderSortIndicator('requester_name')}
                                                </th>
                                                <th>Barang</th>
                                                <th
                                                    onClick={() => handleSortColumn('status')}
                                                    className="cursor-pointer select-none hover:text-base-content"
                                                >
                                                    Status {renderSortIndicator('status')}
                                                </th>
                                                <th>Bukti Foto</th>
                                                <th>Catatan</th>
                                                {showHistoryActionColumn && (
                                                    <th className="text-center">Action</th>
                                                )}
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {allHistory.map((trx) => (
                                                <tr key={trx.id} className="hover:bg-base-200/30">
                                                    <td className="font-mono font-bold text-base-content whitespace-nowrap">
                                                        {trx.transaction_code}
                                                        <div className="mt-0.5">
                                                            {trx.transaction_type === 'tool_borrow' ? (
                                                                <span className="badge badge-secondary badge-xs">Tool</span>
                                                            ) : (
                                                                <span className="badge badge-ghost badge-xs">Material</span>
                                                            )}
                                                        </div>
                                                    </td>
                                                    <td className="text-base-content/70 whitespace-nowrap">
                                                        {new Date(trx.created_at).toLocaleString('id-ID', {
                                                            dateStyle: 'medium',
                                                            timeStyle: 'short',
                                                        })}
                                                    </td>
                                                    <td>
                                                        <div className="font-bold text-base-content">
                                                            {trx.requester_name || trx.user?.name}
                                                        </div>
                                                        {/* <div className="text-[11px] text-base-content/60">
                                                            {trx.requester_work_area?.name || 'Area Umum'}
                                                        </div> */}
                                                    </td>
                                                    <td>
                                                        <div className="space-y-0.5">
                                                            {trx.items?.map((tItem) => (
                                                                <div key={tItem.id} className="text-xs">
                                                                    <span className="font-mono font-bold text-primary mr-1">
                                                                        {tItem.quantity}x
                                                                    </span>
                                                                    <span className="text-base-content font-medium">
                                                                        {tItem.item?.item_name}
                                                                    </span>
                                                                    {tItem.item?.location?.name && (
                                                                        <span className="text-[10px] text-base-content/50 ml-1">
                                                                            ({tItem.item.location.name})
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </td>
                                                    <td className="align-middle text-center">
                                                        {getStatusBadge(trx.status)}
                                                    </td>
                                                    <td>
                                                        <div className="flex items-center gap-1.5">
                                                            {trx.checkout_photo_url && (
                                                                <button
                                                                    onClick={() => setPreviewPhoto({
                                                                        title: `Foto Checkout: ${trx.transaction_code}`,
                                                                        url: trx.checkout_photo_url,
                                                                    })}
                                                                    className="w-9 h-9 rounded-md overflow-hidden border border-base-300 relative group"
                                                                    title="Foto Pengambilan"
                                                                >
                                                                    <img
                                                                        src={trx.checkout_photo_url}
                                                                        alt="Checkout"
                                                                        className="w-full h-full object-cover group-hover:scale-110 transition"
                                                                    />
                                                                </button>
                                                            )}
                                                            {trx.return_photo_url && (
                                                                <button
                                                                    onClick={() => setPreviewPhoto({
                                                                        title: `Foto Pengembalian: ${trx.transaction_code}`,
                                                                        url: trx.return_photo_url,
                                                                    })}
                                                                    className="w-9 h-9 rounded-md overflow-hidden border border-primary relative group"
                                                                    title="Foto Pengembalian"
                                                                >
                                                                    <img
                                                                        src={trx.return_photo_url}
                                                                        alt="Return"
                                                                        className="w-full h-full object-cover group-hover:scale-110 transition"
                                                                    />
                                                                </button>
                                                            )}
                                                        </div>
                                                    </td>
                                                    <td className="max-w-xs">
                                                        <p className="line-clamp-2 text-base-content/70">
                                                            {trx.purpose_notes}
                                                        </p>
                                                        {trx.rejection_reason && (
                                                            <p className="text-error font-medium text-[11px] mt-0.5">
                                                                Alasan Tolak: {trx.rejection_reason}
                                                            </p>
                                                        )}
                                                    </td>
                                                    {showHistoryActionColumn && (
                                                        <td className="text-center whitespace-nowrap">
                                                            {user?.role !== 'tkno' ? (
                                                                <div className="flex items-center justify-center gap-1.5">
                                                                    {isUnreturnedTool(trx) && (
                                                                        <button
                                                                            onClick={() => handleOpenReturn(trx)}
                                                                            className="btn btn-secondary btn-xs text-white font-semibold shadow-sm gap-1"
                                                                        >
                                                                            <svg className="w-3 h-3 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                                                                            </svg>
                                                                            <span>Kembalikan</span>
                                                                        </button>
                                                                    )}
                                                                    <button
                                                                        onClick={() => handleOpenReturn(trx)}
                                                                        className="btn btn-outline btn-xs font-semibold"
                                                                    >
                                                                        Edit
                                                                    </button>
                                                                    {user?.role === 'tkno_admin' && (
                                                                        <button
                                                                            onClick={() => handleDeleteTransaction(trx)}
                                                                            className="btn btn-error btn-xs text-white font-semibold gap-1"
                                                                            title="Hapus Transaksi"
                                                                        >
                                                                            <svg className="w-3 h-3 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                                                            </svg>
                                                                            <span>Hapus</span>
                                                                        </button>
                                                                    )}
                                                                </div>
                                                            ) : canSelfReturnSharedTool(trx) ? (
                                                                <button
                                                                    onClick={() => handleOpenReturn(trx)}
                                                                    className="btn btn-secondary btn-xs text-white font-semibold shadow-sm gap-1"
                                                                >
                                                                    <svg className="w-3 h-3 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                                                                    </svg>
                                                                    <span>Kembalikan</span>
                                                                </button>
                                                            ) : (
                                                                <span className="text-[11px] text-base-content/40">-</span>
                                                            )}
                                                        </td>
                                                    )}
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>

                                {/* Auto Load on Scroll */}
                                <div ref={loadMoreHistoryRef} className="flex justify-center py-4 border-t border-base-200">
                                    {isLoadingMoreHistory ? (
                                        <span className="text-xs text-base-content/60 flex items-center gap-2">
                                            <span className="loading loading-spinner loading-xs"></span>
                                            Memuat transaksi lainnya...
                                        </span>
                                    ) : nextHistoryUrl ? (
                                        <span className="text-[11px] text-base-content/40">
                                            Scroll ke bawah untuk memuat lebih banyak
                                        </span>
                                    ) : (
                                        <span className="text-[11px] text-base-content/40">
                                            Semua transaksi telah ditampilkan ({allHistory.length})
                                        </span>
                                    )}
                                </div>
                            </>
                        ) : (
                            <div className="p-12 text-center text-base-content/50">
                                <svg className="w-10 h-10 mx-auto mb-2 text-base-content/30" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                                </svg>
                                <h4 className="font-bold text-sm">Belum ada riwayat transaksi</h4>
                            </div>
                        )}
                    </div>
                )}

                {/* TAB 3: LOG KELUAR MASUK BARANG */}
                {activeTab === 'stock_logs' && (
                    <div className="bg-base-100 rounded-2xl border border-base-300 shadow-sm overflow-hidden">
                        <div className="p-4 border-b border-base-200 bg-base-200/40 flex items-center justify-between">
                            <span className="text-xs font-bold text-base-content">
                                Log Keluar Masuk Barang (Terakhir)
                            </span>
                            <span className="text-xs text-base-content/60">
                                {stockLogs.length} Riwayat
                            </span>
                        </div>

                        {stockLogs.length > 0 ? (
                            <div className="overflow-x-auto">
                                <table className="table table-sm text-xs">
                                    <thead>
                                        <tr className="bg-base-200/50 text-base-content/70">
                                            <th>Tipe</th>
                                            <th>Waktu</th>
                                            <th>Nama Barang</th>
                                            <th>Qty</th>
                                            <th>Oleh / Pemohon</th>
                                            <th>Keterangan / PO</th>
                                            <th>Bukti Foto</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-base-200">
                                        {stockLogs.map((log) => (
                                            <tr key={log.id} className="hover:bg-base-200/30">
                                                <td>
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
                                                </td>
                                                <td className="font-mono text-[11px] text-base-content/70 whitespace-nowrap">
                                                    {log.sort_time
                                                        ? new Date(log.sort_time).toLocaleString('id-ID', {
                                                              dateStyle: 'medium',
                                                              timeStyle: 'short',
                                                          })
                                                        : '-'}
                                                </td>
                                                <td>
                                                    <div className="font-semibold text-base-content">
                                                        {log.item_name}
                                                    </div>
                                                    {log.mn_code && (
                                                        <div className="text-[10px] font-mono text-base-content/50">
                                                            MN: {log.mn_code}
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="font-mono font-bold whitespace-nowrap">
                                                    <span
                                                        className={
                                                            log.direction === 'masuk'
                                                                ? 'text-success'
                                                                : log.direction === 'keluar'
                                                                    ? 'text-warning'
                                                                    : 'text-primary'
                                                        }
                                                    >
                                                        {log.qty_text} {log.unit}
                                                    </span>
                                                </td>
                                                <td className="text-base-content/80">
                                                    {log.actor || '-'}
                                                </td>
                                                <td className="text-[11px] text-base-content/60 max-w-xs truncate">
                                                    {log.notes || '-'}
                                                </td>
                                                <td>
                                                    {log.photo_url ? (
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                setPreviewPhoto({
                                                                    url: log.photo_url,
                                                                    title: `${log.item_name} (${log.direction})`,
                                                                })
                                                            }
                                                            className="btn btn-xs btn-outline btn-primary gap-1"
                                                        >
                                                            <svg className="w-3 h-3 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                                                            </svg>
                                                            <span>Lihat Foto</span>
                                                        </button>
                                                    ) : (
                                                        <span className="text-[11px] text-base-content/40">-</span>
                                                    )}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        ) : (
                            <div className="p-12 text-center text-base-content/50">
                                <svg className="w-10 h-10 mx-auto mb-2 text-base-content/30" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                                </svg>
                                <h4 className="font-bold text-sm">Belum ada log keluar masuk barang</h4>
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* Modals */}
            <RejectModal
                isOpen={isRejectModalOpen}
                transaction={selectedRejectTrx}
                onClose={() => {
                    setIsRejectModalOpen(false);
                    setSelectedRejectTrx(null);
                }}
            />

            {/* Photo High-Res Modal */}
            {previewPhoto && (
                <div className="modal modal-open">
                    <div className="modal-box max-w-2xl bg-base-100 p-4 relative">
                        <button
                            onClick={() => setPreviewPhoto(null)}
                            className="btn btn-sm btn-circle btn-ghost absolute right-3 top-3 text-base-content/70"
                        >
                            ✕
                        </button>
                        <h4 className="font-bold text-sm text-base-content mb-3">{previewPhoto.title}</h4>
                        <div className="w-full h-96 rounded-xl overflow-hidden bg-black flex items-center justify-center">
                            <img src={previewPhoto.url} alt="Bukti" className="w-full h-full object-contain" />
                        </div>
                    </div>
                    <div className="modal-backdrop bg-black/60" onClick={() => setPreviewPhoto(null)}></div>
                </div>
            )}
        </AuthenticatedLayout>
    );
}
