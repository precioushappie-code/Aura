import { db } from './db';
import { Supplier } from '../types/supplier';

// Async DB-based supplier service (replaces localStorage version)

export const getSuppliers = async (): Promise<Supplier[]> => {
    return await db.suppliers.toArray();
};

export const getSupplierById = async (id: string): Promise<Supplier | undefined> => {
    return await db.suppliers.get(id);
};

export const saveSupplier = async (supplier: Supplier): Promise<void> => {
    await db.suppliers.put(supplier);
};

export const deleteSupplier = async (id: string): Promise<void> => {
    await db.suppliers.delete(id);
};

// ---- Migration Utility ----
// Call this once on app startup to migrate old localStorage data
const LS_KEY = 'aura_suppliers';

export const migrateFromLocalStorage = async (): Promise<void> => {
    if (typeof window === 'undefined') return;
    const stored = localStorage.getItem(LS_KEY);
    if (!stored) return;

    try {
        const oldSuppliers: Supplier[] = JSON.parse(stored);
        const dbCount = await db.suppliers.count();
        if (dbCount === 0 && oldSuppliers.length > 0) {
            await db.suppliers.bulkPut(oldSuppliers);
            console.log(`[AuraDB] Migrated ${oldSuppliers.length} suppliers from localStorage`);
        }
    } catch (e) {
        console.warn('[AuraDB] Migration failed:', e);
    }
};
