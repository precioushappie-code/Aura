"use client";

import { useState, useEffect } from "react";
import { db } from "../../services/db";
import { Item } from "../../types/item";
import Link from "next/link";

const LOCATIONS = ["Vault", "Showroom", "Workshop", "Customer"];

export default function LocationDashboard() {
    const [stats, setStats] = useState<Record<string, { count: number, value: number }>>({});
    const [itemsByLocation, setItemsByLocation] = useState<Record<string, Item[]>>({});

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        const allItems = await db.items.toArray();
        const newStats: Record<string, { count: number, value: number }> = {};
        const newItems: Record<string, Item[]> = {};

        LOCATIONS.forEach(loc => {
            const locItems = allItems.filter(i => i.currentLocation === loc);
            newItems[loc] = locItems;
            newStats[loc] = {
                count: locItems.length,
                value: locItems.reduce((sum, i) => sum + (i.postDiscountPrice || 0), 0)
            };
        });

        setStats(newStats);
        setItemsByLocation(newItems);
    };

    return (
        <div className="container" style={{ maxWidth: "1200px", padding: "2rem" }}>
            <header style={{ marginBottom: "2rem" }}>
                <Link href="/inventory" style={{ color: "var(--text-secondary)", fontSize: "0.9rem" }}>← BACK TO INVENTORY</Link>
                <h1 className="text-gradient-gold" style={{ fontSize: "2.5rem", marginTop: "1rem", fontFamily: '"Playfair Display", serif' }}>Location Dashboard</h1>
            </header>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))", gap: "1.5rem", marginBottom: "3rem" }}>
                {LOCATIONS.map(loc => (
                    <div key={loc} style={{ background: "rgba(0,0,0,0.2)", padding: "1.5rem", borderRadius: "12px", border: "1px solid var(--border-subtle)" }}>
                        <h3 style={{ color: "var(--color-brand-gold)", fontSize: "1.2rem", marginBottom: "0.5rem" }}>{loc}</h3>
                        <div style={{ fontSize: "2rem", fontWeight: "bold" }}>{stats[loc]?.count || 0} items</div>
                        <div style={{ color: "var(--text-secondary)" }}>Est. Value: £{(stats[loc]?.value || 0).toLocaleString()}</div>
                    </div>
                ))}
            </div>

            <h2 style={{ marginBottom: "1.5rem", fontFamily: '"Playfair Display", serif' }}>Detailed Breakdown</h2>
            <div style={{ display: "flex", flexDirection: "column", gap: "2rem" }}>
                {LOCATIONS.map(loc => (
                    <section key={loc}>
                        <h3 style={{ borderBottom: "1px solid var(--border-subtle)", paddingBottom: "0.5rem", marginBottom: "1rem" }}>{loc} Inventory</h3>
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: "1rem" }}>
                            {(itemsByLocation[loc] || []).map(item => (
                                <Link key={item.id} href={`/items/${item.codeSerialNumber}`} style={{ display: "block", background: "rgba(255,255,255,0.05)", padding: "1rem", borderRadius: "8px", textDecoration: "none", color: "white" }}>
                                    <div style={{ fontWeight: "bold", color: "var(--color-brand-gold)" }}>{item.codeSerialNumber}</div>
                                    <div style={{ fontSize: "0.9rem", color: "var(--text-secondary)" }}>{item.itemDetail}</div>
                                    <div style={{ display: "flex", justifyContent: "space-between", marginTop: "0.5rem", fontSize: "0.8rem" }}>
                                        <span>{item.vendor}</span>
                                        <span>£{item.postDiscountPrice.toFixed(2)}</span>
                                    </div>
                                </Link>
                            ))}
                            {(!itemsByLocation[loc] || itemsByLocation[loc].length === 0) && (
                                <div style={{ color: "var(--text-secondary)", fontStyle: "italic" }}>No items currently in {loc}</div>
                            )}
                        </div>
                    </section>
                ))}
            </div>
        </div>
    );
}
