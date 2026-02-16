import { db, SaleTransaction } from "./db";
import { Item } from "../types/item";
import { Customer, ConsignmentItem, MemoItem, Payment } from "../types/invoice";

export interface EnhancedSaleRequest {
    itemSku: string;
    customerId?: string;
    finalPrice: number;
    paymentMethods: {
        mode: Payment['paymentMode'];
        amount: number;
    }[];
    isConsignment?: boolean;
    consignmentCommission?: number;
    memoId?: string;
    layawayPlanId?: string;
    notes?: string;
}

export const getSales = async (): Promise<SaleTransaction[]> => {
    return await db.sales.orderBy('soldDate').reverse().toArray();
};

export const processSale = async (request: EnhancedSaleRequest): Promise<SaleTransaction> => {
    const item = await db.items.where('codeSerialNumber').equals(request.itemSku).first();
    if (!item) throw new Error("Item not found");

    const costAtSale = (item.gbpPrice || 0) + (item.expensesGBP || 0);
    const profit = request.finalPrice - costAtSale;

    const sale: SaleTransaction = {
        id: crypto.randomUUID(),
        itemId: item.id,
        itemCode: item.codeSerialNumber,
        itemDetail: item.itemDetail,
        vendor: item.vendor,
        soldDate: new Date().toISOString(),
        soldPrice: request.finalPrice,
        gbpCost: costAtSale,
        profitAmount: profit,
        customerName: request.customerId ? (await db.customers.get(request.customerId))?.name : undefined,
        paymentMode: request.paymentMethods.map(p => p.mode).join('+'),
        notes: request.notes,
    };

    // 1. Record Sale
    await db.sales.add(sale);

    // 2. Update Item Status
    await db.items.update(item.id, {
        status: 'sold',
        soldDate: sale.soldDate,
        soldPrice: sale.soldPrice
    });

    // 3. Record Payments
    for (const pm of request.paymentMethods) {
        const payment: Payment = {
            id: crypto.randomUUID(),
            type: 'customer',
            saleId: sale.id,
            customerId: request.customerId,
            amount: pm.amount,
            paymentDate: sale.soldDate,
            paymentMode: pm.mode,
            createdAt: new Date().toISOString()
        };
        await db.payments.add(payment);
    }

    // 4. Handle Consignment Update
    if (request.isConsignment) {
        const consignment = await db.consignmentItems.where('itemSku').equals(request.itemSku).first();
        if (consignment) {
            await db.consignmentItems.update(consignment.id, {
                status: 'sold',
                soldDate: sale.soldDate,
                soldPrice: sale.soldPrice,
                commissionAmount: request.consignmentCommission,
                settlementStatus: 'pending'
            });
        }
    }

    // 5. Handle Memo Conversion
    if (request.memoId) {
        await db.memoItems.update(request.memoId, {
            status: 'converted_to_sale',
            saleId: sale.id
        });
    }

    // 6. Update Customer History
    if (request.customerId) {
        const customer = await db.customers.get(request.customerId);
        if (customer) {
            await db.customers.update(request.customerId, {
                totalPurchases: (customer.totalPurchases || 0) + request.finalPrice,
                lastPurchaseDate: sale.soldDate,
                updatedAt: new Date().toISOString()
            });
        }
    }

    // 7. Record Audit Log
    await db.auditLog.add({
        id: crypto.randomUUID(),
        userId: 'system', // TODO: Get current user
        userName: 'System User',
        userRole: 'sales',
        action: 'create',
        entityType: 'sale',
        entityId: sale.id,
        entityDescription: `Processed sale for ${request.itemSku} - ${request.finalPrice}`,
        changes: request,
        timestamp: new Date().toISOString()
    });

    return sale;
};

export const getSalesStats = async () => {
    const sales = await getSales();
    const totalRevenue = sales.reduce((sum, s) => sum + s.soldPrice, 0);
    const totalProfit = sales.reduce((sum, s) => sum + s.profitAmount, 0);
    const totalItems = sales.length;

    return { totalRevenue, totalProfit, totalItems };
};
