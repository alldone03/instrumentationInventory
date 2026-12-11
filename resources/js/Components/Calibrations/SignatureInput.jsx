import QrCodeWithLogo from '@/Components/QrCodeWithLogo';
import axios from 'axios';
import { useEffect, useState } from 'react';

const isExternalLink = (url) =>
    typeof url === 'string' &&
    (url.startsWith('http://') || url.startsWith('https://')) &&
    !url.includes('/storage/signatures/');

export default function SignatureInput({
    roleType,
    personName = '',
    personPosition = '',
    value = '',
    required = false,
    externalError = '',
    compact = false,
    onSaved,
}) {
    const [mode, setMode] = useState(() => (isExternalLink(value) ? 'link' : 'upload'));
    const [linkInput, setLinkInput] = useState(() => (isExternalLink(value) ? value : ''));
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [savedNotice, setSavedNotice] = useState('');

    useEffect(() => {
        if (isExternalLink(value)) {
            setLinkInput(value);
            setMode('link');
        } else {
            setLinkInput('');
        }
        setError('');
        setSavedNotice('');
    }, [value, personName]);

    const cleanName = (personName || '').trim();
    const roleLabel = roleType === 'calibrator' ? 'Calibrator' : 'Supervisor';

    const handleFileUpload = async (file) => {
        if (!file) return;
        if (!cleanName) {
            setError(`Pilih atau ketik Nama Lengkap ${roleLabel} terlebih dahulu sebelum upload TTD.`);
            return;
        }
        setError('');
        setSavedNotice('');
        setSaving(true);
        try {
            const formData = new FormData();
            formData.append('role_type', roleType);
            formData.append('name', cleanName);
            if (personPosition) formData.append('position', personPosition);
            formData.append('signature', file);

            const res = await axios.post(route('calibrations.personnel.store'), formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });
            const saved = res.data?.personnel;
            if (saved?.signature_url) {
                onSaved?.(saved);
                setSavedNotice('Gambar TTD berhasil disimpan.');
            }
        } catch (err) {
            console.error('Failed to upload signature', err);
            const msg = err?.response?.data?.message || 'Gagal mengunggah gambar TTD (pastikan PNG/JPG maks 5 MB).';
            setError(msg);
        } finally {
            setSaving(false);
        }
    };

    const handleSaveLink = async () => {
        const trimmedUrl = (linkInput || '').trim();
        if (!cleanName) {
            setError(`Pilih atau ketik Nama Lengkap ${roleLabel} terlebih dahulu sebelum menyimpan link TTD.`);
            return;
        }
        if (!trimmedUrl) {
            setError('Masukkan URL link TTD terlebih dahulu (contoh: link Google Drive).');
            return;
        }
        if (!/^https?:\/\/.+/i.test(trimmedUrl)) {
            setError('Format link harus diawali dengan https:// atau http://');
            return;
        }

        setError('');
        setSavedNotice('');
        setSaving(true);
        try {
            const res = await axios.post(route('calibrations.personnel.store'), {
                role_type: roleType,
                name: cleanName,
                position: personPosition || '',
                signature_url: trimmedUrl,
            });
            const saved = res.data?.personnel;
            if (saved?.signature_url) {
                onSaved?.(saved);
                setSavedNotice('Link TTD berhasil disimpan.');
            }
        } catch (err) {
            console.error('Failed to save signature link', err);
            const msg = err?.response?.data?.message || 'Gagal menyimpan link TTD. Periksa kembali URL yang dimasukkan.';
            setError(msg);
        } finally {
            setSaving(false);
        }
    };

    const activeError = error || externalError;
    const isExtValue = isExternalLink(value);

    return (
        <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <label className={`${compact ? 'text-[11px]' : 'text-xs'} font-semibold text-slate-700`}>
                    TTD Digital (Milik {cleanName || roleLabel}){' '}
                    {required && <span className="text-error">*</span>}
                </label>

                <div className="inline-flex rounded-lg bg-slate-200/80 p-0.5">
                    <button
                        type="button"
                        onClick={() => {
                            setMode('upload');
                            setError('');
                        }}
                        className={`px-2 py-0.5 rounded-md text-[10px] font-semibold transition-colors ${
                            mode === 'upload'
                                ? 'bg-white text-slate-900 shadow-sm'
                                : 'text-slate-600 hover:text-slate-900'
                        }`}
                    >
                        Upload Gambar
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            setMode('link');
                            setError('');
                        }}
                        className={`px-2 py-0.5 rounded-md text-[10px] font-semibold transition-colors ${
                            mode === 'link'
                                ? 'bg-white text-slate-900 shadow-sm'
                                : 'text-slate-600 hover:text-slate-900'
                        }`}
                    >
                        Link URL (GDrive)
                    </button>
                </div>
            </div>

            {mode === 'upload' ? (
                <div className="flex items-center gap-2">
                    <input
                        type="file"
                        accept="image/*"
                        disabled={saving}
                        onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) handleFileUpload(f);
                            e.target.value = '';
                        }}
                        className="file-input file-input-bordered file-input-xs w-full bg-white text-xs"
                    />
                    {saving && <span className="loading loading-spinner loading-xs text-primary shrink-0" />}
                </div>
            ) : (
                <div className="flex items-center gap-1.5">
                    <input
                        type="url"
                        value={linkInput}
                        disabled={saving}
                        onChange={(e) => setLinkInput(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                                e.preventDefault();
                                handleSaveLink();
                            }
                        }}
                        placeholder="https://drive.google.com/file/d/.../view"
                        className="input input-bordered input-xs flex-1 bg-white text-xs"
                    />
                    <button
                        type="button"
                        disabled={saving}
                        onClick={handleSaveLink}
                        className="btn btn-xs btn-primary text-white font-semibold shrink-0"
                    >
                        {saving ? (
                            <span className="loading loading-spinner loading-xs" />
                        ) : (
                            'Simpan Link'
                        )}
                    </button>
                </div>
            )}

            {activeError && <span className="text-error text-[11px] block">{activeError}</span>}
            {savedNotice && !activeError && (
                <span className="text-emerald-700 text-[11px] font-medium block">{savedNotice}</span>
            )}

            {value && (
                <div
                    className={`flex items-center ${
                        compact ? 'gap-2.5 p-2 rounded-lg' : 'gap-3 p-2.5 rounded-xl'
                    } bg-white border border-slate-200`}
                >
                    <QrCodeWithLogo
                        url={value}
                        size={compact ? 72 : 92}
                        title={`Scan atau klik QR untuk membuka TTD ${roleLabel}`}
                    />
                    <div className={`${compact ? 'text-[10px]' : 'text-[11px]'} space-y-1 min-w-0 flex-1`}>
                        <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-bold text-emerald-700">
                                {compact ? 'QR TTD Siap' : 'QR Code TTD Tersimpan'}
                            </span>
                            <span className="badge badge-xs badge-ghost text-[9px] font-semibold">
                                {isExtValue ? 'Link URL' : 'Gambar Upload'}
                            </span>
                        </div>
                        {!compact && (
                            <p className="text-slate-500 leading-snug">
                                TTD tersimpan otomatis untuk <b>{cleanName || roleLabel}</b>. Scan QR atau klik link di bawah untuk membuka TTD.
                            </p>
                        )}
                        {isExtValue && (
                            <div className="text-[10px] text-slate-400 truncate font-mono" title={value}>
                                {value}
                            </div>
                        )}
                        <a
                            href={value}
                            target="_blank"
                            rel="noreferrer"
                            className="text-primary font-semibold hover:underline inline-block"
                        >
                            {isExtValue ? 'Buka Link TTD ↗' : 'Lihat Gambar TTD ↗'}
                        </a>
                    </div>
                </div>
            )}
        </div>
    );
}
