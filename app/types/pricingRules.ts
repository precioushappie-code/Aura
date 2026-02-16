export type TaxBasis = 'onCost' | 'onCostPlusMargin' | 'onCostPlusCommission' | 'onTotal';
export type MarginBasis = 'onCost' | 'onCostPlusTax' | 'onCostPlusCommission';
export type CommissionBasis = 'onCost' | 'onMargin' | 'onTotal';
export type CommissionType = 'buyer' | 'seller' | 'agent';
export type TransportMethod = 'equal' | 'byWeight' | 'byValue' | 'fixed';
export type CalculationStep = 'tax' | 'margin' | 'commission' | 'transport' | 'currency';

export interface SupplierPricingRule {
    id: string;
    supplierId: string;
    supplierName: string;

    // The ORDER of operations matters
    calculationOrder: CalculationStep[];

    // Tax configuration
    taxBasis: TaxBasis;
    taxRate: number; // percentage
    taxName: string; // 'GST', 'VAT', 'Import Duty'

    // Margin configuration
    marginBasis: MarginBasis;
    marginPercentage: number;

    // Commission configuration
    commissionBasis: CommissionBasis;
    commissionPercentage: number;
    commissionType: CommissionType;

    // Transport/Shipping
    transportMethod: TransportMethod;

    // Custom formulas
    customFormulaEnabled: boolean;
    customFormula?: string;
    customFormulaDescription?: string;

    defaultCurrency: string;

    createdAt: string; // ISO Date
    updatedAt: string; // ISO Date
}
