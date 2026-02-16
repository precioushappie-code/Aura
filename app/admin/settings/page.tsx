'use client';

import React, { useState } from 'react';
import {
    Settings,
    ArrowLeft,
    Save,
    Building2,
    Globe,
    Bell,
    ShieldCheck,
    Coins,
    Briefcase,
    Zap
} from 'lucide-react';
import Link from 'next/link';

export default function settingsPage() {
    const [settings, setSettings] = useState({
        businessName: 'AURA Jewellery Boutique',
        baseCurrency: 'GBP',
        taxRate: 20,
        enableMultiCurrency: true,
        autoBackup: true,
        lowStockThreshold: 5,
        defaultMargin: 35,
        workshopCapacity: 80
    });

    const categories = [
        { id: 'general', name: 'General', icon: Building2 },
        { id: 'financial', name: 'Financial', icon: Coins },
        { id: 'notifications', name: 'Notifications', icon: Bell },
        { id: 'workshop', name: 'Workshop', icon: Briefcase },
        { id: 'security', name: 'Security', icon: ShieldCheck }
    ];

    const [activeTab, setActiveTab] = useState('general');

    const handleSave = () => {
        // Mock save
        alert('Settings updated successfully!');
    };

    return (
        <div className="page-container">
            <header className="page-header">
                <div>
                    <Link href="/admin/users" className="text-secondary hover:text-accent flex items-center mb-2 transition-colors">
                        <ArrowLeft size={16} className="mr-1" /> Back to Admin
                    </Link>
                    <h1 className="page-title">System Settings</h1>
                    <p className="page-subtitle">Configure business logic, margins, and global system behavior</p>
                </div>
                <button onClick={handleSave} className="btn btn-primary">
                    <Save size={18} className="mr-2" /> Save Changes
                </button>
            </header>

            <div className="grid grid-cols-12 gap-8">
                {/* Sidebar Tabs */}
                <div className="col-span-3">
                    <div className="card p-2">
                        {categories.map((cat) => (
                            <button
                                key={cat.id}
                                onClick={() => setActiveTab(cat.id)}
                                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all ${activeTab === cat.id ? 'bg-gold/10 text-gold shadow-lg' : 'text-secondary hover:bg-white/5'
                                    }`}
                            >
                                <cat.icon size={18} />
                                <span className="text-sm font-semibold">{cat.name}</span>
                            </button>
                        ))}
                    </div>
                </div>

                {/* Settings Panel */}
                <div className="col-span-9">
                    <div className="card">
                        <div className="flex items-center gap-3 mb-8 text-gold">
                            <Settings size={20} />
                            <h3 className="mb-0">{categories.find(c => c.id === activeTab)?.name} Configuration</h3>
                        </div>

                        <div className="space-y-8 max-w-2xl">
                            {activeTab === 'general' && (
                                <>
                                    <div className="form-group">
                                        <label className="block text-xs font-bold text-secondary uppercase mb-2">Business Trading Name</label>
                                        <input
                                            type="text"
                                            className="input-field"
                                            value={settings.businessName}
                                            onChange={(e) => setSettings({ ...settings, businessName: e.target.value })}
                                        />
                                    </div>
                                    <div className="form-group">
                                        <label className="block text-xs font-bold text-secondary uppercase mb-2">Base Reporting Currency</label>
                                        <div className="flex items-center gap-4">
                                            <input
                                                type="text"
                                                className="input-field w-24 text-center font-bold"
                                                value={settings.baseCurrency}
                                                readOnly
                                            />
                                            <span className="text-[10px] text-secondary">AURA v3 currently optimized for GBP reporting units.</span>
                                        </div>
                                    </div>
                                </>
                            )}

                            {activeTab === 'financial' && (
                                <>
                                    <div className="grid grid-cols-2 gap-6">
                                        <div className="form-group">
                                            <label className="block text-xs font-bold text-secondary uppercase mb-2">Standard Tax Rate (%)</label>
                                            <input
                                                type="number"
                                                className="input-field"
                                                value={settings.taxRate}
                                                onChange={(e) => setSettings({ ...settings, taxRate: parseInt(e.target.value) })}
                                            />
                                        </div>
                                        <div className="form-group">
                                            <label className="block text-xs font-bold text-secondary uppercase mb-2">Default Markup (%)</label>
                                            <input
                                                type="number"
                                                className="input-field"
                                                value={settings.defaultMargin}
                                                onChange={(e) => setSettings({ ...settings, defaultMargin: parseInt(e.target.value) })}
                                            />
                                        </div>
                                    </div>
                                    <div className="flex items-center justify-between p-4 bg-white/5 rounded-xl border border-white/5">
                                        <div>
                                            <div className="text-sm font-bold">Multi-Currency Engine</div>
                                            <div className="text-[10px] text-secondary">Track exchange rate gains/losses automatically</div>
                                        </div>
                                        <div className={`w-12 h-6 rounded-full relative cursor-pointer transition-colors ${settings.enableMultiCurrency ? 'bg-green' : 'bg-white/10'}`} onClick={() => setSettings({ ...settings, enableMultiCurrency: !settings.enableMultiCurrency })}>
                                            <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-all ${settings.enableMultiCurrency ? 'left-7' : 'left-1'}`} />
                                        </div>
                                    </div>
                                </>
                            )}

                            {activeTab === 'notifications' && (
                                <div className="space-y-4">
                                    <div className="flex items-center justify-between p-4 bg-white/5 rounded-xl border border-white/5">
                                        <div>
                                            <div className="text-sm font-bold">Low Stock Alerts</div>
                                            <div className="text-[10px] text-secondary">Notify when items fall below {settings.lowStockThreshold} units</div>
                                        </div>
                                        <div className="w-12 h-6 rounded-full bg-green relative">
                                            <div className="absolute top-1 left-7 w-4 h-4 bg-white rounded-full" />
                                        </div>
                                    </div>
                                    <div className="flex items-center justify-between p-4 bg-white/5 rounded-xl border border-white/5 opacity-50">
                                        <div>
                                            <div className="text-sm font-bold">WhatsApp Integration (Beta)</div>
                                            <div className="text-[10px] text-secondary">Send repair updates directly to customers</div>
                                        </div>
                                        <div className="text-[10px] font-bold text-accent uppercase flex items-center gap-1">
                                            <Zap size={10} /> Upgrade Required
                                        </div>
                                    </div>
                                </div>
                            )}

                            {activeTab === 'workshop' && (
                                <div className="form-group">
                                    <label className="block text-xs font-bold text-secondary uppercase mb-2">Bench Capacity Multiplier (%)</label>
                                    <input
                                        type="range"
                                        min="0"
                                        max="100"
                                        className="w-full h-1.5 bg-white/10 rounded-lg appearance-none cursor-pointer accent-gold"
                                        value={settings.workshopCapacity}
                                        onChange={(e) => setSettings({ ...settings, workshopCapacity: parseInt(e.target.value) })}
                                    />
                                    <div className="flex justify-between mt-2 text-[10px] font-bold text-secondary">
                                        <span>CONSERVATIVE</span>
                                        <span className="text-gold">{settings.workshopCapacity}%</span>
                                        <span>AGGRESSIVE</span>
                                    </div>
                                </div>
                            )}

                            {activeTab === 'security' && (
                                <div className="p-6 bg-rose/5 border border-rose/20 rounded-xl">
                                    <h4 className="text-rose mb-4 flex items-center gap-2">
                                        <ShieldCheck size={18} /> High Security Zone
                                    </h4>
                                    <p className="text-xs text-secondary mb-6 italic">
                                        Changes here affect system-wide encryption and access control. Admin verification is required per session.
                                    </p>
                                    <div className="flex items-center justify-between p-4 bg-black/40 rounded-lg">
                                        <div>
                                            <div className="text-sm font-bold">Auto-Backup on Logout</div>
                                            <div className="text-[10px] text-secondary">Ensures data persistence locally</div>
                                        </div>
                                        <div className={`w-12 h-6 rounded-full relative cursor-pointer transition-colors ${settings.autoBackup ? 'bg-green' : 'bg-white/10'}`} onClick={() => setSettings({ ...settings, autoBackup: !settings.autoBackup })}>
                                            <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-all ${settings.autoBackup ? 'left-7' : 'left-1'}`} />
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            <style jsx>{`
                .grid { display: grid; }
                .grid-cols-12 { grid-template-columns: repeat(12, minmax(0, 1fr)); }
                .col-span-3 { grid-column: span 3 / span 3; }
                .col-span-9 { grid-column: span 9 / span 9; }
                .grid-cols-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
                .gap-6 { gap: 1.5rem; }
                .gap-8 { gap: 2rem; }
                .mb-0 { margin-bottom: 0; }
                .mb-2 { margin-bottom: 0.5rem; }
                .mb-4 { margin-bottom: 1rem; }
                .mb-6 { margin-bottom: 1.5rem; }
                .mb-8 { margin-bottom: 2rem; }
                .mt-2 { margin-top: 0.5rem; }
                .space-y-4 > * + * { margin-top: 1rem; }
                .space-y-8 > * + * { margin-top: 2rem; }
                .p-2 { padding: 0.5rem; }
                .p-4 { padding: 1rem; }
                .p-6 { padding: 1.5rem; }
            `}</style>
        </div>
    );
}
