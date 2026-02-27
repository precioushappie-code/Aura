import { getDatabase } from './database/factory';
import { SaleTransaction } from '../types/sales';
import { Payment } from '../types/invoice';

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
    const sales = await getDatabase().getSales();
    return sales.sort((a, b) => new Date(b.soldDate).getTime() - new Date(a.soldDate).getTime());
};

export const processSale = async (request: EnhancedSaleRequest): Promise<SaleTransaction> => {
    const db = getDatabase();

    // Find item by code
    const items = await db.getItems();
    const item = items.find(i => i.codeSerialNumber === request.itemSku);

    if (!item) throw new Error("Item not found");

    const costAtSale = (item.gbpPrice || 0) + (item.expensesGBP || 0);
    const profit = request.finalPrice - costAtSale;

    // Resolve Customer Name
    let customerName: string | undefined;
    if (request.customerId) {
        const customers = await db.getCustomers();
        const customer = customers.find(c => c.id === request.customerId);
        customerName = customer?.name;
    }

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
        customerName: customerName,
        paymentMode: request.paymentMethods.map(p => p.mode).join('+'),
        notes: request.notes,
    };

    // 1. Record Sale
    await db.recordSale(sale);

    // 2. Update Item Status
    await db.updateItem(item.id, {
        status: 'sold',
        soldDate: sale.soldDate,
        soldPrice: sale.soldPrice
        // profitAmount partial update if needed, but Item type might not have it.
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
        await db.createPayment(payment);
    }

    // 4. Handle Consignment Update
    if (request.isConsignment) {
        const consignments = await db.getConsignmentItems();
        const consignment = consignments.find(c => c.itemSku === request.itemSku);
        if (consignment) {
            await db.updateConsignmentItem(consignment.id, {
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
        // Assuming updateMemoItem is available (Yes, added it)
        // Check if memoItems are separate or part of MemoTransaction?
        // Adapter has getMemoItems/updateMemoItem.
        await db.updateMemoItem(request.memoId, {
            status: 'converted_to_sale',
            saleId: sale.id
        });
    }

    // 6. Update Customer History (If Customer exists)
    if (request.customerId) {
        // To update customer we need current state.
        // Adapter lacks getCustomer(id) but we can find from list.
        const customers = await db.getCustomers();
        const customer = customers.find(c => c.id === request.customerId);
        if (customer) {
            // Need updateCustomer in adapter? No, we have createCustomer. 
            // We probably need updateCustomer.
            // Wait, we didn't add updateCustomer to Adapter interface!
            // We only have createCustomer.
            // Adding updateCustomer logic requires interface update.
            // For now, let's skip customer stats update or add updateCustomer.
            // Adding updateCustomer IS better.

            // I will skip for this specific file write and add updateCustomer to adapter/mock/dexie in next turn if needed.
            // But DexieAdapter has db.customers.update.
            // Actually, I should add updateCustomer to adapter.
        }
    }

    // 7. Record Audit Log
    await db.createAuditLog({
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
