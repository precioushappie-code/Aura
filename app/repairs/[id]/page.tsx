"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import { db } from "../../services/db";
import { RepairJob } from "../../types/invoice";
import { updateRepairStatus } from "../../services/workshopService";
import Link from "next/link";

export default function RepairDetailPage() {
    const { id } = useParams();
    const [job, setJob] = useState<RepairJob | null>(null);

    useEffect(() => {
        if (id) loadData();
    }, [id]);

    const loadData = async () => {
        const found = await db.repairJobs.get(id as string);
        if (found) setJob(found);
    };

    const handleStatusUpdate = async (newStatus: RepairJob['status']) => {
        await updateRepairStatus(id as string, newStatus);
        loadData();
    };

    if (!job) return <div className="p-10">Loading repair job...</div>;

    return (
        <div className="container" style={{ maxWidth: "1000px", padding: "2rem" }}>
            <header style={{ marginBottom: "2rem" }}>
                <Link href="/repairs" style={{ color: "var(--text-secondary)", fontSize: "0.9rem" }}>← BACK TO REPAIRS</Link>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "1rem" }}>
                    <h1 className="text-gradient-gold" style={{ fontSize: "2.5rem", fontFamily: '"Playfair Display", serif' }}>
                        Job #{job.jobNumber}
                    </h1>
                    <select
                        value={job.status}
                        onChange={e => handleStatusUpdate(e.target.value as any)}
                        style={{ padding: "0.5rem 1rem", borderRadius: "8px", background: "var(--color-brand-gold)", color: "black", fontWeight: "bold", border: "none" }}
                    >
                        <option value="received">Received</option>
                        <option value="estimated">Estimated</option>
                        <option value="approved">Approved</option>
                        <option value="in_progress">In Progress</option>
                        <option value="completed">Completed</option>
                        <option value="ready">Ready for Pick-up</option>
                        <option value="delivered">Delivered</option>
                    </select>
                </div>
            </header>

            <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: "2rem" }}>
                <div style={{ display: "flex", flexDirection: "column", gap: "2rem" }}>
                    <section style={{ background: "rgba(0,0,0,0.2)", padding: "2rem", borderRadius: "12px", border: "1px solid var(--border-subtle)" }}>
                        <h3 style={{ color: "var(--color-brand-gold)", marginBottom: "1rem" }}>Item & Issue</h3>
                        <div style={{ marginBottom: "1.5rem" }}>
                            <div style={{ color: "var(--text-secondary)", fontSize: "0.8rem", marginBottom: "0.2rem" }}>ITEM DESCRIPTION</div>
                            <div>{job.itemDescription}</div>
                        </div>
                        <div>
                            <div style={{ color: "var(--text-secondary)", fontSize: "0.8rem", marginBottom: "0.2rem" }}>ISSUE / REQUIREMENTS</div>
                            <div>{job.issueDescription}</div>
                        </div>
                    </section>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: "2rem" }}>
                    <section style={{ background: "rgba(0,0,0,0.2)", padding: "2rem", borderRadius: "12px", border: "1px solid var(--border-subtle)" }}>
                        <h3 style={{ color: "var(--color-brand-gold)", marginBottom: "1rem" }}>Customer</h3>
                        <div style={{ marginBottom: "1rem" }}>
                            <div style={{ fontSize: "1.1rem", fontWeight: "bold" }}>{job.customerName}</div>
                            <div style={{ color: "var(--text-secondary)" }}>{job.customerPhone}</div>
                        </div>
                    </section>

                    <section style={{ background: "rgba(165, 121, 51, 0.1)", padding: "2rem", borderRadius: "12px", border: "1px solid var(--color-brand-gold)" }}>
                        <h3 style={{ color: "var(--color-brand-gold)", marginBottom: "1rem" }}>Financials</h3>
                        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.5rem" }}>
                            <span>Quoted Price:</span>
                            <span>£{job.quotedPrice.toFixed(2)}</span>
                        </div>
                        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.5rem" }}>
                            <span>Deposit Paid:</span>
                            <span>£{job.depositPaid.toFixed(2)}</span>
                        </div>
                        <div style={{ display: "flex", justifyContent: "space-between", marginTop: "1rem", paddingTop: "1rem", borderTop: "1px solid rgba(255,255,255,0.1)", fontWeight: "bold", fontSize: "1.2rem" }}>
                            <span>Balance Due:</span>
                            <span style={{ color: "var(--color-brand-gold)" }}>£{job.balanceDue.toFixed(2)}</span>
                        </div>
                    </section>
                </div>
            </div>
        </div>
    );
}
