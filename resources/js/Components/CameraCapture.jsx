import { useEffect, useRef, useState } from 'react';

export default function CameraCapture({
    label = 'Foto',
    optional = true,
    helperText = '',
    previewUrl = null,
    onCapture,
    onRemove,
    error = null,
}) {
    const videoRef = useRef(null);
    const canvasRef = useRef(null);
    const fileInputRef = useRef(null);
    const streamRef = useRef(null);

    const [isCameraOpen, setIsCameraOpen] = useState(false);
    const [facingMode, setFacingMode] = useState('environment');
    const [cameraError, setCameraError] = useState('');

    const stopStream = () => {
        if (streamRef.current) {
            streamRef.current.getTracks().forEach((track) => track.stop());
            streamRef.current = null;
        }
    };

    useEffect(() => {
        return () => stopStream();
    }, []);

    const startCamera = async (mode = facingMode) => {
        setCameraError('');
        stopStream();

        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            setCameraError('Browser tidak mendukung akses kamera langsung (pastikan HTTPS/localhost). Gunakan Unggah File.');
            return;
        }

        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: { ideal: mode } },
                audio: false,
            });
            streamRef.current = stream;
            setIsCameraOpen(true);

            requestAnimationFrame(() => {
                if (videoRef.current) {
                    videoRef.current.srcObject = stream;
                    videoRef.current.play().catch(() => {});
                }
            });
        } catch (err) {
            console.error('Camera error:', err);
            setCameraError('Gagal membuka kamera. Pastikan izin kamera diberikan atau gunakan Unggah File.');
            setIsCameraOpen(false);
        }
    };

    const handleCloseCamera = () => {
        stopStream();
        setIsCameraOpen(false);
    };

    const handleSwitchCamera = () => {
        const nextMode = facingMode === 'environment' ? 'user' : 'environment';
        setFacingMode(nextMode);
        startCamera(nextMode);
    };

    const handleCaptureFrame = () => {
        const video = videoRef.current;
        const canvas = canvasRef.current;
        if (!video || !canvas) return;

        const width = video.videoWidth || 1280;
        const height = video.videoHeight || 720;
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        ctx.drawImage(video, 0, 0, width, height);

        canvas.toBlob(
            (blob) => {
                if (!blob) return;
                const file = new File([blob], `capture_${Date.now()}.jpg`, {
                    type: 'image/jpeg',
                });
                const url = URL.createObjectURL(file);
                if (onCapture) {
                    onCapture(file, url);
                }
                handleCloseCamera();
            },
            'image/jpeg',
            0.85
        );
    };

    const handleFileUpload = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const url = URL.createObjectURL(file);
        if (onCapture) {
            onCapture(file, url);
        }
    };

    const handleClear = () => {
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
        if (onRemove) {
            onRemove();
        }
    };

    return (
        <div className="space-y-2">
            <div className="flex items-center justify-between">
                <label className="font-bold text-xs text-slate-700">
                    {label} {!optional && <span className="text-red-500">*</span>}
                </label>
                {optional && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 font-medium">
                        Opsional
                    </span>
                )}
            </div>

            {helperText && (
                <p className="text-[11px] text-slate-400">{helperText}</p>
            )}

            <div className="flex flex-wrap items-center gap-2">
                {!isCameraOpen ? (
                    <button
                        type="button"
                        onClick={() => startCamera(facingMode)}
                        className="btn btn-xs btn-primary text-white gap-1.5"
                    >
                        <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                        </svg>
                        <span>Buka Kamera</span>
                    </button>
                ) : (
                    <button
                        type="button"
                        onClick={handleCloseCamera}
                        className="btn btn-xs btn-ghost border border-slate-300 text-slate-600"
                    >
                        Tutup Kamera
                    </button>
                )}

                <label className="btn btn-xs btn-outline border-slate-300 text-slate-700 gap-1.5 cursor-pointer">
                    <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                    </svg>
                    <span>Unggah Foto</span>
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleFileUpload}
                        className="hidden"
                    />
                </label>
            </div>

            {cameraError && (
                <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                    {cameraError}
                </p>
            )}

            {/* Live In-Website Camera View */}
            {isCameraOpen && (
                <div className="rounded-xl overflow-hidden border border-slate-300 bg-black space-y-2 p-2">
                    <video
                        ref={videoRef}
                        autoPlay
                        playsInline
                        muted
                        className="w-full max-h-64 object-contain rounded-lg bg-slate-950"
                    />
                    <div className="flex items-center justify-between gap-2">
                        <button
                            type="button"
                            onClick={handleSwitchCamera}
                            className="btn btn-xs btn-ghost text-white hover:bg-white/10"
                        >
                            Putar Kamera
                        </button>
                        <button
                            type="button"
                            onClick={handleCaptureFrame}
                            className="btn btn-xs btn-success text-white font-semibold px-4"
                        >
                            Ambil Foto (Capture)
                        </button>
                    </div>
                </div>
            )}

            <canvas ref={canvasRef} className="hidden" />

            {/* Preview */}
            {previewUrl && (
                <div className="relative rounded-xl overflow-hidden border border-slate-200 h-36 bg-slate-900">
                    <img
                        src={previewUrl}
                        alt="Preview Foto"
                        className="w-full h-full object-contain"
                    />
                    <button
                        type="button"
                        onClick={handleClear}
                        className="btn btn-xs btn-circle btn-error text-white absolute top-2 right-2 shadow"
                        title="Hapus foto"
                    >
                        ✕
                    </button>
                </div>
            )}

            {error && (
                <span className="text-red-500 text-xs block">{error}</span>
            )}
        </div>
    );
}
