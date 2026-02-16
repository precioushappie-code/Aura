'use client';

import { useState, useEffect, use } from 'react';
import { useRouter } from 'next/navigation';
import { getPurchaseOrderById, updatePOStatus, savePurchaseOrder } from '../../services/purchaseOrderService';
import { PurchaseOrder, PurchaseOrderItem, SupplierInvoice, InvoiceLineItem } from '../../types/invoice';
import { saveSupplierInvoice, saveLineItems } from '../../services/invoiceService';
import { v4 as uuidv4 } from 'uuid';

export default function PODetailPage({ params }: { params: Promise<{ id: string }> }) {
    const router = useRouter();
    const { id } = use(params);
    const [po, setPO] = useState<PurchaseOrder | null>(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [receiveMode, setReceiveMode] = useState(false);
    const [receivedQtys, setReceivedQtys] = useState<Record<string, number>>({});

    useEffect(() => {
        loadPO();
    }, [id]);

    async function loadPO() {
        setLoading(true);
        const data = await getPurchaseOrderById(id);
        if (data) {
            setPO(data);
            const qtys: Record<string, number> = {};
            data.items.forEach(item => {
                qtys[item.id] = item.quantity - item.receivedQuantity;
            });
            setReceivedQtys(qtys);
        }
        setLoading(false);
    }

    async function handleReceive() {
        if (!po) return;
        setSaving(true);

        try {
            const updatedItems = po.items.map(item => ({
                ...item,
                receivedQuantity: item.receivedQuantity + (receivedQtys[item.id] || 0)
            }));

            const allReceived = updatedItems.every(item => item.receivedQuantity >= item.quantity);
            const anyReceived = updatedItems.some(item => item.receivedQuantity > 0);
            const status = allReceived ? 'received' : (anyReceived ? 'partial' : po.status);

            const updatedPO = {
                ...po,
                items: updatedItems,
                status,
                updatedAt: new Date().toISOString()
            };

            await savePurchaseOrder(updatedPO);
            setPO(updatedPO);
            setReceiveMode(false);
            alert('Goods received successfully');
        } catch (error) {
            console.error('Error receiving goods:', error);
            alert('Failed to update PO');
        } finally {
            setSaving(false);
        }
    }

    async function convertToInvoice() {
        if (!po) return;
        setSaving(true);

        try {
            const invoiceId = uuidv4();
            const invoiceItems: InvoiceLineItem[] = po.items.map(item => ({
                id: uuidv4(),
                invoiceId,
                sku: '', // Placeholder, should be in item description if not explicit
                description: item.description,
                quantity: item.receivedQuantity,
                unitPrice: item.unitPrice,
                total: item.receivedQuantity * item.unitPrice,
                processedToInventory: false,
                createdAt: new Date().toISOString()
            }));

            const invoice: SupplierInvoice = {
                id: invoiceId,
                supplierId: po.supplierId,
                supplierName: po.supplierName,
                invoiceNumber: `INV-FROM-${po.poNumber}`,
                invoiceDate: new Date().toISOString().split('T')[0],
                receivedDate: new Date().toISOString().split('T')[0],
                dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], // 30 days default
                subtotal: invoiceItems.reduce((sum, i) => sum + i.total, 0),
                shippingCost: 0,
                taxAmount: 0, // Should be calculated based on supplier defaults
                otherCharges: 0,
                totalAmount: invoiceItems.reduce((sum, i) => sum + i.total, 0),
                currency: po.currency,
                exchangeRate: 1, // Default
                convertedTotal: invoiceItems.reduce((sum, i) => sum + i.total, 0),
                status: 'pending',
                notes: `Generated from PO ${po.poNumber}`,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString()
            };

            await saveSupplierInvoice(invoice);
            await saveLineItems(invoiceItems);

            // Link PO to invoice
            await updatePOStatus(po.id, po.status); // Just to trigger update if needed, but we might want an explicit link

            router.push(`/invoices/${invoiceId}`);
        } catch (error) {
            console.error('Error converting to invoice:', error);
            alert('Failed to generate invoice');
        } finally {
            setSaving(false);
        }
    }

    if (loading) return <div className="page-container"><div className="spinner"></div></div>;
    if (!po) return <div className="page-container">PO not found</div>;

    return (
        <div className="page-container">
            <div className="page-header">
                <div>
                    <h1 className="page-title">{po.poNumber}</h1>
                    <p className="page-subtitle">{po.supplierName} • {new Date(po.orderDate).toLocaleDateString()}</p>
                </div>
                <div style={{ display: 'flex', gap: '1rem' }}>
                    <button onClick={() => router.back()} className="btn">Back</button>
                    {!receiveMode && po.status !== 'received' && (
                        <button onClick={() => setReceiveMode(true)} className="btn-primary">
                            📦 Receive Goods
                        </button>
                    )}
                    {po.status !== 'draft' && (
                        <button onClick={convertToInvoice} className="btn" style={{ background: 'var(--emerald)', color: 'white' }}>
                            📄 Convert to Invoice
                        </button>
                    )}
                </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 300px', gap: '1.5rem' }}>
                <div className="glass-card" style={{ padding: '2rem' }}>
                    <h3 style={{ color: 'var(--text-accent)' }}>Order Items</h3>
                    <div className="table-container">
                        <table className="data-table">
                            <thead>
                                <tr>
                                    <th>Description</th>
                                    <th>Ordered</th>
                                    <th>Received</th>
                                    {receiveMode && <th>Action</th>}
                                    <th>Unit Price</th>
                                    <th>Total</th>
                                </tr>
                            </thead>
                            <tbody>
                                {po.items.map(item => (
                                    <tr key={item.id}>
                                        <td>{item.description}</td>
                                        <td>{item.quantity}</td>
                                        <td>{item.receivedQuantity}</td>
                                        {receiveMode && (
                                            <td>
                                                <input
                                                    type="number"
                                                    className="input-field"
                                                    style={{ width: '80px' }}
                                                    value={receivedQtys[item.id] || 0}
                                                    onChange={(e) => setReceivedQtys({
                                                        ...receivedQtys,
                                                        [item.id]: parseInt(e.target.value) || 0
                                                    })}
                                                    max={item.quantity - item.receivedQuantity}
                                                    min={0}
                                                />
                                            </td>
                                        )}
                                        <td>{po.currency} {item.unitPrice.toFixed(2)}</td>
                                        <td>{po.currency} {item.total.toFixed(2)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    {receiveMode && (
                        <div style={{ marginTop: '2rem', display: 'flex', justifyContent: 'flex-end', gap: '1rem' }}>
                            <button onClick={() => setReceiveMode(false)} className="btn">Cancel</button>
                            <button onClick={handleReceive} className="btn-primary" disabled={saving}>
                                {saving ? 'Saving...' : 'Confirm Receipt'}
                            </button>
                        </div>
                    )}
                </div>

                <div className="glass-card" style={{ padding: '1.5rem' }}>
                    <h3 style={{ color: 'var(--text-accent)' }}>PO Summary</h3>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: 'var(--text-secondary)' }}>Status:</span>
                            <span style={{
                                color: po.status === 'received' ? 'var(--emerald)' : 'var(--amber)',
                                fontWeight: 'bold',
                                textTransform: 'uppercase'
                            }}>{po.status}</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: 'var(--text-secondary)' }}>Total Amount:</span>
                            <strong>{po.currency} {po.totalAmount.toFixed(2)}</strong>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: 'var(--text-secondary)' }}>Expected Delivery:</span>
                            <span>{new Date(po.expectedDeliveryDate).toLocaleDateString()}</span>
                        </div>
                    </div>

                    {po.notes && (
                        <div style={{ marginTop: '2rem' }}>
                            <label>Notes</label>
                            <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', background: 'rgba(0,0,0,0.2)', padding: '0.75rem', borderRadius: '8px' }}>
                                {po.notes}
                            </p>
                        </div>
                    )}
                </div>
            </div>

            <style jsx>{`
                .spinner {
                    width: 40px;
                    height: 40px;
                    border: 3px solid rgba(255, 255, 255, 0.1);
                    border-top-color: var(--color-brand-gold);
                    border-radius: 50%;
                    animation: spin 1s linear infinite;
                    margin: 5rem auto;
                }
                @keyframes spin {
                    to { transform: rotate(360deg); }
                }
            `}</style>
        </div>
    );
}
