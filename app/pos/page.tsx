"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { db, SaleTransaction } from "../services/db";
import { Item } from "../types/item";
import { calculateProfit, formatGBP } from "../services/pricingEngine";
import { useAuth } from "../contexts/AuthContext";

interface CartItem {
    item: Item;
    sellPrice: number;
    discountType: 'gbp' | 'percent';
    discountValue: number;
    isExpanded: boolean;
}

export default function POSPage() {
    const { hasPermission } = useAuth();
    const [query, setQuery] = useState("");
    const [suggestions, setSuggestions] = useState<Item[]>([]);
    const [cart, setCart] = useState<CartItem[]>([]);
    const [paymentMode, setPaymentMode] = useState<"Cash" | "Card" | "Split">("Cash");
    const [saleLocation, setSaleLocation] = useState("In Person");
    const [customerName, setCustomerName] = useState("");
    const [showReceipt, setShowReceipt] = useState(false);
    const [lastSale, setLastSale] = useState<{ items: CartItem[]; total: number; profit: number } | null>(null);
    const searchRef = useRef<HTMLInputElement>(null);
    const searchTimerRef = useRef<ReturnType<typeof setTimeout>>(null);

    // Focus search on mount
    useEffect(() => {
        searchRef.current?.focus();
    }, []);

    // Fast SKU search — debounced for <200ms feel
    const handleSearch = useCallback((q: string) => {
        setQuery(q);
        if (searchTimerRef.current) clearTimeout(searchTimerRef.current);

        if (q.length < 1) {
            setSuggestions([]);
            return;
        }

        searchTimerRef.current = setTimeout(async () => {
            const lower = q.toLowerCase();
            // Try exact SKU match first (fastest path)
            const exact = await db.items.where("codeSerialNumber").equalsIgnoreCase(q).first();
            if (exact && exact.status !== "sold") {
                setSuggestions([exact]);
                return;
            }

            // Broader search
            const all = await db.items.toArray();
            const matches = all.filter(item =>
                item.status !== "sold" &&
                (item.codeSerialNumber?.toLowerCase().includes(lower) ||
                    item.itemDetail?.toLowerCase().includes(lower) ||
                    item.vendor?.toLowerCase().includes(lower))
            ).slice(0, 8);
            setSuggestions(matches);
        }, 80); // 80ms debounce
    }, []);

    const addToCart = (item: Item) => {
        // Don't add duplicates
        if (cart.find(c => c.item.id === item.id)) return;
        setCart([...cart, {
            item,
            sellPrice: item.postDiscountPrice || item.tagPrice,
            discountType: 'gbp',
            discountValue: 0,
            isExpanded: false
        }]);
        setQuery("");
        setSuggestions([]);
        searchRef.current?.focus();
    };

    const removeFromCart = (id: string) => {
        setCart(cart.filter(c => c.item.id !== id));
    };

    const updateCartItem = (id: string, updates: Partial<CartItem>) => {
        setCart(cart.map(c => c.item.id === id ? { ...c, ...updates } : c));
    };

    const getDiscountAmount = (c: CartItem) => {
        if (c.discountType === 'percent') {
            return (c.discountValue / 100) * c.sellPrice;
        }
        return c.discountValue;
    };

    const cartTotal = cart.reduce((sum, c) => sum + (c.sellPrice - getDiscountAmount(c)), 0);
    const cartProfit = cart.reduce((sum, c) => sum + calculateProfit(c.sellPrice - getDiscountAmount(c), c.item.gbpPrice), 0);

    const completeSale = async () => {
        if (cart.length === 0) return;

        for (const cartItem of cart) {
            const discountAmount = getDiscountAmount(cartItem);
            const finalPrice = cartItem.sellPrice - discountAmount;
            const profit = calculateProfit(finalPrice, cartItem.item.gbpPrice);

            // Record sale transaction
            const sale: SaleTransaction = {
                id: crypto.randomUUID(),
                itemId: cartItem.item.id,
                itemCode: cartItem.item.codeSerialNumber,
                itemDetail: cartItem.item.itemDetail,
                vendor: cartItem.item.vendor,
                soldDate: new Date().toISOString(),
                soldPrice: finalPrice,
                gbpCost: cartItem.item.gbpPrice,
                profitAmount: profit,
                saleLocation,
                customerName: customerName || undefined,
                paymentMode,
                discountGiven: discountAmount > 0 ? discountAmount : undefined,
            };
            await db.sales.add(sale);

            // Update item status — discount stays on item, sale price recorded
            await db.items.update(cartItem.item.id, {
                status: "sold" as const,
                soldPrice: finalPrice,
                profitAmount: profit,
                saleLocation,
                soldDate: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
            });
        }

        setLastSale({ items: [...cart], total: cartTotal, profit: cartProfit });
        setCart([]);
        setCustomerName("");
        setShowReceipt(true);
    };

    const newSale = () => {
        setShowReceipt(false);
        setLastSale(null);
        searchRef.current?.focus();
    };

    return (
        <div className="container" style={{ padding: "1.5rem", maxWidth: "1100px" }}>
            <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem" }}>
                <div>
                    <Link href="/" style={{ color: "var(--text-secondary)", fontSize: "0.85rem" }}>← DASHBOARD</Link>
                    <h1 className="text-gradient-gold" style={{ marginTop: "0.25rem", fontSize: "2rem", fontFamily: '"Playfair Display", serif' }}>
                        Point of Sale
                    </h1>
                </div>
                <div style={{ display: "flex", gap: "1rem", alignItems: "center" }}>
                    <Link href="/sales" className="btn" style={{ background: "rgba(255,255,255,0.05)", border: "1px solid var(--border-subtle)", color: "var(--text-primary)", fontSize: "0.8rem" }}>
                        📋 Sales History
                    </Link>
                </div>
            </header>

            {showReceipt && lastSale ? (
                /* ── Receipt ────────────────────────────── */
                <div className="card" style={{ padding: "2.5rem", textAlign: "center", maxWidth: "500px", margin: "0 auto" }}>
                    <p style={{ fontSize: "2.5rem", marginBottom: "0.5rem" }}>✅</p>
                    <h2 style={{ color: "var(--color-brand-gold)", marginBottom: "1rem" }}>Sale Complete</h2>

                    <div style={{ textAlign: "left", marginBottom: "2rem" }}>
                        {lastSale.items.map(c => (
                            <div key={c.item.id} style={{ display: "flex", justifyContent: "space-between", padding: "0.5rem 0", borderBottom: "1px solid rgba(255,255,255,0.05)", fontSize: "0.85rem" }}>
                                <span>{c.item.itemDetail} <span style={{ color: "var(--text-secondary)" }}>({c.item.codeSerialNumber})</span></span>
                                <span style={{ fontWeight: 600 }}>{formatGBP(c.sellPrice - getDiscountAmount(c))}</span>
                            </div>
                        ))}
                    </div>

                    <div style={{ display: "flex", justifyContent: "space-between", padding: "1rem 0", borderTop: "2px solid var(--border-subtle)", fontSize: "1.1rem", fontWeight: 700 }}>
                        <span>Total</span>
                        <span className="text-gradient-gold">{formatGBP(lastSale.total)}</span>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.85rem", color: "#4ade80" }}>
                        <span>Profit</span>
                        <span>{formatGBP(lastSale.profit)}</span>
                    </div>

                    <button className="btn btn-primary" onClick={newSale} style={{ width: "100%", marginTop: "2rem", padding: "1rem", fontSize: "1rem" }}>
                        New Sale
                    </button>
                </div>
            ) : (
                <div style={{ display: "grid", gridTemplateColumns: "1fr 360px", gap: "1.5rem" }}>
                    {/* ── Left: Search + Results ──────────── */}
                    <div>
                        {/* Search Bar */}
                        <div style={{ position: "relative", marginBottom: "1rem" }}>
                            <input
                                ref={searchRef}
                                type="text"
                                value={query}
                                onChange={e => handleSearch(e.target.value)}
                                onKeyDown={e => {
                                    if (e.key === "Enter" && suggestions.length === 1) {
                                        addToCart(suggestions[0]);
                                    }
                                }}
                                placeholder="🔍 Scan or type SKU, item name, or vendor..."
                                autoComplete="off"
                                style={{
                                    width: "100%",
                                    padding: "1rem 1.25rem",
                                    background: "rgba(255,255,255,0.05)",
                                    border: "2px solid var(--color-brand-gold)",
                                    borderRadius: "12px",
                                    color: "var(--text-primary)",
                                    fontSize: "1.1rem",
                                }}
                            />

                            {/* Suggestions dropdown */}
                            {suggestions.length > 0 && (
                                <div style={{
                                    position: "absolute", top: "100%", left: 0, right: 0, zIndex: 10,
                                    background: "var(--bg-card)", border: "1px solid var(--border-subtle)",
                                    borderRadius: "8px", marginTop: "4px", maxHeight: "400px", overflowY: "auto",
                                    boxShadow: "0 8px 24px rgba(0,0,0,0.4)",
                                }}>
                                    {suggestions.map(item => (
                                        <div key={item.id}
                                            onClick={() => addToCart(item)}
                                            style={{
                                                padding: "0.75rem 1rem", cursor: "pointer",
                                                borderBottom: "1px solid rgba(255,255,255,0.04)",
                                                display: "flex", justifyContent: "space-between", alignItems: "center",
                                            }}
                                            onMouseEnter={e => (e.currentTarget.style.background = "rgba(212,175,55,0.08)")}
                                            onMouseLeave={e => (e.currentTarget.style.background = "transparent")}>
                                            <div>
                                                <span style={{ color: "var(--color-brand-gold)", fontWeight: 600, marginRight: "0.5rem" }}>
                                                    {item.codeSerialNumber}
                                                </span>
                                                <span>{item.itemDetail}</span>
                                                <span style={{ color: "var(--text-secondary)", fontSize: "0.8rem", marginLeft: "0.5rem" }}>
                                                    ({item.vendor}) {item.weightGrams ? `· ${item.weightGrams}g` : ""}
                                                </span>
                                            </div>
                                            <div style={{ textAlign: "right" }}>
                                                <div style={{ fontWeight: 600, color: "var(--color-brand-gold)" }}>{formatGBP(item.postDiscountPrice || item.tagPrice)}</div>
                                                {hasPermission('canViewCosts') && (
                                                    <div style={{ fontSize: "0.7rem", color: "var(--text-secondary)" }}>Base: {formatGBP(item.gbpPrice)}</div>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* Cart Items */}
                        {cart.length === 0 ? (
                            <div className="card" style={{ padding: "3rem", textAlign: "center" }}>
                                <p style={{ fontSize: "2rem", marginBottom: "0.5rem" }}>🛒</p>
                                <p style={{ color: "var(--text-secondary)" }}>Search for items to add to the sale</p>
                            </div>
                        ) : (
                            <div className="card" style={{ padding: "0", overflow: "hidden" }}>
                                {cart.map((cartItem, idx) => (
                                    <div key={cartItem.item.id} style={{
                                        padding: "1rem",
                                        borderBottom: idx < cart.length - 1 ? "1px solid rgba(255,255,255,0.04)" : "none",
                                        display: "flex", flexDirection: "column", gap: "0.5rem"
                                    }}>
                                        {/* Row 1: Main Info */}
                                        <div style={{ display: "grid", gridTemplateColumns: "auto 1fr auto auto auto", gap: "1rem", alignItems: "center" }}>
                                            <span style={{ color: "var(--text-secondary)", fontSize: "0.8rem" }}>{idx + 1}</span>

                                            {/* Item Info + Expand Toggle */}
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                <div style={{ fontWeight: 600 }}>{cartItem.item.itemDetail}</div>
                                                <button onClick={() => updateCartItem(cartItem.item.id, { isExpanded: !cartItem.isExpanded })}
                                                    style={{ background: 'rgba(255,255,255,0.1)', border: 'none', borderRadius: '4px', cursor: 'pointer', padding: '2px 6px', fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
                                                    {cartItem.isExpanded ? "▲" : "▼ Details"}
                                                </button>
                                            </div>

                                            {/* Price Input */}
                                            <div>
                                                <label style={{ fontSize: "0.65rem", color: "var(--text-secondary)", display: "block" }}>Price</label>
                                                <input type="number" value={cartItem.sellPrice} step="0.5"
                                                    onChange={e => updateCartItem(cartItem.item.id, { sellPrice: Number(e.target.value) })}
                                                    style={{ width: "80px", padding: "0.35rem", background: "rgba(255,255,255,0.05)", border: "1px solid var(--border-subtle)", borderRadius: "4px", color: "var(--text-primary)", textAlign: "right" }} />
                                            </div>

                                            {/* Discount Control */}
                                            <div>
                                                <label style={{ fontSize: "0.65rem", color: "var(--text-secondary)", display: "block" }}>Discount</label>
                                                <div style={{ display: 'flex', gap: '0' }}>
                                                    <input
                                                        type="number"
                                                        value={cartItem.discountValue || ""}
                                                        step={cartItem.discountType === 'percent' ? "1" : "0.5"}
                                                        min="0"
                                                        onChange={e => updateCartItem(cartItem.item.id, { discountValue: parseFloat(e.target.value) || 0 })}
                                                        placeholder="0"
                                                        style={{
                                                            width: "60px", padding: "0.35rem",
                                                            background: "rgba(255,255,255,0.05)",
                                                            border: "1px solid var(--border-subtle)", borderRight: 'none',
                                                            borderRadius: "4px 0 0 4px",
                                                            color: "var(--text-primary)", textAlign: "right"
                                                        }}
                                                    />
                                                    <button
                                                        onClick={() => updateCartItem(cartItem.item.id, { discountType: cartItem.discountType === 'gbp' ? 'percent' : 'gbp' })}
                                                        style={{
                                                            padding: "0 0.5rem",
                                                            background: "rgba(255,255,255,0.1)",
                                                            border: "1px solid var(--border-subtle)", borderLeft: 'none',
                                                            borderRadius: "0 4px 4px 0",
                                                            color: "var(--color-brand-gold)", cursor: "pointer", fontSize: "0.8rem", fontWeight: 600
                                                        }}
                                                    >
                                                        {cartItem.discountType === 'gbp' ? '£' : '%'}
                                                    </button>
                                                </div>
                                            </div>

                                            <button onClick={() => removeFromCart(cartItem.item.id)}
                                                style={{ background: "none", border: "none", color: "#f87171", cursor: "pointer", fontSize: "1rem" }}>✕</button>
                                        </div>

                                        {/* Row 2: Expanded Details */}
                                        {cartItem.isExpanded && (
                                            <div style={{
                                                marginLeft: "2rem", padding: "0.75rem",
                                                background: "rgba(0,0,0,0.2)", borderRadius: "6px",
                                                fontSize: "0.8rem", color: "var(--text-secondary)",
                                                display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "0.5rem"
                                            }}>
                                                <div style={{ gridColumn: 'span 3', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '0.25rem', marginBottom: '0.25rem', fontWeight: 600, color: 'var(--color-brand-gold)' }}>Item Details</div>
                                                <div><strong>Code:</strong> {cartItem.item.codeSerialNumber}</div>
                                                <div><strong>Vendor:</strong> {cartItem.item.vendor}</div>
                                                <div><strong>Location:</strong> {cartItem.item.currentLocation}</div>
                                                <div><strong>Source:</strong> {cartItem.item.source || "Manual"}</div>
                                                <div><strong>Weight:</strong> {cartItem.item.weightGrams ? `${cartItem.item.weightGrams}g` : "-"}</div>
                                                {/* Profit Display needs helper or just raw calculation if not available */}
                                                {hasPermission('canViewProfitMargins') && (
                                                    <div><strong>Profit:</strong> {((cartItem.item.profitPercentage || 0) * 100).toFixed(0)}%</div>
                                                )}

                                                {hasPermission('canViewCosts') && (
                                                    <div style={{ gridColumn: 'span 3', borderTop: '1px solid rgba(255,255,255,0.05)', marginTop: '0.25rem', paddingTop: '0.25rem', display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '0.5rem' }}>
                                                        <div>
                                                            <span style={{ display: 'block', fontSize: '0.7rem', opacity: 0.7 }}>GBP Base</span>
                                                            {formatGBP(cartItem.item.gbpPrice)}
                                                        </div>
                                                        <div>
                                                            <span style={{ display: 'block', fontSize: '0.7rem', opacity: 0.7 }}>TAG Price</span>
                                                            {formatGBP(cartItem.item.tagPrice)}
                                                        </div>
                                                        <div>
                                                            <span style={{ display: 'block', fontSize: '0.7rem', opacity: 0.7 }}>Disc %</span>
                                                            {(cartItem.item.discountPercentage * 100).toFixed(0)}%
                                                        </div>
                                                        <div>
                                                            <span style={{ display: 'block', fontSize: '0.7rem', opacity: 0.7, color: '#4ade80' }}>Final (Std)</span>
                                                            <span style={{ color: '#4ade80' }}>{formatGBP(cartItem.item.postDiscountPrice)}</span>
                                                        </div>
                                                    </div>
                                                )}

                                                {cartItem.discountType === 'percent' && (
                                                    <div style={{ gridColumn: 'span 3', color: '#f87171', borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: '0.5rem', marginTop: '0.25rem' }}>
                                                        Applied Sale Discount: {formatGBP((cartItem.discountValue / 100) * cartItem.sellPrice)} ({cartItem.discountValue}%)
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* ── Right: Sale Summary ──────────────── */}
                    <div>
                        <div className="card" style={{ padding: "1.5rem", position: "sticky", top: "1rem" }}>
                            <h3 style={{ color: "var(--color-brand-gold)", marginBottom: "1rem", fontSize: "1rem" }}>Sale Summary</h3>

                            {/* Totals */}
                            <div style={{ marginBottom: "1.5rem" }}>
                                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.5rem", fontSize: "0.85rem" }}>
                                    <span>Items</span>
                                    <span>{cart.length}</span>
                                </div>
                                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.5rem", fontSize: "0.85rem" }}>
                                    <span>Subtotal</span>
                                    <span>{formatGBP(cart.reduce((s, c) => s + c.sellPrice, 0))}</span>
                                </div>
                                {cart.some(c => c.discountValue > 0) && (
                                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.5rem", fontSize: "0.85rem", color: "#f87171" }}>
                                        <span>Discount</span>
                                        <span>-{formatGBP(cart.reduce((s, c) => s + getDiscountAmount(c), 0))}</span>
                                    </div>
                                )}
                                <div style={{ display: "flex", justifyContent: "space-between", padding: "0.75rem 0", borderTop: "2px solid var(--border-subtle)", fontSize: "1.2rem", fontWeight: 700 }}>
                                    <span>Total</span>
                                    <span className="text-gradient-gold">{formatGBP(cartTotal)}</span>
                                </div>
                                {hasPermission('canViewProfitMargins') && (
                                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.8rem", color: cartProfit >= 0 ? "#4ade80" : "#f87171" }}>
                                        <span>Profit</span>
                                        <span>{formatGBP(cartProfit)}</span>
                                    </div>
                                )}
                            </div>

                            {/* Payment Mode */}
                            <div style={{ marginBottom: "1rem" }}>
                                <label style={{ fontSize: "0.75rem", color: "var(--text-secondary)", display: "block", marginBottom: "0.25rem" }}>Payment</label>
                                <div style={{ display: "flex", gap: "0.5rem" }}>
                                    {(["Cash", "Card", "Split"] as const).map(mode => (
                                        <button key={mode} onClick={() => setPaymentMode(mode)}
                                            style={{
                                                flex: 1, padding: "0.5rem", borderRadius: "6px", cursor: "pointer",
                                                border: paymentMode === mode ? "2px solid var(--color-brand-gold)" : "1px solid var(--border-subtle)",
                                                background: paymentMode === mode ? "rgba(212,175,55,0.1)" : "rgba(255,255,255,0.03)",
                                                color: paymentMode === mode ? "var(--color-brand-gold)" : "var(--text-secondary)",
                                                fontSize: "0.8rem", fontWeight: paymentMode === mode ? 600 : 400,
                                            }}>
                                            {mode === "Cash" ? "💵" : mode === "Card" ? "💳" : "🔀"} {mode}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Location */}
                            <div style={{ marginBottom: "1rem" }}>
                                <label style={{ fontSize: "0.75rem", color: "var(--text-secondary)", display: "block", marginBottom: "0.25rem" }}>Location</label>
                                <select value={saleLocation} onChange={e => setSaleLocation(e.target.value)}
                                    style={{ width: "100%", padding: "0.5rem", background: "rgba(255,255,255,0.05)", border: "1px solid var(--border-subtle)", borderRadius: "6px", color: "var(--text-primary)", fontSize: "0.85rem" }}>
                                    <option value="In Person">In Person</option>
                                    <option value="Stall">Stall</option>
                                    <option value="Open Day">Open Day</option>
                                    <option value="Online">Online</option>
                                    <option value="Wedding Expo">Wedding Expo</option>
                                </select>
                            </div>

                            {/* Customer */}
                            <div style={{ marginBottom: "1.5rem" }}>
                                <label style={{ fontSize: "0.75rem", color: "var(--text-secondary)", display: "block", marginBottom: "0.25rem" }}>Customer (optional)</label>
                                <input type="text" value={customerName} onChange={e => setCustomerName(e.target.value)}
                                    placeholder="Customer name"
                                    style={{ width: "100%", padding: "0.5rem", background: "rgba(255,255,255,0.05)", border: "1px solid var(--border-subtle)", borderRadius: "6px", color: "var(--text-primary)", fontSize: "0.85rem" }} />
                            </div>

                            {/* Complete Sale */}
                            <button className="btn btn-primary" onClick={completeSale}
                                disabled={cart.length === 0}
                                style={{
                                    width: "100%", padding: "1rem", fontSize: "1.1rem", fontWeight: 700,
                                    opacity: cart.length === 0 ? 0.4 : 1,
                                }}>
                                Complete Sale — {formatGBP(cartTotal)}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
