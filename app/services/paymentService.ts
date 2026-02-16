import { db } from './db';
import { Payment } from '../types/invoice';
import { updateInvoiceStatus } from './invoiceService';

// CRUD operations for payments

export async function getPaymentById(id: string): Promise<Payment | undefined> {
    return await db.payments.get(id);
}

export async function getPaymentsByInvoice(invoiceId: string): Promise<Payment[]> {
    return await db.payments
        .where('invoiceId')
        .equals(invoiceId)
        .sortBy('paymentDate');
}

export async function getPaymentsBySupplier(supplierId: string): Promise<Payment[]> {
    return await db.payments
        .where('supplierId')
        .equals(supplierId)
        .sortBy('paymentDate');
}

export async function getPaymentsByCustomer(customerId: string): Promise<Payment[]> {
    return await db.payments
        .where('customerId')
        .equals(customerId)
        .sortBy('paymentDate');
}

export async function savePayment(payment: Payment): Promise<void> {
    await db.payments.put(payment);

    // Auto-update invoice status if supplier payment
    if (payment.type === 'supplier' && payment.invoiceId) {
        await updateSupplierInvoicePaymentStatus(payment.invoiceId);
    }
}

export async function deletePayment(id: string): Promise<void> {
    const payment = await db.payments.get(id);
    await db.payments.delete(id);

    // Re-calculate invoice status
    if (payment && payment.type === 'supplier' && payment.invoiceId) {
        await updateSupplierInvoicePaymentStatus(payment.invoiceId);
    }
}

// Helper: Calculate total paid for an invoice
export async function getTotalPaidForInvoice(invoiceId: string): Promise<number> {
    const payments = await getPaymentsByInvoice(invoiceId);
    return payments.reduce((sum, payment) => sum + payment.amount, 0);
}

// Helper: Get outstanding balance for an invoice
export async function getInvoiceOutstandingBalance(invoiceId: string): Promise<number> {
    const invoice = await db.supplierInvoices.get(invoiceId);
    if (!invoice) return 0;

    const totalPaid = await getTotalPaidForInvoice(invoiceId);
    return invoice.convertedTotal - totalPaid;
}

// Auto-update invoice status based on payments
async function updateSupplierInvoicePaymentStatus(invoiceId: string): Promise<void> {
    const invoice = await db.supplierInvoices.get(invoiceId);
    if (!invoice) return;

    const totalPaid = await getTotalPaidForInvoice(invoiceId);
    const outstanding = invoice.convertedTotal - totalPaid;

    let newStatus: 'pending' | 'partial' | 'paid' | 'overdue';

    if (outstanding <= 0.01) { // Allow for rounding errors
        newStatus = 'paid';
    } else if (totalPaid > 0) {
        newStatus = 'partial';
    } else if (new Date(invoice.dueDate) < new Date()) {
        newStatus = 'overdue';
    } else {
        newStatus = 'pending';
    }

    if (invoice.status !== newStatus) {
        await updateInvoiceStatus(invoiceId, newStatus);
    }
}

// Payment statistics
export async function getPaymentStats(
    type: 'supplier' | 'customer',
    startDate?: string,
    endDate?: string
): Promise<{
    totalAmount: number;
    count: number;
    byMode: Record<string, { count: number; amount: number }>;
}> {
    let payments = await db.payments.where('type').equals(type).toArray();

    if (startDate) {
        payments = payments.filter(p => p.paymentDate >= startDate);
    }
    if (endDate) {
        payments = payments.filter(p => p.paymentDate <= endDate);
    }

    const byMode: Record<string, { count: number; amount: number }> = {};

    payments.forEach(payment => {
        if (!byMode[payment.paymentMode]) {
            byMode[payment.paymentMode] = { count: 0, amount: 0 };
        }
        byMode[payment.paymentMode].count++;
        byMode[payment.paymentMode].amount += payment.amount;
    });

    return {
        totalAmount: payments.reduce((sum, p) => sum + p.amount, 0),
        count: payments.length,
        byMode
    };
}

// Get payment history for a supplier with running balance
export async function getSupplierPaymentHistory(supplierId: string): Promise<{
    invoiceId: string;
    invoiceNumber: string;
    invoiceDate: string;
    invoiceTotal: number;
    payments: Payment[];
    totalPaid: number;
    outstanding: number;
}[]> {
    const invoices = await db.supplierInvoices
        .where('supplierId')
        .equals(supplierId)
        .toArray();

    const history = await Promise.all(invoices.map(async (invoice) => {
        const payments = await getPaymentsByInvoice(invoice.id);
        const totalPaid = payments.reduce((sum, p) => sum + p.amount, 0);

        return {
            invoiceId: invoice.id,
            invoiceNumber: invoice.invoiceNumber,
            invoiceDate: invoice.invoiceDate,
            invoiceTotal: invoice.convertedTotal,
            payments,
            totalPaid,
            outstanding: invoice.convertedTotal - totalPaid
        };
    }));

    return history.sort((a, b) =>
        new Date(b.invoiceDate).getTime() - new Date(a.invoiceDate).getTime()
    );
}
