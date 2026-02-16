"use client";

import { useState, useEffect } from "react";
import { db } from "../../services/db";
import { Item } from "../../types/item";
import { formatGBP } from "../../services/pricingEngine";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function NewLayawayPlan() {
    const router = useRouter();
    const [inventory, setInventory] = useState<Item[]>([]);
    const [selectedItem, setSelectedItem] = useState<Item | null>(null);
    const [customerName, setCustomerName] = useState("");
    const [downPayment, setDownPayment] = useState(0);
    const [installments, setInstallments] = useState(3);
    const [frequency, setFrequency] = useState<'monthly' | 'weekly'>('monthly');

    useEffect(() => { loadData(); }, []);

    const loadData = async () => {
        const items = await db.items.where('status').anyOf('not sold', '').toArray();
        setInventory(items);
    };

    const handleCreatePlan = async () => {
        if (!selectedItem || !customerName) return;

        const schedule: { id: string; dueDate: string; amount: number; status: 'pending' | 'paid' | 'overdue' }[] = [];
        const remainingBalance = selectedItem.tagPrice - downPayment;
        const installmentAmount = Math.round((remainingBalance / installments) * 100) / 100;
        const now = new Date();

        for (let i = 1; i <= installments; i++) {
            const dueDate = new Date(now);
            if (frequency === 'monthly') dueDate.setMonth(now.getMonth() + i);
            else dueDate.setDate(now.getDate() + (i * 7));
            schedule.push({ id: crypto.randomUUID(), dueDate: dueDate.toISOString(), amount: installmentAmount, status: 'pending' });
        }

        try {
            await db.layawayPlans.add({
                id: crypto.randomUUID(),
                planNumber: `LAY-${Date.now()}`,
                customerId: '',
                customerName,
                itemSku: selectedItem.codeSerialNumber,
                itemDescription: selectedItem.itemDetail,
                totalPrice: selectedItem.tagPrice,
                downPayment,
                paymentSchedule: schedule,
                status: 'active',
                startDate: now.toISOString(),
                expectedEndDate: schedule[schedule.length - 1].dueDate,
                createdBy: 'admin',
                createdAt: now.toISOString(),
            });
            await db.items.update(selectedItem.id, { status: 'reserved' as const });
            alert("Layaway plan created!");
            router.push("/layaway");
        } catch (error: any) {
            alert(`Error: ${error.message}`);
        }
    };

    return (
        <div className="container" style={{ padding: "2rem", maxWidth: "800px" }}>
            <header style={{ marginBottom: "2rem" }}>
                <Link href="/layaway" style={{ color: "var(--text-secondary)", fontSize: "0.85rem" }}>← Back to Plans</Link>
                <h1 style={{ marginTop: "0.5rem" }}>Create Layaway Plan</h1>
            </header>

            <div className="card" style={{ display: "grid", gap: "1.5rem", padding: "1.5rem" }}>
                <div>
                    <label style={{ display: "block", marginBottom: "0.5rem" }}>Select Item</label>
                    <select className="input-field" style={{ width: "100%" }} onChange={(e) => {
                        const item = inventory.find(i => i.id === e.target.value);
                        setSelectedItem(item || null);
                        if (item) setDownPayment(Math.round(item.tagPrice * 0.2));
                    }}>
                        <option value="">-- Choose Item --</option>
                        {inventory.map(item => (
                            <option key={item.id} value={item.id}>{item.codeSerialNumber} - {item.itemDetail} ({formatGBP(item.tagPrice)})</option>
                        ))}
                    </select>
                </div>

                <div>
                    <label style={{ display: "block", marginBottom: "0.5rem" }}>Customer Name</label>
                    <input className="input-field" value={customerName} onChange={e => setCustomerName(e.target.value)} placeholder="Customer name" style={{ width: "100%" }} />
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
                    <div>
                        <label style={{ display: "block", marginBottom: "0.5rem" }}>Down Payment (£)</label>
                        <input type="number" className="input-field" style={{ width: "100%" }} value={downPayment} onChange={(e) => setDownPayment(Number(e.target.value))} />
                        <p style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "0.25rem" }}>
                            Min 20%: {selectedItem ? formatGBP(selectedItem.tagPrice * 0.2) : "—"}
                        </p>
                    </div>
                    <div>
                        <label style={{ display: "block", marginBottom: "0.5rem" }}>Remaining</label>
                        <div style={{ padding: "0.75rem", background: "rgba(255,255,255,0.05)", borderRadius: "8px" }}>
                            {selectedItem ? formatGBP(selectedItem.tagPrice - downPayment) : "—"}
                        </div>
                    </div>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
                    <div>
                        <label style={{ display: "block", marginBottom: "0.5rem" }}>Installments</label>
                        <input type="number" className="input-field" style={{ width: "100%" }} value={installments} onChange={(e) => setInstallments(Number(e.target.value))} min={2} max={12} />
                    </div>
                    <div>
                        <label style={{ display: "block", marginBottom: "0.5rem" }}>Frequency</label>
                        <select className="input-field" style={{ width: "100%" }} value={frequency} onChange={(e) => setFrequency(e.target.value as any)}>
                            <option value="monthly">Monthly</option>
                            <option value="weekly">Weekly</option>
                        </select>
                    </div>
                </div>

                {selectedItem && (
                    <div style={{ padding: "1rem", background: "rgba(165, 121, 51, 0.05)", borderRadius: "12px", border: "1px dashed var(--color-brand-gold)" }}>
                        <h4 style={{ marginBottom: "0.5rem" }}>Schedule Preview</h4>
                        <p style={{ fontSize: "0.9rem" }}>
                            {installments} payments of <strong>{formatGBP((selectedItem.tagPrice - downPayment) / installments)}</strong>
                        </p>
                    </div>
                )}

                <button className="btn btn-primary" style={{ marginTop: "1rem", padding: "1rem" }} onClick={handleCreatePlan} disabled={!selectedItem || !customerName}>
                    Create Payment Plan
                </button>
            </div>
        </div>
    );
}
