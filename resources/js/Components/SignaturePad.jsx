import { useEffect, useRef, useState } from 'react';

export default function SignaturePad({
    label = 'Tanda Tangan Digital',
    required = false,
    value = '',
    onChange,
    error = null,
}) {
    const canvasRef = useRef(null);
    const isDrawingRef = useRef(false);
    const [hasDrawn, setHasDrawn] = useState(Boolean(value));

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        if (value) {
            const img = new Image();
            img.onload = () => {
                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            };
            img.src = value;
            setHasDrawn(true);
        } else {
            setHasDrawn(false);
        }
    }, []);

    const getPoint = (e) => {
        const canvas = canvasRef.current;
        const rect = canvas.getBoundingClientRect();
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;
        return {
            x: (e.clientX - rect.left) * scaleX,
            y: (e.clientY - rect.top) * scaleY,
        };
    };

    const handlePointerDown = (e) => {
        e.preventDefault();
        const canvas = canvasRef.current;
        if (!canvas) return;
        canvas.setPointerCapture(e.pointerId);
        const ctx = canvas.getContext('2d');
        const { x, y } = getPoint(e);
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(x, y);
        isDrawingRef.current = true;
    };

    const handlePointerMove = (e) => {
        if (!isDrawingRef.current) return;
        e.preventDefault();
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        const { x, y } = getPoint(e);
        ctx.lineTo(x, y);
        ctx.stroke();
        if (!hasDrawn) setHasDrawn(true);
    };

    const handlePointerUp = (e) => {
        if (!isDrawingRef.current) return;
        e.preventDefault();
        isDrawingRef.current = false;
        const canvas = canvasRef.current;
        if (canvas && onChange) {
            onChange(canvas.toDataURL('image/png'));
        }
    };

    const handleClear = () => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        setHasDrawn(false);
        if (onChange) {
            onChange('');
        }
    };

    return (
        <div className="space-y-1.5">
            <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-700">
                    {label} {required && <span className="text-error">*</span>}
                </label>
                {hasDrawn && (
                    <button
                        type="button"
                        onClick={handleClear}
                        className="text-[11px] font-medium text-red-600 hover:underline"
                    >
                        Hapus / Ulangi TTD
                    </button>
                )}
            </div>

            <div className="relative rounded-xl border border-dashed border-slate-300 bg-white overflow-hidden">
                <canvas
                    ref={canvasRef}
                    width={460}
                    height={140}
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    onPointerCancel={handlePointerUp}
                    className="w-full h-32 touch-none cursor-crosshair block"
                />
                {!hasDrawn && (
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-[11px] text-slate-400">
                        Tanda tangan di sini (mouse / sentuh layar)
                    </div>
                )}
            </div>

            {error && <span className="text-error text-xs block">{error}</span>}
        </div>
    );
}
