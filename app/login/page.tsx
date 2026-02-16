
"use client";

import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useRouter } from 'next/navigation';
import { User } from '../types/invoice';

type UserRole = User['role'];

export default function LoginPage() {
    const { login } = useAuth();
    const router = useRouter();
    const [email, setEmail] = useState('');
    const [role, setRole] = useState<UserRole>('admin');

    const handleLogin = (e: React.FormEvent) => {
        e.preventDefault();
        if (!email) {
            alert("Please enter an email");
            return;
        }

        login(email, role);
        router.push('/');
    };

    return (
        <div style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            minHeight: '100vh',
            background: '#1a1a1a',
            color: 'white'
        }}>
            <div className="glass-card" style={{ padding: '3rem', width: '100%', maxWidth: '400px', textAlign: 'center' }}>
                <h1 style={{ marginBottom: '0.5rem', fontFamily: '"Playfair Display", serif', color: 'var(--color-brand-gold)' }}>AURA</h1>
                <p style={{ marginBottom: '2rem', color: 'var(--text-secondary)' }}>Jewellery Business OS</p>

                <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '1rem', textAlign: 'left' }}>
                    <div>
                        <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.9rem' }}>Email Address</label>
                        <input
                            type="email"
                            className="input-field"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="user@example.com"
                            required
                        />
                    </div>

                    <div>
                        <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.9rem' }}>Select Role</label>
                        <select
                            className="input-field"
                            value={role}
                            onChange={(e) => setRole(e.target.value as UserRole)}
                        >
                            <option value="admin">Admin (Full Access)</option>
                            <option value="manager">Manager</option>
                            <option value="sales">Sales Staff</option>
                            <option value="purchasing">Purchasing Officer</option>
                            <option value="accountant">Accountant</option>
                            <option value="workshop">Workshop</option>
                            <option value="viewer">Viewer</option>
                        </select>
                    </div>

                    <button
                        type="submit"
                        className="btn-primary"
                        style={{ marginTop: '1rem', padding: '0.75rem' }}
                    >
                        Login
                    </button>
                </form>

                <div style={{ marginTop: '2rem', fontSize: '0.8rem', color: 'var(--text-secondary)', background: 'rgba(255,255,255,0.05)', padding: '1rem', borderRadius: '8px' }}>
                    <p><strong>Demo Mode:</strong> Any email/password effectively works. Select a role to test specific permissions.</p>
                </div>
            </div>
        </div>
    );
}
