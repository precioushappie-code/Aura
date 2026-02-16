"use client";

import { useState } from 'react';
import Link from 'next/link';
import { Item } from '../../types/item';
import { db } from '../../services/db';
import { calculatePricing, formatGBP, DEFAULTS, KNOWN_PROFIT_PERCENTAGES, formatProfitDisplay } from '../../services/pricingEngine';

export default function ScanPage() {
    const [image, setImage] = useState<File | null>(null);
    const [isScanning, setIsScanning] = useState(false);
    const [scannedLines, setScannedLines] = useState<string[]>([]);
    const [selectedLine, setSelectedLine] = useState<string | null>(null);

    const [reviewItem, setReviewItem] = useState({
        vendor: "",
        itemDetail: "",
        codeSerialNumber: "SCAN-" + Math.floor(Math.random() * 10000),
        priceINR: 0,
        exchangeRate: DEFAULTS.exchangeRate,
        profitPercentage: DEFAULTS.profitPercentage,
        expensesGBP: DEFAULTS.expensesGBP,
        discountPercentage: DEFAULTS.discountPercentage,
    });

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) setImage(e.target.files[0]);
    };

    const handleScan = async () => {
        if (!image) return;
        setIsScanning(true);
        try {
            const { parseFile } = await import('../../services/ocrService');
            const lines = await parseFile(image);
            setScannedLines(lines);
        } catch (err) {
            console.error(err);
            alert("Failed to parse file.");
        } finally {
            setIsScanning(false);
        }
    };

    const handleLineSelect = (line: string) => {
        setSelectedLine(line);
        // Try to extract price from the line
        const priceMatch = line.match(/[\d,]+\.?\d*/);
        const price = priceMatch ? parseFloat(priceMatch[0].replace(/,/g, '')) : 0;
        setReviewItem(prev => ({
            ...prev,
            itemDetail: line.replace(/[\d,]+\.?\d*/, '').trim() || line,
            priceINR: price,
            codeSerialNumber: "SCAN-" + Math.floor(Math.random() * 10000),
        }));
    };

    const handleAddItem = async () => {
        const pricing = calculatePricing(reviewItem);
        const item: Item = {
            id: crypto.randomUUID(),
            vendor: reviewItem.vendor || "Unknown",
            itemDetail: reviewItem.itemDetail || "Scanned Item",
            codeSerialNumber: reviewItem.codeSerialNumber,
            priceINR: reviewItem.priceINR,
            exchangeRate: reviewItem.exchangeRate,
            gbpPrice: pricing.gbpPrice,
            profitPercentage: reviewItem.profitPercentage,
            priceAfterProfit: pricing.priceAfterProfit,
            expensesGBP: reviewItem.expensesGBP,
            tagPrice: pricing.tagPrice,
            discountPercentage: reviewItem.discountPercentage,
            postDiscountPrice: pricing.postDiscountPrice,
            status: "not sold",
            currentLocation: "Vault",
            ownershipType: "owned",
            notes: `Scanned from invoice`,
            createdAt: new Date().toISOString(),
        };
        await db.items.add(item);
        alert("Item added to Inventory!");
        setSelectedLine(null);
        setReviewItem(prev => ({ ...prev, itemDetail: "", priceINR: 0, codeSerialNumber: "SCAN-" + Math.floor(Math.random() * 10000) }));
    };

    const preview = calculatePricing(reviewItem);

    return (
        <div className="container" style={{ paddingTop: "var(--space-2xl)" }}>
            <header style={{ marginBottom: "2rem" }}>
                <Link href="/inventory" style={{ color: "var(--text-secondary)", fontSize: '0.85rem' }}>← INVENTORY</Link>
                <h1 className="text-gradient-gold" style={{ marginTop: "0.5rem", fontSize: "2.2rem", fontFamily: '"Playfair Display", serif' }}>Invoice Scanner</h1>
            </header>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "2rem" }}>
                {/* Left: Scan & Select */}
                <div>
                    <div className="card" style={{ marginBottom: "1.5rem", padding: "1.5rem" }}>
                        <label style={{ color: "var(--text-secondary)", display: "block", marginBottom: "0.5rem", fontSize: "0.85rem" }}>Upload Invoice (Image, PDF, Excel)</label>
                        <input type="file" accept="image/*, application/pdf, .xlsx, .xls, .csv" onChange={handleFileChange} style={{ color: "white", width: "100%", marginBottom: "1rem" }} />
                        <button onClick={handleScan} disabled={!image || isScanning} className="btn btn-primary" style={{ width: "100%" }}>
                            {isScanning ? "Scanning..." : "Scan Invoice"}
                        </button>
                    </div>

                    {scannedLines.length > 0 && (
                        <div className="card" style={{ padding: "1.5rem" }}>
                            <h3 style={{ fontSize: "1rem", marginBottom: "1rem" }}>Detected Lines (Click to Import)</h3>
                            <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem", maxHeight: "400px", overflowY: "auto" }}>
                                {scannedLines.map((line, idx) => (
                                    <button key={idx} onClick={() => handleLineSelect(line)} style={{
                                        background: selectedLine === line ? "var(--color-brand-gold)" : "rgba(0,0,0,0.2)",
                                        color: selectedLine === line ? "black" : "white",
                                        textAlign: "left", padding: "0.6rem 1rem", borderRadius: "6px",
                                        border: "1px solid var(--border-subtle)", cursor: "pointer", fontSize: "0.85rem",
                                    }}>
                                        {line}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}
                </div>

                {/* Right: Review & Edit */}
                <div className="card" style={{ position: "sticky", top: "2rem", padding: "1.5rem", alignSelf: "start" }}>
                    <h2 style={{ marginBottom: "1.25rem", fontSize: "1.2rem" }}>Review & Costing</h2>
                    {!selectedLine ? (
                        <p style={{ color: "var(--text-secondary)" }}>Select a line from the left to import.</p>
                    ) : (
                        <div style={{ display: "grid", gap: "1rem" }}>
                            <div>
                                <label>Vendor</label>
                                <input className="input-field" value={reviewItem.vendor} onChange={e => setReviewItem({ ...reviewItem, vendor: e.target.value })} placeholder="Supplier name" />
                            </div>
                            <div>
                                <label>Item Detail</label>
                                <input className="input-field" value={reviewItem.itemDetail} onChange={e => setReviewItem({ ...reviewItem, itemDetail: e.target.value })} />
                            </div>
                            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
                                <div>
                                    <label>Price (INR)</label>
                                    <input type="number" className="input-field" value={reviewItem.priceINR || ""} onChange={e => setReviewItem({ ...reviewItem, priceINR: parseFloat(e.target.value) || 0 })} />
                                </div>
                                <div>
                                    <label>Exchange Rate</label>
                                    <input type="number" className="input-field" value={reviewItem.exchangeRate} onChange={e => setReviewItem({ ...reviewItem, exchangeRate: parseFloat(e.target.value) || DEFAULTS.exchangeRate })} />
                                </div>
                            </div>
                            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
                                <div>
                                    <label>Profit %</label>
                                    <select className="input-field" value={reviewItem.profitPercentage} onChange={e => setReviewItem({ ...reviewItem, profitPercentage: parseFloat(e.target.value) })}>
                                        {KNOWN_PROFIT_PERCENTAGES.map(p => <option key={p.value} value={p.value}>{p.label}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label>Expenses (GBP)</label>
                                    <input type="number" step="0.01" className="input-field" value={reviewItem.expensesGBP} onChange={e => setReviewItem({ ...reviewItem, expensesGBP: parseFloat(e.target.value) || 0 })} />
                                </div>
                            </div>

                            {/* Preview */}
                            <div style={{ padding: "1rem", background: "rgba(0,0,0,0.2)", borderRadius: "8px", marginTop: "0.5rem" }}>
                                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.5rem", fontSize: "0.85rem" }}>
                                    <span>GBP Base:</span><span>{formatGBP(preview.gbpPrice)}</span>
                                </div>
                                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.5rem", fontSize: "0.85rem" }}>
                                    <span>+Profit ({formatProfitDisplay(reviewItem.profitPercentage)}):</span><span>{formatGBP(preview.priceAfterProfit)}</span>
                                </div>
                                <div style={{ display: "flex", justifyContent: "space-between", fontWeight: "bold", fontSize: "1.1rem", color: "var(--color-brand-gold)" }}>
                                    <span>TAG Price:</span><span>{formatGBP(preview.tagPrice)}</span>
                                </div>
                            </div>

                            <button onClick={handleAddItem} className="btn btn-primary" style={{ width: "100%", marginTop: "0.5rem" }}>
                                Add to Inventory
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
