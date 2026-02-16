export interface Supplier {
    id: string;
    name: string;
    normalizedName: string;     // Lowercase, trimmed for dedup
    location?: string;          // e.g. "Bangalore"
    taxRate: number;            // Percentage, e.g., 10 for 10%
    margin: number;             // Default profit percentage for this supplier
    currency: string;           // 'INR', 'USD', 'EUR', 'GBP', etc.
    notes?: string;
    contact?: string;
    email?: string;
    phone?: string;
    itemCount?: number;         // Computed: number of items from this supplier
    totalSpent?: number;        // Computed: total INR spent
    pricingRuleId?: string;
}
