'use client';

import React, { useState, useEffect } from 'react';

export default function SyncStatusIndicator() {
    const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);

    useEffect(() => {
        const handleOnline = () => setIsOnline(true);
        const handleOffline = () => setIsOnline(false);

        window.addEventListener('online', handleOnline);
        window.addEventListener('offline', handleOffline);

        return () => {
            window.removeEventListener('online', handleOnline);
            window.removeEventListener('offline', handleOffline);
        };
    }, []);

    return (
        <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            padding: '6px 16px',
            background: 'rgba(0, 0, 0, 0.4)',
            borderRadius: '9999px',
            border: '1px solid rgba(255, 255, 255, 0.08)',
            backdropFilter: 'blur(12px)',
            fontSize: '10px',
            fontWeight: 700,
            textTransform: 'uppercase' as const,
            letterSpacing: '0.1em',
        }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{
                    display: 'inline-block',
                    width: '8px',
                    height: '8px',
                    borderRadius: '50%',
                    background: isOnline ? '#4ade80' : '#f43f5e',
                    boxShadow: isOnline ? '0 0 6px rgba(74, 222, 128, 0.5)' : '0 0 6px rgba(244, 63, 94, 0.5)',
                }} />
                <span style={{ color: isOnline ? '#4ade80' : '#f43f5e' }}>
                    {isOnline ? 'Online' : 'Offline'}
                </span>
            </div>

            <div style={{ width: '1px', height: '12px', background: 'rgba(255,255,255,0.1)' }} />

            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ color: 'var(--color-brand-gold, #d4af37)' }}>💾</span>
                <span style={{ color: 'var(--text-secondary, #999)' }}>IndexedDB</span>
            </div>

            <div style={{ width: '1px', height: '12px', background: 'rgba(255,255,255,0.1)' }} />

            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ color: 'var(--text-accent, #b0a0d4)' }}>🔒</span>
                <span style={{ color: 'var(--text-secondary, #999)' }}>Encrypted</span>
            </div>
        </div>
    );
}
