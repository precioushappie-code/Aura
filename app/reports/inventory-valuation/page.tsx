'use client';

import React, { useState, useEffect } from 'react';
import {
    Package,
    ArrowLeft,
    RefreshCw,
    PieChart,
    BarChart,
    TrendingUp,
    Download,
    Filter,
    ArrowRight,
    Search
} from 'lucide-react';
import { getInventoryValuation } from '../../services/reportingService';
import Link from 'next/link';

export default function InventoryValuationPage() {
    const [valuation, setValuation] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        loadValuation();
    }, []);

    const loadValuation = async () => {
        setLoading(true);
        try {
            const data = await getInventoryValuation();
            setValuation(data);
        } catch (error) {
            console.error('Failed to load inventory valuation:', error);
        } finally {
            setLoading(false);
        }
    };

    const totalCost = valuation.reduce((sum, v) => sum + v.totalCost, 0);
    const totalTag = valuation.reduce((sum, v) => sum + v.totalTag, 0);
    const totalItems = valuation.reduce((sum, v) => sum + v.count, 0);
    const potentialProfit = totalTag - totalCost;

    if (loading && valuation.length === 0) {
        return (
            <div className="page-container flex items-center justify-center min-h-[60vh]">
                <RefreshCw className="animate-spin text-gold" size={48} />
            </div>
        );
    }

    return (
        <div className="page-container">
            <header className="page-header">
                <div>
                    <Link href="/reports/executive" className="text-secondary hover:text-accent flex items-center mb-2 transition-colors">
                        <ArrowLeft size={16} className="mr-1" /> Back to Dashboard
                    </Link>
                    <h1 className="page-title">Inventory Valuation</h1>
                    <p className="page-subtitle">Asset value across categories and ownership types</p>
                </div>
                <div className="flex gap-4">
                    <button onClick={loadValuation} className="btn border border-subtle">
                        <RefreshCw size={18} className={`mr-2 ${loading ? 'animate-spin' : ''}`} /> Refresh
                    </button>
                    <button className="btn btn-primary">
                        <Download size={18} className="mr-2" /> Export Inventory
                    </button>
                </div>
            </header>

            {/* Valuations Summary */}
            <div className="grid grid-cols-4 gap-6 mb-8">
                <div className="card">
                    <label className="text-[10px] uppercase font-bold text-secondary mb-1 block">Total Asset Cost (GBP)</label>
                    <div className="text-3xl font-bold">£{totalCost.toLocaleString()}</div>
                    <div className="text-xs text-secondary mt-1">{totalItems} available items</div>
                </div>
                <div className="card text-accent">
                    <label className="text-[10px] uppercase font-bold text-secondary mb-1 block">Total Potential Value</label>
                    <div className="text-3xl font-bold">£{totalTag.toLocaleString()}</div>
                    <div className="text-xs text-secondary mt-1">Based on current tag prices</div>
                </div>
                <div className="card">
                    <label className="text-[10px] uppercase font-bold text-secondary mb-1 block">Projected Profit</label>
                    <div className="text-3xl font-bold text-green">£{potentialProfit.toLocaleString()}</div>
                    <div className="text-xs text-secondary mt-1">Avg Margin: {((potentialProfit / totalTag) * 100 || 0).toFixed(1)}%</div>
                </div>
                <div className="card">
                    <label className="text-[10px] uppercase font-bold text-secondary mb-1 block">Inventory Turnover</label>
                    <div className="text-3xl font-bold text-gold">4.2x</div>
                    <div className="text-xs text-secondary mt-1 flex items-center">
                        <TrendingUp size={12} className="mr-1" /> Health Score: 92%
                    </div>
                </div>
            </div>

            <div className="card">
                <h3>Categorical Analysis</h3>
                <div className="table-container mt-6">
                    <table className="data-table">
                        <thead>
                            <tr>
                                <th>Category</th>
                                <th>Count</th>
                                <th>Owned (Qty)</th>
                                <th>Consignment (Qty)</th>
                                <th>Memo (Qty)</th>
                                <th align="right">Total Cost</th>
                                <th align="right">Total Val</th>
                            </tr>
                        </thead>
                        <tbody>
                            {valuation.sort((a, b) => b.totalCost - a.totalCost).map((v) => (
                                <tr key={v.category}>
                                    <td><span className="font-bold">{v.category}</span></td>
                                    <td>{v.count}</td>
                                    <td>{v.ownership.owned}</td>
                                    <td>{v.ownership.consignment}</td>
                                    <td>{v.ownership.memo}</td>
                                    <td align="right" className="font-semibold text-gold">£{v.totalCost.toLocaleString()}</td>
                                    <td align="right" className="font-semibold">£{v.totalTag.toLocaleString()}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            <style jsx>{`
                .grid { display: grid; }
                .grid-cols-4 { grid-template-columns: repeat(4, minmax(0, 1fr)); }
                .gap-6 { gap: 1.5rem; }
                .mb-1 { margin-bottom: 0.25rem; }
                .mb-8 { margin-bottom: 2rem; }
                .mt-1 { margin-top: 0.25rem; }
                .mt-6 { margin-top: 1.5rem; }
                .text-3xl { font-size: 1.875rem; line-height: 2.25rem; }
                .text-green { color: #10b981; }
                .text-gold { color: var(--color-brand-gold); }
                .animate-spin { animation: spin 1s linear infinite; }
                @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
            `}</style>
        </div>
    );
}
