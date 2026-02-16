import { db } from './db';
import { SupplierInvoice, InvoiceLineItem, AdditionalCharge } from '../types/invoice';

// CRUD operations for supplier invoices

export async function getSupplierInvoices(): Promise<SupplierInvoice[]> {
    return await db.supplierInvoices.orderBy('invoiceDate').reverse().toArray();
}

export async function getSupplierInvoiceById(id: string): Promise<SupplierInvoice | undefined> {
    return await db.supplierInvoices.get(id);
}

export async function getInvoicesBySupplier(supplierId: string): Promise<SupplierInvoice[]> {
    return await db.supplierInvoices.where('supplierId').equals(supplierId).toArray();
}

export async function getInvoicesByStatus(status: SupplierInvoice['status']): Promise<SupplierInvoice[]> {
    return await db.supplierInvoices.where('status').equals(status).toArray();
}

export async function getOverdueInvoices(): Promise<SupplierInvoice[]> {
    const now = new Date().toISOString();
    const allInvoices = await db.supplierInvoices.toArray();
    return allInvoices.filter(inv =>
        (inv.status === 'pending' || inv.status === 'partial') &&
        inv.dueDate < now
    );
}

export async function saveSupplierInvoice(invoice: SupplierInvoice): Promise<void> {
    await db.supplierInvoices.put(invoice);
}

export async function deleteSupplierInvoice(id: string): Promise<void> {
    await db.supplierInvoices.delete(id);
    // Also delete related line items and charges
    await db.invoiceLineItems.where('invoiceId').equals(id).delete();
    await db.additionalCharges.where('invoiceId').equals(id).delete();
}

export async function updateInvoiceStatus(id: string, status: SupplierInvoice['status']): Promise<void> {
    await db.supplierInvoices.update(id, {
        status,
        updatedAt: new Date().toISOString()
    });
}

// Line item operations

export async function getLineItemsByInvoice(invoiceId: string): Promise<InvoiceLineItem[]> {
    return await db.invoiceLineItems.where('invoiceId').equals(invoiceId).toArray();
}

export async function saveLineItem(item: InvoiceLineItem): Promise<void> {
    await db.invoiceLineItems.put(item);
}

export async function saveLineItems(items: InvoiceLineItem[]): Promise<void> {
    await db.invoiceLineItems.bulkPut(items);
}

export async function deleteLineItem(id: string): Promise<void> {
    await db.invoiceLineItems.delete(id);
}

export async function markLineItemProcessed(id: string, inventoryItemId: string): Promise<void> {
    await db.invoiceLineItems.update(id, {
        processedToInventory: true,
        inventoryItemId
    });
}

// Additional charges operations

export async function getAdditionalCharges(invoiceId: string): Promise<AdditionalCharge[]> {
    return await db.additionalCharges.where('invoiceId').equals(invoiceId).toArray();
}

export async function saveAdditionalCharge(charge: AdditionalCharge): Promise<void> {
    await db.additionalCharges.put(charge);
}

export async function saveAdditionalCharges(charges: AdditionalCharge[]): Promise<void> {
    await db.additionalCharges.bulkPut(charges);
}

// Helper functions

export function calculateInvoiceTotals(
    lineItems: InvoiceLineItem[],
    shippingCost: number,
    additionalCharges: AdditionalCharge[],
    taxRate: number // percentage
): {
    subtotal: number;
    shippingCost: number;
    otherCharges: number;
    taxAmount: number;
    totalAmount: number;
} {
    const subtotal = lineItems.reduce((sum, item) => sum + item.total, 0);
    const otherCharges = additionalCharges.reduce((sum, charge) => sum + charge.amount, 0);
    const taxableAmount = subtotal + shippingCost + otherCharges;
    const taxAmount = (taxableAmount * taxRate) / 100;
    const totalAmount = taxableAmount + taxAmount;

    return {
        subtotal,
        shippingCost,
        otherCharges,
        taxAmount,
        totalAmount
    };
}

export function checkIfOverdue(dueDate: string, status: SupplierInvoice['status']): boolean {
    if (status === 'paid') return false;
    return new Date(dueDate) < new Date();
}

// Statistics
export async function getInvoiceStats(): Promise<{
    totalInvoices: number;
    pending: number;
    partial: number;
    paid: number;
    overdue: number;
    totalOutstanding: number;
}> {
    const allInvoices = await db.supplierInvoices.toArray();
    const payments = await db.payments.where('type').equals('supplier').toArray();

    // Calculate paid amounts per invoice
    const paidAmounts = new Map<string, number>();
    payments.forEach(payment => {
        if (payment.invoiceId) {
            const current = paidAmounts.get(payment.invoiceId) || 0;
            paidAmounts.set(payment.invoiceId, current + payment.amount);
        }
    });

    let totalOutstanding = 0;
    const now = new Date().toISOString();
    let overdueCount = 0;

    allInvoices.forEach(inv => {
        if (inv.status !== 'paid') {
            const paid = paidAmounts.get(inv.id) || 0;
            totalOutstanding += (inv.convertedTotal - paid);

            if (inv.dueDate < now) {
                overdueCount++;
            }
        }
    });

    return {
        totalInvoices: allInvoices.length,
        pending: allInvoices.filter(inv => inv.status === 'pending').length,
        partial: allInvoices.filter(inv => inv.status === 'partial').length,
        paid: allInvoices.filter(inv => inv.status === 'paid').length,
        overdue: overdueCount,
        totalOutstanding
    };
}
