import { useState } from 'react';

export default function CalibrationChart({ testPoints = [], tolerancePercent = 0.5 }) {
    const tol = Number(tolerancePercent) || 0.5;
    const [hoveredCurveIdx, setHoveredCurveIdx] = useState(null);
    const [hoveredErrIdx, setHoveredErrIdx] = useState(null);

    const points = (testPoints || [])
        .map((tp, idx) => ({
            label: tp.span_label || `${tp.span_percent ?? idx * 25}%`,
            span: Number(tp.span_percent ?? idx * 25),
            inputStd: tp.input_standard ?? '-',
            ideal: parseFloat(tp.output_teoritis),
            afNaik: parseFloat(tp.as_found_naik),
            afTurun: parseFloat(tp.as_found_turun),
            alNaik: parseFloat(tp.as_left_naik),
            alTurun: parseFloat(tp.as_left_turun),
            afError: parseFloat(tp.as_found_error),
            alError: parseFloat(tp.as_left_error),
            afStatus: tp.as_found_status || '',
            alStatus: tp.as_left_status || '',
        }))
        .filter((p) => !isNaN(p.span));

    if (points.length === 0) {
        return null;
    }

    const w = 440;
    const h = 220;
    const pad = { top: 18, right: 18, bottom: 32, left: 42 };
    const plotW = w - pad.left - pad.right;
    const plotH = h - pad.top - pad.bottom;

    const xForSpan = (span) => pad.left + (Math.min(100, Math.max(0, span)) / 100) * plotW;
    const yForMa = (ma) => pad.top + ((20 - Math.min(21, Math.max(3, ma))) / 17) * plotH;

    const buildPath = (key) => {
        const valid = points.filter((p) => !isNaN(p[key]));
        if (valid.length === 0) return '';
        return valid
            .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xForSpan(p.span).toFixed(1)} ${yForMa(p[key]).toFixed(1)}`)
            .join(' ');
    };

    const maxErr = Math.max(
        tol * 1.5,
        0.5,
        ...points.map((p) => Math.max(isNaN(p.afError) ? 0 : p.afError, isNaN(p.alError) ? 0 : p.alError))
    );
    const yForErr = (err) => pad.top + ((maxErr - Math.min(maxErr, Math.max(0, err))) / maxErr) * plotH;
    const tolY = yForErr(tol);

    const fmt = (val, suffix = '') => (isNaN(val) ? '-' : `${val}${suffix}`);
    const hoveredCurvePoint = hoveredCurveIdx !== null ? points[hoveredCurveIdx] : null;
    const hoveredErrPoint = hoveredErrIdx !== null ? points[hoveredErrIdx] : null;

    return (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4 print:p-2 print:rounded-md print:space-y-1.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3 print:pb-1">
                <div>
                    <h3 className="text-sm font-bold text-slate-800 print:text-[10px]">
                        Grafik Hasil Kalibrasi
                    </h3>
                    <p className="text-[11px] text-slate-500 print:hidden">
                        Arahkan kursor ke titik grafik untuk melihat detail nilai kalibrasi (±{tol.toFixed(2)}% toleransi)
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-[11px] print:text-[9px]">
                    <span className="inline-flex items-center gap-1">
                        <span className="w-3 h-0.5 bg-slate-400 inline-block" /> Teoritis
                    </span>
                    <span className="inline-flex items-center gap-1">
                        <span className="w-3 h-0.5 bg-amber-500 inline-block" /> As Found
                    </span>
                    <span className="inline-flex items-center gap-1">
                        <span className="w-3 h-0.5 bg-emerald-600 inline-block" /> As Left
                    </span>
                    <span className="inline-flex items-center gap-1">
                        <span className="w-3 h-0.5 border-t-2 border-dashed border-red-500 inline-block" /> Toleransi
                    </span>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 print:grid-cols-2 gap-4 print:gap-2">
                {/* Chart 1: Kurva Kalibrasi */}
                <div className="relative bg-slate-50/70 rounded-xl border border-slate-200 p-3">
                    <div className="text-xs font-semibold text-slate-700 mb-2">
                        Kurva Output (Span % vs mA)
                    </div>
                    <svg
                        viewBox={`0 0 ${w} ${h}`}
                        className="w-full h-auto overflow-visible"
                        onMouseLeave={() => setHoveredCurveIdx(null)}
                    >
                        {[4, 8, 12, 16, 20].map((ma) => (
                            <g key={ma}>
                                <line
                                    x1={pad.left}
                                    y1={yForMa(ma)}
                                    x2={w - pad.right}
                                    y2={yForMa(ma)}
                                    stroke="#e2e8f0"
                                    strokeWidth="1"
                                />
                                <text
                                    x={pad.left - 6}
                                    y={yForMa(ma) + 3}
                                    textAnchor="end"
                                    fontSize="10"
                                    fill="#64748b"
                                >
                                    {ma}
                                </text>
                            </g>
                        ))}
                        {points.map((p, idx) => (
                            <text
                                key={idx}
                                x={xForSpan(p.span)}
                                y={h - 10}
                                textAnchor="middle"
                                fontSize="10"
                                fill={hoveredCurveIdx === idx ? '#0f172a' : '#64748b'}
                                fontWeight={hoveredCurveIdx === idx ? '700' : '400'}
                            >
                                {p.label}
                            </text>
                        ))}

                        {/* Vertical crosshair when hovering */}
                        {hoveredCurvePoint && (
                            <line
                                x1={xForSpan(hoveredCurvePoint.span)}
                                y1={pad.top}
                                x2={xForSpan(hoveredCurvePoint.span)}
                                y2={h - pad.bottom}
                                stroke="#94a3b8"
                                strokeWidth="1"
                                strokeDasharray="3 3"
                            />
                        )}

                        <path d={buildPath('ideal')} fill="none" stroke="#94a3b8" strokeWidth="2" strokeDasharray="4 3" />
                        <path d={buildPath('afNaik')} fill="none" stroke="#f59e0b" strokeWidth="2" />
                        <path d={buildPath('alNaik')} fill="none" stroke="#059669" strokeWidth="2.5" />

                        {points.map((p, idx) => {
                            const cx = xForSpan(p.span);
                            const isHover = hoveredCurveIdx === idx;
                            return (
                                <g
                                    key={`dots-${idx}`}
                                    className="cursor-pointer"
                                    onMouseEnter={() => setHoveredCurveIdx(idx)}
                                    onClick={() => setHoveredCurveIdx(isHover ? null : idx)}
                                >
                                    {/* Wide invisible hit column for easy hover */}
                                    <rect
                                        x={cx - 18}
                                        y={pad.top}
                                        width="36"
                                        height={plotH}
                                        fill="transparent"
                                    />
                                    {!isNaN(p.ideal) && (
                                        <circle
                                            cx={cx}
                                            cy={yForMa(p.ideal)}
                                            r={isHover ? 4.5 : 2.5}
                                            fill="#94a3b8"
                                        />
                                    )}
                                    {!isNaN(p.afNaik) && (
                                        <>
                                            {isHover && (
                                                <circle cx={cx} cy={yForMa(p.afNaik)} r="7" fill="#f59e0b" fillOpacity="0.25" />
                                            )}
                                            <circle
                                                cx={cx}
                                                cy={yForMa(p.afNaik)}
                                                r={isHover ? 5 : 3.5}
                                                fill="#f59e0b"
                                                stroke="#ffffff"
                                                strokeWidth="1.2"
                                            />
                                        </>
                                    )}
                                    {!isNaN(p.alNaik) && (
                                        <>
                                            {isHover && (
                                                <circle cx={cx} cy={yForMa(p.alNaik)} r="7" fill="#059669" fillOpacity="0.25" />
                                            )}
                                            <circle
                                                cx={cx}
                                                cy={yForMa(p.alNaik)}
                                                r={isHover ? 5 : 3.5}
                                                fill="#059669"
                                                stroke="#ffffff"
                                                strokeWidth="1.2"
                                            />
                                        </>
                                    )}
                                </g>
                            );
                        })}
                    </svg>

                    {/* Hover Detail Tooltip for Chart 1 */}
                    {hoveredCurvePoint && (
                        <div className="print:hidden absolute top-3 right-3 z-20 w-56 rounded-xl bg-slate-900/95 text-white p-2.5 shadow-xl border border-slate-700 text-[11px] pointer-events-none space-y-1">
                            <div className="flex items-center justify-between border-b border-slate-700 pb-1">
                                <span className="font-bold text-white">Titik Uji: {hoveredCurvePoint.label}</span>
                                <span className="font-mono text-slate-300">In: {hoveredCurvePoint.inputStd}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-slate-300">Teoritis:</span>
                                <span className="font-mono font-bold">{fmt(hoveredCurvePoint.ideal, ' mA')}</span>
                            </div>
                            <div className="flex justify-between text-amber-300">
                                <span>As Found (Naik/Turun):</span>
                                <span className="font-mono font-bold">
                                    {fmt(hoveredCurvePoint.afNaik)} / {fmt(hoveredCurvePoint.afTurun)} mA
                                </span>
                            </div>
                            <div className="flex justify-between text-emerald-300">
                                <span>As Left (Naik/Turun):</span>
                                <span className="font-mono font-bold">
                                    {fmt(hoveredCurvePoint.alNaik)} / {fmt(hoveredCurvePoint.alTurun)} mA
                                </span>
                            </div>
                            <div className="flex justify-between pt-0.5 border-t border-slate-700/80 text-[10px]">
                                <span className="text-amber-200">Err AF: {fmt(hoveredCurvePoint.afError, '%')}</span>
                                <span className="text-emerald-200">Err AL: {fmt(hoveredCurvePoint.alError, '%')}</span>
                            </div>
                        </div>
                    )}
                </div>

                {/* Chart 2: Error % vs Toleransi */}
                <div className="relative bg-slate-50/70 rounded-xl border border-slate-200 p-3">
                    <div className="text-xs font-semibold text-slate-700 mb-2">
                        Grafik Error (%) vs Batas Toleransi (±{tol.toFixed(2)}%)
                    </div>
                    <svg
                        viewBox={`0 0 ${w} ${h}`}
                        className="w-full h-auto overflow-visible"
                        onMouseLeave={() => setHoveredErrIdx(null)}
                    >
                        {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                            const val = maxErr * ratio;
                            return (
                                <g key={ratio}>
                                    <line
                                        x1={pad.left}
                                        y1={yForErr(val)}
                                        x2={w - pad.right}
                                        y2={yForErr(val)}
                                        stroke="#e2e8f0"
                                        strokeWidth="1"
                                    />
                                    <text
                                        x={pad.left - 6}
                                        y={yForErr(val) + 3}
                                        textAnchor="end"
                                        fontSize="10"
                                        fill="#64748b"
                                    >
                                        {val.toFixed(2)}%
                                    </text>
                                </g>
                            );
                        })}

                        <line
                            x1={pad.left}
                            y1={tolY}
                            x2={w - pad.right}
                            y2={tolY}
                            stroke="#ef4444"
                            strokeWidth="1.5"
                            strokeDasharray="5 3"
                        />

                        {points.map((p, idx) => {
                            const cx = xForSpan(p.span);
                            const baseY = yForErr(0);
                            const afH = !isNaN(p.afError) ? Math.max(0, baseY - yForErr(p.afError)) : 0;
                            const alH = !isNaN(p.alError) ? Math.max(0, baseY - yForErr(p.alError)) : 0;
                            const isHover = hoveredErrIdx === idx;

                            return (
                                <g
                                    key={`bar-${idx}`}
                                    className="cursor-pointer"
                                    onMouseEnter={() => setHoveredErrIdx(idx)}
                                    onClick={() => setHoveredErrIdx(isHover ? null : idx)}
                                >
                                    <rect
                                        x={cx - 18}
                                        y={pad.top}
                                        width="36"
                                        height={plotH}
                                        fill={isHover ? '#e2e8f0' : 'transparent'}
                                        fillOpacity={isHover ? '0.45' : '0'}
                                        rx="4"
                                    />
                                    <text
                                        x={cx}
                                        y={h - 10}
                                        textAnchor="middle"
                                        fontSize="10"
                                        fill={isHover ? '#0f172a' : '#64748b'}
                                        fontWeight={isHover ? '700' : '400'}
                                    >
                                        {p.label}
                                    </text>
                                    {!isNaN(p.afError) && (
                                        <rect
                                            x={cx - 10}
                                            y={baseY - afH}
                                            width="8"
                                            height={afH}
                                            rx="2"
                                            fill="#f59e0b"
                                        />
                                    )}
                                    {!isNaN(p.alError) && (
                                        <rect
                                            x={cx + 2}
                                            y={baseY - alH}
                                            width="8"
                                            height={alH}
                                            rx="2"
                                            fill="#059669"
                                        />
                                    )}
                                </g>
                            );
                        })}
                    </svg>

                    {/* Hover Detail Tooltip for Chart 2 */}
                    {hoveredErrPoint && (
                        <div className="print:hidden absolute top-3 right-3 z-20 w-48 rounded-xl bg-slate-900/95 text-white p-2.5 shadow-xl border border-slate-700 text-[11px] pointer-events-none space-y-1">
                            <div className="font-bold border-b border-slate-700 pb-1">
                                Titik Uji: {hoveredErrPoint.label}
                            </div>
                            <div className="flex justify-between text-amber-300">
                                <span>Error As Found:</span>
                                <span className="font-mono font-bold">
                                    {fmt(hoveredErrPoint.afError, '%')} {hoveredErrPoint.afStatus ? `(${hoveredErrPoint.afStatus})` : ''}
                                </span>
                            </div>
                            <div className="flex justify-between text-emerald-300">
                                <span>Error As Left:</span>
                                <span className="font-mono font-bold">
                                    {fmt(hoveredErrPoint.alError, '%')} {hoveredErrPoint.alStatus ? `(${hoveredErrPoint.alStatus})` : ''}
                                </span>
                            </div>
                            <div className="text-[10px] text-slate-300 pt-0.5 border-t border-slate-700/80">
                                Batas Toleransi: ±{tol.toFixed(2)}%
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
