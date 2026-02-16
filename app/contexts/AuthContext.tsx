"use client";

import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { User, UserPermissions } from '../types/invoice';

type UserRole = User['role'];

// Default permissions for each role
const getPermissionsForRole = (role: UserRole): UserPermissions => {
    const base: UserPermissions = {
        canEditCosts: false, canViewCosts: false, canDeleteInventory: false, canBulkImport: false,
        canProcessSales: false, canApproveDiscounts: false, maxDiscountPercentage: 0,
        canProcessRefunds: false, canVoidTransactions: false,
        canCreatePO: false, canApprovePO: false, canReceiveGoods: false,
        canProcessInvoices: false, canMakePayments: false,
        canManageCustomers: false, canViewCustomerDebt: false, canApproveLayaway: false,
        canManageRepairs: false, canManageCustomOrders: false, canUpdateJobStatus: false,
        canViewFinancialReports: false, canViewSupplierPerformance: false,
        canViewProfitMargins: false, canExportData: false,
        canManageUsers: false, canManageSettings: false, canViewAuditLog: false, canBackupData: false
    };

    if (role === 'admin') {
        const adminPerms = { ...base };
        (Object.keys(adminPerms) as Array<keyof UserPermissions>).forEach(k => {
            if (typeof adminPerms[k] === 'boolean') (adminPerms as any)[k] = true;
        });
        adminPerms.maxDiscountPercentage = 100;
        return adminPerms;
    }

    if (role === 'manager') {
        return {
            ...base,
            canEditCosts: true, canViewCosts: true, canDeleteInventory: true, canBulkImport: true,
            canProcessSales: true, canApproveDiscounts: true, maxDiscountPercentage: 20,
            canProcessRefunds: true, canVoidTransactions: true,
            canCreatePO: true, canApprovePO: true, canReceiveGoods: true,
            canProcessInvoices: true, canMakePayments: true,
            canManageCustomers: true, canViewCustomerDebt: true, canApproveLayaway: true,
            canManageRepairs: true, canManageCustomOrders: true, canUpdateJobStatus: true,
            canViewFinancialReports: true, canViewSupplierPerformance: true,
            canViewProfitMargins: true, canExportData: true,
            canViewAuditLog: true
        };
    }

    if (role === 'sales') {
        return {
            ...base,
            canProcessSales: true, canApproveDiscounts: false, maxDiscountPercentage: 5,
            canViewCustomerDebt: true, canManageCustomers: true,
            canManageRepairs: true, canManageCustomOrders: true, canUpdateJobStatus: true
        };
    }

    // Add other roles as needed, currently returning base + specifics
    return base;
};

interface AuthContextType {
    user: User | null;
    login: (email: string, role: UserRole) => void;
    logout: () => void;
    hasPermission: (permission: keyof UserPermissions) => boolean;
    isAuthenticated: boolean;
    loading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<User | null>(null);
    const [loading, setLoading] = useState(true);
    const router = useRouter();
    const pathname = usePathname();

    useEffect(() => {
        // Check local storage on mount
        const storedUser = localStorage.getItem('currentUser');
        if (storedUser) {
            try {
                setUser(JSON.parse(storedUser));
            } catch (e) {
                console.error("Failed to parse user from storage", e);
                localStorage.removeItem('currentUser');
            }
        }
        setLoading(false);
    }, []);

    useEffect(() => {
        if (!loading) {
            if (!user && pathname !== '/login') {
                router.push('/login');
            } else if (user && pathname === '/login') {
                router.push('/');
            }
        }
    }, [user, loading, pathname, router]);

    const login = (email: string, role: UserRole) => {
        const newUser: User = {
            id: crypto.randomUUID(),
            email,
            name: email.split('@')[0], // Simple name extraction
            role,
            permissions: getPermissionsForRole(role),
            isActive: true,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            lastLogin: new Date().toISOString()
        };

        setUser(newUser);
        localStorage.setItem('currentUser', JSON.stringify(newUser));
        // window.location.reload(); // Removed to allow client-side transition
    };

    const logout = () => {
        setUser(null);
        localStorage.removeItem('currentUser');
        window.location.href = '/'; // Hard redirect to clear any state
    };

    const hasPermission = (permission: keyof UserPermissions): boolean => {
        if (!user) return false;
        if (user.role === 'admin') return true;
        return !!user.permissions[permission];
    };

    return (
        <AuthContext.Provider value={{
            user,
            login,
            logout,
            hasPermission,
            isAuthenticated: !!user,
            loading
        }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
}
