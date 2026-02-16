'use client';

import { useState, useEffect, use } from 'react';
import { useRouter } from 'next/navigation';
import { getSupplierInvoiceById, getLineItemsByInvoice, markLineItemProcessed } from '../../../services/invoiceService';
import { db } from '../../../services/db';
import { SupplierInvoice, InvoiceLineItem, InventoryMovement } from '../../../types/invoice';
import { v4 as uuidv4 } from 'uuid';

export default function ProcessInvoicePage({ params }: { params: Promise<{ id: string }> }) {
    const router = useRouter();
    const { id: invoiceId } = use(params);
    const [invoice, setInvoice] = useState<SupplierInvoice | null>(null);
    const [lineItems, setLineItems] = useState<InvoiceLineItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [processing, setProcessing] = useState(false);

    useEffect(() => {
        loadData();
    }, [invoiceId]);

    async function loadData() {
        setLoading(true);
        const [inv, items] = await Promise.all([
            getSupplierInvoiceById(invoiceId),
            getLineItemsByInvoice(invoiceId)
        ]);
        setInvoice(inv || null);
        setLineItems(items);
        setLoading(false);
    }

    async function handleProcessItem(item: InvoiceLineItem) {
        if (item.processedToInventory) return;
        setProcessing(true);

        try {
            if (!invoice) throw new Error("Invoice context missing");

            const newItems: any[] = [];
            const batchId = `BATCH-${item.sku || 'NOSKU'}-${Date.now()}`;
            const timestamp = new Date().toISOString();

            // Calculate pricing
            // Default assumptions if not provided
            const exchangeRate = invoice.exchangeRate || 1;
            const priceINR = invoice.currency === 'INR' ? item.unitPrice : item.unitPrice * exchangeRate;
            const gbpPrice = invoice.currency === 'GBP' ? item.unitPrice : item.unitPrice / exchangeRate;

            // Standard markup defaults (can be edited later)
            const profitPercentage = 1.2; // 20% markup
            const expensesGBP = 1.50;
            const priceAfterProfit = gbpPrice + (gbpPrice * 0.2); // Simple logic, or use pricing engine if available
            const tagPrice = priceAfterProfit + expensesGBP;
            const discountPercentage = 0.10;
            const postDiscountPrice = tagPrice * (1 - discountPercentage);

            for (let i = 0; i < item.quantity; i++) {
                const newItem = {
                    id: uuidv4(),
                    slNo: undefined, // Will be auto-incremented if we had logic, but optional
                    vendor: invoice.supplierName,
                    itemDetail: item.description,
                    codeSerialNumber: item.sku || `GEN-${Date.now()}-${i}`,
                    weightGrams: 0, // Not in invoice line item usually

                    batchId,
                    instanceNumber: i + 1,

                    priceINR,
                    exchangeRate,
                    exchangeRateSource: 'import',
                    exchangeRateDate: invoice.invoiceDate,
                    gbpPrice,

                    profitPercentage,
                    priceAfterProfit,
                    expensesGBP,
                    tagPrice,

                    discountPercentage,
                    postDiscountPrice,

                    status: 'in_stock',
                    currentLocation: 'Vault',
                    ownershipType: 'owned',
                    supplierId: invoice.supplierId,

                    createdAt: timestamp,
                    updatedAt: timestamp,
                    source: `invoice:${invoice.invoiceNumber}`,
                    importedFrom: `invoice_${invoice.id}`
                };
                newItems.push(newItem);
            }

            // 1. Add items to inventory
            await db.items.bulkAdd(newItems);

            // 2. Create inventory movement record (one for the batch)
            const movement: InventoryMovement = {
                id: uuidv4(),
                itemSku: item.sku || 'PENDING-SKU',
                movementDate: new Date().toISOString(),
                movementType: 'new_stock',
                quantity: item.quantity,
                fromLocation: 'Supplier',
                toLocation: 'Vault',
                referenceId: invoiceId,
                referenceType: 'invoice',
                movedBy: 'System User', // Should be actual user if auth existed
                movedByName: 'Admin',
                notes: `Processed ${item.quantity} units from invoice ${invoice.invoiceNumber}. Batch: ${batchId}`,
                timestamp: timestamp,
            };

            await db.inventoryMovements.add(movement);

            // 3. Mark item as processed
            // We use the first item's ID as reference, or the batch ID
            await markLineItemProcessed(item.id, newItems[0].id);

            // 4. Update local state
            setLineItems(prev => prev.map(i => i.id === item.id ? { ...i, processedToInventory: true } : i));

            alert(`Successfully added ${item.quantity} items to inventory.`);
        } catch (error) {
            console.error('Error processing item:', error);
            alert('Failed to process item: ' + (error as any).message);
        } finally {
            setProcessing(false);
        }
    }

    if (loading) return <div className="page-container"><div className="spinner"></div></div>;
    if (!invoice) return <div className="page-container">Invoice not found</div>;

    const allProcessed = lineItems.every(i => i.processedToInventory);

    return (
        <div className="page-container">
            <div className="page-header">
                <div>
                    <h1 className="page-title">Process Inventory</h1>
                    <p className="page-subtitle">Invoice: {invoice.invoiceNumber} • {invoice.supplierName}</p>
                </div>
                <button onClick={() => router.back()} className="btn">Back</button>
            </div>

            <div className="glass-card" style={{ padding: '2rem' }}>
                <h3 style={{ color: 'var(--text-accent)', marginBottom: '1.5rem' }}>Receipt Checklist</h3>

                <div className="table-container">
                    <table className="data-table">
                        <thead>
                            <tr>
                                <th>SKU</th>
                                <th>Description</th>
                                <th>Quantity</th>
                                <th>Status</th>
                                <th>Action</th>
                            </tr>
                        </thead>
                        <tbody>
                            {lineItems.map(item => (
                                <tr key={item.id} className="table-row-hover">
                                    <td><strong>{item.sku || '-'}</strong></td>
                                    <td>{item.description}</td>
                                    <td>{item.quantity}</td>
                                    <td>
                                        <span style={{
                                            color: item.processedToInventory ? 'var(--emerald)' : 'var(--amber)',
                                            fontSize: '0.875rem',
                                            fontWeight: 'bold'
                                        }}>
                                            {item.processedToInventory ? '✅ PROCESSED' : '⏳ PENDING'}
                                        </span>
                                    </td>
                                    <td>
                                        {!item.processedToInventory && (
                                            <button
                                                onClick={() => handleProcessItem(item)}
                                                className="btn-primary"
                                                style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem' }}
                                                disabled={processing}
                                            >
                                                Move to Inventory
                                            </button>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                {allProcessed && (
                    <div style={{ marginTop: '2rem', padding: '1.5rem', background: 'rgba(16, 185, 129, 0.1)', borderRadius: '12px', textAlign: 'center', border: '1px solid rgba(16, 185, 129, 0.2)' }}>
                        <h4 style={{ color: 'var(--emerald)', marginBottom: '0.5rem' }}>Full Receipt Complete</h4>
                        <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>All items from this invoice have been successfully recorded in the inventory movement history.</p>
                        <button onClick={() => router.push('/invoices')} className="btn" style={{ marginTop: '1rem' }}>Return to Invoices</button>
                    </div>
                )}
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
