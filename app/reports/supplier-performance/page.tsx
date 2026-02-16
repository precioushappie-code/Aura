'use client';

import React, { useState, useEffect } from 'react';
import {
    Users,
    Star,
    Truck,
    TrendingUp,
    ArrowLeft,
    RefreshCw,
    Search,
    ChevronRight,
    Award,
    ShieldCheck,
    Clock
} from 'lucide-react';
import { getSupplierPerformance } from '../../services/reportingService';
import Link from 'next/link';

export default function SupplierPerformancePage() {
    const [performance, setPerformance] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');

    useEffect(() => {
        loadPerformance();
    }, []);

    const loadPerformance = async () => {
        setLoading(true);
        try {
            const data = await getSupplierPerformance();
            setPerformance(data);
        } catch (error) {
            console.error('Failed to load supplier performance:', error);
        } finally {
            setLoading(false);
        }
    };

    const filtered = performance.filter(p =>
        p.name.toLowerCase().includes(searchTerm.toLowerCase())
    );

    if (loading && performance.length === 0) {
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
                    <h1 className="page-title">Supplier Performance</h1>
                    <p className="page-subtitle">Reliability, lead times, and sell-through analytics</p>
                </div>
                <div className="flex gap-4">
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-secondary" size={18} />
                        <input
                            type="text"
                            placeholder="Search suppliers..."
                            className="input-field pl-10"
                            style={{ width: '300px' }}
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                    <button onClick={loadPerformance} className="btn border border-subtle">
                        <RefreshCw size={18} className={`mr-2 ${loading ? 'animate-spin' : ''}`} /> Refresh
                    </button>
                </div>
            </header>

            <div className="grid gap-6">
                {filtered.map((s) => (
                    <div key={s.id} className="card group hover:border-gold/50">
                        <div className="grid grid-cols-12 gap-6 items-center">
                            <div className="col-span-3">
                                <h3 className="text-xl font-bold mb-1">{s.name}</h3>
                                <div className="flex items-center gap-2">
                                    <Star className="text-gold fill-gold" size={14} />
                                    <span className="text-sm font-semibold">{s.reliabilityScore}% Reliability</span>
                                </div>
                            </div>

                            <div className="col-span-2 border-l border-white/5 pl-6">
                                <label className="text-[10px] block mb-1">Total Spend</label>
                                <div className="text-lg font-bold">£{s.totalSpend.toLocaleString()}</div>
                                <div className="text-[10px] text-secondary">{s.itemCount} items procured</div>
                            </div>

                            <div className="col-span-2 border-l border-white/5 pl-6">
                                <label className="text-[10px] block mb-1">Avg Lead Time</label>
                                <div className="text-lg font-bold flex items-center gap-2">
                                    <Clock size={16} className="text-secondary" />
                                    {s.avgLeadTime.toFixed(1)} Days
                                </div>
                            </div>

                            <div className="col-span-2 border-l border-white/5 pl-6">
                                <label className="text-[10px] block mb-1">Sell-Through</label>
                                <div className="text-lg font-bold">{s.sellThroughRate.toFixed(1)}%</div>
                                <div className="w-full h-1 bg-white/5 rounded-full mt-2">
                                    <div className="h-full bg-green rounded-full" style={{ width: `${s.sellThroughRate}%` }} />
                                </div>
                            </div>

                            <div className="col-span-3 flex justify-end items-center gap-4">
                                <div className="text-right">
                                    <div className="flex gap-1 justify-end mb-2">
                                        <ShieldCheck size={16} className="text-green" />
                                        <Award size={16} className="text-gold" />
                                    </div>
                                    <Link href={`/suppliers/${s.id}`} className="btn text-xs bg-white/5 hover:bg-white/10">
                                        View Details <ChevronRight size={14} className="ml-1" />
                                    </Link>
                                </div>
                            </div>
                        </div>
                    </div>
                ))}

                {filtered.length === 0 && (
                    <div className="card text-center py-20 text-secondary">
                        <Users size={48} className="mx-auto mb-4 opacity-20" />
                        <p>No suppliers match your search criteria.</p>
                    </div>
                )}
            </div>

            <style jsx>{`
                .grid { display: grid; }
                .grid-cols-12 { grid-template-columns: repeat(12, minmax(0, 1fr)); }
                .col-span-3 { grid-column: span 3 / span 3; }
                .col-span-2 { grid-column: span 2 / span 2; }
                .gap-1 { gap: 0.25rem; }
                .gap-2 { gap: 0.5rem; }
                .gap-4 { gap: 1rem; }
                .gap-6 { gap: 1.5rem; }
                .items-center { align-items: center; }
                .justify-end { justify-content: flex-end; }
                .pl-6 { padding-left: 1.5rem; }
                .pl-10 { padding-left: 2.5rem; }
                .text-lg { font-size: 1.125rem; line-height: 1.75rem; }
                .text-xl { font-size: 1.25rem; line-height: 1.75rem; }
                .text-sm { font-size: 0.875rem; line-height: 1.25rem; }
                .font-bold { font-weight: 700; }
                .font-semibold { font-weight: 600; }
                .border-l { border-left-width: 1px; }
                .text-green { color: #10b981; }
                .text-gold { color: var(--color-brand-gold); }
                .bg-white\/5 { background-color: rgba(255, 255, 255, 0.05); }
                .bg-white\/10 { background-color: rgba(255, 255, 255, 0.1); }
                .rounded-full { border-radius: 9999px; }
                .animate-spin { animation: spin 1s linear infinite; }
                @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
            `}</style>
        </div>
    );
}
