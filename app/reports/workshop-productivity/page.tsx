'use client';

import React, { useState, useEffect } from 'react';
import {
    Hammer,
    ArrowLeft,
    RefreshCw,
    TrendingUp,
    CheckCircle2,
    Clock,
    Briefcase,
    BarChart3,
    Zap,
    Users
} from 'lucide-react';
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
    LineChart, Line
} from 'recharts';
import { getWorkshopProductivity } from '../../services/reportingService';
import Link from 'next/link';

export default function WorkshopProductivityPage() {
    const [productivity, setProductivity] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        loadProductivity();
    }, []);

    const loadProductivity = async () => {
        setLoading(true);
        try {
            const data = await getWorkshopProductivity();
            setProductivity(data);
        } catch (error) {
            console.error('Failed to load workshop productivity:', error);
        } finally {
            setLoading(false);
        }
    };

    const totalRepairs = productivity.reduce((sum, p) => sum + p.repairsCount, 0);
    const totalCustoms = productivity.reduce((sum, p) => sum + p.customsCount, 0);
    const totalRevenue = productivity.reduce((sum, p) => sum + p.revenue, 0);

    const avgCompletionRate = productivity.reduce((sum, p) => {
        const rate = (p.repairsCompleted + p.customsCompleted) / (p.repairsCount + p.customsCount || 1);
        return sum + rate;
    }, 0) / (productivity.filter(p => p.repairsCount + p.customsCount > 0).length || 1);

    if (loading && productivity.length === 0) {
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
                    <h1 className="page-title">Workshop Productivity</h1>
                    <p className="page-subtitle">Repair & custom order throughput and efficiency metrics</p>
                </div>
                <div className="flex gap-4">
                    <button onClick={loadProductivity} className="btn border border-subtle">
                        <RefreshCw size={18} className={`mr-2 ${loading ? 'animate-spin' : ''}`} /> Refresh
                    </button>
                </div>
            </header>

            {/* Performance KPIs */}
            <div className="grid grid-cols-4 gap-6 mb-8">
                <div className="card">
                    <div className="flex justify-between items-start mb-2">
                        <label className="text-[10px] uppercase font-bold text-secondary">Total Job Intake</label>
                        <Briefcase size={16} className="text-accent" />
                    </div>
                    <div className="text-3xl font-bold">{totalRepairs + totalCustoms}</div>
                    <div className="text-[10px] text-secondary mt-1">{totalRepairs} Repairs • {totalCustoms} Custom</div>
                </div>
                <div className="card">
                    <div className="flex justify-between items-start mb-2">
                        <label className="text-[10px] uppercase font-bold text-secondary">Avg Completion</label>
                        <Zap size={16} className="text-gold" />
                    </div>
                    <div className="text-3xl font-bold">{(avgCompletionRate * 100).toFixed(1)}%</div>
                    <div className="text-[10px] text-secondary mt-1">Efficiency across all stages</div>
                </div>
                <div className="card">
                    <div className="flex justify-between items-start mb-2">
                        <label className="text-[10px] uppercase font-bold text-secondary">Workshop Revenue</label>
                        <TrendingUp size={16} className="text-green" />
                    </div>
                    <div className="text-3xl font-bold text-green">£{totalRevenue.toLocaleString()}</div>
                    <div className="text-[10px] text-secondary mt-1">Repair fees & custom charges</div>
                </div>
                <div className="card">
                    <div className="flex justify-between items-start mb-2">
                        <label className="text-[10px] uppercase font-bold text-secondary">Active Bench Load</label>
                        <Users size={16} className="text-blue" />
                    </div>
                    <div className="text-3xl font-bold">84%</div>
                    <div className="text-[10px] text-secondary mt-1">Optimal: 75-85%</div>
                </div>
            </div>

            <div className="grid grid-cols-2 gap-8 mb-8">
                <div className="card">
                    <h3>Volume Analysis (Jobs per Month)</h3>
                    <div className="h-[300px] mt-6">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={productivity}>
                                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                                <XAxis dataKey="month" stroke="rgba(255,255,255,0.5)" fontSize={12} tickLine={false} axisLine={false} />
                                <YAxis stroke="rgba(255,255,255,0.5)" fontSize={12} tickLine={false} axisLine={false} />
                                <Tooltip
                                    contentStyle={{ background: '#1a0510', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px' }}
                                />
                                <Legend wrapperStyle={{ paddingTop: '20px' }} />
                                <Bar dataKey="repairsCount" name="Repairs" fill="#d3b167" radius={[4, 4, 0, 0]} />
                                <Bar dataKey="customsCount" name="Custom Orders" fill="#b19388" radius={[4, 4, 0, 0]} />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                <div className="card">
                    <h3>Revenue Contribution</h3>
                    <div className="h-[300px] mt-6">
                        <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={productivity}>
                                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                                <XAxis dataKey="month" stroke="rgba(255,255,255,0.5)" fontSize={12} tickLine={false} axisLine={false} />
                                <YAxis stroke="rgba(255,255,255,0.5)" fontSize={12} tickLine={false} axisLine={false} />
                                <Tooltip
                                    contentStyle={{ background: '#1a0510', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px' }}
                                />
                                <Line type="monotone" dataKey="revenue" stroke="#d3b167" strokeWidth={3} dot={{ fill: '#d3b167', r: 4 }} activeDot={{ r: 6 }} />
                            </LineChart>
                        </ResponsiveContainer>
                    </div>
                </div>
            </div>

            <div className="card">
                <h3>Monthly Efficiency Table</h3>
                <div className="table-container mt-6">
                    <table className="data-table">
                        <thead>
                            <tr>
                                <th>Month</th>
                                <th>Intake (Total)</th>
                                <th>Completed</th>
                                <th>Comp. Rate</th>
                                <th align="right">Revenue</th>
                                <th>Health</th>
                            </tr>
                        </thead>
                        <tbody>
                            {productivity.filter(p => p.repairsCount + p.customsCount > 0).map((p) => {
                                const total = p.repairsCount + p.customsCount;
                                const comp = p.repairsCompleted + p.customsCompleted;
                                const rate = (comp / total) * 100;
                                return (
                                    <tr key={p.month}>
                                        <td><span className="font-bold">{p.month}</span></td>
                                        <td>{total}</td>
                                        <td>{comp}</td>
                                        <td>
                                            <div className="flex items-center gap-2">
                                                <div className="w-16 h-1.5 bg-white/5 rounded-full">
                                                    <div className="h-full bg-accent rounded-full" style={{ width: `${rate}%` }} />
                                                </div>
                                                <span className="text-xs">{rate.toFixed(0)}%</span>
                                            </div>
                                        </td>
                                        <td align="right" className="font-bold">£{p.revenue.toLocaleString()}</td>
                                        <td>
                                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${rate > 80 ? 'bg-green/10 text-green' : 'bg-gold/10 text-gold'}`}>
                                                {rate > 80 ? 'Optimal' : 'Standard'}
                                            </span>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </div>

            <style jsx>{`
                .grid { display: grid; }
                .grid-cols-4 { grid-template-columns: repeat(4, minmax(0, 1fr)); }
                .grid-cols-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
                .gap-6 { gap: 1.5rem; }
                .gap-8 { gap: 2rem; }
                .mb-1 { margin-bottom: 0.25rem; }
                .mb-2 { margin-bottom: 0.5rem; }
                .mb-8 { margin-bottom: 2rem; }
                .mt-1 { margin-top: 0.25rem; }
                .mt-6 { margin-top: 1.5rem; }
                .text-3xl { font-size: 1.875rem; line-height: 2.25rem; }
                .text-green { color: #10b981; }
                .text-gold { color: var(--color-brand-gold); }
                .text-accent { color: var(--text-accent); }
                .text-blue { color: #3b82f6; }
                .animate-spin { animation: spin 1s linear infinite; }
                @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
            `}</style>
        </div>
    );
}
