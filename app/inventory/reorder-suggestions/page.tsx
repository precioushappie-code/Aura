'use client';

import React, { useState, useEffect } from 'react';
import {
    AlertCircle,
    ArrowLeft,
    CheckCircle2,
    ChevronRight,
    Package,
    RefreshCw,
    ShoppingCart,
    TrendingUp,
    Filter,
    Search,
    Truck,
    Info
} from 'lucide-react';
import { getReorderSuggestions } from '../../services/reportingService';
import { ReorderSuggestion } from '../../types/invoice';
import { db } from '../../services/db';
import Link from 'next/link';
import { format } from 'date-fns';

export default function ReorderSuggestionsPage() {
    const [suggestions, setSuggestions] = useState<ReorderSuggestion[]>([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState<'all' | 'critical' | 'high' | 'medium' | 'low'>('all');

    useEffect(() => {
        loadSuggestions();
    }, []);

    const loadSuggestions = async () => {
        setLoading(true);
        try {
            const data = await getReorderSuggestions();
            setSuggestions(data);
        } catch (error) {
            console.error('Failed to load suggestions:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleCreatePO = async (suggestion: ReorderSuggestion) => {
        // In a real system, this would open a PO creation form or create it directly
        // For now, we'll just show an alert and potentially mock the creation
        alert(`Creating Purchase Order for ${suggestion.reorderQuantity} units of ${suggestion.productType} from ${suggestion.preferredSupplier.name}`);

        try {
            const poId = crypto.randomUUID();
            await db.purchaseOrders.add({
                id: poId,
                poNumber: `PO-${new Date().getTime().toString().slice(-6)}`,
                supplierId: suggestion.preferredSupplier.id,
                supplierName: suggestion.preferredSupplier.name,
                orderDate: new Date().toISOString(),
                expectedDeliveryDate: suggestion.suggestedDeliveryDate,
                status: 'draft',
                totalAmount: suggestion.reorderQuantity * 100, // Dummy price
                currency: 'GBP',
                depositPaid: 0,
                createdBy: 'System User',
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
                items: [] // Should add items here
            });

            // Mark suggestion as addressed (simplified: re-load)
            loadSuggestions();
        } catch (error) {
            console.error('Failed to create PO:', error);
        }
    };

    const getUrgencyColor = (urgency: string) => {
        switch (urgency) {
            case 'critical': return '#ef4444';
            case 'high': return '#f59e0b';
            case 'medium': return '#3b82f6';
            case 'low': return '#10b981';
            default: return 'var(--text-accent)';
        }
    };

    const filteredSuggestions = suggestions.filter(s => filter === 'all' || s.urgency === filter);

    if (loading && suggestions.length === 0) {
        return (
            <div className="page-container flex items-center justify-center min-h-[60vh]">
                <div className="flex flex-col items-center">
                    <RefreshCw className="animate-spin text-gold mb-4" size={48} />
                    <p className="text-secondary">Analyzing Inventory Velocity...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="page-container">
            <header className="page-header">
                <div>
                    <Link href="/inventory" className="text-secondary hover:text-accent flex items-center mb-2 transition-colors">
                        <ArrowLeft size={16} className="mr-1" /> Back to Inventory
                    </Link>
                    <h1 className="page-title">Reorder Intelligence</h1>
                    <p className="page-subtitle">AI-Driven Stock Replenishment Suggestions</p>
                </div>
                <div className="flex gap-3">
                    <button onClick={loadSuggestions} className="btn border border-subtle">
                        <RefreshCw size={18} className={`mr-2 ${loading ? 'animate-spin' : ''}`} /> Recalculate
                    </button>
                    <select
                        value={filter}
                        onChange={(e) => setFilter(e.target.value as any)}
                        className="input-field"
                        style={{ width: 'auto' }}
                    >
                        <option value="all">All Urgency</option>
                        <option value="critical">Critical Only</option>
                        <option value="high">High Only</option>
                        <option value="medium">Medium Only</option>
                    </select>
                </div>
            </header>

            {suggestions.length === 0 ? (
                <div className="card text-center py-12">
                    <CheckCircle2 size={64} className="text-green mx-auto mb-4 opacity-50" />
                    <h3>Stock Levels Healthy</h3>
                    <p className="text-secondary max-w-md mx-auto">
                        No items currently fall below their reorder points based on current sales velocity and lead times.
                    </p>
                </div>
            ) : (
                <div className="grid gap-6">
                    {filteredSuggestions.map((suggestion) => (
                        <div key={suggestion.id} className="card relative overflow-hidden group">
                            {/* Urgency Indicator Bar */}
                            <div
                                className="absolute top-0 left-0 w-1 h-full"
                                style={{ background: getUrgencyColor(suggestion.urgency) }}
                            />

                            <div className="grid grid-cols-12 gap-6">
                                {/* Product Info */}
                                <div className="col-span-3">
                                    <div className="flex items-center gap-3 mb-2">
                                        <div className="p-2 bg-white/5 rounded-lg">
                                            <Package size={24} className="text-accent" />
                                        </div>
                                        <div>
                                            <h3 className="text-lg font-bold mb-0">{suggestion.productType}</h3>
                                            <span className="text-xs text-secondary uppercase tracking-wider">{suggestion.category}</span>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2 mt-4">
                                        <span
                                            className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase"
                                            style={{ background: `${getUrgencyColor(suggestion.urgency)}22`, color: getUrgencyColor(suggestion.urgency) }}
                                        >
                                            {suggestion.urgency} Action Required
                                        </span>
                                    </div>
                                </div>

                                {/* Stock Status */}
                                <div className="col-span-4 grid grid-cols-2 gap-4 border-l border-white/5 px-6">
                                    <div>
                                        <label className="text-[10px]">Effective Stock</label>
                                        <div className="text-xl font-bold">{suggestion.effectiveStock}</div>
                                        <div className="text-[10px] text-secondary mt-1">
                                            {suggestion.stockOnHand} Hand • {suggestion.stockOnOrder} Order
                                        </div>
                                    </div>
                                    <div>
                                        <label className="text-[10px]">Reorder Point</label>
                                        <div className="text-xl font-bold">{suggestion.reorderPoint}</div>
                                        <div className="text-[10px] text-secondary mt-1 flex items-center">
                                            <TrendingUp size={10} className="mr-1" /> {suggestion.averageDailySales.toFixed(2)} / day
                                        </div>
                                    </div>
                                    <div className="col-span-2 mt-2">
                                        <div className="w-full h-1.5 bg-white/5 rounded-full overflow-hidden">
                                            <div
                                                className="h-full rounded-full"
                                                style={{
                                                    width: `${Math.min(100, (suggestion.effectiveStock / suggestion.reorderPoint) * 100)}%`,
                                                    background: getUrgencyColor(suggestion.urgency)
                                                }}
                                            />
                                        </div>
                                    </div>
                                </div>

                                {/* Recommendation */}
                                <div className="col-span-3 border-l border-white/5 px-6">
                                    <label className="text-[10px]">Suggested Order</label>
                                    <div className="text-xl font-bold text-accent">{suggestion.reorderQuantity} Units</div>
                                    <div className="flex items-center gap-2 mt-2">
                                        <Truck size={14} className="text-secondary" />
                                        <span className="text-xs text-secondary">{suggestion.preferredSupplier.name}</span>
                                    </div>
                                    <p className="text-[10px] text-secondary mt-2 line-clamp-2 italic">
                                        "{suggestion.reason}"
                                    </p>
                                </div>

                                {/* Actions */}
                                <div className="col-span-2 flex flex-col justify-center items-end border-l border-white/5 pl-6 gap-2">
                                    <button
                                        onClick={() => handleCreatePO(suggestion)}
                                        className="btn btn-primary w-full py-2 flex items-center justify-center text-xs"
                                    >
                                        <ShoppingCart size={14} className="mr-2" /> Create PO
                                    </button>
                                    <button className="btn w-full py-2 bg-white/5 hover:bg-white/10 text-xs">
                                        Dismiss
                                    </button>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            <style jsx>{`
                .grid { display: grid; }
                .grid-cols-12 { grid-template-columns: repeat(12, minmax(0, 1fr)); }
                .grid-cols-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
                .col-span-3 { grid-column: span 3 / span 3; }
                .col-span-4 { grid-column: span 4 / span 4; }
                .col-span-2 { grid-column: span 2 / span 2; }
                .gap-2 { gap: 0.5rem; }
                .gap-3 { gap: 0.75rem; }
                .gap-4 { gap: 1rem; }
                .gap-6 { gap: 1.5rem; }
                .items-center { align-items: center; }
                .justify-center { justify-content: center; }
                .px-6 { padding-left: 1.5rem; padding-right: 1.5rem; }
                .py-2 { padding-top: 0.5rem; padding-bottom: 0.5rem; }
                .py-12 { padding-top: 3rem; padding-bottom: 3rem; }
                .border-l { border-left-width: 1px; }
                .text-lg { font-size: 1.125rem; line-height: 1.75rem; }
                .text-xl { font-size: 1.25rem; line-height: 1.75rem; }
                .line-clamp-2 { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
                .animate-spin { animation: spin 1s linear infinite; }
                @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
            `}</style>
        </div>
    );
}
