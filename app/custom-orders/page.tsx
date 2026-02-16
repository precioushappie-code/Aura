"use client";

import { useState, useEffect } from "react";
import { db } from "../services/db";
import { CustomOrder } from "../types/invoice";
import Link from "next/link";

export default function CustomOrdersPage() {
    const [orders, setOrders] = useState<CustomOrder[]>([]);

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        const found = await db.customOrders.reverse().sortBy('orderDate');
        setOrders(found);
    };

    return (
        <div className="container" style={{ padding: "2rem" }}>
            <header style={{ display: "flex", justifyContent: "space-between", marginBottom: "2rem", alignItems: "center" }}>
                <h1 className="text-gradient-gold" style={{ fontSize: "2.5rem", fontFamily: '"Playfair Display", serif' }}>Workshop: Custom Orders</h1>
                <button className="btn btn-primary">+ New Custom Order</button>
            </header>

            <div style={{ background: "rgba(0,0,0,0.2)", padding: "2rem", borderRadius: "12px", border: "1px solid var(--border-subtle)" }}>
                {orders.length === 0 ? (
                    <div style={{ textAlign: "center", color: "var(--text-secondary)", padding: "3rem" }}>
                        No custom orders in the pipeline.
                    </div>
                ) : (
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: "1.5rem" }}>
                        {orders.map(order => (
                            <div key={order.id} style={{ border: "1px solid var(--border-subtle)", borderRadius: "8px", overflow: "hidden" }}>
                                {order.designReference && (
                                    <div style={{ height: "150px", background: "rgba(255,255,255,0.05)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                                        <span style={{ color: "var(--text-secondary)" }}>Design Image</span>
                                    </div>
                                )}
                                <div style={{ padding: "1rem" }}>
                                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.5rem" }}>
                                        <span style={{ fontWeight: "bold" }}>{order.orderNumber}</span>
                                        <span style={{ fontSize: "0.7rem", color: "var(--color-brand-gold)" }}>{order.status.toUpperCase()}</span>
                                    </div>
                                    <div style={{ marginBottom: "0.5rem" }}>{order.customerName}</div>
                                    <div style={{ fontSize: "0.8rem", color: "var(--text-secondary)" }}>{order.metalType} ({order.metalPurity})</div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
