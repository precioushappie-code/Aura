import { db } from './db';
import { SupplierInvoice } from '../types/invoice';

export interface AgingReport {
    supplierId: string;
    supplierName: string;
    totalOutstanding: number;
    buckets: {
        '0-30': number;
        '31-60': number;
        '61-90': number;
        '90+': number;
    };
}

export async function getPayablesAgingReport(): Promise<AgingReport[]> {
    const invoices = await db.supplierInvoices
        .where('status')
        .anyOf(['pending', 'partial'])
        .toArray();

    // Get all payments to calculate actual outstanding
    const payments = await db.payments.where('type').equals('supplier').toArray();
    const paidAmountMap = new Map<string, number>();
    payments.forEach(p => {
        if (p.invoiceId) {
            paidAmountMap.set(p.invoiceId, (paidAmountMap.get(p.invoiceId) || 0) + p.amount);
        }
    });

    const reportMap = new Map<string, AgingReport>();
    const now = new Date();

    invoices.forEach(inv => {
        const paid = paidAmountMap.get(inv.id) || 0;
        const outstanding = inv.convertedTotal - paid;

        if (outstanding <= 0) return;

        let report = reportMap.get(inv.supplierId);
        if (!report) {
            report = {
                supplierId: inv.supplierId,
                supplierName: inv.supplierName,
                totalOutstanding: 0,
                buckets: { '0-30': 0, '31-60': 0, '61-90': 0, '90+': 0 }
            };
            reportMap.set(inv.supplierId, report);
        }

        const dueDate = new Date(inv.dueDate);
        const diffDays = Math.floor((now.getTime() - dueDate.getTime()) / (1000 * 60 * 60 * 24));

        report.totalOutstanding += outstanding;

        if (diffDays <= 0) {
            // Not overdue yet, put in 0-30
            report.buckets['0-30'] += outstanding;
        } else if (diffDays <= 30) {
            report.buckets['0-30'] += outstanding;
        } else if (diffDays <= 60) {
            report.buckets['31-60'] += outstanding;
        } else if (diffDays <= 90) {
            report.buckets['61-90'] += outstanding;
        } else {
            report.buckets['90+'] += outstanding;
        }
    });

    return Array.from(reportMap.values()).sort((a, b) => b.totalOutstanding - a.totalOutstanding);
}

export async function getBatchPaymentTotal(invoiceIds: string[]): Promise<number> {
    const invoices = await db.supplierInvoices.bulkGet(invoiceIds);
    const payments = await db.payments.where('invoiceId').anyOf(invoiceIds).toArray();

    const paidAmountMap = new Map<string, number>();
    payments.forEach(p => {
        if (p.invoiceId) {
            paidAmountMap.set(p.invoiceId, (paidAmountMap.get(p.invoiceId) || 0) + p.amount);
        }
    });

    return invoices.reduce((sum, inv) => {
        if (!inv) return sum;
        const paid = paidAmountMap.get(inv.id) || 0;
        return sum + (inv.convertedTotal - paid);
    }, 0);
}
