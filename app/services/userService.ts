import { getDatabase } from './database/factory';
import { User, UserPermissions } from '../types/invoice';
import { getDefaultPermissions } from '../utils/permissions';

export { getDefaultPermissions };

/**
 * User Service
 * Handles CRUD operations for Users and Permissions
 */

export async function getUsers(): Promise<User[]> {
    return (await getDatabase().getUsers()).sort((a, b) => a.name.localeCompare(b.name));
}

export async function getUserById(id: string): Promise<User | undefined> {
    return await getDatabase().getUser(id);
}

export async function getUserByEmail(email: string): Promise<User | undefined> {
    const users = await getDatabase().getUsers();
    return users.find(u => u.email === email);
}

export async function getActiveUsers(): Promise<User[]> {
    const users = await getDatabase().getUsers();
    return users.filter(u => u.isActive);
}

export async function saveUser(user: User): Promise<void> {
    // Check if user exists to decide update vs create (adapter has separate methods but for now we often treat save as upsert)
    // Dexie 'put' is upsert. Adapter has createUser/updateUser.
    // Let's check existence first.
    const existing = await getDatabase().getUser(user.id);
    if (existing) {
        await getDatabase().updateUser(user.id, user);
    } else {
        await getDatabase().createUser(user);
    }
}

export async function deleteUser(id: string): Promise<void> {
    // Standard practice is soft delete for audit trails
    await getDatabase().updateUser(id, {
        isActive: false,
        updatedAt: new Date().toISOString()
    });
}

export async function getUsersByRole(role: User['role']): Promise<User[]> {
    const users = await getDatabase().getUsers();
    return users.filter(u => u.role === role);
}

/**
 * Permission Logic
 */

export async function checkPermission(userId: string, permission: keyof UserPermissions): Promise<boolean> {
    const user = await getDatabase().getUser(userId);
    if (!user || !user.isActive) return false;

    // Admin has all permissions
    if (user.role === 'admin') return true;

    return !!user.permissions[permission];
}

export async function updateLastLogin(userId: string): Promise<void> {
    await getDatabase().updateUser(userId, {
        lastLogin: new Date().toISOString(),
        updatedAt: new Date().toISOString()
    });
}

