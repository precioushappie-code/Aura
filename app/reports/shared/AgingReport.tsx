'use client';

import React, { useState, useEffect } from 'react';
import {
    Clock,
    ArrowLeft,
    RefreshCw,
    AlertCircle,
    Download,
    Filter,
    ArrowRight,
    Search,
    Calendar,
    ChevronDown
} from 'lucide-react';
import { getAgingReport } from '../../services/reportingService';
import Link from 'next/link';
import { format } from 'date-fns';

export default function AgingReportPage({ type }: { type: 'payables' | 'receivables' }) {
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        loadData();
    }, [type]);

    const loadData = async () => {
        setLoading(true);
        try {
            const report = await getAgingReport(type);
            setData(report);
        } catch (error) {
            console.error('Failed to load aging report:', error);
        } finally {
            setLoading(false);
        }
    };

    if (loading || !data) {
        return (
            <div className="page-container flex items-center justify-center min-h-[60vh]">
                <RefreshCw className="animate-spin text-gold" size={48} />
            </div>
        );
    }

    const title = type === 'payables' ? 'Payables Aging' : 'Receivables Aging';
    const subtitle = type === 'payables' ? 'Outstanding amounts due to suppliers' : 'Outstanding amounts due from customers';
    const entityLabel = type === 'payables' ? 'Supplier' : 'Customer';

    const getCategoryColor = (cat: string) => {
        switch (cat) {
            case 'current': return '#10b981';
            case '1-30': return '#3b82f6';
            case '31-60': return '#f59e0b';
            case '61-90': return '#f97316';
            case '90+': return '#ef4444';
            default: return 'var(--text-accent)';
        }
    };

    const totalOutstanding = Object.values(data.categories).reduce((sum: number, val: any) => sum + val, 0) as number;

    return (
        <div className="page-container">
            <header className="page-header">
                <div>
                    <Link href="/reports/executive" className="text-secondary hover:text-accent flex items-center mb-2 transition-colors">
                        <ArrowLeft size={16} className="mr-1" /> Back to Executive Dashboard
                    </Link>
                    <h1 className="page-title">{title}</h1>
                    <p className="page-subtitle">{subtitle} • Total: £{totalOutstanding.toLocaleString()}</p>
                </div>
                <div className="flex gap-4">
                    <button onClick={loadData} className="btn border border-subtle">
                        <RefreshCw size={18} className={`mr-2 ${loading ? 'animate-spin' : ''}`} /> Refresh
                    </button>
                    <button className="btn btn-primary">
                        <Download size={18} className="mr-2" /> Export JSON
                    </button>
                </div>
            </header>

            {/* Aging Summary Blocks */}
            <div className="grid grid-cols-5 gap-4 mb-8">
                {Object.entries(data.categories).map(([cat, amount]: [string, any]) => (
                    <div key={cat} className="card text-center" style={{ borderTop: `4px solid ${getCategoryColor(cat)}` }}>
                        <label className="text-[10px] uppercase font-bold text-secondary mb-1 block">
                            {cat === 'current' ? 'Current' : (cat === '90+' ? '90+ Days' : `${cat} Days`)}
                        </label>
                        <div className="text-xl font-bold">£{amount.toLocaleString()}</div>
                        <div className="text-[10px] mt-1 text-secondary">
                            {((amount / totalOutstanding) * 100 || 0).toFixed(1)}% of total
                        </div>
                    </div>
                ))}
            </div>

            {/* Detailed Table */}
            <div className="card">
                <div className="flex justify-between items-center mb-6">
                    <h3>Outstanding Items</h3>
                    <div className="flex gap-4">
                        <div className="flex gap-3">
                            <select className="bg-transparent border border-white/10 rounded-lg text-xs p-2 text-secondary">
                                <option>Filter by {entityLabel}</option>
                            </select>
                        </div>
                    </div>
                </div>

                <div className="table-container">
                    <table className="data-table">
                        <thead>
                            <tr>
                                <th>{entityLabel}</th>
                                <th>Reference</th>
                                <th>Due Date</th>
                                <th>Days Overdue</th>
                                <th align="right">Amount</th>
                                <th>Category</th>
                                <th>Action</th>
                            </tr>
                        </thead>
                        <tbody>
                            {data.details.sort((a: any, b: any) => b.age - a.age).map((item: any) => (
                                <tr key={item.id}>
                                    <td><span className="font-semibold">{item.entityName}</span></td>
                                    <td><span className="text-xs text-secondary">{item.reference}</span></td>
                                    <td>
                                        <div className="flex items-center gap-2">
                                            <Calendar size={12} className="text-secondary" />
                                            {format(new Date(item.dueDate), 'MMM dd, yyyy')}
                                        </div>
                                    </td>
                                    <td>
                                        <span className={`font-bold ${item.age > 0 ? 'text-rose' : 'text-green'}`}>
                                            {item.age > 0 ? `${item.age} days` : 'On Time'}
                                        </span>
                                    </td>
                                    <td align="right" className="font-bold">£{item.amount.toLocaleString()}</td>
                                    <td>
                                        <span
                                            className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase"
                                            style={{ background: `${getCategoryColor(item.category)}22`, color: getCategoryColor(item.category) }}
                                        >
                                            {item.category}
                                        </span>
                                    </td>
                                    <td>
                                        <button className="p-1 hover:text-accent transition-colors">
                                            <ArrowRight size={16} />
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                {data.details.length === 0 && (
                    <div className="py-12 text-center text-secondary italic">
                        No outstanding {type} found.
                    </div>
                )}
            </div>

            <style jsx>{`
                .grid { display: grid; }
                .grid-cols-5 { grid-template-columns: repeat(5, minmax(0, 1fr)); }
                .gap-4 { gap: 1rem; }
                .mb-1 { margin-bottom: 0.25rem; }
                .mb-6 { margin-bottom: 1.5rem; }
                .mb-8 { margin-bottom: 2rem; }
                .text-xl { font-size: 1.25rem; line-height: 1.75rem; }
                .text-[10px] { font-size: 0.625rem; }
                .font-bold { font-weight: 700; }
                .text-green { color: #10b981; }
                .text-rose { color: #ef4444; }
                .rounded-full { border-radius: 9999px; }
                .animate-spin { animation: spin 1s linear infinite; }
                @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
            `}</style>
        </div>
    );
}

export function PayablesAgingPage() {
    return <AgingReportPage type="payables" />;
}

export function ReceivablesAgingPage() {
    return <AgingReportPage type="receivables" />;
}
