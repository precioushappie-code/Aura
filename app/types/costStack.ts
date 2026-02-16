export interface CostStackBreakdown {
    // Source
    sourcePrice: number;
    sourceCurrency: string;

    // Currency conversion
    currencyConversion: {
        fromCurrency: string;
        toCurrency: string; // Default: 'GBP'
        rate: number;
        rateSource: 'live' | 'manual';
        timestamp: string; // ISO Date
        convertedAmount: number;
    };

    // Additional charges itemized
    additionalCharges: {
        type: 'transport' | 'packaging' | 'insurance' | 'customs' | 'other';
        description: string;
        amount: number;
        currency: string;
        convertedAmount: number;
        allocationMethod?: 'equal' | 'byValue' | 'byWeight';
    }[];

    // Commission
    commissions: {
        type: string;
        basis: 'onCost' | 'onSubtotal' | 'onTotal';
        percentage: number;
        amount: number;
    }[];

    // Profit margin
    profitMargin: {
        percentage: number;
        basis: 'onCost' | 'onCostPlusCommission' | 'onTotal';
        amount: number;
    };

    // Taxes
    taxes: {
        name: string;
        rate: number;
        basis: 'onCost' | 'onCostPlusMargin' | 'onTotal';
        amount: number;
    }[];

    // FINAL CALCULATED PRICES
    subtotal: number; // Before tax
    taxTotal: number;
    grandTotal: number; // Before discount

    // Discounts
    discount: {
        percentage: number;
        amount: number;
    };

    finalPrice: number; // Sell price
    recommendedRetailPrice?: number;

    // Audit Human-Readable Steps
    calculationSteps: string[];
}
