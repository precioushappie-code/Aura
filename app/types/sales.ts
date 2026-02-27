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
