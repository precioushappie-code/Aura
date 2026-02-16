import { db } from './db';
import { MemoItem } from '../types/invoice';
import { trackMovement } from './movementService';

/**
 * Memo Service
 * Tracks items out on memo to customers
 */

export async function issueMemo(memo: Omit<MemoItem, 'id' | 'createdAt'>): Promise<string> {
    const id = crypto.randomUUID();
    const newMemo: MemoItem = {
        ...memo,
        id,
        createdAt: new Date().toISOString()
    };
    await db.memoItems.add(newMemo);

    // Track movement from Showroom to Customer
    await trackMovement(
        memo.itemSku,
        'Showroom',
        'Customer',
        'memo',
        id,
        'memo',
        `Memo issued to ${memo.customerName}`
    );

    return id;
}

export async function returnMemo(id: string, notes?: string): Promise<void> {
    const memo = await db.memoItems.get(id);
    if (!memo) return;

    await db.memoItems.update(id, {
        status: 'returned',
        actualReturnDate: new Date().toISOString(),
        notes: notes ? `${memo.notes || ''}\nReturn: ${notes}` : memo.notes
    });

    // Track movement back to Vault
    await trackMovement(
        memo.itemSku,
        'Customer',
        'Vault',
        'return',
        id,
        'memo',
        `Item returned from memo ${memo.memoNumber}`
    );
}

export async function convertMemoToSale(id: string, saleId: string): Promise<void> {
    const memo = await db.memoItems.get(id);
    if (!memo) return;

    await db.memoItems.update(id, {
        status: 'converted_to_sale',
        saleId
    });

    // Movement is already at Customer, so no location change needed, 
    // but we might want to track the logical movement to 'Sold'
    await trackMovement(
        memo.itemSku,
        'Customer',
        'Sold',
        'sale',
        saleId,
        'sale',
        `Memo converted to sale`
    );
}

export async function getMemoItems(): Promise<MemoItem[]> {
    return await db.memoItems.reverse().sortBy('createdAt');
}

export async function getOverdueMemos(): Promise<MemoItem[]> {
    const now = new Date().toISOString();
    return await db.memoItems
        .where('status')
        .equals('out')
        .and(memo => memo.returnByDate < now)
        .toArray();
}
