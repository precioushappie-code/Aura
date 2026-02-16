"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { db } from "../../services/db";
import { Item } from "../../types/item";
import { MemoTransaction, MemoItem } from "../../types/memo";
import { formatGBP } from "../../services/pricingEngine";

export default function MemoOutPage() {
    const [step, setStep] = useState<1 | 2>(1);
    const [partnerName, setPartnerName] = useState("");
    const [expiryDate, setExpiryDate] = useState("");
    const [notes, setNotes] = useState("");

    // Item Selection
    const [query, setQuery] = useState("");
    const [suggestions, setSuggestions] = useState<Item[]>([]);
    const [selectedItems, setSelectedItems] = useState<Item[]>([]);

    // Active Memos
    const [activeMemos, setActiveMemos] = useState<MemoTransaction[]>([]);

    useEffect(() => {
        loadActiveMemos();
    }, []);

    const loadActiveMemos = async () => {
        const memos = await db.memos.where("type").equals("out").and(m => m.status === "active").toArray();
        setActiveMemos(memos);
    };

    // Search for items
    const handleSearch = async (q: string) => {
        setQuery(q);
        if (q.length < 2) { setSuggestions([]); return; }

        const lower = q.toLowerCase();
        // Only show items that are 'not sold' and 'owned' (or 'consignment' but not 'memo_in' if we restrict re-memo?)
        // For simplicity, allow any available item.
        const items = await db.items.filter(i =>
            (i.status === "not sold" || i.status === "") &&
            (i.codeSerialNumber.toLowerCase().includes(lower) || i.itemDetail.toLowerCase().includes(lower))
        ).limit(10).toArray();

        setSuggestions(items);
    };

    const addItem = (item: Item) => {
        if (selectedItems.find(i => i.id === item.id)) return;
        setSelectedItems([...selectedItems, item]);
        setQuery("");
        setSuggestions([]);
    };

    const removeItem = (id: string) => {
        setSelectedItems(selectedItems.filter(i => i.id !== id));
    };

    const handleCreateMemo = async () => {
        if (!partnerName || selectedItems.length === 0) return;

        const memoId = crypto.randomUUID();
        const memoItems: MemoItem[] = selectedItems.map(i => ({
            itemId: i.id,
            itemCode: i.codeSerialNumber,
            description: i.itemDetail,
            price: i.postDiscountPrice || i.tagPrice, // Memo price is usually selling price
            returned: false
        }));

        const transaction: MemoTransaction = {
            id: memoId,
            type: "out",
            status: "active",
            partnerId: partnerName, // Using name as ID for simplicity on Outbound for now
            partnerName: partnerName,
            issueDate: new Date().toISOString(),
            expiryDate: expiryDate || undefined,
            items: memoItems,
            totalValue: memoItems.reduce((sum, i) => sum + i.price, 0),
            notes: notes,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };

        await db.transaction("rw", db.items, db.memos, async () => {
            // 1. Create Memo Record
            await db.memos.add(transaction);

            // 2. Update Items
            for (const item of selectedItems) {
                await db.items.update(item.id, {
                    status: "reserved",
                    currentLocation: `Memo: ${partnerName}`,
                    updatedAt: new Date().toISOString(),
                    notes: item.notes ? `${item.notes}\nOn Memo to ${partnerName}` : `On Memo to ${partnerName}`
                });
            }
        });

        alert("Memo created successfully!");
        setStep(1);
        setPartnerName("");
        setSelectedItems([]);
        loadActiveMemos();
    };

    const handleReturnMemo = async (memo: MemoTransaction) => {
        if (!confirm("Mark all items in this memo as returned?")) return;

        await db.transaction("rw", db.items, db.memos, async () => {
            // 1. Update Memo
            await db.memos.update(memo.id, { status: "completed", completedDate: new Date().toISOString() });

            // 2. Update Items
            for (const mItem of memo.items) {
                await db.items.update(mItem.itemId, {
                    status: "not sold",
                    currentLocation: "Vault", // Return to vault
                    updatedAt: new Date().toISOString()
                });
            }
        });
        loadActiveMemos();
    };

    return (
        <div className="container" style={{ padding: "2rem", maxWidth: "1000px" }}>
            <header style={{ marginBottom: "2rem" }}>
                <Link href="/" style={{ color: "var(--text-secondary)", fontSize: "0.85rem" }}>← DASHBOARD</Link>
                <h1 className="text-gradient-gold" style={{ marginTop: "0.5rem", fontSize: "2.5rem", fontFamily: '"Playfair Display", serif' }}>
                    Memo Out (Approvals)
                </h1>
                <p style={{ color: "var(--text-secondary)" }}>
                    Send items to customers or partners for approval.
                </p>
            </header>

            {/* Create New Memo Section */}
            <div className="card" style={{ padding: "2rem", marginBottom: "3rem" }}>
                <h3 style={{ fontSize: "1.2rem", fontWeight: 700, marginBottom: "1.5rem", color: "var(--color-brand-gold)" }}>Create New Memo</h3>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1.5rem", marginBottom: "1.5rem" }}>
                    <div>
                        <label style={{ display: "block", marginBottom: "0.5rem", fontSize: "0.9rem", color: "var(--text-secondary)" }}>Customer / Partner Name</label>
                        <input
                            value={partnerName}
                            onChange={e => setPartnerName(e.target.value)}
                            placeholder="e.g. A-List Celebrity Stylist"
                            style={{ width: "100%", padding: "0.75rem", background: "rgba(255,255,255,0.05)", border: "1px solid var(--border-subtle)", borderRadius: "8px", color: "white" }}
                        />
                    </div>
                    <div>
                        <label style={{ display: "block", marginBottom: "0.5rem", fontSize: "0.9rem", color: "var(--text-secondary)" }}>Expiry / Expected Return</label>
                        <input
                            type="date"
                            value={expiryDate}
                            onChange={e => setExpiryDate(e.target.value)}
                            style={{ width: "100%", padding: "0.75rem", background: "rgba(255,255,255,0.05)", border: "1px solid var(--border-subtle)", borderRadius: "8px", color: "white" }}
                        />
                    </div>
                </div>

                <div style={{ marginBottom: "1.5rem" }}>
                    <label style={{ display: "block", marginBottom: "0.5rem", fontSize: "0.9rem", color: "var(--text-secondary)" }}>Add Items</label>
                    <div style={{ position: "relative" }}>
                        <input
                            value={query}
                            onChange={e => handleSearch(e.target.value)}
                            placeholder="Scan SKU or Search Item Name..."
                            style={{ width: "100%", padding: "0.75rem", background: "rgba(255,255,255,0.05)", border: "1px solid var(--border-subtle)", borderRadius: "8px", color: "white" }}
                        />
                        {suggestions.length > 0 && (
                            <div style={{ position: "absolute", top: "100%", left: 0, right: 0, background: "#1a1a1a", border: "1px solid var(--border-subtle)", borderRadius: "8px", zIndex: 10, maxHeight: "200px", overflowY: "auto", boxShadow: "0 10px 30px rgba(0,0,0,0.5)" }}>
                                {suggestions.map(s => (
                                    <div key={s.id} onClick={() => addItem(s)} style={{ padding: "0.75rem", cursor: "pointer", borderBottom: "1px solid rgba(255,255,255,0.05)", display: "flex", justifyContent: "space-between" }}>
                                        <span>{s.codeSerialNumber} - {s.itemDetail}</span>
                                        <span style={{ color: "var(--color-brand-gold)" }}>{formatGBP(s.tagPrice)}</span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                {selectedItems.length > 0 && (
                    <div style={{ marginBottom: "2rem" }}>
                        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.9rem" }}>
                            <thead>
                                <tr style={{ textAlign: "left", color: "var(--text-secondary)", borderBottom: "1px solid rgba(255,255,255,0.1)" }}>
                                    <th style={{ padding: "0.75rem" }}>Code</th>
                                    <th style={{ padding: "0.75rem" }}>Item</th>
                                    <th style={{ padding: "0.75rem", textAlign: "right" }}>Value</th>
                                    <th></th>
                                </tr>
                            </thead>
                            <tbody>
                                {selectedItems.map(item => (
                                    <tr key={item.id} style={{ borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
                                        <td style={{ padding: "0.75rem" }}>{item.codeSerialNumber}</td>
                                        <td style={{ padding: "0.75rem" }}>{item.itemDetail}</td>
                                        <td style={{ padding: "0.75rem", textAlign: "right" }}>{formatGBP(item.postDiscountPrice || item.tagPrice)}</td>
                                        <td style={{ padding: "0.75rem", textAlign: "right" }}>
                                            <button onClick={() => removeItem(item.id)} style={{ color: "#f87171", background: "none", border: "none", cursor: "pointer" }}>✕</button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                            <tfoot>
                                <tr>
                                    <td colSpan={2} style={{ padding: "1rem", textAlign: "right", fontWeight: 700 }}>Total Value:</td>
                                    <td style={{ padding: "1rem", textAlign: "right", fontWeight: 700, color: "var(--color-brand-gold)" }}>
                                        {formatGBP(selectedItems.reduce((s, i) => s + (i.postDiscountPrice || i.tagPrice), 0))}
                                    </td>
                                    <td></td>
                                </tr>
                            </tfoot>
                        </table>
                    </div>
                )}

                <div style={{ marginBottom: "1.5rem" }}>
                    <label style={{ display: "block", marginBottom: "0.5rem", fontSize: "0.9rem", color: "var(--text-secondary)" }}>Notes</label>
                    <textarea
                        value={notes}
                        onChange={e => setNotes(e.target.value)}
                        placeholder="Additional details..."
                        style={{ width: "100%", padding: "0.75rem", background: "rgba(255,255,255,0.05)", border: "1px solid var(--border-subtle)", borderRadius: "8px", color: "white", minHeight: "80px" }}
                    />
                </div>

                <button
                    disabled={!partnerName || selectedItems.length === 0}
                    onClick={handleCreateMemo}
                    className="btn btn-primary"
                    style={{ width: "100%", padding: "1rem", fontSize: "1.1rem" }}
                >
                    Create Memo & Reserve Items
                </button>
            </div>

            {/* Active Memos List */}
            <div>
                <h3 style={{ fontSize: "1.2rem", fontWeight: 700, marginBottom: "1rem" }}>Active Memos</h3>
                {activeMemos.length === 0 ? (
                    <p style={{ color: "var(--text-secondary)" }}>No items currently out on memo.</p>
                ) : (
                    <div style={{ display: "grid", gap: "1rem" }}>
                        {activeMemos.map(memo => (
                            <div key={memo.id} className="card" style={{ padding: "1.5rem" }}>
                                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "1rem" }}>
                                    <div>
                                        <h4 style={{ fontSize: "1.1rem", marginBottom: "0.25rem" }}>{memo.partnerName}</h4>
                                        <div style={{ fontSize: "0.85rem", color: "var(--text-secondary)" }}>
                                            Issued: {new Date(memo.issueDate).toLocaleDateString()} • Exp: {memo.expiryDate ? new Date(memo.expiryDate).toLocaleDateString() : 'N/A'}
                                        </div>
                                    </div>
                                    <div style={{ textAlign: "right" }}>
                                        <div style={{ fontSize: "1.1rem", fontWeight: 700, color: "var(--color-brand-gold)" }}>{formatGBP(memo.totalValue)}</div>
                                        <div style={{ fontSize: "0.85rem", color: "var(--text-secondary)" }}>{memo.items.length} items</div>
                                    </div>
                                </div>
                                <div style={{ marginBottom: "1rem", fontSize: "0.9rem" }}>
                                    {memo.items.map(i => i.itemCode).join(", ")}
                                </div>
                                <button
                                    onClick={() => handleReturnMemo(memo)}
                                    className="btn"
                                    style={{ background: "rgba(255,255,255,0.05)", border: "1px solid var(--border-subtle)", fontSize: "0.85rem", width: "100%" }}
                                >
                                    Mark All Returned
                                </button>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
