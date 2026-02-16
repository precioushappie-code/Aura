import { db } from '@/app/services/db';
import { LayawayPlan, LayawayPayment, Payment } from '@/app/types/invoice';

export async function createLayawayPlan(plan: Omit<LayawayPlan, 'id' | 'createdAt' | 'planNumber'>): Promise<LayawayPlan> {
    const newPlan: LayawayPlan = {
        ...plan,
        id: crypto.randomUUID(),
        planNumber: `LAY-${Date.now().toString().slice(-6)}`,
        createdAt: new Date().toISOString()
    };

    await db.layawayPlans.add(newPlan);

    // If down payment was made, record it immediately as a payment
    if (newPlan.downPayment > 0) {
        await recordLayawayPayment(newPlan.id, newPlan.downPayment, 'cash'); // Defaulting to cash for now
    }

    return newPlan;
}

export async function recordLayawayPayment(
    planId: string,
    amount: number,
    mode: Payment['paymentMode'],
    notes?: string
): Promise<void> {
    const plan = await db.layawayPlans.get(planId);
    if (!plan) throw new Error("Plan not found");

    // 1. Create Payment Record
    const payment: Payment = {
        id: crypto.randomUUID(),
        type: 'customer',
        customerId: plan.customerId,
        amount,
        paymentDate: new Date().toISOString(),
        paymentMode: mode,
        notes: notes || `Layaway payment for ${plan.planNumber}`,
        createdAt: new Date().toISOString()
    };
    await db.payments.add(payment);

    // 2. Update Schedule
    let remainingAmount = amount;
    const updatedSchedule = plan.paymentSchedule.map(pmt => {
        if (remainingAmount <= 0 || pmt.status === 'paid') return pmt;

        const pmtRemaining = pmt.amount - (pmt.paidAmount || 0);
        const paymentForThisInstallment = Math.min(remainingAmount, pmtRemaining);

        remainingAmount -= paymentForThisInstallment;

        const isPaid = (pmt.paidAmount || 0) + paymentForThisInstallment >= pmt.amount;

        return {
            ...pmt,
            paidAmount: (pmt.paidAmount || 0) + paymentForThisInstallment,
            paidDate: isPaid ? payment.paymentDate : pmt.paidDate,
            paymentId: isPaid ? payment.id : pmt.paymentId,
            status: (isPaid ? 'paid' : pmt.status) as 'paid' | 'pending' | 'overdue'
        };
    });

    // 3. Check for Completion
    const allPaid = updatedSchedule.every(pmt => pmt.status === 'paid');
    const newStatus = allPaid ? 'completed' : plan.status;

    await db.layawayPlans.update(planId, {
        paymentSchedule: updatedSchedule as LayawayPayment[],
        status: newStatus,
        actualEndDate: allPaid ? payment.paymentDate : undefined
    });

    // 4. If completed, move item to "Sold" status if it's not already
    if (allPaid) {
        const item = await db.items.where('sku').equals(plan.itemSku).first();
        if (item) {
            await db.items.update(item.id, {
                status: 'sold',
                soldDate: payment.paymentDate,
                soldPrice: plan.totalPrice
            });
        }
    }
}

export async function getLayawayPlans(status?: LayawayPlan['status']): Promise<LayawayPlan[]> {
    if (status) {
        return await db.layawayPlans.where('status').equals(status).toArray();
    }
    return await db.layawayPlans.toArray();
}

export function calculateLayawayHealth(plan: LayawayPlan): 'on_track' | 'at_risk' | 'overdue' {
    const now = new Date();
    const overduePayments = plan.paymentSchedule.filter(p => !p.paidDate && new Date(p.dueDate) < now);

    if (overduePayments.length > 0) return 'overdue';

    const lastPayment = [...plan.paymentSchedule].reverse().find(p => p.paidDate);
    if (!lastPayment && new Date(plan.startDate) < new Date(now.getTime() - 30 * 24 * 3600 * 1000)) {
        return 'at_risk'; // No payment for 30 days since start
    }

    return 'on_track';
}
