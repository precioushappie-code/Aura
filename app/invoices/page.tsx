'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { SupplierInvoice } from '../types/invoice';
import { getSupplierInvoices, getInvoiceStats } from '../services/invoiceService';
import Link from 'next/link';

export default function InvoicesPage() {
    const router = useRouter();
    const [invoices, setInvoices] = useState<SupplierInvoice[]>([]);
    const [filteredInvoices, setFilteredInvoices] = useState<SupplierInvoice[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'partial' | 'paid' | 'overdue'>('all');
    const [stats, setStats] = useState({
        totalInvoices: 0,
        pending: 0,
        partial: 0,
        paid: 0,
        overdue: 0,
        totalOutstanding: 0
    });

    useEffect(() => {
        loadInvoices();
        loadStats();
    }, []);

    useEffect(() => {
        filterInvoices();
    }, [invoices, searchQuery, statusFilter]);

    async function loadInvoices() {
        setLoading(true);
        const data = await getSupplierInvoices();
        setInvoices(data);
        setLoading(false);
    }

    async function loadStats() {
        const statsData = await getInvoiceStats();
        setStats(statsData);
    }

    function filterInvoices() {
        let filtered = [...invoices];

        if (statusFilter !== 'all') {
            filtered = filtered.filter(inv => inv.status === statusFilter);
        }

        if (searchQuery) {
            const query = searchQuery.toLowerCase();
            filtered = filtered.filter(inv =>
                inv.invoiceNumber.toLowerCase().includes(query) ||
                inv.supplierName.toLowerCase().includes(query)
            );
        }

        setFilteredInvoices(filtered);
    }

    function getStatusColor(status: SupplierInvoice['status']) {
        switch (status) {
            case 'paid': return 'var(--emerald)';
            case 'pending': return 'var(--amber)';
            case 'partial': return 'var(--blue)';
            case 'overdue': return 'var(--rose)';
            default: return 'var(--text-secondary)';
        }
    }

    function formatCurrency(amount: number, currency: string = 'GBP') {
        return new Intl.NumberFormat('en-GB', {
            style: 'currency',
            currency: currency
        }).format(amount);
    }

    function formatDate(dateString: string) {
        return new Date(dateString).toLocaleDateString('en-GB', {
            day: '2-digit',
            month: 'short',
            year: 'numeric'
        });
    }

    return (
        <div className="page-container">
            {/* Header */}
            <div className="page-header">
                <div>
                    <h1 className="page-title">Supplier Invoices</h1>
                    <p className="page-subtitle">Manage incoming supplier invoices and payments</p>
                </div>
                <Link href="/invoices/new" className="btn-primary">
                    <span className="icon">📄</span>
                    New Invoice
                </Link>
            </div>

            {/* Stats Cards */}
            <div className="stats-grid">
                <div className="stat-card glass-card">
                    <div className="stat-icon" style={{ background: 'linear-gradient(135deg, var(--purple), var(--pink))' }}>
                        📊
                    </div>
                    <div className="stat-content">
                        <div className="stat-label">Total Invoices</div>
                        <div className="stat-value">{stats.totalInvoices}</div>
                    </div>
                </div>

                <div className="stat-card glass-card">
                    <div className="stat-icon" style={{ background: 'linear-gradient(135deg, var(--amber), var(--orange))' }}>
                        ⏳
                    </div>
                    <div className="stat-content">
                        <div className="stat-label">Pending</div>
                        <div className="stat-value">{stats.pending}</div>
                    </div>
                </div>

                <div className="stat-card glass-card">
                    <div className="stat-icon" style={{ background: 'linear-gradient(135deg, var(--rose), var(--red))' }}>
                        ⚠️
                    </div>
                    <div className="stat-content">
                        <div className="stat-label">Overdue</div>
                        <div className="stat-value">{stats.overdue}</div>
                    </div>
                </div>

                <div className="stat-card glass-card">
                    <div className="stat-icon" style={{ background: 'linear-gradient(135deg, var(--blue), var(--cyan))' }}>
                        💰
                    </div>
                    <div className="stat-content">
                        <div className="stat-label">Outstanding</div>
                        <div className="stat-value">{formatCurrency(stats.totalOutstanding)}</div>
                    </div>
                </div>
            </div>

            {/* Filters */}
            <div className="glass-card" style={{ padding: '1.5rem', marginBottom: '1.5rem' }}>
                <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
                    <div style={{ flex: 1, minWidth: '250px' }}>
                        <input
                            type="text"
                            placeholder="🔍 Search by invoice number or supplier..."
                            className="input-field"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>

                    <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                        {(['all', 'pending', 'partial', 'paid', 'overdue'] as const).map(status => (
                            <button
                                key={status}
                                onClick={() => setStatusFilter(status)}
                                className={`filter-chip ${statusFilter === status ? 'active' : ''}`}
                            >
                                {status.charAt(0).toUpperCase() + status.slice(1)}
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            {/* Invoice Table */}
            <div className="glass-card" style={{ overflow: 'hidden' }}>
                {loading ? (
                    <div style={{ padding: '3rem', textAlign: 'center' }}>
                        <div className="spinner"></div>
                        <p style={{ marginTop: '1rem', color: 'var(--text-secondary)' }}>Loading invoices...</p>
                    </div>
                ) : filteredInvoices.length === 0 ? (
                    <div style={{ padding: '3rem', textAlign: 'center' }}>
                        <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>📭</div>
                        <h3>No invoices found</h3>
                        <p style={{ color: 'var(--text-secondary)', marginTop: '0.5rem' }}>
                            {searchQuery || statusFilter !== 'all'
                                ? 'Try adjusting your filters'
                                : 'Create your first invoice to get started'}
                        </p>
                    </div>
                ) : (
                    <div className="table-container">
                        <table className="data-table">
                            <thead>
                                <tr>
                                    <th>Invoice #</th>
                                    <th>Supplier</th>
                                    <th>Invoice Date</th>
                                    <th>Due Date</th>
                                    <th>Amount</th>
                                    <th>Status</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredInvoices.map(invoice => (
                                    <tr key={invoice.id} className="table-row-hover">
                                        <td>
                                            <strong>{invoice.invoiceNumber}</strong>
                                        </td>
                                        <td>{invoice.supplierName}</td>
                                        <td>{formatDate(invoice.invoiceDate)}</td>
                                        <td>
                                            <span style={{
                                                color: new Date(invoice.dueDate) < new Date() && invoice.status !== 'paid'
                                                    ? 'var(--rose)'
                                                    : 'inherit'
                                            }}>
                                                {formatDate(invoice.dueDate)}
                                            </span>
                                        </td>
                                        <td>
                                            <div>
                                                <strong>{formatCurrency(invoice.convertedTotal)}</strong>
                                                {invoice.currency !== 'GBP' && (
                                                    <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                                                        {invoice.currency} {invoice.totalAmount.toFixed(2)}
                                                    </div>
                                                )}
                                            </div>
                                        </td>
                                        <td>
                                            <span
                                                className="status-badge"
                                                style={{
                                                    backgroundColor: `${getStatusColor(invoice.status)}20`,
                                                    color: getStatusColor(invoice.status),
                                                    border: `1px solid ${getStatusColor(invoice.status)}40`
                                                }}
                                            >
                                                {invoice.status.toUpperCase()}
                                            </span>
                                        </td>
                                        <td>
                                            <div style={{ display: 'flex', gap: '0.5rem' }}>
                                                <button
                                                    onClick={() => router.push(`/invoices/${invoice.id}`)}
                                                    className="btn-icon"
                                                    title="View Details"
                                                >
                                                    👁️
                                                </button>
                                                <button
                                                    onClick={() => router.push(`/invoices/${invoice.id}/process`)}
                                                    className="btn-icon"
                                                    title="Process to Inventory"
                                                    disabled={invoice.status !== 'paid'}
                                                >
                                                    📦
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            <style jsx>{`
                .stats-grid {
                    display: grid;
                    grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
                    gap: 1.5rem;
                    margin-bottom: 2rem;
                }

                .stat-card {
                    display: flex;
                    align-items: center;
                    gap: 1rem;
                    padding: 1.5rem;
                }

                .stat-icon {
                    width: 60px;
                    height: 60px;
                    border-radius: 14px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    font-size: 1.75rem;
                    flex-shrink: 0;
                }

                .stat-content {
                    flex: 1;
                }

                .stat-label {
                    font-size: 0.875rem;
                    color: var(--text-secondary);
                    margin-bottom: 0.25rem;
                }

                .stat-value {
                    font-size: 1.75rem;
                    font-weight: 700;
                    line-height: 1;
                }

                .filter-chip {
                    padding: 0.5rem 1rem;
                    border-radius: 8px;
                    border: 1px solid var(--glass-border);
                    background: var(--glass-bg);
                    color: var(--text-secondary);
                    cursor: pointer;
                    transition: all 0.2s;
                    font-size: 0.875rem;
                    font-weight: 500;
                }

                .filter-chip:hover {
                    background: var(--glass-border);
                    transform: translateY(-1px);
                }

                .filter-chip.active {
                    background: linear-gradient(135deg, var(--purple), var(--pink));
                    color: white;
                    border-color: transparent;
                }

                .status-badge {
                    padding: 0.375rem 0.75rem;
                    border-radius: 6px;
                    font-size: 0.75rem;
                    font-weight: 600;
                    text-transform: uppercase;
                    letter-spacing: 0.5px;
                    display: inline-block;
                }

                .btn-icon {
                    padding: 0.5rem;
                    border-radius: 6px;
                    border: 1px solid var(--glass-border);
                    background: var(--glass-bg);
                    cursor: pointer;
                    transition: all 0.2s;
                }

                .btn-icon:hover:not(:disabled) {
                    background: var(--glass-border);
                    transform: scale(1.1);
                }

                .btn-icon:disabled {
                    opacity: 0.4;
                    cursor: not-allowed;
                }

                .table-row-hover {
                    transition: background 0.2s;
                }

                .table-row-hover:hover {
                    background: var(--glass-border);
                }

                .spinner {
                    width: 40px;
                    height: 40px;
                    border: 3px solid var(--glass-border);
                    border-top-color: var(--purple);
                    border-radius: 50%;
                    animation: spin 0.8s linear infinite;
                    margin: 0 auto;
                }

                @keyframes spin {
                    to { transform: rotate(360deg); }
                }
            `}</style>
        </div>
    );
}
