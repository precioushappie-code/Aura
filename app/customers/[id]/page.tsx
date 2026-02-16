"use client";

import { useState, useEffect } from "react";
import { db, SaleTransaction } from "../../services/db";
import { Customer, LayawayPlan, Payment } from "../../types/invoice";
import { getCustomerReceivableSummary, CustomerReceivableSummary } from "../../services/receivablesService";
import { formatCurrency } from "../../services/pricingService";
import Link from "next/link";
import { useParams } from "next/navigation";

export default function CustomerProfile() {
    const { id } = useParams();
    const [customer, setCustomer] = useState<Customer | null>(null);
    const [debtSummary, setDebtSummary] = useState<CustomerReceivableSummary | null>(null);
    const [sales, setSales] = useState<SaleTransaction[]>([]);
    const [plans, setPlans] = useState<LayawayPlan[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        loadData();
    }, [id]);

    const loadData = async () => {
        const [cust, debt, history, layaways] = await Promise.all([
            db.customers.get(id as string),
            getCustomerReceivableSummary(id as string),
            db.sales.where('customerId').equals(id as string).toArray(),
            db.layawayPlans.where('customerId').equals(id as string).toArray()
        ]);

        if (cust) setCustomer(cust);
        setDebtSummary(debt);
        setSales(history.sort((a, b) => new Date(b.soldDate).getTime() - new Date(a.soldDate).getTime()));
        setPlans(layaways);
        setLoading(false);
    };

    if (loading) return <div className="container p-8">Loading customer profile...</div>;
    if (!customer) return <div className="container p-8">Customer not found.</div>;

    return (
        <div className="container" style={{ padding: "2rem" }}>
            <header style={{ marginBottom: "2rem", display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                <div>
                    <Link href="/receivables" style={{ color: "var(--text-secondary)" }}>← Back to Receivables</Link>
                    <h1 style={{ marginTop: "0.5rem" }}>{customer.name}</h1>
                    <div style={{ display: "flex", gap: "0.5rem", marginTop: "0.5rem" }}>
                        {customer.vipStatus && (
                            <span style={{ padding: "2px 8px", background: "var(--color-brand-gold)", color: "black", borderRadius: "12px", fontSize: "0.75rem", fontWeight: "bold" }}>
                                VIP MEMBER
                            </span>
                        )}
                        <span style={{ fontSize: "0.9rem", color: "var(--text-secondary)" }}>{customer.email || 'No email'} | {customer.phone || 'No phone'}</span>
                    </div>
                </div>

                <div style={{ textAlign: "right" }}>
                    <div style={{ fontSize: "0.85rem", color: "var(--text-secondary)" }}>Total Outstanding</div>
                    <div style={{ fontSize: "2rem", fontWeight: "bold", color: debtSummary?.overdueAmount ? "#ef4444" : "var(--text-accent)" }}>
                        {formatCurrency(debtSummary?.totalOutstanding || 0, "GBP")}
                    </div>
                </div>
            </header>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr", gap: "2rem" }}>
                <aside style={{ display: "grid", gap: "1.5rem", alignContent: "start" }}>
                    <div className="card">
                        <h3 style={{ fontSize: "1rem", marginBottom: "1rem" }}>Debt Breakdown</h3>
                        <div style={{ display: "grid", gap: "0.75rem", fontSize: "0.9rem" }}>
                            <div style={{ display: "flex", justifyContent: "space-between" }}>
                                <span>Layaway:</span>
                                <span>{formatCurrency(debtSummary?.layawayOutstanding || 0, "GBP")}</span>
                            </div>
                            <div style={{ display: "flex", justifyContent: "space-between" }}>
                                <span>Repairs:</span>
                                <span>{formatCurrency(debtSummary?.repairOutstanding || 0, "GBP")}</span>
                            </div>
                            <div style={{ display: "flex", justifyContent: "space-between", color: "#ef4444" }}>
                                <span>Overdue:</span>
                                <span>{formatCurrency(debtSummary?.overdueAmount || 0, "GBP")}</span>
                            </div>
                        </div>
                    </div>

                    <div className="card" style={{ background: "rgba(165, 121, 51, 0.1)", border: "1px solid var(--color-brand-gold)" }}>
                        <h3 style={{ fontSize: "1rem", marginBottom: "1rem", color: "var(--color-brand-gold)" }}>VIP Benefits</h3>
                        <p style={{ fontSize: "0.85rem", marginBottom: "0.5rem" }}>Eligible for <strong>{customer.discountEligible}%</strong> discount on all items.</p>
                        <p style={{ fontSize: "0.85rem" }}>Loyalty Points: <strong>{customer.points}</strong></p>
                    </div>
                </aside>

                <main style={{ display: "grid", gap: "2rem" }}>
                    <section>
                        <h2 style={{ marginBottom: "1rem" }}>Active Layaway Plans</h2>
                        {plans.filter(p => p.status === 'active').length === 0 ? (
                            <p style={{ color: "var(--text-secondary)" }}>No active layaway plans.</p>
                        ) : (
                            <div style={{ display: "grid", gap: "1rem" }}>
                                {plans.filter(p => p.status === 'active').map(plan => {
                                    const paid = plan.paymentSchedule.reduce((sum, p) => sum + (p.paidAmount || 0), 0);
                                    return (
                                        <div key={plan.id} className="card" style={{ borderLeft: "4px solid var(--color-brand-gold)" }}>
                                            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.5rem" }}>
                                                <span style={{ fontWeight: "bold" }}>{plan.itemDescription} ({plan.itemSku})</span>
                                                <span style={{ fontSize: "0.85rem" }}>{formatCurrency(plan.totalPrice, "GBP")}</span>
                                            </div>
                                            <div style={{ fontSize: "0.85rem", color: "var(--text-secondary)", marginBottom: "0.5rem" }}>
                                                Paid: {formatCurrency(paid, "GBP")} | Remaining: {formatCurrency(plan.totalPrice - paid, "GBP")}
                                            </div>
                                            <div style={{ width: "100%", height: "6px", background: "rgba(255,255,255,0.1)", borderRadius: "3px" }}>
                                                <div style={{ width: `${(paid / plan.totalPrice) * 100}%`, height: "100%", background: "var(--color-brand-gold)", borderRadius: "3px" }} />
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </section>

                    <section>
                        <h2 style={{ marginBottom: "1rem" }}>Purchase History</h2>
                        <div className="card" style={{ padding: 0, overflow: "hidden" }}>
                            <table style={{ width: "100%", borderCollapse: "collapse" }}>
                                <thead style={{ background: "rgba(255,255,255,0.05)" }}>
                                    <tr style={{ textAlign: "left", fontSize: "0.85rem" }}>
                                        <th style={{ padding: "0.75rem 1rem" }}>Date</th>
                                        <th style={{ padding: "0.75rem 1rem" }}>Item</th>
                                        <th style={{ padding: "0.75rem 1rem" }}>Amount</th>
                                        <th style={{ padding: "0.75rem 1rem" }}>Payment</th>
                                        <th style={{ padding: "0.75rem 1rem" }}>Action</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {sales.length === 0 ? (
                                        <tr><td colSpan={5} style={{ padding: "2rem", textAlign: "center", color: "var(--text-secondary)" }}>No purchases found.</td></tr>
                                    ) : (
                                        sales.map(sale => (
                                            <tr key={sale.id} style={{ borderTop: "1px solid var(--border-subtle)", fontSize: "0.9rem" }}>
                                                <td style={{ padding: "0.75rem 1rem" }}>{new Date(sale.soldDate).toLocaleDateString()}</td>
                                                <td style={{ padding: "0.75rem 1rem" }}>{sale.itemCode}</td>
                                                <td style={{ padding: "0.75rem 1rem" }}>{formatCurrency(sale.soldPrice, "GBP")}</td>
                                                <td style={{ padding: "0.75rem 1rem", fontSize: "0.75rem" }}>{sale.paymentMode}</td>
                                                <td style={{ padding: "0.75rem 1rem" }}>
                                                    <Link href={`/sales/${sale.id}/refund`} className="text-xs" style={{ color: "#ef4444", textDecoration: "none" }}>Refund</Link>
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </section>
                </main>
            </div>
        </div>
    );
}
