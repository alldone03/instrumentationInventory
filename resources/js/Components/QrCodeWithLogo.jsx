import QRCode from 'qrcode';
import { useEffect, useState } from 'react';

export default function QrCodeWithLogo({
    url,
    size = 112,
    logoSrc = '/images/logo.png',
    className = '',
    title = 'Scan QR untuk melihat gambar TTD',
}) {
    const [qrDataUrl, setQrDataUrl] = useState('');

    useEffect(() => {
        if (!url) {
            setQrDataUrl('');
            return;
        }

        let cancelled = false;
        const canvas = document.createElement('canvas');
        const renderSize = size * 2;

        QRCode.toCanvas(
            canvas,
            url,
            {
                width: renderSize,
                margin: 1,
                errorCorrectionLevel: 'H',
                color: {
                    dark: '#0f172a',
                    light: '#ffffff',
                },
            },
            (err) => {
                if (err || cancelled) return;

                const ctx = canvas.getContext('2d');
                const logo = new Image();
                logo.crossOrigin = 'anonymous';
                logo.onload = () => {
                    if (cancelled) return;
                    const logoBoxSize = Math.round(renderSize * 0.25);
                    const boxX = Math.round((renderSize - logoBoxSize) / 2);
                    const boxY = Math.round((renderSize - logoBoxSize) / 2);
                    const pad = 4;

                    // Draw white rounded background badge behind logo
                    ctx.fillStyle = '#ffffff';
                    ctx.beginPath();
                    const r = 8;
                    const rx = boxX - pad;
                    const ry = boxY - pad;
                    const rw = logoBoxSize + pad * 2;
                    const rh = logoBoxSize + pad * 2;
                    ctx.moveTo(rx + r, ry);
                    ctx.lineTo(rx + rw - r, ry);
                    ctx.quadraticCurveTo(rx + rw, ry, rx + rw, ry + r);
                    ctx.lineTo(rx + rw, ry + rh - r);
                    ctx.quadraticCurveTo(rx + rw, ry + rh, rx + rw - r, ry + rh);
                    ctx.lineTo(rx + r, ry + rh);
                    ctx.quadraticCurveTo(rx, ry + rh, rx, ry + rh - r);
                    ctx.lineTo(rx, ry + r);
                    ctx.quadraticCurveTo(rx, ry, rx + r, ry);
                    ctx.closePath();
                    ctx.fill();

                    ctx.drawImage(logo, boxX, boxY, logoBoxSize, logoBoxSize);
                    setQrDataUrl(canvas.toDataURL('image/png'));
                };
                logo.onerror = () => {
                    if (!cancelled) {
                        setQrDataUrl(canvas.toDataURL('image/png'));
                    }
                };
                logo.src = logoSrc;
            }
        );

        return () => {
            cancelled = true;
        };
    }, [url, size, logoSrc]);

    if (!url || !qrDataUrl) return null;

    return (
        <a
            href={url}
            target="_blank"
            rel="noreferrer"
            title={title}
            className={`inline-block rounded-lg border border-slate-200 bg-white p-1 shadow-xs hover:shadow-md transition ${className}`}
        >
            <img
                src={qrDataUrl}
                alt="QR TTD Digital"
                style={{ width: size, height: size }}
                className="block"
            />
        </a>
    );
}
