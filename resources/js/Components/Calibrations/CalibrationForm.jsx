import CalibrationChart from './CalibrationChart';
import { Link, useForm } from '@inertiajs/react';
import { useEffect, useState } from 'react';

const DRAFT_STORAGE_KEY = 'sensor_calibration_draft_v1';

const DEFAULT_REFERENCE_STANDARDS = [
    { name: '', brand_model: '', serial_number: '', certificate_number: '', expiry_date: '' },
    { name: '', brand_model: '', serial_number: '', certificate_number: '', expiry_date: '' },
    { name: '', brand_model: '', serial_number: '', certificate_number: '', expiry_date: '' },
];

const buildDefaultTestPoints = () =>
    [0, 25, 50, 75, 100].map((span) => ({
        span_percent: span,
        span_label: `${span.toFixed(1)}%`,
        input_standard: '',
        output_teoritis: (4 + (span / 100) * 16).toFixed(2),
        as_found_naik: '',
        as_found_turun: '',
        as_found_error: '',
        as_found_status: '',
        as_left_naik: '',
        as_left_turun: '',
        as_left_error: '',
        as_left_status: '',
    }));

const buildInitialState = (calibration, defaultCalibratorName = '') => ({
    document_number: calibration?.document_number ?? '',
    revision_number: calibration?.revision_number ?? '00',
    issue_date: calibration?.issue_date ?? new Date().toISOString().slice(0, 10),
    tag_number: calibration?.tag_number ?? '',
    instrument_name: calibration?.instrument_name ?? '',
    location: calibration?.location ?? '',
    lrv: calibration?.lrv ?? '0',
    urv: calibration?.urv ?? '10',
    range_unit: calibration?.range_unit ?? 'bar',
    manufacturer: calibration?.manufacturer ?? '',
    model_type: calibration?.model_type ?? '',
    serial_number: calibration?.serial_number ?? '',
    output_signal: calibration?.output_signal ?? '4-20 mA',
    calibration_date: calibration?.calibration_date ?? new Date().toISOString().slice(0, 10),
    due_date: calibration?.due_date ?? '',
    tolerance_percent: calibration?.tolerance_percent ?? 0.5,
    ambient_condition: calibration?.ambient_condition ?? '27°C / 65% RH',
    reference_standards:
        Array.isArray(calibration?.reference_standards) && calibration.reference_standards.length > 0
            ? calibration.reference_standards
            : DEFAULT_REFERENCE_STANDARDS,
    test_points:
        Array.isArray(calibration?.test_points) && calibration.test_points.length > 0
            ? calibration.test_points
            : buildDefaultTestPoints(),
    max_error_as_found: calibration?.max_error_as_found ?? '',
    max_error_as_left: calibration?.max_error_as_left ?? '',
    status_as_found: calibration?.status_as_found ?? '',
    status_as_left: calibration?.status_as_left ?? '',
    suitability_status: calibration?.suitability_status ?? 'Layak Pakai',
    adjustment_notes: calibration?.adjustment_notes ?? '',
    recommendation_notes: calibration?.recommendation_notes ?? '',
    calibrator_name: calibration?.calibrator_name ?? defaultCalibratorName,
    calibrator_position: calibration?.calibrator_position ?? 'Instrument Technician',
    calibrator_date: calibration?.calibrator_date ?? new Date().toISOString().slice(0, 10),
});

export default function CalibrationForm({
    calibration = null,
    user = null,
    isEdit = false,
    enableDraft = false,
}) {
    const [lastDraftSavedAt, setLastDraftSavedAt] = useState(null);
    const [hasRestoredDraft, setHasRestoredDraft] = useState(false);

    const getInitialData = () => {
        if (!isEdit && enableDraft) {
            try {
                const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
                if (raw) {
                    const parsed = JSON.parse(raw);
                    if (parsed && typeof parsed === 'object') {
                        return { ...buildInitialState(null, user?.name || ''), ...parsed };
                    }
                }
            } catch (e) {
                console.error('Failed to restore calibration draft', e);
            }
        }
        return buildInitialState(calibration, user?.name || '');
    };

    const { data, setData, post, put, processing, errors } = useForm(getInitialData());

    useEffect(() => {
        if (!isEdit && enableDraft) {
            try {
                const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
                if (raw) setHasRestoredDraft(true);
            } catch {
                // ignore
            }
        }
    }, []);

    // Auto-save draft ke localStorage setiap ada perubahan
    useEffect(() => {
        if (!enableDraft || isEdit) return;
        try {
            localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(data));
            setLastDraftSavedAt(
                new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
            );
        } catch (e) {
            console.error('Failed to save calibration draft', e);
        }
    }, [data, enableDraft, isEdit]);

    const recomputeMetrics = (nextPoints, nextTolerance, nextLrv, nextUrv) => {
        const tol = parseFloat(nextTolerance) || 0.5;
        const lrvNum = parseFloat(nextLrv);
        const urvNum = parseFloat(nextUrv);
        const hasRange = !isNaN(lrvNum) && !isNaN(urvNum);

        let maxAf = null;
        let maxAl = null;
        let afFail = false;
        let alFail = false;

        const computedPoints = nextPoints.map((tp) => {
            const span = parseFloat(tp.span_percent) || 0;
            const ideal = parseFloat(tp.output_teoritis) || 4 + (span / 100) * 16;
            const inputStd =
                tp.input_standard !== '' && tp.input_standard !== null
                    ? tp.input_standard
                    : hasRange
                        ? (lrvNum + (span / 100) * (urvNum - lrvNum)).toFixed(2)
                        : '';

            const afNaik = parseFloat(tp.as_found_naik);
            const afTurun = parseFloat(tp.as_found_turun);
            let afErr = '';
            let afStatus = '';
            if (!isNaN(afNaik) || !isNaN(afTurun)) {
                const diffNaik = !isNaN(afNaik) ? Math.abs(afNaik - ideal) : 0;
                const diffTurun = !isNaN(afTurun) ? Math.abs(afTurun - ideal) : 0;
                const errVal = (Math.max(diffNaik, diffTurun) / 16) * 100;
                afErr = errVal.toFixed(3);
                afStatus = errVal <= tol ? 'PASS' : 'FAIL';
                maxAf = maxAf === null ? errVal : Math.max(maxAf, errVal);
                if (afStatus === 'FAIL') afFail = true;
            }

            const alNaik = parseFloat(tp.as_left_naik);
            const alTurun = parseFloat(tp.as_left_turun);
            let alErr = '';
            let alStatus = '';
            if (!isNaN(alNaik) || !isNaN(alTurun)) {
                const diffNaik = !isNaN(alNaik) ? Math.abs(alNaik - ideal) : 0;
                const diffTurun = !isNaN(alTurun) ? Math.abs(alTurun - ideal) : 0;
                const errVal = (Math.max(diffNaik, diffTurun) / 16) * 100;
                alErr = errVal.toFixed(3);
                alStatus = errVal <= tol ? 'PASS' : 'FAIL';
                maxAl = maxAl === null ? errVal : Math.max(maxAl, errVal);
                if (alStatus === 'FAIL') alFail = true;
            }

            return {
                ...tp,
                input_standard: inputStd,
                output_teoritis: ideal.toFixed(2),
                as_found_error: afErr,
                as_found_status: afStatus,
                as_left_error: alErr,
                as_left_status: alStatus,
            };
        });

        return {
            test_points: computedPoints,
            max_error_as_found: maxAf !== null ? maxAf.toFixed(3) : '',
            max_error_as_left: maxAl !== null ? maxAl.toFixed(3) : '',
            status_as_found: maxAf !== null ? (afFail ? 'FAIL' : 'PASS') : '',
            status_as_left: maxAl !== null ? (alFail ? 'FAIL' : 'PASS') : '',
        };
    };

    const handleTestPointChange = (index, field, value) => {
        const updated = data.test_points.map((tp, idx) =>
            idx === index ? { ...tp, [field]: value } : tp
        );
        const computed = recomputeMetrics(updated, data.tolerance_percent, data.lrv, data.urv);
        setData((prev) => ({ ...prev, ...computed }));
    };

    const handleRangeOrToleranceChange = (field, value) => {
        const nextLrv = field === 'lrv' ? value : data.lrv;
        const nextUrv = field === 'urv' ? value : data.urv;
        const nextTol = field === 'tolerance_percent' ? value : data.tolerance_percent;

        // Refresh auto input_standard jika range berubah
        const lrvNum = parseFloat(nextLrv);
        const urvNum = parseFloat(nextUrv);
        const resetInputs =
            (field === 'lrv' || field === 'urv') && !isNaN(lrvNum) && !isNaN(urvNum)
                ? data.test_points.map((tp) => {
                      const span = parseFloat(tp.span_percent) || 0;
                      return {
                          ...tp,
                          input_standard: (lrvNum + (span / 100) * (urvNum - lrvNum)).toFixed(2),
                      };
                  })
                : data.test_points;

        const computed = recomputeMetrics(resetInputs, nextTol, nextLrv, nextUrv);
        setData((prev) => ({
            ...prev,
            [field]: value,
            ...computed,
        }));
    };

    const handleAddTestPoint = () => {
        const updated = [
            ...data.test_points,
            {
                span_percent: 50,
                span_label: '50.0%',
                input_standard: '',
                output_teoritis: '12.00',
                as_found_naik: '',
                as_found_turun: '',
                as_found_error: '',
                as_found_status: '',
                as_left_naik: '',
                as_left_turun: '',
                as_left_error: '',
                as_left_status: '',
            },
        ];
        setData('test_points', updated);
    };

    const handleReferenceChange = (index, field, value) => {
        const updated = data.reference_standards.map((refItem, idx) =>
            idx === index ? { ...refItem, [field]: value } : refItem
        );
        setData('reference_standards', updated);
    };

    const handleClearDraft = () => {
        if (confirm('Hapus draft tersimpan di browser dan reset form?')) {
            localStorage.removeItem(DRAFT_STORAGE_KEY);
            setHasRestoredDraft(false);
            setData(buildInitialState(null, user?.name || ''));
        }
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        if (isEdit) {
            put(route('calibrations.update', calibration.id));
        } else {
            post(route('calibrations.store'), {
                onSuccess: () => {
                    localStorage.removeItem(DRAFT_STORAGE_KEY);
                },
            });
        }
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            {/* Local Storage Auto-Save Banner */}
            {enableDraft && !isEdit && (
                <div className="flex flex-wrap items-center justify-between gap-2 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-2.5 text-xs text-emerald-900">
                    <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                        <span>
                            <b>Auto-Save Lokal Aktif:</b>{' '}
                            {hasRestoredDraft
                                ? 'Draft kalibrasi sebelumnya dipulihkan dari perangkat.'
                                : 'Data otomatis tersimpan di browser jika koneksi internet terputus.'}
                            {lastDraftSavedAt && (
                                <span className="text-emerald-700 ml-1">
                                    (Tersimpan {lastDraftSavedAt})
                                </span>
                            )}
                        </span>
                    </div>
                    <button
                        type="button"
                        onClick={handleClearDraft}
                        className="btn btn-xs btn-ghost text-red-600 hover:bg-red-50"
                    >
                        Reset Draft
                    </button>
                </div>
            )}

            {/* Header Dokumen */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div>
                        <h2 className="text-sm font-bold text-slate-800">
                            CALIBRATION SHEET / LEMBAR DATA KALIBRASI
                        </h2>
                        <p className="text-[11px] text-slate-500">
                            Instrumentasi &amp; Kontrol Sistem Industri — PT. Petrokimia Gresik
                        </p>
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                            No. Dokumen
                        </label>
                        <input
                            type="text"
                            value={data.document_number ?? ''}
                            onChange={(e) => setData('document_number', e.target.value)}
                            placeholder="e.g. CAL-INS2-2026-001"
                            className="input input-bordered input-sm w-full font-mono text-xs"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                            No. Revisi
                        </label>
                        <input
                            type="text"
                            value={data.revision_number ?? ''}
                            onChange={(e) => setData('revision_number', e.target.value)}
                            className="input input-bordered input-sm w-full font-mono text-xs"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Tgl. Terbit
                        </label>
                        <input
                            type="date"
                            value={data.issue_date ?? ''}
                            onChange={(e) => setData('issue_date', e.target.value)}
                            className="input input-bordered input-sm w-full font-mono text-xs"
                        />
                    </div>
                </div>
            </div>

            {/* 1. IDENTITAS PERALATAN (UUT) */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 border-b border-slate-100 pb-2">
                    1. Identitas Peralatan (Unit Under Test - UUT)
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Tag Number <span className="text-error">*</span>
                        </label>
                        <input
                            type="text"
                            required
                            value={data.tag_number ?? ''}
                            onChange={(e) => setData('tag_number', e.target.value)}
                            placeholder="e.g. PT-104A"
                            className="input input-bordered input-sm w-full font-mono text-xs"
                        />
                        {errors.tag_number && <span className="text-error text-xs">{errors.tag_number}</span>}
                    </div>
                    <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Nama Instrumen <span className="text-error">*</span>
                        </label>
                        <input
                            type="text"
                            required
                            value={data.instrument_name ?? ''}
                            onChange={(e) => setData('instrument_name', e.target.value)}
                            placeholder="e.g. Pressure Transmitter"
                            className="input input-bordered input-sm w-full text-xs"
                        />
                        {errors.instrument_name && <span className="text-error text-xs">{errors.instrument_name}</span>}
                    </div>
                    <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Lokasi / Area Pemasangan
                        </label>
                        <input
                            type="text"
                            value={data.location ?? ''}
                            onChange={(e) => setData('location', e.target.value)}
                            placeholder="e.g. Phonska 2"
                            className="input input-bordered input-sm w-full text-xs"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Pabrikan / Merk
                        </label>
                        <input
                            type="text"
                            value={data.manufacturer ?? ''}
                            onChange={(e) => setData('manufacturer', e.target.value)}
                            placeholder="e.g. Rosemount / Yokogawa"
                            className="input input-bordered input-sm w-full text-xs"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Model / Tipe
                        </label>
                        <input
                            type="text"
                            value={data.model_type ?? ''}
                            onChange={(e) => setData('model_type', e.target.value)}
                            placeholder="e.g. 3051CD"
                            className="input input-bordered input-sm w-full text-xs"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Nomor Seri (S/N)
                        </label>
                        <input
                            type="text"
                            value={data.serial_number ?? ''}
                            onChange={(e) => setData('serial_number', e.target.value)}
                            className="input input-bordered input-sm w-full font-mono text-xs"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Rentang Ukur (LRV - URV &amp; Unit)
                        </label>
                        <div className="flex items-center gap-1.5">
                            <input
                                type="text"
                                value={data.lrv ?? ''}
                                onChange={(e) => handleRangeOrToleranceChange('lrv', e.target.value)}
                                placeholder="LRV"
                                className="input input-bordered input-sm w-full font-mono text-xs"
                            />
                            <span className="text-xs text-slate-400">-</span>
                            <input
                                type="text"
                                value={data.urv ?? ''}
                                onChange={(e) => handleRangeOrToleranceChange('urv', e.target.value)}
                                placeholder="URV"
                                className="input input-bordered input-sm w-full font-mono text-xs"
                            />
                            <input
                                type="text"
                                value={data.range_unit ?? ''}
                                onChange={(e) => setData('range_unit', e.target.value)}
                                placeholder="bar"
                                className="input input-bordered input-sm w-20 font-mono text-xs"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Sinyal Output
                        </label>
                        <input
                            type="text"
                            value={data.output_signal ?? ''}
                            onChange={(e) => setData('output_signal', e.target.value)}
                            className="input input-bordered input-sm w-full font-mono text-xs"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Toleransi Diizinkan (± %)
                        </label>
                        <input
                            type="number"
                            step="0.01"
                            min="0"
                            value={data.tolerance_percent ?? 0.5}
                            onChange={(e) => handleRangeOrToleranceChange('tolerance_percent', e.target.value)}
                            className="input input-bordered input-sm w-full font-mono text-xs"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Tanggal Kalibrasi
                        </label>
                        <input
                            type="date"
                            value={data.calibration_date ?? ''}
                            onChange={(e) => setData('calibration_date', e.target.value)}
                            className="input input-bordered input-sm w-full font-mono text-xs"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Tgl. Kalibrasi Ulang (Due)
                        </label>
                        <input
                            type="date"
                            value={data.due_date ?? ''}
                            onChange={(e) => setData('due_date', e.target.value)}
                            className="input input-bordered input-sm w-full font-mono text-xs"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Kondisi Lingkungan (Amb.)
                        </label>
                        <input
                            type="text"
                            value={data.ambient_condition ?? ''}
                            onChange={(e) => setData('ambient_condition', e.target.value)}
                            className="input input-bordered input-sm w-full text-xs"
                        />
                    </div>
                </div>
            </div>

            {/* 2. PERALATAN STANDAR / KALIBRATOR ACUAN */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                        2. Peralatan Standar / Kalibrator Acuan (Reference Standards)
                    </h3>
                    <button
                        type="button"
                        onClick={() =>
                            setData('reference_standards', [
                                ...data.reference_standards,
                                { name: '', brand_model: '', serial_number: '', certificate_number: '', expiry_date: '' },
                            ])
                        }
                        className="btn btn-xs btn-outline btn-primary"
                    >
                        + Tambah Baris
                    </button>
                </div>

                <div className="overflow-x-auto">
                    <table className="table table-xs text-xs">
                        <thead>
                            <tr className="bg-slate-50 text-slate-600">
                                <th>No.</th>
                                <th>Nama Peralatan Standar / Kalibrator</th>
                                <th>Pabrikan &amp; Model / Tipe</th>
                                <th>Nomor Seri (S/N)</th>
                                <th>No. Sertifikat Kalibrasi</th>
                                <th>Tgl. Kadaluarsa</th>
                            </tr>
                        </thead>
                        <tbody>
                            {data.reference_standards.map((refItem, idx) => (
                                <tr key={idx}>
                                    <td className="font-mono font-bold">{idx + 1}</td>
                                    <td>
                                        <input
                                            type="text"
                                            value={refItem.name ?? ''}
                                            onChange={(e) => handleReferenceChange(idx, 'name', e.target.value)}
                                            placeholder="e.g. Fluke 754"
                                            className="input input-bordered input-xs w-full"
                                        />
                                    </td>
                                    <td>
                                        <input
                                            type="text"
                                            value={refItem.brand_model ?? ''}
                                            onChange={(e) => handleReferenceChange(idx, 'brand_model', e.target.value)}
                                            className="input input-bordered input-xs w-full"
                                        />
                                    </td>
                                    <td>
                                        <input
                                            type="text"
                                            value={refItem.serial_number ?? ''}
                                            onChange={(e) => handleReferenceChange(idx, 'serial_number', e.target.value)}
                                            className="input input-bordered input-xs w-full font-mono"
                                        />
                                    </td>
                                    <td>
                                        <input
                                            type="text"
                                            value={refItem.certificate_number ?? ''}
                                            onChange={(e) => handleReferenceChange(idx, 'certificate_number', e.target.value)}
                                            className="input input-bordered input-xs w-full font-mono"
                                        />
                                    </td>
                                    <td>
                                        <input
                                            type="date"
                                            value={refItem.expiry_date ?? ''}
                                            onChange={(e) => handleReferenceChange(idx, 'expiry_date', e.target.value)}
                                            className="input input-bordered input-xs w-full font-mono"
                                        />
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* 3. TABEL HASIL PENGUJIAN KALIBRASI */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                        3. Tabel Hasil Pengujian Kalibrasi (Calibration Test Results)
                    </h3>
                    <button
                        type="button"
                        onClick={handleAddTestPoint}
                        className="btn btn-xs btn-outline btn-primary"
                    >
                        + Tambah Titik Uji
                    </button>
                </div>

                <div className="overflow-x-auto">
                    <table className="table table-xs text-xs border border-slate-200">
                        <thead>
                            <tr className="bg-slate-100 text-slate-700 text-center">
                                <th rowSpan={2}>Titik Uji (% Span)</th>
                                <th rowSpan={2}>Input Standar ({data.range_unit || 'bar'})</th>
                                <th rowSpan={2}>Output Teoritis (mA)</th>
                                <th colSpan={4} className="bg-amber-50 text-amber-900 border-l border-slate-200">
                                    DATA AS FOUND (SEBELUM KALIBRASI)
                                </th>
                                <th colSpan={4} className="bg-emerald-50 text-emerald-900 border-l border-slate-200">
                                    DATA AS LEFT (SETELAH KALIBRASI)
                                </th>
                            </tr>
                            <tr className="bg-slate-50 text-slate-600 text-center">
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
                            {data.test_points.map((tp, idx) => (
                                <tr key={idx} className="text-center">
                                    <td className="font-mono font-semibold">
                                        <input
                                            type="number"
                                            step="0.1"
                                            value={tp.span_percent ?? ''}
                                            onChange={(e) => {
                                                const v = e.target.value;
                                                const updated = data.test_points.map((p, i) =>
                                                    i === idx
                                                        ? {
                                                              ...p,
                                                              span_percent: v,
                                                              span_label: `${v}%`,
                                                              output_teoritis: (4 + (parseFloat(v || 0) / 100) * 16).toFixed(2),
                                                          }
                                                        : p
                                                );
                                                const computed = recomputeMetrics(updated, data.tolerance_percent, data.lrv, data.urv);
                                                setData((prev) => ({ ...prev, ...computed }));
                                            }}
                                            className="input input-bordered input-xs w-16 text-center font-mono"
                                        />
                                    </td>
                                    <td>
                                        <input
                                            type="text"
                                            value={tp.input_standard ?? ''}
                                            onChange={(e) => handleTestPointChange(idx, 'input_standard', e.target.value)}
                                            className="input input-bordered input-xs w-20 text-center font-mono"
                                        />
                                    </td>
                                    <td className="font-mono font-bold text-slate-700">
                                        {tp.output_teoritis}
                                    </td>

                                    {/* As Found */}
                                    <td className="border-l border-slate-200">
                                        <input
                                            type="number"
                                            step="0.001"
                                            value={tp.as_found_naik ?? ''}
                                            onChange={(e) => handleTestPointChange(idx, 'as_found_naik', e.target.value)}
                                            className="input input-bordered input-xs w-20 text-center font-mono"
                                        />
                                    </td>
                                    <td>
                                        <input
                                            type="number"
                                            step="0.001"
                                            value={tp.as_found_turun ?? ''}
                                            onChange={(e) => handleTestPointChange(idx, 'as_found_turun', e.target.value)}
                                            className="input input-bordered input-xs w-20 text-center font-mono"
                                        />
                                    </td>
                                    <td className="font-mono font-semibold">
                                        {tp.as_found_error !== '' ? `${tp.as_found_error}%` : '-'}
                                    </td>
                                    <td>
                                        {tp.as_found_status ? (
                                            <span
                                                className={`badge badge-xs font-bold ${
                                                    tp.as_found_status === 'PASS'
                                                        ? 'badge-success text-white'
                                                        : 'badge-error text-white'
                                                }`}
                                            >
                                                {tp.as_found_status}
                                            </span>
                                        ) : (
                                            '-'
                                        )}
                                    </td>

                                    {/* As Left */}
                                    <td className="border-l border-slate-200">
                                        <input
                                            type="number"
                                            step="0.001"
                                            value={tp.as_left_naik ?? ''}
                                            onChange={(e) => handleTestPointChange(idx, 'as_left_naik', e.target.value)}
                                            className="input input-bordered input-xs w-20 text-center font-mono"
                                        />
                                    </td>
                                    <td>
                                        <input
                                            type="number"
                                            step="0.001"
                                            value={tp.as_left_turun ?? ''}
                                            onChange={(e) => handleTestPointChange(idx, 'as_left_turun', e.target.value)}
                                            className="input input-bordered input-xs w-20 text-center font-mono"
                                        />
                                    </td>
                                    <td className="font-mono font-semibold">
                                        {tp.as_left_error !== '' ? `${tp.as_left_error}%` : '-'}
                                    </td>
                                    <td>
                                        {tp.as_left_status ? (
                                            <span
                                                className={`badge badge-xs font-bold ${
                                                    tp.as_left_status === 'PASS'
                                                        ? 'badge-success text-white'
                                                        : 'badge-error text-white'
                                                }`}
                                            >
                                                {tp.as_left_status}
                                            </span>
                                        ) : (
                                            '-'
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                {/* Summary Row */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs">
                    <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 flex items-center justify-between">
                        <div>
                            <span className="font-bold text-amber-900 block">
                                AS FOUND (AWAL) — Max Error: {data.max_error_as_found ? `${data.max_error_as_found}%` : '-'}
                            </span>
                        </div>
                        {data.status_as_found && (
                            <span
                                className={`badge badge-sm font-bold ${
                                    data.status_as_found === 'PASS'
                                        ? 'badge-success text-white'
                                        : 'badge-error text-white'
                                }`}
                            >
                                {data.status_as_found}
                            </span>
                        )}
                    </div>
                    <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 flex items-center justify-between">
                        <div>
                            <span className="font-bold text-emerald-900 block">
                                AS LEFT (AKHIR) — Max Error: {data.max_error_as_left ? `${data.max_error_as_left}%` : '-'}
                            </span>
                        </div>
                        {data.status_as_left && (
                            <span
                                className={`badge badge-sm font-bold ${
                                    data.status_as_left === 'PASS'
                                        ? 'badge-success text-white'
                                        : 'badge-error text-white'
                                }`}
                            >
                                {data.status_as_left}
                            </span>
                        )}
                    </div>
                </div>
            </div>

            {/* Live Chart Preview */}
            <CalibrationChart testPoints={data.test_points} tolerancePercent={data.tolerance_percent} />

            {/* 4. KESIMPULAN DAN CATATAN KALIBRASI */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 border-b border-slate-100 pb-2">
                    4. Kesimpulan dan Catatan Kalibrasi (Conclusion &amp; Notes)
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Status Kelayakan Alat
                        </label>
                        <select
                            value={data.suitability_status ?? 'Layak Pakai'}
                            onChange={(e) => setData('suitability_status', e.target.value)}
                            className="select select-bordered w-full"
                        >
                            <option value="Layak Pakai">Layak Pakai</option>
                            <option value="Layak Dengan Catatan">Layak Dengan Catatan</option>
                            <option value="Tidak Layak / Perlu Perbaikan">Tidak Layak / Perlu Perbaikan</option>
                        </select>
                    </div>
                    <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Tindakan Penyetelan (Adjustment)
                        </label>
                        <input
                            type="text"
                            value={data.adjustment_notes ?? ''}
                            onChange={(e) => setData('adjustment_notes', e.target.value)}
                            placeholder="e.g. Zero & Span Trim menggunakan HART Communicator"
                            className="input input-bordered input-sm w-full text-xs"
                        />
                    </div>
                </div>

                <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Catatan Kondisi &amp; Rekomendasi
                    </label>
                    <textarea
                        rows={2}
                        value={data.recommendation_notes ?? ''}
                        onChange={(e) => setData('recommendation_notes', e.target.value)}
                        placeholder="Catatan kondisi fisik sensor atau rekomendasi..."
                        className="textarea textarea-bordered text-xs w-full"
                    />
                </div>
            </div>

            {/* 5. PENGESAHAN OLEH TEKNISI */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 border-b border-slate-100 pb-2">
                    5. Dikalibrasi Oleh (Calibrator / Technician)
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Nama Lengkap
                        </label>
                        <input
                            type="text"
                            value={data.calibrator_name ?? ''}
                            onChange={(e) => setData('calibrator_name', e.target.value)}
                            className="input input-bordered input-sm w-full text-xs"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Jabatan / ID
                        </label>
                        <input
                            type="text"
                            value={data.calibrator_position ?? ''}
                            onChange={(e) => setData('calibrator_position', e.target.value)}
                            className="input input-bordered input-sm w-full text-xs"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Tanggal Pengesahan
                        </label>
                        <input
                            type="date"
                            value={data.calibrator_date ?? ''}
                            onChange={(e) => setData('calibrator_date', e.target.value)}
                            className="input input-bordered input-sm w-full font-mono text-xs"
                        />
                    </div>
                </div>
            </div>

            {Object.keys(errors).length > 0 && (
                <div className="alert alert-error text-xs py-2.5 rounded-xl text-white">
                    <span>Gagal menyimpan: {Object.values(errors)[0]}</span>
                </div>
            )}

            <div className="flex items-center justify-end gap-3">
                <Link
                    href={route('calibrations.index')}
                    className="btn btn-sm btn-ghost text-slate-600"
                >
                    Batal
                </Link>
                <button
                    type="submit"
                    disabled={processing}
                    className="btn btn-sm btn-primary text-white font-semibold px-6"
                >
                    {processing ? 'Menyimpan...' : isEdit ? 'Simpan Perubahan' : 'Simpan Lembar Kalibrasi'}
                </button>
            </div>
        </form>
    );
}
