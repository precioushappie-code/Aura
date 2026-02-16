'use client';

import { useState, useEffect, use } from 'react';
import { useRouter } from 'next/navigation';
import { getContractsBySupplier, getSupplierContracts } from '@/app/services/contractService';
import { getSupplierById } from '@/app/services/supplierServiceDB';
import { SupplierContract } from '@/app/types/invoice';
import { Supplier } from '@/app/types/supplier';
import Link from 'next/link';

export default function SupplierContractsPage({ params }: { params: Promise<{ id: string }> }) {
    const router = useRouter();
    const { id: supplierId } = use(params);
    const [contracts, setContracts] = useState<SupplierContract[]>([]);
    const [supplier, setSupplier] = useState<Supplier | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        loadData();
    }, [supplierId]);

    async function loadData() {
        setLoading(true);
        const [contractsData, supplierData] = await Promise.all([
            getContractsBySupplier(supplierId),
            getSupplierById(supplierId)
        ]);
        setContracts(contractsData);
        setSupplier(supplierData || null);
        setLoading(false);
    }

    function getStatusColor(status: SupplierContract['status']) {
        switch (status) {
            case 'active': return 'var(--emerald)';
            case 'expired': return 'var(--amber)';
            case 'terminated': return 'var(--rose)';
            default: return 'var(--text-secondary)';
        }
    }

    function formatDate(dateString: string) {
        if (!dateString) return '-';
        return new Date(dateString).toLocaleDateString('en-GB', {
            day: '2-digit',
            month: 'short',
            year: 'numeric'
        });
    }

    const isExpiringSoon = (expiryDate: string) => {
        const today = new Date();
        const expiry = new Date(expiryDate);
        const diffDays = Math.floor((expiry.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
        return diffDays >= 0 && diffDays <= 30;
    };

    return (
        <div className="page-container">
            <div className="page-header">
                <div>
                    <h1 className="page-title">Supplier Contracts</h1>
                    <p className="page-subtitle">
                        {supplier ? `Managing agreements for ${supplier.name}` : 'Loading supplier...'}
                    </p>
                </div>
                <div style={{ display: 'flex', gap: '1rem' }}>
                    <button onClick={() => router.back()} className="btn">Back</button>
                    <Link href={`/suppliers/${supplierId}/contracts/new`} className="btn-primary">
                        ➕ Register New Contract
                    </Link>
                </div>
            </div>

            {loading ? (
                <div className="glass-card" style={{ padding: '3rem', textAlign: 'center' }}>
                    <div className="spinner"></div>
                </div>
            ) : contracts.length === 0 ? (
                <div className="glass-card" style={{ padding: '4rem', textAlign: 'center' }}>
                    <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>📝</div>
                    <h3>No contracts found</h3>
                    <p style={{ color: 'var(--text-secondary)', marginTop: '0.5rem' }}>
                        Register the first contract for this supplier to track pricing and terms.
                    </p>
                    <Link href={`/suppliers/${supplierId}/contracts/new`} className="btn-primary" style={{ marginTop: '1.5rem' }}>
                        Get Started
                    </Link>
                </div>
            ) : (
                <div className="glass-card" style={{ overflow: 'hidden' }}>
                    <div className="table-container">
                        <table className="data-table">
                            <thead>
                                <tr>
                                    <th>Contract #</th>
                                    <th>Name</th>
                                    <th>Effective Date</th>
                                    <th>Expiry Date</th>
                                    <th>Status</th>
                                    <th>Alerts</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {contracts.map((contract) => (
                                    <tr key={contract.id} className="table-row-hover">
                                        <td><strong>{contract.contractNumber}</strong></td>
                                        <td>{contract.contractName}</td>
                                        <td>{formatDate(contract.effectiveDate)}</td>
                                        <td style={{ color: isExpiringSoon(contract.expiryDate) ? 'var(--amber)' : 'inherit' }}>
                                            {formatDate(contract.expiryDate)}
                                        </td>
                                        <td>
                                            <span
                                                className="status-badge"
                                                style={{
                                                    backgroundColor: `${getStatusColor(contract.status)}20`,
                                                    color: getStatusColor(contract.status),
                                                    border: `1px solid ${getStatusColor(contract.status)}40`
                                                }}
                                            >
                                                {contract.status.toUpperCase()}
                                            </span>
                                        </td>
                                        <td>
                                            {isExpiringSoon(contract.expiryDate) && contract.status === 'active' && (
                                                <span style={{ color: 'var(--amber)', fontSize: '0.75rem', fontWeight: 'bold' }}>
                                                    ⚠️ EXPIRING SOON
                                                </span>
                                            )}
                                            {new Date(contract.expiryDate) < new Date() && contract.status === 'active' && (
                                                <span style={{ color: 'var(--rose)', fontSize: '0.75rem', fontWeight: 'bold' }}>
                                                    🚨 EXPIRED
                                                </span>
                                            )}
                                        </td>
                                        <td>
                                            <button className="btn-icon">👁️</button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            <style jsx>{`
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
                }
                .btn-icon:hover {
                    background: rgba(255, 255, 255, 0.1);
                }
                .spinner {
                    width: 40px;
                    height: 40px;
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
