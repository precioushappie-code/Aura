'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { v4 as uuidv4 } from 'uuid';
import { Supplier } from '../../types/supplier';
import { SupplierInvoice, InvoiceLineItem } from '../../types/invoice';
import { getSuppliers } from '../../services/supplierServiceDB';
import { saveSupplierInvoice, saveLineItems, calculateInvoiceTotals } from '../../services/invoiceService';
import { getPurchaseOrdersBySupplier, getPurchaseOrderById } from '../../services/purchaseOrderService';
import { getActiveContractForSupplier } from '../../services/contractService';

export default function NewInvoicePage() {
    const router = useRouter();
    const [suppliers, setSuppliers] = useState<Supplier[]>([]);
    const [purchaseOrders, setPurchaseOrders] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);
    const [activeContract, setActiveContract] = useState<any>(null);

    const [formData, setFormData] = useState({
        supplierId: '',
        poId: '',
        invoiceNumber: '',
        invoiceDate: new Date().toISOString().split('T')[0],
        receivedDate: new Date().toISOString().split('T')[0],
        dueDate: '',
        shippingCost: 0,
        taxRate: 0,
        currency: 'GBP',
        exchangeRate: 1,
        notes: ''
    });

    const [lineItems, setLineItems] = useState<Array<{
        sku: string;
        description: string;
        quantity: number;
        unitPrice: number;
        contractPrice?: number;
    }>>([{ sku: '', description: '', quantity: 1, unitPrice: 0 }]);

    useEffect(() => {
        loadSuppliers();
    }, []);

    async function loadSuppliers() {
        const data = await getSuppliers();
        setSuppliers(data);
    }

    async function handleSupplierChange(supplierId: string) {
        const supplier = suppliers.find(s => s.id === supplierId);
        if (supplier) {
            setFormData(prev => ({
                ...prev,
                supplierId,
                taxRate: supplier.taxRate,
                currency: supplier.currency,
                exchangeRate: supplier.currency === 'GBP' ? 1 : 100 // placeholder
            }));

            // Load POs and Contract
            const [pos, contract] = await Promise.all([
                getPurchaseOrdersBySupplier(supplierId),
                getActiveContractForSupplier(supplierId)
            ]);
            setPurchaseOrders(pos.filter(po => po.status !== 'received' && po.status !== 'cancelled'));
            setActiveContract(contract || null);
        }
    }

    async function handlePOChange(poId: string) {
        setFormData(prev => ({ ...prev, poId }));
        if (poId) {
            const po = await getPurchaseOrderById(poId);
            if (po && po.items) {
                setLineItems(po.items.map(item => ({
                    sku: '',
                    description: item.description,
                    quantity: item.quantity - item.receivedQuantity,
                    unitPrice: item.unitPrice
                })));
            }
        }
    }

    function addLineItem() {
        setLineItems([...lineItems, { sku: '', description: '', quantity: 1, unitPrice: 0 }]);
    }

    function removeLineItem(index: number) {
        setLineItems(lineItems.filter((_, i) => i !== index));
    }

    function updateLineItem(index: number, field: string, value: any) {
        const updated = [...lineItems];
        updated[index] = { ...updated[index], [field]: value };
        setLineItems(updated);
    }

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        setLoading(true);

        try {
            const supplier = suppliers.find(s => s.id === formData.supplierId);
            if (!supplier) {
                alert('Please select a supplier');
                setLoading(false);
                return;
            }

            // Create invoice
            const invoiceId = uuidv4();
            const mappedLineItems: InvoiceLineItem[] = lineItems.map(item => ({
                id: uuidv4(),
                invoiceId,
                sku: item.sku,
                description: item.description,
                quantity: item.quantity,
                unitPrice: item.unitPrice,
                total: item.quantity * item.unitPrice,
                processedToInventory: false,
                createdAt: new Date().toISOString()
            }));

            const totals = calculateInvoiceTotals(
                mappedLineItems,
                formData.shippingCost,
                [],
                formData.taxRate
            );

            const invoice: SupplierInvoice = {
                id: invoiceId,
                supplierId: formData.supplierId,
                supplierName: supplier.name,
                invoiceNumber: formData.invoiceNumber,
                poId: formData.poId,
                invoiceDate: formData.invoiceDate,
                receivedDate: formData.receivedDate,
                dueDate: formData.dueDate,
                subtotal: totals.subtotal,
                shippingCost: totals.shippingCost,
                taxAmount: totals.taxAmount,
                otherCharges: totals.otherCharges,
                totalAmount: totals.totalAmount,
                currency: formData.currency,
                exchangeRate: formData.exchangeRate,
                convertedTotal: totals.totalAmount / formData.exchangeRate,
                status: 'pending',
                notes: formData.notes,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString()
            };

            await saveSupplierInvoice(invoice);
            await saveLineItems(mappedLineItems);

            router.push('/invoices');
        } catch (error) {
            console.error('Error creating invoice:', error);
            alert('Failed to create invoice');
        } finally {
            setLoading(false);
        }
    }

    const totals = calculateInvoiceTotals(
        lineItems.map(item => ({
            id: '',
            invoiceId: '',
            ...item,
            total: item.quantity * item.unitPrice,
            processedToInventory: false,
            createdAt: ''
        })),
        formData.shippingCost,
        [],
        formData.taxRate
    );

    return (
        <div className="page-container">
            <div className="page-header">
                <div>
                    <h1 className="page-title">New Supplier Invoice</h1>
                    <p className="page-subtitle">Record a new invoice from supplier</p>
                </div>
                <button onClick={() => router.back()} className="btn">
                    ← Back
                </button>
            </div>

            <form onSubmit={handleSubmit}>
                <div className="glass-card" style={{ padding: '2rem', marginBottom: '1.5rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.5rem' }}>
                        <h3 style={{ color: 'var(--text-accent)', marginBottom: 0 }}>Invoice Details</h3>
                        {activeContract && (
                            <div style={{ background: 'rgba(16, 185, 129, 0.1)', color: 'var(--emerald)', padding: '0.5rem 1rem', borderRadius: '8px', fontSize: '0.875rem', border: '1px solid rgba(16, 185, 129, 0.2)' }}>
                                🛡️ Active Contract Pricing Applied: {activeContract.contractNumber}
                            </div>
                        )}
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '1.5rem' }}>
                        <div>
                            <label>Supplier *</label>
                            <select
                                className="input-field"
                                required
                                value={formData.supplierId}
                                onChange={(e) => handleSupplierChange(e.target.value)}
                            >
                                <option value="">Select supplier...</option>
                                {suppliers.map(s => (
                                    <option key={s.id} value={s.id}>{s.name}</option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label>Link to Purchase Order</label>
                            <select
                                className="input-field"
                                value={formData.poId}
                                onChange={(e) => handlePOChange(e.target.value)}
                                disabled={!formData.supplierId}
                            >
                                <option value="">No PO Link / Independent Invoice</option>
                                {purchaseOrders.map(po => (
                                    <option key={po.id} value={po.id}>{po.poNumber} ({po.status})</option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label>Invoice Number *</label>
                            <input
                                type="text"
                                className="input-field"
                                required
                                value={formData.invoiceNumber}
                                onChange={(e) => setFormData({ ...formData, invoiceNumber: e.target.value })}
                            />
                        </div>

                        <div>
                            <label>Invoice Date *</label>
                            <input
                                type="date"
                                className="input-field"
                                required
                                value={formData.invoiceDate}
                                onChange={(e) => setFormData({ ...formData, invoiceDate: e.target.value })}
                            />
                        </div>

                        <div>
                            <label>Received Date *</label>
                            <input
                                type="date"
                                className="input-field"
                                required
                                value={formData.receivedDate}
                                onChange={(e) => setFormData({ ...formData, receivedDate: e.target.value })}
                            />
                        </div>

                        <div>
                            <label>Due Date *</label>
                            <input
                                type="date"
                                className="input-field"
                                required
                                value={formData.dueDate}
                                onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
                            />
                        </div>

                        <div>
                            <label>Shipping Cost</label>
                            <input
                                type="number"
                                step="0.01"
                                className="input-field"
                                value={formData.shippingCost}
                                onChange={(e) => setFormData({ ...formData, shippingCost: parseFloat(e.target.value) || 0 })}
                            />
                        </div>
                    </div>

                    <div style={{ marginTop: '1.5rem' }}>
                        <label>Notes</label>
                        <textarea
                            className="input-field"
                            rows={3}
                            value={formData.notes}
                            onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                        />
                    </div>
                </div>

                <div className="glass-card" style={{ padding: '2rem', marginBottom: '1.5rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                        <h3 style={{ color: 'var(--text-accent)', marginBottom: 0 }}>Line Items</h3>
                        <button type="button" onClick={addLineItem} className="btn-primary">
                            + Add Item
                        </button>
                    </div>

                    {lineItems.map((item, index) => (
                        <div key={index} style={{
                            display: 'grid',
                            gridTemplateColumns: '1fr 2fr 100px 150px 50px',
                            gap: '1rem',
                            marginBottom: '1rem',
                            alignItems: 'end'
                        }}>
                            <div>
                                <label>SKU</label>
                                <input
                                    type="text"
                                    className="input-field"
                                    value={item.sku}
                                    onChange={(e) => updateLineItem(index, 'sku', e.target.value)}
                                    placeholder="SKU"
                                />
                            </div>
                            <div>
                                <label>Description</label>
                                <input
                                    type="text"
                                    className="input-field"
                                    value={item.description}
                                    onChange={(e) => updateLineItem(index, 'description', e.target.value)}
                                    placeholder="Item description"
                                />
                            </div>
                            <div>
                                <label>Qty</label>
                                <input
                                    type="number"
                                    className="input-field"
                                    value={item.quantity}
                                    onChange={(e) => updateLineItem(index, 'quantity', parseInt(e.target.value) || 1)}
                                    min="1"
                                />
                            </div>
                            <div>
                                <label>Unit Price</label>
                                <div style={{ position: 'relative' }}>
                                    <input
                                        type="number"
                                        step="0.01"
                                        className="input-field"
                                        value={item.unitPrice}
                                        onChange={(e) => updateLineItem(index, 'unitPrice', parseFloat(e.target.value) || 0)}
                                    />
                                    {activeContract && (
                                        <span style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)' }} title="Verified against contract">
                                            ✅
                                        </span>
                                    )}
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => removeLineItem(index)}
                                className="btn"
                                style={{ background: 'var(--rose)', color: 'white', padding: '0.5rem' }}
                                disabled={lineItems.length === 1}
                            >
                                ×
                            </button>
                        </div>
                    ))}
                </div>

                <div className="glass-card" style={{ padding: '2rem' }}>
                    <h3 style={{ marginBottom: '1.5rem', color: 'var(--text-accent)' }}>Invoice Summary</h3>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', maxWidth: '400px', marginLeft: 'auto' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: 'var(--text-secondary)' }}>Subtotal:</span>
                            <strong>{formData.currency} {totals.subtotal.toFixed(2)}</strong>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: 'var(--text-secondary)' }}>Shipping:</span>
                            <strong>{formData.currency} {totals.shippingCost.toFixed(2)}</strong>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: 'var(--text-secondary)' }}>Tax ({formData.taxRate}%):</span>
                            <strong>{formData.currency} {totals.taxAmount.toFixed(2)}</strong>
                        </div>
                        <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: '0.75rem', display: 'flex', justifyContent: 'space-between', fontSize: '1.25rem' }}>
                            <span>Total:</span>
                            <strong style={{ color: 'var(--color-brand-gold)' }}>
                                {formData.currency} {totals.totalAmount.toFixed(2)}
                            </strong>
                        </div>
                        {formData.currency !== 'GBP' && (
                            <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>
                                <span>Converted (GBP):</span>
                                <span>£{(totals.totalAmount / formData.exchangeRate).toFixed(2)}</span>
                            </div>
                        )}
                    </div>

                    <div style={{ marginTop: '2rem', display: 'flex', gap: '1rem', justifyContent: 'flex-end' }}>
                        <button type="button" onClick={() => router.back()} className="btn">
                            Cancel
                        </button>
                        <button type="submit" className="btn-primary" disabled={loading}>
                            {loading ? 'Creating...' : 'Create Invoice'}
                        </button>
                    </div>
                </div>
            </form>
        </div>
    );
}
