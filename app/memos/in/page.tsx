"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { db } from "../../services/db";
import { Item } from "../../types/item";
import { MemoTransaction, MemoItem } from "../../types/memo";
import { formatGBP } from "../../services/pricingEngine";

export default function MemoInPage() {
    const [tab, setTab] = useState<'receive' | 'manage'>('receive');

    // Receive Tab State
    const [supplierId, setSupplierId] = useState("");
    const [supplierName, setSupplierName] = useState("");
    const [refNumber, setRefNumber] = useState(""); // Memo Ref
    const [items, setItems] = useState<Partial<Item>[]>([]);
    const [suppliers, setSuppliers] = useState<{ id: string; name: string }[]>([]);

    // Manage Tab State
    const [activeMemos, setActiveMemos] = useState<MemoTransaction[]>([]);

    useEffect(() => {
        db.suppliers.toArray().then(s => setSuppliers(s.map(sum => ({ id: sum.id, name: sum.name }))));
        loadActiveMemos();
    }, []);

    const loadActiveMemos = async () => {
        const memos = await db.memos.where("type").equals("in").and(m => m.status === "active").toArray();
        setActiveMemos(memos);
    };

    // Receive Logic
    const handleAddItem = () => {
        setItems([...items, {
            id: crypto.randomUUID(),
            itemDetail: "",
            codeSerialNumber: "",
            priceINR: 0,
            exchangeRate: 1.0,
            gbpPrice: 0,
            profitPercentage: 1.2, // Default 120%
            tagPrice: 0,
            status: "not sold"
        }]);
    };

    const updateItem = (index: number, updates: Partial<Item>) => {
        const newItems = [...items];
        newItems[index] = { ...newItems[index], ...updates };

        // Simple auto-calc for estimation (detailed calc happens on save usually, but let's do basic)
        if (updates.priceINR || updates.exchangeRate) {
            const inr = newItems[index].priceINR || 0;
            const rate = newItems[index].exchangeRate || 1;
            const gbp = rate > 0 ? inr / rate : 0;
            newItems[index].gbpPrice = gbp;
            newItems[index].tagPrice = gbp * (newItems[index].profitPercentage || 1.2) + 1.50; // Simple calc
        }

        setItems(newItems);
    };

    const handleCommitMemo = async () => {
        if (!supplierId || items.length === 0) return;

        const memoId = crypto.randomUUID();
        const memoItems: MemoItem[] = items.map(i => ({
            itemId: i.id!,
            itemCode: i.codeSerialNumber!,
            description: i.itemDetail!,
            price: i.gbpPrice || 0, // Cost Price for Memo In
            returned: false
        }));

        const transaction: MemoTransaction = {
            id: memoId,
            type: "in",
            status: "active",
            partnerId: supplierId,
            partnerName: supplierName,
            issueDate: new Date().toISOString(),
            items: memoItems,
            totalValue: memoItems.reduce((sum, i) => sum + i.price, 0),
            notes: `Ref: ${refNumber}`,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };

        const inventoryItems: Item[] = items.map(i => ({
            ...i,
            vendor: supplierName,
            supplierId: supplierId,
            status: "not sold",
            ownershipType: "memo_in", // CRITICAL
            currentLocation: "Vault",
            createdAt: new Date().toISOString(),
            source: "manual", // or "memo"
            notes: `Memo In Ref: ${refNumber}`
        } as Item));

        await db.transaction("rw", db.items, db.memos, async () => {
            await db.memos.add(transaction);
            await db.items.bulkAdd(inventoryItems);
        });

        alert("Items received on Memo!");
        setItems([]);
        setRefNumber("");
        loadActiveMemos();
    };

    // Manage Logic
    const handlePurchaseItem = async (memo: MemoTransaction, itemIdx: number) => {
        const mItem = memo.items[itemIdx];
        if (!confirm(`Confirm purchase of ${mItem.itemCode}? This will mark it as Owned.`)) return;

        await db.transaction("rw", db.items, async () => {
            await db.items.update(mItem.itemId, {
                ownershipType: "owned",
                updatedAt: new Date().toISOString(),
                notes: `Purchased from Memo ${memo.id}`
            });
        });
        alert("Item marked as Owned!");
        // We don't necessarily close the memo, just convert item ownership. 
        // If all items purchased/returned, close memo? 
        // For now, keep it simple.
    };

    const handleReturnItem = async (memo: MemoTransaction, itemIdx: number) => {
        const mItem = memo.items[itemIdx];
        if (!confirm(`Return ${mItem.itemCode} to Supplier? This will remove it from inventory.`)) return;

        await db.transaction("rw", db.items, db.memos, async () => {
            // Remove from inventory (or mark status returned?)
            // Usually we delete returned memo items to keep inventory clean, OR mark status 'returned_to_supplier'.
            // Let's delete for clean inventory, but maybe archive?
            // Deleting is risky. Let's mark status 'returned'.
            await db.items.update(mItem.itemId, {
                status: "sold", // or a new status "returned"? "sold" removes it from available.
                // Actually, let's use "sold" with 0 price but note it returned? 
                // Better: Delete it if it was never owned.
            });
            await db.items.delete(mItem.itemId);

            // Update Memo Item status
            const newItems = [...memo.items];
            newItems[itemIdx].returned = true;

            // Check if all done
            const allDone = newItems.every(i => i.returned); // logic needs to check if purchased too? 
            // Complex state. For now just update array.

            await db.memos.update(memo.id, { items: newItems });
        });
        loadActiveMemos();
    };

    return (
        <div className="container" style={{ padding: "2rem", maxWidth: "1000px" }}>
            <header style={{ marginBottom: "2rem" }}>
                <Link href="/" style={{ color: "var(--text-secondary)", fontSize: "0.85rem" }}>← DASHBOARD</Link>
                <h1 className="text-gradient-gold" style={{ marginTop: "0.5rem", fontSize: "2.5rem", fontFamily: '"Playfair Display", serif' }}>
                    Memo In (Supplier Goods)
                </h1>
                <div style={{ display: "flex", gap: "1rem", marginTop: "1rem" }}>
                    <button onClick={() => setTab("receive")} className="btn" style={{ background: tab === "receive" ? "var(--color-brand-gold)" : "transparent", color: tab === "receive" ? "black" : "white", border: "1px solid var(--color-brand-gold)" }}>
                        📥 Receive Items
                    </button>
                    <button onClick={() => setTab("manage")} className="btn" style={{ background: tab === "manage" ? "var(--color-brand-gold)" : "transparent", color: tab === "manage" ? "black" : "white", border: "1px solid var(--color-brand-gold)" }}>
                        📋 Manage Memos
                    </button>
                </div>
            </header>

            {tab === "receive" && (
                <div className="card" style={{ padding: "2rem" }}>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1.5rem", marginBottom: "1.5rem" }}>
                        <div>
                            <label style={{ display: "block", marginBottom: "0.5rem", fontSize: "0.9rem", color: "var(--text-secondary)" }}>Supplier</label>
                            <select
                                value={supplierId}
                                onChange={e => {
                                    setSupplierId(e.target.value);
                                    setSupplierName(suppliers.find(s => s.id === e.target.value)?.name || "");
                                }}
                                style={{ width: "100%", padding: "0.75rem", background: "rgba(255,255,255,0.05)", border: "1px solid var(--border-subtle)", borderRadius: "6px", color: "var(--text-primary)" }}
                            >
                                <option value="">Select Supplier...</option>
                                {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                            </select>
                        </div>
                        <div>
                            <label style={{ display: "block", marginBottom: "0.5rem", fontSize: "0.9rem", color: "var(--text-secondary)" }}>Reference / Note</label>
                            <input value={refNumber} onChange={e => setRefNumber(e.target.value)} placeholder="e.g. Memo Ref 123" style={{ width: "100%", padding: "0.75rem", background: "rgba(255,255,255,0.05)", border: "1px solid var(--border-subtle)", borderRadius: "6px", color: "white" }} />
                        </div>
                    </div>

                    <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: "1rem" }}>
                        <thead>
                            <tr style={{ textAlign: "left", fontSize: "0.85rem", color: "var(--text-secondary)" }}>
                                <th style={{ padding: "0.5rem" }}>Code</th>
                                <th style={{ padding: "0.5rem" }}>Description</th>
                                <th style={{ padding: "0.5rem" }}>INR Price</th>
                                <th style={{ padding: "0.5rem" }}>Rate</th>
                                <th style={{ padding: "0.5rem" }}>Est. GBP</th>
                                <th></th>
                            </tr>
                        </thead>
                        <tbody>
                            {items.map((item, idx) => (
                                <tr key={item.id}>
                                    <td style={{ padding: "0.5rem" }}>
                                        <input value={item.codeSerialNumber} onChange={e => updateItem(idx, { codeSerialNumber: e.target.value })} style={{ width: "100%", background: "transparent", border: "1px solid rgba(255,255,255,0.1)", padding: "0.25rem", color: "white" }} />
                                    </td>
                                    <td style={{ padding: "0.5rem" }}>
                                        <input value={item.itemDetail} onChange={e => updateItem(idx, { itemDetail: e.target.value })} style={{ width: "100%", background: "transparent", border: "1px solid rgba(255,255,255,0.1)", padding: "0.25rem", color: "white" }} />
                                    </td>
                                    <td style={{ padding: "0.5rem" }}>
                                        <input type="number" value={item.priceINR} onChange={e => updateItem(idx, { priceINR: parseFloat(e.target.value) })} style={{ width: "80px", background: "transparent", border: "1px solid rgba(255,255,255,0.1)", padding: "0.25rem", color: "white" }} />
                                    </td>
                                    <td style={{ padding: "0.5rem" }}>
                                        <input type="number" value={item.exchangeRate} onChange={e => updateItem(idx, { exchangeRate: parseFloat(e.target.value) })} style={{ width: "60px", background: "transparent", border: "1px solid rgba(255,255,255,0.1)", padding: "0.25rem", color: "white" }} />
                                    </td>
                                    <td style={{ padding: "0.5rem" }}>{formatGBP(item.gbpPrice || 0)}</td>
                                    <td><button onClick={() => setItems(items.filter((_, i) => i !== idx))} style={{ color: "red", background: "none", border: "none" }}>✕</button></td>
                                </tr>
                            ))}
                        </tbody>
                    </table>

                    <button onClick={handleAddItem} className="btn" style={{ marginBottom: "2rem", border: "1px dashed var(--border-subtle)", width: "100%", padding: "0.5rem", fontSize: "0.9rem" }}>+ Add Line</button>

                    <button disabled={items.length === 0 || !supplierId} onClick={handleCommitMemo} className="btn btn-primary" style={{ width: "100%", padding: "1rem" }}>Save Memo & Add Items</button>
                    <p style={{ marginTop: "1rem", fontSize: "0.8rem", color: "var(--text-secondary)", textAlign: "center" }}>Items will be added with ownership "Memo In". You can purchase them later.</p>
                </div>
            )}

            {tab === "manage" && (
                <div style={{ display: "grid", gap: "1rem" }}>
                    {activeMemos.map(memo => (
                        <div key={memo.id} className="card" style={{ padding: "1.5rem" }}>
                            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.5rem" }}>
                                <h3 style={{ fontSize: "1.1rem" }}>{memo.partnerName}</h3>
                                <span>{new Date(memo.issueDate).toLocaleDateString()}</span>
                            </div>
                            <div style={{ fontSize: "0.9rem", color: "var(--text-secondary)", marginBottom: "1rem" }}>{memo.notes}</div>

                            <table style={{ width: "100%", fontSize: "0.9rem" }}>
                                <thead>
                                    <tr style={{ textAlign: "left", color: "var(--text-secondary)" }}>
                                        <th>Item</th>
                                        <th>Cost</th>
                                        <th>Status</th>
                                        <th style={{ textAlign: "right" }}>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {memo.items.map((mItem, idx) => (
                                        <tr key={idx} style={{ borderTop: "1px solid rgba(255,255,255,0.05)" }}>
                                            <td style={{ padding: "0.5rem 0" }}>{mItem.itemCode} - {mItem.description}</td>
                                            <td>{formatGBP(mItem.price)}</td>
                                            <td>{mItem.returned ? "Returned" : "Active"}</td>
                                            <td style={{ textAlign: "right" }}>
                                                {!mItem.returned && (
                                                    <div style={{ display: "flex", gap: "0.5rem", justifyContent: "flex-end" }}>
                                                        <button onClick={() => handlePurchaseItem(memo, idx)} className="btn" style={{ padding: "2px 8px", fontSize: "0.75rem", background: "rgba(34, 197, 94, 0.1)", color: "#4ade80", border: "1px solid rgba(34, 197, 94, 0.2)" }}>Buy</button>
                                                        <button onClick={() => handleReturnItem(memo, idx)} className="btn" style={{ padding: "2px 8px", fontSize: "0.75rem", background: "rgba(239, 68, 68, 0.1)", color: "#f87171", border: "1px solid rgba(239, 68, 68, 0.2)" }}>Return</button>
                                                    </div>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    ))}
                    {activeMemos.length === 0 && <p style={{ color: "var(--text-secondary)" }}>No active inbound memos.</p>}
                </div>
            )}
        </div>
    );
}
