"use client";

import { useState, useRef } from "react";
import Link from "next/link";
import { db } from "../../services/db";
import { Item, ItemStatus } from "../../types/item";
import { calculatePricing, DEFAULTS, formatGBP } from "../../services/pricingEngine";

// ── Notes Parser ────────────────────────────────────────────────
// Extracts structured data from free-text notes column
function parseNotes(notes: string): {
    reservedFor?: string;
    faultReason?: string;
    specialPricingNote?: string;
    inferredStatus?: ItemStatus;
} {
    if (!notes) return {};
    const lower = notes.toLowerCase().trim();
    const result: ReturnType<typeof parseNotes> = {};

    // Customer reservations: "kept aside for jyothi", "for anjali", "alekya"
    const reservedMatch = lower.match(/(?:kept aside for|reserved for|for|aside for)\s+(.+)/i);
    if (reservedMatch) {
        result.reservedFor = reservedMatch[1].trim();
        result.inferredStatus = "reserved";
    }

    // Fault reasons: "faulty- in india", "faulty", "broken clasp"
    const faultyMatch = lower.match(/faulty[-–—:\s]*(.*)$/i);
    if (faultyMatch) {
        result.faultReason = faultyMatch[1]?.trim() || "unspecified";
        result.inferredStatus = "faulty";
    }

    // Special pricing: "raffel price", "discounted", "sale price"
    const pricingMatch = lower.match(/(raff?le?l?|raffel|discounted|sale price|special)/i);
    if (pricingMatch) {
        result.specialPricingNote = pricingMatch[1].trim();
    }

    // Name-only notes that might be customer names (single word, capitalized)
    if (!result.reservedFor && /^[a-z]+$/i.test(lower) && lower.length > 2 && lower.length < 20) {
        // Possible customer name — don't auto-set status but record it
        result.reservedFor = notes.trim();
    }

    return result;
}

// ── Batch grouping for duplicate Sl No ──────────────────────────
function assignBatches(rows: ParsedRow[]): ParsedRow[] {
    // Group by slNo
    const groups = new Map<number, ParsedRow[]>();
    for (const row of rows) {
        const slNo = row.slNo ?? 0;
        if (!groups.has(slNo)) groups.set(slNo, []);
        groups.get(slNo)!.push(row);
    }

    // Assign batchId & instanceNumber for duplicates
    const dateTag = new Date().toISOString().slice(0, 7).replace("-", "");
    for (const [slNo, group] of groups) {
        if (group.length > 1) {
            const batchId = `BATCH-${slNo}-${dateTag}`;
            group.forEach((row, idx) => {
                row.batchId = batchId;
                row.instanceNumber = idx + 1;
            });
        }
    }

    return rows;
}

interface ParsedRow {
    slNo?: number;
    vendor: string;
    itemDetail: string;
    codeSerialNumber: string;
    priceINR: number;
    exchangeRate: number;
    profitPercentage: number;
    expensesGBP: number;
    discountPercentage: number;
    status: string;
    soldPrice?: number;
    saleLocation?: string;
    notes?: string;
    // Batch tracking
    batchId?: string;
    instanceNumber?: number;
}

export default function ImportPage() {
    const fileRef = useRef<HTMLInputElement>(null);
    const [fileName, setFileName] = useState("");
    const [parsedRows, setParsedRows] = useState<ParsedRow[]>([]);
    const [importing, setImporting] = useState(false);
    const [importResult, setImportResult] = useState<{
        added: number; skipped: number; suppliers: string[]; batchCount: number;
    } | null>(null);
    const [error, setError] = useState("");
    const [detectedRate, setDetectedRate] = useState<number | null>(null);
    const [sheetNames, setSheetNames] = useState<string[]>([]);

    const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setFileName(file.name);
        setError("");
        setImportResult(null);

        try {
            const XLSX = await import("xlsx");
            const data = await file.arrayBuffer();
            const workbook = XLSX.read(data, { type: "array" });

            setSheetNames(workbook.SheetNames);

            // ── Try to read exchange rate from Reference sheet ──
            let importRate = DEFAULTS.exchangeRate;
            const refSheet = workbook.Sheets["Reference"] || workbook.Sheets["reference"];
            if (refSheet) {
                // Reference!B2 typically holds the exchange rate
                const b2 = refSheet["B2"];
                if (b2 && typeof b2.v === "number" && b2.v > 50 && b2.v < 300) {
                    importRate = b2.v;
                    setDetectedRate(b2.v);
                }
            }

            // ── Parse main data sheet ──
            const dataSheet = workbook.Sheets[workbook.SheetNames[0]];
            const json: any[] = XLSX.utils.sheet_to_json(dataSheet, { defval: "" });

            if (json.length === 0) {
                setError("No data found in the spreadsheet.");
                return;
            }

            // Map columns flexibly
            const rows: ParsedRow[] = json
                .filter(row => {
                    // Skip entirely blank rows
                    const vals = Object.values(row);
                    return vals.some(v => v !== "" && v !== null && v !== undefined);
                })
                .map((row, idx) => {
                    const keys = Object.keys(row);
                    const get = (patterns: string[]) => {
                        for (const p of patterns) {
                            const key = keys.find(k => k.toLowerCase().includes(p.toLowerCase()));
                            if (key && row[key] !== "") return row[key];
                        }
                        return undefined;
                    };

                    return {
                        slNo: get(["sl", "serial no", "#"]) != null ? Number(get(["sl", "serial no", "#"])) : idx + 1,
                        vendor: String(get(["vendor", "supplier", "from"]) || ""),
                        itemDetail: String(get(["item detail", "item", "detail", "description", "product"]) || ""),
                        codeSerialNumber: String(get(["code", "sku", "serial number"]) || `IMP-${idx + 1}`),
                        priceINR: Number(get(["price inr", "inr", "price", "cost"]) || 0),
                        exchangeRate: importRate,
                        profitPercentage: Number(get(["profit %", "profit", "margin", "markup"]) || DEFAULTS.profitPercentage),
                        expensesGBP: Number(get(["expense", "expenses"]) || DEFAULTS.expensesGBP),
                        discountPercentage: Number(get(["discount"]) || DEFAULTS.discountPercentage),
                        status: String(get(["status"]) || "not sold").toLowerCase().trim(),
                        soldPrice: get(["sold price", "sold"]) ? Number(get(["sold price", "sold"])) : undefined,
                        saleLocation: get(["sale location", "location", "where"]) ? String(get(["sale location", "location", "where"])) : undefined,
                        notes: String(get(["note", "remark", "comment"]) || ""),
                    };
                });

            // Assign batch IDs for duplicate Sl No values
            const batchedRows = assignBatches(rows);
            setParsedRows(batchedRows);
        } catch (err: any) {
            setError(`Failed to parse file: ${err.message}`);
        }
    };

    const handleImport = async () => {
        if (parsedRows.length === 0) return;
        setImporting(true);
        let added = 0;
        let skipped = 0;

        for (const row of parsedRows) {
            try {
                // Skip fully empty rows
                if (!row.itemDetail && !row.codeSerialNumber && !row.priceINR) {
                    skipped++;
                    continue;
                }

                const pricing = calculatePricing({
                    priceINR: row.priceINR,
                    exchangeRate: row.exchangeRate,
                    profitPercentage: row.profitPercentage,
                    expensesGBP: row.expensesGBP,
                    discountPercentage: row.discountPercentage,
                });

                // Parse notes for structured extraction
                const parsedNotes = parseNotes(row.notes || "");

                // Determine status — use explicit status, or infer from notes
                let status: ItemStatus = "not sold";
                const rawStatus = row.status.toLowerCase();
                if (rawStatus.includes("sold") && !rawStatus.includes("not")) {
                    status = "sold";
                } else if (rawStatus.includes("faulty")) {
                    status = "faulty";
                } else if (rawStatus.includes("reserved")) {
                    status = "reserved";
                } else if (parsedNotes.inferredStatus) {
                    status = parsedNotes.inferredStatus;
                }

                const item: Item = {
                    id: crypto.randomUUID(),
                    slNo: row.slNo,
                    vendor: row.vendor,
                    itemDetail: row.itemDetail,
                    codeSerialNumber: row.codeSerialNumber,

                    // Batch tracking
                    batchId: row.batchId,
                    instanceNumber: row.instanceNumber,

                    // Pricing — rate frozen at import time
                    priceINR: row.priceINR,
                    exchangeRate: row.exchangeRate,
                    exchangeRateSource: "import",
                    exchangeRateDate: new Date().toISOString(),
                    gbpPrice: pricing.gbpPrice,

                    profitPercentage: row.profitPercentage,
                    priceAfterProfit: pricing.priceAfterProfit,

                    expensesGBP: row.expensesGBP,
                    tagPrice: pricing.tagPrice,

                    discountPercentage: row.discountPercentage,
                    postDiscountPrice: pricing.postDiscountPrice,

                    // Sales
                    status,
                    soldPrice: row.soldPrice,
                    profitAmount: row.soldPrice ? row.soldPrice - pricing.gbpPrice : undefined,
                    saleLocation: row.saleLocation,
                    notes: row.notes,

                    // Structured notes
                    reservedFor: parsedNotes.reservedFor,
                    faultReason: parsedNotes.faultReason,
                    specialPricingNote: parsedNotes.specialPricingNote,

                    // System
                    currentLocation: "Vault",
                    ownershipType: "owned",
                    source: "import",
                    createdAt: new Date().toISOString(),
                    importedFrom: fileName,
                };

                await db.items.add(item);
                added++;
            } catch {
                skipped++;
            }
        }

        // Log exchange rate used
        if (detectedRate) {
            await db.exchangeRateHistory.add({
                id: crypto.randomUUID(),
                rate: detectedRate,
                effectiveFrom: new Date().toISOString(),
                source: "import",
                createdBy: fileName,
            });
        }

        // Log import
        const uniqueVendors = [...new Set(parsedRows.map(r => r.vendor).filter(Boolean))];
        const batchCount = new Set(parsedRows.filter(r => r.batchId).map(r => r.batchId)).size;
        await db.imports.add({
            id: crypto.randomUUID(),
            fileName,
            importDate: new Date().toISOString(),
            status: "success" as const,
            itemCount: added,
            suppliersSeen: uniqueVendors,
        });

        setImporting(false);
        setImportResult({ added, skipped, suppliers: uniqueVendors, batchCount });
    };

    return (
        <div className="container" style={{ padding: "2rem", maxWidth: "900px" }}>
            <header style={{ marginBottom: "2rem" }}>
                <Link href="/inventory" style={{ color: "var(--text-secondary)", fontSize: "0.85rem" }}>← INVENTORY</Link>
                <h1 className="text-gradient-gold" style={{ marginTop: "0.5rem", fontSize: "2.2rem", fontFamily: '"Playfair Display", serif' }}>
                    Import from Spreadsheet
                </h1>
                <p style={{ color: "var(--text-secondary)", fontSize: "0.9rem", marginTop: "0.25rem" }}>
                    Upload your Excel (.xlsx, .xls) or CSV file. Columns are matched automatically.
                </p>
            </header>

            {/* Upload Area */}
            <div className="card" style={{ padding: "2rem", textAlign: "center", border: "2px dashed var(--border-subtle)", marginBottom: "1.5rem", cursor: "pointer" }}
                onClick={() => fileRef.current?.click()}>
                <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" onChange={handleFileSelect} style={{ display: "none" }} />
                {fileName ? (
                    <div>
                        <p style={{ fontSize: "1.1rem", fontWeight: 600 }}>📄 {fileName}</p>
                        <p style={{ color: "var(--text-secondary)", fontSize: "0.85rem", marginTop: "0.25rem" }}>
                            {parsedRows.length} rows detected
                            {sheetNames.length > 0 && ` · Sheets: ${sheetNames.join(", ")}`}
                            {detectedRate && ` · Exchange Rate: ${detectedRate} (from Reference)`}
                        </p>
                        <p style={{ color: "var(--text-secondary)", fontSize: "0.75rem", marginTop: "0.25rem" }}>Click to choose a different file</p>
                    </div>
                ) : (
                    <div>
                        <p style={{ fontSize: "1.5rem", marginBottom: "0.5rem" }}>📥</p>
                        <p style={{ fontWeight: 600 }}>Click to select file</p>
                        <p style={{ color: "var(--text-secondary)", fontSize: "0.8rem", marginTop: "0.25rem" }}>Supports .xlsx, .xls, .csv</p>
                    </div>
                )}
            </div>

            {error && <p style={{ color: "#ef4444", marginBottom: "1rem" }}>❌ {error}</p>}

            {/* Preview */}
            {parsedRows.length > 0 && !importResult && (
                <div className="card" style={{ padding: "1.5rem", marginBottom: "1.5rem" }}>
                    <h3 style={{ marginBottom: "1rem", color: "var(--color-brand-gold)" }}>Preview (first 10 rows)</h3>

                    {/* Stats */}
                    <div style={{ display: "flex", gap: "1rem", flexWrap: "wrap", marginBottom: "1rem", fontSize: "0.8rem" }}>
                        <span>📦 {parsedRows.length} items</span>
                        <span>👤 {new Set(parsedRows.map(r => r.vendor).filter(Boolean)).size} suppliers</span>
                        <span>🔄 {new Set(parsedRows.filter(r => r.batchId).map(r => r.batchId)).size} batch groups</span>
                        <span>💰 Rate: {parsedRows[0]?.exchangeRate || DEFAULTS.exchangeRate}</span>
                    </div>

                    <div style={{ overflowX: "auto" }}>
                        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.75rem" }}>
                            <thead>
                                <tr style={{ color: "var(--color-brand-gold)", textAlign: "left" }}>
                                    <th style={{ padding: "0.4rem" }}>Sl</th>
                                    <th style={{ padding: "0.4rem" }}>Vendor</th>
                                    <th style={{ padding: "0.4rem" }}>Item Detail</th>
                                    <th style={{ padding: "0.4rem" }}>Code</th>
                                    <th style={{ padding: "0.4rem" }}>INR</th>
                                    <th style={{ padding: "0.4rem" }}>P%</th>
                                    <th style={{ padding: "0.4rem" }}>Status</th>
                                    <th style={{ padding: "0.4rem" }}>Notes</th>
                                </tr>
                            </thead>
                            <tbody>
                                {parsedRows.slice(0, 10).map((row, i) => (
                                    <tr key={i} style={{ borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
                                        <td style={{ padding: "0.4rem" }}>
                                            {row.slNo}
                                            {row.batchId && <span title={`Batch: ${row.batchId}`} style={{ color: "var(--color-brand-gold)", fontSize: "0.65rem" }}> #{row.instanceNumber}</span>}
                                        </td>
                                        <td style={{ padding: "0.4rem" }}>{row.vendor}</td>
                                        <td style={{ padding: "0.4rem" }}>{row.itemDetail}</td>
                                        <td style={{ padding: "0.4rem", color: "var(--color-brand-gold)" }}>{row.codeSerialNumber}</td>
                                        <td style={{ padding: "0.4rem" }}>₹{row.priceINR}</td>
                                        <td style={{ padding: "0.4rem" }}>{Math.round(row.profitPercentage * 100)}%</td>
                                        <td style={{ padding: "0.4rem" }}>{row.status}</td>
                                        <td style={{ padding: "0.4rem", maxWidth: "120px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{row.notes}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    {parsedRows.length > 10 && <p style={{ color: "var(--text-secondary)", fontSize: "0.8rem", marginTop: "0.5rem" }}>...and {parsedRows.length - 10} more rows</p>}

                    <button className="btn btn-primary" style={{ width: "100%", marginTop: "1.5rem", padding: "1rem" }} onClick={handleImport} disabled={importing}>
                        {importing ? "Importing..." : `Import ${parsedRows.length} Items`}
                    </button>
                </div>
            )}

            {/* Result */}
            {importResult && (
                <div className="card" style={{ padding: "2rem", textAlign: "center" }}>
                    <p style={{ fontSize: "2rem", marginBottom: "0.5rem" }}>✅</p>
                    <h3 style={{ color: "var(--color-brand-gold)", marginBottom: "0.5rem" }}>Import Complete</h3>
                    <p style={{ fontSize: "1.1rem" }}><strong>{importResult.added}</strong> items imported</p>
                    {importResult.skipped > 0 && <p style={{ color: "var(--text-secondary)", fontSize: "0.85rem" }}>{importResult.skipped} skipped (empty or errors)</p>}
                    <div style={{ display: "flex", gap: "1.5rem", justifyContent: "center", marginTop: "1rem", fontSize: "0.85rem", color: "var(--text-secondary)" }}>
                        <span>👤 {importResult.suppliers.length} suppliers</span>
                        {importResult.batchCount > 0 && <span>🔄 {importResult.batchCount} batch groups</span>}
                        {detectedRate && <span>💱 Rate: {detectedRate}</span>}
                    </div>
                    <div style={{ display: "flex", gap: "1rem", justifyContent: "center", marginTop: "1.5rem" }}>
                        <Link href="/inventory" className="btn btn-primary" style={{ padding: "0.75rem 2rem" }}>View Inventory</Link>
                        <button className="btn" style={{ padding: "0.75rem 2rem", background: "rgba(255,255,255,0.05)", border: "1px solid var(--border-subtle)", color: "var(--text-primary)" }}
                            onClick={() => { setParsedRows([]); setImportResult(null); setFileName(""); setDetectedRate(null); setSheetNames([]); }}>
                            Import Another
                        </button>
                    </div>
                </div>
            )}

            {/* Column Mapping Info */}
            <div style={{ marginTop: "2rem", padding: "1rem", background: "rgba(0,0,0,0.2)", borderRadius: "8px" }}>
                <h4 style={{ color: "var(--text-secondary)", fontSize: "0.85rem", marginBottom: "0.5rem" }}>Column Matching</h4>
                <p style={{ color: "var(--text-secondary)", fontSize: "0.8rem", lineHeight: 1.6 }}>
                    Headers are matched flexibly. For best results, use columns named: <strong>Sl No</strong>, <strong>Vendor</strong>, <strong>Item Detail</strong>, <strong>Code</strong>, <strong>INR</strong>, <strong>Profit %</strong>, <strong>Expenses</strong>, <strong>Discount</strong>, <strong>Status</strong>, <strong>Sold Price</strong>, <strong>Sale Location</strong>, <strong>Notes</strong>.
                </p>
                <p style={{ color: "var(--text-secondary)", fontSize: "0.8rem", lineHeight: 1.6, marginTop: "0.5rem" }}>
                    If a <strong>Reference</strong> sheet exists, the exchange rate from <strong>B2</strong> will be used automatically. Otherwise defaults to {DEFAULTS.exchangeRate}.
                </p>
                <p style={{ color: "var(--text-secondary)", fontSize: "0.8rem", lineHeight: 1.6, marginTop: "0.5rem" }}>
                    <strong>Smart notes parsing:</strong> Notes like "kept aside for jyothi" auto-set status to Reserved. Notes with "faulty" extract fault reasons.
                </p>
            </div>
        </div>
    );
}
