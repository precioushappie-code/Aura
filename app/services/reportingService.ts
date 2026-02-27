import { getDatabase } from './database/factory';
import { CashFlowForecast, SupplierInvoice, Payment, LayawayPlan, RepairJob, CustomOrder, ReorderSuggestion } from '../types/invoice';
import { addDays } from 'date-fns';
import { Item } from '../types/item';

export async function generateCashFlowForecast(
    startDate: Date = new Date(),
    periodDays: number = 30
): Promise<CashFlowForecast> {
    const db = getDatabase();
    const endDate = addDays(startDate, periodDays);
    const startDateISO = startDate.toISOString();
    const endDateISO = endDate.toISOString();

    // 1. Get Opening Balance
    const allPayments = await db.getPayments();
    const openingBalance = allPayments.reduce((acc, p) => {
        return p.type === 'customer' ? acc + p.amount : acc - p.amount;
    }, 0);

    // 2. Projected Outflows (Supplier Payments)
    const allInvoices = await db.getSupplierInvoices();
    const pendingInvoices = allInvoices.filter(inv => ['pending', 'partial'].includes(inv.status));

    const projectedOutflows: CashFlowForecast['supplierPayments'] = pendingInvoices
        .filter(inv => inv.dueDate >= startDateISO && inv.dueDate <= endDateISO)
        .map(inv => ({
            invoiceId: inv.id,
            supplierId: inv.supplierId,
            supplierName: inv.supplierName,
            dueDate: inv.dueDate,
            amount: inv.convertedTotal,
            status: 'confirmed',
            confidence: 'high'
        }));

    // 3. Projected Inflows
    const projectedInflows: CashFlowForecast['customerReceipts'] = [];

    // 3.1 Layaways
    const allLayaways = await db.getLayawayPlans();
    const activeLayaways = allLayaways.filter(p => p.status === 'active');
    activeLayaways.forEach(plan => {
        plan.paymentSchedule.forEach(payment => {
            if (payment.status === 'pending' && payment.dueDate >= startDateISO && payment.dueDate <= endDateISO) {
                projectedInflows.push({
                    referenceId: plan.id,
                    customerId: plan.customerId,
                    customerName: plan.customerName,
                    expectedDate: payment.dueDate,
                    amount: payment.amount,
                    source: 'layaway',
                    confidence: 'high'
                });
            }
        });
    });

    // 3.2 Repairs
    const allRepairs = await db.getRepairJobs();
    const pendingRepairs = allRepairs.filter(r => ['received', 'estimated', 'approved', 'in_progress', 'completed', 'ready'].includes(r.status));

    pendingRepairs.forEach(repair => {
        if (repair.promiseDate >= startDateISO && repair.promiseDate <= endDateISO && repair.balanceDue > 0) {
            projectedInflows.push({
                referenceId: repair.id,
                customerId: repair.customerId,
                customerName: repair.customerName,
                expectedDate: repair.promiseDate,
                amount: repair.balanceDue,
                source: 'repair',
                confidence: 'medium'
            });
        }
    });

    // 3.3 Custom Orders
    const allCustomOrders = await db.getCustomOrders();
    const pendingCustomOrders = allCustomOrders.filter(o => !['delivered', 'cancelled', 'completed'].includes(o.status));

    pendingCustomOrders.forEach(order => {
        if (order.expectedCompletionDate &&
            order.expectedCompletionDate >= startDateISO &&
            order.expectedCompletionDate <= endDateISO &&
            order.balanceDue > 0) {
            projectedInflows.push({
                referenceId: order.id,
                customerId: order.customerId,
                customerName: order.customerName,
                expectedDate: order.expectedCompletionDate,
                amount: order.balanceDue,
                source: 'custom_order',
                confidence: 'medium'
            });
        }
    });

    // 4. Totals
    const totalOutflows = projectedOutflows.reduce((sum, o) => sum + o.amount, 0);
    const totalInflows = projectedInflows.reduce((sum, i) => sum + i.amount, 0);
    const netCashFlow = totalInflows - totalOutflows;
    const closingBalance = openingBalance + netCashFlow;

    // 5. Risk Analysis
    const avgDailyOutflow = totalOutflows / periodDays || 1;
    const bufferDays = closingBalance / avgDailyOutflow;

    let cashRiskLevel: CashFlowForecast['cashRiskLevel'] = 'healthy';
    if (bufferDays < 7) cashRiskLevel = 'critical';
    else if (bufferDays < 15) cashRiskLevel = 'caution';

    const recommendations: string[] = [];
    if (cashRiskLevel === 'critical') {
        recommendations.push('Immediate action required: Delay non-essential supplier payments.');
        recommendations.push('Follow up on overdue layaway payments.');
    } else if (cashRiskLevel === 'caution') {
        recommendations.push('Consider offering early payment incentives to layaway customers.');
    }

    return {
        id: crypto.randomUUID(),
        generatedAt: new Date().toISOString(),
        forecastPeriod: periodDays === 30 ? 'monthly' : (periodDays === 90 ? 'quarterly' : 'weekly'),
        startDate: startDateISO,
        endDate: endDateISO,
        openingBalance,
        supplierPayments: projectedOutflows,
        otherOutflows: [],
        totalOutflows,
        customerReceipts: projectedInflows,
        totalInflows,
        closingBalance,
        netCashFlow,
        bufferDays,
        cashRiskLevel,
        recommendations
    };
}

export async function getSupplierPerformance() {
    const db = getDatabase();
    const [suppliers, items, invoices, pos] = await Promise.all([
        db.getSuppliers(),
        db.getItems(),
        db.getSupplierInvoices(),
        db.getPurchaseOrders()
    ]);

    return suppliers.map(s => {
        const supplierInvoices = invoices.filter(inv => inv.supplierId === s.id);
        const supplierItems = items.filter(i => i.supplierId === s.id || i.vendor === s.name);
        const supplierPOs = pos.filter(po => po.supplierId === s.id);

        const totalSpend = supplierInvoices.reduce((sum, inv) => sum + inv.convertedTotal, 0);
        const avgLeadTime = supplierPOs.length > 0
            ? supplierPOs.reduce((sum, po) => {
                if (po.actualDeliveryDate) {
                    const diff = new Date(po.actualDeliveryDate).getTime() - new Date(po.orderDate).getTime();
                    return sum + (diff / (1000 * 60 * 60 * 24));
                }
                return sum + 14;
            }, 0) / supplierPOs.length
            : 0;

        const itemsSold = supplierItems.filter(i => i.status === 'sold').length;
        const totalItems = supplierItems.length;
        const sellThroughRate = totalItems > 0 ? (itemsSold / totalItems) * 100 : 0;

        return {
            id: s.id,
            name: s.name,
            totalSpend,
            avgLeadTime,
            itemCount: totalItems,
            sellThroughRate,
            reliabilityScore: 90
        };
    });
}

export async function getAgingReport(type: 'payables' | 'receivables') {
    const db = getDatabase();
    const now = new Date();
    const categories = {
        current: 0,
        '1-30': 0,
        '31-60': 0,
        '61-90': 0,
        '90+': 0
    };

    const details: any[] = [];

    if (type === 'payables') {
        const allInvoices = await db.getSupplierInvoices();
        const invoices = allInvoices.filter(inv => ['pending', 'partial'].includes(inv.status));

        invoices.forEach(inv => {
            const dueDate = new Date(inv.dueDate);
            const diffDays = Math.ceil((now.getTime() - dueDate.getTime()) / (1000 * 60 * 60 * 24));

            let category: keyof typeof categories = 'current';
            if (diffDays > 90) category = '90+';
            else if (diffDays > 60) category = '61-90';
            else if (diffDays > 30) category = '31-60';
            else if (diffDays > 0) category = '1-30';

            categories[category] += inv.convertedTotal;
            details.push({
                id: inv.id,
                entityName: inv.supplierName,
                reference: inv.invoiceNumber,
                dueDate: inv.dueDate,
                amount: inv.convertedTotal,
                age: diffDays > 0 ? diffDays : 0,
                category
            });
        });
    } else {
        const [allLayaways, allRepairs] = await Promise.all([
            db.getLayawayPlans(),
            db.getRepairJobs()
        ]);

        const layaways = allLayaways.filter(p => p.status === 'active');
        // Filter repairs equivalent to .noneOf(['delivered', 'cancelled', 'completed'])
        const repairs = allRepairs.filter(r => !['delivered', 'cancelled', 'completed'].includes(r.status));

        layaways.forEach(plan => {
            const balance = plan.totalPrice - plan.downPayment;
            if (balance <= 0) return;

            const dueDate = new Date(plan.expectedEndDate);
            const diffDays = Math.ceil((now.getTime() - dueDate.getTime()) / (1000 * 60 * 60 * 24));

            let category: keyof typeof categories = 'current';
            if (diffDays > 90) category = '90+';
            else if (diffDays > 60) category = '61-90';
            else if (diffDays > 30) category = '31-60';
            else if (diffDays > 0) category = '1-30';

            categories[category] += balance;
            details.push({
                id: plan.id,
                entityName: plan.customerName,
                reference: plan.planNumber,
                dueDate: plan.expectedEndDate,
                amount: balance,
                age: diffDays > 0 ? diffDays : 0,
                category
            });
        });

        // Add repairs etc... (omitted in original too? No, comment said "Add repairs etc...")
    }

    return { categories, details };
}

export async function getInventoryValuation() {
    const items = await getDatabase().getItems();
    const vendors = Array.from(new Set(items.map(i => i.vendor)));

    return vendors.map(v => {
        const vendorItems = items.filter(i => i.vendor === v);
        const available = vendorItems.filter(i => i.status === 'not sold' || !i.status);

        return {
            category: v,
            count: available.length,
            totalCost: available.reduce((sum, i) => sum + i.gbpPrice, 0),
            totalTag: available.reduce((sum, i) => sum + i.tagPrice, 0),
            ownership: {
                owned: available.filter(i => i.ownershipType === 'owned').length,
                consignment: available.filter(i => i.ownershipType === 'consignment').length,
                memo: available.filter(i => i.ownershipType === 'memo_in').length
            }
        };
    });
}

export async function getCurrencyImpact() {
    const invoices = await getDatabase().getSupplierInvoices();
    const currentRate = 108;

    return invoices.map(inv => {
        const historicalRate = inv.exchangeRate;
        const historicalTotalGBP = inv.totalAmount / historicalRate;
        const currentTotalGBP = inv.totalAmount / currentRate;
        const impact = currentTotalGBP - historicalTotalGBP;

        return {
            id: inv.id,
            invoiceNumber: inv.invoiceNumber,
            date: inv.invoiceDate,
            supplier: inv.supplierName,
            historicalRate,
            currentRate,
            impactValue: impact,
            impactPercentage: (impact / historicalTotalGBP) * 100
        };
    });
}

export async function getWorkshopProductivity() {
    const db = getDatabase();
    const [repairs, customs] = await Promise.all([
        db.getRepairJobs(),
        db.getCustomOrders()
    ]);

    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    return months.map((m, i) => {
        const monthRepairs = repairs.filter(r => new Date(r.createdAt).getMonth() === i);
        const monthCustoms = customs.filter(c => new Date(c.createdAt).getMonth() === i);

        return {
            month: m,
            repairsCount: monthRepairs.length,
            repairsCompleted: monthRepairs.filter(r => r.status === 'completed' || r.status === 'delivered').length,
            customsCount: monthCustoms.length,
            customsCompleted: monthCustoms.filter(c => c.status === 'completed' || c.status === 'delivered').length,
            revenue: monthRepairs.reduce((sum, r) => sum + r.quotedPrice, 0) + monthCustoms.reduce((sum, c) => sum + (c.finalPrice || c.estimatedPrice), 0)
        };
    });
}

export async function getExecutiveMetrics() {
    const db = getDatabase();
    const [items, sales, repairs, orders, invoices, payments] = await Promise.all([
        db.getItems(),
        db.getSales(),
        db.getRepairJobs(),
        db.getCustomOrders(),
        db.getSupplierInvoices(),
        db.getPayments()
    ]);

    // Financial Metrics
    const totalSalesValue = sales.reduce((sum, s) => sum + s.soldPrice, 0);
    const totalProfit = sales.reduce((sum, s) => sum + s.profitAmount, 0);
    const avgMargin = (totalProfit / totalSalesValue) * 100 || 0;

    // Inventory Metrics
    const stockValueCost = items.filter(i => i.status === 'not sold' || !i.status).reduce((sum, i) => sum + i.gbpPrice, 0);
    const inventoryByStatus = {
        available: items.filter(i => i.status === 'not sold' || !i.status).length,
        sold: items.filter(i => i.status === 'sold').length,
        reserved: items.filter(i => i.status === 'reserved').length,
        faulty: items.filter(i => i.status === 'faulty').length
    };

    const inventoryByOwnership = {
        owned: items.filter(i => i.ownershipType === 'owned').length,
        consignment: items.filter(i => i.ownershipType === 'consignment').length,
        memo_in: items.filter(i => i.ownershipType === 'memo_in').length
    };

    // Pipeline Metrics (Workshop)
    const activeRepairs = repairs.filter(r => !['delivered', 'cancelled', 'completed'].includes(r.status));
    const activeCustomOrders = orders.filter(o => !['delivered', 'cancelled', 'completed'].includes(o.status));

    // Cash Flow Health
    const totalPayables = invoices.filter(inv => ['pending', 'partial'].includes(inv.status))
        .reduce((sum, inv) => sum + inv.convertedTotal, 0);

    return {
        financials: {
            totalSalesValue,
            totalProfit,
            avgMargin,
            totalPayables
        },
        inventory: {
            stockValueCost,
            inventoryByStatus,
            inventoryByOwnership,
            totalItems: items.length
        },
        pipeline: {
            activeRepairsCount: activeRepairs.length,
            activeCustomOrdersCount: activeCustomOrders.length,
            workshopCapacity: 75
        }
    };
}

export async function getReorderSuggestions(): Promise<ReorderSuggestion[]> {
    const db = getDatabase();
    const [items, sales, allPos, allConsignments] = await Promise.all([
        db.getItems(),
        db.getSales(),
        db.getPurchaseOrders(),
        db.getConsignmentItems()
    ]);

    // Filter filtered views
    const pos = allPos.filter(po => ['sent', 'partial'].includes(po.status));
    const consignments = allConsignments.filter(c => c.status === 'active');

    // Group items by vendor to analyze velocity
    const vendors = Array.from(new Set(items.map(i => i.vendor).filter(Boolean)));
    const suggestions: ReorderSuggestion[] = [];

    const now = new Date();
    const thirtyDaysAgo = addDays(now, -30).toISOString();
    const ninetyDaysAgo = addDays(now, -90).toISOString();

    for (const vendor of vendors) {
        if (!vendor) continue;

        const vendorItems = items.filter(i => i.vendor === vendor);
        const vendorCodes = new Set(vendorItems.map(i => i.codeSerialNumber));

        const vendorSales30 = sales.filter(s => vendorCodes.has(s.itemCode) && s.soldDate >= thirtyDaysAgo);
        const vendorSales90 = sales.filter(s => vendorCodes.has(s.itemCode) && s.soldDate >= ninetyDaysAgo);

        const salesLast30Days = vendorSales30.length;
        const salesLast90Days = vendorSales90.length;
        const avgDailySales = salesLast90Days / 90;

        const stockOnHand = vendorItems.filter(i => i.status === 'not sold' || !i.status).length;

        // Incoming from POs
        let stockOnOrder = 0;
        pos.forEach(po => {
            // This is a simplification, should check PO items
        });

        const stockConsignment = consignments.filter(c => vendorCodes.has(c.itemSku)).length;
        const effectiveStock = stockOnHand + stockOnOrder + stockConsignment;

        // Reorder Logic
        const leadTimeDays = 14;
        const safetyStockDays = 7;
        const reorderPoint = Math.ceil(avgDailySales * (leadTimeDays + safetyStockDays));

        if (effectiveStock <= reorderPoint) {
            // Suggest reorder
            const urgency = effectiveStock <= (reorderPoint / 2) ? 'critical' : (effectiveStock <= reorderPoint ? 'high' : 'medium');

            // Find preferred supplier (simplified: last supplier for this vendor group)
            const lastItem = vendorItems.sort((a: Item, b: Item) => (b.createdAt || '').localeCompare(a.createdAt || ''))[0];
            const supplierId = lastItem?.supplierId || '';
            const supplierName = lastItem?.vendor || 'Unknown Supplier';

            suggestions.push({
                id: crypto.randomUUID(),
                generatedAt: new Date().toISOString(),
                productType: vendor,
                category: vendor,
                salesLast30Days,
                salesLast90Days,
                averageDailySales: avgDailySales,
                seasonalTrend: 1.0,
                currentStock: stockOnHand,
                stockOnHand,
                stockOnOrder,
                stockConsignment,
                effectiveStock,
                preferredSupplier: {
                    id: supplierId,
                    name: supplierName,
                    averageLeadTimeDays: leadTimeDays,
                    reliabilityScore: 95,
                    averageMargin: 35
                },
                alternativeSuppliers: [],
                reorderPoint,
                reorderQuantity: Math.ceil(avgDailySales * 30),
                urgency: urgency as any,
                suggestedOrderDate: new Date().toISOString(),
                suggestedDeliveryDate: addDays(new Date(), leadTimeDays).toISOString(),
                confidence: 'high',
                reason: `Stock level (${effectiveStock}) is below reorder point (${reorderPoint}) based on ${salesLast90Days} sales in 90 days.`,
                dismissed: false
            });
        }
    }

    return suggestions;
}

export interface V4ReportData {
    profitBySupplier: {
        vendor: string;
        itemsSold: number;
        revenue: number;
        cost: number;
        profit: number;
        margin: number;
    }[];
    slowMovers: {
        id: string;
        code: string;
        detail: string;
        vendor: string;
        daysInStock: number;
        cost: number;
        price: number;
    }[];
    salesByLocation: {
        location: string;
        count: number;
        revenue: number;
        profit: number;
        margin: number;
    }[];
    faultyItems: {
        count: number;
        totalCost: number;
        items: Item[];
    };
    inventoryValue: {
        totalCost: number;
        totalTag: number;
        byStatus: Record<string, number>;
        bySupplier: { vendor: string; cost: number; count: number }[];
    };
}

export async function getV4Reports(): Promise<V4ReportData> {
    const db = getDatabase();
    const [items, sales] = await Promise.all([
        db.getItems(),
        db.getSales()
    ]);

    // 1. Profit by Supplier
    const supplierStats = new Map<string, { count: number; rev: number; cost: number; profit: number }>();
    sales.forEach(s => {
        const v = s.vendor || 'Unknown';
        if (!supplierStats.has(v)) supplierStats.set(v, { count: 0, rev: 0, cost: 0, profit: 0 });
        const stat = supplierStats.get(v)!;
        stat.count++;
        stat.rev += s.soldPrice;
        stat.cost += s.gbpCost;
        stat.profit += s.profitAmount;
    });

    const profitBySupplier = Array.from(supplierStats.entries())
        .map(([vendor, stats]) => ({
            vendor,
            itemsSold: stats.count,
            revenue: stats.rev,
            cost: stats.cost,
            profit: stats.profit,
            margin: stats.rev > 0 ? (stats.profit / stats.rev) * 100 : 0
        }))
        .sort((a, b) => b.profit - a.profit);

    // 2. Slow Movers (>90 days)
    const now = new Date();
    const ninetyDaysAgo = new Date(now.getTime() - (90 * 24 * 60 * 60 * 1000));
    const slowMovers = items
        .filter(i => {
            if (i.status === 'sold' || !i.createdAt) return false;
            return new Date(i.createdAt) < ninetyDaysAgo;
        })
        .map(i => ({
            id: i.id,
            code: i.codeSerialNumber,
            detail: i.itemDetail,
            vendor: i.vendor,
            daysInStock: Math.floor((now.getTime() - new Date(i.createdAt!).getTime()) / (1000 * 60 * 60 * 24)),
            cost: i.gbpPrice,
            price: i.tagPrice
        }))
        .sort((a, b) => b.daysInStock - a.daysInStock)
        .slice(0, 50);

    // 3. Sales by Location
    const locStats = new Map<string, { count: number; rev: number; profit: number }>();
    sales.forEach(s => {
        const loc = s.saleLocation || 'Unknown';
        if (!locStats.has(loc)) locStats.set(loc, { count: 0, rev: 0, profit: 0 });
        const stat = locStats.get(loc)!;
        stat.count++;
        stat.rev += s.soldPrice;
        stat.profit += s.profitAmount;
    });

    const salesByLocation = Array.from(locStats.entries())
        .map(([location, stats]) => ({
            location,
            count: stats.count,
            revenue: stats.rev,
            profit: stats.profit,
            margin: stats.rev > 0 ? (stats.profit / stats.rev) * 100 : 0
        }))
        .sort((a, b) => b.revenue - a.revenue);

    // 4. Faulty Items
    const faulty = items.filter(i => i.status === 'faulty');
    const faultyItems = {
        count: faulty.length,
        totalCost: faulty.reduce((sum, i) => sum + i.gbpPrice, 0),
        items: faulty
    };

    // 5. Inventory Value
    const available = items.filter(i => !i.status || i.status === 'not sold');
    const supplierStock = new Map<string, { cost: number; count: number }>();

    available.forEach(i => {
        const v = i.vendor || 'Unknown';
        if (!supplierStock.has(v)) supplierStock.set(v, { cost: 0, count: 0 });
        const stat = supplierStock.get(v)!;
        stat.cost += i.gbpPrice;
        stat.count++;
    });

    const inventoryValue = {
        totalCost: available.reduce((sum, i) => sum + i.gbpPrice, 0),
        totalTag: available.reduce((sum, i) => sum + (i.tagPrice || 0), 0),
        byStatus: {
            available: available.length,
            sold: items.filter(i => i.status === 'sold').length,
            reserved: items.filter(i => i.status === 'reserved').length,
            faulty: faulty.length
        },
        bySupplier: Array.from(supplierStock.entries())
            .map(([vendor, stats]) => ({ vendor, ...stats }))
            .sort((a, b) => b.cost - a.cost)
    };

    return { profitBySupplier, slowMovers, salesByLocation, faultyItems, inventoryValue };
}
