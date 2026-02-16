"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { db } from "../../services/db";
import { Item } from "../../types/item";
import { PurchaseOrder, POItem, AllocationMethod } from "../../types/purchaseOrder";
import { formatGBP } from "../../services/pricingEngine";
import { v4 as uuidv4 } from 'uuid'; // Use crypto.randomUUID() if uuid not available
import * as XLSX from 'xlsx';

import { extractTextFromPDF, extractTextFromImage, ExtractedMetadata, ExtractedLineItem } from "../../services/extractionService";
import { saveImportTemplate, getTemplatesForSupplier, evaluateFormula, ImportTemplate } from "../../services/templateService";

// Helper for dynamic access
type ItemField = keyof POItem | string;


export default function NewPurchaseOrderPage() {
    // ── State ───────────────────────────────────────────────────────────
    const [step, setStep] = useState<1 | 2 | 3>(1); // 1: Invoice, 2: Items, 3: Costs & Review

    // Invoice Details
    const [supplierId, setSupplierId] = useState("");
    const [supplierName, setSupplierName] = useState("");
    const [invoiceNumber, setInvoiceNumber] = useState("");
    const [invoiceDate, setInvoiceDate] = useState(new Date().toISOString().split('T')[0]);
    const [currency, setCurrency] = useState("GBP");
    const [exchangeRate, setExchangeRate] = useState(1.0);

    // Items
    const [items, setItems] = useState<POItem[]>([]);

    // Additional Costs
    const [additionalCosts, setAdditionalCosts] = useState<{ id: string; name: string; amount: number; type: 'duty' | 'shipping' | 'insurance' | 'other'; allocationMethod: AllocationMethod }[]>([]);

    // Reference Data
    const [suppliers, setSuppliers] = useState<{ id: string; name: string }[]>([]);

    useEffect(() => {
        db.suppliers.toArray().then(s => setSuppliers(s.map(sum => ({ id: sum.id, name: sum.name }))));
    }, []);

    // ── Import State ────────────────────────────────────────────────────
    const [showImportModal, setShowImportModal] = useState(false);
    const [importStep, setImportStep] = useState<1 | 2 | 3>(1); // 1: Upload, 2: Map, 3: Split View
    const [importedData, setImportedData] = useState<any[]>([]);
    const [importHeaders, setImportHeaders] = useState<string[]>([]);
    const [filePreviewUrl, setFilePreviewUrl] = useState<string | null>(null);
    const [mapping, setMapping] = useState<Record<string, { col: string; isRate: boolean; constant?: number; formula?: string }>>({
        code: { col: '', isRate: false },
        description: { col: '', isRate: false },
        quantity: { col: '', isRate: false },
        weightGrams: { col: '', isRate: false },
        materialCost: { col: '', isRate: false },
        labourCost: { col: '', isRate: false },
        otherCost: { col: '', isRate: false },
    });
    const [globalRates, setGlobalRates] = useState<Record<string, number>>({}); // e.g. "Silver Rate"

    // Smart Extraction State
    const [isExtracting, setIsExtracting] = useState(false);
    const [metadataReview, setMetadataReview] = useState<ExtractedMetadata | null>(null);

    // Template State
    const [templates, setTemplates] = useState<ImportTemplate[]>([]);
    const [selectedTemplateId, setSelectedTemplateId] = useState("");
    const [templateName, setTemplateName] = useState("");

    // Load templates when supplier changes
    useEffect(() => {
        if (supplierId) {
            getTemplatesForSupplier(supplierId).then(setTemplates);
        }
    }, [supplierId]);


    // ── Logic ───────────────────────────────────────────────────────────

    const handleAddItem = () => {
        const newItem: POItem = {
            id: crypto.randomUUID(),
            code: "",
            description: "",
            vendor: supplierName,
            quantity: 1,
            weightGrams: 0,
            labourCost: 0,
            materialCost: 0,
            otherCost: 0,
            rawCost: 0,
            allocatedDuty: 0,
            allocatedShipping: 0,
            allocatedInsurance: 0,
            allocatedOther: 0,
            totalLandedCost: 0,
            unitLandedCost: 0
        };
        setItems([...items, newItem]);
    };

    const updateItem = (id: string, updates: Partial<POItem>) => {
        setItems(items.map(i => {
            if (i.id !== id) return i;
            const updated = { ...i, ...updates };
            // Recalc raw cost if components changed
            if ('labourCost' in updates || 'materialCost' in updates || 'otherCost' in updates) {
                updated.rawCost = (updated.labourCost || 0) + (updated.materialCost || 0) + (updated.otherCost || 0);
            }
            return updated;
        }));
    };

    const handleAddCost = () => {
        setAdditionalCosts([...additionalCosts, {
            id: crypto.randomUUID(),
            name: "Shipping",
            amount: 0,
            type: "shipping",
            allocationMethod: "value"
        }]);
    };

    const updateCost = (id: string, updates: any) => {
        setAdditionalCosts(costs => costs.map(c => c.id === id ? { ...c, ...updates } : c));
    };

    const removeCost = (id: string) => {
        setAdditionalCosts(costs => costs.filter(c => c.id !== id));
    };

    // ── Allocation Engine ───────────────────────────────────────────────

    // Recalculate everything whenever costs or items change
    const allocatedItems = useMemo(() => {
        if (items.length === 0) return [];

        // Clone items to avoid direct mutation during calculation
        const calculatedItems = items.map(i => ({
            ...i,
            allocatedDuty: 0,
            allocatedShipping: 0,
            allocatedInsurance: 0,
            allocatedOther: 0
        }));

        const totalValue = calculatedItems.reduce((sum, i) => sum + (i.rawCost * i.quantity), 0);
        const totalWeight = calculatedItems.reduce((sum, i) => sum + (i.weightGrams * i.quantity), 0);
        const totalQty = calculatedItems.reduce((sum, i) => sum + i.quantity, 0);

        additionalCosts.forEach(cost => {
            const amount = cost.amount;
            if (amount <= 0) return;

            calculatedItems.forEach(item => {
                let share = 0;

                // Allocation Logic
                if (cost.allocationMethod === 'value' && totalValue > 0) {
                    share = (item.rawCost * item.quantity / totalValue) * amount;
                } else if (cost.allocationMethod === 'weight' && totalWeight > 0) {
                    share = (item.weightGrams * item.quantity / totalWeight) * amount;
                } else if (cost.allocationMethod === 'quantity' && totalQty > 0) {
                    share = (item.quantity / totalQty) * amount;
                } else if (cost.allocationMethod === 'manual') {
                    // Not implemented for auto-calc
                }

                // Assign to bucket
                if (cost.type === 'duty') item.allocatedDuty += share;
                else if (cost.type === 'shipping') item.allocatedShipping += share;
                else if (cost.type === 'insurance') item.allocatedInsurance += share;
                else item.allocatedOther += share;
            });
        });

        // Final totals
        return calculatedItems.map(i => {
            const totalAllocated = i.allocatedDuty + i.allocatedShipping + i.allocatedInsurance + i.allocatedOther;
            const totalLanded = (i.rawCost * i.quantity) + totalAllocated;
            return {
                ...i,
                totalLandedCost: totalLanded,
                unitLandedCost: i.quantity > 0 ? totalLanded / i.quantity : 0
            };
        });

    }, [items, additionalCosts]);

    const handleFileRead = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        // Save document to DB (asynchronously)
        const docId = crypto.randomUUID();
        db.table('documents').add({
            id: docId,
            name: file.name,
            type: file.type,
            size: file.size,
            uploadedAt: new Date().toISOString(),
            relatedEntityId: invoiceNumber || 'pending'
        }).catch(console.error);

        // Check file type
        if (file.type.includes('sheet') || file.type.includes('csv') || file.name.endsWith('.xlsx')) {
            // Excel/CSV -> Auto Map
            const reader = new FileReader();
            reader.onload = (evt) => {
                const bstr = evt.target?.result;
                const wb = XLSX.read(bstr, { type: 'binary' });
                const wsname = wb.SheetNames[0];
                const ws = wb.Sheets[wsname];
                const data = XLSX.utils.sheet_to_json(ws, { header: 1 });

                if (data.length > 0) {
                    setImportHeaders(data[0] as string[]);
                    setImportedData(data.slice(1)); // Remove header
                    setImportStep(2);
                }
            };
            reader.readAsBinaryString(file);
        } else {
            // PDF/Image -> Smart Extraction + Split View
            setIsExtracting(true);
            const url = URL.createObjectURL(file);
            setFilePreviewUrl(url);

            try {
                let metadata: ExtractedMetadata;
                if (file.type === 'application/pdf') {
                    metadata = await extractTextFromPDF(file);
                } else {
                    metadata = await extractTextFromImage(file);
                }

                setMetadataReview(metadata);

                // If line items were extracted, convert to POItems and populate
                if (metadata.lineItems && metadata.lineItems.length > 0) {
                    const extractedItems: POItem[] = metadata.lineItems.map((li: ExtractedLineItem) => ({
                        id: crypto.randomUUID(),
                        code: li.code || '',
                        description: li.description || '',
                        vendor: supplierName,
                        quantity: li.quantity || 1,
                        weightGrams: li.weightGrams || 0,
                        labourCost: 0,
                        materialCost: 0,
                        otherCost: 0,
                        rawCost: li.price || li.total || 0,
                        allocatedDuty: 0,
                        allocatedShipping: 0,
                        allocatedInsurance: 0,
                        allocatedOther: 0,
                        totalLandedCost: 0,
                        unitLandedCost: 0
                    }));
                    setItems(prev => [...prev, ...extractedItems]);
                }
            } catch (err) {
                console.error("Extraction failed", err);
                alert("Could not extract text from file. You can still enter items manually in the split view.");
            } finally {
                setIsExtracting(false);
                setImportStep(3); // Go to split view
            }
        }
    };

    const handleMetadataConfirm = () => {
        if (metadataReview) {
            if (metadataReview.date) setInvoiceDate(metadataReview.date);
            if (metadataReview.invoiceNumber) setInvoiceNumber(metadataReview.invoiceNumber);
            setMetadataReview(null); // Close review
        }
    };

    const handleSaveTemplate = async () => {
        if (!supplierId || !templateName) {
            alert("Please select a supplier and enter a template name.");
            return;
        }

        const columnMapping: Record<string, string> = {};
        const customFormulas: Record<string, string> = {};

        Object.keys(mapping).forEach(key => {
            if (mapping[key].col) columnMapping[key] = mapping[key].col;
            if (mapping[key].formula) customFormulas[key] = mapping[key].formula!;
        });

        await saveImportTemplate({
            supplierId,
            templateName,
            columnMapping,
            customFormulas
        });

        alert("Template saved!");
        const t = await getTemplatesForSupplier(supplierId);
        setTemplates(t);
    };

    const handleLoadTemplate = (tId: string) => {
        const t = templates.find(temp => temp.id === tId);
        if (!t) return;

        setSelectedTemplateId(tId);
        const newMapping = { ...mapping };

        Object.keys(newMapping).forEach(key => {
            if (t.columnMapping[key]) newMapping[key].col = t.columnMapping[key];
            if (t.customFormulas[key]) newMapping[key].formula = t.customFormulas[key];
        });

        setMapping(newMapping);
    };

    // Formula Builder Helper
    const [showFormulaBuilder, setShowFormulaBuilder] = useState(false);
    const [currentFormulaField, setCurrentFormulaField] = useState<string | null>(null);

    const handleFormulaClick = (variable: string) => {
        if (!currentFormulaField) return;
        setMapping(prev => ({
            ...prev,
            [currentFormulaField]: {
                ...prev[currentFormulaField],
                formula: (prev[currentFormulaField].formula || '') + ` {{${variable}}} `
            }
        }));
    };

    const processImport = () => {
        const newItems: POItem[] = importedData.map(row => {
            const getValue = (field: string) => {
                const map = mapping[field];
                if (!map) return 0;

                // 0. Formula Priority
                if (map.formula) {
                    // Create a row object with keys as column headers for formula evaluation
                    const rowObj: any = {};
                    importHeaders.forEach((h, i) => rowObj[h] = row[i]);
                    const result = evaluateFormula(rowObj, map.formula);
                    return result === "Error" ? 0 : parseFloat(result as string) || 0;
                }

                // 1. Get value from column or constant
                let val: any = 0;
                if (map.constant !== undefined && map.constant !== null && !isNaN(map.constant)) {
                    val = map.constant; // Use constant if providing
                } else if (map.col) {
                    const colIndex = importHeaders.indexOf(map.col);
                    if (colIndex > -1) val = row[colIndex];
                }

                // Clean string values (remove currency symbols etc)
                if (typeof val === 'string') {
                    val = parseFloat((val as string).replace(/[^0-9.-]+/g, "")) || 0;
                }

                return val || 0;
            };

            // Basic fields
            const codeIndex = importHeaders.indexOf(mapping.code.col);
            const descIndex = importHeaders.indexOf(mapping.description.col);
            const code = codeIndex > -1 ? row[codeIndex] : `ITEM-${Math.floor(Math.random() * 1000)}`;
            const desc = descIndex > -1 ? row[descIndex] : 'Imported Item';

            // Numeric fields
            const qty = getValue('quantity') || 1;
            const weight = getValue('weightGrams') || 0;

            // Cost Logic
            let mat = getValue('materialCost');
            if (mapping.materialCost.isRate && !mapping.materialCost.formula) mat = mat * weight;

            let lab = getValue('labourCost');
            if (mapping.labourCost.isRate && !mapping.labourCost.formula) lab = lab * weight;

            let oth = getValue('otherCost');
            if (mapping.otherCost.isRate && !mapping.otherCost.formula) oth = oth * weight;

            return {
                id: crypto.randomUUID(),
                code: String(code),
                description: String(desc),
                vendor: supplierName,
                quantity: Number(qty),
                weightGrams: Number(weight),
                materialCost: Number(mat),
                labourCost: Number(lab),
                otherCost: Number(oth),
                rawCost: Number(mat + lab + oth),
                allocatedDuty: 0,
                allocatedShipping: 0,
                allocatedInsurance: 0,
                allocatedOther: 0,
                totalLandedCost: 0,
                unitLandedCost: 0
            };
        });

        setItems([...items, ...newItems]);
        setShowImportModal(false);
        setImportStep(1);
    };

    // Auto-map attempt
    useEffect(() => {
        if (importStep === 2) {
            const newMapping = { ...mapping };
            importHeaders.forEach(h => {
                const lower = h.toLowerCase();
                if (lower.includes('code') || lower.includes('sku') || lower.includes('style')) newMapping.code.col = h;
                else if (lower.includes('desc') || lower.includes('item')) newMapping.description.col = h;
                else if (lower.includes('qty') || lower.includes('quantity')) newMapping.quantity.col = h;
                else if (lower.includes('weight') || lower.includes('gwt') || lower.includes('nwt')) newMapping.weightGrams.col = h;
                else if (lower.includes('labor') || lower.includes('making') || lower.includes('mc')) { newMapping.labourCost.col = h; newMapping.labourCost.isRate = true; } // Smart guess: making is usually rate
                else if (lower.includes('material') || lower.includes('gold') || lower.includes('silver')) newMapping.materialCost.col = h;
            });
            setMapping(newMapping);
        }
    }, [importStep, importHeaders]);


    const handleCommit = async () => {
        if (!confirm("Commit this invoice to inventory? This cannot be undone.")) return;

        // 1. Create Items in Inventory
        const inventoryItems: Item[] = [];

        for (const line of allocatedItems) {
            // For quantity > 1, create multiple instances or one? 
            // Usually we create individual items for jewellery unless it's bulk.
            // Let's assume quantity > 1 creates identical items with different serials (handled by batch logic ideally, but here simplified)

            for (let q = 0; q < line.quantity; q++) {
                inventoryItems.push({
                    id: crypto.randomUUID(),
                    slNo: undefined, // Will be auto-assigned or Manual
                    vendor: supplierName,
                    itemDetail: line.description,
                    codeSerialNumber: line.quantity > 1 ? `${line.code}-${q + 1}` : line.code,
                    weightGrams: line.weightGrams,
                    priceINR: 0, // Not relevant if using landed GBP directly? Or store raw cost as INR? 
                    // Let's assume inputs were in GBP for now or converted. 
                    // If currency is NOT GBP, we should convert rawCost using exchangeRate.

                    exchangeRate: exchangeRate,
                    exchangeRateSource: 'manual',
                    exchangeRateDate: new Date().toISOString(),

                    gbpPrice: line.unitLandedCost, // THIS IS THE KEY: Base Price = Landed Price

                    // Defaults
                    profitPercentage: 1.2,
                    priceAfterProfit: line.unitLandedCost * 1.2, // Default markup
                    expensesGBP: 1.50, // Fixed overheads
                    tagPrice: (line.unitLandedCost * 1.2) + 1.50,
                    discountPercentage: 0.1,
                    postDiscountPrice: ((line.unitLandedCost * 1.2) + 1.50) * 0.9,

                    status: "not sold",
                    currentLocation: "Vault",
                    ownershipType: "owned",
                    createdAt: new Date().toISOString(),
                    source: "invoice",
                    importedFrom: `Invoice ${invoiceNumber}`,

                    // Store detailed breakdown in custom fields if needed or notes
                    notes: `Landed Cost Breakdown:\nRaw: ${formatGBP(line.rawCost)}\nDuty: ${formatGBP(line.allocatedDuty / line.quantity)}\nShip: ${formatGBP(line.allocatedShipping / line.quantity)}`
                });
            }
        }

        await db.items.bulkAdd(inventoryItems);
        alert(`Successfully engaged ${inventoryItems.length} items to inventory!`);
        window.location.href = "/inventory";
    };

    // ── Render ──────────────────────────────────────────────────────────

    return (
        <div className="container" style={{ padding: "2rem", maxWidth: "1200px" }}>
            <header style={{ marginBottom: "2rem" }}>
                <Link href="/inventory" style={{ color: "var(--text-secondary)", fontSize: "0.85rem" }}>← INVENTORY</Link>
                <h1 className="text-gradient-gold" style={{ marginTop: "0.5rem", fontSize: "2.5rem", fontFamily: '"Playfair Display", serif' }}>
                    Inbound Shipment
                </h1>
                <p style={{ color: "var(--text-secondary)" }}>
                    Record supplier invoice, allocate landed costs, and stock inventory.
                </p>
            </header>

            {/* Steps Progress */}
            <div style={{ display: "flex", gap: "1rem", marginBottom: "2rem", borderBottom: "1px solid rgba(255,255,255,0.1)", paddingBottom: "1rem" }}>
                {[1, 2, 3].map(s => (
                    <div key={s}
                        style={{
                            color: step === s ? "var(--color-brand-gold)" : step > s ? "#4ade80" : "var(--text-secondary)",
                            fontWeight: step === s ? 700 : 400,
                            cursor: "pointer"
                        }}
                        onClick={() => step > s ? setStep(s as 1 | 2 | 3) : null}
                    >
                        {s === 1 ? "1. Invoice Details" : s === 2 ? "2. Add Items" : "3. Costs & Allocation"}
                    </div>
                ))}
            </div>

            {/* ERROR HANDLING IF NO SUPPLIERS */}
            {suppliers.length === 0 && (
                <div style={{ padding: "1rem", background: "rgba(239,68,68,0.1)", color: "#f87171", borderRadius: "8px", marginBottom: "1rem" }}>
                    ⚠️ No suppliers found. Please add suppliers in the Suppliers tab first.
                </div>
            )}

            {step === 1 && (
                <div className="card" style={{ padding: "2rem", maxWidth: "600px" }}>
                    <div style={{ display: "grid", gap: "1.5rem" }}>
                        <div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: "0.5rem" }}>
                                <label style={{ display: "block", color: "var(--text-secondary)", fontSize: "0.85rem" }}>Supplier</label>
                                <Link href="/suppliers?from=purchases" style={{ fontSize: '0.75rem', color: 'var(--color-brand-gold)', textDecoration: 'none' }}>
                                    + Manage / Add New
                                </Link>
                            </div>
                            <select
                                value={supplierId}
                                onChange={e => {
                                    setSupplierId(e.target.value);
                                    setSupplierName(suppliers.find(s => s.id === e.target.value)?.name || "");
                                    // Reset template on supplier change
                                    setSelectedTemplateId("");
                                    setMapping({ // Reset mapping
                                        code: { col: '', isRate: false },
                                        description: { col: '', isRate: false },
                                        quantity: { col: '', isRate: false },
                                        weightGrams: { col: '', isRate: false },
                                        materialCost: { col: '', isRate: false },
                                        labourCost: { col: '', isRate: false },
                                        otherCost: { col: '', isRate: false },
                                    });
                                }}
                                style={{ width: "100%", padding: "0.75rem", background: "rgba(255,255,255,0.05)", border: "1px solid var(--border-subtle)", borderRadius: "6px", color: "var(--text-primary)" }}
                            >
                                <option value="">Select Supplier...</option>
                                {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                            </select>
                        </div>

                        {/* Metadata Review Modal */}
                        {metadataReview && (
                            <div style={{ background: 'rgba(234, 179, 8, 0.1)', padding: '1rem', borderRadius: '6px', border: '1px solid rgba(234, 179, 8, 0.3)' }}>
                                <h4 style={{ color: '#facc15', margin: '0 0 0.5rem 0', fontSize: '0.9rem' }}>✨ Smart Data Detected</h4>
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', fontSize: '0.85rem' }}>
                                    <div>
                                        <span style={{ color: 'var(--text-secondary)' }}>Date:</span>
                                        <input
                                            type="text"
                                            value={metadataReview.date || ''}
                                            onChange={e => setMetadataReview({ ...metadataReview, date: e.target.value })}
                                            style={{ background: 'transparent', border: 'none', color: 'white', borderBottom: '1px dashed #666', marginLeft: '0.5rem', width: '100px' }}
                                        />
                                    </div>
                                    <div>
                                        <span style={{ color: 'var(--text-secondary)' }}>Inv #:</span>
                                        <input
                                            type="text"
                                            value={metadataReview.invoiceNumber || ''}
                                            onChange={e => setMetadataReview({ ...metadataReview, invoiceNumber: e.target.value })}
                                            style={{ background: 'transparent', border: 'none', color: 'white', borderBottom: '1px dashed #666', marginLeft: '0.5rem', width: '100px' }}
                                        />
                                    </div>
                                </div>
                                <div style={{ marginTop: '0.75rem', display: 'flex', gap: '0.5rem' }}>
                                    <button onClick={handleMetadataConfirm} style={{ background: '#facc15', color: 'black', border: 'none', padding: '0.25rem 0.75rem', borderRadius: '4px', fontSize: '0.75rem', cursor: 'pointer' }}>Apply</button>
                                    <button onClick={() => setMetadataReview(null)} style={{ background: 'transparent', color: 'var(--text-secondary)', border: 'none', padding: '0.25rem', borderRadius: '4px', fontSize: '0.75rem', cursor: 'pointer' }}>Ignore</button>
                                </div>
                            </div>
                        )}

                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
                            <div>
                                <label style={{ display: "block", color: "var(--text-secondary)", fontSize: "0.85rem", marginBottom: "0.5rem" }}>Invoice Number</label>
                                <input type="text" value={invoiceNumber} onChange={e => setInvoiceNumber(e.target.value)}
                                    style={{ width: "100%", padding: "0.75rem", background: "rgba(255,255,255,0.05)", border: "1px solid var(--border-subtle)", borderRadius: "6px", color: "var(--text-primary)" }} />
                            </div>
                            <div>
                                <label style={{ display: "block", color: "var(--text-secondary)", fontSize: "0.85rem", marginBottom: "0.5rem" }}>Date</label>
                                <input type="date" value={invoiceDate} onChange={e => setInvoiceDate(e.target.value)}
                                    style={{ width: "100%", padding: "0.75rem", background: "rgba(255,255,255,0.05)", border: "1px solid var(--border-subtle)", borderRadius: "6px", color: "var(--text-primary)" }} />
                            </div>
                        </div>
                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
                            <div>
                                <label style={{ display: "block", color: "var(--text-secondary)", fontSize: "0.85rem", marginBottom: "0.5rem" }}>Currency</label>
                                <select value={currency} onChange={e => setCurrency(e.target.value)}
                                    style={{ width: "100%", padding: "0.75rem", background: "rgba(255,255,255,0.05)", border: "1px solid var(--border-subtle)", borderRadius: "6px", color: "var(--text-primary)" }}>
                                    <option value="GBP">GBP (£)</option>
                                    <option value="USD">USD ($)</option>
                                    <option value="EUR">EUR (€)</option>
                                    <option value="INR">INR (₹)</option>
                                </select>
                            </div>
                            <div>
                                <label style={{ display: "block", color: "var(--text-secondary)", fontSize: "0.85rem", marginBottom: "0.5rem" }}>Exchange Rate (to GBP)</label>
                                <input type="number" step="0.0001" value={exchangeRate} onChange={e => setExchangeRate(parseFloat(e.target.value))}
                                    style={{ width: "100%", padding: "0.75rem", background: "rgba(255,255,255,0.05)", border: "1px solid var(--border-subtle)", borderRadius: "6px", color: "var(--text-primary)" }} />
                            </div>
                        </div>
                        <button className="btn btn-primary" style={{ marginTop: "1rem" }} onClick={() => setStep(2)} disabled={!supplierId || !invoiceNumber}>
                            Next: Add Items →
                        </button>
                    </div>
                </div>
            )}

            {step === 2 && (
                <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                        <h3>Item Lines</h3>
                        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
                            {/* Templates Dropdown */}
                            {templates.length > 0 && (
                                <select
                                    value={selectedTemplateId}
                                    onChange={e => handleLoadTemplate(e.target.value)}
                                    style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid var(--border-subtle)', color: 'var(--text-secondary)', padding: '0.5rem', borderRadius: '4px' }}
                                >
                                    <option value="">Load Template...</option>
                                    {templates.map(t => <option key={t.id} value={t.id}>{t.templateName}</option>)}
                                </select>
                            )}

                            <button className="btn" onClick={() => setShowImportModal(true)} style={{ background: 'rgba(255,255,255,0.1)', border: '1px solid var(--border-subtle)' }}>
                                📂 Import from Excel/CSV/PDF
                            </button>
                        </div>
                    </div>

                    {/* Import Modal */}
                    {showImportModal && (
                        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <div className="card" style={{ width: importStep === 3 ? '95vw' : '800px', maxWidth: '1400px', height: '85vh', maxHeight: '85vh', overflowY: 'hidden', padding: '1.5rem', display: 'flex', flexDirection: 'column' }}>
                                <h2>Import items</h2>
                                <div style={{ flex: 1, overflowY: 'auto' }}>
                                    {importStep === 1 ? (
                                        <div style={{ padding: '3rem', border: '2px dashed rgba(255,255,255,0.2)', textAlign: 'center', margin: '2rem 0' }}>
                                            {isExtracting ? (
                                                <div style={{ color: 'var(--color-brand-gold)' }}>Processing Document... Please wait.</div>
                                            ) : (
                                                <>
                                                    <input type="file" accept=".xlsx,.xls,.csv,.pdf,.jpg,.jpeg,.png,.docx" onChange={handleFileRead} />
                                                    <p style={{ marginTop: '1rem', color: 'var(--text-secondary)' }}>Upload Invoice (Excel, CSV, PDF, Image)</p>
                                                </>
                                            )}
                                        </div>
                                    ) : importStep === 2 ? (
                                        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '2rem' }}>
                                            {/* Left: Mapping Logic */}
                                            <div>
                                                <p style={{ marginBottom: '1rem', fontSize: '0.9rem' }}>Map your file columns to system fields.</p>
                                                <div style={{ display: 'grid', gap: '1rem', maxHeight: '50vh', overflowY: 'auto' }}>
                                                    {Object.keys(mapping).map(field => (
                                                        <div key={field} style={{ background: 'rgba(255,255,255,0.05)', padding: '0.75rem', borderRadius: '4px' }}>
                                                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                                                                <div style={{ fontWeight: 600, textTransform: 'capitalize' }}>{field.replace(/([A-Z])/g, ' $1')}</div>
                                                                {/* Formula Button */}
                                                                {(field.includes('Cost') || field === 'weightGrams') && (
                                                                    <button
                                                                        onClick={() => { setShowFormulaBuilder(true); setCurrentFormulaField(field); }}
                                                                        style={{ fontSize: '0.7rem', color: mapping[field].formula ? '#facc15' : 'var(--text-secondary)', background: 'none', border: 'none', cursor: 'pointer' }}
                                                                    >
                                                                        {mapping[field].formula ? 'fx ' + mapping[field].formula : '+ Add Logic'}
                                                                    </button>
                                                                )}
                                                            </div>

                                                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.5rem' }}>
                                                                <select
                                                                    value={mapping[field].col}
                                                                    onChange={e => setMapping({ ...mapping, [field]: { ...mapping[field], col: e.target.value } })}
                                                                    style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid var(--border-subtle)', color: 'white' }}
                                                                >
                                                                    <option value="">(Select Column)</option>
                                                                    {importHeaders.map(h => <option key={h} value={h}>{h}</option>)}
                                                                </select>

                                                                {(field.includes('Cost') || field === 'labourCost' || field === 'materialCost') && (
                                                                    <>
                                                                        <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.8rem' }}>
                                                                            <input type="checkbox" checked={mapping[field].isRate} onChange={e => setMapping({ ...mapping, [field]: { ...mapping[field], isRate: e.target.checked } })} />
                                                                            Is Rate / Gram?
                                                                        </label>
                                                                        <input
                                                                            type="number"
                                                                            placeholder="Or Constant"
                                                                            onChange={e => setMapping({ ...mapping, [field]: { ...mapping[field], constant: parseFloat(e.target.value) } })}
                                                                            style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid var(--border-subtle)', color: 'white', padding: '0.2rem', fontSize: '0.8rem' }}
                                                                        />
                                                                    </>
                                                                )}
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>

                                            {/* Right: Template & Tools */}
                                            <div style={{ borderLeft: '1px solid var(--border-subtle)', paddingLeft: '1.5rem' }}>
                                                <h4 style={{ marginBottom: '1rem', color: 'var(--text-secondary)' }}>Logic & Templates</h4>

                                                {showFormulaBuilder && currentFormulaField && (
                                                    <div style={{ background: '#222', padding: '1rem', borderRadius: '4px', marginBottom: '1.5rem', border: '1px solid #444' }}>
                                                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                                                            <strong style={{ fontSize: '0.8rem' }}>Formula for {currentFormulaField}</strong>
                                                            <button onClick={() => setShowFormulaBuilder(false)}>x</button>
                                                        </div>
                                                        <input
                                                            type="text"
                                                            value={mapping[currentFormulaField].formula || ''}
                                                            onChange={e => setMapping({ ...mapping, [currentFormulaField]: { ...mapping[currentFormulaField], formula: e.target.value } })}
                                                            placeholder="e.g. {{Weight}} * {{Rate}} + 20"
                                                            style={{ width: '100%', marginBottom: '0.5rem', padding: '0.5rem', background: 'black', border: '1px solid #444', color: 'white' }}
                                                        />
                                                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.25rem' }}>
                                                            {importHeaders.map(h => (
                                                                <button key={h} onClick={() => handleFormulaClick(h)} style={{ fontSize: '0.7rem', padding: '2px 5px', background: '#333', border: 'none', color: '#ccc', cursor: 'pointer' }}>
                                                                    {h}
                                                                </button>
                                                            ))}
                                                        </div>
                                                    </div>
                                                )}

                                                <div style={{ background: 'rgba(255,255,255,0.02)', padding: '1rem', borderRadius: '4px' }}>
                                                    <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.5rem' }}>Save as Template</label>
                                                    <input
                                                        type="text"
                                                        placeholder="Template Name (e.g. Acme Gold Import)"
                                                        value={templateName}
                                                        onChange={e => setTemplateName(e.target.value)}
                                                        style={{ width: '100%', padding: '0.5rem', background: 'black', border: '1px solid #444', color: 'white', marginBottom: '0.5rem' }}
                                                    />
                                                    <button className="btn" onClick={handleSaveTemplate} style={{ width: '100%', fontSize: '0.8rem' }}>Save Template</button>
                                                </div>

                                                <div style={{ marginTop: '2rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                                    <button className="btn btn-primary" onClick={processImport}>Process Import</button>
                                                    <button className="btn" onClick={() => setShowImportModal(false)}>Cancel</button>
                                                </div>
                                            </div>
                                        </div>
                                    ) : (
                                        // Step 3: Split View
                                        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 50%) 1fr', gap: '2rem', height: '70vh' }}>
                                            {/* Left: Doc Preview */}
                                            <div style={{ background: '#333', borderRadius: '8px', overflow: 'hidden', height: '100%' }}>
                                                {filePreviewUrl ? (
                                                    <iframe src={filePreviewUrl} style={{ width: '100%', height: '100%', border: 'none' }} />
                                                ) : (
                                                    <div style={{ padding: '2rem', color: 'white' }}>No preview available</div>
                                                )}
                                            </div>
                                            {/* Right: Manual Entry */}
                                            <div style={{ overflowY: 'auto', display: 'flex', flexDirection: 'column' }}>
                                                <h3 style={{ fontSize: '1rem', marginBottom: '0.5rem', color: 'var(--color-brand-gold)' }}>
                                                    {items.length > 0 ? `✅ ${items.length} Items Extracted` : 'Enter Items Manually'}
                                                </h3>
                                                <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>
                                                    {items.length > 0
                                                        ? 'Items extracted from your PDF are listed below. Review them and click "Done" to continue.'
                                                        : 'View document on left, type items here.'}
                                                </p>

                                                {/* Condensed Items Grid */}
                                                <div style={{ flex: 1, overflowY: 'auto', border: '1px solid var(--border-subtle)', borderRadius: '4px' }}>
                                                    <table style={{ width: '100%', fontSize: '0.75rem', borderCollapse: 'collapse' }}>
                                                        <thead>
                                                            <tr style={{ textAlign: 'left', color: 'var(--text-secondary)', background: 'rgba(0,0,0,0.2)', position: 'sticky', top: 0 }}>
                                                                <th style={{ padding: '0.5rem', width: '30%' }}>Description</th>
                                                                <th style={{ padding: '0.5rem' }}>Code</th>
                                                                <th style={{ padding: '0.5rem', textAlign: 'right' }}>Qty</th>
                                                                <th style={{ padding: '0.5rem', textAlign: 'right' }}>Price</th>
                                                                <th style={{ padding: '0.5rem', textAlign: 'right' }}>Total</th>
                                                            </tr>
                                                        </thead>
                                                        <tbody>
                                                            {items.map(item => (
                                                                <tr key={item.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                                                                    <td style={{ padding: '0.25rem 0.5rem' }}>{item.description || '-'}</td>
                                                                    <td style={{ padding: '0.25rem 0.5rem' }}>{item.code || '-'}</td>
                                                                    <td style={{ padding: '0.25rem 0.5rem', textAlign: 'right' }}>{item.quantity}</td>
                                                                    <td style={{ padding: '0.25rem 0.5rem', textAlign: 'right' }}>{item.rawCost.toFixed(2)}</td>
                                                                    <td style={{ padding: '0.25rem 0.5rem', textAlign: 'right' }}>{(item.rawCost * item.quantity).toFixed(2)}</td>
                                                                </tr>
                                                            ))}
                                                        </tbody>
                                                    </table>
                                                </div>

                                                <button
                                                    className="btn"
                                                    onClick={() => { setShowImportModal(false); setImportStep(1); }}
                                                    style={{ marginTop: '1rem', width: '100%', border: '1px solid var(--border-subtle)' }}
                                                >
                                                    Done / Close Split View
                                                </button>

                                                <p style={{ marginTop: '1rem', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                                                    Check the "Add Item Line" section in the main screen to add new rows while viewing this modal.
                                                    <br />(Tip: Monitor size might affect visibility)
                                                </p>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Add Item Form (Inline or Modal?) Inline Grid is faster */}
                    <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: "1.5rem" }}>
                        <thead>
                            <tr style={{ borderBottom: "1px solid rgba(255,255,255,0.1)", textAlign: "left", fontSize: "0.8rem", color: "var(--text-secondary)" }}>
                                <th style={{ padding: "0.75rem" }}>Code</th>
                                <th style={{ padding: "0.75rem" }}>Description</th>
                                <th style={{ padding: "0.75rem", textAlign: "right" }}>Qty</th>
                                <th style={{ padding: "0.75rem", textAlign: "right" }}>Weight (g)</th>
                                <th style={{ padding: "0.75rem", textAlign: "right" }}>Material Cost</th>
                                <th style={{ padding: "0.75rem", textAlign: "right" }}>Labour Cost</th>
                                <th style={{ padding: "0.75rem", textAlign: "right" }}>Raw Cost ({currency})</th>
                                <th style={{ padding: "0.75rem" }}></th>
                            </tr>
                        </thead>
                        <tbody>
                            {items.map((item, idx) => (
                                <tr key={item.id} style={{ borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
                                    <td style={{ padding: "0.5rem" }}>
                                        <input value={item.code} onChange={e => updateItem(item.id, { code: e.target.value })}
                                            style={{ width: "100%", background: "transparent", border: "1px solid rgba(255,255,255,0.1)", padding: "0.25rem", color: "white" }} />
                                    </td>
                                    <td style={{ padding: "0.5rem" }}>
                                        <input value={item.description} onChange={e => updateItem(item.id, { description: e.target.value })}
                                            style={{ width: "100%", background: "transparent", border: "1px solid rgba(255,255,255,0.1)", padding: "0.25rem", color: "white" }} />
                                    </td>
                                    <td style={{ padding: "0.5rem" }}>
                                        <input type="number" value={item.quantity} onChange={e => updateItem(item.id, { quantity: parseFloat(e.target.value) })}
                                            style={{ width: "50px", textAlign: "right", background: "transparent", border: "1px solid rgba(255,255,255,0.1)", padding: "0.25rem", color: "white" }} />
                                    </td>
                                    <td style={{ padding: "0.5rem" }}>
                                        <input type="number" step="0.01" value={item.weightGrams} onChange={e => updateItem(item.id, { weightGrams: parseFloat(e.target.value) })}
                                            style={{ width: "70px", textAlign: "right", background: "transparent", border: "1px solid rgba(255,255,255,0.1)", padding: "0.25rem", color: "white" }} />
                                    </td>
                                    <td style={{ padding: "0.5rem" }}>
                                        <input type="number" step="0.01" value={item.materialCost} onChange={e => updateItem(item.id, { materialCost: parseFloat(e.target.value) })}
                                            style={{ width: "80px", textAlign: "right", background: "transparent", border: "1px solid rgba(255,255,255,0.1)", padding: "0.25rem", color: "white" }} />
                                    </td>
                                    <td style={{ padding: "0.5rem" }}>
                                        <input type="number" step="0.01" value={item.labourCost} onChange={e => updateItem(item.id, { labourCost: parseFloat(e.target.value) })}
                                            style={{ width: "80px", textAlign: "right", background: "transparent", border: "1px solid rgba(255,255,255,0.1)", padding: "0.25rem", color: "white" }} />
                                    </td>
                                    <td style={{ padding: "0.5rem", textAlign: "right" }}>
                                        {((item.materialCost + item.labourCost + item.otherCost) * item.quantity).toFixed(2)}
                                    </td>
                                    <td style={{ padding: "0.5rem" }}>
                                        <button onClick={() => setItems(items.filter(i => i.id !== item.id))} style={{ color: "#f87171", background: "none", border: "none", cursor: "pointer" }}>✕</button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>

                    <button className="btn" onClick={handleAddItem} style={{ background: "rgba(255,255,255,0.05)", border: "1px dashed var(--border-subtle)", width: "100%", padding: "1rem" }}>
                        + Add Item Line
                    </button>

                    <div style={{ marginTop: "2rem", display: "flex", justifyContent: "space-between" }}>
                        <button className="btn" onClick={() => setStep(1)} style={{ background: "transparent", border: "1px solid var(--border-subtle)", color: "var(--text-secondary)" }}>← Back</button>
                        <button className="btn btn-primary" onClick={() => setStep(3)} disabled={items.length === 0}>Next: Add Landed Costs →</button>
                    </div>
                </div>
            )}

            {step === 3 && (
                <div style={{ display: "grid", gridTemplateColumns: "1fr 350px", gap: "2rem" }}>

                    {/* Main Content: Review Items with Allocation Columns */}
                    <div>
                        <div className="card" style={{ padding: "1.5rem", marginBottom: "1.5rem" }}>
                            <h3 style={{ fontSize: "1.1rem", color: "var(--text-primary)", marginBottom: "1rem" }}>Cost Allocation Preview</h3>
                            <div style={{ overflowX: "auto" }}>
                                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.85rem" }}>
                                    <thead>
                                        <tr style={{ borderBottom: "1px solid rgba(255,255,255,0.1)", textAlign: "right", color: "var(--text-secondary)" }}>
                                            <th style={{ textAlign: "left", padding: "0.5rem" }}>Item</th>
                                            <th style={{ padding: "0.5rem" }}>Base Cost</th>
                                            <th style={{ padding: "0.5rem", color: "#60a5fa" }}>+ Duty</th>
                                            <th style={{ padding: "0.5rem", color: "#a78bfa" }}>+ Ship</th>
                                            <th style={{ padding: "0.5rem", color: "#f472b6" }}>+ Other</th>
                                            <th style={{ padding: "0.5rem", fontWeight: 700, color: "var(--color-brand-gold)" }}>= Landed Unit</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {allocatedItems.map(item => (
                                            <tr key={item.id} style={{ borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
                                                <td style={{ textAlign: "left", padding: "0.5rem" }}>
                                                    <div>{item.description}</div>
                                                    <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>{item.code}</div>
                                                </td>
                                                <td style={{ padding: "0.5rem", textAlign: "right" }}>
                                                    {formatGBP(item.rawCost * (currency !== 'GBP' ? exchangeRate : 1))}
                                                </td>
                                                <td style={{ padding: "0.5rem", textAlign: "right", color: "#60a5fa" }}>{formatGBP(item.allocatedDuty / item.quantity)}</td>
                                                <td style={{ padding: "0.5rem", textAlign: "right", color: "#a78bfa" }}>{formatGBP(item.allocatedShipping / item.quantity)}</td>
                                                <td style={{ padding: "0.5rem", textAlign: "right", color: "#f472b6" }}>{formatGBP((item.allocatedInsurance + item.allocatedOther) / item.quantity)}</td>
                                                <td style={{ padding: "0.5rem", textAlign: "right", fontWeight: 700, color: "var(--color-brand-gold)" }}>
                                                    {formatGBP(item.unitLandedCost)}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>

                    {/* Sidebar: Add Costs */}
                    <div>
                        <div className="card" style={{ padding: "1.5rem", position: "sticky", top: "1rem" }}>
                            <h3 style={{ fontSize: "1.1rem", color: "var(--color-brand-gold)", marginBottom: "1rem" }}>Extra Expenses</h3>

                            <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                                {additionalCosts.map(cost => (
                                    <div key={cost.id} style={{ background: "rgba(255,255,255,0.05)", padding: "1rem", borderRadius: "8px" }}>
                                        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.5rem" }}>
                                            <select value={cost.type} onChange={e => updateCost(cost.id, { type: e.target.value })}
                                                style={{ background: "transparent", border: "none", color: "var(--text-primary)", fontWeight: 600 }}>
                                                <option value="duty">Duty</option>
                                                <option value="shipping">Shipping</option>
                                                <option value="insurance">Insurance</option>
                                                <option value="other">Other</option>
                                            </select>
                                            <button onClick={() => removeCost(cost.id)} style={{ color: "#f87171", background: "none", border: "none", cursor: "pointer" }}>✕</button>
                                        </div>
                                        <div style={{ marginBottom: "0.5rem" }}>
                                            <input type="number" value={cost.amount} onChange={e => updateCost(cost.id, { amount: parseFloat(e.target.value) })}
                                                placeholder="Amount"
                                                style={{ width: "100%", padding: "0.5rem", background: "rgba(0,0,0,0.2)", border: "1px solid var(--border-subtle)", borderRadius: "4px", color: "var(--text-primary)" }} />
                                        </div>
                                        <div>
                                            <label style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>Allocate By:</label>
                                            <select value={cost.allocationMethod} onChange={e => updateCost(cost.id, { allocationMethod: e.target.value })}
                                                style={{ width: "100%", padding: "0.25rem", background: "transparent", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "4px", color: "var(--text-primary)", fontSize: "0.8rem", marginTop: "0.25rem" }}>
                                                <option value="value">Item Value</option>
                                                <option value="weight">Item Weight</option>
                                                <option value="quantity">Per Item</option>
                                            </select>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            <button className="btn" onClick={handleAddCost} style={{ width: "100%", marginTop: "1rem", border: "1px dashed var(--border-subtle)", background: "rgba(255,255,255,0.02)", color: "var(--text-secondary)" }}>
                                + Add Expense
                            </button>

                            <div style={{ marginTop: "2rem", borderTop: "2px solid var(--border-subtle)", paddingTop: "1rem" }}>
                                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.5rem" }}>
                                    <span>Total Items Cost</span>
                                    <span>{formatGBP(allocatedItems.reduce((s, i) => s + (i.rawCost * i.quantity * (currency !== 'GBP' ? exchangeRate : 1)), 0))}</span>
                                </div>
                                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.5rem", color: "#f472b6" }}>
                                    <span>Total Expenses</span>
                                    <span>{formatGBP(additionalCosts.reduce((s, c) => s + c.amount, 0))}</span>
                                </div>
                                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "1.2rem", fontWeight: 700, marginTop: "1rem" }}>
                                    <span>Grand Total</span>
                                    <span className="text-gradient-gold">{formatGBP(allocatedItems.reduce((s, i) => s + i.totalLandedCost, 0))}</span>
                                </div>
                            </div>

                            <button className="btn btn-primary" onClick={handleCommit} style={{ width: "100%", marginTop: "1.5rem", padding: "1rem", fontSize: "1.1rem" }}>
                                Commit to Inventory
                            </button>

                            <div style={{ marginTop: "1rem", textAlign: "center" }}>
                                <button onClick={() => setStep(2)} style={{ background: "none", border: "none", color: "var(--text-secondary)", textDecoration: "underline", cursor: "pointer" }}>← Edit Items</button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
