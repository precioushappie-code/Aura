import { CostStackBreakdown } from './costStack';

export type ChangeType = 'create' | 'update' | 'cost_adjustment' | 'currency_update' | 'sale';

export interface CostHistory {
    id: string; // UUID
    itemSku: string;
    changedBy: string; // user identifier or 'system'
    changedAt: string; // ISO String
    changeType: ChangeType;

    // Snapshot of COMPLETE cost breakdown at time of change
    costSnapshot: CostStackBreakdown;

    // What changed (Diff)
    previousValue?: any;
    newValue?: any;
    fieldChanged?: string;

    // Reason for change
    reason?: string;

    // Link to source document
    sourceInvoiceId?: string;
}
