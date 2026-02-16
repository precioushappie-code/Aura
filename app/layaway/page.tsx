"use client";

import { useEffect, useState } from "react";
import { db } from "../services/db";
import { getLayawayPlans, calculateLayawayHealth } from "../services/layawayService";
import { LayawayPlan } from "../types/invoice";
import { formatCurrency } from "../services/pricingService";
import Link from "next/link";

export default function LayawayManagement() {
    const [plans, setPlans] = useState<LayawayPlan[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        const data = await getLayawayPlans();
        setPlans(data);
        setLoading(false);
    };

    return (
        <div className="container" style={{ padding: "2rem" }}>
            <header style={{ marginBottom: "2rem", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                    <Link href="/sales" style={{ color: "var(--text-secondary)" }}>← Back to Sales</Link>
                    <h1 style={{ marginTop: "0.5rem" }}>Layaway Plans</h1>
                </div>
                <Link href="/layaway/new" className="btn btn-primary">+ New Plan</Link>
            </header>

            <div className="card" style={{ padding: 0, overflow: "hidden" }}>
                <table style={{ width: "100%", borderCollapse: "collapse" }}>
                    <thead style={{ background: "rgba(255,255,255,0.05)" }}>
                        <tr style={{ textAlign: "left" }}>
                            <th style={{ padding: "1rem" }}>Plan #</th>
                            <th style={{ padding: "1rem" }}>Customer</th>
                            <th style={{ padding: "1rem" }}>Item SKU</th>
                            <th style={{ padding: "1rem" }}>Total Price</th>
                            <th style={{ padding: "1rem" }}>Paid</th>
                            <th style={{ padding: "1rem" }}>Status</th>
                            <th style={{ padding: "1rem" }}>Health</th>
                            <th style={{ padding: "1rem" }}>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <tr><td colSpan={8} style={{ padding: "2rem", textAlign: "center" }}>Loading plans...</td></tr>
                        ) : plans.length === 0 ? (
                            <tr><td colSpan={8} style={{ padding: "2rem", textAlign: "center" }}>No layaway plans found.</td></tr>
                        ) : (
                            plans.map(plan => {
                                const paidAmount = plan.paymentSchedule.reduce((sum, p) => sum + (p.paidAmount || 0), 0);
                                const health = calculateLayawayHealth(plan);

                                return (
                                    <tr key={plan.id} style={{ borderTop: "1px solid var(--border-subtle)" }}>
                                        <td style={{ padding: "1rem", fontWeight: "bold" }}>{plan.planNumber}</td>
                                        <td style={{ padding: "1rem" }}>{plan.customerName}</td>
                                        <td style={{ padding: "1rem" }}>{plan.itemSku}</td>
                                        <td style={{ padding: "1rem" }}>{formatCurrency(plan.totalPrice, "GBP")}</td>
                                        <td style={{ padding: "1rem" }}>
                                            <div style={{ fontSize: "0.9rem" }}>{formatCurrency(paidAmount, "GBP")}</div>
                                            <div style={{ width: "100%", height: "4px", background: "rgba(255,255,255,0.1)", marginTop: "4px", borderRadius: "2px" }}>
                                                <div style={{ width: `${(paidAmount / plan.totalPrice) * 100}%`, height: "100%", background: "var(--color-brand-gold)", borderRadius: "2px" }} />
                                            </div>
                                        </td>
                                        <td style={{ padding: "1rem" }}>
                                            <span style={{
                                                padding: "2px 8px", borderRadius: "12px", fontSize: "0.7rem",
                                                background: plan.status === 'completed' ? "rgba(34, 197, 94, 0.2)" : "rgba(255,255,255,0.1)",
                                                color: plan.status === 'completed' ? "#22c55e" : "inherit"
                                            }}>
                                                {plan.status.toUpperCase()}
                                            </span>
                                        </td>
                                        <td style={{ padding: "1rem" }}>
                                            {plan.status === 'active' && (
                                                <span style={{
                                                    padding: "2px 8px", borderRadius: "12px", fontSize: "0.7rem",
                                                    background: health === 'overdue' ? "rgba(239, 68, 68, 0.2)" : health === 'at_risk' ? "rgba(245, 158, 11, 0.2)" : "rgba(34, 197, 94, 0.2)",
                                                    color: health === 'overdue' ? "#ef4444" : health === 'at_risk' ? "#f59e0b" : "#22c55e"
                                                }}>
                                                    {health.replace('_', ' ').toUpperCase()}
                                                </span>
                                            )}
                                        </td>
                                        <td style={{ padding: "1rem" }}>
                                            <button className="btn" style={{ padding: "4px 8px", fontSize: "0.75rem" }}>Manage</button>
                                        </td>
                                    </tr>
                                );
                            })
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
