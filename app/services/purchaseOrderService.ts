import { db } from './db';
import { PurchaseOrder, PurchaseOrderItem } from '../types/invoice';

/**
 * Purchase Order Service
 * Handles CRUD operations for Purchase Orders and their line items
 */

export async function getPurchaseOrders(): Promise<PurchaseOrder[]> {
    return await db.purchaseOrders.orderBy('orderDate').reverse().toArray();
}

export async function getPurchaseOrderById(id: string): Promise<PurchaseOrder | undefined> {
    const po = await db.purchaseOrders.get(id);
    if (po) {
        // Load items if needed, though they are stored in the PO object too if we follow the interface
        // But we have a separate table for items for better querying if needed.
        // Let's ensure items are loaded.
        const items = await getPurchaseOrderItems(po.id);
        po.items = items;
    }
    return po;
}

export async function getPurchaseOrdersBySupplier(supplierId: string): Promise<PurchaseOrder[]> {
    return await db.purchaseOrders.where('supplierId').equals(supplierId).toArray();
}

export async function getPurchaseOrdersByStatus(status: PurchaseOrder['status']): Promise<PurchaseOrder[]> {
    return await db.purchaseOrders.where('status').equals(status).toArray();
}

export async function savePurchaseOrder(po: PurchaseOrder): Promise<void> {
    // Save PO header
    await db.purchaseOrders.put(po);

    // Save items separately for querying if needed, but they are also in the PO object
    if (po.items && po.items.length > 0) {
        await db.purchaseOrderItems.bulkPut(po.items);
    }
}

export async function deletePurchaseOrder(id: string): Promise<void> {
    await db.purchaseOrders.delete(id);
    await db.purchaseOrderItems.where('poId').equals(id).delete();
}

export async function updatePOStatus(id: string, status: PurchaseOrder['status']): Promise<void> {
    await db.purchaseOrders.update(id, {
        status,
        updatedAt: new Date().toISOString()
    });
}

// Line Item Operations

export async function getPurchaseOrderItems(poId: string): Promise<PurchaseOrderItem[]> {
    return await db.purchaseOrderItems.where('poId').equals(poId).toArray();
}

export async function savePurchaseOrderItem(item: PurchaseOrderItem): Promise<void> {
    await db.purchaseOrderItems.put(item);
}

export async function updateReceivedQuantity(itemId: string, receivedQuantity: number): Promise<void> {
    await db.purchaseOrderItems.update(itemId, { receivedQuantity });
}

// Helper Functions

export function calculatePOTotals(items: PurchaseOrderItem[]): number {
    return items.reduce((sum, item) => sum + item.total, 0);
}

// Statistics

export async function getPOStats(): Promise<{
    totalPOs: number;
    draft: number;
    sent: number;
    partial: number;
    received: number;
    totalAmount: number;
}> {
    const allPOs = await db.purchaseOrders.toArray();

    return {
        totalPOs: allPOs.length,
        draft: allPOs.filter(po => po.status === 'draft').length,
        sent: allPOs.filter(po => po.status === 'sent').length,
        partial: allPOs.filter(po => po.status === 'partial').length,
        received: allPOs.filter(po => po.status === 'received').length,
        totalAmount: allPOs.reduce((sum, po) => sum + po.totalAmount, 0)
    };
}
