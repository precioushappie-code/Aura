'use client';

import React, { useState, useEffect } from 'react';
import {
    TrendingUp,
    TrendingDown,
    AlertTriangle,
    CheckCircle,
    Clock,
    Calendar,
    ArrowLeft,
    RefreshCw,
    Download,
    DollarSign
} from 'lucide-react';
import {
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    Legend,
    ResponsiveContainer,
    AreaChart,
    Area,
    LineChart,
    Line
} from 'recharts';
import { format, addDays, isSameDay } from 'date-fns';
import { generateCashFlowForecast } from '../../services/reportingService';
import { CashFlowForecast } from '../../types/invoice';
import Link from 'next/link';

export default function CashFlowPage() {
    const [forecast, setForecast] = useState<CashFlowForecast | null>(null);
    const [loading, setLoading] = useState(true);
    const [period, setPeriod] = useState<30 | 60 | 90>(30);

    useEffect(() => {
        loadForecast();
    }, [period]);

    const loadForecast = async () => {
        setLoading(true);
        try {
            const data = await generateCashFlowForecast(new Date(), period);
            setForecast(data);
        } catch (error) {
            console.error('Failed to load forecast:', error);
        } finally {
            setLoading(false);
        }
    };

    if (loading && !forecast) {
        return (
            <div className="page-container flex items-center justify-center min-h-[60vh]">
                <div className="flex flex-col items-center">
                    <RefreshCw className="animate-spin text-gold mb-4" size={48} />
                    <p className="text-secondary">Generating Business Intelligence...</p>
                </div>
            </div>
        );
    }

    // Prepare chart data
    const chartData = Array.from({ length: period / 5 }, (_, i) => {
        const date = addDays(new Date(), i * 5);
        const dateStr = format(date, 'yyyy-MM-dd');

        const inflows = forecast?.customerReceipts
            .filter(r => isSameDay(new Date(r.expectedDate), date)) // Simplified for visualization
            .reduce((sum, r) => sum + r.amount, 0) || 0;

        const outflows = forecast?.supplierPayments
            .filter(p => isSameDay(new Date(p.dueDate), date))
            .reduce((sum, p) => sum + p.amount, 0) || 0;

        return {
            name: format(date, 'MMM dd'),
            inflow: inflows,
            outflow: outflows,
            net: inflows - outflows
        };
    });

    const getRiskColor = (level: string) => {
        switch (level) {
            case 'critical': return '#ef4444';
            case 'caution': return '#f59e0b';
            case 'healthy': return '#10b981';
            default: return 'var(--text-accent)';
        }
    };

    return (
        <div className="page-container">
            <header className="page-header">
                <div>
                    <Link href="/" className="text-secondary hover:text-accent flex items-center mb-2 transition-colors">
                        <ArrowLeft size={16} className="mr-1" /> Back to Dashboard
                    </Link>
                    <h1 className="page-title">Cash Flow Forecasting</h1>
                    <p className="page-subtitle">30/60/90 Day Projections & Risk Analysis</p>
                </div>
                <div className="flex gap-3">
                    <select
                        value={period}
                        onChange={(e) => setPeriod(Number(e.target.value) as any)}
                        className="input-field"
                        style={{ width: 'auto', background: 'rgba(255,255,255,0.05)' }}
                    >
                        <option value={30}>30 Days</option>
                        <option value={60}>60 Days</option>
                        <option value={90}>90 Days</option>
                    </select>
                    <button onClick={loadForecast} className="btn border border-subtle">
                        <RefreshCw size={18} className={`mr-2 ${loading ? 'animate-spin' : ''}`} /> Refresh
                    </button>
                    <button className="btn btn-primary">
                        <Download size={18} className="mr-2" /> Export Report
                    </button>
                </div>
            </header>

            {forecast && (
                <div className="grid-layout">
                    {/* Key Metrics */}
                    <div className="metric-cards grid grid-cols-4 gap-4 mb-8">
                        <div className="card">
                            <label>Opening Balance</label>
                            <div className="text-2xl font-bold">£{forecast.openingBalance.toLocaleString()}</div>
                            <div className="text-xs text-secondary mt-1">Current estimated liquidity</div>
                        </div>
                        <div className="card">
                            <label>Projected Inflows</label>
                            <div className="text-2xl font-bold text-green">£{forecast.totalInflows.toLocaleString()}</div>
                            <div className="text-xs text-secondary mt-1 flex items-center">
                                <TrendingUp size={12} className="mr-1" /> Expecting {forecast.customerReceipts.length} payments
                            </div>
                        </div>
                        <div className="card">
                            <label>Projected Outflows</label>
                            <div className="text-2xl font-bold text-rose">£{forecast.totalOutflows.toLocaleString()}</div>
                            <div className="text-xs text-secondary mt-1 flex items-center">
                                <TrendingDown size={12} className="mr-1" /> {forecast.supplierPayments.length} upcoming payables
                            </div>
                        </div>
                        <div className="card" style={{ borderColor: getRiskColor(forecast.cashRiskLevel) }}>
                            <label>Net Cash Position</label>
                            <div className={`text-2xl font-bold ${forecast.netCashFlow >= 0 ? 'text-green' : 'text-rose'}`}>
                                £{forecast.netCashFlow.toLocaleString()}
                            </div>
                            <div className="text-xs mt-1" style={{ color: getRiskColor(forecast.cashRiskLevel) }}>
                                {forecast.bufferDays.toFixed(0)} Days Operating Buffer
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-3 gap-6">
                        {/* Projection Chart */}
                        <div className="card col-span-2">
                            <div className="flex justify-between items-center mb-6">
                                <h3>Inflow vs Outflow Projection</h3>
                                <div className="flex gap-4 text-xs">
                                    <span className="flex items-center"><div className="w-3 h-3 rounded-full mr-1" style={{ background: '#10b981' }}></div> Inflow</span>
                                    <span className="flex items-center"><div className="w-3 h-3 rounded-full mr-1" style={{ background: '#ef4444' }}></div> Outflow</span>
                                </div>
                            </div>
                            <div style={{ width: '100%', height: 300 }}>
                                <ResponsiveContainer>
                                    <AreaChart data={chartData}>
                                        <defs>
                                            <linearGradient id="colorInflow" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                                                <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                                            </linearGradient>
                                            <linearGradient id="colorOutflow" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="5%" stopColor="#ef4444" stopOpacity={0.3} />
                                                <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                                            </linearGradient>
                                        </defs>
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(255,255,255,0.05)" />
                                        <XAxis dataKey="name" stroke="rgba(255,255,255,0.3)" fontSize={12} tickLine={false} axisLine={false} />
                                        <YAxis stroke="rgba(255,255,255,0.3)" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(value) => `£${value}`} />
                                        <Tooltip
                                            contentStyle={{ background: 'rgba(26,5,16,0.9)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px' }}
                                            itemStyle={{ color: '#fff' }}
                                        />
                                        <Area type="monotone" dataKey="inflow" stroke="#10b981" fillOpacity={1} fill="url(#colorInflow)" />
                                        <Area type="monotone" dataKey="outflow" stroke="#ef4444" fillOpacity={1} fill="url(#colorOutflow)" />
                                    </AreaChart>
                                </ResponsiveContainer>
                            </div>
                        </div>

                        {/* Risk & Recommendations */}
                        <div className="card">
                            <h3>Risk Analysis</h3>
                            <div className="mb-6">
                                <div className="flex items-center mb-2">
                                    <AlertTriangle size={20} className="mr-2" style={{ color: getRiskColor(forecast.cashRiskLevel) }} />
                                    <span className="font-semibold uppercase tracking-wider text-sm" style={{ color: getRiskColor(forecast.cashRiskLevel) }}>
                                        {forecast.cashRiskLevel} Status
                                    </span>
                                </div>
                                <p className="text-sm text-secondary">
                                    Based on current {period} day projections, your cash buffer is {forecast.bufferDays.toFixed(0)} days.
                                </p>
                            </div>

                            <div className="space-y-4">
                                <label>AI Recommendations</label>
                                {forecast.recommendations.map((rec, i) => (
                                    <div key={i} className="flex items-start p-3 bg-white/5 rounded-lg text-sm">
                                        <CheckCircle size={16} className="text-accent mt-0.5 mr-3 flex-shrink-0" />
                                        <span>{rec}</span>
                                    </div>
                                ))}
                                {forecast.recommendations.length === 0 && (
                                    <p className="text-sm text-secondary italic">No critical actions required at this time.</p>
                                )}
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-6 mt-8">
                        {/* Upcoming Inflows */}
                        <div className="card">
                            <div className="flex justify-between items-center mb-4">
                                <h3>Scheduled Inflows</h3>
                                <Clock size={18} className="text-secondary" />
                            </div>
                            <div className="table-container">
                                <table className="data-table">
                                    <thead>
                                        <tr>
                                            <th>Date</th>
                                            <th>Source</th>
                                            <th>Customer</th>
                                            <th align="right">Amount</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {forecast.customerReceipts.slice(0, 5).map((r, i) => (
                                            <tr key={i}>
                                                <td>{format(new Date(r.expectedDate), 'MMM dd')}</td>
                                                <td><span className="px-2 py-0.5 rounded-full bg-white/5 text-[10px] uppercase">{r.source}</span></td>
                                                <td>{r.customerName}</td>
                                                <td align="right" className="font-semibold text-green">£{r.amount.toLocaleString()}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        {/* Upcoming Outflows */}
                        <div className="card">
                            <div className="flex justify-between items-center mb-4">
                                <h3>Scheduled Outflows</h3>
                                <DollarSign size={18} className="text-secondary" />
                            </div>
                            <div className="table-container">
                                <table className="data-table">
                                    <thead>
                                        <tr>
                                            <th>Date</th>
                                            <th>Supplier</th>
                                            <th>Status</th>
                                            <th align="right">Amount</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {forecast.supplierPayments.slice(0, 5).map((p, i) => (
                                            <tr key={i}>
                                                <td>{format(new Date(p.dueDate), 'MMM dd')}</td>
                                                <td>{p.supplierName}</td>
                                                <td><span className={`px-2 py-0.5 rounded-full text-[10px] uppercase ${p.status === 'confirmed' ? 'bg-green/10 text-green' : 'bg-amber/10 text-amber'}`}>{p.status}</span></td>
                                                <td align="right" className="font-semibold text-rose">£{p.amount.toLocaleString()}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            <style jsx>{`
                .grid { display: grid; }
                .grid-cols-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
                .grid-cols-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
                .grid-cols-4 { grid-template-columns: repeat(4, minmax(0, 1fr)); }
                .col-span-2 { grid-column: span 2 / span 2; }
                .gap-3 { gap: 0.75rem; }
                .gap-4 { gap: 1rem; }
                .gap-6 { gap: 1.5rem; }
                .gap-8 { gap: 2rem; }
                .items-center { align-items: center; }
                .justify-between { justify-content: space-between; }
                .mb-2 { margin-bottom: 0.5rem; }
                .mb-4 { margin-bottom: 1rem; }
                .mb-6 { margin-bottom: 1.5rem; }
                .mb-8 { margin-bottom: 2rem; }
                .mt-1 { margin-top: 0.25rem; }
                .mt-0.5 { margin-top: 0.125rem; }
                .mt-8 { margin-top: 2rem; }
                .mr-1 { margin-right: 0.25rem; }
                .mr-2 { margin-right: 0.5rem; }
                .mr-3 { margin-right: 0.75rem; }
                .p-3 { padding: 0.75rem; }
                .px-2 { padding-left: 0.5rem; padding-right: 0.5rem; }
                .py-0.5 { padding-top: 0.125rem; padding-bottom: 0.125rem; }
                .text-2xl { font-size: 1.5rem; line-height: 2rem; }
                .text-sm { font-size: 0.875rem; line-height: 1.25rem; }
                .text-xs { font-size: 0.75rem; line-height: 1rem; }
                .font-bold { font-weight: 700; }
                .font-semibold { font-weight: 600; }
                .text-green { color: #10b981; }
                .text-rose { color: #ef4444; }
                .bg-green\/10 { background-color: rgba(16, 185, 129, 0.1); }
                .bg-amber\/10 { background-color: rgba(245, 158, 11, 0.1); }
                .text-amber { color: #f59e0b; }
                .bg-white\/5 { background-color: rgba(255, 255, 255, 0.05); }
                .tracking-wider { letter-spacing: 0.05em; }
                .rounded-lg { border-radius: 0.5rem; }
                .rounded-full { border-radius: 9999px; }
                .animate-spin { animation: spin 1s linear infinite; }
                @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
            `}</style>
        </div>
    );
}
