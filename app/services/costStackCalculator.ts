import { SupplierPricingRule, CalculationStep } from '../types/pricingRules';
import { CostStackBreakdown } from '../types/costStack';
import { getExchangeRate } from './pricingService';

/**
 * Core Pricing Engine - Calculates the full cost stack for an item
 * based on its supplier's pricing rule.
 */
export function calculateCostStack(
    sourcePrice: number,
    sourceCurrency: string,
    targetCurrency: string,
    rule: SupplierPricingRule,
    transportCostConverted: number, // Already converted to target currency
    manualExchangeRate?: number
): CostStackBreakdown {
    const steps: string[] = [];
    let runningTotal = 0;

    // 1. Currency Conversion
    const rate = manualExchangeRate || getExchangeRate(sourceCurrency, targetCurrency);
    const convertedAmount = sourcePrice / rate; // e.g., INR / rate = GBP
    runningTotal = convertedAmount;
    steps.push(`1. Base cost: ${sourceCurrency} ${sourcePrice.toFixed(2)} → ${targetCurrency} ${convertedAmount.toFixed(2)} (rate: ${rate.toFixed(4)})`);

    const currencyConversion = {
        fromCurrency: sourceCurrency,
        toCurrency: targetCurrency,
        rate,
        rateSource: (manualExchangeRate ? 'manual' : 'live') as 'live' | 'manual',
        timestamp: new Date().toISOString(),
        convertedAmount,
    };

    // Initialize accumulators
    let commissionTotal = 0;
    let marginAmount = 0;
    let taxTotal = 0;
    let transportAdded = false;
    let stepNum = 2;

    const commissions: CostStackBreakdown['commissions'] = [];
    const taxes: CostStackBreakdown['taxes'] = [];
    let profitMargin: CostStackBreakdown['profitMargin'] = { percentage: 0, basis: 'onCost', amount: 0 };

    // 2. Apply calculation steps in supplier-specific order
    for (const step of rule.calculationOrder) {
        switch (step) {
            case 'transport': {
                runningTotal += transportCostConverted;
                transportAdded = true;
                steps.push(`${stepNum}. Add transport: +${targetCurrency} ${transportCostConverted.toFixed(2)}`);
                stepNum++;
                break;
            }
            case 'commission': {
                let basis = 0;
                switch (rule.commissionBasis) {
                    case 'onCost': basis = convertedAmount; break;
                    case 'onMargin': basis = marginAmount; break;
                    case 'onTotal': basis = runningTotal; break;
                }
                const commAmt = basis * (rule.commissionPercentage / 100);
                commissionTotal += commAmt;
                runningTotal += commAmt;
                commissions.push({
                    type: `${rule.commissionType} commission`,
                    basis: rule.commissionBasis === 'onTotal' ? 'onTotal' : 'onCost',
                    percentage: rule.commissionPercentage,
                    amount: commAmt,
                });
                steps.push(`${stepNum}. Add ${rule.commissionType} commission (${rule.commissionPercentage}%): +${targetCurrency} ${commAmt.toFixed(2)}`);
                stepNum++;
                break;
            }
            case 'margin': {
                let basis = 0;
                switch (rule.marginBasis) {
                    case 'onCost': basis = convertedAmount; break;
                    case 'onCostPlusTax': basis = convertedAmount + taxTotal; break;
                    case 'onCostPlusCommission': basis = convertedAmount + commissionTotal; break;
                }
                marginAmount = basis * (rule.marginPercentage / 100);
                runningTotal += marginAmount;
                profitMargin = {
                    percentage: rule.marginPercentage,
                    basis: rule.marginBasis === 'onCostPlusCommission' ? 'onCostPlusCommission' : 'onCost',
                    amount: marginAmount,
                };
                steps.push(`${stepNum}. Apply margin (${rule.marginPercentage}%): +${targetCurrency} ${marginAmount.toFixed(2)}`);
                stepNum++;
                break;
            }
            case 'tax': {
                let basis = 0;
                switch (rule.taxBasis) {
                    case 'onCost': basis = convertedAmount; break;
                    case 'onCostPlusMargin': basis = convertedAmount + marginAmount; break;
                    case 'onCostPlusCommission': basis = convertedAmount + commissionTotal; break;
                    case 'onTotal': basis = runningTotal; break;
                }
                const taxAmt = basis * (rule.taxRate / 100);
                taxTotal += taxAmt;
                runningTotal += taxAmt;
                taxes.push({
                    name: rule.taxName,
                    rate: rule.taxRate,
                    basis: rule.taxBasis === 'onCostPlusMargin' ? 'onCostPlusMargin' : rule.taxBasis === 'onTotal' ? 'onTotal' : 'onCost',
                    amount: taxAmt,
                });
                steps.push(`${stepNum}. Add ${rule.taxName} (${rule.taxRate}%): +${targetCurrency} ${taxAmt.toFixed(2)}`);
                stepNum++;
                break;
            }
            case 'currency':
                // Currency conversion is always first, handled above
                break;
        }
    }

    // If transport wasn't in the order, add it at the end
    if (!transportAdded && transportCostConverted > 0) {
        runningTotal += transportCostConverted;
        steps.push(`${stepNum}. Add transport: +${targetCurrency} ${transportCostConverted.toFixed(2)}`);
        stepNum++;
    }

    const subtotal = runningTotal - taxTotal;
    const grandTotal = runningTotal;

    steps.push(`${stepNum}. Final price: ${targetCurrency} ${runningTotal.toFixed(2)}`);

    return {
        sourcePrice,
        sourceCurrency,
        currencyConversion,
        additionalCharges: transportCostConverted > 0 ? [{
            type: 'transport' as const,
            description: 'Shipping/Transport',
            amount: transportCostConverted,
            currency: targetCurrency,
            convertedAmount: transportCostConverted,
        }] : [],
        commissions,
        profitMargin,
        taxes,
        subtotal,
        taxTotal,
        grandTotal,
        discount: { percentage: 0, amount: 0 },
        finalPrice: runningTotal,
        calculationSteps: steps,
    };
}

/**
 * Creates a default pricing rule for a given supplier
 */
export function createDefaultPricingRule(supplierId: string, supplierName: string, currency: string): SupplierPricingRule {
    return {
        id: crypto.randomUUID(),
        supplierId,
        supplierName,
        calculationOrder: ['currency', 'transport', 'commission', 'margin', 'tax'],
        taxBasis: 'onCostPlusMargin',
        taxRate: 20,
        taxName: 'VAT',
        marginBasis: 'onCost',
        marginPercentage: 120,
        commissionBasis: 'onCost',
        commissionPercentage: 0,
        commissionType: 'buyer',
        transportMethod: 'equal',
        customFormulaEnabled: false,
        defaultCurrency: currency,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
    };
}
