import { db } from './db';
import { Customer, LayawayPlan, MemoItem, Payment } from '../types/invoice';

export interface CustomerReceivableSummary {
    customerId: string;
    customerName: string;
    totalOutstanding: number;
    layawayOutstanding: number;
    repairOutstanding: number;
    customOrderOutstanding: number;
    overdueAmount: number;
    agingBuckets: {
        current: number;    // 0-30 days
        overdue30: number; // 31-60 days
        overdue60: number; // 61-90 days
        overdue90: number; // 90+ days
    };
    activePlans: number;
    riskStatus: 'healthy' | 'at_risk' | 'overdue';
}

export async function getReceivablesDashboard(): Promise<CustomerReceivableSummary[]> {
    const customers = await db.customers.toArray();
    const summaries: CustomerReceivableSummary[] = [];

    for (const customer of customers) {
        const summary = await getCustomerReceivableSummary(customer.id);
        if (summary.totalOutstanding > 0) {
            summaries.push(summary);
        }
    }

    return summaries.sort((a, b) => b.totalOutstanding - a.totalOutstanding);
}

export async function getCustomerReceivableSummary(customerId: string): Promise<CustomerReceivableSummary> {
    const customer = await db.customers.get(customerId);
    if (!customer) throw new Error("Customer not found");

    // 1. Gather all debt sources
    const layawayPlans = await db.layawayPlans.where('customerId').equals(customerId).toArray();
    const repairJobs = await db.repairJobs.where('customerId').equals(customerId).toArray();
    const customOrders = await db.customOrders.where('customerId').equals(customerId).toArray();

    let totalOutstanding = 0;
    let layawayOutstanding = 0;
    let repairOutstanding = 0;
    let customOrderOutstanding = 0;
    let overdueAmount = 0;

    const agingBuckets = { current: 0, overdue30: 0, overdue60: 0, overdue90: 0 };
    const now = new Date();

    // Layaway Debt
    layawayPlans.forEach(plan => {
        if (plan.status === 'active') {
            plan.paymentSchedule.forEach(pmt => {
                if (!pmt.paidDate) {
                    const due = new Date(pmt.dueDate);
                    const amount = pmt.amount;
                    layawayOutstanding += amount;
                    totalOutstanding += amount;

                    if (due < now) {
                        overdueAmount += amount;
                        const diffDays = Math.floor((now.getTime() - due.getTime()) / (1000 * 3600 * 24));
                        if (diffDays <= 30) agingBuckets.current += amount;
                        else if (diffDays <= 60) agingBuckets.overdue30 += amount;
                        else if (diffDays <= 90) agingBuckets.overdue60 += amount;
                        else agingBuckets.overdue90 += amount;
                    } else {
                        agingBuckets.current += amount;
                    }
                }
            });
        }
    });

    // Repair Debt
    repairJobs.forEach(job => {
        if (job.balanceDue > 0) {
            repairOutstanding += job.balanceDue;
            totalOutstanding += job.balanceDue;
            agingBuckets.current += job.balanceDue; // Simplification: Repairs are usually "current" until delivered
        }
    });

    // Custom Order Debt
    customOrders.forEach(order => {
        if (order.balanceDue > 0) {
            customOrderOutstanding += order.balanceDue;
            totalOutstanding += order.balanceDue;
            agingBuckets.current += order.balanceDue;
        }
    });

    let riskStatus: CustomerReceivableSummary['riskStatus'] = 'healthy';
    if (overdueAmount > 0) riskStatus = 'overdue';
    else if (totalOutstanding > (customer.totalPurchases * 0.5)) riskStatus = 'at_risk';

    return {
        customerId,
        customerName: customer.name,
        totalOutstanding,
        layawayOutstanding,
        repairOutstanding,
        customOrderOutstanding,
        overdueAmount,
        agingBuckets,
        activePlans: layawayPlans.filter(p => p.status === 'active').length,
        riskStatus
    };
}

export async function getOverdueMemos(): Promise<MemoItem[]> {
    const now = new Date().toISOString();
    return await db.memoItems
        .where('status').equals('out')
        .and(memo => memo.returnByDate < now)
        .toArray();
}
