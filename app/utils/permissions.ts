import { User, UserPermissions } from '../types/invoice';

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
