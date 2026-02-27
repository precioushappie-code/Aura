import Dexie, { Table } from 'dexie';
import { Supplier } from '../types/supplier';
import {
    Item, CustomColumn, ReferenceData, ImportLog,
    ExchangeRateHistory, SaleLocationEntry, ProfitPercentageContext
} from '../types/item';
import { MemoTransaction } from '../types/memo';
import { CostHistory } from '../types/audit';
import { SupplierPricingRule } from '../types/pricingRules';

import {
    CustomOrder, Customer, LayawayPlan, ReorderSuggestion, CashFlowForecast, MemoItem,
    RepairJob, SupplierInvoice, InvoiceLineItem, InventoryMovement,
    PurchaseOrder, PurchaseOrderItem, SupplierContract, ConsignmentItem,
    User, AuditLog, AdditionalCharge, Payment
} from '../types/invoice';

// Sale Transaction — records each completed sale
export interface SaleTransaction {
    id: string;
    itemId: string;
    itemCode: string;           // codeSerialNumber at time of sale
    itemDetail: string;         // itemDetail at time of sale
    vendor: string;
    soldDate: string;
    soldPrice: number;
    gbpCost: number;            // gbpPrice at time of sale
    profitAmount: number;       // soldPrice - gbpCost
    saleLocation?: string;      // stall, Openday, in person
    customerName?: string;
    paymentMode?: string;       // Cash, Card, Split
    discountGiven?: number;     // Discount applied at sale time (separate from item discount)
    notes?: string;
}

// Legacy types kept for backward compatibility
interface LegacyRecord { [key: string]: any; }

// Import Templates (Smart Mapping)
export interface ImportTemplate {
    id: string;
    supplierId: string;
    templateName: string;
    columnMapping: Record<string, string>; // systemField -> fileHeader
    customFormulas: Record<string, string>; // systemField -> formula (e.g. "{{Weight}} * {{Rate}}")
    createdAt: string;
    updatedAt: string;
}

export class AuraDatabase extends Dexie {
    // Core tables
    suppliers!: Table<Supplier>;
    items!: Table<Item>;
    sales!: Table<SaleTransaction>;

    // Product taxonomy — learned from data
    productTaxonomy!: Table<LegacyRecord>;

    // v4 additions
    customColumns!: Table<CustomColumn>;
    referenceData!: Table<ReferenceData>;
    imports!: Table<ImportLog>;

    // v5 additions — data integrity
    exchangeRateHistory!: Table<ExchangeRateHistory>;
    saleLocations!: Table<SaleLocationEntry>;
    profitContexts!: Table<ProfitPercentageContext & { id: string }>;
    memos!: Table<MemoTransaction>;

    // Legacy tables — kept for backward compat with existing service files
    pricingRules!: Table<SupplierPricingRule>;
    auditHistory!: Table<CostHistory>;
    supplierInvoices!: Table<SupplierInvoice>;
    invoiceLineItems!: Table<InvoiceLineItem>;
    payments!: Table<Payment>;
    customers!: Table<Customer>;
    additionalCharges!: Table<AdditionalCharge>;
    purchaseOrders!: Table<PurchaseOrder>;
    purchaseOrderItems!: Table<PurchaseOrderItem>;
    supplierContracts!: Table<SupplierContract>;
    consignmentItems!: Table<ConsignmentItem>;
    memoItems!: Table<MemoItem>;
    inventoryMovements!: Table<InventoryMovement>;
    repairJobs!: Table<RepairJob>;
    customOrders!: Table<CustomOrder>;
    layawayPlans!: Table<LayawayPlan>;
    reorderSuggestions!: Table<ReorderSuggestion>;
    cashFlowForecasts!: Table<CashFlowForecast>;
    users!: Table<User>;
    auditLog!: Table<AuditLog>;

    // v7 documents
    documents!: Table<LegacyRecord>;

    // v8 smart templates
    importTemplates!: Table<ImportTemplate>;

    constructor() {
        super('AuraDB');

        // Version 4: Spreadsheet-first schema (preserved for migration)
        this.version(4).stores({
            suppliers: 'id, name, normalizedName',
            items: 'id, codeSerialNumber, status, vendor, currentLocation, ownershipType, supplierId',
            sales: 'id, itemId, itemCode, soldDate, vendor, saleLocation',
            productTaxonomy: 'id, type, value, usageCount, lastUsed',
            customColumns: 'id, name, type, order',
            referenceData: 'id, key',
            imports: 'id, fileName, importDate, status',
            pricingRules: 'id, supplierId',
            auditHistory: 'id, itemSku, changeType, changedAt',
            supplierInvoices: 'id, supplierId, invoiceNumber, status',
            invoiceLineItems: 'id, invoiceId',
            payments: 'id, type, invoiceId, saleId',
            customers: 'id, name, email, phone',
            additionalCharges: 'id, invoiceId, type',
            purchaseOrders: 'id, poNumber, supplierId, status',
            purchaseOrderItems: 'id, poId',
            supplierContracts: 'id, supplierId, contractNumber, status',
            consignmentItems: 'id, supplierId, itemSku, status',
            memoItems: 'id, customerId, itemSku, status',
            inventoryMovements: 'id, itemSku, movementDate',
            repairJobs: 'id, jobNumber, customerId, status',
            customOrders: 'id, orderNumber, customerId, status',
            layawayPlans: 'id, planNumber, customerId, itemSku, status',
            reorderSuggestions: 'id, productType, urgency',
            cashFlowForecasts: 'id, forecastPeriod',
            users: 'id, email, role, isActive',
            auditLog: 'id, userId, entityType, entityId, action, timestamp',
        });

        // Version 5: Data integrity — batch tracking, rate history, normalization
        this.version(5).stores({
            // Enhanced items index: batchId for grouping, slNo for sorting
            items: 'id, codeSerialNumber, status, vendor, currentLocation, ownershipType, supplierId, batchId, slNo',

            // New tables
            exchangeRateHistory: 'id, effectiveFrom, source',
            saleLocations: 'id, name, normalizedName, type',
            profitContexts: 'id, percentage, supplierId, productType',
        });

        // Version 6: Memos
        this.version(6).stores({
            memos: 'id, type, partnerId, status, expiryDate',
        });

        // Version 7: Documents
        this.version(7).stores({
            documents: 'id, name, type, size, uploadedAt, relatedEntityId'
        });

        // Version 8: Smart Templates
        this.version(8).stores({
            importTemplates: 'id, supplierId, templateName'
        });
    }
}

export const db = new AuraDatabase();
