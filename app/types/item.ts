// Item Status - matches spreadsheet Column M values
export type ItemStatus = "not sold" | "sold" | "reserved" | "faulty" | "";

// No fixed categories — product types are learned from data via productTaxonomy table

export interface Item {
    id: string;

    // Spreadsheet mapping (Column A → Q)
    slNo?: number;              // Column A - Serial number (may have duplicates)
    vendor: string;             // Column B - Supplier name
    itemDetail: string;         // Column C - Product description
    codeSerialNumber: string;   // Column D - SKU / Code
    weightGrams?: number;       // Weight in grams

    // Batch tracking — for duplicate Sl No items (e.g. 3 items with Sl No 11.0)
    batchId?: string;           // Groups related items, e.g. "BATCH-11.0-202601"
    instanceNumber?: number;    // 1 of 3, 2 of 3, etc. within a batch

    // Pricing chain (Columns E → L)
    priceINR: number;           // Column E - Source price in INR
    exchangeRate: number;       // Rate WHEN item was added (frozen at purchase time)
    exchangeRateSource?: 'import' | 'manual' | 'live';  // How rate was captured
    exchangeRateDate?: string;  // Timestamp when rate was captured
    gbpPrice: number;           // Column F = priceINR / exchangeRate

    profitPercentage: number;   // Column G - Multiplier (1.2 = 120% markup)
    priceAfterProfit: number;   // Column H = gbpPrice + (gbpPrice * profitPercentage)

    expensesGBP: number;        // Column I - Fixed (default £1.50)
    tagPrice: number;           // Column J = priceAfterProfit + expensesGBP

    discountPercentage: number; // Column K - (0.1 = 10%)
    postDiscountPrice: number;  // Column L = tagPrice - (tagPrice * discountPercentage)

    // Sales fields (Columns M → Q)
    status: ItemStatus;         // Column M
    soldPrice?: number;         // Column N - Manual entry when sold
    profitAmount?: number;      // Column O = soldPrice - gbpPrice
    soldDate?: string;          // Timestamp when item was sold

    saleLocation?: string;      // Column P - stall, Openday, in person
    notes?: string;             // Column Q - Free text (raw, original)

    // Structured notes extraction — parsed from raw notes
    reservedFor?: string;       // "kept aside for jyothi" → "jyothi"
    faultReason?: string;       // "faulty- in india" → "in india"
    specialPricingNote?: string; // "raffel price" → "raffel"

    // System fields
    currentLocation: string;    // Vault, Showroom, Workshop
    ownershipType: 'owned' | 'consignment' | 'memo_in';
    supplierId?: string;
    customFields?: Record<string, any>;  // For custom column data

    createdAt?: string;
    updatedAt?: string;
    importedFrom?: string;      // e.g. 'jan2026_stock'
    source?: string;
}

// Exchange rate history — audit trail for rate changes
export interface ExchangeRateHistory {
    id: string;
    rate: number;
    effectiveFrom: string;
    effectiveTo?: string;
    source: 'manual' | 'api' | 'import';
    createdBy?: string;
}

// Sale location — normalized from freetext
export interface SaleLocationEntry {
    id: string;
    name: string;
    normalizedName: string;
    type: 'event' | 'store' | 'online' | 'other';
    usageCount: number;
}

// Custom column definition
export interface CustomColumn {
    id: string;
    name: string;
    type: 'text' | 'number' | 'percentage' | 'date' | 'dropdown' | 'formula' | 'checkbox';
    options?: string[];         // For dropdown type
    formula?: string;           // For formula type, e.g. "=[Weight] * [MetalPrice]"
    showInGrid: boolean;
    showInAddForm: boolean;
    order: number;
    createdAt: string;
}

// Reference data entry (from Reference sheet)
export interface ReferenceData {
    id: string;
    key: string;
    value: number | string;
    description: string;
}

// Import log entry
export interface ImportLog {
    id: string;
    fileName: string;
    importDate: string;
    itemCount: number;
    suppliersSeen: string[];
    status: 'success' | 'partial' | 'failed';
    errorLog?: string[];
}

// Profit percentage context — learned from data
export interface ProfitPercentageContext {
    percentage: number;
    supplierId?: string;
    supplierName?: string;
    productType?: string;
    usageCount: number;
    lastUsed: string;
    confidence: 'high' | 'medium' | 'low';
}

