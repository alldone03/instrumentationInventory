import RiwayatPengambilan from "./RiwayatPengambilan";

export default function ItemCard({
    item,
    user,
    onAddToCart,
    onEdit,
    onDelete,
    onStockOpname,
    onViewGallery,
    isSelected = false,
    onToggleSelect = null,
}) {
    const isShared = item.owner_work_area
        ? item.owner_work_area.name.toLowerCase().includes('umum') ||
        item.owner_work_area.name.toLowerCase().includes('shared')
        : false;

    const canManage = user?.role === 'tkno_admin' || user?.role === 'tko';
    const isTknoAdmin = user?.role === 'tkno_admin';
    const primaryImg = item.primary_image_url || item.images?.[0]?.image_url;
    const photoCount = item.images?.length || 0;

    const isLowStock = item.system_stock <= (item.reorder_point || 0);

    // Ambil nomor PO dan tanggal kedatangan dari po_numbers atau no_po
    const poList = Array.isArray(item.po_numbers) ? item.po_numbers : [];
    const validPoItem = poList.find((p) => p && p.number && p.number.trim() !== '');
    const poNumber = validPoItem ? validPoItem.number.trim() : (item.no_po && item.no_po.trim() !== '' ? item.no_po.trim() : null);

    const validDateItem = poList.find((p) => p && p.date && p.date.trim() !== '');
    const poDate = validDateItem ? validDateItem.date.trim() : null;

    const totalPoCount = poList.filter((p) => p && p.number && p.number.trim() !== '').length;

    const formatDateDDMMYYYYHHMMSS = (dateString) => {
        if (!dateString) return '-';

        const date = new Date(dateString);
        if (isNaN(date.getTime())) return '-';

        const pad = (num) => String(num).padStart(2, '0');

        const dd = pad(date.getDate());
        const mm = pad(date.getMonth() + 1); // Bulan di JS mulai dari 0
        const yyyy = date.getFullYear();

        const hh = pad(date.getHours());
        const min = pad(date.getMinutes());
        const ss = pad(date.getSeconds());

        return `${dd}-${mm}-${yyyy} ${hh}:${min}:${ss}`;
    };
    return (
        <div className={`card bg-base-100 shadow-md hover:shadow-xl transition-all duration-200 border flex flex-col justify-between overflow-hidden group ${isSelected ? 'border-primary ring-2 ring-primary/40' : 'border-base-300'}`}>
            {/* Top Media Section */}
            <div className="relative w-full h-48 bg-base-200/80 overflow-hidden cursor-pointer" onClick={() => onViewGallery(item)}>
                {primaryImg ? (
                    <img
                        src={primaryImg}
                        alt={item.item_name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-base-content/40 bg-base-200">
                        <svg className="w-10 h-10 mb-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                        </svg>
                        <span className="text-[11px] font-medium">Klik untuk lihat foto</span>
                    </div>
                )}

                {/* Checkbox for SAP selection (Admin) */}
                {onToggleSelect && (
                    <div
                        className="absolute top-2 right-2 z-10"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <label className="cursor-pointer bg-base-100/90 backdrop-blur-xs p-1.5 rounded-lg border border-base-300 shadow-sm flex items-center gap-1 hover:bg-base-100">
                            <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => onToggleSelect(item.id)}
                                className="checkbox checkbox-primary checkbox-sm"
                            />
                        </label>
                    </div>
                )}

                {/* Badges on image */}
                <div className="absolute top-2 left-2 flex flex-col gap-1 max-w-[80%]">
                    {item.mn_code && item.mn_code.trim() !== '' ? (
                        <span className="badge badge-primary font-mono text-[11px] font-bold shadow-sm">
                            MN: {item.mn_code}
                        </span>
                    ) : poNumber ? (
                        <span className="badge badge-secondary font-mono text-[11px] font-bold shadow-sm truncate">
                            PO: {poNumber}
                            {totalPoCount > 1 ? ` (+${totalPoCount - 1})` : ''}
                        </span>
                    ) : poDate ? (
                        <span className="badge badge-warning text-warning-content font-mono text-[11px] font-bold shadow-sm truncate gap-1">
                            <svg className="w-3 h-3 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                            </svg>
                            <span>{poDate}</span>
                        </span>
                    ) : (
                        <span className="badge badge-neutral text-white font-mono text-[11px] font-bold shadow-sm">
                            Belum lengkap
                        </span>
                    )}

                    <span className={`badge badge-sm font-semibold shadow-sm gap-1 ${item.item_category === 'tool' ? 'badge-secondary text-white' : 'badge-ghost bg-base-100/90 text-base-content'
                        }`}>
                        {item.item_category === 'tool' ? (
                            <>
                                <svg className="w-3 h-3 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                </svg>
                                <span>Tool (Kembali)</span>
                            </>
                        ) : (
                            <>
                                <svg className="w-3 h-3 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                                </svg>
                                <span>Consumable</span>
                            </>
                        )}
                    </span>

                    <span className="badge badge-outline badge-sm font-bold bg-white/90 text-slate-700 shadow-sm">
                        {item.unit || 'PCS'}
                    </span>
                </div>

                {photoCount > 0 && (
                    <div className="absolute bottom-2 right-2 bg-black/70 hover:bg-black/90 text-white text-[11px] font-medium px-2 py-0.5 rounded-full flex items-center gap-1 shadow-sm backdrop-blur-sm">
                        <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                        </svg>
                        <span>{photoCount} Foto</span>
                    </div>
                )}
            </div>

            {/* Card Body */}
            <div className="card-body p-4 flex-1 flex flex-col justify-between">
                <div>
                    {/* Technical Type & Location */}
                    <div className="flex items-center justify-between text-[11px] text-base-content/60 mb-1.5">
                        <span className="font-semibold text-primary">{item.type}</span>
                        <span className="truncate max-w-[140px] flex items-center gap-1" title={item.location?.name}>
                            <svg className="w-3 h-3 shrink-0 text-base-content/50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                            </svg>
                            <span className="truncate">{item.location?.name || 'Gudang'}</span>
                        </span>
                    </div>

                    {/* Internal Name (bold) */}
                    <h2 className="card-title text-base font-bold text-base-content line-clamp-2 leading-snug mb-1">
                        {item.item_name}
                    </h2>

                    {/* SAP Description (muted) */}
                    {item.sap_description && (
                        <p className="text-xs text-base-content/60 font-mono line-clamp-1 mb-2">
                            {item.sap_description}
                        </p>
                    )}

                    {/* PO Numbers list if available */}
                    {item.po_numbers && item.po_numbers.length > 0 && item.po_numbers.some(p => p.number || p.date) && (
                        <div className="flex flex-wrap gap-1 mb-2">
                            {item.po_numbers.map((p, idx) => (p.number || p.date) && (
                                <span key={idx} className="badge badge-xs badge-outline font-mono text-[10px] py-1.5 px-2">
                                    PO: {p.number || '-'}{p.date ? ` (${p.date})` : ''}
                                </span>
                            ))}
                        </div>
                    )}

                    {/* Ownership Area Badge */}
                    <div className="mb-3">
                        {isShared ? (
                            <span className="badge badge-success badge-sm text-white font-medium text-[11px] gap-1">
                                <svg className="w-3 h-3 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                                <span>Umum / Shared (Bebas Ambil)</span>
                            </span>
                        ) : item.owner_work_area?.name?.toLowerCase().trim() === 'shop' ? (
                            <span className="badge badge-error badge-sm text-white font-medium text-[11px] gap-1">
                                <svg className="w-3 h-3 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z" />
                                </svg>
                                <span>Area: Shop (Admin)</span>
                            </span>
                        ) : (
                            <span className="badge badge-info badge-outline badge-sm text-[11px] font-medium gap-1">
                                <svg className="w-3 h-3 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                                </svg>
                                <span>Area: {item.owner_work_area?.name || 'Khusus'}</span>
                            </span>
                        )}
                    </div>

                    {/* Stock Status Box */}
                    <div className="bg-base-200/60 rounded-lg p-2.5 border border-base-300 text-xs mb-3 space-y-1">
                        <div className="flex items-center justify-between">
                            <span className="text-base-content/70">Stok Sistem:</span>
                            <span className={`font-mono font-bold text-sm ${item.system_stock === 0 ? 'text-error' : isLowStock ? 'text-warning' : 'text-success'
                                }`}>
                                {item.system_stock} {item.unit || 'PCS'}
                            </span>
                        </div>
                        <div className="flex items-center justify-between text-base-content/60 text-[11px]">
                            <span>Hasil Opname Fisik:</span>
                            <span className="font-mono font-medium">{item.actual_stock} {item.unit || 'PCS'}</span>
                        </div>
                    </div>

                    {/* Notes if any */}
                    {item.notes && (
                        <div className="text-[11px] text-base-content/70 bg-warning/10 border-l-2 border-warning px-2 py-1 rounded mb-3 line-clamp-2">
                            <span className="font-semibold">Catatan:</span> {item.notes}
                        </div>
                    )}
                    <RiwayatPengambilan
                        history={[
                            ...(item.transaction_items
                                ? item.transaction_items.map((t) => ({
                                    id: `out-${t.id}`,
                                    direction: 'keluar',
                                    sortTime: t.inventory_transaction?.created_at || t.created_at,
                                    waktu: formatDateDDMMYYYYHHMMSS(t.inventory_transaction?.created_at) ?? '-',
                                    pemohon: t.inventory_transaction?.requester_name ?? '-',
                                    qty: t.quantity ?? 0,
                                    qtyText: `${t.quantity ?? 0}x`,
                                    buktiFoto: t.inventory_transaction?.checkout_photo_url ?? '',
                                }))
                                : []),
                            ...(item.stock_opname_logs
                                ? item.stock_opname_logs.map((log) => ({
                                    id: `in-${log.id}`,
                                    direction: log.type === 'incoming' ? 'masuk' : 'opname',
                                    sortTime: log.opname_at || log.created_at,
                                    waktu: formatDateDDMMYYYYHHMMSS(log.opname_at || log.created_at) ?? '-',
                                    pemohon: log.user?.name || (log.po_number ? `PO ${log.po_number}` : 'Admin'),
                                    qty: log.incoming_qty ?? log.new_actual_stock ?? 0,
                                    qtyText: log.incoming_qty ? `+${log.incoming_qty}x` : `${log.previous_system_stock}→${log.new_actual_stock}`,
                                    buktiFoto: log.photo_url ?? '',
                                }))
                                : []),
                        ]}
                    />
                </div>

                {/* Actions */}
                <div className="pt-2 border-t border-base-200 flex flex-col gap-1.5">
                    <button
                        onClick={() => onAddToCart(item)}
                        disabled={item.system_stock <= 0}
                        className="btn btn-primary btn-sm w-full font-semibold text-white shadow-sm disabled:bg-base-300"
                    >
                        {item.system_stock <= 0
                            ? 'Stok Habis'
                            : item.item_category === 'tool'
                                ? '+ Pinjam Alat'
                                : '+ Ambil Material'}
                    </button>

                    {canManage && (
                        <div className={`grid ${isTknoAdmin ? 'grid-cols-3' : 'grid-cols-2'} gap-1.5`}>
                            <button
                                onClick={() => onEdit(item)}
                                className="btn btn-ghost btn-xs border border-base-300 text-xs font-medium gap-1"
                            >
                                <svg className="w-3 h-3 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                </svg>
                                <span>Edit</span>
                            </button>
                            <button
                                onClick={() => onStockOpname(item)}
                                className="btn btn-ghost btn-xs border border-base-300 text-xs font-medium text-warning-content gap-1"
                            >
                                <svg className="w-3 h-3 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                                </svg>
                                <span>Opname</span>
                            </button>
                            {isTknoAdmin && onDelete && (
                                <button
                                    onClick={() => onDelete(item)}
                                    className="btn btn-ghost btn-xs border border-error/30 text-error hover:bg-error hover:text-white text-xs font-medium gap-1"
                                    title="Hapus barang"
                                >
                                    <svg className="w-3 h-3 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                    </svg>
                                    <span>Hapus</span>
                                </button>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

