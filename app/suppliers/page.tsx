"use client";

import { useState, useEffect, useCallback, Suspense } from "react";
import { getSuppliers, saveSupplier, deleteSupplier, migrateFromLocalStorage } from "../services/supplierServiceDB";
import { Supplier } from "../types/supplier";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";

function SuppliersContent() {
    const searchParams = useSearchParams();
    const router = useRouter();
    const cameFromPurchases = searchParams.get('from') === 'purchases';

    const [suppliers, setSuppliers] = useState<Supplier[]>([]);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
    const [loading, setLoading] = useState(true);

    // Form State
    const [name, setName] = useState("");
    const [taxRate, setTaxRate] = useState("");
    const [margin, setMargin] = useState("");
    const [currency, setCurrency] = useState("INR");
    const [notes, setNotes] = useState("");
    const [contact, setContact] = useState("");
    const [email, setEmail] = useState("");

    const loadSuppliers = useCallback(async () => {
        setLoading(true);
        await migrateFromLocalStorage(); // One-time migration
        const data = await getSuppliers();
        setSuppliers(data);
        setLoading(false);
    }, []);

    useEffect(() => {
        loadSuppliers();
    }, [loadSuppliers]);

    const handleOpenModal = (supplier?: Supplier) => {
        if (supplier) {
            setEditingSupplier(supplier);
            setName(supplier.name);
            setTaxRate(supplier.taxRate.toString());
            setMargin(supplier.margin.toString());
            setCurrency(supplier.currency);
            setNotes(supplier.notes || "");
            setContact(supplier.contact || "");
            setEmail(supplier.email || "");
        } else {
            setEditingSupplier(null);
            setName("");
            setTaxRate("");
            setMargin("");
            setCurrency("INR");
            setNotes("");
            setContact("");
            setEmail("");
        }
        setIsModalOpen(true);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const newSupplier: Supplier = {
            id: editingSupplier ? editingSupplier.id : crypto.randomUUID(),
            name,
            normalizedName: name.toLowerCase().trim(),
            taxRate: parseFloat(taxRate) || 0,
            margin: parseFloat(margin) || 0,
            currency,
            notes,
            contact,
            email,
        };

        await saveSupplier(newSupplier);
        await loadSuppliers();
        setIsModalOpen(false);
    };

    const handleSaveAndGoToShipment = async (e: React.FormEvent) => {
        e.preventDefault();
        const newSupplier: Supplier = {
            id: editingSupplier ? editingSupplier.id : crypto.randomUUID(),
            name,
            normalizedName: name.toLowerCase().trim(),
            taxRate: parseFloat(taxRate) || 0,
            margin: parseFloat(margin) || 0,
            currency,
            notes,
            contact,
            email,
        };

        await saveSupplier(newSupplier);
        setIsModalOpen(false);
        router.push('/purchases/new');
    };

    const handleDelete = async (id: string) => {
        if (confirm("Are you sure you want to delete this supplier?")) {
            await deleteSupplier(id);
            await loadSuppliers();
        }
    };

    return (
        <div className="container" style={{ paddingTop: "var(--space-2xl)" }}>
            <header
                style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: "var(--space-2xl)",
                }}
            >
                <div>
                    <Link href={cameFromPurchases ? "/purchases/new" : "/"} style={{ color: "var(--text-secondary)", fontFamily: '"Cinzel", serif', fontSize: "0.9rem", letterSpacing: "0.05em" }}>
                        ← {cameFromPurchases ? 'BACK TO INBOUND SHIPMENT' : 'DASHBOARD'}
                    </Link>
                    <h1 className="text-gradient-gold" style={{ fontSize: "2.5rem", marginTop: "0.5rem", fontFamily: '"Playfair Display", serif' }}>Supplier Management</h1>
                </div>
                <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                    {cameFromPurchases && (
                        <Link href="/purchases/new" className="btn" style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)', fontSize: '0.85rem' }}>
                            📦 Go to Shipment
                        </Link>
                    )}
                    <button onClick={() => handleOpenModal()} className="btn btn-primary">
                        + Add Supplier
                    </button>
                </div>
            </header>

            {cameFromPurchases && (
                <div style={{
                    background: 'rgba(234, 179, 8, 0.08)',
                    border: '1px solid rgba(234, 179, 8, 0.25)',
                    borderRadius: '10px',
                    padding: '0.85rem 1.25rem',
                    marginBottom: '1.5rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.75rem',
                    fontSize: '0.85rem',
                    color: 'var(--text-secondary)'
                }}>
                    <span style={{ fontSize: '1.2rem' }}>💡</span>
                    <span>Create or select a supplier, then head back to <Link href="/purchases/new" style={{ color: 'var(--color-brand-gold)', fontWeight: 600 }}>Inbound Shipment</Link> to continue entering your purchase.</span>
                </div>
            )}

            {loading ? (
                <div className="card" style={{ textAlign: "center", padding: "3rem" }}>
                    <p style={{ color: "var(--text-secondary)" }}>Loading suppliers...</p>
                </div>
            ) : suppliers.length === 0 ? (
                <div className="card" style={{ textAlign: "center", padding: "3rem" }}>
                    <p style={{ color: "var(--text-secondary)" }}>No suppliers found. Add one to get started.</p>
                </div>
            ) : (
                <div style={{ display: "grid", gap: "var(--space-md)" }}>
                    {suppliers.map((s) => (
                        <div key={s.id} className="card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                            <div>
                                <h3 style={{ marginBottom: "0.25rem", color: "var(--color-brand-gold)" }}>{s.name}</h3>
                                <p style={{ color: "var(--text-secondary)", fontSize: "0.9rem" }}>
                                    Tax: {s.taxRate}% | Margin: {s.margin}% | Currency: {s.currency}
                                </p>
                                {s.contact && (
                                    <p style={{ color: "var(--text-secondary)", fontSize: "0.8rem", marginTop: "0.25rem" }}>
                                        📞 {s.contact} {s.email && `· ✉️ ${s.email}`}
                                    </p>
                                )}
                            </div>
                            <div style={{ display: "flex", gap: "0.5rem" }}>
                                <button
                                    onClick={() => handleOpenModal(s)}
                                    className="btn"
                                    style={{ background: "var(--bg-input)", color: "var(--text-primary)", padding: "0.5rem 1rem", fontSize: "0.85rem" }}
                                >
                                    Edit
                                </button>
                                <button
                                    onClick={() => handleDelete(s.id)}
                                    className="btn"
                                    style={{ background: "rgba(255, 69, 58, 0.1)", color: "#ff453a", padding: "0.5rem 1rem", fontSize: "0.85rem" }}
                                >
                                    Delete
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {isModalOpen && (
                <div
                    style={{
                        position: "fixed",
                        top: 0,
                        left: 0,
                        right: 0,
                        bottom: 0,
                        background: "rgba(0,0,0,0.7)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        zIndex: 1000,
                        backdropFilter: "blur(10px)",
                    }}
                    onClick={() => setIsModalOpen(false)}
                >
                    <div
                        className="card"
                        style={{ width: "100%", maxWidth: "550px", position: "relative" }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <h2 style={{ marginBottom: "1.5rem" }}>{editingSupplier ? "Edit Supplier" : "New Supplier"}</h2>
                        <form onSubmit={handleSubmit}>
                            <div style={{ marginBottom: "1rem" }}>
                                <label>Supplier Name</label>
                                <input
                                    className="input-field"
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    required
                                    placeholder="e.g. Royal Gems Ltd."
                                />
                            </div>
                            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", marginBottom: "1rem" }}>
                                <div>
                                    <label>Contact Number</label>
                                    <input
                                        className="input-field"
                                        value={contact}
                                        onChange={(e) => setContact(e.target.value)}
                                        placeholder="+91 ..."
                                    />
                                </div>
                                <div>
                                    <label>Email</label>
                                    <input
                                        type="email"
                                        className="input-field"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        placeholder="supplier@email.com"
                                    />
                                </div>
                            </div>
                            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "1rem", marginBottom: "1rem" }}>
                                <div>
                                    <label>Default Tax (%)</label>
                                    <input
                                        type="number"
                                        step="0.01"
                                        className="input-field"
                                        value={taxRate}
                                        onChange={(e) => setTaxRate(e.target.value)}
                                        required
                                        placeholder="0"
                                    />
                                </div>
                                <div>
                                    <label>Default Margin (%)</label>
                                    <input
                                        type="number"
                                        step="0.01"
                                        className="input-field"
                                        value={margin}
                                        onChange={(e) => setMargin(e.target.value)}
                                        required
                                        placeholder="0"
                                    />
                                </div>
                                <div>
                                    <label>Currency</label>
                                    <select
                                        className="input-field"
                                        value={currency}
                                        onChange={(e) => setCurrency(e.target.value)}
                                    >
                                        <option value="INR">INR (₹)</option>
                                        <option value="USD">USD ($)</option>
                                        <option value="EUR">EUR (€)</option>
                                        <option value="GBP">GBP (£)</option>
                                        <option value="AED">AED (د.إ)</option>
                                        <option value="THB">THB (฿)</option>
                                    </select>
                                </div>
                            </div>
                            <div style={{ marginBottom: "1.5rem" }}>
                                <label>Notes (Optional)</label>
                                <textarea
                                    className="input-field"
                                    value={notes}
                                    onChange={(e) => setNotes(e.target.value)}
                                    rows={3}
                                    placeholder="Any custom notes about this supplier..."
                                />
                            </div>
                            <div style={{ display: "flex", gap: "0.75rem", justifyContent: "flex-end", flexWrap: 'wrap' }}>
                                <button
                                    type="button"
                                    onClick={() => setIsModalOpen(false)}
                                    className="btn"
                                    style={{ background: "transparent", border: "1px solid var(--border-subtle)", color: "var(--text-secondary)" }}
                                >
                                    Cancel
                                </button>
                                <button type="submit" className="btn btn-primary">
                                    Save Supplier
                                </button>
                                {cameFromPurchases && (
                                    <button
                                        type="button"
                                        onClick={handleSaveAndGoToShipment}
                                        className="btn"
                                        style={{
                                            background: 'linear-gradient(135deg, var(--color-brand-gold), #b8860b)',
                                            color: '#000',
                                            fontWeight: 600,
                                            border: 'none',
                                        }}
                                    >
                                        Save & Go to Shipment →
                                    </button>
                                )}
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}

export default function SuppliersPage() {
    return (
        <Suspense fallback={<div className="container" style={{ paddingTop: "var(--space-2xl)", textAlign: "center" }}>Loading...</div>}>
            <SuppliersContent />
        </Suspense>
    );
}
