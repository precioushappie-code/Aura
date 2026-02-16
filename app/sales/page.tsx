"use client";

import { useEffect, useState } from "react";
import { Item } from "../types/item";
import { db, SaleTransaction } from "../services/db";
import { formatGBP, calculateProfit } from "../services/pricingEngine";
import Link from "next/link";
import { useAuth } from "../contexts/AuthContext";

export default function SalesPage() {
    const { hasPermission } = useAuth();
    const [sales, setSales] = useState<SaleTransaction[]>([]);
    const [inventory, setInventory] = useState<Item[]>([]);
    const [stats, setStats] = useState({ totalRevenue: 0, totalProfit: 0, totalCount: 0 });

    // Sale modal state
    const [showSaleModal, setShowSaleModal] = useState(false);
    const [selectedItem, setSelectedItem] = useState<Item | null>(null);
    const [finalPrice, setFinalPrice] = useState(0);
    const [paymentMode, setPaymentMode] = useState("Cash");
    const [saleLocation, setSaleLocation] = useState("");
    const [customerName, setCustomerName] = useState("");
    const [searchQuery, setSearchQuery] = useState("");

    useEffect(() => { loadData(); }, []);

    const loadData = async () => {
        const [allSales, items] = await Promise.all([
            db.sales.toArray(),
            db.items.where('status').anyOf('not sold', '').toArray(),
        ]);
        setSales(allSales.sort((a, b) => new Date(b.soldDate).getTime() - new Date(a.soldDate).getTime()));
        setInventory(items);
        const totalRevenue = allSales.reduce((sum: number, s: SaleTransaction) => sum + (s.soldPrice || 0), 0);
        const totalProfit = allSales.reduce((sum: number, s: SaleTransaction) => sum + (s.profitAmount || 0), 0);
        setStats({ totalRevenue, totalProfit, totalCount: allSales.length });
    };

    const filteredInventory = inventory.filter(i => {
        if (!searchQuery.trim()) return true;
        const q = searchQuery.toLowerCase();
        return (i.codeSerialNumber || "").toLowerCase().includes(q) ||
            (i.itemDetail || "").toLowerCase().includes(q) ||
            (i.vendor || "").toLowerCase().includes(q);
    });

    const handleProcessSale = async () => {
        if (!selectedItem) return;
        const profit = calculateProfit(finalPrice, selectedItem.gbpPrice);

        const sale: SaleTransaction = {
            id: crypto.randomUUID(),
            itemId: selectedItem.id,
            itemCode: selectedItem.codeSerialNumber,
            itemDetail: selectedItem.itemDetail,
            vendor: selectedItem.vendor,
            soldDate: new Date().toISOString(),
            soldPrice: finalPrice,
            gbpCost: selectedItem.gbpPrice,
            profitAmount: profit,
            saleLocation,
            customerName: customerName || undefined,
            paymentMode,
        };

        // Record sale + update item status
        await db.transaction('rw', db.sales, db.items, async () => {
            await db.sales.add(sale);
            await db.items.update(selectedItem.id, {
                status: "sold" as const,
                soldPrice: finalPrice,
                profitAmount: profit,
                saleLocation,
                updatedAt: new Date().toISOString(),
            });
        });

        setShowSaleModal(false);
        setSelectedItem(null);
        setSearchQuery("");
        loadData();
    };

    return (
        <div className="container" style={{ padding: "2rem" }}>
            <header style={{ marginBottom: "2rem", display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                <div>
                    <Link href="/" style={{ color: "var(--text-secondary)", fontSize: "0.85rem" }}>← DASHBOARD</Link>
                    <h1 className="text-gradient-gold" style={{ marginTop: "0.5rem", fontSize: "2rem", fontFamily: '"Playfair Display", serif' }}>Sales & POS</h1>
                </div>
                <button className="btn btn-primary" onClick={() => { setShowSaleModal(true); setSelectedItem(null); }}>
                    + New Sale
                </button>
            </header>

            {/* Stats */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "var(--space-md)", marginBottom: "var(--space-2xl)" }}>
                <div className="card" style={{ padding: "1.25rem", textAlign: "center" }}>
                    <div style={{ fontSize: "0.8rem", color: "var(--text-secondary)", marginBottom: "0.25rem" }}>REVENUE</div>
                    <div style={{ fontSize: "1.5rem", fontWeight: 700, color: "var(--color-brand-gold)" }}>{formatGBP(stats.totalRevenue)}</div>
                </div>
                {hasPermission('canViewProfitMargins') && (
                    <div className="card" style={{ padding: "1.25rem", textAlign: "center" }}>
                        <div style={{ fontSize: "0.8rem", color: "var(--text-secondary)", marginBottom: "0.25rem" }}>PROFIT</div>
                        <div style={{ fontSize: "1.5rem", fontWeight: 700, color: stats.totalProfit >= 0 ? "#22c55e" : "#ef4444" }}>{formatGBP(stats.totalProfit)}</div>
                    </div>
                )}
                <div className="card" style={{ padding: "1.25rem", textAlign: "center" }}>
                    <div style={{ fontSize: "0.8rem", color: "var(--text-secondary)", marginBottom: "0.25rem" }}>ITEMS SOLD</div>
                    <div style={{ fontSize: "1.5rem", fontWeight: 700 }}>{stats.totalCount}</div>
                </div>
            </div>

            {/* Sales Log */}
            <h2 style={{ fontSize: "1.1rem", marginBottom: "1rem", color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.05em" }}>Sales History</h2>
            {sales.length === 0 ? (
                <div className="card" style={{ padding: "3rem", textAlign: "center", color: "var(--text-secondary)" }}>
                    No sales yet. Click <strong>+ New Sale</strong> to record your first sale.
                </div>
            ) : (
                <div style={{ display: "grid", gap: "0.5rem" }}>
                    {sales.map(sale => (
                        <div key={sale.id} className="card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "1rem 1.25rem" }}>
                            <div>
                                <div style={{ fontWeight: 600 }}>{sale.itemCode} — {sale.itemDetail}</div>
                                <div style={{ fontSize: "0.8rem", color: "var(--text-secondary)", marginTop: "2px" }}>
                                    {new Date(sale.soldDate).toLocaleDateString()} • {sale.vendor} • {sale.saleLocation || "—"} • {sale.customerName || "Guest"} • {sale.paymentMode || "Cash"}
                                </div>
                            </div>
                            <div style={{ textAlign: "right" }}>
                                <div style={{ fontWeight: 700, color: "var(--color-brand-gold)" }}>{formatGBP(sale.soldPrice)}</div>
                                {hasPermission('canViewProfitMargins') && (
                                    <div style={{ fontSize: "0.8rem", color: sale.profitAmount >= 0 ? "#22c55e" : "#ef4444" }}>
                                        {sale.profitAmount >= 0 ? "+" : ""}{formatGBP(sale.profitAmount)} profit
                                    </div>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Sale Modal */}
            {showSaleModal && (
                <div style={{ position: "fixed", top: 0, left: 0, width: "100%", height: "100%", background: "rgba(0,0,0,0.85)", display: "flex", justifyContent: "center", alignItems: "center", zIndex: 1000, padding: "2rem" }}>
                    <div className="card" style={{ width: "550px", maxHeight: "85vh", overflowY: "auto", padding: "2rem" }}>
                        <h2 style={{ marginBottom: "1.25rem" }}>Process Sale</h2>

                        {/* Item search */}
                        <div style={{ marginBottom: "1rem" }}>
                            <label style={{ fontSize: "0.85rem", color: "var(--text-secondary)" }}>Search Item (by SKU, name, or vendor)</label>
                            <input
                                className="input-field"
                                placeholder="🔍 Type to search..."
                                value={searchQuery}
                                onChange={e => setSearchQuery(e.target.value)}
                                style={{ marginTop: "0.25rem" }}
                            />
                        </div>

                        {!selectedItem && searchQuery && (
                            <div style={{ maxHeight: "200px", overflowY: "auto", marginBottom: "1rem", border: "1px solid var(--border-subtle)", borderRadius: "8px" }}>
                                {filteredInventory.slice(0, 10).map(item => (
                                    <button key={item.id} onClick={() => { setSelectedItem(item); setFinalPrice(item.postDiscountPrice); setSearchQuery(item.codeSerialNumber); }}
                                        style={{ display: "flex", justifyContent: "space-between", width: "100%", padding: "0.75rem 1rem", background: "transparent", border: "none", borderBottom: "1px solid rgba(255,255,255,0.05)", color: "white", cursor: "pointer", textAlign: "left" }}>
                                        <span><strong>{item.codeSerialNumber}</strong> — {item.itemDetail}</span>
                                        <span style={{ color: "var(--color-brand-gold)" }}>{formatGBP(item.postDiscountPrice)}</span>
                                    </button>
                                ))}
                                {filteredInventory.length === 0 && <p style={{ padding: "1rem", color: "var(--text-secondary)", fontSize: "0.85rem" }}>No matching items found</p>}
                            </div>
                        )}

                        {selectedItem && (
                            <>
                                <div style={{ padding: "1rem", background: "rgba(0,0,0,0.2)", borderRadius: "8px", marginBottom: "1rem" }}>
                                    <div style={{ fontWeight: 600 }}>{selectedItem.codeSerialNumber} — {selectedItem.itemDetail}</div>
                                    <div style={{ fontSize: "0.8rem", color: "var(--text-secondary)", marginTop: "2px" }}>
                                        Vendor: {selectedItem.vendor} • Tag: {formatGBP(selectedItem.tagPrice)} • Post-Discount: {formatGBP(selectedItem.postDiscountPrice)}
                                    </div>
                                </div>

                                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", marginBottom: "1rem" }}>
                                    <div>
                                        <label style={{ fontSize: "0.85rem" }}>Sale Price (£)</label>
                                        <input type="number" step="0.01" className="input-field" value={finalPrice} onChange={e => setFinalPrice(parseFloat(e.target.value) || 0)} />
                                    </div>
                                    <div>
                                        <label style={{ fontSize: "0.85rem" }}>Payment</label>
                                        <select className="input-field" value={paymentMode} onChange={e => setPaymentMode(e.target.value)}>
                                            <option value="Cash">Cash</option>
                                            <option value="Card">Card</option>
                                            <option value="Split">Split</option>
                                        </select>
                                    </div>
                                </div>

                                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", marginBottom: "1rem" }}>
                                    <div>
                                        <label style={{ fontSize: "0.85rem" }}>Location</label>
                                        <select className="input-field" value={saleLocation} onChange={e => setSaleLocation(e.target.value)}>
                                            <option value="">Select...</option>
                                            <option value="stall">Stall</option>
                                            <option value="Openday">Open Day</option>
                                            <option value="in person">In Person</option>
                                            <option value="online">Online</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label style={{ fontSize: "0.85rem" }}>Customer</label>
                                        <input className="input-field" placeholder="Optional" value={customerName} onChange={e => setCustomerName(e.target.value)} />
                                    </div>
                                </div>

                                {/* Profit preview */}
                                {hasPermission('canViewProfitMargins') && (
                                    <div style={{ padding: "0.75rem", background: "rgba(0,0,0,0.2)", borderRadius: "8px", marginBottom: "1rem", display: "flex", justifyContent: "space-between", fontSize: "0.9rem" }}>
                                        <span style={{ color: "var(--text-secondary)" }}>Estimated Profit:</span>
                                        <strong style={{ color: finalPrice - selectedItem.gbpPrice >= 0 ? "#22c55e" : "#ef4444" }}>
                                            {formatGBP(finalPrice - selectedItem.gbpPrice)}
                                        </strong>
                                    </div>
                                )}

                                <div style={{ display: "flex", gap: "0.75rem" }}>
                                    <button className="btn btn-primary" style={{ flex: 1 }} onClick={handleProcessSale}>Complete Sale</button>
                                    <button className="btn" style={{ flex: 1, background: "rgba(255,255,255,0.05)", border: "1px solid var(--border-subtle)", color: "var(--text-primary)" }} onClick={() => setShowSaleModal(false)}>Cancel</button>
                                </div>
                            </>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
