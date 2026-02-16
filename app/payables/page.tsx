'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { getPayablesAgingReport, AgingReport } from '../services/payablesService';
import * as XLSX from 'xlsx';

export default function PayablesPage() {
    const router = useRouter();
    const [report, setReport] = useState<AgingReport[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedSuppliers, setSelectedSuppliers] = useState<string[]>([]);

    useEffect(() => {
        loadReport();
    }, []);

    async function loadReport() {
        setLoading(true);
        const data = await getPayablesAgingReport();
        setReport(data);
        setLoading(false);
    }

    function formatCurrency(amount: number) {
        return new Intl.NumberFormat('en-GB', {
            style: 'currency',
            currency: 'GBP'
        }).format(amount);
    }

    function exportToExcel() {
        const worksheetData = report.map(r => ({
            'Supplier': r.supplierName,
            'Current (0-30)': r.buckets['0-30'],
            '31-60 Days': r.buckets['31-60'],
            '61-90 Days': r.buckets['61-90'],
            '90+ Days': r.buckets['90+'],
            'Total Outstanding': r.totalOutstanding
        }));

        const worksheet = XLSX.utils.json_to_sheet(worksheetData);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, 'Payables Aging');
        XLSX.writeFile(workbook, `AURA_Payables_Aging_${new Date().toISOString().split('T')[0]}.xlsx`);
    }

    const totalPayables = report.reduce((sum, r) => sum + r.totalOutstanding, 0);
    const overduePayables = report.reduce((sum, r) => sum + r.buckets['31-60'] + r.buckets['61-90'] + r.buckets['90+'], 0);

    return (
        <div className="page-container">
            <div className="page-header">
                <div>
                    <h1 className="page-title">Supplier Payables</h1>
                    <p className="page-subtitle">Track outstanding balances and aging reports</p>
                </div>
                <div style={{ display: 'flex', gap: '1rem' }}>
                    <button onClick={exportToExcel} className="btn" style={{ background: 'var(--blue)', color: 'white' }}>
                        📊 Export Excel
                    </button>
                    <button className="btn-primary">
                        💳 Batch Payment
                    </button>
                </div>
            </div>

            <div className="stats-grid">
                <div className="stat-card glass-card">
                    <div className="stat-icon" style={{ background: 'linear-gradient(135deg, var(--emerald), var(--green))' }}>
                        💰
                    </div>
                    <div className="stat-content">
                        <div className="stat-label">Total Payables</div>
                        <div className="stat-value">{formatCurrency(totalPayables)}</div>
                    </div>
                </div>

                <div className="stat-card glass-card">
                    <div className="stat-icon" style={{ background: 'linear-gradient(135deg, var(--rose), var(--red))' }}>
                        ⚠️
                    </div>
                    <div className="stat-content">
                        <div className="stat-label">Overdue ({'>'}30 Days)</div>
                        <div className="stat-value">{formatCurrency(overduePayables)}</div>
                    </div>
                </div>

                <div className="stat-card glass-card">
                    <div className="stat-icon" style={{ background: 'linear-gradient(135deg, var(--amber), var(--orange))' }}>
                        🏢
                    </div>
                    <div className="stat-content">
                        <div className="stat-label">Suppliers with Balance</div>
                        <div className="stat-value">{report.length}</div>
                    </div>
                </div>
            </div>

            <div className="glass-card" style={{ padding: '0', overflow: 'hidden' }}>
                <div className="table-container">
                    <table className="data-table">
                        <thead>
                            <tr>
                                <th style={{ width: '50px' }}>
                                    <input
                                        type="checkbox"
                                        onChange={(e) => {
                                            if (e.target.checked) setSelectedSuppliers(report.map(r => r.supplierId));
                                            else setSelectedSuppliers([]);
                                        }}
                                        checked={selectedSuppliers.length === report.length && report.length > 0}
                                    />
                                </th>
                                <th>Supplier</th>
                                <th>0-30 Days</th>
                                <th>31-60 Days</th>
                                <th>61-90 Days</th>
                                <th>90+ Days</th>
                                <th>Total O/S</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <tr>
                                    <td colSpan={8} style={{ textAlign: 'center', padding: '3rem' }}>
                                        <div className="spinner"></div>
                                        <p style={{ marginTop: '1rem', color: 'var(--text-secondary)' }}>Loading aging report...</p>
                                    </td>
                                </tr>
                            ) : report.length === 0 ? (
                                <tr>
                                    <td colSpan={8} style={{ textAlign: 'center', padding: '3rem' }}>
                                        <p style={{ color: 'var(--text-secondary)' }}>No outstanding payables found.</p>
                                    </td>
                                </tr>
                            ) : (
                                report.map((item) => (
                                    <tr key={item.supplierId} className="table-row-hover">
                                        <td>
                                            <input
                                                type="checkbox"
                                                checked={selectedSuppliers.includes(item.supplierId)}
                                                onChange={(e) => {
                                                    if (e.target.checked) setSelectedSuppliers([...selectedSuppliers, item.supplierId]);
                                                    else setSelectedSuppliers(selectedSuppliers.filter(id => id !== item.supplierId));
                                                }}
                                            />
                                        </td>
                                        <td>
                                            <strong>{item.supplierName}</strong>
                                        </td>
                                        <td style={{ color: 'var(--emerald)' }}>{formatCurrency(item.buckets['0-30'])}</td>
                                        <td style={{ color: item.buckets['31-60'] > 0 ? 'var(--amber)' : 'inherit' }}>
                                            {formatCurrency(item.buckets['31-60'])}
                                        </td>
                                        <td style={{ color: item.buckets['61-90'] > 0 ? 'var(--orange)' : 'inherit' }}>
                                            {formatCurrency(item.buckets['61-90'])}
                                        </td>
                                        <td style={{ color: item.buckets['90+'] > 0 ? 'var(--rose)' : 'inherit' }}>
                                            {formatCurrency(item.buckets['90+'])}
                                        </td>
                                        <td>
                                            <strong>{formatCurrency(item.totalOutstanding)}</strong>
                                        </td>
                                        <td>
                                            <button
                                                className="btn-icon"
                                                title="View Supplier Invoices"
                                                onClick={() => router.push(`/invoices?supplierId=${item.supplierId}`)}
                                            >
                                                👁️
                                            </button>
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

                .table-row-hover:hover {
                    background: rgba(255, 255, 255, 0.05);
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

                .btn-icon {
                    background: none;
                    border: none;
                    cursor: pointer;
                    font-size: 1.2rem;
                    padding: 0.25rem;
                    border-radius: 4px;
                    transition: background 0.2s;
                }

                .btn-icon:hover {
                    background: rgba(255, 255, 255, 0.1);
                }
            `}</style>
        </div>
    );
}
