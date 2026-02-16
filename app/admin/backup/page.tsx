'use client';

import React, { useState } from 'react';
import {
    Download,
    Upload,
    Database,
    ShieldAlert,
    ArrowLeft,
    CheckCircle2,
    AlertTriangle,
    RefreshCw,
    HardDrive,
    Save
} from 'lucide-react';
import { exportDatabase, importDatabase } from '../../services/backupService';
import Link from 'next/link';

export default function BackupPage() {
    const [isExporting, setIsExporting] = useState(false);
    const [isImporting, setIsImporting] = useState(false);
    const [importSuccess, setImportSuccess] = useState(false);

    const handleExport = async () => {
        setIsExporting(true);
        try {
            await exportDatabase();
        } catch (error) {
            console.error('Export failed:', error);
            alert('Backup failed to export.');
        } finally {
            setIsExporting(false);
        }
    };

    const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const confirmRestore = confirm('WARNING: This will overwrite ALL current data with the backup file. This cannot be undone. Proceed?');
        if (!confirmRestore) return;

        setIsImporting(true);
        try {
            await importDatabase(file);
            setImportSuccess(true);
            setTimeout(() => setImportSuccess(false), 5000);
        } catch (error) {
            console.error('Import failed:', error);
            alert('Failed to restore backup. Ensure file is a valid AURA backup.');
        } finally {
            setIsImporting(false);
        }
    };

    return (
        <div className="page-container">
            <header className="page-header">
                <div>
                    <Link href="/admin/users" className="text-secondary hover:text-accent flex items-center mb-2 transition-colors">
                        <ArrowLeft size={16} className="mr-1" /> Back to Admin
                    </Link>
                    <h1 className="page-title">Disaster Recovery</h1>
                    <p className="page-subtitle">Secure data backups and system restoration tools</p>
                </div>
            </header>

            <div className="grid grid-cols-2 gap-8">
                {/* Export Card */}
                <div className="card">
                    <div className="flex items-center gap-3 mb-6 text-gold">
                        <Download size={24} />
                        <h2 className="mb-0">Full Data Export</h2>
                    </div>
                    <p className="text-secondary text-sm mb-8">
                        Generate a snapshot of your entire business database including inventory, sales, customers, and financial records.
                        Keep this file in a secure external location.
                    </p>

                    <div className="bg-white/5 rounded-xl p-4 mb-8 border border-white/5">
                        <div className="flex items-center gap-3">
                            <Database className="text-accent" size={20} />
                            <div>
                                <div className="text-sm font-bold">Local Database (IndexedDB)</div>
                                <div className="text-[10px] text-secondary">AURA v3 High-Performance Repository</div>
                            </div>
                        </div>
                    </div>

                    <button
                        onClick={handleExport}
                        disabled={isExporting}
                        className="btn btn-primary w-full py-4 flex items-center justify-center gap-2"
                    >
                        {isExporting ? <RefreshCw className="animate-spin" /> : <Save size={20} />}
                        {isExporting ? 'Generating Bundle...' : 'Download Secure Backup (.json)'}
                    </button>

                    <div className="mt-4 flex items-center gap-2 text-[10px] text-secondary justify-center">
                        <ShieldAlert size={12} /> Data is encrypted and formatted for AURA recovery only.
                    </div>
                </div>

                {/* Import Card */}
                <div className="card border-rose/30">
                    <div className="flex items-center gap-3 mb-6 text-rose">
                        <Upload size={24} />
                        <h2 className="mb-0 text-rose">System Restore</h2>
                    </div>
                    <p className="text-secondary text-sm mb-8">
                        Restore your system from a previous backup file.
                        <span className="text-rose font-bold block mt-2">CAUTION: This will replace all current data.</span>
                    </p>

                    <div className="relative group border-2 border-dashed border-white/10 rounded-xl p-12 text-center hover:border-accent/40 transition-colors">
                        {isImporting ? (
                            <div className="flex flex-col items-center">
                                <RefreshCw className="animate-spin text-gold mb-4" size={32} />
                                <p className="text-sm font-bold">Restoring Repositories...</p>
                            </div>
                        ) : importSuccess ? (
                            <div className="flex flex-col items-center text-green">
                                <CheckCircle2 className="mb-4" size={32} />
                                <p className="text-sm font-bold">Restore Complete!</p>
                                <p className="text-[10px]">Reloading application state...</p>
                            </div>
                        ) : (
                            <>
                                <HardDrive className="mx-auto mb-4 text-secondary group-hover:text-accent transition-colors" size={48} />
                                <label className="cursor-pointer">
                                    <span className="text-accent font-bold">Click to select backup file</span>
                                    <input
                                        type="file"
                                        accept=".json"
                                        className="hidden"
                                        onChange={handleImport}
                                    />
                                </label>
                                <p className="text-[10px] text-secondary mt-2">Maximum file size: 50MB</p>
                            </>
                        )}
                    </div>

                    <div className="mt-8 p-4 bg-rose/5 rounded-lg border border-rose/10 flex items-start gap-3">
                        <AlertTriangle className="text-rose shrink-0" size={18} />
                        <p className="text-[10px] text-rose">
                            Restoring will disrupt any active workshop jobs or sales. Ensure no other users are currently transacting before starting a restore.
                        </p>
                    </div>
                </div>
            </div>

            <style jsx>{`
                .grid { display: grid; }
                .grid-cols-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
                .gap-8 { gap: 2rem; }
                .mb-0 { margin-bottom: 0; }
                .mb-2 { margin-bottom: 0.5rem; }
                .mb-4 { margin-bottom: 1rem; }
                .mb-6 { margin-bottom: 1.5rem; }
                .mb-8 { margin-bottom: 2rem; }
                .mt-2 { margin-top: 0.5rem; }
                .mt-4 { margin-top: 1rem; }
                .mt-8 { margin-top: 2rem; }
                .py-4 { padding-top: 1rem; padding-bottom: 1rem; }
                .p-4 { padding: 1rem; }
                .p-12 { padding: 3rem; }
                .shrink-0 { flex-shrink: 0; }
                .animate-spin { animation: spin 1s linear infinite; }
                @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
            `}</style>
        </div>
    );
}
