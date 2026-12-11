import CalibrationChart from '@/Components/Calibrations/CalibrationChart';
import CreatableSelect from '@/Components/CreatableSelect';
import QrCodeWithLogo from '@/Components/QrCodeWithLogo';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, useForm, usePage } from '@inertiajs/react';
import axios from 'axios';
import { useState } from 'react';

const isUrlSignature = (sig) =>
    typeof sig === 'string' && (sig.startsWith('http://') || sig.startsWith('https://') || sig.startsWith('/'));

export default function Show({ calibration, supervisorOptions = [] }) {
    const { auth } = usePage().props;
    const user = auth.user;
    const canManage = user?.role === 'tkno_admin' || user?.role === 'tko';
    const [showRejectBox, setShowRejectBox] = useState(false);
    const [uploadingSig, setUploadingSig] = useState(false);
    const [sigUploadError, setSigUploadError] = useState('');

    const [supervisorList, setSupervisorList] = useState(() =>
        supervisorOptions.map((s) => ({
            value: s.name,
            label: s.name,
            position: s.position || '',
            signature_url: s.signature_url || '',
        }))
    );

    const initialSupervisorMatch = supervisorList.find(
        (s) => s.label.toLowerCase() === (calibration.approver_name || user?.name || '').toLowerCase()
    );

    const { data, setData, post, processing, errors, transform } = useForm({
        action: 'approve',
        approver_name: calibration.approver_name || user?.name || '',
        approver_position:
            calibration.approver_position ||
            initialSupervisorMatch?.position ||
            (user?.role === 'tkno_admin' ? 'Supervisor / Admin' : 'Supervisor / Engineer'),
        approver_date: calibration.approver_date || new Date().toISOString().slice(0, 10),
        approver_signature: calibration.approver_signature || initialSupervisorMatch?.signature_url || '',
        rejection_reason: '',
    });

    const handleApprove = (e) => {
        e.preventDefault();
        transform((formData) => ({ ...formData, action: 'approve' }));
        post(route('calibrations.approve', calibration.id));
    };

    const handleReject = (e) => {
        e.preventDefault();
        transform((formData) => ({ ...formData, action: 'reject' }));
        post(route('calibrations.approve', calibration.id));
    };

    const persistSupervisor = (name, position = '') => {
        axios
            .post(route('calibrations.personnel.store'), {
                role_type: 'supervisor',
                name,
                position,
            })
            .catch((err) => console.error('Failed to save supervisor', err));
    };

    const handleUploadSupervisorSignature = async (file) => {
        if (!file) return;
        const name = (data.approver_name || '').trim();
        if (!name) {
            setSigUploadError('Pilih atau ketik Nama Supervisor terlebih dahulu sebelum upload TTD.');
            return;
        }
        setSigUploadError('');
        setUploadingSig(true);
        try {
            const formData = new FormData();
            formData.append('role_type', 'supervisor');
            formData.append('name', name);
            if (data.approver_position) formData.append('position', data.approver_position);
            formData.append('signature', file);

            const res = await axios.post(route('calibrations.personnel.store'), formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });
            const saved = res.data?.personnel;
            if (saved?.signature_url) {
                const updatedEntry = {
                    value: saved.name,
                    label: saved.name,
                    position: saved.position || data.approver_position,
                    signature_url: saved.signature_url,
                };
                setSupervisorList((prev) => {
                    const exists = prev.some((p) => p.label.toLowerCase() === saved.name.toLowerCase());
                    return exists
                        ? prev.map((p) => (p.label.toLowerCase() === saved.name.toLowerCase() ? updatedEntry : p))
                        : [...prev, updatedEntry];
                });
                setData('approver_signature', saved.signature_url);
            }
        } catch (err) {
            console.error('Failed to upload supervisor signature', err);
            setSigUploadError('Gagal mengunggah gambar TTD (pastikan PNG/JPG maks 5 MB).');
        } finally {
            setUploadingSig(false);
        }
    };

    const refStandards = (Array.isArray(calibration.reference_standards) ? calibration.reference_standards : []).filter(
        (r) => r && r.name && r.name.trim() !== ''
    );
    const testPoints = Array.isArray(calibration.test_points) ? calibration.test_points : [];

    const renderSignatureDisplay = (sig, altLabel) => {
        if (!sig) {
            return <span className="text-[10px] text-slate-400 italic">Belum ada TTD</span>;
        }
        if (isUrlSignature(sig)) {
            return (
                <div className="flex flex-col items-center gap-1">
                    <QrCodeWithLogo
                        url={sig}
                        size={86}
                        title={`Scan QR atau klik untuk melihat ${altLabel}`}
                    />
                    <a
                        href={sig}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[9px] text-primary hover:underline print:hidden"
                    >
                        Lihat Gambar TTD ↗
                    </a>
                </div>
            );
        }
        return <img src={sig} alt={altLabel} className="max-h-20 max-w-full object-contain p-1 print:max-h-16" />;
    };

    return (
        <AuthenticatedLayout>
            <Head title={`Kalibrasi: ${calibration.tag_number}`} />

            <div className="calibration-print-sheet max-w-6xl mx-auto space-y-5 print:max-w-none print:space-y-2">
                {/* Action Bar (hidden when printing) */}
                <div className="no-print bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:hidden">
                    <div>
                        <div className="flex items-center gap-2 mb-1">
                            <span className="badge badge-primary font-mono text-xs">
                                {calibration.document_number || calibration.tag_number}
                            </span>
                            {calibration.approval_status === 'approved' ? (
                                <span className="badge badge-success text-white text-xs font-semibold">
                                    Disetujui
                                </span>
                            ) : calibration.approval_status === 'rejected' ? (
                                <span className="badge badge-error text-white text-xs font-semibold">
                                    Ditolak
                                </span>
                            ) : (
                                <span className="badge badge-warning text-xs font-semibold">
                                    Menunggu Approval
                                </span>
                            )}
                        </div>
                        <h1 className="text-xl font-extrabold text-slate-900">
                            Tag: {calibration.tag_number}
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
                            className="btn btn-sm btn-neutral text-xs gap-1.5"
                        >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                            </svg>
                            <span>Cetak A4 / PDF</span>
                        </button>
                    </div>
                </div>

                {/* Printable Sheet Body */}
                <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4 print:p-3 print:rounded-none print:shadow-none print:border-slate-400 print:space-y-2">
                    {/* Header */}
                    <div className="flex flex-col sm:flex-row print:flex-row sm:items-center print:items-center justify-between gap-3 border-b border-slate-300 pb-3 print:pb-2">
                        <div className="flex items-center gap-3">
                            <img src="/images/logo.png" alt="Logo" className="w-11 h-11 object-contain print:w-9 print:h-9" />
                            <div>
                                <div className="font-extrabold text-sm text-slate-900 print:text-xs">
                                    CALIBRATION SHEET / LEMBAR DATA KALIBRASI
                                </div>
                                <div className="text-xs text-slate-500 print:text-[10px]">
                                    INSTRUMENTASI &amp; KONTROL SISTEM INDUSTRI • PT. PETROKIMIA GRESIK
                                </div>
                            </div>
                        </div>
                        <div className="text-xs font-mono space-y-0.5 text-slate-700 print:text-[10px] text-right">
                            <div>No. Dokumen: <b>{calibration.document_number || '-'}</b></div>
                            <div>Tgl. Terbit: <b>{calibration.issue_date || '-'}</b></div>
                        </div>
                    </div>

                    {/* 1. Identitas Peralatan (UUT) + Foto UUT di sebelah kanan (sama di layar & print) */}
                    <div>
                        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5 print:text-[10px] print:mb-1">
                            1. Identitas Peralatan (Unit Under Test - UUT)
                        </h3>
                        <div className="grid grid-cols-1 md:grid-cols-12 print:grid-cols-12 gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200 print:p-2 print:rounded-md items-center">
                            <div className="md:col-span-8 print:col-span-8 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs print:text-[10px]">
                                <div><span className="text-slate-500">Tag Number:</span> <b className="font-mono">{calibration.tag_number}</b></div>
                                <div><span className="text-slate-500">Lokasi / Area:</span> <b>{calibration.location || '-'}</b></div>
                                <div><span className="text-slate-500">Pabrikan / Merk:</span> <b>{calibration.manufacturer || '-'}</b></div>
                                <div><span className="text-slate-500">Model / Tipe:</span> <b>{calibration.model_type || '-'}</b></div>
                                <div><span className="text-slate-500">Rentang Ukur:</span> <b className="font-mono">{calibration.lrv} - {calibration.urv} {calibration.range_unit}</b></div>
                                <div><span className="text-slate-500">Sinyal Output:</span> <b className="font-mono">{calibration.output_signal}</b></div>
                                <div><span className="text-slate-500">Tanggal Kalibrasi:</span> <b className="font-mono">{calibration.calibration_date || '-'}</b></div>
                                <div><span className="text-slate-500">Toleransi:</span> <b className="font-mono">± {calibration.tolerance_percent}%</b></div>
                            </div>

                            <div className="md:col-span-4 print:col-span-4 flex flex-col items-center justify-center border-t md:border-t-0 md:border-l print:border-t-0 print:border-l border-slate-200 pt-2 md:pt-0 md:pl-3 print:pt-0 print:pl-2">
                                {calibration.uut_photo_url ? (
                                    <a href={calibration.uut_photo_url} target="_blank" rel="noreferrer" className="block">
                                        <img
                                            src={calibration.uut_photo_url}
                                            alt="Foto UUT"
                                            className="max-h-28 w-auto rounded-lg border border-slate-300 object-contain bg-white p-0.5 print:max-h-20"
                                        />
                                    </a>
                                ) : (
                                    <span className="text-[10px] text-slate-400 italic py-4">
                                        Tidak ada foto UUT
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* 2. Peralatan Standar / Kalibrator Acuan */}
                    <div>
                        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5 print:text-[10px] print:mb-1">
                            2. Peralatan Standar / Kalibrator Acuan (Reference Standards)
                        </h3>
                        <div className="overflow-x-auto">
                            <table className="table table-xs text-xs border border-slate-200 print:text-[10px]">
                                <thead>
                                    <tr className="bg-slate-100 text-slate-700">
                                        <th className="w-12">No.</th>
                                        <th>Nama Peralatan Standar / Kalibrator</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {refStandards.length > 0 ? (
                                        refStandards.map((r, i) => (
                                            <tr key={i}>
                                                <td className="font-mono">{i + 1}</td>
                                                <td className="font-medium">{r.name}</td>
                                            </tr>
                                        ))
                                    ) : (
                                        <tr>
                                            <td colSpan={2} className="text-slate-400 italic text-center">
                                                -
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {/* 3. Tabel Hasil Pengujian */}
                    <div>
                        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5 print:text-[10px] print:mb-1">
                            3. Tabel Hasil Pengujian Kalibrasi
                        </h3>
                        <div className="overflow-x-auto">
                            <table className="table table-xs text-xs border border-slate-200 text-center print:text-[9px]">
                                <thead>
                                    <tr className="bg-slate-100 text-slate-700">
                                        <th rowSpan={2}>Titik Uji</th>
                                        <th rowSpan={2}>Input ({calibration.range_unit})</th>
                                        <th rowSpan={2}>Teoritis (mA)</th>
                                        <th colSpan={4} className="bg-amber-50 text-amber-900 border-l border-slate-200">
                                            DATA AS FOUND
                                        </th>
                                        <th colSpan={4} className="bg-emerald-50 text-emerald-900 border-l border-slate-200">
                                            DATA AS LEFT
                                        </th>
                                    </tr>
                                    <tr className="bg-slate-50 text-slate-600">
                                        <th className="border-l border-slate-200">Naik</th>
                                        <th>Turun</th>
                                        <th>Error %</th>
                                        <th>Status</th>
                                        <th className="border-l border-slate-200">Naik</th>
                                        <th>Turun</th>
                                        <th>Error %</th>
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
                                            <td className="font-bold">{tp.as_found_status || '-'}</td>
                                            <td className="font-mono border-l border-slate-200">{tp.as_left_naik || '-'}</td>
                                            <td className="font-mono">{tp.as_left_turun || '-'}</td>
                                            <td className="font-mono">{tp.as_left_error ? `${tp.as_left_error}%` : '-'}</td>
                                            <td className="font-bold">{tp.as_left_status || '-'}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {/* Grafik Hasil Kalibrasi (SEBELUM APPROVAL) */}
                    <div className="print:scale-95 print:origin-top">
                        <CalibrationChart
                            testPoints={testPoints}
                            tolerancePercent={calibration.tolerance_percent}
                        />
                    </div>

                    {/* 4. Kesimpulan & Catatan */}
                    <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs space-y-1 print:p-2 print:text-[10px]">
                        <div className="font-bold uppercase tracking-wider text-slate-700">
                            4. Kesimpulan &amp; Catatan Kalibrasi
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 print:grid-cols-2 gap-1">
                            <div><span className="text-slate-500">Status Kelayakan:</span> <b>{calibration.suitability_status || '-'}</b></div>
                            <div><span className="text-slate-500">Adjustment:</span> <b>{calibration.adjustment_notes || '-'}</b></div>
                        </div>
                        <div><span className="text-slate-500">Catatan &amp; Rekomendasi:</span> <b>{calibration.recommendation_notes || '-'}</b></div>
                    </div>

                    {/* 5. Pengesahan dan Otorisasi (QR Code + Logo Petrokimia) */}
                    <div className="space-y-2 pt-1">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 print:text-[10px]">
                            5. Pengesahan dan Otorisasi (Verification &amp; Approval)
                        </h3>

                        <div className="grid grid-cols-1 md:grid-cols-2 print:grid-cols-2 gap-3 text-xs print:text-[10px]">
                            {/* Calibrator Box */}
                            <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-col justify-between print:p-2">
                                <div className="font-bold text-slate-700 uppercase text-[11px] text-center border-b border-slate-200 pb-1.5 print:text-[9px]">
                                    Dikalibrasi Oleh (Calibrator / Technician)
                                </div>
                                <div className="min-h-[104px] flex items-center justify-center my-2 print:my-1 print:min-h-[90px]">
                                    {renderSignatureDisplay(calibration.calibrator_signature, 'TTD Calibrator')}
                                </div>
                                <div className="space-y-0.5 border-t border-slate-200 pt-1.5">
                                    <div><span className="text-slate-500">Nama:</span> <b>{calibration.calibrator_name || '-'}</b></div>
                                    <div><span className="text-slate-500">Jabatan / ID:</span> <b>{calibration.calibrator_position || '-'}</b></div>
                                    <div><span className="text-slate-500">Tanggal:</span> <b className="font-mono">{calibration.calibrator_date || '-'}</b></div>
                                </div>
                            </div>

                            {/* Supervisor / Approver Box */}
                            <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-col justify-between print:p-2">
                                <div className="font-bold text-slate-700 uppercase text-[11px] text-center border-b border-slate-200 pb-1.5 print:text-[9px]">
                                    Diperiksa &amp; Disetujui Oleh (Supervisor / Engineer)
                                </div>

                                {calibration.approval_status === 'approved' ? (
                                    <>
                                        <div className="min-h-[104px] flex items-center justify-center my-2 print:my-1 print:min-h-[90px]">
                                            {renderSignatureDisplay(calibration.approver_signature, 'TTD Supervisor')}
                                        </div>
                                        <div className="space-y-0.5 border-t border-slate-200 pt-1.5">
                                            <div><span className="text-slate-500">Nama:</span> <b>{calibration.approver_name || '-'}</b></div>
                                            <div><span className="text-slate-500">Jabatan / ID:</span> <b>{calibration.approver_position || '-'}</b></div>
                                            <div><span className="text-slate-500">Tanggal:</span> <b className="font-mono">{calibration.approver_date || '-'}</b></div>
                                        </div>
                                    </>
                                ) : calibration.approval_status === 'rejected' ? (
                                    <div className="py-4 text-red-700 space-y-1">
                                        <div><b>Ditolak oleh {calibration.approver_name}</b> ({calibration.approver_date})</div>
                                        <div>Alasan: {calibration.rejection_reason}</div>
                                    </div>
                                ) : canManage ? (
                                    <div className="space-y-2.5 mt-2 no-print print:hidden">
                                        <div>
                                            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                                Nama Supervisor / Engineer
                                            </label>
                                            <CreatableSelect
                                                options={supervisorList}
                                                value={
                                                    data.approver_name
                                                        ? { value: data.approver_name, label: data.approver_name }
                                                        : null
                                                }
                                                onChange={(opt) => {
                                                    if (!opt) {
                                                        setData((prev) => ({
                                                            ...prev,
                                                            approver_name: '',
                                                            approver_signature: '',
                                                        }));
                                                        return;
                                                    }
                                                    const found = supervisorList.find((s) => s.label === opt.label);
                                                    setData((prev) => ({
                                                        ...prev,
                                                        approver_name: opt.label,
                                                        approver_position: found?.position || prev.approver_position,
                                                        approver_signature: found?.signature_url || '',
                                                    }));
                                                }}
                                                onCreateOption={(newOpt) => {
                                                    const entry = {
                                                        value: newOpt.label,
                                                        label: newOpt.label,
                                                        position: data.approver_position || '',
                                                        signature_url: '',
                                                    };
                                                    setSupervisorList((prev) => [...prev, entry]);
                                                    setData((prev) => ({
                                                        ...prev,
                                                        approver_name: newOpt.label,
                                                        approver_signature: '',
                                                    }));
                                                    persistSupervisor(newOpt.label, data.approver_position);
                                                }}
                                                placeholder="Pilih atau tambah supervisor..."
                                            />
                                        </div>

                                        <div className="grid grid-cols-2 gap-2">
                                            <input
                                                type="text"
                                                value={data.approver_position}
                                                onChange={(e) => setData('approver_position', e.target.value)}
                                                placeholder="Jabatan / ID"
                                                className="input input-bordered input-xs w-full bg-white"
                                            />
                                            <input
                                                type="date"
                                                value={data.approver_date}
                                                onChange={(e) => setData('approver_date', e.target.value)}
                                                className="input input-bordered input-xs w-full bg-white font-mono"
                                            />
                                        </div>

                                        {/* Upload TTD Supervisor -> Auto QR */}
                                        <div className="space-y-1.5">
                                            <div className="flex items-center justify-between">
                                                <label className="text-[11px] font-semibold text-slate-700">
                                                    Upload Gambar TTD (Milik {data.approver_name || 'Supervisor'})
                                                </label>
                                                {uploadingSig && (
                                                    <span className="text-[10px] text-primary">Mengunggah...</span>
                                                )}
                                            </div>
                                            <input
                                                type="file"
                                                accept="image/*"
                                                onChange={(e) => handleUploadSupervisorSignature(e.target.files?.[0])}
                                                className="file-input file-input-bordered file-input-xs w-full bg-white"
                                            />
                                            {sigUploadError && (
                                                <span className="text-error text-[11px] block">{sigUploadError}</span>
                                            )}
                                            {data.approver_signature && (
                                                <div className="flex items-center gap-2.5 p-2 rounded-lg bg-white border border-slate-200">
                                                    <QrCodeWithLogo url={data.approver_signature} size={72} />
                                                    <div className="text-[10px] text-slate-600 space-y-0.5">
                                                        <div className="font-bold text-emerald-700">QR TTD Siap</div>
                                                        <a
                                                            href={data.approver_signature}
                                                            target="_blank"
                                                            rel="noreferrer"
                                                            className="text-primary hover:underline"
                                                        >
                                                            Lihat Gambar TTD ↗
                                                        </a>
                                                    </div>
                                                </div>
                                            )}
                                        </div>

                                        {!showRejectBox ? (
                                            <div className="flex items-center gap-2 pt-1">
                                                <button
                                                    type="button"
                                                    disabled={processing}
                                                    onClick={handleApprove}
                                                    className="btn btn-xs btn-success text-white font-semibold"
                                                >
                                                    Setujui (Approve)
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setShowRejectBox(true)}
                                                    className="btn btn-xs btn-error text-white font-semibold"
                                                >
                                                    Tolak
                                                </button>
                                            </div>
                                        ) : (
                                            <form onSubmit={handleReject} className="space-y-2 pt-1">
                                                <textarea
                                                    rows={2}
                                                    required
                                                    value={data.rejection_reason}
                                                    onChange={(e) => setData('rejection_reason', e.target.value)}
                                                    placeholder="Alasan penolakan..."
                                                    className="textarea textarea-bordered textarea-xs w-full bg-white"
                                                />
                                                {errors.rejection_reason && (
                                                    <span className="text-error text-[11px] block">
                                                        {errors.rejection_reason}
                                                    </span>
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
                                    <div className="py-6 text-center text-slate-400 italic">
                                        Menunggu persetujuan Supervisor / Engineer
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
