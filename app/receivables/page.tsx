"use client";

import { useEffect, useState } from "react";
import { db } from "../services/db";
import { getReceivablesDashboard, CustomerReceivableSummary } from "../services/receivablesService";
import { formatCurrency } from "../services/pricingService";
import Link from "next/link";

export default function ReceivablesDashboard() {
    const [summaries, setSummaries] = useState<CustomerReceivableSummary[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        const data = await getReceivablesDashboard();
        setSummaries(data);
        setLoading(false);
    };

    const totalOutstanding = summaries.reduce((sum, s) => sum + s.totalOutstanding, 0);
    const totalOverdue = summaries.reduce((sum, s) => sum + s.overdueAmount, 0);

    return (
        <div className="container" style={{ padding: "2rem" }}>
            <header style={{ marginBottom: "2rem" }}>
                <Link href="/sales" style={{ color: "var(--text-secondary)" }}>← Back to Sales</Link>
                <h1 style={{ marginTop: "0.5rem" }}>Customer Receivables</h1>
            </header>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "1rem", marginBottom: "2rem" }}>
                <div className="card">
                    <h3 style={{ fontSize: "0.9rem", color: "var(--text-secondary)" }}>Total Outstanding</h3>
                    <p style={{ fontSize: "1.75rem", fontWeight: "bold", color: "var(--text-accent)" }}>
                        {formatCurrency(totalOutstanding, "GBP")}
                    </p>
                </div>
                <div className="card">
                    <h3 style={{ fontSize: "0.9rem", color: "var(--text-secondary)" }}>Total Overdue</h3>
                    <p style={{ fontSize: "1.75rem", fontWeight: "bold", color: "#ef4444" }}>
                        {formatCurrency(totalOverdue, "GBP")}
                    </p>
                </div>
                <div className="card">
                    <h3 style={{ fontSize: "0.9rem", color: "var(--text-secondary)" }}>Active Debtors</h3>
                    <p style={{ fontSize: "1.75rem", fontWeight: "bold" }}>{summaries.length}</p>
                </div>
            </div>

            <div className="card" style={{ padding: 0, overflow: "hidden" }}>
                <table style={{ width: "100%", borderCollapse: "collapse" }}>
                    <thead style={{ background: "rgba(255,255,255,0.05)" }}>
                        <tr style={{ textAlign: "left" }}>
                            <th style={{ padding: "1rem" }}>Customer</th>
                            <th style={{ padding: "1rem" }}>Total Debt</th>
                            <th style={{ padding: "1rem" }}>Overdue</th>
                            <th style={{ padding: "1rem" }}>Aging (0-30 / 31-60 / 61+)</th>
                            <th style={{ padding: "1rem" }}>Status</th>
                            <th style={{ padding: "1rem" }}>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <tr><td colSpan={6} style={{ padding: "2rem", textAlign: "center" }}>Loading receivables...</td></tr>
                        ) : summaries.length === 0 ? (
                            <tr><td colSpan={6} style={{ padding: "2rem", textAlign: "center" }}>No outstanding receivables found.</td></tr>
                        ) : (
                            summaries.map(s => (
                                <tr key={s.customerId} style={{ borderTop: "1px solid var(--border-subtle)" }}>
                                    <td style={{ padding: "1rem" }}>
                                        <div style={{ fontWeight: "bold" }}>{s.customerName}</div>
                                        <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>{s.activePlans} active plans</div>
                                    </td>
                                    <td style={{ padding: "1rem", fontWeight: "bold" }}>{formatCurrency(s.totalOutstanding, "GBP")}</td>
                                    <td style={{ padding: "1rem", color: s.overdueAmount > 0 ? "#ef4444" : "inherit" }}>
                                        {formatCurrency(s.overdueAmount, "GBP")}
                                    </td>
                                    <td style={{ padding: "1rem", fontSize: "0.85rem" }}>
                                        {formatCurrency(s.agingBuckets.current, "GBP")} / {formatCurrency(s.agingBuckets.overdue30, "GBP")} / {formatCurrency(s.agingBuckets.overdue60 + s.agingBuckets.overdue90, "GBP")}
                                    </td>
                                    <td style={{ padding: "1rem" }}>
                                        <span style={{
                                            padding: "2px 8px", borderRadius: "12px", fontSize: "0.7rem",
                                            background: s.riskStatus === 'overdue' ? "rgba(239, 68, 68, 0.2)" : s.riskStatus === 'at_risk' ? "rgba(245, 158, 11, 0.2)" : "rgba(34, 197, 94, 0.2)",
                                            color: s.riskStatus === 'overdue' ? "#ef4444" : s.riskStatus === 'at_risk' ? "#f59e0b" : "#22c55e"
                                        }}>
                                            {s.riskStatus.toUpperCase()}
                                        </span>
                                    </td>
                                    <td style={{ padding: "1rem" }}>
                                        <Link href={`/customers/${s.customerId}`} className="btn" style={{ padding: "4px 8px", fontSize: "0.75rem" }}>Profile</Link>
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
