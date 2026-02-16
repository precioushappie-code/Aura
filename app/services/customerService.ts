import { db } from './db';
import { Customer } from '../types/invoice';

// CRUD operations for customers

export async function getCustomers(): Promise<Customer[]> {
    return await db.customers.orderBy('name').toArray();
}

export async function getCustomerById(id: string): Promise<Customer | undefined> {
    return await db.customers.get(id);
}

export async function searchCustomers(query: string): Promise<Customer[]> {
    const lowerQuery = query.toLowerCase();
    const all = await db.customers.toArray();
    return all.filter(customer =>
        customer.name.toLowerCase().includes(lowerQuery) ||
        customer.email?.toLowerCase().includes(lowerQuery) ||
        customer.phone?.includes(query) ||
        customer.membershipId?.toLowerCase().includes(lowerQuery)
    );
}

export async function getVIPCustomers(): Promise<Customer[]> {
    const all = await db.customers.toArray();
    return all.filter(customer => customer.vipStatus === true);
}

export async function saveCustomer(customer: Customer): Promise<void> {
    await db.customers.put(customer);
}

export async function deleteCustomer(id: string): Promise<void> {
    await db.customers.delete(id);
}

// Update purchase stats after a sale
export async function updateCustomerPurchaseStats(
    customerId: string,
    saleAmount: number,
    points: number = 0
): Promise<void> {
    const customer = await db.customers.get(customerId);
    if (!customer) return;

    await db.customers.update(customerId, {
        totalPurchases: customer.totalPurchases + saleAmount,
        points: customer.points + points,
        lastPurchaseDate: new Date().toISOString(),
        updatedAt: new Date().toISOString()
    });

    // Auto-promote to VIP if total purchases exceed threshold
    if (!customer.vipStatus && customer.totalPurchases + saleAmount >= 5000) {
        await db.customers.update(customerId, {
            vipStatus: true,
            discountEligible: 10 // 10% VIP discount
        });
    }
}

// Get customer purchase history
export async function getCustomerPurchaseHistory(customerId: string) {
    const sales = await db.sales.where('customerId').equals(customerId).toArray();
    return sales.sort((a, b) =>
        new Date(b.soldDate).getTime() - new Date(a.soldDate).getTime()
    );
}

// Get recent customers (for quick selection)
export async function getRecentCustomers(limit: number = 10): Promise<Customer[]> {
    const customers = await db.customers
        .orderBy('lastPurchaseDate')
        .reverse()
        .limit(limit)
        .toArray();

    return customers.filter(c => c.lastPurchaseDate); // Only customers who have purchased
}
