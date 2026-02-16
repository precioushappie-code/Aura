"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createRepairJob } from "../../services/workshopService";
import Link from "next/link";

export default function NewRepairPage() {
    const router = useRouter();
    const [formData, setFormData] = useState({
        customerName: "",
        customerPhone: "",
        itemDescription: "",
        issueDescription: "",
        promiseDate: "",
        quotedPrice: 0,
        priority: "standard" as const
    });

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        const jobId = await createRepairJob({
            jobNumber: `REP-${Date.now().toString().slice(-6)}`,
            customerId: "cust-placeholder", // Should select from customer list
            customerName: formData.customerName,
            customerPhone: formData.customerPhone,
            receivedDate: new Date().toISOString(),
            promiseDate: formData.promiseDate,
            itemDescription: formData.itemDescription,
            issueDescription: formData.issueDescription,
            repairActions: "",
            estimatedCost: 0,
            actualCost: 0,
            quotedPrice: formData.quotedPrice,
            finalPrice: 0,
            depositPaid: 0,
            balanceDue: formData.quotedPrice,
            status: 'received',
            priority: formData.priority,
            receiptImages: [],
            completedImages: [],
            notes: [],
            createdBy: 'user'
        });

        router.push(`/repairs/${jobId}`);
    };

    return (
        <div className="container" style={{ maxWidth: "800px", padding: "2rem" }}>
            <header style={{ marginBottom: "2rem" }}>
                <Link href="/repairs" style={{ color: "var(--text-secondary)", fontSize: "0.9rem" }}>← BACK TO WORKSHOP</Link>
                <h1 className="text-gradient-gold" style={{ fontSize: "2.5rem", marginTop: "1rem", fontFamily: '"Playfair Display", serif' }}>Repair Intake</h1>
            </header>

            <form onSubmit={handleSubmit} style={{ background: "rgba(0,0,0,0.2)", padding: "2rem", borderRadius: "12px", border: "1px solid var(--border-subtle)" }}>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1.5rem", marginBottom: "1.5rem" }}>
                    <div>
                        <label style={{ display: "block", marginBottom: "0.5rem" }}>Customer Name</label>
                        <input
                            required
                            className="w-full bg-transparent border p-2 rounded"
                            style={{ borderColor: "var(--border-subtle)", color: "white" }}
                            value={formData.customerName}
                            onChange={e => setFormData({ ...formData, customerName: e.target.value })}
                        />
                    </div>
                    <div>
                        <label style={{ display: "block", marginBottom: "0.5rem" }}>Phone Number</label>
                        <input
                            required
                            className="w-full bg-transparent border p-2 rounded"
                            style={{ borderColor: "var(--border-subtle)", color: "white" }}
                            value={formData.customerPhone}
                            onChange={e => setFormData({ ...formData, customerPhone: e.target.value })}
                        />
                    </div>
                </div>

                <div style={{ marginBottom: "1.5rem" }}>
                    <label style={{ display: "block", marginBottom: "0.5rem" }}>Item Description</label>
                    <textarea
                        required
                        className="w-full bg-transparent border p-2 rounded"
                        style={{ borderColor: "var(--border-subtle)", color: "white", minHeight: "80px" }}
                        value={formData.itemDescription}
                        onChange={e => setFormData({ ...formData, itemDescription: e.target.value })}
                    />
                </div>

                <div style={{ marginBottom: "1.5rem" }}>
                    <label style={{ display: "block", marginBottom: "0.5rem" }}>Issue / Requirements</label>
                    <textarea
                        required
                        className="w-full bg-transparent border p-2 rounded"
                        style={{ borderColor: "var(--border-subtle)", color: "white", minHeight: "80px" }}
                        value={formData.issueDescription}
                        onChange={e => setFormData({ ...formData, issueDescription: e.target.value })}
                    />
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "1.5rem", marginBottom: "2rem" }}>
                    <div>
                        <label style={{ display: "block", marginBottom: "0.5rem" }}>Promise Date</label>
                        <input
                            required
                            type="date"
                            className="w-full bg-transparent border p-2 rounded"
                            style={{ borderColor: "var(--border-subtle)", color: "white" }}
                            value={formData.promiseDate}
                            onChange={e => setFormData({ ...formData, promiseDate: e.target.value })}
                        />
                    </div>
                    <div>
                        <label style={{ display: "block", marginBottom: "0.5rem" }}>Quoted Price (£)</label>
                        <input
                            required
                            type="number"
                            className="w-full bg-transparent border p-2 rounded"
                            style={{ borderColor: "var(--border-subtle)", color: "white" }}
                            value={formData.quotedPrice}
                            onChange={e => setFormData({ ...formData, quotedPrice: parseFloat(e.target.value) })}
                        />
                    </div>
                    <div>
                        <label style={{ display: "block", marginBottom: "0.5rem" }}>Priority</label>
                        <select
                            className="w-full bg-transparent border p-2 rounded"
                            style={{ borderColor: "var(--border-subtle)", color: "white" }}
                            value={formData.priority}
                            onChange={e => setFormData({ ...formData, priority: e.target.value as any })}
                        >
                            <option value="standard">Standard</option>
                            <option value="urgent">Urgent</option>
                            <option value="rush">Rush</option>
                        </select>
                    </div>
                </div>

                <button type="submit" className="btn btn-primary w-full" style={{ padding: "1rem" }}>
                    CREATE REPAIR JOB
                </button>
            </form>
        </div>
    );
}
