import { db } from './db';
import { SupplierContract } from '../types/invoice';

/**
 * Supplier Contract Service
 * Handles CRUD operations for Supplier Contracts
 */

export async function getSupplierContracts(): Promise<SupplierContract[]> {
    return await db.supplierContracts.orderBy('effectiveDate').reverse().toArray();
}

export async function getContractById(id: string): Promise<SupplierContract | undefined> {
    return await db.supplierContracts.get(id);
}

export async function getContractsBySupplier(supplierId: string): Promise<SupplierContract[]> {
    return await db.supplierContracts.where('supplierId').equals(supplierId).toArray();
}

export async function getActiveContracts(): Promise<SupplierContract[]> {
    return await db.supplierContracts.where('status').equals('active').toArray();
}

export async function getExpiringContracts(days: number = 30): Promise<SupplierContract[]> {
    const expiryThreshold = new Date();
    expiryThreshold.setDate(expiryThreshold.getDate() + days);
    const thresholdDateStr = expiryThreshold.toISOString().split('T')[0];

    return await db.supplierContracts
        .where('expiryDate')
        .below(thresholdDateStr)
        .and(contract => contract.status === 'active')
        .toArray();
}

export async function saveSupplierContract(contract: SupplierContract): Promise<void> {
    await db.supplierContracts.put(contract);
}

export async function deleteSupplierContract(id: string): Promise<void> {
    await db.supplierContracts.delete(id);
}

/**
 * Finds the currently active contract for a supplier.
 * If multiple active contracts exist, returns the one with the latest effective date.
 */
export async function getActiveContractForSupplier(supplierId: string): Promise<SupplierContract | undefined> {
    const activeContracts = await db.supplierContracts
        .where('supplierId')
        .equals(supplierId)
        .and(c => c.status === 'active')
        .toArray();

    if (activeContracts.length === 0) return undefined;

    return activeContracts.sort((a, b) =>
        new Date(b.effectiveDate).getTime() - new Date(a.effectiveDate).getTime()
    )[0];
}

export async function checkContractExpiry(contractId: string): Promise<boolean> {
    const contract = await db.supplierContracts.get(contractId);
    if (!contract) return false;

    const today = new Date().toISOString().split('T')[0];
    return contract.expiryDate < today;
}
