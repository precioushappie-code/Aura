import { DatabaseAdapter } from './adapter';
import { db } from '../db'; // The existing Dexie instance
import { Item } from '../../types/item';
import { SaleTransaction } from '../../types/sales';
import { Customer, ConsignmentItem, RepairJob, User, AuditLog, Payment, MemoItem, SupplierInvoice, LayawayPlan, CustomOrder, PurchaseOrder } from '../../types/invoice';
import { Supplier } from '../../types/supplier';
import { MemoTransaction } from '../../types/memo';

export class DexieDatabaseAdapter implements DatabaseAdapter {
    // Inventory
    async getItems(): Promise<Item[]> {
        return await db.items.toArray();
    }

    async getItem(id: string): Promise<Item | undefined> {
        return await db.items.get(id);
    }

    async createItem(item: Item): Promise<void> {
        await db.items.add(item);
    }

    async updateItem(id: string, updates: Partial<Item>): Promise<void> {
        await db.items.update(id, updates);
    }

    // Sales
    async recordSale(transaction: SaleTransaction): Promise<void> {
        await db.sales.add(transaction);
    }

    async getSales(): Promise<SaleTransaction[]> {
        return await db.sales.toArray();
    }

    async createPayment(payment: Payment): Promise<void> {
        await db.payments.add(payment);
    }

    async getPayments(): Promise<Payment[]> {
        return await db.payments.toArray();
    }

    // Customers
    async getCustomers(): Promise<Customer[]> {
        return await db.customers.toArray();
    }

    async createCustomer(customer: Customer): Promise<void> {
        await db.customers.add(customer);
    }

    // Suppliers
    async getSuppliers(): Promise<Supplier[]> {
        return await db.suppliers.toArray();
    }

    async getSupplier(id: string): Promise<Supplier | undefined> {
        return await db.suppliers.get(id);
    }

    async createSupplier(supplier: Supplier): Promise<void> {
        await db.suppliers.add(supplier);
    }

    async updateSupplier(id: string, updates: Partial<Supplier>): Promise<void> {
        await db.suppliers.update(id, updates);
    }

    // Memos
    async getMemos(): Promise<MemoTransaction[]> {
        return await db.memos.toArray();
    }

    async createMemo(memo: MemoTransaction): Promise<void> {
        await db.memos.add(memo);
    }

    async updateMemo(id: string, updates: Partial<MemoTransaction>): Promise<void> {
        await db.memos.update(id, updates);
    }

    async getMemoItems(): Promise<MemoItem[]> {
        return await db.memoItems.toArray();
    }

    async updateMemoItem(id: string, updates: Partial<MemoItem>): Promise<void> {
        await db.memoItems.update(id, updates);
    }

    // Consignments
    async getConsignmentItems(): Promise<ConsignmentItem[]> {
        return await db.consignmentItems.toArray();
    }

    async createConsignmentItem(item: ConsignmentItem): Promise<void> {
        await db.consignmentItems.add(item);
    }

    async updateConsignmentItem(id: string, updates: Partial<ConsignmentItem>): Promise<void> {
        await db.consignmentItems.update(id, updates);
    }

    // Repairs
    async getRepairJobs(): Promise<RepairJob[]> {
        return await db.repairJobs.toArray();
    }

    async createRepairJob(job: RepairJob): Promise<void> {
        await db.repairJobs.add(job);
    }

    async updateRepairJob(id: string, updates: Partial<RepairJob>): Promise<void> {
        await db.repairJobs.update(id, updates);
    }

    // Supplier Invoices
    async getSupplierInvoices(): Promise<SupplierInvoice[]> { return await db.supplierInvoices.toArray(); }
    async createSupplierInvoice(invoice: SupplierInvoice): Promise<void> { await db.supplierInvoices.add(invoice); }
    async updateSupplierInvoice(id: string, updates: Partial<SupplierInvoice>): Promise<void> { await db.supplierInvoices.update(id, updates); }

    // Layaways
    async getLayawayPlans(): Promise<LayawayPlan[]> { return await db.layawayPlans.toArray(); }
    async createLayawayPlan(plan: LayawayPlan): Promise<void> { await db.layawayPlans.add(plan); }
    async updateLayawayPlan(id: string, updates: Partial<LayawayPlan>): Promise<void> { await db.layawayPlans.update(id, updates); }

    // Custom Orders
    async getCustomOrders(): Promise<CustomOrder[]> { return await db.customOrders.toArray(); }
    async createCustomOrder(order: CustomOrder): Promise<void> { await db.customOrders.add(order); }
    async updateCustomOrder(id: string, updates: Partial<CustomOrder>): Promise<void> { await db.customOrders.update(id, updates); }

    // Purchase Orders
    async getPurchaseOrders(): Promise<PurchaseOrder[]> { return await db.purchaseOrders.toArray(); }
    async createPurchaseOrder(order: PurchaseOrder): Promise<void> { await db.purchaseOrders.add(order); }
    async updatePurchaseOrder(id: string, updates: Partial<PurchaseOrder>): Promise<void> { await db.purchaseOrders.update(id, updates); }

    // Users
    async getUsers(): Promise<User[]> {
        return await db.users.toArray();
    }

    async getUser(id: string): Promise<User | undefined> {
        return await db.users.get(id);
    }

    async createUser(user: User): Promise<void> {
        await db.users.add(user);
    }

    async updateUser(id: string, updates: Partial<User>): Promise<void> {
        await db.users.update(id, updates);
    }

    // System
    async createAuditLog(log: AuditLog): Promise<void> {
        await db.auditLog.add(log);
    }

    async clearDatabase(): Promise<void> {
        // Warning: This clears the actual database!
        // Should generally not be used in DexieAdapter unless specifically requested
        console.warn('clearDatabase called on DexieAdapter - Ignoring for safety');
    }
}
