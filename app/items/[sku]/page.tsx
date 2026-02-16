"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import { db } from "../../services/db";
import { Item } from "../../types/item";
import { formatGBP, formatINR, formatProfitDisplay, calculateProfit } from "../../services/pricingEngine";
import Link from "next/link";

export default function ItemDetailPage() {
    const { sku } = useParams();
    const [item, setItem] = useState<Item | null>(null);

    useEffect(() => {
        if (sku) loadData();
    }, [sku]);

    const loadData = async () => {
        const found = await db.items.where('codeSerialNumber').equals(sku as string).first();
        if (found) setItem(found);
    };

    if (!item) return (
        <div className="container" style={{ padding: "3rem", textAlign: "center" }}>
            <p style={{ color: "var(--text-secondary)", fontSize: "1.1rem" }}>Loading SKU: {sku}...</p>
        </div>
    );

    const profit = item.soldPrice ? calculateProfit(item.soldPrice, item.gbpPrice) : 0;

    const costRows = [
        { label: 'Price in INR', value: formatINR(item.priceINR), formula: 'Column E', color: 'var(--text-primary)' },
        { label: 'Exchange Rate', value: `${item.exchangeRate}`, formula: 'Reference!B2', color: 'var(--text-secondary)' },
        { label: 'GBP Price (Base)', value: formatGBP(item.gbpPrice), formula: '= E ÷ Rate', color: 'var(--text-primary)', divider: true },
        { label: `Profit (${formatProfitDisplay(item.profitPercentage)})`, value: `+${formatGBP(item.gbpPrice * item.profitPercentage)}`, formula: `= F × ${item.profitPercentage}`, color: 'var(--color-brand-gold)' },
        { label: 'Price after Profit', value: formatGBP(item.priceAfterProfit), formula: '= F + (F × G)', color: 'var(--text-primary)' },
        { label: 'Expenses (fixed)', value: `+${formatGBP(item.expensesGBP)}`, formula: 'Column I', color: 'var(--text-secondary)' },
        { label: 'TAG PRICE', value: formatGBP(item.tagPrice), formula: '= H + I', color: 'var(--color-brand-gold)', bold: true, divider: true },
        { label: `Discount (${Math.round(item.discountPercentage * 100)}%)`, value: `-${formatGBP(item.tagPrice * item.discountPercentage)}`, formula: '= J × K', color: '#ef4444' },
        { label: 'POST-DISCOUNT', value: formatGBP(item.postDiscountPrice), formula: '= J − (J × K)', color: '#22c55e', bold: true, divider: true },
    ];

    if (item.status === "sold" && item.soldPrice) {
        costRows.push(
            { label: 'ACTUAL SOLD PRICE', value: formatGBP(item.soldPrice), formula: 'Column N', color: '#4ade80', bold: true, divider: false },
            { label: 'PROFIT', value: formatGBP(profit), formula: '= N − F', color: profit >= 0 ? '#4ade80' : '#ef4444', bold: true, divider: false },
        );
    }

    const statusColor = item.status === 'sold' ? '#4ade80' : item.status === 'faulty' ? '#f87171' : item.status === 'reserved' ? '#fbbf24' : '#22c55e';

    return (
        <div className="container" style={{ maxWidth: "900px", padding: "2rem" }}>
            <header style={{ marginBottom: "2rem" }}>
                <Link href="/inventory" style={{ color: "var(--text-secondary)", fontSize: "0.85rem" }}>← BACK TO INVENTORY</Link>
                <h1 className="text-gradient-gold" style={{ fontSize: "2.5rem", marginTop: "0.75rem", fontFamily: '"Playfair Display", serif' }}>
                    {item.codeSerialNumber}
                </h1>
                <p style={{ color: "var(--text-secondary)", fontSize: "1.05rem" }}>{item.itemDetail}</p>
                <p style={{ color: "var(--text-secondary)", fontSize: "0.85rem", marginTop: "0.25rem" }}>Vendor: {item.vendor}</p>
            </header>

            {/* Status + Quick Info */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1.5rem", marginBottom: "2rem" }}>
                <div className="card" style={{ padding: "1.25rem" }}>
                    <h3 style={{ color: "var(--color-brand-gold)", marginBottom: "0.75rem", fontSize: "0.9rem" }}>Current Status</h3>
                    <div style={{ display: "flex", flexDirection: "column", gap: "0.6rem", fontSize: "0.9rem" }}>
                        <div><strong style={{ color: statusColor, textTransform: "uppercase" }}>{item.status || "unknown"}</strong></div>
                        <div><span style={{ color: "var(--text-secondary)" }}>Location:</span> {item.currentLocation}</div>
                        <div><span style={{ color: "var(--text-secondary)" }}>Ownership:</span> {item.ownershipType}</div>
                        {item.saleLocation && <div><span style={{ color: "var(--text-secondary)" }}>Sale Location:</span> {item.saleLocation}</div>}
                    </div>
                </div>
                <div className="card" style={{ padding: "1.25rem" }}>
                    <h3 style={{ color: "var(--color-brand-gold)", marginBottom: "0.75rem", fontSize: "0.9rem" }}>Financials</h3>
                    <div style={{ display: "flex", flexDirection: "column", gap: "0.6rem", fontSize: "0.9rem" }}>
                        <div><span style={{ color: "var(--text-secondary)" }}>Tag Price:</span> <strong style={{ color: "var(--color-brand-gold)" }}>{formatGBP(item.tagPrice)}</strong></div>
                        <div><span style={{ color: "var(--text-secondary)" }}>Final Price:</span> <strong>{formatGBP(item.postDiscountPrice)}</strong></div>
                        {item.soldPrice && <div><span style={{ color: "var(--text-secondary)" }}>Sold For:</span> <strong style={{ color: "#4ade80" }}>{formatGBP(item.soldPrice)}</strong></div>}
                        {item.notes && <div><span style={{ color: "var(--text-secondary)" }}>Notes:</span> {item.notes}</div>}
                    </div>
                </div>
            </div>

            {/* Cost Breakdown */}
            <div className="card" style={{ padding: "1.5rem" }}>
                <h3 style={{ color: "var(--color-brand-gold)", marginBottom: "1.25rem" }}>Cost Breakdown</h3>
                <div style={{ display: "flex", flexDirection: "column", gap: "0" }}>
                    {costRows.map((row, i) => (
                        <div key={i}>
                            {row.divider && <hr style={{ border: "none", borderTop: "1px solid rgba(255,255,255,0.1)", margin: "0.5rem 0" }} />}
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0.4rem 0" }}>
                                <span style={{ color: "var(--text-secondary)", fontSize: "0.85rem" }}>{row.label}</span>
                                <div style={{ display: "flex", gap: "1.5rem", alignItems: "center" }}>
                                    {/* Formula Removed */}
                                    <span style={{ color: row.color, fontWeight: row.bold ? 700 : 400, fontSize: row.bold ? "1.05rem" : "0.9rem", minWidth: "80px", textAlign: "right" }}>{row.value}</span>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}
