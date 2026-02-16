"use client";
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function WorkshopRedirect() {
    const router = useRouter();
    useEffect(() => { router.replace('/repairs'); }, [router]);
    return (
        <div className="container" style={{ padding: '4rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
            Redirecting to Workshop (Repairs)...
        </div>
    );
}
