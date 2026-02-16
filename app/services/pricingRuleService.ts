import { db } from './db';
import { SupplierPricingRule } from '../types/pricingRules';

export const getPricingRuleForSupplier = async (supplierId: string): Promise<SupplierPricingRule | undefined> => {
    return await db.pricingRules.where('supplierId').equals(supplierId).first();
};

export const savePricingRule = async (rule: SupplierPricingRule): Promise<void> => {
    rule.updatedAt = new Date().toISOString();
    await db.pricingRules.put(rule);
};

export const deletePricingRule = async (id: string): Promise<void> => {
    await db.pricingRules.delete(id);
};

export const getAllPricingRules = async (): Promise<SupplierPricingRule[]> => {
    return await db.pricingRules.toArray();
};
