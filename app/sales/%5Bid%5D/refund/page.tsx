"use client";

import { useState, useEffect } from "react";
import { db, SaleTransaction } from "../../../services/db";
import { formatGBP } from "../../../services/pricingEngine";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";

export default function RefundPage() {
    const { id } = useParams();
    const router = useRouter();
    const [sale, setSale] = useState<SaleTransaction | null>(null);
    const [reason, setReason] = useState("");
    const [returnToStock, setReturnToStock] = useState(true);
    const [isApproved, setIsApproved] = useState(false);

    useEffect(() => { loadData(); }, [id]);

    const loadData = async () => {
        const found = await db.sales.get(id as string);
        if (found) setSale(found);
    };

    const handleRefund = async () => {
        if (!sale || !isApproved) return;

        try {
            // Log refund in audit
            await db.auditLog.add({
                id: crypto.randomUUID(),
                userId: 'manager',
                userName: 'Manager',
                userRole: 'manager',
                action: 'refund',
                entityType: 'sale',
                entityId: sale.id,
                entityDescription: `Refunded sale for item ${sale.itemCode}. Reason: ${reason}`,
                changes: { status: 'refunded', returnToStock },
                timestamp: new Date().toISOString()
            });

            // Return item to inventory if requested
            if (returnToStock) {
                const item = await db.items.where('codeSerialNumber').equals(sale.itemCode).first();
                if (item) {
                    await db.items.update(item.id, {
                        status: 'not sold' as const,
                        soldPrice: undefined,
                        profitAmount: undefined,
                        saleLocation: undefined,
                        updatedAt: new Date().toISOString(),
                    });
                }
            }

            // Remove sale record
            await db.sales.delete(sale.id);
            alert("Refund processed successfully.");
            router.push("/sales");
        } catch (error: any) {
            alert(`Error: ${error.message}`);
        }
    };

    if (!sale) return <div className="container" style={{ padding: "3rem" }}>Sale not found.</div>;

    return (
        <div className="container" style={{ padding: "2rem", maxWidth: "600px" }}>
            <header style={{ marginBottom: "2rem" }}>
                <Link href="/sales" style={{ color: "var(--text-secondary)", fontSize: "0.85rem" }}>← Back to Sales</Link>
                <h1 style={{ marginTop: "0.5rem" }}>Process Refund</h1>
            </header>

            <div className="card" style={{ marginBottom: "1.5rem", padding: "1.25rem" }}>
                <h3 style={{ marginBottom: "1rem", color: "var(--text-secondary)", fontSize: "0.9rem" }}>Sale Details</h3>
                <div style={{ display: "grid", gap: "0.5rem", fontSize: "0.9rem" }}>
                    <div style={{ display: "flex", justifyContent: "space-between" }}><span>Item:</span><span style={{ fontWeight: 600 }}>{sale.itemCode} — {sale.itemDetail}</span></div>
                    <div style={{ display: "flex", justifyContent: "space-between" }}><span>Customer:</span><span>{sale.customerName || 'Guest'}</span></div>
                    <div style={{ display: "flex", justifyContent: "space-between" }}><span>Sold Price:</span><span style={{ color: "var(--color-brand-gold)", fontWeight: 600 }}>{formatGBP(sale.soldPrice)}</span></div>
                    <div style={{ display: "flex", justifyContent: "space-between" }}><span>Date:</span><span>{new Date(sale.soldDate).toLocaleDateString()}</span></div>
                </div>
            </div>

            <div className="card" style={{ display: "grid", gap: "1.5rem", padding: "1.25rem" }}>
                <div>
                    <label style={{ display: "block", marginBottom: "0.5rem" }}>Refund Reason</label>
                    <select className="input-field" style={{ width: "100%" }} value={reason} onChange={(e) => setReason(e.target.value)}>
                        <option value="">-- Select Reason --</option>
                        <option value="change_of_mind">Customer change of mind</option>
                        <option value="faulty_item">Faulty item</option>
                        <option value="wrong_size">Wrong size/fit</option>
                        <option value="other">Other</option>
                    </select>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
                    <input type="checkbox" id="returnStock" checked={returnToStock} onChange={(e) => setReturnToStock(e.target.checked)} />
                    <label htmlFor="returnStock">Return item to inventory?</label>
                </div>

                <div style={{ padding: "1rem", background: "rgba(239, 68, 68, 0.05)", borderRadius: "12px", border: "1px solid #ef4444" }}>
                    <h4 style={{ marginBottom: "0.5rem", color: "#ef4444" }}>Manager Approval Required</h4>
                    <button className={`btn ${isApproved ? 'btn-primary' : ''}`}
                        style={{ width: "100%", fontSize: "0.85rem", background: isApproved ? undefined : "rgba(255,255,255,0.05)", border: isApproved ? undefined : "1px solid var(--border-subtle)", color: isApproved ? undefined : "var(--text-primary)" }}
                        onClick={() => setIsApproved(true)}>
                        {isApproved ? "✓ Authorized" : "Authorize as Manager"}
                    </button>
                </div>

                <button className="btn btn-primary" style={{ padding: "1rem" }} onClick={handleRefund} disabled={!reason || !isApproved}>
                    Complete Refund
                </button>
            </div>
        </div>
    );
}
