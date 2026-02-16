'use client';

import React, { useState, useEffect } from 'react';
import {
    History,
    Search,
    Filter,
    ArrowLeft,
    RefreshCw,
    Eye,
    Calendar,
    User as UserIcon,
    ArrowRight,
    Tag,
    Shield
} from 'lucide-react';
import { getAuditLogs } from '../../services/adminService';
import { AuditLog } from '../../types/invoice';
import Link from 'next/link';
import { format } from 'date-fns';

export default function AuditLogPage() {
    const [logs, setLogs] = useState<AuditLog[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null);

    useEffect(() => {
        loadLogs();
    }, []);

    const loadLogs = async () => {
        setLoading(true);
        try {
            const data = await getAuditLogs();
            setLogs(data);
        } catch (error) {
            console.error('Failed to load audit logs:', error);
        } finally {
            setLoading(false);
        }
    };

    const getActionColor = (action: string) => {
        switch (action) {
            case 'create': return '#10b981';
            case 'update': return '#3b82f6';
            case 'delete': return '#ef4444';
            case 'approve': return '#d3b167';
            default: return 'var(--text-secondary)';
        }
    };

    const filtered = logs.filter(log =>
        (log.entityDescription || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
        (log.userName || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
        (log.entityType || "").toLowerCase().includes(searchTerm.toLowerCase())
    );

    return (
        <div className="page-container">
            <header className="page-header">
                <div>
                    <Link href="/admin/users" className="text-secondary hover:text-accent flex items-center mb-2 transition-colors">
                        <ArrowLeft size={16} className="mr-1" /> Back to User Management
                    </Link>
                    <h1 className="page-title">Audit Trail</h1>
                    <p className="page-subtitle">Historical record of all system events and user actions</p>
                </div>
                <div className="flex gap-4">
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-secondary" size={18} />
                        <input
                            type="text"
                            placeholder="Search audit trail..."
                            className="input-field pl-10"
                            style={{ width: '300px' }}
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                    <button onClick={loadLogs} className="btn border border-subtle">
                        <RefreshCw size={18} className={`mr-2 ${loading ? 'animate-spin' : ''}`} /> Refresh
                    </button>
                </div>
            </header>

            <div className="grid grid-cols-12 gap-8">
                <div className="col-span-8">
                    <div className="card p-0 overflow-hidden">
                        <div className="table-container">
                            <table className="data-table">
                                <thead>
                                    <tr>
                                        <th>Timestamp</th>
                                        <th>User</th>
                                        <th>Action</th>
                                        <th>Entity</th>
                                        <th>Description</th>
                                        <th align="right">Detail</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filtered.map((log) => (
                                        <tr
                                            key={log.id}
                                            className={`cursor-pointer hover:bg-white/5 ${selectedLog?.id === log.id ? 'bg-white/5' : ''}`}
                                            onClick={() => setSelectedLog(log)}
                                        >
                                            <td className="text-[10px] text-secondary">
                                                {format(new Date(log.timestamp), 'MMM dd, HH:mm:ss')}
                                            </td>
                                            <td>
                                                <div className="flex items-center gap-2">
                                                    <div className="w-5 h-5 rounded-full bg-white/10 flex items-center justify-center text-[10px]">
                                                        {(log.userName || "?").charAt(0)}
                                                    </div>
                                                    <span className="text-xs">{log.userName || "Unknown User"}</span>
                                                </div>
                                            </td>
                                            <td>
                                                <span
                                                    className="px-2 py-0.5 rounded-full text-[8px] font-bold uppercase"
                                                    style={{ background: `${getActionColor(log.action)}22`, color: getActionColor(log.action), border: `1px solid ${getActionColor(log.action)}44` }}
                                                >
                                                    {log.action}
                                                </span>
                                            </td>
                                            <td>
                                                <div className="flex items-center gap-1 text-[10px] uppercase text-accent font-semibold">
                                                    <Tag size={10} /> {log.entityType}
                                                </div>
                                            </td>
                                            <td className="text-xs max-w-[200px] truncate">{log.entityDescription}</td>
                                            <td align="right">
                                                <button className="p-1">
                                                    <ArrowRight size={14} className="text-secondary" />
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        {filtered.length === 0 && (
                            <div className="py-20 text-center text-secondary">
                                <History size={48} className="mx-auto mb-4 opacity-20" />
                                <p>Empty audit trail.</p>
                            </div>
                        )}
                    </div>
                </div>

                <div className="col-span-4">
                    <div className="card sticky top-8">
                        <div className="flex items-center gap-2 mb-6 text-gold">
                            <Shield size={20} />
                            <h3 className="mb-0">Event Detail</h3>
                        </div>

                        {!selectedLog ? (
                            <div className="py-12 text-center text-secondary italic text-sm">
                                Select an event from the audit trail to view full change details.
                            </div>
                        ) : (
                            <div className="space-y-6">
                                <div>
                                    <label className="text-[10px] uppercase text-secondary">Information</label>
                                    <div className="mt-2 space-y-2">
                                        <div className="flex justify-between text-xs">
                                            <span className="text-secondary">Event ID:</span>
                                            <span className="font-mono text-[10px]">{selectedLog.id}</span>
                                        </div>
                                        <div className="flex justify-between text-xs">
                                            <span className="text-secondary">Timestamp:</span>
                                            <span>{format(new Date(selectedLog.timestamp), 'PPP p')}</span>
                                        </div>
                                        <div className="flex justify-between text-xs">
                                            <span className="text-secondary">Origin User:</span>
                                            <span>{selectedLog.userName} ({selectedLog.userRole})</span>
                                        </div>
                                    </div>
                                </div>

                                <div>
                                    <label className="text-[10px] uppercase text-secondary">Entity Reference</label>
                                    <div className="mt-2 p-3 bg-white/5 rounded-lg border border-white/5">
                                        <div className="text-xs font-bold text-accent">{selectedLog.entityType.toUpperCase()}</div>
                                        <div className="text-[10px] text-secondary mt-1 font-mono">{selectedLog.entityId}</div>
                                        <div className="text-sm mt-2 font-semibold">{selectedLog.entityDescription}</div>
                                    </div>
                                </div>

                                <div>
                                    <label className="text-[10px] uppercase text-secondary">Payload Changes</label>
                                    <div className="mt-2 p-3 bg-black/40 rounded-lg border border-white/5 overflow-hidden">
                                        <pre className="text-[10px] text-green font-mono whitespace-pre-wrap">
                                            {JSON.stringify(selectedLog.changes, null, 2)}
                                        </pre>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            <style jsx>{`
                .grid { display: grid; }
                .grid-cols-12 { grid-template-columns: repeat(12, minmax(0, 1fr)); }
                .col-span-8 { grid-column: span 8 / span 8; }
                .col-span-4 { grid-column: span 4 / span 4; }
                .gap-8 { gap: 2rem; }
                .pl-10 { padding-left: 2.5rem; }
                .mb-0 { margin-bottom: 0; }
                .mb-2 { margin-bottom: 0.5rem; }
                .mb-6 { margin-bottom: 1.5rem; }
                .mt-1 { margin-top: 0.25rem; }
                .mt-2 { margin-top: 0.5rem; }
                .space-y-2 > * + * { margin-top: 0.5rem; }
                .space-y-6 > * + * { margin-top: 1.5rem; }
                .animate-spin { animation: spin 1s linear infinite; }
                @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
            `}</style>
        </div>
    );
}
