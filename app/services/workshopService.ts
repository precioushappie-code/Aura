import { db } from './db';
import { RepairJob, CustomOrder } from '../types/invoice';
import { trackMovement } from './movementService';

/**
 * Workshop Service
 * Manages Repair Jobs and Custom Orders
 */

// --- Repairs ---

export async function createRepairJob(job: Omit<RepairJob, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const newJob: RepairJob = {
        ...job,
        id,
        createdAt: now,
        updatedAt: now,
    };
    await db.repairJobs.add(newJob);

    // Track movement to Workshop
    if (job.itemSku) {
        await trackMovement(
            job.itemSku,
            'Showroom', // Assuming it comes from showroom
            'Workshop',
            'repair',
            id,
            'repair',
            `Repair job ${job.jobNumber} started`
        );
    }

    return id;
}

export async function updateRepairStatus(id: string, status: RepairJob['status'], notes?: string): Promise<void> {
    const job = await db.repairJobs.get(id);
    if (!job) return;

    await db.repairJobs.update(id, {
        status,
        updatedAt: new Date().toISOString()
    });

    // If delivered, move back from Workshop
    if (status === 'delivered' && job.itemSku) {
        await trackMovement(
            job.itemSku,
            'Workshop',
            'Sold', // Or whatever appropriate location
            'repair',
            id,
            'repair',
            `Repair job ${job.jobNumber} delivered`
        );
    }
}

export async function getRepairJobs(): Promise<RepairJob[]> {
    return await db.repairJobs.reverse().sortBy('createdAt');
}

// --- Custom Orders ---

export async function createCustomOrder(order: Omit<CustomOrder, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const newOrder: CustomOrder = {
        ...order,
        id,
        createdAt: now,
        updatedAt: now,
    };
    await db.customOrders.add(newOrder);
    return id;
}

export async function updateCustomOrderStatus(id: string, status: CustomOrder['status']): Promise<void> {
    await db.customOrders.update(id, {
        status,
        updatedAt: new Date().toISOString()
    });
}

export async function getCustomOrders(): Promise<CustomOrder[]> {
    return await db.customOrders.reverse().sortBy('createdAt');
}
