/**
 * AURA Pricing Engine
 * Exact formulas from the user's spreadsheet:
 *
 *   Column F (GBP Price)     = E / Reference!B2         (INR ÷ exchange rate)
 *   Column G (Profit %)      = Variable per product      (1.2, 1.4, 1.65, etc.)
 *   Column H (Price in GBP)  = F + (F × G)              (Base + markup)
 *   Column I (Expenses)      = 1.5                       (fixed per item)
 *   Column J (TAG Price)     = H + I
 *   Column K (Discount %)    = 0.1                       (10% standard)
 *   Column L (Final Price)   = J - (J × K)
 *   Column O (Profit Amount) = N - F                     (Sold - Base GBP)
 */

export interface PricingInput {
    priceINR: number;
    exchangeRate: number;       // Default: 119
    profitPercentage: number;   // Multiplier: 1.2 = 120% markup
    expensesGBP: number;        // Default: 1.50
    discountPercentage: number; // Decimal: 0.1 = 10%
}

export interface PricingOutput {
    gbpPrice: number;           // Column F
    priceAfterProfit: number;   // Column H
    tagPrice: number;           // Column J
    postDiscountPrice: number;  // Column L
}

/**
 * Calculate the full pricing chain from INR cost to post-discount price.
 */
export function calculatePricing(input: PricingInput): PricingOutput {
    const gbpPrice = input.priceINR / input.exchangeRate;
    const priceAfterProfit = gbpPrice + (gbpPrice * input.profitPercentage);
    const tagPrice = priceAfterProfit + input.expensesGBP;
    const postDiscountPrice = tagPrice - (tagPrice * input.discountPercentage);

    return {
        gbpPrice: round2(gbpPrice),
        priceAfterProfit: round2(priceAfterProfit),
        tagPrice: round2(tagPrice),
        postDiscountPrice: round2(postDiscountPrice),
    };
}

/**
 * Calculate profit when an item is sold.
 * Profit = Sold Price - GBP Base Price (Column O = N - F)
 */
export function calculateProfit(soldPrice: number, gbpPrice: number): number {
    return round2((soldPrice || 0) - (gbpPrice || 0));
}

/**
 * Format a profit percentage multiplier for display.
 * 1.2 → "120%", 0.95 → "95%"
 */
export function formatProfitDisplay(multiplier: number): string {
    return `${Math.round((multiplier || 0) * 100)}%`;
}

/**
 * Format currency amount with symbol.
 */
export function formatGBP(amount: number | undefined | null): string {
    return `£${(amount ?? 0).toFixed(2)}`;
}

export function formatINR(amount: number | undefined | null): string {
    return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        maximumFractionDigits: 2,
    }).format(amount ?? 0);
}

/**
 * Defaults from the Reference sheet.
 */
export const DEFAULTS = {
    exchangeRate: 119,          // Reference!B2
    expensesGBP: 1.50,         // Column I — always £1.50
    discountPercentage: 0.1,   // Column K — always 10%
    profitPercentage: 1.2,     // Column G — most common
};

/**
 * Known profit percentages from the spreadsheet, ordered by frequency.
 */
export const KNOWN_PROFIT_PERCENTAGES = [
    { value: 1.2, label: '120%', count: 34 },
    { value: 1.4, label: '140%', count: 12 },
    { value: 1.0, label: '100%', count: 10 },
    { value: 1.35, label: '135%', count: 8 },
    { value: 1.65, label: '165%', count: 6 },
    { value: 1.5, label: '150%', count: 5 },
    { value: 1.25, label: '125%', count: 4 },
    { value: 1.45, label: '145%', count: 3 },
    { value: 0.95, label: '95%', count: 2 },
    { value: 1.8, label: '180%', count: 2 },
];

function round2(n: number): number {
    return Math.round(n * 100) / 100;
}
