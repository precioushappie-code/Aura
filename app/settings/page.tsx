"use client";
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function SettingsRedirect() {
    const router = useRouter();
    useEffect(() => { router.replace('/admin/settings'); }, [router]);
    return (
        <div className="container" style={{ padding: '4rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
            Redirecting to Settings...
        </div>
    );
}
