import { getDatabase } from './database/factory';
import { Item } from '../types/item';

export async function getItems(): Promise<Item[]> {
    return await getDatabase().getItems();
}

export async function getItem(id: string): Promise<Item | undefined> {
    return await getDatabase().getItem(id);
}

export async function getAvailableItems(): Promise<Item[]> {
    const items = await getDatabase().getItems();
    // Filter for items that are not sold
    // Note: This logic duplicates the Dexie 'anyOf' logic but done in-memory or we need to add specific method to adapter
    // For now, consistent in-memory filtering is fine for expected dataset size
    return items.filter(i => i.status !== 'sold');
}

export async function createItem(item: Item): Promise<void> {
    await getDatabase().createItem(item);
}

export async function updateItem(id: string, updates: Partial<Item>): Promise<void> {
    await getDatabase().updateItem(id, updates);
}

export async function getItemByCode(code: string): Promise<Item | undefined> {
    const items = await getDatabase().getItems();
    return items.find(i => i.codeSerialNumber === code);
}
