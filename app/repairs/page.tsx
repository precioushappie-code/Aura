"use client";

import { useState, useEffect } from "react";
import { db } from "../services/db";
import { RepairJob } from "../types/invoice";
import Link from "next/link";

export default function RepairsPage() {
    const [jobs, setJobs] = useState<RepairJob[]>([]);

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        const found = await db.repairJobs.reverse().sortBy('receivedDate');
        setJobs(found);
    };

    return (
        <div className="container" style={{ padding: "2rem" }}>
            <header style={{ display: "flex", justifyContent: "space-between", marginBottom: "2rem", alignItems: "center" }}>
                <h1 className="text-gradient-gold" style={{ fontSize: "2.5rem", fontFamily: '"Playfair Display", serif' }}>Workshop: Repairs</h1>
                <Link href="/repairs/new" className="btn btn-primary">+ New Repair</Link>
            </header>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "1.5rem" }}>
                {jobs.map(job => (
                    <div key={job.id} style={{ background: "rgba(0,0,0,0.2)", padding: "1.5rem", borderRadius: "12px", border: "1px solid var(--border-subtle)" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "1rem" }}>
                            <span style={{ color: "var(--color-brand-gold)", fontWeight: "bold" }}>#{job.jobNumber}</span>
                            <span style={{ fontSize: "0.7rem", padding: "2px 6px", background: "rgba(255,255,255,0.1)", borderRadius: "4px" }}>{job.status.toUpperCase()}</span>
                        </div>
                        <h3 style={{ margin: "0 0 0.5rem 0" }}>{job.customerName}</h3>
                        <p style={{ fontSize: "0.9rem", color: "var(--text-secondary)", marginBottom: "1rem" }}>{job.itemDescription}</p>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "0.8rem" }}>
                            <span>Due: {new Date(job.promiseDate).toLocaleDateString()}</span>
                            <span style={{ fontWeight: "bold" }}>£{job.quotedPrice}</span>
                        </div>
                        <Link href={`/repairs/${job.id}`} style={{ display: "block", textAlign: "center", marginTop: "1rem", fontSize: "0.8rem", color: "var(--color-brand-gold)", textDecoration: "none" }}>View Details →</Link>
                    </div>
                ))}
            </div>
        </div>
    );
}
