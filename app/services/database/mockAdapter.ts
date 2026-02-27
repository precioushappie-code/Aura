import { DatabaseAdapter } from './adapter';
import { Item } from '../../types/item';
import { SaleTransaction } from '../../types/sales';
import { Customer, ConsignmentItem, RepairJob, User, AuditLog, UserPermissions, Payment, MemoItem, SupplierInvoice, LayawayPlan, CustomOrder, PurchaseOrder } from '../../types/invoice';
import { Supplier } from '../../types/supplier';
import { MemoTransaction } from '../../types/memo';

export class MockDatabaseAdapter implements DatabaseAdapter {
    private items: Item[] = [];
    private sales: SaleTransaction[] = [];
    private payments: Payment[] = [];
    private customers: Customer[] = [];
    private suppliers: Supplier[] = [];
    private memos: MemoTransaction[] = [];
    private memoItems: MemoItem[] = [];
    private consignments: ConsignmentItem[] = [];
    private repairs: RepairJob[] = [];
    private supplierInvoices: SupplierInvoice[] = [];
    private layawayPlans: LayawayPlan[] = [];
    private customOrders: CustomOrder[] = [];
    private purchaseOrders: PurchaseOrder[] = [];
    private users: User[] = [];
    private auditLogs: AuditLog[] = [];

    // Inventory
    async getItems(): Promise<Item[]> {
        return [...this.items];
    }

    async getItem(id: string): Promise<Item | undefined> {
        return this.items.find(i => i.id === id);
    }

    async createItem(item: Item): Promise<void> {
        this.items.push(item);
    }

    async updateItem(id: string, updates: Partial<Item>): Promise<void> {
        const index = this.items.findIndex(i => i.id === id);
        if (index !== -1) {
            this.items[index] = { ...this.items[index], ...updates };
        }
    }

    // Sales
    async recordSale(transaction: SaleTransaction): Promise<void> {
        this.sales.push(transaction);
    }

    async getSales(): Promise<SaleTransaction[]> {
        return [...this.sales];
    }

    async createPayment(payment: Payment): Promise<void> {
        this.payments.push(payment);
    }

    async getPayments(): Promise<Payment[]> {
        return [...this.payments];
    }

    // Customers
    async getCustomers(): Promise<Customer[]> {
        return [...this.customers];
    }

    async createCustomer(customer: Customer): Promise<void> {
        this.customers.push(customer);
    }

    // Suppliers
    async getSuppliers(): Promise<Supplier[]> {
        return [...this.suppliers];
    }

    async getSupplier(id: string): Promise<Supplier | undefined> {
        return this.suppliers.find(s => s.id === id);
    }

    async createSupplier(supplier: Supplier): Promise<void> {
        this.suppliers.push(supplier);
    }

    async updateSupplier(id: string, updates: Partial<Supplier>): Promise<void> {
        const index = this.suppliers.findIndex(s => s.id === id);
        if (index !== -1) {
            this.suppliers[index] = { ...this.suppliers[index], ...updates };
        }
    }

    // Memos
    async getMemos(): Promise<MemoTransaction[]> {
        return [...this.memos];
    }

    async createMemo(memo: MemoTransaction): Promise<void> {
        this.memos.push(memo);
    }

    async updateMemo(id: string, updates: Partial<MemoTransaction>): Promise<void> {
        const idx = this.memos.findIndex(m => m.id === id);
        if (idx !== -1) this.memos[idx] = { ...this.memos[idx], ...updates };
    }

    async getMemoItems(): Promise<MemoItem[]> { return [...this.memoItems]; }
    async updateMemoItem(id: string, updates: Partial<MemoItem>): Promise<void> {
        const idx = this.memoItems.findIndex(m => m.id === id);
        if (idx !== -1) this.memoItems[idx] = { ...this.memoItems[idx], ...updates };
    }

    // Consignments
    async getConsignmentItems(): Promise<ConsignmentItem[]> {
        return [...this.consignments];
    }

    async createConsignmentItem(item: ConsignmentItem): Promise<void> {
        this.consignments.push(item);
    }

    async updateConsignmentItem(id: string, updates: Partial<ConsignmentItem>): Promise<void> {
        const idx = this.consignments.findIndex(c => c.id === id);
        if (idx !== -1) this.consignments[idx] = { ...this.consignments[idx], ...updates };
    }

    // Repairs
    async getRepairJobs(): Promise<RepairJob[]> {
        return [...this.repairs];
    }

    async createRepairJob(job: RepairJob): Promise<void> {
        this.repairs.push(job);
    }

    async updateRepairJob(id: string, updates: Partial<RepairJob>): Promise<void> {
        const idx = this.repairs.findIndex(r => r.id === id);
        if (idx !== -1) this.repairs[idx] = { ...this.repairs[idx], ...updates };
    }

    // Supplier Invoices
    async getSupplierInvoices(): Promise<SupplierInvoice[]> { return [...this.supplierInvoices]; }
    async createSupplierInvoice(invoice: SupplierInvoice): Promise<void> { this.supplierInvoices.push(invoice); }
    async updateSupplierInvoice(id: string, updates: Partial<SupplierInvoice>): Promise<void> {
        const idx = this.supplierInvoices.findIndex(i => i.id === id);
        if (idx !== -1) this.supplierInvoices[idx] = { ...this.supplierInvoices[idx], ...updates };
    }

    // Layaways
    async getLayawayPlans(): Promise<LayawayPlan[]> { return [...this.layawayPlans]; }
    async createLayawayPlan(plan: LayawayPlan): Promise<void> { this.layawayPlans.push(plan); }
    async updateLayawayPlan(id: string, updates: Partial<LayawayPlan>): Promise<void> {
        const idx = this.layawayPlans.findIndex(p => p.id === id);
        if (idx !== -1) this.layawayPlans[idx] = { ...this.layawayPlans[idx], ...updates };
    }

    // Custom Orders
    async getCustomOrders(): Promise<CustomOrder[]> { return [...this.customOrders]; }
    async createCustomOrder(order: CustomOrder): Promise<void> { this.customOrders.push(order); }
    async updateCustomOrder(id: string, updates: Partial<CustomOrder>): Promise<void> {
        const idx = this.customOrders.findIndex(o => o.id === id);
        if (idx !== -1) this.customOrders[idx] = { ...this.customOrders[idx], ...updates };
    }

    // Purchase Orders
    async getPurchaseOrders(): Promise<PurchaseOrder[]> { return [...this.purchaseOrders]; }
    async createPurchaseOrder(order: PurchaseOrder): Promise<void> { this.purchaseOrders.push(order); }
    async updatePurchaseOrder(id: string, updates: Partial<PurchaseOrder>): Promise<void> {
        const idx = this.purchaseOrders.findIndex(o => o.id === id);
        if (idx !== -1) this.purchaseOrders[idx] = { ...this.purchaseOrders[idx], ...updates };
    }

    // Users
    async getUsers(): Promise<User[]> {
        return [...this.users];
    }

    async getUser(id: string): Promise<User | undefined> {
        return this.users.find(u => u.id === id);
    }

    async createUser(user: User): Promise<void> {
        this.users.push(user);
    }

    async updateUser(id: string, updates: Partial<User>): Promise<void> {
        const idx = this.users.findIndex(u => u.id === id);
        if (idx !== -1) this.users[idx] = { ...this.users[idx], ...updates };
    }

    // System
    async createAuditLog(log: AuditLog): Promise<void> {
        this.auditLogs.push(log);
    }

    async clearDatabase(): Promise<void> {
        this.items = [];
        this.sales = [];
        this.payments = [];
        this.customers = [];
        this.suppliers = [];
        this.memos = [];
        this.memoItems = [];
        this.consignments = [];
        this.repairs = [];
        this.supplierInvoices = [];
        this.layawayPlans = [];
        this.customOrders = [];
        this.purchaseOrders = [];
        this.users = [];
        this.auditLogs = [];
    }
}
