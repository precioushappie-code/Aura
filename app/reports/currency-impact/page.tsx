'use client';

import React, { useState, useEffect } from 'react';
import {
    Coins,
    ArrowLeft,
    RefreshCw,
    TrendingDown,
    TrendingUp,
    Globe,
    Info,
    Calendar,
    ArrowRight
} from 'lucide-react';
import { getCurrencyImpact } from '../../services/reportingService';
import Link from 'next/link';
import { format } from 'date-fns';

export default function CurrencyImpactPage() {
    const [impactData, setImpactData] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        loadImpact();
    }, []);

    const loadImpact = async () => {
        setLoading(true);
        try {
            const data = await getCurrencyImpact();
            setImpactData(data);
        } catch (error) {
            console.error('Failed to load currency impact data:', error);
        } finally {
            setLoading(false);
        }
    };

    const totalImpact = impactData.reduce((sum, item) => sum + item.impactValue, 0);
    const positiveImpact = impactData.filter(i => i.impactValue > 0).reduce((sum, i) => sum + i.impactValue, 0);
    const negativeImpact = impactData.filter(i => i.impactValue < 0).reduce((sum, i) => sum + i.impactValue, 0);

    if (loading && impactData.length === 0) {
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
                    <h1 className="page-title">Currency Gain/Loss Tracking</h1>
                    <p className="page-subtitle">Impact of GBP/INR exchange rate fluctuations on payables</p>
                </div>
                <div className="flex gap-4">
                    <button onClick={loadImpact} className="btn border border-subtle">
                        <RefreshCw size={18} className={`mr-2 ${loading ? 'animate-spin' : ''}`} /> Recalculate
                    </button>
                </div>
            </header>

            {/* Summary KPI Cards */}
            <div className="grid grid-cols-3 gap-6 mb-8">
                <div className="card" style={{ borderTop: `4px solid ${totalImpact >= 0 ? '#10b981' : '#ef4444'}` }}>
                    <label className="text-[10px] uppercase font-bold text-secondary mb-1 block">Net Currency Impact</label>
                    <div className={`text-3xl font-bold ${totalImpact >= 0 ? 'text-green' : 'text-rose'}`}>
                        {totalImpact >= 0 ? '+' : ''}£{totalImpact.toLocaleString()}
                    </div>
                    <div className="text-[10px] text-secondary mt-1">Realized & Unrealized vs. Purchase Date</div>
                </div>
                <div className="card">
                    <label className="text-[10px] uppercase font-bold text-secondary mb-1 block">Total Gain Exposure</label>
                    <div className="text-3xl font-bold text-green">£{positiveImpact.toLocaleString()}</div>
                    <div className="text-[10px] text-secondary mt-1">Invoices where GBP strengthened</div>
                </div>
                <div className="card">
                    <label className="text-[10px] uppercase font-bold text-secondary mb-1 block">Total Loss Exposure</label>
                    <div className="text-3xl font-bold text-rose">£{Math.abs(negativeImpact).toLocaleString()}</div>
                    <div className="text-[10px] text-secondary mt-1">Invoices where GBP weakened</div>
                </div>
            </div>

            <div className="card">
                <div className="flex justify-between items-center mb-6">
                    <h3>Invoice Impact Detail (GBP/INR)</h3>
                    <div className="flex items-center gap-2 text-xs text-secondary">
                        <Info size={14} /> Current Market Rate: <span className="text-white font-bold">108.00</span>
                    </div>
                </div>

                <div className="table-container">
                    <table className="data-table">
                        <thead>
                            <tr>
                                <th>Invoice</th>
                                <th>Supplier</th>
                                <th>Date</th>
                                <th>Purch. Rate</th>
                                <th>Current Rate</th>
                                <th align="right">Impact (GBP)</th>
                                <th>Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            {impactData.map((item) => (
                                <tr key={item.id}>
                                    <td><span className="font-bold">{item.invoiceNumber}</span></td>
                                    <td>{item.supplier}</td>
                                    <td>
                                        <div className="flex items-center gap-2">
                                            <Calendar size={12} className="text-secondary" />
                                            {format(new Date(item.date), 'MMM dd, yyyy')}
                                        </div>
                                    </td>
                                    <td className="font-mono">{item.historicalRate.toFixed(2)}</td>
                                    <td className="font-mono">{item.currentRate.toFixed(2)}</td>
                                    <td align="right">
                                        <span className={`font-bold ${item.impactValue >= 0 ? 'text-green' : 'text-rose'}`}>
                                            {item.impactValue >= 0 ? '+' : ''}£{item.impactValue.toLocaleString()}
                                        </span>
                                    </td>
                                    <td>
                                        <div className="flex items-center gap-2 text-[10px] uppercase font-bold">
                                            {item.impactValue >= 0 ? (
                                                <TrendingUp size={14} className="text-green" />
                                            ) : (
                                                <TrendingDown size={14} className="text-rose" />
                                            )}
                                            {item.impactPercentage.toFixed(1)}%
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            <style jsx>{`
                .grid { display: grid; }
                .grid-cols-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
                .gap-6 { gap: 1.5rem; }
                .mb-1 { margin-bottom: 0.25rem; }
                .mb-6 { margin-bottom: 1.5rem; }
                .mb-8 { margin-bottom: 2rem; }
                .mt-1 { margin-top: 0.25rem; }
                .text-3xl { font-size: 1.875rem; line-height: 2.25rem; }
                .text-green { color: #10b981; }
                .text-rose { color: #ef4444; }
                .animate-spin { animation: spin 1s linear infinite; }
                @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
            `}</style>
        </div>
    );
}
