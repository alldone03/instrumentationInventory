import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { useState } from 'react';

export default function Index({ calibrations, filters = {} }) {
    const { auth } = usePage().props;
    const user = auth.user;
    const canManage = user?.role === 'tkno_admin' || user?.role === 'tko';

    const [search, setSearch] = useState(filters.search || '');
    const [approvalStatus, setApprovalStatus] = useState(filters.approval_status || '');

    const applyFilter = (next = {}) => {
        router.get(
            route('calibrations.index'),
            { search, approval_status: approvalStatus, ...next },
            { preserveState: true, preserveScroll: true, replace: true }
        );
    };

    const handleDelete = (item) => {
        if (confirm(`Hapus lembar kalibrasi "${item.tag_number} - ${item.instrument_name}"?`)) {
            router.delete(route('calibrations.destroy', item.id), { preserveScroll: true });
        }
    };

    const getApprovalBadge = (status) => {
        if (status === 'approved') {
            return <span className="badge badge-success badge-sm text-white font-semibold">Disetujui</span>;
        }
        if (status === 'rejected') {
            return <span className="badge badge-error badge-sm text-white font-semibold">Ditolak</span>;
        }
        return <span className="badge badge-warning badge-sm font-semibold">Menunggu Approval</span>;
    };

    const rows = calibrations?.data || [];

    return (
        <AuthenticatedLayout>
            <Head title="Kalibrasi Sensor" />

            <div className="max-w-7xl mx-auto space-y-6">
                {/* Header */}
                <div className="bg-base-100 p-5 rounded-2xl border border-base-300 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <div className="flex items-center gap-2 mb-1">
                            <span className="badge badge-primary font-mono text-xs">
                                Calibration Sheet
                            </span>
                            <span className="badge badge-outline text-xs">
                                PT. Petrokimia Gresik
                            </span>
                        </div>
                        <h1 className="text-2xl font-black text-base-content tracking-tight">
                            Kalibrasi Sensor &amp; Instrumen
                        </h1>
                        <p className="text-xs text-base-content/60 mt-1">
                            Pencatatan lembar data kalibrasi (As Found / As Left), grafik hasil kalibrasi, dan otorisasi supervisor.
                        </p>
                    </div>

                    <Link
                        href={route('calibrations.create')}
                        className="btn btn-primary btn-sm text-white font-semibold gap-1.5 shadow-sm shrink-0"
                    >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
                        </svg>
                        <span>Tambah Kalibrasi</span>
                    </Link>
                </div>

                {/* Filter Bar */}
                <div className="bg-base-100 p-4 rounded-2xl border border-base-300 shadow-sm">
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            applyFilter();
                        }}
                        className="flex flex-col sm:flex-row gap-2.5"
                    >
                        <input
                            type="text"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Cari Tag Number, Nama Instrumen, No. Dokumen, Lokasi, atau Kalibrator..."
                            className="input input-bordered input-sm flex-1 text-xs"
                        />
                        <select
                            value={approvalStatus}
                            onChange={(e) => {
                                setApprovalStatus(e.target.value);
                                applyFilter({ approval_status: e.target.value });
                            }}
                            className="select select-bordered select-sm text-xs"
                        >
                            <option value="">Semua Status</option>
                            <option value="pending">Menunggu Approval</option>
                            <option value="approved">Disetujui</option>
                            <option value="rejected">Ditolak</option>
                        </select>
                        <button type="submit" className="btn btn-sm btn-primary text-white text-xs px-4">
                            Cari
                        </button>
                    </form>
                </div>

                {/* Table */}
                <div className="bg-base-100 rounded-2xl border border-base-300 shadow-sm overflow-hidden">
                    {rows.length > 0 ? (
                        <div className="overflow-x-auto">
                            <table className="table table-sm text-xs">
                                <thead>
                                    <tr className="bg-base-200/50 text-base-content/70">
                                        <th>Tag Number &amp; Instrumen</th>
                                        <th>Lokasi</th>
                                        <th>Tgl. Kalibrasi</th>
                                        <th>As Found</th>
                                        <th>As Left</th>
                                        <th>Kalibrator</th>
                                        <th>Status Approval</th>
                                        <th className="text-center">Aksi</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-base-200">
                                    {rows.map((row) => (
                                        <tr key={row.id} className="hover:bg-base-200/30">
                                            <td>
                                                <div className="font-mono font-bold text-primary">
                                                    {row.tag_number}
                                                </div>
                                                <div className="font-semibold text-base-content">
                                                    {row.instrument_name}
                                                </div>
                                                {row.document_number && (
                                                    <div className="text-[10px] font-mono text-base-content/50">
                                                        Doc: {row.document_number}
                                                    </div>
                                                )}
                                            </td>
                                            <td className="text-base-content/70">
                                                {row.location || '-'}
                                            </td>
                                            <td className="font-mono text-[11px] whitespace-nowrap">
                                                <div>{row.calibration_date || '-'}</div>
                                                {row.due_date && (
                                                    <div className="text-[10px] text-base-content/50">
                                                        Due: {row.due_date}
                                                    </div>
                                                )}
                                            </td>
                                            <td className="font-mono">
                                                {row.status_as_found ? (
                                                    <span
                                                        className={`badge badge-xs font-bold ${
                                                            row.status_as_found === 'PASS'
                                                                ? 'badge-success text-white'
                                                                : 'badge-error text-white'
                                                        }`}
                                                    >
                                                        {row.status_as_found} ({row.max_error_as_found ?? 0}%)
                                                    </span>
                                                ) : (
                                                    '-'
                                                )}
                                            </td>
                                            <td className="font-mono">
                                                {row.status_as_left ? (
                                                    <span
                                                        className={`badge badge-xs font-bold ${
                                                            row.status_as_left === 'PASS'
                                                                ? 'badge-success text-white'
                                                                : 'badge-error text-white'
                                                        }`}
                                                    >
                                                        {row.status_as_left} ({row.max_error_as_left ?? 0}%)
                                                    </span>
                                                ) : (
                                                    '-'
                                                )}
                                            </td>
                                            <td>{row.calibrator_name || row.user?.name || '-'}</td>
                                            <td>{getApprovalBadge(row.approval_status)}</td>
                                            <td className="text-center whitespace-nowrap">
                                                <div className="flex items-center justify-center gap-1.5">
                                                    <Link
                                                        href={route('calibrations.show', row.id)}
                                                        className="btn btn-xs btn-primary text-white"
                                                    >
                                                        Detail &amp; Grafik
                                                    </Link>
                                                    {canManage && (
                                                        <Link
                                                            href={route('calibrations.edit', row.id)}
                                                            className="btn btn-xs btn-outline"
                                                        >
                                                            Edit
                                                        </Link>
                                                    )}
                                                    {user?.role === 'tkno_admin' && (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleDelete(row)}
                                                            className="btn btn-xs btn-error text-white"
                                                        >
                                                            Hapus
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <div className="p-12 text-center text-base-content/50">
                            <p className="font-bold text-sm text-base-content">
                                Belum ada data kalibrasi sensor
                            </p>
                            <p className="text-xs mt-1">
                                Klik tombol &quot;Tambah Kalibrasi&quot; untuk mengisi lembar data kalibrasi baru.
                            </p>
                        </div>
                    )}
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
