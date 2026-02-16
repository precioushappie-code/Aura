"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { getV4Reports, V4ReportData } from "../../services/reportingService";
import { formatGBP, formatProfitDisplay } from "../../services/pricingEngine";

export default function ReportsPage() {
    const [data, setData] = useState<V4ReportData | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        setLoading(true);
        try {
            const report = await getV4Reports();
            setData(report);
        } catch (error) {
            console.error("Failed to load reports:", error);
        } finally {
            setLoading(false);
        }
    };

    if (loading || !data) {
        return (
            <div style={{ display: "flex", justifyContent: "center", alignItems: "center", height: "60vh", color: "var(--color-brand-gold)" }}>
                Loading Reports...
            </div>
        );
    }

    const totalRevenue = data.profitBySupplier.reduce((sum, s) => sum + s.revenue, 0);
    const totalProfit = data.profitBySupplier.reduce((sum, s) => sum + s.profit, 0);
    const avgMargin = totalRevenue > 0 ? (totalProfit / totalRevenue) * 100 : 0;

    return (
        <div className="container" style={{ padding: "2rem", maxWidth: "1200px" }}>
            <header style={{ marginBottom: "2rem" }}>
                <Link href="/" style={{ color: "var(--text-secondary)", fontSize: "0.85rem" }}>← DASHBOARD</Link>
                <h1 className="text-gradient-gold" style={{ marginTop: "0.5rem", fontSize: "2.5rem", fontFamily: '"Playfair Display", serif' }}>
                    Executive Reports
                </h1>
                <p style={{ color: "var(--text-secondary)", fontSize: "0.9rem" }}>
                    Business intelligence based on real-time inventory and sales data.
                </p>
            </header>

            {/* ── KPI Cards ────────────────────────────────────── */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "1.5rem", marginBottom: "2rem" }}>
                <div className="card" style={{ padding: "1.5rem" }}>
                    <div style={{ fontSize: "0.8rem", color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "0.5rem" }}>Stock Value (Cost)</div>
                    <div style={{ fontSize: "1.8rem", fontWeight: 700, color: "var(--text-primary)" }}>{formatGBP(data.inventoryValue.totalCost)}</div>
                    <div style={{ fontSize: "0.8rem", color: "var(--text-secondary)", marginTop: "0.25rem" }}>
                        Tag Value: {formatGBP(data.inventoryValue.totalTag)}
                    </div>
                </div>
                <div className="card" style={{ padding: "1.5rem" }}>
                    <div style={{ fontSize: "0.8rem", color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "0.5rem" }}>Total Sales Revenue</div>
                    <div style={{ fontSize: "1.8rem", fontWeight: 700, color: "var(--color-brand-gold)" }}>{formatGBP(totalRevenue)}</div>
                    <div style={{ fontSize: "0.8rem", color: "var(--text-secondary)", marginTop: "0.25rem" }}>
                        Across {data.salesByLocation.reduce((acc, l) => acc + l.count, 0)} transactions
                    </div>
                </div>
                <div className="card" style={{ padding: "1.5rem" }}>
                    <div style={{ fontSize: "0.8rem", color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "0.5rem" }}>Total Net Profit</div>
                    <div style={{ fontSize: "1.8rem", fontWeight: 700, color: "#4ade80" }}>{formatGBP(totalProfit)}</div>
                    <div style={{ fontSize: "0.8rem", color: "var(--text-secondary)", marginTop: "0.25rem" }}>
                        Avg Margin: {Math.round(avgMargin)}%
                    </div>
                </div>
                <div className="card" style={{ padding: "1.5rem" }}>
                    <div style={{ fontSize: "0.8rem", color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "0.5rem" }}>Slow Movers (&gt;90d)</div>
                    <div style={{ fontSize: "1.8rem", fontWeight: 700, color: "#f87171" }}>{data.slowMovers.length}</div>
                    <div style={{ fontSize: "0.8rem", color: "var(--text-secondary)", marginTop: "0.25rem" }}>
                        Items needing attention
                    </div>
                </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: "2rem" }}>

                {/* ── Left Column: Tables ──────────────────────── */}
                <div style={{ display: "flex", flexDirection: "column", gap: "2rem" }}>

                    {/* Profit by Supplier */}
                    <section className="card" style={{ padding: "0", overflow: "hidden" }}>
                        <div style={{ padding: "1.5rem", borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
                            <h3 style={{ fontSize: "1.1rem", color: "var(--color-brand-gold)" }}>Profit by Supplier</h3>
                        </div>
                        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.9rem" }}>
                            <thead style={{ background: "rgba(0,0,0,0.2)", fontSize: "0.75rem", textTransform: "uppercase", color: "var(--text-secondary)" }}>
                                <tr>
                                    <th style={{ padding: "1rem", textAlign: "left" }}>Vendor</th>
                                    <th style={{ padding: "1rem", textAlign: "right" }}>Sold Qty</th>
                                    <th style={{ padding: "1rem", textAlign: "right" }}>Revenue</th>
                                    <th style={{ padding: "1rem", textAlign: "right" }}>Profit</th>
                                    <th style={{ padding: "1rem", textAlign: "right" }}>Margin</th>
                                </tr>
                            </thead>
                            <tbody>
                                {data.profitBySupplier.map((row, i) => (
                                    <tr key={i} style={{ borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
                                        <td style={{ padding: "1rem" }}>{row.vendor}</td>
                                        <td style={{ padding: "1rem", textAlign: "right" }}>{row.itemsSold}</td>
                                        <td style={{ padding: "1rem", textAlign: "right" }}>{formatGBP(row.revenue)}</td>
                                        <td style={{ padding: "1rem", textAlign: "right", color: "#4ade80" }}>{formatGBP(row.profit)}</td>
                                        <td style={{ padding: "1rem", textAlign: "right" }}>{Math.round(row.margin)}%</td>
                                    </tr>
                                ))}
                                {data.profitBySupplier.length === 0 && (
                                    <tr><td colSpan={5} style={{ padding: "2rem", textAlign: "center", color: "var(--text-secondary)" }}>No sales data yet</td></tr>
                                )}
                            </tbody>
                        </table>
                    </section>

                    {/* Slow Movers */}
                    <section className="card" style={{ padding: "0", overflow: "hidden" }}>
                        <div style={{ padding: "1.5rem", borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
                            <h3 style={{ fontSize: "1.1rem", color: "#f87171" }}>Slow Movers (Older than 90 Days)</h3>
                        </div>
                        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.9rem" }}>
                            <thead style={{ background: "rgba(0,0,0,0.2)", fontSize: "0.75rem", textTransform: "uppercase", color: "var(--text-secondary)" }}>
                                <tr>
                                    <th style={{ padding: "1rem", textAlign: "left" }}>Item</th>
                                    <th style={{ padding: "1rem", textAlign: "left" }}>Vendor</th>
                                    <th style={{ padding: "1rem", textAlign: "right" }}>Days</th>
                                    <th style={{ padding: "1rem", textAlign: "right" }}>Cost</th>
                                    <th style={{ padding: "1rem", textAlign: "right" }}>Price</th>
                                </tr>
                            </thead>
                            <tbody>
                                {data.slowMovers.slice(0, 10).map((item, i) => (
                                    <tr key={i} style={{ borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
                                        <td style={{ padding: "1rem" }}>
                                            <div style={{ fontWeight: 600 }}>{item.detail}</div>
                                            <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>{item.code}</div>
                                        </td>
                                        <td style={{ padding: "1rem" }}>{item.vendor}</td>
                                        <td style={{ padding: "1rem", textAlign: "right", color: "#f87171" }}>{item.daysInStock}d</td>
                                        <td style={{ padding: "1rem", textAlign: "right" }}>{formatGBP(item.cost)}</td>
                                        <td style={{ padding: "1rem", textAlign: "right" }}>{formatGBP(item.price)}</td>
                                    </tr>
                                ))}
                                {data.slowMovers.length === 0 && (
                                    <tr><td colSpan={5} style={{ padding: "2rem", textAlign: "center", color: "var(--text-secondary)" }}>No slow movers found</td></tr>
                                )}
                            </tbody>
                        </table>
                        {data.slowMovers.length > 10 && (
                            <div style={{ padding: "1rem", textAlign: "center", borderTop: "1px solid rgba(255,255,255,0.05)", fontSize: "0.85rem", color: "var(--text-secondary)" }}>
                                ...and {data.slowMovers.length - 10} more items
                            </div>
                        )}
                    </section>

                </div>

                {/* ── Right Column: Summaries ──────────────────── */}
                <div style={{ display: "flex", flexDirection: "column", gap: "2rem" }}>

                    {/* Sales by Location */}
                    <section className="card" style={{ padding: "1.5rem" }}>
                        <h3 style={{ fontSize: "1.1rem", color: "var(--text-primary)", marginBottom: "1.5rem" }}>Sales by Location</h3>
                        <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                            {data.salesByLocation.map((loc, i) => (
                                <div key={i}>
                                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.25rem", fontSize: "0.9rem" }}>
                                        <span>{loc.location}</span>
                                        <span style={{ fontWeight: 600 }}>{formatGBP(loc.revenue)}</span>
                                    </div>
                                    <div style={{ width: "100%", height: "6px", background: "rgba(255,255,255,0.1)", borderRadius: "3px" }}>
                                        <div style={{
                                            width: `${(loc.revenue / totalRevenue) * 100}%`,
                                            height: "100%",
                                            background: "var(--color-brand-gold)",
                                            borderRadius: "3px"
                                        }} />
                                    </div>
                                    <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "0.25rem" }}>
                                        {loc.count} sales · {formatGBP(loc.profit)} profit
                                    </div>
                                </div>
                            ))}
                            {data.salesByLocation.length === 0 && (
                                <p style={{ color: "var(--text-secondary)", fontSize: "0.9rem" }}>No sales recorded available.</p>
                            )}
                        </div>
                    </section>

                    {/* Inventory Value by Supplier */}
                    <section className="card" style={{ padding: "1.5rem" }}>
                        <h3 style={{ fontSize: "1.1rem", color: "var(--text-primary)", marginBottom: "1.5rem" }}>Inventory Value</h3>
                        <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                            {data.inventoryValue.bySupplier.slice(0, 8).map((supp, i) => (
                                <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "0.9rem" }}>
                                    <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: "150px" }}>
                                        {supp.vendor}
                                    </span>
                                    <div style={{ textAlign: "right" }}>
                                        <div style={{ fontWeight: 600 }}>{formatGBP(supp.cost)}</div>
                                        <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>{supp.count} items</div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>

                    {/* Faulty Items */}
                    <section className="card" style={{ padding: "1.5rem", background: "rgba(239,68,68,0.05)", border: "1px solid rgba(239,68,68,0.2)" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                            <div>
                                <h3 style={{ fontSize: "1.1rem", color: "#f87171", marginBottom: "0.25rem" }}>Faulty Items</h3>
                                <p style={{ fontSize: "0.85rem", color: "var(--text-secondary)" }}>Require action or return</p>
                            </div>
                            <div style={{ textAlign: "right" }}>
                                <div style={{ fontSize: "1.5rem", fontWeight: 700, color: "#f87171" }}>{data.faultyItems.count}</div>
                                <div style={{ fontSize: "0.8rem", color: "var(--text-secondary)" }}>Value: {formatGBP(data.faultyItems.totalCost)}</div>
                            </div>
                        </div>
                    </section>

                </div>
            </div>
        </div>
    );
}
