import { Supplier } from "../types/supplier";

// Mock rates for prototype
const MOCK_RATES: Record<string, number> = {
    USD: 1,
    EUR: 0.92,
    GBP: 0.79,
    INR: 83.12,
    AED: 3.67,
};

// Mock Metal Rates (per gram in USD)
const MOCK_METAL_RATES: Record<string, number> = {
    "Silver 925 (Sterling)": 0.85,
    "Silver 999 (Fine)": 0.95,
    "Silver Antique": 1.20,
    "Gold 24k": 76.5, // Kept as option but Silver is primary
};

export const getExchangeRate = (from: string, to: string = "USD"): number => {
    const fromRate = MOCK_RATES[from] || 1;
    const toRate = MOCK_RATES[to] || 1;
    return toRate / fromRate;
};

export const getMetalRate = (type: string, currency: string = "USD"): number => {
    const baseRate = MOCK_METAL_RATES[type] || 0;
    const exchangeRate = getExchangeRate("USD", currency);
    return baseRate * exchangeRate;
};

export const formatCurrency = (amount: number, currency: string) => {
    return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: currency,
    }).format(amount);
};
