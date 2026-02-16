import { db } from './db';
import { CostHistory, ChangeType } from '../types/audit';
import { CostStackBreakdown } from '../types/costStack';

export const recordChange = async (
    itemSku: string,
    changeType: ChangeType,
    costSnapshot: CostStackBreakdown,
    fieldChanged?: string,
    previousValue?: any,
    newValue?: any,
    reason?: string,
    sourceInvoiceId?: string,
): Promise<void> => {
    const entry: CostHistory = {
        id: crypto.randomUUID(),
        itemSku,
        changedBy: 'user', // Placeholder for single-user prototype
        changedAt: new Date().toISOString(),
        changeType,
        costSnapshot,
        previousValue,
        newValue,
        fieldChanged,
        reason,
        sourceInvoiceId,
    };
    await db.auditHistory.add(entry);
};

export const getHistoryForItem = async (itemSku: string): Promise<CostHistory[]> => {
    return await db.auditHistory.where('itemSku').equals(itemSku).reverse().sortBy('changedAt');
};

export const getAllHistory = async (): Promise<CostHistory[]> => {
    return await db.auditHistory.orderBy('changedAt').reverse().toArray();
};

export const exportAllData = async (format: 'json' | 'csv' = 'json') => {
    const [suppliers, items, rules, history, sales] = await Promise.all([
        db.suppliers.toArray(),
        db.items.toArray(),
        db.pricingRules.toArray(),
        db.auditHistory.toArray(),
        db.sales.toArray(),
    ]);

    const data = { suppliers, items, pricingRules: rules, auditHistory: history, sales, exportedAt: new Date().toISOString() };

    if (format === 'json') {
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `aura_backup_${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        URL.revokeObjectURL(url);
    }
    return data;
};
