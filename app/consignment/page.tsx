"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { db } from "../services/db";
import { MemoTransaction } from "../types/memo";
import { formatGBP } from "../services/pricingEngine";

export default function ConsignmentDashboard() {
    const [memosIn, setMemosIn] = useState<MemoTransaction[]>([]);
    const [memosOut, setMemosOut] = useState<MemoTransaction[]>([]);

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        const allMemos = await db.memos.toArray();
        setMemosIn(allMemos.filter(m => m.type === "in" && m.status === "active"));
        setMemosOut(allMemos.filter(m => m.type === "out" && m.status === "active"));
    };

    const totalInValue = memosIn.reduce((sum, m) => sum + (m.totalValue || 0), 0);
    const totalOutValue = memosOut.reduce((sum, m) => sum + (m.totalValue || 0), 0);

    return (
        <div className="container" style={{ padding: "2rem" }}>
            <header style={{ marginBottom: "2rem" }}>
                <Link href="/" style={{ color: "var(--text-secondary)", fontSize: "0.85rem" }}>← DASHBOARD</Link>
                <h1 className="text-gradient-gold" style={{ marginTop: "0.5rem", fontSize: "2.5rem", fontFamily: '"Playfair Display", serif' }}>
                    Consignment & Memos
                </h1>
            </header>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "1.5rem", marginBottom: "3rem" }}>
                {/* KPI Cards */}
                <div className="card" style={{ padding: "1.5rem", background: "linear-gradient(135deg, rgba(234, 179, 8, 0.1), rgba(0,0,0,0.4))", border: "1px solid rgba(234, 179, 8, 0.2)" }}>
                    <h3 style={{ fontSize: "1rem", color: "var(--color-brand-gold)", textTransform: "uppercase", letterSpacing: "0.05em" }}>Assets on Memo (Out)</h3>
                    <p style={{ fontSize: "2.5rem", fontWeight: 700, margin: "0.5rem 0" }}>{formatGBP(totalOutValue)}</p>
                    <p style={{ color: "var(--text-secondary)", fontSize: "0.9rem" }}>{memosOut.length} active memos with customers</p>
                    <Link href="/memos/out" className="btn" style={{ marginTop: "1rem", display: "inline-block", background: "rgba(0,0,0,0.3)", border: "1px solid rgba(255,255,255,0.1)", fontSize: "0.8rem" }}>Manage Outbound →</Link>
                </div>

                <div className="card" style={{ padding: "1.5rem", background: "linear-gradient(135deg, rgba(168, 85, 247, 0.1), rgba(0,0,0,0.4))", border: "1px solid rgba(168, 85, 247, 0.2)" }}>
                    <h3 style={{ fontSize: "1rem", color: "#c084fc", textTransform: "uppercase", letterSpacing: "0.05em" }}>Stock on Memo (In)</h3>
                    <p style={{ fontSize: "2.5rem", fontWeight: 700, margin: "0.5rem 0" }}>{formatGBP(totalInValue)}</p>
                    <p style={{ color: "var(--text-secondary)", fontSize: "0.9rem" }}>{memosIn.length} active memos from suppliers</p>
                    <Link href="/memos/in" className="btn" style={{ marginTop: "1rem", display: "inline-block", background: "rgba(0,0,0,0.3)", border: "1px solid rgba(255,255,255,0.1)", fontSize: "0.8rem" }}>Manage Inbound →</Link>
                </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "2rem" }}>
                <div className="card" style={{ padding: "1.5rem" }}>
                    <h3 style={{ marginBottom: "1rem", color: "var(--text-accent)" }}>Active Outbound Memos</h3>
                    {memosOut.length === 0 ? <p style={{ color: "var(--text-secondary)" }}>No active outbound memos</p> : (
                        <table style={{ width: "100%", fontSize: "0.9rem", borderCollapse: "collapse" }}>
                            <thead>
                                <tr style={{ textAlign: "left", color: "var(--text-secondary)", borderBottom: "1px solid rgba(255,255,255,0.1)" }}>
                                    <th style={{ padding: "0.5rem" }}>Partner/Customer</th>
                                    <th style={{ padding: "0.5rem" }}>Date</th>
                                    <th style={{ padding: "0.5rem", textAlign: "right" }}>Value</th>
                                </tr>
                            </thead>
                            <tbody>
                                {memosOut.map(m => (
                                    <tr key={m.id} style={{ borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
                                        <td style={{ padding: "0.75rem 0.5rem" }}>{m.partnerName}</td>
                                        <td style={{ padding: "0.75rem 0.5rem" }}>{m.issueDate ? new Date(m.issueDate).toLocaleDateString() : "-"}</td>
                                        <td style={{ padding: "0.75rem 0.5rem", textAlign: "right", color: "var(--color-brand-gold)" }}>{formatGBP(m.totalValue || 0)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>

                <div className="card" style={{ padding: "1.5rem" }}>
                    <h3 style={{ marginBottom: "1rem", color: "var(--text-accent)" }}>Active Inbound Memos</h3>
                    {memosIn.length === 0 ? <p style={{ color: "var(--text-secondary)" }}>No active inbound memos</p> : (
                        <table style={{ width: "100%", fontSize: "0.9rem", borderCollapse: "collapse" }}>
                            <thead>
                                <tr style={{ textAlign: "left", color: "var(--text-secondary)", borderBottom: "1px solid rgba(255,255,255,0.1)" }}>
                                    <th style={{ padding: "0.5rem" }}>Supplier</th>
                                    <th style={{ padding: "0.5rem" }}>Date</th>
                                    <th style={{ padding: "0.5rem", textAlign: "right" }}>Value</th>
                                </tr>
                            </thead>
                            <tbody>
                                {memosIn.map(m => (
                                    <tr key={m.id} style={{ borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
                                        <td style={{ padding: "0.75rem 0.5rem" }}>{m.partnerName}</td>
                                        <td style={{ padding: "0.75rem 0.5rem" }}>{m.issueDate ? new Date(m.issueDate).toLocaleDateString() : "-"}</td>
                                        <td style={{ padding: "0.75rem 0.5rem", textAlign: "right", color: "#c084fc" }}>{formatGBP(m.totalValue || 0)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>
        </div>
    );
}
