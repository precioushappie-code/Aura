export type PurchaseOrderStatus = 'draft' | 'ordered' | 'received' | 'committed' | 'cancelled';
export type AllocationMethod = 'value' | 'weight' | 'quantity' | 'manual';

export interface POItem {
    id: string;
    // Basic Item Data
    code: string;
    description: string;
    vendor: string;

    // Core Costs (from Invoice)
    quantity: number;
    weightGrams: number;
    labourCost: number;     // Making charges
    materialCost: number;   // Gold/Diamond cost
    otherCost: number;      // Stone charges etc.
    rawCost: number;        // Sum of above (Invoice Price)

    // Landed Costs (Allocated)
    allocatedDuty: number;
    allocatedShipping: number;
    allocatedInsurance: number;
    allocatedOther: number;

    // Final
    totalLandedCost: number; // rawCost + allocated
    unitLandedCost: number;  // totalLandedCost / quantity
}

export interface PurchaseOrder {
    id: string;
    supplierId: string;
    supplierName: string;
    invoiceNumber: string;
    invoiceDate: string;
    status: PurchaseOrderStatus;

    // Pricing Context
    currency: string;
    exchangeRate: number;

    // Items
    items: POItem[];

    // Additional "Landed" Costs to be distributed
    additionalCosts: {
        id: string;
        name: string;
        amount: number;
        type: 'duty' | 'shipping' | 'insurance' | 'other';
        allocationMethod: AllocationMethod;
    }[];

    // Totals
    totalItemCost: number;      // Sum of items rawCost
    totalAdditionalCost: number;// Sum of additionalCosts
    totalLandedCost: number;    // Total Value

    createdAt: string;
    updatedAt: string;
    committedAt?: string;
}
