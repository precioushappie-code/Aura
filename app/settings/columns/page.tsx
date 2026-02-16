"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { db } from "../../services/db";

interface CustomColumn {
    id: string;
    name: string;
    type: "text" | "number" | "percentage" | "date" | "dropdown" | "formula" | "checkbox";
    formula?: string;
    dropdownOptions?: string[];
    visible: boolean;
    order: number;
}

export default function CustomColumnsPage() {
    const [columns, setColumns] = useState<CustomColumn[]>([]);
    const [showForm, setShowForm] = useState(false);
    const [editingCol, setEditingCol] = useState<CustomColumn | null>(null);
    const [name, setName] = useState("");
    const [type, setType] = useState<CustomColumn["type"]>("text");
    const [formula, setFormula] = useState("");
    const [dropdownOpts, setDropdownOpts] = useState("");

    useEffect(() => {
        loadColumns();
    }, []);

    async function loadColumns() {
        const cols = await db.table("customColumns").toArray() as CustomColumn[];
        setColumns(cols.sort((a, b) => a.order - b.order));
    }

    async function saveColumn() {
        if (!name.trim()) return;

        const col: CustomColumn = {
            id: editingCol?.id || crypto.randomUUID(),
            name: name.trim(),
            type,
            formula: type === "formula" ? formula : undefined,
            dropdownOptions: type === "dropdown" ? dropdownOpts.split(",").map(s => s.trim()).filter(Boolean) : undefined,
            visible: true,
            order: editingCol?.order ?? columns.length,
        };

        await db.table("customColumns").put(col);
        setShowForm(false);
        setEditingCol(null);
        setName("");
        setType("text");
        setFormula("");
        setDropdownOpts("");
        loadColumns();
    }

    async function deleteColumn(id: string) {
        if (!confirm("Delete this custom column?")) return;
        await db.table("customColumns").delete(id);
        loadColumns();
    }

    async function toggleVisibility(col: CustomColumn) {
        await db.table("customColumns").update(col.id, { visible: !col.visible });
        loadColumns();
    }

    function startEdit(col: CustomColumn) {
        setEditingCol(col);
        setName(col.name);
        setType(col.type);
        setFormula(col.formula || "");
        setDropdownOpts(col.dropdownOptions?.join(", ") || "");
        setShowForm(true);
    }

    const typeLabels: Record<CustomColumn["type"], { icon: string; label: string }> = {
        text: { icon: "📝", label: "Text" },
        number: { icon: "#️⃣", label: "Number" },
        percentage: { icon: "%", label: "Percentage" },
        date: { icon: "📅", label: "Date" },
        dropdown: { icon: "📋", label: "Dropdown" },
        formula: { icon: "⚡", label: "Formula" },
        checkbox: { icon: "☑️", label: "Checkbox" },
    };

    return (
        <div className="container" style={{ padding: "2rem", maxWidth: "800px" }}>
            <header style={{ marginBottom: "2rem" }}>
                <Link href="/settings" style={{ color: "var(--text-secondary)", fontSize: "0.85rem" }}>← SETTINGS</Link>
                <h1 className="text-gradient-gold" style={{ marginTop: "0.5rem", fontSize: "2.2rem", fontFamily: '"Playfair Display", serif' }}>
                    Custom Columns
                </h1>
                <p style={{ color: "var(--text-secondary)", fontSize: "0.9rem" }}>
                    Add extra columns to your inventory grid. Use formulas to auto-calculate values.
                </p>
            </header>

            {/* Column List */}
            <div className="card" style={{ padding: "0", overflow: "hidden", marginBottom: "1.5rem" }}>
                {columns.length === 0 ? (
                    <p style={{ padding: "2rem", textAlign: "center", color: "var(--text-secondary)" }}>No custom columns yet.</p>
                ) : (
                    columns.map((col, idx) => (
                        <div key={col.id} style={{
                            display: "flex", alignItems: "center", gap: "1rem",
                            padding: "1rem", borderBottom: idx < columns.length - 1 ? "1px solid rgba(255,255,255,0.04)" : "none",
                        }}>
                            <span style={{ fontSize: "1.2rem" }}>{typeLabels[col.type].icon}</span>
                            <div style={{ flex: 1 }}>
                                <div style={{ fontWeight: 600, fontSize: "0.9rem" }}>{col.name}</div>
                                <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>
                                    {typeLabels[col.type].label}
                                    {col.formula && <span> · <code style={{ color: "var(--color-brand-gold)", fontSize: "0.7rem" }}>{col.formula}</code></span>}
                                    {col.dropdownOptions && <span> · {col.dropdownOptions.join(", ")}</span>}
                                </div>
                            </div>
                            <button onClick={() => toggleVisibility(col)}
                                title={col.visible ? "Visible" : "Hidden"}
                                style={{ background: "none", border: "none", cursor: "pointer", fontSize: "1rem", opacity: col.visible ? 1 : 0.3 }}>
                                👁️
                            </button>
                            <button onClick={() => startEdit(col)}
                                style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-secondary)", fontSize: "0.8rem" }}>✏️</button>
                            <button onClick={() => deleteColumn(col.id)}
                                style={{ background: "none", border: "none", cursor: "pointer", color: "#f87171", fontSize: "0.8rem" }}>🗑️</button>
                        </div>
                    ))
                )}
            </div>

            {/* Add/Edit Form */}
            {showForm ? (
                <div className="card" style={{ padding: "1.5rem" }}>
                    <h3 style={{ marginBottom: "1rem", fontSize: "1rem", color: "var(--color-brand-gold)" }}>
                        {editingCol ? "Edit Column" : "New Column"}
                    </h3>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
                        <div>
                            <label style={{ fontSize: "0.75rem", color: "var(--text-secondary)", display: "block", marginBottom: "0.25rem" }}>Column Name</label>
                            <input type="text" value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Weight, Metal Type"
                                style={{ width: "100%", padding: "0.6rem", background: "rgba(255,255,255,0.05)", border: "1px solid var(--border-subtle)", borderRadius: "6px", color: "var(--text-primary)" }} />
                        </div>
                        <div>
                            <label style={{ fontSize: "0.75rem", color: "var(--text-secondary)", display: "block", marginBottom: "0.25rem" }}>Type</label>
                            <select value={type} onChange={e => setType(e.target.value as CustomColumn["type"])}
                                style={{ width: "100%", padding: "0.6rem", background: "rgba(255,255,255,0.05)", border: "1px solid var(--border-subtle)", borderRadius: "6px", color: "var(--text-primary)" }}>
                                {Object.entries(typeLabels).map(([k, v]) => <option key={k} value={k}>{v.icon} {v.label}</option>)}
                            </select>
                        </div>
                    </div>

                    {type === "formula" && (
                        <div style={{ marginTop: "1rem" }}>
                            <label style={{ fontSize: "0.75rem", color: "var(--text-secondary)", display: "block", marginBottom: "0.25rem" }}>Formula</label>
                            <input type="text" value={formula} onChange={e => setFormula(e.target.value)}
                                placeholder="=[Weight] * [MetalPrice]"
                                style={{ width: "100%", padding: "0.6rem", background: "rgba(255,255,255,0.05)", border: "1px solid var(--border-subtle)", borderRadius: "6px", color: "var(--text-primary)", fontFamily: "monospace" }} />
                            <p style={{ fontSize: "0.7rem", color: "var(--text-secondary)", marginTop: "0.25rem" }}>Reference fields with [FieldName] syntax</p>
                        </div>
                    )}

                    {type === "dropdown" && (
                        <div style={{ marginTop: "1rem" }}>
                            <label style={{ fontSize: "0.75rem", color: "var(--text-secondary)", display: "block", marginBottom: "0.25rem" }}>Dropdown Options (comma-separated)</label>
                            <input type="text" value={dropdownOpts} onChange={e => setDropdownOpts(e.target.value)}
                                placeholder="Gold, Silver, Platinum, Rose Gold"
                                style={{ width: "100%", padding: "0.6rem", background: "rgba(255,255,255,0.05)", border: "1px solid var(--border-subtle)", borderRadius: "6px", color: "var(--text-primary)" }} />
                        </div>
                    )}

                    <div style={{ display: "flex", gap: "0.75rem", marginTop: "1.5rem" }}>
                        <button className="btn btn-primary" onClick={saveColumn} disabled={!name.trim()}>
                            {editingCol ? "Update Column" : "Add Column"}
                        </button>
                        <button className="btn" onClick={() => { setShowForm(false); setEditingCol(null); }}
                            style={{ background: "rgba(255,255,255,0.05)", border: "1px solid var(--border-subtle)", color: "var(--text-primary)" }}>
                            Cancel
                        </button>
                    </div>
                </div>
            ) : (
                <button className="btn btn-primary" onClick={() => setShowForm(true)} style={{ padding: "0.75rem 2rem" }}>
                    + Add Custom Column
                </button>
            )}

            {/* Help */}
            <div className="card" style={{ padding: "1.25rem", marginTop: "1.5rem", background: "rgba(212,175,55,0.03)" }}>
                <h4 style={{ fontSize: "0.85rem", color: "var(--color-brand-gold)", marginBottom: "0.5rem" }}>💡 Formula Reference</h4>
                <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", lineHeight: 1.6 }}>
                    <p>Use <code>[FieldName]</code> to reference item fields. Examples:</p>
                    <ul style={{ paddingLeft: "1.5rem", marginTop: "0.25rem" }}>
                        <li><code>=[tagPrice] * 0.8</code> — 80% of tag price</li>
                        <li><code>=[priceINR] / 31.1</code> — per-gram INR price</li>
                        <li><code>=[soldPrice] - [gbpPrice] - [expensesGBP]</code> — net profit</li>
                    </ul>
                </div>
            </div>
        </div>
    );
}
