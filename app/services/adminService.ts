import { db } from './db';
import { User, AuditLog, UserPermissions } from '../types/invoice';
import { v4 as uuidv4 } from 'uuid';

export const DEFAULT_PERMISSIONS: UserPermissions = {
    canEditCosts: false,
    canViewCosts: true,
    canDeleteInventory: false,
    canBulkImport: false,
    canProcessSales: true,
    canApproveDiscounts: false,
    maxDiscountPercentage: 5,
    canProcessRefunds: false,
    canVoidTransactions: false,
    canCreatePO: false,
    canApprovePO: false,
    canReceiveGoods: true,
    canProcessInvoices: false,
    canMakePayments: false,
    canManageCustomers: true,
    canViewCustomerDebt: true,
    canApproveLayaway: false,
    canManageRepairs: true,
    canManageCustomOrders: true,
    canUpdateJobStatus: true,
    canViewFinancialReports: false,
    canViewSupplierPerformance: false,
    canViewProfitMargins: false,
    canExportData: false,
    canManageUsers: false,
    canManageSettings: false,
    canViewAuditLog: false,
    canBackupData: false
};

export const ADMIN_PERMISSIONS: UserPermissions = Object.keys(DEFAULT_PERMISSIONS).reduce((acc, key) => {
    // @ts-ignore
    acc[key] = typeof DEFAULT_PERMISSIONS[key] === 'boolean' ? true : DEFAULT_PERMISSIONS[key];
    return acc;
}, {} as UserPermissions);

export async function getUsers(): Promise<User[]> {
    return await db.users.toArray();
}

export async function createUser(userData: Partial<User>): Promise<string> {
    const id = uuidv4();
    const newUser: User = {
        id,
        email: userData.email || '',
        name: userData.name || '',
        role: userData.role || 'viewer',
        permissions: userData.role === 'admin' ? ADMIN_PERMISSIONS : DEFAULT_PERMISSIONS,
        isActive: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        ...userData
    };

    await db.users.add(newUser);
    await createAuditLog('create', 'user', id, `Created user ${newUser.name}`);
    return id;
}

export async function updateUser(id: string, updates: Partial<User>) {
    await db.users.update(id, {
        ...updates,
        updatedAt: new Date().toISOString()
    });
    await createAuditLog('update', 'user', id, `Updated user ${id}`);
}

export async function createAuditLog(
    action: AuditLog['action'],
    entityType: AuditLog['entityType'],
    entityId: string,
    description: string,
    changes?: any
) {
    const log: AuditLog = {
        id: uuidv4(),
        userId: 'system', // Should be replaced by actual user ID in a real system
        userName: 'System Admin',
        userRole: 'admin',
        action,
        entityType,
        entityId,
        entityDescription: description,
        changes: changes || {},
        timestamp: new Date().toISOString()
    };

    await db.auditLog.add(log);
}

export async function getAuditLogs(limit = 100): Promise<AuditLog[]> {
    return await db.auditLog.orderBy('timestamp').reverse().limit(limit).toArray();
}
