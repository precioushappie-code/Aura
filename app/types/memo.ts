export type MemoType = 'in' | 'out';
export type MemoStatus = 'active' | 'completed' | 'overdue';

export interface MemoItem {
    itemId: string;
    itemCode: string;
    description: string;
    price: number; // For Memo Out: Consignment/Sale Price. For Memo In: Supplier Cost.
    returned: boolean;
    returnDate?: string;
}

export interface MemoTransaction {
    id: string;
    type: MemoType;
    status: MemoStatus;

    // Partner info
    partnerId: string; // Supplier ID (for IN) or Customer ID/Name (for OUT)
    partnerName: string;

    issueDate: string;
    expiryDate?: string;
    completedDate?: string;

    items: MemoItem[];
    totalValue: number;

    notes?: string;
    createdAt: string;
    updatedAt: string;
}
