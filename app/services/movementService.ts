import { db } from './db';
import { InventoryMovement } from '../types/invoice';

/**
 * Inventory Movement Service
 * Tracks all physical location changes of items
 */

export async function getInventoryMovements(): Promise<InventoryMovement[]> {
    return await db.inventoryMovements.orderBy('timestamp').reverse().toArray();
}

export async function getMovementsBySku(sku: string): Promise<InventoryMovement[]> {
    return await db.inventoryMovements.where('itemSku').equals(sku).sortBy('timestamp');
}

export async function getMovementsByLocation(location: string): Promise<InventoryMovement[]> {
    const fromMovements = await db.inventoryMovements.where('fromLocation').equals(location).toArray();
    const toMovements = await db.inventoryMovements.where('toLocation').equals(location).toArray();

    // Combine and sort by timestamp
    return [...fromMovements, ...toMovements].sort((a, b) =>
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
}

export async function getMovementsByDateRange(startDate: string, endDate: string): Promise<InventoryMovement[]> {
    return await db.inventoryMovements
        .where('timestamp')
        .between(startDate, endDate)
        .toArray();
}

export async function saveInventoryMovement(movement: InventoryMovement): Promise<void> {
    await db.inventoryMovements.put(movement);

    // Also update the current location in the items table
    const item = await db.items.where('sku').equals(movement.itemSku).first();
    if (item) {
        await db.items.update(item.id, {
            currentLocation: movement.toLocation
        });
    }
}

export async function getItemsAtLocation(location: string) {
    return await db.items.where('currentLocation').equals(location).toArray();
}

/**
 * High-level tracking functions
 */

export async function trackMovement(
    itemSku: string,
    from: string,
    to: string,
    movementType: InventoryMovement['movementType'] = 'transfer',
    referenceId?: string,
    referenceType?: string,
    notes?: string
): Promise<void> {
    const movement: InventoryMovement = {
        id: crypto.randomUUID(),
        itemSku,
        fromLocation: from,
        toLocation: to,
        movementDate: new Date().toISOString().split('T')[0],
        movementType,
        referenceId,
        referenceType,
        movedBy: 'user',
        movedByName: 'User',
        quantity: 1, // Default for single item movement
        notes,
        timestamp: new Date().toISOString()
    };
    await saveInventoryMovement(movement);
}

export async function trackNewStock(itemSku: string, userId: string): Promise<void> {
    await trackMovement(itemSku, 'Supplier', 'Vault', 'new_stock', undefined, undefined, 'Initial stock entry');
}

export async function getCurrentLocation(itemSku: string): Promise<string> {
    const latestMovement = await db.inventoryMovements
        .where('itemSku')
        .equals(itemSku)
        .reverse()
        .sortBy('timestamp');

    return latestMovement.length > 0 ? latestMovement[0].toLocation : 'Unknown';
}
