"use client";

import { useState, useEffect } from "react";
import { db } from "../services/db";
import { MemoItem } from "../types/invoice";
import Link from "next/link";

export default function MemoPage() {
    const [memos, setMemos] = useState<MemoItem[]>([]);

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        const found = await db.memoItems.reverse().sortBy('createdAt');
        setMemos(found);
    };

    return (
        <div className="container" style={{ padding: "2rem" }}>
            <header style={{ display: "flex", justifyContent: "space-between", marginBottom: "2rem", alignItems: "center" }}>
                <h1 className="text-gradient-gold" style={{ fontSize: "2.5rem", fontFamily: '"Playfair Display", serif' }}>Customer Memos</h1>
                <button className="btn btn-primary">+ Issue New Memo</button>
            </header>

            <div style={{ background: "rgba(0,0,0,0.2)", borderRadius: "12px", border: "1px solid var(--border-subtle)", overflow: "hidden" }}>
                <table style={{ width: "100%", borderCollapse: "collapse" }}>
                    <thead>
                        <tr style={{ background: "rgba(165, 121, 51, 0.1)", textAlign: "left", color: "var(--color-brand-gold)" }}>
                            <th className="p-3">Memo #</th>
                            <th className="p-3">Customer</th>
                            <th className="p-3">SKU</th>
                            <th className="p-3">Return By</th>
                            <th className="p-3">Status</th>
                            <th className="p-3">Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {memos.map(memo => (
                            <tr key={memo.id} style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                                <td className="p-3">{memo.memoNumber}</td>
                                <td className="p-3">{memo.customerName}</td>
                                <td className="p-3"><Link href={`/items/${memo.itemSku}`}>{memo.itemSku}</Link></td>
                                <td className="p-3" style={{ color: memo.status === 'out' && new Date(memo.returnByDate) < new Date() ? "#ef4444" : "inherit" }}>
                                    {new Date(memo.returnByDate).toLocaleDateString()}
                                </td>
                                <td className="p-3">
                                    <span style={{
                                        padding: "2px 8px",
                                        borderRadius: "12px",
                                        fontSize: "0.8rem",
                                        background: memo.status === 'overdue' ? "rgba(239, 68, 68, 0.2)" : "rgba(255,255,255,0.1)"
                                    }}>
                                        {memo.status.toUpperCase()}
                                    </span>
                                </td>
                                <td className="p-3">
                                    <button className="text-xs text-blue-400 mr-2">Convert to Sale</button>
                                    <button className="text-xs text-green-400">Return</button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
