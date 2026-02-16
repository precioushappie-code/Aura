import { db } from './db';
import { ConsignmentItem } from '../types/invoice';
import { trackMovement } from './movementService';

/**
 * Consignment Service
 * Manages items held on consignment from suppliers
 */

export async function registerConsignment(item: Omit<ConsignmentItem, 'id' | 'createdAt'>): Promise<string> {
    const id = crypto.randomUUID();
    const newItem: ConsignmentItem = {
        ...item,
        id,
        createdAt: new Date().toISOString()
    };
    await db.consignmentItems.add(newItem);

    // Track movement from Supplier to Vault
    await trackMovement(
        item.itemSku,
        'Supplier',
        'Vault',
        'consignment',
        id,
        'consignment',
        `Consignment from ${item.supplierName}`
    );

    return id;
}

export async function getConsignmentItems(): Promise<ConsignmentItem[]> {
    return await db.consignmentItems.reverse().sortBy('createdAt');
}

export async function updateConsignmentSettlement(id: string, status: ConsignmentItem['settlementStatus'], paymentId?: string): Promise<void> {
    await db.consignmentItems.update(id, {
        settlementStatus: status,
        paymentId,
        settlementDate: status === 'paid' ? new Date().toISOString() : undefined
    });
}

export async function calculateCommission(salePrice: number, rate: number): Promise<number> {
    return (salePrice * rate) / 100;
}
