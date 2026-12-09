export default function CalibrationChart({ testPoints = [], tolerancePercent = 0.5 }) {
    const tol = Number(tolerancePercent) || 0.5;

    const points = (testPoints || [])
        .map((tp, idx) => ({
            label: tp.span_label || `${tp.span_percent ?? idx * 25}%`,
            span: Number(tp.span_percent ?? idx * 25),
            ideal: parseFloat(tp.output_teoritis),
            afNaik: parseFloat(tp.as_found_naik),
            afTurun: parseFloat(tp.as_found_turun),
            alNaik: parseFloat(tp.as_left_naik),
            alTurun: parseFloat(tp.as_left_turun),
            afError: parseFloat(tp.as_found_error),
            alError: parseFloat(tp.as_left_error),
        }))
        .filter((p) => !isNaN(p.span));

    if (points.length === 0) {
        return null;
    }

    // Chart 1: Span % vs mA (4 - 20 mA)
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

    // Chart 2: Error % vs Tolerance
    const maxErr = Math.max(
        tol * 1.5,
        0.5,
        ...points.map((p) => Math.max(isNaN(p.afError) ? 0 : p.afError, isNaN(p.alError) ? 0 : p.alError))
    );
    const yForErr = (err) => pad.top + ((maxErr - Math.min(maxErr, Math.max(0, err))) / maxErr) * plotH;
    const tolY = yForErr(tol);

    return (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                    <h3 className="text-sm font-bold text-slate-800">
                        Grafik Hasil Kalibrasi
                    </h3>
                    <p className="text-[11px] text-slate-500">
                        Perbandingan kurva output mA dan error (%) As Found vs As Left terhadap batas toleransi ±{tol.toFixed(2)}%
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-[11px]">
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

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Chart 1: Kurva Kalibrasi */}
                <div className="bg-slate-50/70 rounded-xl border border-slate-200 p-3">
                    <div className="text-xs font-semibold text-slate-700 mb-2">
                        Kurva Output (Span % vs mA)
                    </div>
                    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto">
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
                                fill="#64748b"
                            >
                                {p.label}
                            </text>
                        ))}

                        {/* Ideal line */}
                        <path d={buildPath('ideal')} fill="none" stroke="#94a3b8" strokeWidth="2" strokeDasharray="4 3" />
                        {/* As Found Naik */}
                        <path d={buildPath('afNaik')} fill="none" stroke="#f59e0b" strokeWidth="2" />
                        {/* As Left Naik */}
                        <path d={buildPath('alNaik')} fill="none" stroke="#059669" strokeWidth="2.5" />

                        {points.map((p, idx) => (
                            <g key={`dots-${idx}`}>
                                {!isNaN(p.afNaik) && (
                                    <circle cx={xForSpan(p.span)} cy={yForMa(p.afNaik)} r="3.5" fill="#f59e0b" />
                                )}
                                {!isNaN(p.alNaik) && (
                                    <circle cx={xForSpan(p.span)} cy={yForMa(p.alNaik)} r="3.5" fill="#059669" />
                                )}
                            </g>
                        ))}
                    </svg>
                </div>

                {/* Chart 2: Error % vs Toleransi */}
                <div className="bg-slate-50/70 rounded-xl border border-slate-200 p-3">
                    <div className="text-xs font-semibold text-slate-700 mb-2">
                        Grafik Error (%) vs Batas Toleransi (±{tol.toFixed(2)}%)
                    </div>
                    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto">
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

                        {/* Tolerance Threshold Line */}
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

                            return (
                                <g key={`bar-${idx}`}>
                                    <text x={cx} y={h - 10} textAnchor="middle" fontSize="10" fill="#64748b">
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
                </div>
            </div>
        </div>
    );
}
