'use client';

import { useState, useEffect, use } from 'react';
import { useRouter } from 'next/navigation';
import { v4 as uuidv4 } from 'uuid';
import { getSupplierById } from '@/app/services/supplierServiceDB';
import { saveSupplierContract } from '@/app/services/contractService';
import { SupplierContract } from '@/app/types/invoice';
import { Supplier } from '@/app/types/supplier';

export default function NewContractPage({ params }: { params: Promise<{ id: string }> }) {
    const router = useRouter();
    const { id: supplierId } = use(params);
    const [supplier, setSupplier] = useState<Supplier | null>(null);
    const [loading, setLoading] = useState(false);

    const [formData, setFormData] = useState({
        contractNumber: `CT-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
        contractName: 'General Supply Agreement',
        effectiveDate: new Date().toISOString().split('T')[0],
        expiryDate: new Date(new Date().setFullYear(new Date().getFullYear() + 1)).toISOString().split('T')[0],
        terms: '',
        status: 'active' as const
    });

    useEffect(() => {
        loadSupplier();
    }, [supplierId]);

    async function loadSupplier() {
        const data = await getSupplierById(supplierId);
        setSupplier(data || null);
    }

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        setLoading(true);

        try {
            const contract: SupplierContract = {
                id: uuidv4(),
                supplierId,
                supplierName: supplier?.name || '',
                contractNumber: formData.contractNumber,
                contractName: formData.contractName,
                effectiveDate: formData.effectiveDate,
                expiryDate: formData.expiryDate,
                status: formData.status,
                terms: formData.terms,
                pricingRulesSnapshot: {}, // Simplified for now
                volumeDiscounts: [],
                paymentTerms: 'Net 30',
                returnPolicy: 'Standard',
                warrantyTerms: '1 Year',
                negotiatedBy: 'System User',
                approvedBy: 'Admin',
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString()
            };

            await saveSupplierContract(contract);
            router.push(`/suppliers/${supplierId}/contracts`);
        } catch (error) {
            console.error('Error saving contract:', error);
            alert('Failed to save contract');
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="page-container">
            <div className="page-header">
                <div>
                    <h1 className="page-title">New Contract</h1>
                    <p className="page-subtitle">Register agreement with {supplier?.name || '...'}</p>
                </div>
                <button onClick={() => router.back()} className="btn">← Back</button>
            </div>

            <form onSubmit={handleSubmit}>
                <div className="glass-card" style={{ padding: '2rem', marginBottom: '1.5rem' }}>
                    <h3 style={{ marginBottom: '1.5rem', color: 'var(--text-accent)' }}>Contract Details</h3>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '1.5rem' }}>
                        <div>
                            <label>Contract Number *</label>
                            <input
                                type="text"
                                className="input-field"
                                required
                                value={formData.contractNumber}
                                onChange={(e) => setFormData({ ...formData, contractNumber: e.target.value })}
                            />
                        </div>

                        <div>
                            <label>Contract Name *</label>
                            <input
                                type="text"
                                className="input-field"
                                required
                                value={formData.contractName}
                                onChange={(e) => setFormData({ ...formData, contractName: e.target.value })}
                            />
                        </div>

                        <div>
                            <label>Effective Date *</label>
                            <input
                                type="date"
                                className="input-field"
                                required
                                value={formData.effectiveDate}
                                onChange={(e) => setFormData({ ...formData, effectiveDate: e.target.value })}
                            />
                        </div>

                        <div>
                            <label>Expiry Date *</label>
                            <input
                                type="date"
                                className="input-field"
                                required
                                value={formData.expiryDate}
                                onChange={(e) => setFormData({ ...formData, expiryDate: e.target.value })}
                            />
                        </div>

                        <div>
                            <label>Status</label>
                            <select
                                className="input-field"
                                value={formData.status}
                                onChange={(e) => setFormData({ ...formData, status: e.target.value as any })}
                            >
                                <option value="active">Active</option>
                                <option value="draft">Draft</option>
                                <option value="under_review">Under Review</option>
                            </select>
                        </div>
                    </div>

                    <div style={{ marginTop: '1.5rem' }}>
                        <label>Terms & Conditions</label>
                        <textarea
                            className="input-field"
                            rows={6}
                            value={formData.terms}
                            onChange={(e) => setFormData({ ...formData, terms: e.target.value })}
                            placeholder="Enter the key terms of the agreement..."
                        />
                    </div>
                </div>

                <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end' }}>
                    <button type="button" onClick={() => router.back()} className="btn">Cancel</button>
                    <button type="submit" className="btn-primary" disabled={loading}>
                        {loading ? 'Saving...' : 'Register Contract'}
                    </button>
                </div>
            </form>
        </div>
    );
}
