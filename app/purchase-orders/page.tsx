'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { getPurchaseOrders, getPOStats } from '../services/purchaseOrderService';
import { PurchaseOrder } from '../types/invoice';
import Link from 'next/link';

export default function PurchaseOrdersPage() {
    const router = useRouter();
    const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>([]);
    const [filteredPOs, setFilteredPOs] = useState<PurchaseOrder[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState<'all' | 'draft' | 'sent' | 'partial' | 'received'>('all');
    const [stats, setStats] = useState({
        totalPOs: 0,
        draft: 0,
        sent: 0,
        partial: 0,
        received: 0,
        totalAmount: 0
    });

    useEffect(() => {
        loadPOs();
        loadStats();
    }, []);

    useEffect(() => {
        filterPOs();
    }, [purchaseOrders, searchQuery, statusFilter]);

    async function loadPOs() {
        setLoading(true);
        const data = await getPurchaseOrders();
        setPurchaseOrders(data);
        setLoading(false);
    }

    async function loadStats() {
        const statsData = await getPOStats();
        setStats(statsData);
    }

    function filterPOs() {
        let filtered = [...purchaseOrders];

        if (statusFilter !== 'all') {
            filtered = filtered.filter(po => po.status === statusFilter);
        }

        if (searchQuery) {
            const query = searchQuery.toLowerCase();
            filtered = filtered.filter(po =>
                po.poNumber.toLowerCase().includes(query) ||
                po.supplierName.toLowerCase().includes(query)
            );
        }

        setFilteredPOs(filtered);
    }

    function getStatusColor(status: PurchaseOrder['status']) {
        switch (status) {
            case 'received': return 'var(--emerald)';
            case 'sent': return 'var(--blue)';
            case 'partial': return 'var(--amber)';
            case 'draft': return 'var(--text-secondary)';
            case 'cancelled': return 'var(--rose)';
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
        if (!dateString) return '-';
        return new Date(dateString).toLocaleDateString('en-GB', {
            day: '2-digit',
            month: 'short',
            year: 'numeric'
        });
    }

    return (
        <div className="page-container">
            <div className="page-header">
                <div>
                    <h1 className="page-title">Purchase Orders</h1>
                    <p className="page-subtitle">Manage procurement and supplier orders</p>
                </div>
                <Link href="/purchase-orders/new" className="btn-primary">
                    <span style={{ marginRight: '0.5rem' }}>➕</span>
                    New Purchase Order
                </Link>
            </div>

            <div className="stats-grid">
                <div className="stat-card glass-card">
                    <div className="stat-icon" style={{ background: 'linear-gradient(135deg, var(--purple), var(--pink))' }}>
                        📦
                    </div>
                    <div className="stat-content">
                        <div className="stat-label">Total Orders</div>
                        <div className="stat-value">{stats.totalPOs}</div>
                    </div>
                </div>

                <div className="stat-card glass-card">
                    <div className="stat-icon" style={{ background: 'linear-gradient(135deg, var(--blue), var(--cyan))' }}>
                        📤
                    </div>
                    <div className="stat-content">
                        <div className="stat-label">Sent</div>
                        <div className="stat-value">{stats.sent}</div>
                    </div>
                </div>

                <div className="stat-card glass-card">
                    <div className="stat-icon" style={{ background: 'linear-gradient(135deg, var(--amber), var(--orange))' }}>
                        ⏳
                    </div>
                    <div className="stat-content">
                        <div className="stat-label">Partial</div>
                        <div className="stat-value">{stats.partial}</div>
                    </div>
                </div>

                <div className="stat-card glass-card">
                    <div className="stat-icon" style={{ background: 'linear-gradient(135deg, var(--emerald), var(--green))' }}>
                        ✅
                    </div>
                    <div className="stat-content">
                        <div className="stat-label">Received</div>
                        <div className="stat-value">{stats.received}</div>
                    </div>
                </div>
            </div>

            <div className="glass-card" style={{ padding: '1.5rem', marginBottom: '1.5rem' }}>
                <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
                    <div style={{ flex: 1, minWidth: '250px' }}>
                        <input
                            type="text"
                            placeholder="🔍 Search PO number or supplier..."
                            className="input-field"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>

                    <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                        {(['all', 'draft', 'sent', 'partial', 'received'] as const).map(status => (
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

            <div className="glass-card" style={{ overflow: 'hidden' }}>
                <div className="table-container">
                    <table className="data-table">
                        <thead>
                            <tr>
                                <th>PO Number</th>
                                <th>Supplier</th>
                                <th>Order Date</th>
                                <th>Expected Date</th>
                                <th>Amount</th>
                                <th>Status</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <tr>
                                    <td colSpan={7} style={{ textAlign: 'center', padding: '3rem' }}>
                                        <div className="spinner"></div>
                                        <p style={{ marginTop: '1rem', color: 'var(--text-secondary)' }}>Loading purchase orders...</p>
                                    </td>
                                </tr>
                            ) : filteredPOs.length === 0 ? (
                                <tr>
                                    <td colSpan={7} style={{ textAlign: 'center', padding: '3rem' }}>
                                        <p style={{ color: 'var(--text-secondary)' }}>No purchase orders found.</p>
                                    </td>
                                </tr>
                            ) : (
                                filteredPOs.map((po) => (
                                    <tr key={po.id} className="table-row-hover">
                                        <td>
                                            <strong>{po.poNumber}</strong>
                                        </td>
                                        <td>{po.supplierName}</td>
                                        <td>{formatDate(po.orderDate)}</td>
                                        <td>{formatDate(po.expectedDeliveryDate)}</td>
                                        <td>{formatCurrency(po.totalAmount, po.currency)}</td>
                                        <td>
                                            <span
                                                className="status-badge"
                                                style={{
                                                    backgroundColor: `${getStatusColor(po.status)}20`,
                                                    color: getStatusColor(po.status),
                                                    border: `1px solid ${getStatusColor(po.status)}40`
                                                }}
                                            >
                                                {po.status.toUpperCase()}
                                            </span>
                                        </td>
                                        <td>
                                            <div style={{ display: 'flex', gap: '0.5rem' }}>
                                                <button
                                                    className="btn-icon"
                                                    title="View Details"
                                                    onClick={() => router.push(`/purchase-orders/${po.id}`)}
                                                >
                                                    👁️
                                                </button>
                                                <button
                                                    className="btn-icon"
                                                    title="Receive Items"
                                                    onClick={() => router.push(`/purchase-orders/${po.id}?action=receive`)}
                                                    disabled={po.status === 'received' || po.status === 'cancelled'}
                                                >
                                                    📦
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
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
                    border: 1px solid rgba(255, 255, 255, 0.1);
                    background: rgba(255, 255, 255, 0.05);
                    color: var(--text-secondary);
                    cursor: pointer;
                    transition: all 0.2s;
                    font-size: 0.875rem;
                }

                .filter-chip.active {
                    background: linear-gradient(135deg, var(--purple), var(--pink));
                    color: white;
                    border-color: transparent;
                }

                .status-badge {
                    padding: 0.25rem 0.5rem;
                    border-radius: 4px;
                    font-size: 0.75rem;
                    font-weight: 600;
                    display: inline-block;
                }

                .btn-icon {
                    background: none;
                    border: none;
                    cursor: pointer;
                    font-size: 1.2rem;
                    padding: 0.25rem;
                    border-radius: 4px;
                    transition: background 0.2s;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                }

                .btn-icon:hover:not(:disabled) {
                    background: rgba(255, 255, 255, 0.1);
                }

                .btn-icon:disabled {
                    opacity: 0.3;
                    cursor: not-allowed;
                }

                .spinner {
                    width: 30px;
                    height: 30px;
                    border: 3px solid rgba(255, 255, 255, 0.1);
                    border-top-color: var(--color-brand-gold);
                    border-radius: 50%;
                    animation: spin 1s linear infinite;
                    margin: 0 auto;
                }

                @keyframes spin {
                    to { transform: rotate(360deg); }
                }
            `}</style>
        </div>
    );
}
