import { Item } from '../../types/item';
import { SaleTransaction } from '../../types/sales';
import { Customer, ConsignmentItem, RepairJob, User, AuditLog, Payment, MemoItem, SupplierInvoice, LayawayPlan, CustomOrder, PurchaseOrder } from '../../types/invoice';
import { Supplier } from '../../types/supplier';
import { MemoTransaction } from '../../types/memo';

export interface DatabaseAdapter {
    // Inventory
    getItems(): Promise<Item[]>;
    getItem(id: string): Promise<Item | undefined>;
    createItem(item: Item): Promise<void>;
    updateItem(id: string, updates: Partial<Item>): Promise<void>;

    // Sales
    recordSale(transaction: SaleTransaction): Promise<void>;
    getSales(): Promise<SaleTransaction[]>;
    createPayment(payment: Payment): Promise<void>;
    getPayments(): Promise<Payment[]>;

    // Customers
    getCustomers(): Promise<Customer[]>;
    createCustomer(customer: Customer): Promise<void>;

    // Suppliers
    getSuppliers(): Promise<Supplier[]>;
    getSupplier(id: string): Promise<Supplier | undefined>;
    createSupplier(supplier: Supplier): Promise<void>;
    updateSupplier(id: string, updates: Partial<Supplier>): Promise<void>;

    // Memos
    getMemos(): Promise<MemoTransaction[]>;
    createMemo(memo: MemoTransaction): Promise<void>;
    updateMemo(id: string, updates: Partial<MemoTransaction>): Promise<void>;
    getMemoItems(): Promise<MemoItem[]>;
    updateMemoItem(id: string, updates: Partial<MemoItem>): Promise<void>;

    // Consignments
    getConsignmentItems(): Promise<ConsignmentItem[]>;
    createConsignmentItem(item: ConsignmentItem): Promise<void>;
    updateConsignmentItem(id: string, updates: Partial<ConsignmentItem>): Promise<void>;

    // Repairs
    getRepairJobs(): Promise<RepairJob[]>;

    createRepairJob(job: RepairJob): Promise<void>;
    updateRepairJob(id: string, updates: Partial<RepairJob>): Promise<void>;

    // Supplier Invoices
    getSupplierInvoices(): Promise<SupplierInvoice[]>;
    createSupplierInvoice(invoice: SupplierInvoice): Promise<void>;
    updateSupplierInvoice(id: string, updates: Partial<SupplierInvoice>): Promise<void>;

    // Layaways
    getLayawayPlans(): Promise<LayawayPlan[]>;
    createLayawayPlan(plan: LayawayPlan): Promise<void>;
    updateLayawayPlan(id: string, updates: Partial<LayawayPlan>): Promise<void>;

    // Custom Orders
    getCustomOrders(): Promise<CustomOrder[]>;
    createCustomOrder(order: CustomOrder): Promise<void>;
    updateCustomOrder(id: string, updates: Partial<CustomOrder>): Promise<void>;

    // Purchase Orders
    getPurchaseOrders(): Promise<PurchaseOrder[]>;
    createPurchaseOrder(order: PurchaseOrder): Promise<void>;
    updatePurchaseOrder(id: string, updates: Partial<PurchaseOrder>): Promise<void>;

    // Admin & Auth
    getUsers(): Promise<User[]>;
    getUser(id: string): Promise<User | undefined>;
    createUser(user: User): Promise<void>;
    updateUser(id: string, updates: Partial<User>): Promise<void>;

    // System
    createAuditLog(log: AuditLog): Promise<void>;
    clearDatabase(): Promise<void>; // For testing only
}
