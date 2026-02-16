export interface SupplierInvoice {
    id: string;
    supplierId: string;
    supplierName: string;
    invoiceNumber: string;
    invoiceDate: string; // ISO string
    receivedDate: string; // ISO string
    dueDate: string; // ISO string
    subtotal: number;
    shippingCost: number;
    taxAmount: number;
    otherCharges: number; // insurance, customs, certification
    totalAmount: number;
    currency: string;
    exchangeRate: number;
    convertedTotal: number; // in base currency (GBP)
    status: 'pending' | 'partial' | 'paid' | 'overdue';
    poId?: string; // Link to Purchase Order
    documentUrl?: string;
    notes?: string;
    createdAt: string;
    updatedAt: string;
}

export interface InvoiceLineItem {
    id: string;
    invoiceId: string;
    sku: string;
    description: string;
    quantity: number;
    unitPrice: number;
    total: number;
    processedToInventory: boolean;
    inventoryItemId?: string;
    createdAt: string;
}

export interface Payment {
    id: string;
    type: 'supplier' | 'customer';
    invoiceId?: string; // for supplier payments
    saleId?: string; // for customer payments
    supplierId?: string;
    customerId?: string;
    amount: number;
    paymentDate: string; // ISO string
    paymentMode: 'cash' | 'card' | 'bank' | 'cheque' | 'online' | 'other';
    referenceNumber?: string;
    transactionId?: string;
    bankName?: string;
    cardLast4?: string;
    notes?: string;
    createdAt: string;
}

export interface Customer {
    id: string;
    name: string;
    email?: string;
    phone?: string;
    address?: string;
    membershipId?: string;
    vipStatus: boolean;
    points: number;
    discountEligible: number; // percentage, e.g., 10 for 10%
    totalPurchases: number; // lifetime value
    lastPurchaseDate?: string;
    createdAt: string;
    updatedAt: string;
}

export interface ProductTaxonomy {
    id: string;
    type: 'product_type' | 'category' | 'style' | 'collection' | 'metal' | 'stone_type' | 'stone_shape' | 'purity';
    value: string;
    parentId?: string; // for hierarchical taxonomies
    usageCount: number; // learning system tracks frequency
    lastUsed: string; // ISO string
    createdAt: string;
}

// Additional charge types for invoices
export interface AdditionalCharge {
    id: string;
    invoiceId: string;
    type: 'insurance' | 'customs' | 'certification' | 'packaging' | 'other';
    description: string;
    amount: number;
    currency: string;
}

// Complete Business Operating System (v3)
// ---------------------------------------

// Purchase Orders (BEFORE invoices)
export interface PurchaseOrder {
    id: string;
    poNumber: string;
    supplierId: string;
    supplierName: string;
    orderDate: string;
    expectedDeliveryDate: string;
    actualDeliveryDate?: string;
    items: PurchaseOrderItem[];
    status: 'draft' | 'sent' | 'partial' | 'received' | 'cancelled';
    totalAmount: number;
    currency: string;
    depositPaid: number;
    invoiceId?: string; // Link when invoice received
    notes?: string;
    createdBy: string;
    createdAt: string;
    updatedAt: string;
}

export interface PurchaseOrderItem {
    id: string;
    poId: string;
    description: string;
    specification?: string;
    quantity: number;
    receivedQuantity: number;
    unitPrice: number;
    total: number;
    notes?: string;
}

// Consignment (supplier-owned stock)
export interface ConsignmentItem {
    id: string;
    supplierId: string;
    supplierName: string;
    itemSku: string;
    consignmentDate: string;
    expiryDate: string;
    commissionRate: number; // % to supplier when sold
    supplierCost: number; // What supplier values it at
    status: 'active' | 'sold' | 'returned' | 'expired';
    soldDate?: string;
    saleId?: string;
    soldPrice?: number;
    commissionAmount?: number;
    settlementStatus: 'pending' | 'paid';
    settlementDate?: string;
    paymentId?: string;
    notes?: string;
    createdAt: string;
}

// Memo (customer try-before-buy)
export interface MemoItem {
    id: string;
    memoNumber: string;
    customerId: string;
    customerName: string;
    itemSku: string;
    itemDescription: string;
    itemValue: number; // For insurance/tracking
    memoDate: string;
    returnByDate: string;
    actualReturnDate?: string;
    status: 'out' | 'returned' | 'overdue' | 'converted_to_sale';
    saleId?: string;
    deposit?: number; // Security deposit
    notes?: string;
    createdBy: string;
    createdAt: string;
}

// Repair Jobs (workshop workflow)
export interface RepairJob {
    id: string;
    jobNumber: string;
    customerId: string;
    customerName: string;
    customerPhone: string;
    receivedDate: string;
    promiseDate: string;
    completedDate?: string;
    deliveredDate?: string;
    itemSku?: string; // Optional SKU if it's an existing item
    itemDescription: string;
    issueDescription: string;
    repairActions: string;
    estimatedCost: number;
    actualCost: number;
    quotedPrice: number;
    finalPrice: number;
    depositPaid: number;
    balanceDue: number;
    status: 'received' | 'estimated' | 'approved' | 'in_progress' | 'completed' | 'ready' | 'delivered' | 'cancelled';
    priority: 'standard' | 'urgent' | 'rush';
    receiptImages: string[]; // Photos on arrival
    completedImages: string[]; // Photos after repair
    notes: RepairNote[];
    createdBy: string;
    assignedTo?: string;
    createdAt: string;
    updatedAt: string;
}

export interface RepairNote {
    timestamp: string;
    userId: string;
    userName: string;
    note: string;
}

// Custom Orders (made-to-order)
export interface CustomOrder {
    id: string;
    orderNumber: string;
    customerId: string;
    customerName: string;
    orderDate: string;
    designReference?: string;
    designImage?: string;
    customerProvidedImage?: string;
    metalType: string; // Gold, Silver, Platinum
    metalPurity: string; // 22K, 18K, 925, etc.
    estimatedMetalWeight: number;
    actualMetalWeight?: number;
    stones: CustomOrderStone[];
    designComplexity: 'simple' | 'medium' | 'complex';
    estimatedPrice: number;
    finalPrice?: number;
    depositPercentage: number;
    depositAmount: number;
    balanceDue: number;
    status: 'design' | 'approval' | 'material_sourcing' | 'casting' | 'setting' | 'finishing' | 'completed' | 'delivered' | 'cancelled';
    expectedCompletionDate?: string;
    actualCompletionDate?: string;
    deliveredDate?: string;
    progressImages: string[];
    notes: CustomOrderNote[];
    materialCost: number;
    laborCost: number;
    createdBy: string;
    assignedTo?: string;
    createdAt: string;
    updatedAt: string;
}

export interface CustomOrderStone {
    type: string;
    shape: string;
    weight: number; // carats
    quantity: number;
    quality: string;
    estimatedCost: number;
    actualCost?: number;
}

export interface CustomOrderNote {
    timestamp: string;
    userId: string;
    userName: string;
    note: string;
    stage: string; // Which stage of work
}

// User Management & Permissions
export interface User {
    id: string;
    email: string;
    name: string;
    role: 'admin' | 'manager' | 'purchasing' | 'sales' | 'workshop' | 'accountant' | 'viewer';
    permissions: UserPermissions;
    isActive: boolean;
    lastLogin?: string;
    createdAt: string;
    updatedAt: string;
}

export interface UserPermissions {
    // Inventory
    canEditCosts: boolean;
    canViewCosts: boolean;
    canDeleteInventory: boolean;
    canBulkImport: boolean;

    // Sales
    canProcessSales: boolean;
    canApproveDiscounts: boolean;
    maxDiscountPercentage: number;
    canProcessRefunds: boolean;
    canVoidTransactions: boolean;

    // Purchasing
    canCreatePO: boolean;
    canApprovePO: boolean;
    canReceiveGoods: boolean;
    canProcessInvoices: boolean;
    canMakePayments: boolean;

    // Customers
    canManageCustomers: boolean;
    canViewCustomerDebt: boolean;
    canApproveLayaway: boolean;

    // Workshop
    canManageRepairs: boolean;
    canManageCustomOrders: boolean;
    canUpdateJobStatus: boolean;

    // Reports
    canViewFinancialReports: boolean;
    canViewSupplierPerformance: boolean;
    canViewProfitMargins: boolean;
    canExportData: boolean;

    // Admin
    canManageUsers: boolean;
    canManageSettings: boolean;
    canViewAuditLog: boolean;
    canBackupData: boolean;
}

// Audit Log (who did what)
export interface AuditLog {
    id: string;
    userId: string;
    userName: string;
    userRole: string;
    action: 'create' | 'update' | 'delete' | 'view' | 'approve' | 'reject' | 'payment' | 'refund' | 'void';
    entityType: 'supplier' | 'invoice' | 'po' | 'item' | 'sale' | 'customer' | 'payment' | 'user' | 'repair' | 'custom_order' | 'consignment' | 'memo';
    entityId: string;
    entityDescription: string;
    changes: any; // JSON diff of what changed
    ipAddress?: string;
    timestamp: string;
}

// Layaway Plans (customer payment plans)
export interface LayawayPlan {
    id: string;
    planNumber: string;
    customerId: string;
    customerName: string;
    itemSku: string;
    itemDescription: string;
    totalPrice: number;
    downPayment: number;
    paymentSchedule: LayawayPayment[];
    status: 'active' | 'completed' | 'defaulted' | 'cancelled';
    startDate: string;
    expectedEndDate: string;
    actualEndDate?: string;
    notes?: string;
    createdBy: string;
    createdAt: string;
}

export interface LayawayPayment {
    id: string;
    dueDate: string;
    amount: number;
    paidDate?: string;
    paidAmount?: number;
    paymentId?: string;
    status: 'pending' | 'paid' | 'overdue';
}

// System Settings
export interface SystemSettings {
    id: string;

    // Business Info
    businessName: string;
    businessLogo?: string;
    taxId?: string;

    // Inventory Valuation
    valuationMethod: 'fifo' | 'lifo' | 'weighted_average' | 'specific_identification';
    metalValuation: 'daily_market_price' | 'purchase_cost';
    reportingBasis: 'cost' | 'market' | 'lower_of_cost_or_market';

    // Currency
    baseCurrency: string;
    enableMultiCurrency: boolean;
    trackCurrencyGainLoss: boolean;

    // Defaults
    defaultMarginPercentage: number;
    defaultTaxRate: number;
    defaultPOExpiryDays: number;
    defaultMemoReturnDays: number;
    defaultLayawayDownPaymentPercentage: number;

    // Notifications
    enableLowStockAlerts: boolean;
    lowStockThreshold: number;
    enableOverduePaymentAlerts: boolean;
    enableConsignmentExpiryAlerts: boolean;

    // Features
    enableConsignmentTracking: boolean;
    enableMemoTracking: boolean;
    enableRepairJobs: boolean;
    enableCustomOrders: boolean;
    enableLayawayPlans: boolean;

    // Backup
    autoBackupEnabled: boolean;
    backupFrequency: 'daily' | 'weekly';
    backupLocation: 'download' | 'cloud';

    updatedAt: string;
    updatedBy: string;
}

// Inventory Movement Tracking
export interface InventoryMovement {
    id: string;
    itemSku: string;
    fromLocation: string; // Vault, Showroom, Workshop, Customer, Supplier, Sold
    toLocation: string;
    quantity: number;
    movementDate: string;
    movementType: 'transfer' | 'sale' | 'return' | 'repair' | 'memo' | 'consignment' | 'adjustment' | 'new_stock';
    referenceId?: string; // Sale ID, Memo ID, Repair ID, PO ID, etc.
    referenceType?: string; // 'sale', 'memo', 'repair', 'po'
    movedBy: string;
    movedByName: string;
    notes?: string;
    timestamp: string;
}

// Supplier Contract Management
export interface SupplierContract {
    id: string;
    supplierId: string;
    supplierName: string;
    contractNumber: string;
    contractName: string;
    effectiveDate: string;
    expiryDate: string;
    status: 'draft' | 'active' | 'expired' | 'terminated' | 'under_review';
    terms: string;

    // Pricing rules snapshot at time of contract
    pricingRulesSnapshot: any; // Copy of SupplierPricingRule

    // Commercial terms
    volumeDiscounts: {
        annualSpendThreshold: number;
        discountPercentage: number;
    }[];

    paymentTerms: string; // "Net 30", "Net 60", etc.
    minimumOrderValue?: number;
    returnPolicy: string;
    warrantyTerms: string;

    // Documentation
    documentUrl?: string; // Scanned contract PDF

    // Approval
    negotiatedBy: string;
    approvedBy: string;
    approvalDate?: string;

    createdAt: string;
    updatedAt: string;
}

// Reorder Intelligence
export interface ReorderSuggestion {
    id: string;
    generatedAt: string;

    // Product identification
    productType: string;
    category: string;
    metalType?: string;

    // Sales velocity
    salesLast30Days: number;
    salesLast90Days: number;
    averageDailySales: number;
    seasonalTrend: number; // Multiplier (1.0 = normal, 1.5 = high season)

    // Current stock
    currentStock: number;
    stockOnHand: number;
    stockOnOrder: number; // Incoming from PO
    stockConsignment: number; // Available consignment
    effectiveStock: number; // Total available

    // Supplier analysis
    preferredSupplier: {
        id: string;
        name: string;
        averageLeadTimeDays: number;
        reliabilityScore: number; // 0-100
        lastOrderDate?: string;
        averageMargin: number;
    };
    alternativeSuppliers: {
        id: string;
        name: string;
        priceDifference: number; // % vs preferred
        reliability: number;
    }[];

    // Recommendation
    reorderPoint: number; // When stock hits this, reorder
    reorderQuantity: number;
    urgency: 'critical' | 'high' | 'medium' | 'low';
    suggestedOrderDate: string;
    suggestedDeliveryDate: string;
    estimatedStockoutDate?: string; // When stock will hit 0

    confidence: 'high' | 'medium' | 'low';
    reason: string; // Human-readable explanation

    dismissed: boolean;
    dismissedBy?: string;
    dismissedAt?: string;
}

// Cash Flow Forecast
export interface CashFlowForecast {
    id: string;
    generatedAt: string;
    forecastPeriod: 'weekly' | 'monthly' | 'quarterly';
    startDate: string;
    endDate: string;

    openingBalance: number;

    // Projected outflows (what you'll pay)
    supplierPayments: {
        invoiceId: string;
        supplierId: string;
        supplierName: string;
        dueDate: string;
        amount: number;
        status: 'confirmed' | 'estimated';
        confidence: 'high' | 'medium' | 'low';
    }[];

    otherOutflows: {
        description: string;
        dueDate: string;
        amount: number;
        category: 'rent' | 'salaries' | 'utilities' | 'other';
    }[];

    totalOutflows: number;

    // Projected inflows (what you'll receive)
    customerReceipts: {
        referenceId: string;
        customerId?: string;
        customerName: string;
        expectedDate: string;
        amount: number;
        source: 'layaway' | 'repair' | 'custom_order' | 'projected_sale';
        confidence: 'high' | 'medium' | 'low';
    }[];

    totalInflows: number;

    // Net position
    closingBalance: number;
    netCashFlow: number;

    // Analysis
    bufferDays: number; // Days of operating expenses covered
    cashRiskLevel: 'healthy' | 'caution' | 'critical';

    // Recommendations
    recommendations: string[];
}
