import { db } from './db';
import { User, UserPermissions } from '../types/invoice';

/**
 * User Service
 * Handles CRUD operations for Users and Permissions
 */

export async function getUsers(): Promise<User[]> {
    return await db.users.orderBy('name').toArray();
}

export async function getUserById(id: string): Promise<User | undefined> {
    return await db.users.get(id);
}

export async function getUserByEmail(email: string): Promise<User | undefined> {
    return await db.users.where('email').equals(email).first();
}

export async function getActiveUsers(): Promise<User[]> {
    return await db.users.where('isActive').equals(1).toArray(); // Dexie boolean index is often 0/1
}

export async function saveUser(user: User): Promise<void> {
    await db.users.put(user);
}

export async function deleteUser(id: string): Promise<void> {
    // Standard practice is soft delete for audit trails
    await db.users.update(id, {
        isActive: false,
        updatedAt: new Date().toISOString()
    });
}

export async function getUsersByRole(role: User['role']): Promise<User[]> {
    return await db.users.where('role').equals(role).toArray();
}

/**
 * Permission Logic
 */

export async function checkPermission(userId: string, permission: keyof UserPermissions): Promise<boolean> {
    const user = await db.users.get(userId);
    if (!user || !user.isActive) return false;

    // Admin has all permissions
    if (user.role === 'admin') return true;

    return !!user.permissions[permission];
}

export async function updateLastLogin(userId: string): Promise<void> {
    await db.users.update(userId, {
        lastLogin: new Date().toISOString(),
        updatedAt: new Date().toISOString()
    });
}

/**
 * Default Permissions for Roles
 */

export function getDefaultPermissions(role: User['role']): UserPermissions {
    const basePermissions: UserPermissions = {
        canEditCosts: false,
        canViewCosts: false,
        canDeleteInventory: false,
        canBulkImport: false,
        canProcessSales: false,
        canApproveDiscounts: false,
        maxDiscountPercentage: 0,
        canProcessRefunds: false,
        canVoidTransactions: false,
        canCreatePO: false,
        canApprovePO: false,
        canReceiveGoods: false,
        canProcessInvoices: false,
        canMakePayments: false,
        canManageCustomers: false,
        canViewCustomerDebt: false,
        canApproveLayaway: false,
        canManageRepairs: false,
        canManageCustomOrders: false,
        canUpdateJobStatus: false,
        canViewFinancialReports: false,
        canViewSupplierPerformance: false,
        canViewProfitMargins: false,
        canExportData: false,
        canManageUsers: false,
        canManageSettings: false,
        canViewAuditLog: false,
        canBackupData: false
    };

    if (role === 'admin') {
        Object.keys(basePermissions).forEach(key => {
            if (typeof basePermissions[key as keyof UserPermissions] === 'boolean') {
                (basePermissions as any)[key] = true;
            }
        });
        basePermissions.maxDiscountPercentage = 100;
    } else if (role === 'manager') {
        // Manager defaults
        basePermissions.canViewCosts = true;
        basePermissions.canProcessSales = true;
        basePermissions.canApproveDiscounts = true;
        basePermissions.maxDiscountPercentage = 50;
        basePermissions.canManageCustomers = true;
        basePermissions.canViewProfitMargins = true;
    } else if (role === 'sales') {
        // Sales defaults
        basePermissions.canProcessSales = true;
        basePermissions.maxDiscountPercentage = 10;
        basePermissions.canManageCustomers = true;
        basePermissions.canManageRepairs = true;
    }

    return basePermissions;
}
