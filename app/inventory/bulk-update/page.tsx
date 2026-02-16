"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { db } from "../../services/db";
import { Item, ItemStatus } from "../../types/item";
import { calculatePricing, DEFAULTS, formatGBP, KNOWN_PROFIT_PERCENTAGES } from "../../services/pricingEngine";

type BulkField = "profitPercentage" | "expensesGBP" | "discountPercentage" | "exchangeRate" | "status" | "vendor";

export default function BulkUpdatePage() {
    const [items, setItems] = useState<Item[]>([]);
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
    const [field, setField] = useState<BulkField>("profitPercentage");
    const [value, setValue] = useState("");
    const [filter, setFilter] = useState("");
    const [vendorFilter, setVendorFilter] = useState("");
    const [updating, setUpdating] = useState(false);
    const [result, setResult] = useState<{ count: number } | null>(null);

    useEffect(() => {
        db.items.toArray().then(setItems);
    }, []);

    const vendors = useMemo(() => {
        const set = new Set(items.map(i => i.vendor));
        return [...set].sort();
    }, [items]);

    const filtered = useMemo(() => {
        return items.filter(item => {
            if (vendorFilter && item.vendor !== vendorFilter) return false;
            if (filter) {
                const q = filter.toLowerCase();
                return (
                    item.itemDetail?.toLowerCase().includes(q) ||
                    item.codeSerialNumber?.toLowerCase().includes(q) ||
                    item.vendor?.toLowerCase().includes(q)
                );
            }
            return true;
        });
    }, [items, filter, vendorFilter]);

    const toggleSelect = (id: string) => {
        const next = new Set(selectedIds);
        next.has(id) ? next.delete(id) : next.add(id);
        setSelectedIds(next);
    };

    const selectAll = () => {
        if (selectedIds.size === filtered.length) {
            setSelectedIds(new Set());
        } else {
            setSelectedIds(new Set(filtered.map(i => i.id)));
        }
    };

    const handleBulkUpdate = async () => {
        if (selectedIds.size === 0 || !value) return;
        setUpdating(true);

        let count = 0;
        for (const id of selectedIds) {
            const item = items.find(i => i.id === id);
            if (!item) continue;

            const updates: Partial<Item> = { updatedAt: new Date().toISOString() };

            if (field === "profitPercentage") {
                updates.profitPercentage = Number(value);
                const p = calculatePricing({
                    priceINR: item.priceINR,
                    exchangeRate: item.exchangeRate,
                    profitPercentage: Number(value),
                    expensesGBP: item.expensesGBP,
                    discountPercentage: item.discountPercentage,
                });
                updates.gbpPrice = p.gbpPrice;
                updates.priceAfterProfit = p.priceAfterProfit;
                updates.tagPrice = p.tagPrice;
                updates.postDiscountPrice = p.postDiscountPrice;
            } else if (field === "expensesGBP") {
                updates.expensesGBP = Number(value);
                const p = calculatePricing({
                    priceINR: item.priceINR,
                    exchangeRate: item.exchangeRate,
                    profitPercentage: item.profitPercentage,
                    expensesGBP: Number(value),
                    discountPercentage: item.discountPercentage,
                });
                updates.tagPrice = p.tagPrice;
                updates.postDiscountPrice = p.postDiscountPrice;
            } else if (field === "discountPercentage") {
                updates.discountPercentage = Number(value);
                const p = calculatePricing({
                    priceINR: item.priceINR,
                    exchangeRate: item.exchangeRate,
                    profitPercentage: item.profitPercentage,
                    expensesGBP: item.expensesGBP,
                    discountPercentage: Number(value),
                });
                updates.postDiscountPrice = p.postDiscountPrice;
            } else if (field === "exchangeRate") {
                updates.exchangeRate = Number(value);
                const p = calculatePricing({
                    priceINR: item.priceINR,
                    exchangeRate: Number(value),
                    profitPercentage: item.profitPercentage,
                    expensesGBP: item.expensesGBP,
                    discountPercentage: item.discountPercentage,
                });
                updates.gbpPrice = p.gbpPrice;
                updates.priceAfterProfit = p.priceAfterProfit;
                updates.tagPrice = p.tagPrice;
                updates.postDiscountPrice = p.postDiscountPrice;
            } else if (field === "status") {
                updates.status = value as ItemStatus;
            } else if (field === "vendor") {
                updates.vendor = value;
            }

            await db.items.update(id, updates);
            count++;
        }

        // Reload
        const refreshed = await db.items.toArray();
        setItems(refreshed);
        setSelectedIds(new Set());
        setUpdating(false);
        setResult({ count });
    };

    const fieldLabels: Record<BulkField, string> = {
        profitPercentage: "Profit %",
        expensesGBP: "Expenses (£)",
        discountPercentage: "Discount %",
        exchangeRate: "Exchange Rate",
        status: "Status",
        vendor: "Vendor",
    };

    return (
        <div className="container" style={{ padding: "2rem", maxWidth: "1100px" }}>
            <header style={{ marginBottom: "2rem" }}>
                <Link href="/inventory" style={{ color: "var(--text-secondary)", fontSize: "0.85rem" }}>← INVENTORY</Link>
                <h1 className="text-gradient-gold" style={{ marginTop: "0.5rem", fontSize: "2.2rem", fontFamily: '"Playfair Display", serif' }}>
                    Bulk Update
                </h1>
                <p style={{ color: "var(--text-secondary)", fontSize: "0.9rem" }}>
                    Select items, choose a field, and update them all at once.
                </p>
            </header>

            {/* Controls */}
            <div className="card" style={{ padding: "1.5rem", marginBottom: "1.5rem" }}>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr auto", gap: "1rem", alignItems: "end" }}>
                    <div>
                        <label style={{ fontSize: "0.75rem", color: "var(--text-secondary)", display: "block", marginBottom: "0.25rem" }}>Field to Update</label>
                        <select value={field} onChange={e => { setField(e.target.value as BulkField); setValue(""); }}
                            style={{ width: "100%", padding: "0.6rem", background: "rgba(255,255,255,0.05)", border: "1px solid var(--border-subtle)", borderRadius: "6px", color: "var(--text-primary)" }}>
                            {Object.entries(fieldLabels).map(([k, v]) => (
                                <option key={k} value={k}>{v}</option>
                            ))}
                        </select>
                    </div>
                    <div>
                        <label style={{ fontSize: "0.75rem", color: "var(--text-secondary)", display: "block", marginBottom: "0.25rem" }}>New Value</label>
                        {field === "status" ? (
                            <select value={value} onChange={e => setValue(e.target.value)}
                                style={{ width: "100%", padding: "0.6rem", background: "rgba(255,255,255,0.05)", border: "1px solid var(--border-subtle)", borderRadius: "6px", color: "var(--text-primary)" }}>
                                <option value="">Select...</option>
                                <option value="not sold">Not Sold</option>
                                <option value="sold">Sold</option>
                                <option value="reserved">Reserved</option>
                                <option value="faulty">Faulty</option>
                            </select>
                        ) : field === "profitPercentage" ? (
                            <select value={value} onChange={e => setValue(e.target.value)}
                                style={{ width: "100%", padding: "0.6rem", background: "rgba(255,255,255,0.05)", border: "1px solid var(--border-subtle)", borderRadius: "6px", color: "var(--text-primary)" }}>
                                <option value="">Select...</option>
                                {KNOWN_PROFIT_PERCENTAGES.map(p => (
                                    <option key={p.value} value={p.value}>{p.label} (×{p.value})</option>
                                ))}
                            </select>
                        ) : field === "vendor" ? (
                            <select value={value} onChange={e => setValue(e.target.value)}
                                style={{ width: "100%", padding: "0.6rem", background: "rgba(255,255,255,0.05)", border: "1px solid var(--border-subtle)", borderRadius: "6px", color: "var(--text-primary)" }}>
                                <option value="">Select...</option>
                                {vendors.map(v => <option key={v} value={v}>{v}</option>)}
                            </select>
                        ) : (
                            <input type="number" value={value} onChange={e => setValue(e.target.value)} placeholder="Enter value"
                                step={field === "discountPercentage" ? "0.05" : "0.5"}
                                style={{ width: "100%", padding: "0.6rem", background: "rgba(255,255,255,0.05)", border: "1px solid var(--border-subtle)", borderRadius: "6px", color: "var(--text-primary)" }} />
                        )}
                    </div>
                    <div>
                        <label style={{ fontSize: "0.75rem", color: "var(--text-secondary)", display: "block", marginBottom: "0.25rem" }}>Filter Vendor</label>
                        <select value={vendorFilter} onChange={e => setVendorFilter(e.target.value)}
                            style={{ width: "100%", padding: "0.6rem", background: "rgba(255,255,255,0.05)", border: "1px solid var(--border-subtle)", borderRadius: "6px", color: "var(--text-primary)" }}>
                            <option value="">All Vendors</option>
                            {vendors.map(v => <option key={v} value={v}>{v}</option>)}
                        </select>
                    </div>
                    <button className="btn btn-primary" onClick={handleBulkUpdate}
                        disabled={updating || selectedIds.size === 0 || !value}
                        style={{ padding: "0.6rem 1.5rem", whiteSpace: "nowrap" }}>
                        {updating ? "Updating..." : `Update ${selectedIds.size} Items`}
                    </button>
                </div>

                {result && (
                    <p style={{ marginTop: "1rem", color: "#4ade80", fontSize: "0.85rem" }}>
                        ✅ Updated {result.count} items successfully
                    </p>
                )}
            </div>

            {/* Search */}
            <div style={{ marginBottom: "1rem" }}>
                <input type="text" value={filter} onChange={e => setFilter(e.target.value)}
                    placeholder="🔍 Search items..."
                    style={{ width: "100%", padding: "0.75rem", background: "rgba(255,255,255,0.05)", border: "1px solid var(--border-subtle)", borderRadius: "8px", color: "var(--text-primary)", fontSize: "0.9rem" }} />
            </div>

            {/* Item List */}
            <div className="card" style={{ padding: "0", overflow: "hidden" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.8rem" }}>
                    <thead>
                        <tr style={{ background: "rgba(0,0,0,0.3)", color: "var(--color-brand-gold)", textTransform: "uppercase", fontSize: "0.7rem", letterSpacing: "0.05em" }}>
                            <th style={{ padding: "0.75rem 0.5rem", width: "40px" }}>
                                <input type="checkbox" checked={selectedIds.size === filtered.length && filtered.length > 0}
                                    onChange={selectAll} />
                            </th>
                            <th style={{ padding: "0.75rem 0.5rem", textAlign: "left" }}>Vendor</th>
                            <th style={{ padding: "0.75rem 0.5rem", textAlign: "left" }}>Item Detail</th>
                            <th style={{ padding: "0.75rem 0.5rem", textAlign: "left" }}>Code</th>
                            <th style={{ padding: "0.75rem 0.5rem", textAlign: "right" }}>INR</th>
                            <th style={{ padding: "0.75rem 0.5rem", textAlign: "right" }}>GBP Base</th>
                            <th style={{ padding: "0.75rem 0.5rem", textAlign: "center" }}>Profit %</th>
                            <th style={{ padding: "0.75rem 0.5rem", textAlign: "right" }}>TAG</th>
                            <th style={{ padding: "0.75rem 0.5rem", textAlign: "center" }}>Status</th>
                        </tr>
                    </thead>
                    <tbody>
                        {filtered.map(item => (
                            <tr key={item.id}
                                onClick={() => toggleSelect(item.id)}
                                style={{
                                    borderBottom: "1px solid rgba(255,255,255,0.04)",
                                    cursor: "pointer",
                                    background: selectedIds.has(item.id) ? "rgba(212, 175, 55, 0.08)" : "transparent",
                                }}>
                                <td style={{ padding: "0.5rem", textAlign: "center" }}>
                                    <input type="checkbox" checked={selectedIds.has(item.id)} onChange={() => toggleSelect(item.id)} />
                                </td>
                                <td style={{ padding: "0.5rem" }}>{item.vendor}</td>
                                <td style={{ padding: "0.5rem" }}>{item.itemDetail}</td>
                                <td style={{ padding: "0.5rem", color: "var(--color-brand-gold)" }}>{item.codeSerialNumber}</td>
                                <td style={{ padding: "0.5rem", textAlign: "right" }}>₹{item.priceINR}</td>
                                <td style={{ padding: "0.5rem", textAlign: "right" }}>{formatGBP(item.gbpPrice)}</td>
                                <td style={{ padding: "0.5rem", textAlign: "center" }}>{Math.round(item.profitPercentage * 100)}%</td>
                                <td style={{ padding: "0.5rem", textAlign: "right", color: "var(--color-brand-gold)" }}>{formatGBP(item.tagPrice)}</td>
                                <td style={{ padding: "0.5rem", textAlign: "center" }}>
                                    <span style={{
                                        fontSize: "0.7rem",
                                        padding: "0.15rem 0.5rem",
                                        borderRadius: "4px",
                                        background: item.status === "sold" ? "rgba(34,197,94,0.1)" :
                                            item.status === "faulty" ? "rgba(239,68,68,0.12)" :
                                                item.status === "reserved" ? "rgba(234,179,8,0.1)" : "transparent",
                                        color: item.status === "sold" ? "#4ade80" :
                                            item.status === "faulty" ? "#f87171" :
                                                item.status === "reserved" ? "#fbbf24" : "#22c55e",
                                    }}>
                                        {item.status || "available"}
                                    </span>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
                {filtered.length === 0 && (
                    <p style={{ padding: "2rem", textAlign: "center", color: "var(--text-secondary)" }}>No items found</p>
                )}
            </div>

            <p style={{ color: "var(--text-secondary)", fontSize: "0.8rem", marginTop: "1rem" }}>
                {filtered.length} items shown · {selectedIds.size} selected
            </p>
        </div>
    );
}
