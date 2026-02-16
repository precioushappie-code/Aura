'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { v4 as uuidv4 } from 'uuid';
import { Supplier } from '../../types/supplier';
import { PurchaseOrder, PurchaseOrderItem, SupplierContract } from '../../types/invoice';
import { getSuppliers } from '../../services/supplierServiceDB';
import { savePurchaseOrder, calculatePOTotals } from '../../services/purchaseOrderService';
import { getActiveContractForSupplier } from '../../services/contractService';

export default function NewPurchaseOrderPage() {
    const router = useRouter();
    const [suppliers, setSuppliers] = useState<Supplier[]>([]);
    const [loading, setLoading] = useState(false);
    const [activeContract, setActiveContract] = useState<SupplierContract | null>(null);

    const [formData, setFormData] = useState({
        supplierId: '',
        poNumber: `PO-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
        orderDate: new Date().toISOString().split('T')[0],
        expectedDeliveryDate: '',
        currency: 'GBP',
        notes: ''
    });

    const [lineItems, setLineItems] = useState<Partial<PurchaseOrderItem>[]>([
        { id: uuidv4(), description: '', quantity: 1, unitPrice: 0, total: 0 }
    ]);

    useEffect(() => {
        loadSuppliers();
    }, []);

    async function loadSuppliers() {
        const data = await getSuppliers();
        setSuppliers(data);
    }

    async function handleSupplierChange(supplierId: string) {
        setFormData(prev => ({ ...prev, supplierId }));
        const supplier = suppliers.find(s => s.id === supplierId);
        if (supplier) {
            setFormData(prev => ({ ...prev, currency: supplier.currency }));

            // Check for active contract
            const contract = await getActiveContractForSupplier(supplierId);
            setActiveContract(contract || null);
        } else {
            setActiveContract(null);
        }
    }

    function addLineItem() {
        setLineItems([...lineItems, { id: uuidv4(), description: '', quantity: 1, unitPrice: 0, total: 0 }]);
    }

    function removeLineItem(index: number) {
        if (lineItems.length > 1) {
            setLineItems(lineItems.filter((_, i) => i !== index));
        }
    }

    function updateLineItem(index: number, field: string, value: any) {
        const updated = [...lineItems];
        const item = { ...updated[index], [field]: value };

        if (field === 'quantity' || field === 'unitPrice') {
            item.total = (item.quantity || 0) * (item.unitPrice || 0);
        }

        updated[index] = item;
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

            const poId = uuidv4();
            const totalAmount = lineItems.reduce((sum, item) => sum + (item.total || 0), 0);

            const po: PurchaseOrder = {
                id: poId,
                poNumber: formData.poNumber,
                supplierId: formData.supplierId,
                supplierName: supplier.name,
                orderDate: formData.orderDate,
                expectedDeliveryDate: formData.expectedDeliveryDate,
                status: 'draft',
                totalAmount,
                currency: formData.currency,
                depositPaid: 0,
                notes: formData.notes,
                createdBy: 'System User', // Placeholder
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
                items: lineItems.map(item => ({
                    ...item,
                    poId,
                    receivedQuantity: 0
                } as PurchaseOrderItem))
            };

            await savePurchaseOrder(po);
            router.push('/purchase-orders');
        } catch (error) {
            console.error('Error creating PO:', error);
            alert('Failed to create purchase order');
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="page-container">
            <div className="page-header">
                <div>
                    <h1 className="page-title">New Purchase Order</h1>
                    <p className="page-subtitle">Create a formal order for a supplier</p>
                </div>
                <button onClick={() => router.back()} className="btn">
                    ← Back
                </button>
            </div>

            <form onSubmit={handleSubmit}>
                <div className="glass-card" style={{ padding: '2rem', marginBottom: '1.5rem' }}>
                    <h3 style={{ marginBottom: '1.5rem', color: 'var(--text-accent)' }}>Order Details</h3>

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
                            {activeContract && (
                                <p style={{ fontSize: '0.75rem', color: 'var(--emerald)', marginTop: '0.5rem' }}>
                                    ✅ Active contract found: {activeContract.contractNumber}
                                </p>
                            )}
                        </div>

                        <div>
                            <label>PO Number *</label>
                            <input
                                type="text"
                                className="input-field"
                                required
                                value={formData.poNumber}
                                onChange={(e) => setFormData({ ...formData, poNumber: e.target.value })}
                            />
                        </div>

                        <div>
                            <label>Order Date *</label>
                            <input
                                type="date"
                                className="input-field"
                                required
                                value={formData.orderDate}
                                onChange={(e) => setFormData({ ...formData, orderDate: e.target.value })}
                            />
                        </div>

                        <div>
                            <label>Expected Delivery Date *</label>
                            <input
                                type="date"
                                className="input-field"
                                required
                                value={formData.expectedDeliveryDate}
                                onChange={(e) => setFormData({ ...formData, expectedDeliveryDate: e.target.value })}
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
                            placeholder="Add any specific instructions for the supplier..."
                        />
                    </div>
                </div>

                <div className="glass-card" style={{ padding: '2rem', marginBottom: '1.5rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                        <h3 style={{ color: 'var(--text-accent)', marginBottom: 0 }}>Items</h3>
                        <button type="button" onClick={addLineItem} className="btn-primary">
                            + Add Item
                        </button>
                    </div>

                    {lineItems.map((item, index) => (
                        <div key={item.id} style={{
                            display: 'grid',
                            gridTemplateColumns: '1fr 100px 150px 150px 50px',
                            gap: '1rem',
                            marginBottom: '1rem',
                            alignItems: 'end'
                        }}>
                            <div>
                                <label>Description/SKU</label>
                                <input
                                    type="text"
                                    className="input-field"
                                    value={item.description}
                                    onChange={(e) => updateLineItem(index, 'description', e.target.value)}
                                    placeholder="Item description or SKU"
                                    required
                                />
                            </div>
                            <div>
                                <label>Qty</label>
                                <input
                                    type="number"
                                    className="input-field"
                                    value={item.quantity}
                                    onChange={(e) => updateLineItem(index, 'quantity', parseInt(e.target.value) || 0)}
                                    min="1"
                                    required
                                />
                            </div>
                            <div>
                                <label>Unit Price</label>
                                <input
                                    type="number"
                                    step="0.01"
                                    className="input-field"
                                    value={item.unitPrice}
                                    onChange={(e) => updateLineItem(index, 'unitPrice', parseFloat(e.target.value) || 0)}
                                    required
                                />
                            </div>
                            <div>
                                <label>Total</label>
                                <input
                                    type="text"
                                    className="input-field"
                                    value={formData.currency + ' ' + (item.total || 0).toFixed(2)}
                                    disabled
                                    style={{ opacity: 0.8 }}
                                />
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
                    <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: '2rem' }}>
                        <div style={{ textAlign: 'right' }}>
                            <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Total Amount</p>
                            <h2 style={{ color: 'var(--color-brand-gold)', marginBottom: 0 }}>
                                {formData.currency} {lineItems.reduce((sum, item) => sum + (item.total || 0), 0).toFixed(2)}
                            </h2>
                        </div>
                        <div style={{ display: 'flex', gap: '1rem' }}>
                            <button type="button" onClick={() => router.back()} className="btn">
                                Cancel
                            </button>
                            <button type="submit" className="btn-primary" disabled={loading}>
                                {loading ? 'Creating...' : 'Create Purchase Order'}
                            </button>
                        </div>
                    </div>
                </div>
            </form>
        </div>
    );
}
