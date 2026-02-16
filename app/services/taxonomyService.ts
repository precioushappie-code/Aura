/**
 * AURA Taxonomy Service
 *
 * Learning engine that extracts patterns from existing inventory data:
 * - Vendor names with item counts
 * - Product types (from itemDetail) with frequency
 * - Profit percentages with supplier + product context
 * - Sale locations with normalization
 */

import { db } from './db';
import { Item, ProfitPercentageContext, SaleLocationEntry } from '../types/item';

// ── Vendor Intelligence ─────────────────────────────────────────

export interface VendorSuggestion {
    name: string;
    normalizedName: string;
    itemCount: number;
    avgProfit: number;
    topProducts: string[];
}

export async function getVendorSuggestions(): Promise<VendorSuggestion[]> {
    const items = await db.items.toArray();
    const vendorMap = new Map<string, Item[]>();

    for (const item of items) {
        const key = item.vendor.toLowerCase().trim();
        if (!key) continue;
        if (!vendorMap.has(key)) vendorMap.set(key, []);
        vendorMap.get(key)!.push(item);
    }

    return Array.from(vendorMap.entries())
        .map(([key, items]) => {
            const productCounts = new Map<string, number>();
            let totalProfit = 0;
            for (const item of items) {
                const pd = item.itemDetail?.toLowerCase().trim() || '';
                productCounts.set(pd, (productCounts.get(pd) || 0) + 1);
                totalProfit += item.profitPercentage || 0;
            }

            // Top 3 products by frequency
            const topProducts = [...productCounts.entries()]
                .sort((a, b) => b[1] - a[1])
                .slice(0, 3)
                .map(([name]) => name);

            return {
                name: items[0].vendor,
                normalizedName: key,
                itemCount: items.length,
                avgProfit: totalProfit / items.length,
                topProducts,
            };
        })
        .sort((a, b) => b.itemCount - a.itemCount);
}

// ── Product Type Intelligence ───────────────────────────────────

export interface ProductTypeSuggestion {
    name: string;
    normalizedName: string;
    itemCount: number;
    vendors: string[];
    avgProfitPercentage: number;
}

export async function getProductTypeSuggestions(): Promise<ProductTypeSuggestion[]> {
    const items = await db.items.toArray();
    const productMap = new Map<string, Item[]>();

    for (const item of items) {
        const key = item.itemDetail?.toLowerCase().trim() || '';
        if (!key) continue;
        if (!productMap.has(key)) productMap.set(key, []);
        productMap.get(key)!.push(item);
    }

    return Array.from(productMap.entries())
        .map(([key, items]) => {
            const vendorSet = new Set(items.map(i => i.vendor));
            let totalProfit = 0;
            for (const item of items) totalProfit += item.profitPercentage || 0;

            return {
                name: items[0].itemDetail,
                normalizedName: key,
                itemCount: items.length,
                vendors: [...vendorSet],
                avgProfitPercentage: totalProfit / items.length,
            };
        })
        .sort((a, b) => b.itemCount - a.itemCount);
}

// ── Profit Percentage Intelligence ──────────────────────────────

export async function getProfitContexts(): Promise<ProfitPercentageContext[]> {
    const items = await db.items.toArray();
    const contextMap = new Map<string, {
        percentage: number;
        vendor: string;
        product: string;
        count: number;
        lastUsed: string;
    }>();

    for (const item of items) {
        const key = `${item.profitPercentage}-${item.vendor.toLowerCase()}-${item.itemDetail?.toLowerCase()}`;
        if (!contextMap.has(key)) {
            contextMap.set(key, {
                percentage: item.profitPercentage,
                vendor: item.vendor,
                product: item.itemDetail,
                count: 0,
                lastUsed: item.createdAt || new Date().toISOString(),
            });
        }
        const ctx = contextMap.get(key)!;
        ctx.count++;
        if (item.createdAt && item.createdAt > ctx.lastUsed) {
            ctx.lastUsed = item.createdAt;
        }
    }

    return Array.from(contextMap.values())
        .map(ctx => ({
            percentage: ctx.percentage,
            supplierName: ctx.vendor,
            productType: ctx.product,
            usageCount: ctx.count,
            lastUsed: ctx.lastUsed,
            confidence: (ctx.count >= 10 ? 'high' : ctx.count >= 3 ? 'medium' : 'low') as 'high' | 'medium' | 'low',
        }))
        .sort((a, b) => b.usageCount - a.usageCount);
}

/**
 * Get profit suggestions for a specific vendor + product combination.
 * Returns the most-used percentage first, with context.
 */
export async function suggestProfitPercentage(
    vendor?: string,
    productType?: string,
): Promise<{ percentage: number; label: string; count: number; confidence: string }[]> {
    const items = await db.items.toArray();
    const profitCounts = new Map<number, number>();

    // Filter by vendor and/or product type if provided
    const filtered = items.filter(item => {
        if (vendor && item.vendor.toLowerCase() !== vendor.toLowerCase()) return false;
        if (productType && item.itemDetail?.toLowerCase() !== productType.toLowerCase()) return false;
        return true;
    });

    for (const item of filtered) {
        const p = item.profitPercentage;
        profitCounts.set(p, (profitCounts.get(p) || 0) + 1);
    }

    return [...profitCounts.entries()]
        .sort((a, b) => b[1] - a[1])
        .map(([pct, count]) => ({
            percentage: pct,
            label: `${Math.round(pct * 100)}%`,
            count,
            confidence: count >= 10 ? 'high' : count >= 3 ? 'medium' : 'low',
        }));
}

// ── Sale Location Intelligence ──────────────────────────────────

const LOCATION_NORMALIZATION: Record<string, { normalized: string; type: SaleLocationEntry['type'] }> = {
    'stall': { normalized: 'Stall', type: 'event' },
    'openday': { normalized: 'Open Day', type: 'event' },
    'open day': { normalized: 'Open Day', type: 'event' },
    'in person': { normalized: 'In Person', type: 'store' },
    'online': { normalized: 'Online', type: 'online' },
    'wedding': { normalized: 'Wedding Expo', type: 'event' },
};

export async function getSaleLocationSuggestions(): Promise<SaleLocationEntry[]> {
    const items = await db.items.toArray();
    const locationMap = new Map<string, number>();

    for (const item of items) {
        const loc = item.saleLocation?.toLowerCase().trim();
        if (!loc) continue;
        locationMap.set(loc, (locationMap.get(loc) || 0) + 1);
    }

    return [...locationMap.entries()].map(([raw, count]) => {
        const norm = LOCATION_NORMALIZATION[raw];
        return {
            id: crypto.randomUUID(),
            name: raw,
            normalizedName: norm?.normalized || raw.charAt(0).toUpperCase() + raw.slice(1),
            type: norm?.type || 'other',
            usageCount: count,
        };
    }).sort((a, b) => b.usageCount - a.usageCount);
}

// ── Vendor Name Normalization ───────────────────────────────────

/**
 * Detect potential duplicate vendor names that should be merged.
 * e.g. "Naukar Jewllers" vs "Naukar Jewllers, Bangalore"
 */
export async function detectVendorDuplicates(): Promise<{ name1: string; name2: string; similarity: number }[]> {
    const vendors = await getVendorSuggestions();
    const duplicates: { name1: string; name2: string; similarity: number }[] = [];

    for (let i = 0; i < vendors.length; i++) {
        for (let j = i + 1; j < vendors.length; j++) {
            const a = vendors[i].normalizedName;
            const b = vendors[j].normalizedName;

            // Simple containment check
            if (a.includes(b) || b.includes(a)) {
                duplicates.push({
                    name1: vendors[i].name,
                    name2: vendors[j].name,
                    similarity: 0.9,
                });
            }
            // Levenshtein-ish: first 5 chars match
            else if (a.length >= 5 && b.length >= 5 && a.slice(0, 5) === b.slice(0, 5)) {
                duplicates.push({
                    name1: vendors[i].name,
                    name2: vendors[j].name,
                    similarity: 0.7,
                });
            }
        }
    }

    return duplicates.sort((a, b) => b.similarity - a.similarity);
}
