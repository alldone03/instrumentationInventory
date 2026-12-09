import CalibrationChart from '@/Components/Calibrations/CalibrationChart';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { useState } from 'react';

export default function Show({ calibration }) {
    const { auth } = usePage().props;
    const user = auth.user;
    const canManage = user?.role === 'tkno_admin' || user?.role === 'tko';
    const [showRejectBox, setShowRejectBox] = useState(false);

    const { data, setData, post, processing, errors } = useForm({
        action: 'approve',
        approver_name: calibration.approver_name || user?.name || '',
        approver_position: calibration.approver_position || (user?.role === 'tkno_admin' ? 'Supervisor / Admin' : 'Supervisor'),
        approver_date: calibration.approver_date || new Date().toISOString().slice(0, 10),
        rejection_reason: '',
    });

    const handleApprove = (e) => {
        e.preventDefault();
        post(route('calibrations.approve', calibration.id), {
            data: { ...data, action: 'approve' },
        });
    };

    const handleReject = (e) => {
        e.preventDefault();
        post(route('calibrations.approve', calibration.id));
    };

    const refStandards = Array.isArray(calibration.reference_standards) ? calibration.reference_standards : [];
    const testPoints = Array.isArray(calibration.test_points) ? calibration.test_points : [];

    return (
        <AuthenticatedLayout>
            <Head title={`Kalibrasi: ${calibration.tag_number}`} />

            <div className="max-w-6xl mx-auto space-y-6">
                {/* Action Bar */}
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:hidden">
                    <div>
                        <div className="flex items-center gap-2 mb-1">
                            <span className="badge badge-primary font-mono text-xs">
                                {calibration.tag_number}
                            </span>
                            {calibration.approval_status === 'approved' ? (
                                <span className="badge badge-success text-white text-xs font-semibold">
                                    ✓ Disetujui
                                </span>
                            ) : calibration.approval_status === 'rejected' ? (
                                <span className="badge badge-error text-white text-xs font-semibold">
                                    ✕ Ditolak
                                </span>
                            ) : (
                                <span className="badge badge-warning text-xs font-semibold">
                                    ⏳ Menunggu Approval
                                </span>
                            )}
                        </div>
                        <h1 className="text-xl font-extrabold text-slate-900">
                            {calibration.instrument_name}
                        </h1>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <Link
                            href={route('calibrations.index')}
                            className="btn btn-sm btn-outline border-slate-300 text-slate-700 text-xs"
                        >
                            ← Kembali
                        </Link>
                        {canManage && (
                            <Link
                                href={route('calibrations.edit', calibration.id)}
                                className="btn btn-sm btn-warning text-xs font-semibold"
                            >
                                Edit Data
                            </Link>
                        )}
                        <button
                            type="button"
                            onClick={() => window.print()}
                            className="btn btn-sm btn-neutral text-xs"
                        >
                            Cetak / PDF
                        </button>
                    </div>
                </div>

                {/* Sheet Header & UUT */}
                <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-4">
                        <div className="flex items-center gap-3">
                            <img src="/images/logo.png" alt="Logo" className="w-12 h-12 object-contain" />
                            <div>
                                <div className="font-extrabold text-sm text-slate-900">
                                    CALIBRATION SHEET / LEMBAR DATA KALIBRASI
                                </div>
                                <div className="text-xs text-slate-500">
                                    INSTRUMENTASI &amp; KONTROL SISTEM INDUSTRI • PT. PETROKIMIA GRESIK
                                </div>
                            </div>
                        </div>
                        <div className="text-xs font-mono space-y-0.5 text-slate-600">
                            <div>No. Dokumen: <b>{calibration.document_number || '-'}</b></div>
                            <div>No. Revisi: <b>{calibration.revision_number || '-'}</b></div>
                            <div>Tgl. Terbit: <b>{calibration.issue_date || '-'}</b></div>
                        </div>
                    </div>

                    {/* 1. Identitas Peralatan */}
                    <div>
                        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                            1. Identitas Peralatan (Unit Under Test - UUT)
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                            <div><span className="text-slate-500">Tag Number:</span> <b className="font-mono">{calibration.tag_number}</b></div>
                            <div><span className="text-slate-500">Pabrikan / Merk:</span> <b>{calibration.manufacturer || '-'}</b></div>
                            <div><span className="text-slate-500">Tanggal Kalibrasi:</span> <b className="font-mono">{calibration.calibration_date || '-'}</b></div>
                            <div><span className="text-slate-500">Nama Instrumen:</span> <b>{calibration.instrument_name}</b></div>
                            <div><span className="text-slate-500">Model / Tipe:</span> <b>{calibration.model_type || '-'}</b></div>
                            <div><span className="text-slate-500">Tgl. Kalibrasi Ulang:</span> <b className="font-mono">{calibration.due_date || '-'}</b></div>
                            <div><span className="text-slate-500">Lokasi / Area:</span> <b>{calibration.location || '-'}</b></div>
                            <div><span className="text-slate-500">Nomor Seri (S/N):</span> <b className="font-mono">{calibration.serial_number || '-'}</b></div>
                            <div><span className="text-slate-500">Toleransi:</span> <b className="font-mono">± {calibration.tolerance_percent}%</b></div>
                            <div><span className="text-slate-500">Rentang Ukur:</span> <b className="font-mono">{calibration.lrv} - {calibration.urv} {calibration.range_unit}</b></div>
                            <div><span className="text-slate-500">Sinyal Output:</span> <b className="font-mono">{calibration.output_signal}</b></div>
                            <div><span className="text-slate-500">Kondisi Lingkungan:</span> <b>{calibration.ambient_condition || '-'}</b></div>
                        </div>
                    </div>

                    {/* 2. Peralatan Standar */}
                    <div>
                        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                            2. Peralatan Standar / Kalibrator Acuan
                        </h3>
                        <div className="overflow-x-auto">
                            <table className="table table-xs text-xs border border-slate-200">
                                <thead>
                                    <tr className="bg-slate-100 text-slate-700">
                                        <th>No.</th>
                                        <th>Nama Peralatan Standar</th>
                                        <th>Pabrikan &amp; Model</th>
                                        <th>Nomor Seri (S/N)</th>
                                        <th>No. Sertifikat</th>
                                        <th>Tgl. Kadaluarsa</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {refStandards.map((r, i) => (
                                        <tr key={i}>
                                            <td className="font-mono">{i + 1}</td>
                                            <td>{r.name || '-'}</td>
                                            <td>{r.brand_model || '-'}</td>
                                            <td className="font-mono">{r.serial_number || '-'}</td>
                                            <td className="font-mono">{r.certificate_number || '-'}</td>
                                            <td className="font-mono">{r.expiry_date || '-'}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {/* 3. Tabel Hasil Pengujian */}
                    <div>
                        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                            3. Tabel Hasil Pengujian Kalibrasi
                        </h3>
                        <div className="overflow-x-auto">
                            <table className="table table-xs text-xs border border-slate-200 text-center">
                                <thead>
                                    <tr className="bg-slate-100 text-slate-700">
                                        <th rowSpan={2}>Titik Uji (% Span)</th>
                                        <th rowSpan={2}>Input Standar ({calibration.range_unit})</th>
                                        <th rowSpan={2}>Output Teoritis (mA)</th>
                                        <th colSpan={4} className="bg-amber-50 text-amber-900 border-l border-slate-200">
                                            DATA AS FOUND
                                        </th>
                                        <th colSpan={4} className="bg-emerald-50 text-emerald-900 border-l border-slate-200">
                                            DATA AS LEFT
                                        </th>
                                    </tr>
                                    <tr className="bg-slate-50 text-slate-600">
                                        <th className="border-l border-slate-200">Naik (mA)</th>
                                        <th>Turun (mA)</th>
                                        <th>Error (%)</th>
                                        <th>Status</th>
                                        <th className="border-l border-slate-200">Naik (mA)</th>
                                        <th>Turun (mA)</th>
                                        <th>Error (%)</th>
                                        <th>Status</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {testPoints.map((tp, idx) => (
                                        <tr key={idx}>
                                            <td className="font-mono font-semibold">{tp.span_label || `${tp.span_percent}%`}</td>
                                            <td className="font-mono">{tp.input_standard || '-'}</td>
                                            <td className="font-mono font-bold">{tp.output_teoritis || '-'}</td>
                                            <td className="font-mono border-l border-slate-200">{tp.as_found_naik || '-'}</td>
                                            <td className="font-mono">{tp.as_found_turun || '-'}</td>
                                            <td className="font-mono">{tp.as_found_error ? `${tp.as_found_error}%` : '-'}</td>
                                            <td>{tp.as_found_status || '-'}</td>
                                            <td className="font-mono border-l border-slate-200">{tp.as_left_naik || '-'}</td>
                                            <td className="font-mono">{tp.as_left_turun || '-'}</td>
                                            <td className="font-mono">{tp.as_left_error ? `${tp.as_left_error}%` : '-'}</td>
                                            <td>{tp.as_left_status || '-'}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {/* 4. Kesimpulan & Catatan */}
                    <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 text-xs space-y-1.5">
                        <div className="font-bold uppercase tracking-wider text-slate-700 mb-1">
                            4. Kesimpulan &amp; Catatan Kalibrasi
                        </div>
                        <div><span className="text-slate-500">Status Kelayakan Alat:</span> <b>{calibration.suitability_status || '-'}</b></div>
                        <div><span className="text-slate-500">Tindakan Penyetelan:</span> <b>{calibration.adjustment_notes || '-'}</b></div>
                        <div><span className="text-slate-500">Catatan &amp; Rekomendasi:</span> <b>{calibration.recommendation_notes || '-'}</b></div>
                    </div>
                </div>

                {/* Grafik Hasil Kalibrasi (SEBELUM APPROVAL) */}
                <CalibrationChart testPoints={testPoints} tolerancePercent={calibration.tolerance_percent} />

                {/* 5. Pengesahan dan Otorisasi (Verification & Approval) */}
                <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 border-b border-slate-100 pb-2">
                        5. Pengesahan dan Otorisasi (Verification &amp; Approval)
                    </h3>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                        {/* Calibrator */}
                        <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1.5">
                            <div className="font-bold text-slate-700 uppercase text-[11px] mb-2">
                                Dikalibrasi Oleh (Calibrator / Technician)
                            </div>
                            <div><span className="text-slate-500">Nama Lengkap:</span> <b>{calibration.calibrator_name || '-'}</b></div>
                            <div><span className="text-slate-500">Jabatan / ID:</span> <b>{calibration.calibrator_position || '-'}</b></div>
                            <div><span className="text-slate-500">Tanggal Pengesahan:</span> <b className="font-mono">{calibration.calibrator_date || '-'}</b></div>
                        </div>

                        {/* Approver */}
                        <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2">
                            <div className="font-bold text-slate-700 uppercase text-[11px]">
                                Diperiksa &amp; Disetujui Oleh (Supervisor / Engineer)
                            </div>

                            {calibration.approval_status === 'approved' ? (
                                <div className="space-y-1.5 text-emerald-900">
                                    <div><span className="text-slate-500">Nama Lengkap:</span> <b>{calibration.approver_name}</b></div>
                                    <div><span className="text-slate-500">Jabatan / ID:</span> <b>{calibration.approver_position}</b></div>
                                    <div><span className="text-slate-500">Tanggal Pengesahan:</span> <b className="font-mono">{calibration.approver_date}</b></div>
                                </div>
                            ) : calibration.approval_status === 'rejected' ? (
                                <div className="space-y-1.5 text-red-700">
                                    <div><b>Ditolak oleh {calibration.approver_name}</b> ({calibration.approver_date})</div>
                                    <div>Alasan: {calibration.rejection_reason}</div>
                                </div>
                            ) : canManage ? (
                                <div className="space-y-3 print:hidden">
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                        <input
                                            type="text"
                                            value={data.approver_name}
                                            onChange={(e) => setData('approver_name', e.target.value)}
                                            placeholder="Nama Supervisor"
                                            className="input input-bordered input-xs w-full bg-white"
                                        />
                                        <input
                                            type="text"
                                            value={data.approver_position}
                                            onChange={(e) => setData('approver_position', e.target.value)}
                                            placeholder="Jabatan / ID"
                                            className="input input-bordered input-xs w-full bg-white"
                                        />
                                    </div>

                                    {!showRejectBox ? (
                                        <div className="flex items-center gap-2">
                                            <button
                                                type="button"
                                                disabled={processing}
                                                onClick={handleApprove}
                                                className="btn btn-xs btn-success text-white font-semibold"
                                            >
                                                ✓ Setujui (Approve)
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setData('action', 'reject');
                                                    setShowRejectBox(true);
                                                }}
                                                className="btn btn-xs btn-error text-white font-semibold"
                                            >
                                                ✕ Tolak
                                            </button>
                                        </div>
                                    ) : (
                                        <form onSubmit={handleReject} className="space-y-2">
                                            <textarea
                                                rows={2}
                                                required
                                                value={data.rejection_reason}
                                                onChange={(e) => setData('rejection_reason', e.target.value)}
                                                placeholder="Alasan penolakan..."
                                                className="textarea textarea-bordered textarea-xs w-full bg-white"
                                            />
                                            {errors.rejection_reason && (
                                                <span className="text-error text-[11px] block">{errors.rejection_reason}</span>
                                            )}
                                            <div className="flex gap-2">
                                                <button
                                                    type="submit"
                                                    disabled={processing}
                                                    className="btn btn-xs btn-error text-white"
                                                >
                                                    Konfirmasi Tolak
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setShowRejectBox(false)}
                                                    className="btn btn-xs btn-ghost"
                                                >
                                                    Batal
                                                </button>
                                            </div>
                                        </form>
                                    )}
                                </div>
                            ) : (
                                <p className="text-slate-500 italic">Menunggu persetujuan Supervisor / Admin.</p>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
