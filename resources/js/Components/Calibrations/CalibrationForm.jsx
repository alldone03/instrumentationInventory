import CameraCapture from '@/Components/CameraCapture';
import CreatableSelect from '@/Components/CreatableSelect';
import QrCodeWithLogo from '@/Components/QrCodeWithLogo';
import CalibrationChart from './CalibrationChart';
import { Link, useForm } from '@inertiajs/react';
import axios from 'axios';
import { useEffect, useState } from 'react';

const DRAFT_STORAGE_KEY = 'sensor_calibration_draft_v2';

const DEFAULT_REFERENCE_STANDARDS = [{ name: '' }];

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
    issue_date: calibration?.issue_date ?? new Date().toISOString().slice(0, 10),
    tag_number: calibration?.tag_number ?? '',
    location: calibration?.location ?? '',
    lrv: calibration?.lrv ?? '0',
    urv: calibration?.urv ?? '10',
    range_unit: calibration?.range_unit ?? 'bar',
    manufacturer: calibration?.manufacturer ?? '',
    model_type: calibration?.model_type ?? '',
    output_signal: calibration?.output_signal ?? '4-20 mA',
    calibration_date: calibration?.calibration_date ?? new Date().toISOString().slice(0, 10),
    tolerance_percent: calibration?.tolerance_percent ?? 0.5,
    uut_photo: null,
    remove_uut_photo: false,
    reference_standards:
        Array.isArray(calibration?.reference_standards) && calibration.reference_standards.length > 0
            ? calibration.reference_standards.map((r) => ({ name: r?.name ?? '' }))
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
    calibrator_signature: calibration?.calibrator_signature ?? '',
    approver_name: calibration?.approver_name ?? '',
    approver_position: calibration?.approver_position ?? 'Supervisor / Engineer',
    approver_date: calibration?.approver_date ?? new Date().toISOString().slice(0, 10),
    approver_signature: calibration?.approver_signature ?? '',
});

const toSelectOptions = (list = []) =>
    list.map((v) =>
        typeof v === 'string'
            ? { value: v, label: v }
            : {
                  value: v.name,
                  label: v.name,
                  position: v.position || '',
                  signature_url: v.signature_url || '',
              }
    );

export default function CalibrationForm({
    calibration = null,
    user = null,
    isEdit = false,
    enableDraft = false,
    calibratorOptions = [],
    supervisorOptions = [],
    referenceStandardOptions = [],
    locationOptions = [],
    manufacturerOptions = [],
    modelOptions = [],
}) {
    const [lastDraftSavedAt, setLastDraftSavedAt] = useState(null);
    const [hasRestoredDraft, setHasRestoredDraft] = useState(false);
    const [uutPhotoPreview, setUutPhotoPreview] = useState(calibration?.uut_photo_url || null);
    const [clientError, setClientError] = useState('');
    const [uploadingRole, setUploadingRole] = useState(null);
    const [sigUploadError, setSigUploadError] = useState({ calibrator: '', supervisor: '' });

    // Dynamic creatable option lists
    const [calibratorList, setCalibratorList] = useState(() => toSelectOptions(calibratorOptions));
    const [supervisorList, setSupervisorList] = useState(() => toSelectOptions(supervisorOptions));
    const [refStdList, setRefStdList] = useState(() => toSelectOptions(referenceStandardOptions));
    const [locList, setLocList] = useState(() => toSelectOptions(locationOptions));
    const [mfgList, setMfgList] = useState(() => toSelectOptions(manufacturerOptions));
    const [mdlList, setMdlList] = useState(() => toSelectOptions(modelOptions));

    const getInitialData = () => {
        if (!isEdit && enableDraft) {
            try {
                const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
                if (raw) {
                    const parsed = JSON.parse(raw);
                    if (parsed && typeof parsed === 'object') {
                        return { ...buildInitialState(null, user?.name || ''), ...parsed, uut_photo: null };
                    }
                }
            } catch (e) {
                console.error('Failed to restore calibration draft', e);
            }
        }
        return buildInitialState(calibration, user?.name || '');
    };

    const { data, setData, post, processing, errors } = useForm(getInitialData());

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

    // Auto-save draft ke localStorage (exclude File uut_photo)
    useEffect(() => {
        if (!enableDraft || isEdit) return;
        try {
            const { uut_photo, ...serializable } = data;
            localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(serializable));
            setLastDraftSavedAt(
                new Date().toLocaleTimeString('id-ID', {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                })
            );
        } catch (e) {
            console.error('Failed to save calibration draft', e);
        }
    }, [data, enableDraft, isEdit]);

    const persistPersonnelOption = (roleType, name, position = '') => {
        axios
            .post(route('calibrations.personnel.store'), {
                role_type: roleType,
                name,
                position,
            })
            .catch((err) => console.error('Failed to save personnel', err));
    };

    const handleUploadPersonnelSignature = async (roleType, file) => {
        if (!file) return;
        const personName = (roleType === 'calibrator' ? data.calibrator_name : data.approver_name || '').trim();
        const personPos = (roleType === 'calibrator' ? data.calibrator_position : data.approver_position || '').trim();

        if (!personName) {
            setSigUploadError((prev) => ({
                ...prev,
                [roleType]: 'Pilih atau ketik Nama Lengkap terlebih dahulu sebelum upload TTD.',
            }));
            return;
        }

        setSigUploadError((prev) => ({ ...prev, [roleType]: '' }));
        setUploadingRole(roleType);

        try {
            const formData = new FormData();
            formData.append('role_type', roleType);
            formData.append('name', personName);
            if (personPos) formData.append('position', personPos);
            formData.append('signature', file);

            const res = await axios.post(route('calibrations.personnel.store'), formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });

            const saved = res.data?.personnel;
            if (saved?.signature_url) {
                const updatedEntry = {
                    value: saved.name,
                    label: saved.name,
                    position: saved.position || personPos,
                    signature_url: saved.signature_url,
                };
                if (roleType === 'calibrator') {
                    setCalibratorList((prev) => {
                        const exists = prev.some((p) => p.label.toLowerCase() === saved.name.toLowerCase());
                        return exists
                            ? prev.map((p) => (p.label.toLowerCase() === saved.name.toLowerCase() ? updatedEntry : p))
                            : [...prev, updatedEntry];
                    });
                    setData('calibrator_signature', saved.signature_url);
                } else {
                    setSupervisorList((prev) => {
                        const exists = prev.some((p) => p.label.toLowerCase() === saved.name.toLowerCase());
                        return exists
                            ? prev.map((p) => (p.label.toLowerCase() === saved.name.toLowerCase() ? updatedEntry : p))
                            : [...prev, updatedEntry];
                    });
                    setData('approver_signature', saved.signature_url);
                }
            }
        } catch (err) {
            console.error('Failed to upload signature', err);
            setSigUploadError((prev) => ({
                ...prev,
                [roleType]: 'Gagal mengunggah gambar TTD (pastikan format PNG/JPG maksimal 5 MB).',
            }));
        } finally {
            setUploadingRole(null);
        }
    };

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
        setData('test_points', [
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
        ]);
    };

    const handleReferenceNameChange = (index, nameValue) => {
        const updated = data.reference_standards.map((refItem, idx) =>
            idx === index ? { ...refItem, name: nameValue } : refItem
        );
        setData('reference_standards', updated);
    };

    const handleClearDraft = () => {
        if (confirm('Hapus draft tersimpan di browser dan reset form?')) {
            localStorage.removeItem(DRAFT_STORAGE_KEY);
            setHasRestoredDraft(false);
            setUutPhotoPreview(null);
            setData(buildInitialState(null, user?.name || ''));
        }
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        setClientError('');

        if (!data.calibrator_name || !data.calibrator_name.trim()) {
            setClientError('Nama Calibrator / Technician wajib dipilih atau diisi.');
            return;
        }
        if (!isEdit && !data.calibrator_signature) {
            setClientError('TTD Calibrator wajib diunggah terlebih dahulu.');
            return;
        }

        if (isEdit) {
            post(route('calibrations.update', calibration.id), {
                forceFormData: true,
            });
        } else {
            post(route('calibrations.store'), {
                forceFormData: true,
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

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                            No. Dokumen (Otomatis)
                        </label>
                        <input
                            type="text"
                            readOnly
                            value={data.document_number || 'Otomatis dibuat saat disimpan'}
                            className="input input-bordered input-sm w-full font-mono text-xs bg-slate-100 text-slate-600"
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

            {/* 1. IDENTITAS PERALATAN (UUT) + FOTO UUT DI SEBELAH KANAN */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 border-b border-slate-100 pb-2">
                    1. Identitas Peralatan (Unit Under Test - UUT)
                </h3>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                    {/* Left: UUT Fields */}
                    <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                Tag Number <span className="text-error">*</span>
                            </label>
                            <input
                                type="text"
                                required
                                value={data.tag_number ?? ''}
                                onChange={(e) => setData('tag_number', e.target.value)}
                                placeholder="e.g. PT-105"
                                className="input input-bordered input-sm w-full font-mono text-xs"
                            />
                            {errors.tag_number && (
                                <span className="text-error text-xs">{errors.tag_number}</span>
                            )}
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                Lokasi / Area Pemasangan
                            </label>
                            <CreatableSelect
                                options={locList}
                                value={data.location ? { value: data.location, label: data.location } : null}
                                onChange={(opt) => setData('location', opt ? opt.label : '')}
                                onCreateOption={(newOpt) => {
                                    setLocList((prev) => [...prev, { value: newOpt.label, label: newOpt.label }]);
                                    setData('location', newOpt.label);
                                }}
                                placeholder="Pilih atau ketik lokasi..."
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                Pabrikan / Merk
                            </label>
                            <CreatableSelect
                                options={mfgList}
                                value={data.manufacturer ? { value: data.manufacturer, label: data.manufacturer } : null}
                                onChange={(opt) => setData('manufacturer', opt ? opt.label : '')}
                                onCreateOption={(newOpt) => {
                                    setMfgList((prev) => [...prev, { value: newOpt.label, label: newOpt.label }]);
                                    setData('manufacturer', newOpt.label);
                                }}
                                placeholder="Pilih atau ketik merk..."
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                Model / Tipe
                            </label>
                            <CreatableSelect
                                options={mdlList}
                                value={data.model_type ? { value: data.model_type, label: data.model_type } : null}
                                onChange={(opt) => setData('model_type', opt ? opt.label : '')}
                                onCreateOption={(newOpt) => {
                                    setMdlList((prev) => [...prev, { value: newOpt.label, label: newOpt.label }]);
                                    setData('model_type', newOpt.label);
                                }}
                                placeholder="Pilih atau ketik model..."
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
                    </div>

                    {/* Right: Foto Peralatan / UUT (di sebelah kanan Tag Number, Lokasi, Pabrikan) */}
                    <div className="lg:col-span-4 bg-slate-50/80 p-3.5 rounded-xl border border-slate-200">
                        <CameraCapture
                            label="Foto Peralatan / Unit Under Test (UUT)"
                            optional={true}
                            helperText="Ambil foto langsung dari kamera di website atau unggah foto sensor/nameplate."
                            previewUrl={uutPhotoPreview}
                            onCapture={(file, url) => {
                                setData((prev) => ({ ...prev, uut_photo: file, remove_uut_photo: false }));
                                setUutPhotoPreview(url);
                            }}
                            onRemove={() => {
                                setData((prev) => ({ ...prev, uut_photo: null, remove_uut_photo: true }));
                                setUutPhotoPreview(null);
                            }}
                            error={errors.uut_photo}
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
                                { name: '' },
                            ])
                        }
                        className="btn btn-xs btn-outline btn-primary"
                    >
                        + Tambah Baris
                    </button>
                </div>

                <div className="space-y-2.5">
                    {data.reference_standards.map((refItem, idx) => (
                        <div key={idx} className="flex items-center gap-2.5">
                            <span className="w-6 text-center font-mono text-xs font-bold text-slate-500 shrink-0">
                                {idx + 1}.
                            </span>
                            <div className="flex-1">
                                <CreatableSelect
                                    options={refStdList}
                                    value={refItem.name ? { value: refItem.name, label: refItem.name } : null}
                                    onChange={(opt) => handleReferenceNameChange(idx, opt ? opt.label : '')}
                                    onCreateOption={(newOpt) => {
                                        setRefStdList((prev) => [...prev, { value: newOpt.label, label: newOpt.label }]);
                                        handleReferenceNameChange(idx, newOpt.label);
                                    }}
                                    placeholder={`Pilih atau ketik Nama Peralatan Standar / Kalibrator #${idx + 1}...`}
                                />
                            </div>
                            {data.reference_standards.length > 1 && (
                                <button
                                    type="button"
                                    onClick={() =>
                                        setData(
                                            'reference_standards',
                                            data.reference_standards.filter((_, i) => i !== idx)
                                        )
                                    }
                                    className="btn btn-xs btn-ghost text-error"
                                    title="Hapus baris"
                                >
                                    ✕
                                </button>
                            )}
                        </div>
                    ))}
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
                        <span className="font-bold text-amber-900">
                            AS FOUND (AWAL) — Max Error: {data.max_error_as_found ? `${data.max_error_as_found}%` : '-'}
                        </span>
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
                        <span className="font-bold text-emerald-900">
                            AS LEFT (AKHIR) — Max Error: {data.max_error_as_left ? `${data.max_error_as_left}%` : '-'}
                        </span>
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

            {/* Grafik Hasil Kalibrasi */}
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

            {/* 5. PENGESAHAN DAN OTORISASI (CALIBRATOR & SUPERVISOR + TTD DIGITAL) */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 border-b border-slate-100 pb-2">
                    5. Pengesahan dan Otorisasi (Verification &amp; Approval)
                </h3>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                    {/* Calibrator / Technician */}
                    <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3">
                        <div className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                            Dikalibrasi Oleh (Calibrator / Technician)
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                Nama Lengkap <span className="text-error">*</span>
                            </label>
                            <CreatableSelect
                                options={calibratorList}
                                value={
                                    data.calibrator_name
                                        ? { value: data.calibrator_name, label: data.calibrator_name }
                                        : null
                                }
                                onChange={(opt) => {
                                    if (!opt) {
                                        setData((prev) => ({
                                            ...prev,
                                            calibrator_name: '',
                                            calibrator_signature: '',
                                        }));
                                        return;
                                    }
                                    const found = calibratorList.find((c) => c.label === opt.label);
                                    setData((prev) => ({
                                        ...prev,
                                        calibrator_name: opt.label,
                                        calibrator_position: found?.position || prev.calibrator_position,
                                        calibrator_signature: found?.signature_url || '',
                                    }));
                                }}
                                onCreateOption={(newOpt) => {
                                    const entry = {
                                        value: newOpt.label,
                                        label: newOpt.label,
                                        position: data.calibrator_position || '',
                                        signature_url: '',
                                    };
                                    setCalibratorList((prev) => [...prev, entry]);
                                    setData((prev) => ({
                                        ...prev,
                                        calibrator_name: newOpt.label,
                                        calibrator_signature: '',
                                    }));
                                    persistPersonnelOption('calibrator', newOpt.label, data.calibrator_position);
                                }}
                                placeholder="Pilih atau tambah nama calibrator..."
                            />
                            {errors.calibrator_name && (
                                <span className="text-error text-xs">{errors.calibrator_name}</span>
                            )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 mb-1">
                                    Jabatan / ID
                                </label>
                                <input
                                    type="text"
                                    value={data.calibrator_position ?? ''}
                                    onChange={(e) => setData('calibrator_position', e.target.value)}
                                    className="input input-bordered input-sm w-full text-xs bg-white"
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
                                    className="input input-bordered input-sm w-full font-mono text-xs bg-white"
                                />
                            </div>
                        </div>

                        {/* Upload TTD & Auto QR Code (Calibrator) */}
                        <div className="pt-2 border-t border-slate-200 space-y-2">
                            <div className="flex items-center justify-between">
                                <label className="text-xs font-semibold text-slate-700">
                                    Upload Gambar TTD (Milik {data.calibrator_name || 'Nama Lengkap'}){' '}
                                    {!isEdit && <span className="text-error">*</span>}
                                </label>
                                {uploadingRole === 'calibrator' && (
                                    <span className="text-[11px] text-primary font-medium flex items-center gap-1">
                                        <span className="loading loading-spinner loading-xs" /> Mengunggah...
                                    </span>
                                )}
                            </div>
                            <input
                                type="file"
                                accept="image/*"
                                onChange={(e) => handleUploadPersonnelSignature('calibrator', e.target.files?.[0])}
                                className="file-input file-input-bordered file-input-xs w-full bg-white text-xs"
                            />
                            {(sigUploadError.calibrator || errors.calibrator_signature) && (
                                <span className="text-error text-xs block">
                                    {sigUploadError.calibrator || errors.calibrator_signature}
                                </span>
                            )}

                            {data.calibrator_signature && (
                                <div className="flex items-center gap-3 p-2.5 rounded-xl bg-white border border-slate-200">
                                    <QrCodeWithLogo
                                        url={data.calibrator_signature}
                                        size={92}
                                        title="Scan atau klik QR untuk melihat gambar TTD Calibrator"
                                    />
                                    <div className="text-[11px] space-y-1 min-w-0 flex-1">
                                        <div className="font-bold text-emerald-700">
                                            QR Code TTD Tersimpan
                                        </div>
                                        <p className="text-slate-500 leading-snug">
                                            TTD tersimpan otomatis untuk <b>{data.calibrator_name}</b>. Scan QR atau klik link di bawah untuk melihat gambar TTD.
                                        </p>
                                        <a
                                            href={data.calibrator_signature}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="text-primary font-semibold hover:underline inline-block"
                                        >
                                            Lihat Gambar TTD ↗
                                        </a>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Supervisor / Engineer */}
                    <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3">
                        <div className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                            Diperiksa &amp; Disetujui Oleh (Supervisor / Engineer)
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                Nama Lengkap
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
                                    persistPersonnelOption('supervisor', newOpt.label, data.approver_position);
                                }}
                                placeholder="Pilih atau tambah nama supervisor..."
                            />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 mb-1">
                                    Jabatan / ID
                                </label>
                                <input
                                    type="text"
                                    value={data.approver_position ?? ''}
                                    onChange={(e) => setData('approver_position', e.target.value)}
                                    className="input input-bordered input-sm w-full text-xs bg-white"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 mb-1">
                                    Tanggal Pengesahan
                                </label>
                                <input
                                    type="date"
                                    value={data.approver_date ?? ''}
                                    onChange={(e) => setData('approver_date', e.target.value)}
                                    className="input input-bordered input-sm w-full font-mono text-xs bg-white"
                                />
                            </div>
                        </div>

                        {/* Upload TTD & Auto QR Code (Supervisor) */}
                        <div className="pt-2 border-t border-slate-200 space-y-2">
                            <div className="flex items-center justify-between">
                                <label className="text-xs font-semibold text-slate-700">
                                    Upload Gambar TTD (Milik {data.approver_name || 'Supervisor'})
                                </label>
                                {uploadingRole === 'supervisor' && (
                                    <span className="text-[11px] text-primary font-medium flex items-center gap-1">
                                        <span className="loading loading-spinner loading-xs" /> Mengunggah...
                                    </span>
                                )}
                            </div>
                            <input
                                type="file"
                                accept="image/*"
                                onChange={(e) => handleUploadPersonnelSignature('supervisor', e.target.files?.[0])}
                                className="file-input file-input-bordered file-input-xs w-full bg-white text-xs"
                            />
                            {(sigUploadError.supervisor || errors.approver_signature) && (
                                <span className="text-error text-xs block">
                                    {sigUploadError.supervisor || errors.approver_signature}
                                </span>
                            )}

                            {data.approver_signature && (
                                <div className="flex items-center gap-3 p-2.5 rounded-xl bg-white border border-slate-200">
                                    <QrCodeWithLogo
                                        url={data.approver_signature}
                                        size={92}
                                        title="Scan atau klik QR untuk melihat gambar TTD Supervisor"
                                    />
                                    <div className="text-[11px] space-y-1 min-w-0 flex-1">
                                        <div className="font-bold text-emerald-700">
                                            QR Code TTD Tersimpan
                                        </div>
                                        <p className="text-slate-500 leading-snug">
                                            TTD tersimpan otomatis untuk <b>{data.approver_name}</b>. Scan QR atau klik link di bawah untuk melihat gambar TTD.
                                        </p>
                                        <a
                                            href={data.approver_signature}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="text-primary font-semibold hover:underline inline-block"
                                        >
                                            Lihat Gambar TTD ↗
                                        </a>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {(clientError || Object.keys(errors).length > 0) && (
                <div className="alert alert-error text-xs py-2.5 rounded-xl text-white">
                    <span>Gagal menyimpan: {clientError || Object.values(errors)[0]}</span>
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
