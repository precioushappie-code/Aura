"use client";

import { useState, useEffect, useMemo } from "react";
import { Item, ItemStatus } from "../types/item";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { db } from "../services/db";
import { calculatePricing, calculateProfit, formatGBP, formatINR, formatProfitDisplay, DEFAULTS, KNOWN_PROFIT_PERCENTAGES } from "../services/pricingEngine";
import { exportInventoryToExcel } from "../services/exportService";
import { useAuth } from "../contexts/AuthContext";

// Status display config
const STATUS_CONFIG: Record<string, { label: string; icon: string; bg: string; color: string }> = {
    "sold": { label: "SOLD", icon: "🔴", bg: "rgba(34, 197, 94, 0.1)", color: "#4ade80" },
    "not sold": { label: "AVAILABLE", icon: "🟢", bg: "transparent", color: "#22c55e" },
    "faulty": { label: "FAULTY", icon: "⚠️", bg: "rgba(239, 68, 68, 0.12)", color: "#f87171" },
    "reserved": { label: "RESERVED", icon: "🟡", bg: "rgba(234, 179, 8, 0.1)", color: "#fbbf24" },
    "": { label: "UNKNOWN", icon: "⚪", bg: "transparent", color: "#9ca3af" },
};

const PAGE_SIZE = 25;

export default function InventoryPage() {
    const { user, hasPermission, loading } = useAuth();
    const router = useRouter();

    useEffect(() => {
        if (!loading && !hasPermission('canViewCosts')) {
            router.push('/');
        }
    }, [loading, hasPermission, router]);

    const [items, setItems] = useState<Item[]>([]);
    const [search, setSearch] = useState("");
    const [vendorFilter, setVendorFilter] = useState("All");
    const [statusFilter, setStatusFilter] = useState("All");
    const [page, setPage] = useState(1);
    const [sortConfig, setSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' } | null>(null);

    // Add item form
    const [showAddForm, setShowAddForm] = useState(false);
    const [newItem, setNewItem] = useState({
        vendor: "", itemDetail: "", codeSerialNumber: "",
        priceINR: 0, exchangeRate: DEFAULTS.exchangeRate,
        profitPercentage: DEFAULTS.profitPercentage,
        expensesGBP: DEFAULTS.expensesGBP,
        discountPercentage: DEFAULTS.discountPercentage,
        currentLocation: "Vault",
        source: "Manual",
    });

    // Learned data
    const [vendors, setVendors] = useState<{ name: string; count: number }[]>([]);

    // Editable Grid State
    const [editingCell, setEditingCell] = useState<{ id: string; field: keyof Item } | null>(null);
    const [tempValue, setTempValue] = useState<string | number>("");
    const [pendingSave, setPendingSave] = useState<{ id: string; field: keyof Item; oldValue: any; newValue: any } | null>(null);
    const [showReasonModal, setShowReasonModal] = useState(false);
    const [editReason, setEditReason] = useState("");
    const [highlightedCells, setHighlightedCells] = useState<Set<string>>(new Set()); // "id:field" strings

    // Bulk Edit State
    const [selectedItems, setSelectedItems] = useState<Set<string>>(new Set());
    const [showBulkEditModal, setShowBulkEditModal] = useState(false);
    const [bulkField, setBulkField] = useState<keyof Item | "status">("status");
    const [bulkValue, setBulkValue] = useState<any>("");
    const [bulkReason, setBulkReason] = useState("");



    useEffect(() => {
        if (!loading && hasPermission('canViewCosts')) {
            loadItems();
        }
    }, [loading, hasPermission]);

    // Loading state handled in main return to avoid hook order violations
    const isLoadingAccess = loading || !hasPermission('canViewCosts');

    const loadItems = async () => {
        const allItems = await db.items.toArray();
        setItems(allItems);

        // Learn vendors
        const vendorMap = new Map<string, number>();
        allItems.forEach(i => {
            const v = i.vendor || "Unknown";
            vendorMap.set(v, (vendorMap.get(v) || 0) + 1);
        });
        setVendors(
            Array.from(vendorMap.entries())
                .map(([name, count]) => ({ name, count }))
                .sort((a, b) => b.count - a.count)
        );
    };

    // Filter + search + paginate
    const filtered = useMemo(() => {
        let result = [...items];
        if (vendorFilter !== "All") result = result.filter(i => i.vendor === vendorFilter);
        if (statusFilter !== "All") result = result.filter(i => i.status === statusFilter);
        if (search.trim()) {
            const q = search.toLowerCase();
            result = result.filter(i =>
                (i.codeSerialNumber || "").toLowerCase().includes(q) ||
                (i.vendor || "").toLowerCase().includes(q) ||
                (i.itemDetail || "").toLowerCase().includes(q) ||
                (i.notes || "").toLowerCase().includes(q)
            );
        }
        return result;
    }, [items, vendorFilter, statusFilter, search]);

    const sorted = useMemo(() => {
        let result = [...filtered];
        if (sortConfig) {
            result.sort((a, b) => {
                const aValue = (a as any)[sortConfig.key] || "";
                const bValue = (b as any)[sortConfig.key] || "";

                if (aValue < bValue) return sortConfig.direction === 'asc' ? -1 : 1;
                if (aValue > bValue) return sortConfig.direction === 'asc' ? 1 : -1;
                return 0;
            });
        } else {
            // Default sort by createdAt desc (newest first) if available, else by ID/Index implicit
            result.sort((a, b) => (new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()));
        }
        return result;
    }, [filtered, sortConfig]);

    const requestSort = (key: string) => {
        let direction: 'asc' | 'desc' = 'asc';
        if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
            direction = 'desc';
        }
        setSortConfig({ key, direction });
    };

    const getSortIcon = (key: string) => {
        if (!sortConfig || sortConfig.key !== key) return <span style={{ opacity: 0.3 }}>↕</span>;
        return sortConfig.direction === 'asc' ? '↑' : '↓';
    };

    const totalPages = Math.ceil(sorted.length / PAGE_SIZE);
    const pageItems = sorted.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

    // Stats
    const totalValue = items.filter(i => i.status !== "sold").reduce((s, i) => s + (i.postDiscountPrice || 0), 0);
    const soldCount = items.filter(i => i.status === "sold").length;
    const availCount = items.filter(i => i.status === "not sold" || i.status === "").length;

    // Add item handler
    const handleAddItem = async () => {
        const pricing = calculatePricing(newItem);
        const item: Item = {
            id: crypto.randomUUID(),
            vendor: newItem.vendor,
            itemDetail: newItem.itemDetail,
            codeSerialNumber: newItem.codeSerialNumber,
            priceINR: newItem.priceINR,
            exchangeRate: newItem.exchangeRate,
            gbpPrice: pricing.gbpPrice,
            profitPercentage: newItem.profitPercentage,
            priceAfterProfit: pricing.priceAfterProfit,
            expensesGBP: newItem.expensesGBP,
            tagPrice: pricing.tagPrice,
            discountPercentage: newItem.discountPercentage,
            postDiscountPrice: pricing.postDiscountPrice,
            status: "not sold",
            currentLocation: newItem.currentLocation,
            ownershipType: "owned",
            createdAt: new Date().toISOString(),
            source: newItem.source || "Manual",
        };
        await db.items.add(item);
        setShowAddForm(false);
        setNewItem({
            vendor: "", itemDetail: "", codeSerialNumber: "",
            priceINR: 0, exchangeRate: DEFAULTS.exchangeRate,
            profitPercentage: DEFAULTS.profitPercentage,
            expensesGBP: DEFAULTS.expensesGBP,
            discountPercentage: DEFAULTS.discountPercentage,
            currentLocation: "Vault",
            source: "Manual",
        });
        loadItems();
    };

    // Inline status change
    const handleStatusChange = async (id: string, newStatus: ItemStatus) => {
        try {
            const updates: Partial<Item> = { status: newStatus, updatedAt: new Date().toISOString() };
            if (newStatus === "sold") {
                const item = items.find(i => i.id === id);
                if (item) {
                    updates.soldPrice = item.postDiscountPrice;
                    updates.profitAmount = calculateProfit(item.postDiscountPrice, item.gbpPrice);
                }
            }
            await db.items.update(id, updates);

            // Add Audit Log
            try {
                await db.auditLog.add({
                    id: crypto.randomUUID(),
                    userId: user?.id || 'unknown',
                    userName: user?.name || 'Admin',
                    userRole: user?.role || 'admin',
                    entityType: 'item',
                    entityId: id,
                    entityDescription: `Item ${id.slice(0, 8)}...`,
                    action: 'update',
                    changes: { field: 'status', oldValue: items.find(i => i.id === id)?.status, newValue: newStatus },
                    timestamp: new Date().toISOString()
                });
            } catch (auditErr) {
                console.error("Failed to log status change", auditErr);
            }

            loadItems();
        } catch (error) {
            console.error("Failed to update status:", error);
            alert("Failed to update status. Please check console.");
        }
    };

    // Inline sold price 
    const handleSoldPriceUpdate = async (id: string, soldPrice: number) => {
        const item = items.find(i => i.id === id);
        if (!item) return;
        await db.items.update(id, {
            soldPrice,
            profitAmount: calculateProfit(soldPrice, item.gbpPrice),
            updatedAt: new Date().toISOString(),
        });
        loadItems();
    };

    // Pricing preview for add form
    const preview = calculatePricing(newItem);

    // Table cell style
    const cellStyle: React.CSSProperties = { padding: '0.6rem 0.75rem', borderBottom: '1px solid rgba(255,255,255,0.06)', fontSize: '0.85rem', whiteSpace: 'nowrap' };
    const headerStyle: React.CSSProperties = { ...cellStyle, color: 'var(--color-brand-gold)', fontWeight: 600, fontSize: '0.75rem', textTransform: 'uppercase' as const, letterSpacing: '0.05em', background: 'rgba(165, 121, 51, 0.08)', borderBottom: '1px solid rgba(211, 177, 103, 0.2)' };

    // --- Editable Grid Logic ---
    const isEditable = (item: Item, field: keyof Item): boolean => {
        if (item.status === "sold" && field !== "notes") return false;
        if (["id", "createdAt", "updatedAt", "profitPercentage", "tagPrice", "postDiscountPrice", "slNo", "soldPrice", "profitAmount"].includes(field)) return false;
        return true;
    };

    const handleCellClick = (item: Item, field: keyof Item, value: any) => {
        if (!isEditable(item, field)) return;
        setEditingCell({ id: item.id, field });
        setTempValue(value === undefined || value === null ? "" : value);
    };

    const initiateSave = () => {
        if (!editingCell) return;
        const { id, field } = editingCell;
        const item = items.find(i => i.id === id);
        if (!item) return cancelEdit();

        const oldValue = (item as any)[field];
        const newValue = tempValue;

        if (oldValue == newValue) { cancelEdit(); return; }
        setPendingSave({ id, field, oldValue, newValue });
        setShowReasonModal(true);
    };

    const cancelEdit = () => {
        setEditingCell(null);
        setTempValue("");
        setPendingSave(null);
        setShowReasonModal(false);
        setEditReason("");
    };

    const confirmSave = async () => {
        if (!pendingSave) return;
        const { id, field, newValue, oldValue } = pendingSave;
        if (!editReason.trim()) { alert("Please enter a reason."); return; }

        try {
            const updateData: any = { [field]: newValue, updatedAt: new Date().toISOString() };
            await db.items.update(id, updateData);

            // Audit Log
            const logEntry = {
                id: crypto.randomUUID(),
                userId: 'user',
                userName: 'Admin',
                userRole: 'admin',
                entityType: 'item' as const,
                entityId: id,
                entityDescription: `Item ${id}`,
                action: 'update' as const,
                changes: { field, oldValue, newValue, reason: editReason },
                timestamp: new Date().toISOString()
            };
            await db.auditLog.add(logEntry);

            setHighlightedCells(prev => new Set(prev).add(`${id}:${field}`));
            cancelEdit();
            loadItems();
        } catch (e) {
            console.error("Save failed", e);
            alert("Failed to save");
        }
    };

    // --- Bulk Actions ---
    const toggleSelectAll = () => {
        if (selectedItems.size === pageItems.length) {
            setSelectedItems(new Set());
        } else {
            setSelectedItems(new Set(pageItems.map(i => i.id)));
        }
    };

    const toggleSelect = (id: string) => {
        const newSet = new Set(selectedItems);
        if (newSet.has(id)) newSet.delete(id);
        else newSet.add(id);
        setSelectedItems(newSet);
    };

    const handleBulkUpdate = async () => {
        if (!bulkReason.trim()) { alert("Please enter a reason for bulk update."); return; }
        if (selectedItems.size === 0) return;

        if (!confirm(`Are you sure you want to update ${selectedItems.size} items?`)) return;

        let successCount = 0;
        let errorCount = 0;
        const timestamp = new Date().toISOString();

        for (const id of Array.from(selectedItems)) {
            const item = items.find(i => i.id === id);
            if (!item) continue;

            try {
                const updatePayload: any = { updatedAt: timestamp };
                let newValue: any = bulkValue;

                // Special handling for numeric fields
                if (['priceINR', 'profitPercentage', 'discountPercentage', 'expensesGBP'].includes(bulkField as string)) {
                    newValue = parseFloat(String(bulkValue));
                    if (isNaN(newValue)) { console.warn(`[BulkEdit] Skipping ${id}: value "${bulkValue}" is not a valid number`); errorCount++; continue; }

                    // Safe pricing input with defaults for missing fields
                    const safePricingInput = {
                        priceINR: item.priceINR || 0,
                        exchangeRate: item.exchangeRate || 119,
                        profitPercentage: item.profitPercentage ?? 1.2,
                        expensesGBP: item.expensesGBP ?? 1.50,
                        discountPercentage: item.discountPercentage ?? 0.10,
                    };

                    if (bulkField === 'profitPercentage') {
                        updatePayload.profitPercentage = newValue;
                        safePricingInput.profitPercentage = newValue;
                        const pricing = calculatePricing(safePricingInput);
                        updatePayload.priceAfterProfit = pricing.priceAfterProfit;
                        updatePayload.tagPrice = pricing.tagPrice;
                        updatePayload.postDiscountPrice = pricing.postDiscountPrice;
                    } else if (bulkField === 'discountPercentage') {
                        const decimalDiscount = newValue / 100; // UI is 0-100, logic is 0-1
                        updatePayload.discountPercentage = decimalDiscount;
                        safePricingInput.discountPercentage = decimalDiscount;
                        const pricing = calculatePricing(safePricingInput);
                        updatePayload.postDiscountPrice = pricing.postDiscountPrice;
                    } else if (bulkField === 'priceINR') {
                        updatePayload.priceINR = newValue;
                        safePricingInput.priceINR = newValue;
                        const pricing = calculatePricing(safePricingInput);
                        updatePayload.gbpPrice = pricing.gbpPrice;
                        updatePayload.priceAfterProfit = pricing.priceAfterProfit;
                        updatePayload.tagPrice = pricing.tagPrice;
                        updatePayload.postDiscountPrice = pricing.postDiscountPrice;
                    } else {
                        updatePayload[bulkField] = newValue;
                    }
                } else {
                    updatePayload[bulkField] = newValue;
                }

                // Update item first
                await db.items.update(id, updatePayload);

                // Then log to audit (non-blocking — audit failure shouldn't block the update)
                try {
                    await db.auditLog.add({
                        id: crypto.randomUUID(),
                        userId: 'user',
                        userName: 'Admin',
                        userRole: 'admin',
                        entityType: 'item' as const,
                        entityId: id,
                        entityDescription: `${item.itemDetail || item.codeSerialNumber || id}`,
                        action: 'update' as const,
                        changes: { field: bulkField, oldValue: (item as any)[bulkField], newValue, reason: bulkReason, bulk: true },
                        timestamp,
                    });
                } catch (auditErr) {
                    console.warn(`[BulkEdit] Audit log failed for ${id}:`, auditErr);
                }

                successCount++;
            } catch (e) {
                console.error(`[BulkEdit] Failed to update item ${id} (${item.codeSerialNumber}):`, e);
                errorCount++;
            }
        }

        if (errorCount > 0) {
            alert(`Updated ${successCount} items. ${errorCount} items failed — check console for details.`);
        } else {
            alert(`Successfully updated ${successCount} items.`);
        }

        setShowBulkEditModal(false);
        setSelectedItems(new Set());
        setBulkReason("");
        loadItems();
    };

    const renderEditableCell = (item: Item, field: keyof Item, value: any, type: 'text' | 'number' = 'text', align: 'left' | 'right' | 'center' = 'left', symbol?: string) => {
        const isEditing = editingCell?.id === item.id && editingCell?.field === field;
        const isHighlighted = highlightedCells.has(`${item.id}:${field}`);

        return (
            <td
                style={{
                    ...cellStyle,
                    textAlign: align,
                    cursor: isEditable(item, field) ? 'pointer' : 'default',
                    background: isHighlighted ? 'rgba(234, 179, 8, 0.15)' : isEditing ? 'rgba(0,0,0,0.3)' : 'transparent',
                    boxShadow: isEditing ? 'inset 0 0 0 1px var(--color-brand-gold)' : 'none',
                    color: isHighlighted ? '#fde047' : 'inherit'
                }}
                onClick={() => !isEditing && handleCellClick(item, field, value)}
            >
                {isEditing ? (
                    <input
                        autoFocus
                        type={type}
                        value={tempValue}
                        onChange={e => setTempValue(type === 'number' ? parseFloat(e.target.value) : e.target.value)}
                        onBlur={initiateSave}
                        onKeyDown={e => {
                            if (e.key === 'Enter') initiateSave();
                            if (e.key === 'Escape') cancelEdit();
                        }}
                        style={{ width: '100%', background: 'transparent', border: 'none', color: 'var(--text-primary)', textAlign: align, outline: 'none', font: 'inherit' }}
                    />
                ) : (
                    <>
                        {symbol && <span style={{ opacity: 0.7 }}>{symbol} </span>}
                        {value}
                    </>
                )}
            </td>
        );
    };

    if (isLoadingAccess) {
        return (
            <div className="flex items-center justify-center min-h-screen">
                <div className="text-xl text-brand-gold">Loading...</div>
            </div>
        );
    }

    return (
        <div style={{ maxWidth: '100%', padding: '1rem 1.5rem' }}>
            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.5rem' }}>
                <div>
                    <Link href="/" style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', letterSpacing: '0.05em' }}>← DASHBOARD</Link>
                    <h1 className="text-gradient-gold" style={{ fontSize: '2.2rem', marginTop: '0.5rem', fontFamily: '"Playfair Display", serif' }}>Inventory Management</h1>
                    <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.5rem', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                        <span>📦 {items.length} items</span>
                        <span>•</span>
                        <span>🟢 {availCount} available</span>
                        <span>•</span>
                        <span>🔴 {soldCount} sold</span>
                        <span>•</span>
                        <span>💎 Stock: {formatGBP(totalValue)}</span>
                    </div>
                </div>
                <div style={{ display: 'flex', gap: '0.75rem' }}>
                    <button onClick={async () => { try { await exportInventoryToExcel(); } catch (e: any) { alert('Export failed: ' + e.message); } }} className="btn" style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)', fontSize: '0.8rem' }}>📤 Export</button>
                    <Link href="/settings/import" className="btn" style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)', fontSize: '0.8rem' }}>📥 Import</Link>
                    <Link href="/purchases/new" className="btn" style={{ background: 'rgba(165, 121, 51, 0.2)', border: '1px solid var(--color-brand-gold)', color: 'var(--color-brand-gold)', fontSize: '0.8rem' }}>🚢 Inbound Shipment</Link>
                    <button onClick={() => setShowAddForm(!showAddForm)} className="btn btn-primary" style={{ fontSize: '0.8rem' }}>
                        {showAddForm ? "✕ Cancel" : "+ Add Item"}
                    </button>
                </div>
            </div>

            {/* Filters & Search */}
            <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
                <input
                    placeholder="🔍 Search SKU, vendor, description..."
                    value={search}
                    onChange={e => { setSearch(e.target.value); setPage(1); }}
                    style={{ flex: 1, minWidth: '250px', background: 'rgba(0,0,0,0.3)', color: 'white', padding: '0.6rem 1rem', borderRadius: '8px', border: '1px solid var(--border-subtle)', fontSize: '0.9rem' }}
                />
                <select value={vendorFilter} onChange={e => { setVendorFilter(e.target.value); setPage(1); }} style={{ background: 'rgba(0,0,0,0.3)', color: 'white', padding: '0.6rem 0.75rem', borderRadius: '8px', border: '1px solid var(--border-subtle)', fontSize: '0.85rem' }}>
                    <option value="All">All Vendors</option>
                    {vendors.map(v => <option key={v.name} value={v.name}>{v.name} ({v.count})</option>)}
                </select>
                <select value={statusFilter} onChange={e => { setStatusFilter(e.target.value); setPage(1); }} style={{ background: 'rgba(0,0,0,0.3)', color: 'white', padding: '0.6rem 0.75rem', borderRadius: '8px', border: '1px solid var(--border-subtle)', fontSize: '0.85rem' }}>
                    <option value="All">All Status</option>
                    <option value="not sold">🟢 Available</option>
                    <option value="sold">🔴 Sold</option>
                    <option value="faulty">⚠️ Faulty</option>
                    <option value="reserved">🟡 Reserved</option>
                </select>
            </div>

            {/* Add Item Form */}
            {showAddForm && (
                <div className="card" style={{ marginBottom: '1.5rem', padding: '1.5rem' }}>
                    <h3 style={{ color: 'var(--text-accent)', marginBottom: '1rem', fontSize: '1.1rem' }}>Add New Item</h3>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '1rem' }}>
                        <div>
                            <label>Vendor</label>
                            <input list="vendor-list" value={newItem.vendor} onChange={e => setNewItem({ ...newItem, vendor: e.target.value })} className="input-field" placeholder="e.g. Naukar Jewllers" />
                            <datalist id="vendor-list">
                                {vendors.map(v => <option key={v.name} value={v.name}>{v.name} ({v.count} items)</option>)}
                            </datalist>
                        </div>
                        <div>
                            <label>Item Detail</label>
                            <input value={newItem.itemDetail} onChange={e => setNewItem({ ...newItem, itemDetail: e.target.value })} className="input-field" placeholder="e.g. Ear Cuff" />
                        </div>
                        <div>
                            <label>Code / Serial</label>
                            <input value={newItem.codeSerialNumber} onChange={e => setNewItem({ ...newItem, codeSerialNumber: e.target.value })} className="input-field" placeholder="e.g. EC11" />
                        </div>
                        <div>
                            <label>Price (INR)</label>
                            <input type="number" value={newItem.priceINR || ""} onChange={e => setNewItem({ ...newItem, priceINR: parseFloat(e.target.value) || 0 })} className="input-field" placeholder="₹" />
                        </div>
                        <div>
                            <label>Exchange Rate</label>
                            <input type="number" value={newItem.exchangeRate} onChange={e => setNewItem({ ...newItem, exchangeRate: parseFloat(e.target.value) || DEFAULTS.exchangeRate })} className="input-field" />
                        </div>
                        <div>
                            <label>Profit %</label>
                            <select value={newItem.profitPercentage} onChange={e => setNewItem({ ...newItem, profitPercentage: parseFloat(e.target.value) })} className="input-field">
                                {KNOWN_PROFIT_PERCENTAGES.map(p => (
                                    <option key={p.value} value={p.value}>{p.label}</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label>Discount %</label>
                            <input type="number" step="0.5" value={newItem.discountPercentage * 100} onChange={e => setNewItem({ ...newItem, discountPercentage: (parseFloat(e.target.value) || 0) / 100 })} className="input-field" />
                        </div>
                        <div>
                            <label>Expenses (GBP)</label>
                            <input type="number" step="0.01" value={newItem.expensesGBP} onChange={e => setNewItem({ ...newItem, expensesGBP: parseFloat(e.target.value) || DEFAULTS.expensesGBP })} className="input-field" />
                        </div>
                        <div>
                            <label>Location</label>
                            <select value={newItem.currentLocation} onChange={e => setNewItem({ ...newItem, currentLocation: e.target.value })} className="input-field">
                                <option value="Vault">Vault</option>
                                <option value="Showroom">Showroom</option>
                                <option value="Workshop">Workshop</option>
                            </select>
                        </div>
                        <div>
                            <label>Source</label>
                            <input value={newItem.source} onChange={e => setNewItem({ ...newItem, source: e.target.value })} className="input-field" placeholder="e.g. Manual" />
                        </div>
                    </div>
                    {/* Live Preview */}
                    <div style={{ marginTop: '1.25rem', padding: '1rem', background: 'rgba(0,0,0,0.2)', borderRadius: '8px', display: 'flex', gap: '2rem', flexWrap: 'wrap', fontSize: '0.85rem' }}>
                        <div><span style={{ color: 'var(--text-secondary)' }}>GBP Base:</span> <strong>{formatGBP(preview.gbpPrice)}</strong></div>
                        <div><span style={{ color: 'var(--text-secondary)' }}>+Profit ({formatProfitDisplay(newItem.profitPercentage)}):</span> <strong>{formatGBP(preview.priceAfterProfit)}</strong></div>
                        <div><span style={{ color: 'var(--text-secondary)' }}>+Expenses:</span> <strong>{formatGBP(newItem.expensesGBP)}</strong></div>
                        <div><span style={{ color: 'var(--color-brand-gold)' }}>TAG PRICE:</span> <strong style={{ color: 'var(--color-brand-gold)' }}>{formatGBP(preview.tagPrice)}</strong></div>
                        <div><span style={{ color: 'var(--text-secondary)' }}>-Discount ({newItem.discountPercentage * 100}%):</span> <strong>{formatGBP(preview.tagPrice - preview.postDiscountPrice)}</strong></div>
                        <div><span style={{ color: '#22c55e' }}>FINAL:</span> <strong style={{ color: '#22c55e' }}>{formatGBP(preview.postDiscountPrice)}</strong></div>
                    </div>
                    <div style={{ marginTop: '1rem', display: 'flex', gap: '0.75rem' }}>
                        <button onClick={handleAddItem} className="btn btn-primary" disabled={!newItem.codeSerialNumber || !newItem.priceINR}>Save Item</button>
                        <button onClick={() => { handleAddItem(); setShowAddForm(true); }} className="btn" style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }} disabled={!newItem.codeSerialNumber || !newItem.priceINR}>Save & Add Another</button>
                    </div>
                </div>
            )}

            {/* Inventory Grid */}
            <div style={{ overflowX: 'auto', border: '1px solid rgba(211, 177, 103, 0.15)', borderRadius: '12px', background: 'rgba(0,0,0,0.15)' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '1300px' }}>
                    <thead>
                        <tr>
                            <th style={{ ...headerStyle, width: '40px', paddingLeft: '1rem' }}>
                                <input type="checkbox"
                                    checked={pageItems.length > 0 && selectedItems.size === pageItems.length}
                                    onChange={toggleSelectAll}
                                    style={{ cursor: 'pointer', transform: 'scale(1.2)', accentColor: 'var(--color-brand-gold)' }}
                                />
                            </th>
                            <th style={headerStyle}>Sl</th>
                            <th style={{ ...headerStyle, cursor: 'pointer' }} onClick={() => requestSort('vendor')}>Vendor {getSortIcon('vendor')}</th>
                            <th style={{ ...headerStyle, cursor: 'pointer' }} onClick={() => requestSort('itemDetail')}>Item Detail {getSortIcon('itemDetail')}</th>
                            <th style={{ ...headerStyle, cursor: 'pointer' }} onClick={() => requestSort('codeSerialNumber')}>Code {getSortIcon('codeSerialNumber')}</th>
                            <th style={{ ...headerStyle, textAlign: 'right', cursor: 'pointer' }} onClick={() => requestSort('priceINR')}>INR {getSortIcon('priceINR')}</th>
                            <th style={{ ...headerStyle, textAlign: 'right', cursor: 'pointer' }} onClick={() => requestSort('gbpPrice')}>GBP Base {getSortIcon('gbpPrice')}</th>
                            <th style={{ ...headerStyle, textAlign: 'center' }}>Profit %</th>
                            <th style={{ ...headerStyle, textAlign: 'right', cursor: 'pointer' }} onClick={() => requestSort('tagPrice')}>TAG Price {getSortIcon('tagPrice')}</th>
                            <th style={{ ...headerStyle, textAlign: 'center' }}>Disc %</th>
                            <th style={{ ...headerStyle, textAlign: 'right', cursor: 'pointer' }} onClick={() => requestSort('postDiscountPrice')}>Final {getSortIcon('postDiscountPrice')}</th>
                            <th style={{ ...headerStyle, textAlign: 'center', cursor: 'pointer' }} onClick={() => requestSort('currentLocation')}>Location {getSortIcon('currentLocation')}</th>
                            <th style={{ ...headerStyle, textAlign: 'center', cursor: 'pointer' }} onClick={() => requestSort('status')}>Status {getSortIcon('status')}</th>
                            <th style={{ ...headerStyle, textAlign: 'right' }}>Sold Price</th>
                            <th style={{ ...headerStyle, textAlign: 'right' }}>Profit</th>
                            <th style={{ ...headerStyle, cursor: 'pointer' }} onClick={() => requestSort('createdAt')}>Date Added {getSortIcon('createdAt')}</th>
                            <th style={headerStyle}>Source</th>
                            <th style={headerStyle}>Notes</th>
                        </tr>
                    </thead>
                    <tbody>
                        {pageItems.length === 0 && (
                            <tr>
                                <td colSpan={13} style={{ ...cellStyle, textAlign: 'center', padding: '3rem', color: 'var(--text-secondary)' }}>
                                    {items.length === 0 ? (
                                        <div>
                                            <p style={{ fontSize: '1.2rem', marginBottom: '0.5rem' }}>No inventory items yet</p>
                                            <p style={{ fontSize: '0.85rem' }}>Click <strong>+ Add Item</strong> to add your first item, or <Link href="/settings/import" style={{ color: 'var(--color-brand-gold)' }}>📥 Import from spreadsheet</Link></p>
                                        </div>
                                    ) : "No items match your filters"}
                                </td>
                            </tr>
                        )}
                        {pageItems.map((item, idx) => {
                            const sc = STATUS_CONFIG[item.status] || STATUS_CONFIG[""];
                            const dateAdded = item.createdAt ? new Date(item.createdAt).toLocaleDateString() : "-";
                            const sourceLabel = item.source === "import" ? "Excel" : item.source === "invoice" ? "Invoice" : item.source === "manual" ? "Manual" : "-";
                            const profit = item.soldPrice ? calculateProfit(item.soldPrice, item.gbpPrice) : 0;
                            const rowNum = (page - 1) * PAGE_SIZE + idx + 1;

                            return (
                                <tr key={item.id} style={{ background: selectedItems.has(item.id) ? 'rgba(165, 121, 51, 0.15)' : sc.bg, transition: 'background 0.15s' }}>
                                    <td style={{ ...cellStyle, width: '40px', paddingLeft: '1rem' }}>
                                        <input type="checkbox"
                                            checked={selectedItems.has(item.id)}
                                            onChange={() => toggleSelect(item.id)}
                                            style={{ cursor: 'pointer', transform: 'scale(1.2)', accentColor: 'var(--color-brand-gold)' }}
                                        />
                                    </td>
                                    <td style={{ ...cellStyle, color: 'var(--text-secondary)', fontSize: '0.8rem' }}>{item.slNo || rowNum}</td>
                                    {renderEditableCell(item, 'vendor', item.vendor)}
                                    {renderEditableCell(item, 'itemDetail', item.itemDetail)}
                                    <td style={cellStyle}>
                                        <Link href={`/items/${item.codeSerialNumber}`} style={{ color: 'var(--color-brand-gold)', fontWeight: 600, textDecoration: 'none' }}>
                                            {item.codeSerialNumber}
                                        </Link>
                                    </td>
                                    {renderEditableCell(item, 'priceINR', item.priceINR, 'number', 'right')}
                                    {renderEditableCell(item, 'gbpPrice', formatGBP(item.gbpPrice).replace('£', ''), 'number', 'right', '£')}
                                    <td style={{ ...cellStyle, textAlign: 'center', fontSize: '0.8rem' }}>{formatProfitDisplay(item.profitPercentage)}</td>
                                    {renderEditableCell(item, 'tagPrice', formatGBP(item.tagPrice).replace('£', ''), 'number', 'right', '£')}
                                    {renderEditableCell(item, 'discountPercentage', (item.discountPercentage * 100).toFixed(0), 'number', 'center', '%')}
                                    <td style={{ ...cellStyle, textAlign: 'right', fontWeight: 600 }}>{formatGBP(item.postDiscountPrice)}</td>
                                    {renderEditableCell(item, 'currentLocation', item.currentLocation)}
                                    <td style={{ ...cellStyle, textAlign: 'center' }}>
                                        <select
                                            value={item.status}
                                            onChange={e => handleStatusChange(item.id, e.target.value as ItemStatus)}
                                            style={{ background: 'transparent', color: sc.color, border: '1px solid rgba(255,255,255,0.1)', borderRadius: '4px', padding: '2px 4px', fontSize: '0.8rem', cursor: 'pointer' }}
                                        >
                                            <option value="not sold">🟢 Available</option>
                                            <option value="sold">🔴 Sold</option>
                                            <option value="reserved">🟡 Reserved</option>
                                            <option value="faulty">⚠️ Faulty</option>
                                        </select>
                                    </td>
                                    <td style={{ ...cellStyle, textAlign: 'right' }}>
                                        {item.status === "sold" ? (
                                            <input
                                                type="number"
                                                step="0.01"
                                                value={item.soldPrice ?? ""}
                                                onChange={e => handleSoldPriceUpdate(item.id, parseFloat(e.target.value) || 0)}
                                                style={{ width: '70px', background: 'transparent', border: 'none', borderBottom: '1px solid rgba(255,255,255,0.2)', color: '#4ade80', textAlign: 'right', fontSize: '0.85rem' }}
                                            />
                                        ) : "—"}
                                    </td>
                                    <td style={{ ...cellStyle, textAlign: 'right', color: profit > 0 ? '#4ade80' : profit < 0 ? '#ef4444' : 'var(--text-secondary)' }}>
                                        {item.status === "sold" && item.soldPrice ? formatGBP(profit) : "—"}
                                    </td>
                                    <td style={cellStyle}>{dateAdded}</td>
                                    <td style={cellStyle}>
                                        <span style={{
                                            padding: '2px 6px', borderRadius: '4px', fontSize: '0.75rem',
                                            background: item.source === 'import' ? 'rgba(59, 130, 246, 0.1)' : item.source === 'invoice' ? 'rgba(168, 85, 247, 0.1)' : 'rgba(255,255,255,0.05)',
                                            color: item.source === 'import' ? '#60a5fa' : item.source === 'invoice' ? '#c084fc' : 'var(--text-secondary)'
                                        }}>
                                            {item.source || "Manual"}
                                        </span>
                                    </td>
                                    {renderEditableCell(item, 'notes', item.notes)}
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
                <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '1rem', marginTop: '1.25rem' }}>
                    <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="btn" style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)', fontSize: '0.8rem', opacity: page === 1 ? 0.4 : 1 }}>← Prev</button>
                    <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Page {page} of {totalPages} ({filtered.length} items)</span>
                    <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages} className="btn" style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)', fontSize: '0.8rem', opacity: page === totalPages ? 0.4 : 1 }}>Next →</button>
                </div>
            )}

            {/* Bulk Action Bar */}
            {selectedItems.size > 0 && (
                <div style={{
                    position: 'fixed', bottom: '2rem', left: '50%', transform: 'translateX(-50%)',
                    background: '#1e1e1e', border: '1px solid var(--color-brand-gold)', borderRadius: '12px',
                    padding: '1rem 2rem', display: 'flex', alignItems: 'center', gap: '2rem',
                    boxShadow: '0 10px 25px -5px rgba(0,0,0,0.5)', zIndex: 100
                }}>
                    <span style={{ fontWeight: 600, color: 'white' }}>{selectedItems.size} items selected</span>
                    <div style={{ display: 'flex', gap: '1rem' }}>
                        <button onClick={() => { setShowBulkEditModal(true); setBulkReason(""); }} className="btn btn-primary">Bulk Edit</button>
                        <button onClick={() => setSelectedItems(new Set())} className="btn" style={{ background: 'transparent', border: '1px solid rgba(255,255,255,0.2)' }}>Cancel</button>
                    </div>
                </div>
            )}

            {/* Bulk Edit Modal */}
            {showBulkEditModal && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 200 }}>
                    <div className="card" style={{ width: '450px', padding: '2rem' }}>
                        <h2 style={{ color: 'var(--color-brand-gold)', marginTop: 0 }}>Bulk Edit</h2>
                        <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>Update {selectedItems.size} items at once.</p>

                        <div style={{ marginBottom: '1rem' }}>
                            <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.9rem' }}>Field to Update</label>
                            <select
                                value={bulkField}
                                onChange={e => { setBulkField(e.target.value as any); setBulkValue(""); }}
                                className="input-field"
                            >
                                <option value="status">Status</option>
                                <option value="currentLocation">Location</option>
                                <option value="vendor">Vendor</option>
                                <option value="profitPercentage">Profit %</option>
                                <option value="discountPercentage">Discount %</option>
                                <option value="priceINR">Price (INR)</option>
                                <option value="expensesGBP">Expenses (GBP)</option>
                            </select>
                        </div>

                        <div style={{ marginBottom: '1rem' }}>
                            <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.9rem' }}>New Value</label>
                            {bulkField === 'status' ? (
                                <select value={bulkValue} onChange={e => setBulkValue(e.target.value)} className="input-field">
                                    <option value="">Select Status...</option>
                                    <option value="not sold">Available</option>
                                    <option value="sold">Sold</option>
                                    <option value="reserved">Reserved</option>
                                    <option value="faulty">Faulty</option>
                                </select>
                            ) : bulkField === 'currentLocation' ? (
                                <select value={bulkValue} onChange={e => setBulkValue(e.target.value)} className="input-field">
                                    <option value="">Select Location...</option>
                                    <option value="Vault">Vault</option>
                                    <option value="Showroom">Showroom</option>
                                    <option value="Workshop">Workshop</option>
                                </select>
                            ) : (
                                <input
                                    type={['profitPercentage', 'discountPercentage', 'priceINR', 'expensesGBP'].includes(bulkField) ? 'number' : 'text'}
                                    value={bulkValue}
                                    onChange={e => setBulkValue(e.target.value)}
                                    className="input-field"
                                    placeholder="Enter new value"
                                />
                            )}
                        </div>

                        <div style={{ marginBottom: '1.5rem' }}>
                            <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.9rem' }}>Reason (Required)</label>
                            <textarea
                                value={bulkReason}
                                onChange={e => setBulkReason(e.target.value)}
                                className="input-field"
                                style={{ minHeight: '60px' }}
                                placeholder="Audit log reason..."
                            />
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem' }}>
                            <button onClick={() => setShowBulkEditModal(false)} className="btn">Cancel</button>
                            <button onClick={handleBulkUpdate} className="btn btn-primary" disabled={!bulkReason || !bulkValue}>Update All</button>
                        </div>
                    </div>
                </div>
            )}


            {/* Reason Modal */}
            {showReasonModal && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50 }}>
                    <div style={{ background: '#1e1e1e', padding: '1.5rem', borderRadius: '12px', border: '1px solid var(--color-brand-gold)', width: '400px', boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.5)' }}>
                        <h3 style={{ color: 'var(--color-brand-gold)', marginTop: 0 }}>Reason for Change</h3>
                        <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>
                            You are changing <strong>{pendingSave?.field}</strong> from <em>{pendingSave?.oldValue}</em> to <em>{pendingSave?.newValue}</em>.
                        </p>
                        <textarea
                            value={editReason}
                            onChange={e => setEditReason(e.target.value)}
                            placeholder="Enter reason for this edit..."
                            style={{ width: '100%', height: '80px', background: 'rgba(0,0,0,0.3)', border: '1px solid rgba(255,255,255,0.1)', color: 'white', padding: '0.5rem', borderRadius: '6px', marginBottom: '1rem' }}
                            autoFocus
                        />
                        <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                            <button onClick={cancelEdit} className="btn" style={{ background: 'transparent', border: '1px solid var(--border-subtle)' }}>Cancel</button>
                            <button onClick={confirmSave} className="btn btn-primary">Confirm & Save</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
