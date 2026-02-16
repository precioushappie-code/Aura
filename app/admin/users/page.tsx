'use client';

import React, { useState, useEffect } from 'react';
import {
    Users,
    UserPlus,
    Shield,
    Edit2,
    UserX,
    Mail,
    Check,
    X,
    ArrowLeft,
    Search,
    ChevronRight,
    Lock
} from 'lucide-react';
import { getUsers, createUser, updateUser } from '../../services/adminService';
import { User } from '../../types/invoice';
import Link from 'next/link';

export default function UserManagementPage() {
    const [users, setUsers] = useState<User[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [showAddModal, setShowAddModal] = useState(false);
    const [newUser, setNewUser] = useState({ name: '', email: '', role: 'viewer' as User['role'] });

    useEffect(() => {
        loadUsers();
    }, []);

    const loadUsers = async () => {
        setLoading(true);
        try {
            const data = await getUsers();
            setUsers(data);
        } catch (error) {
            console.error('Failed to load users:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleAddUser = async () => {
        if (!newUser.name || !newUser.email) return;
        try {
            await createUser(newUser);
            setShowAddModal(false);
            setNewUser({ name: '', email: '', role: 'viewer' });
            loadUsers();
        } catch (error) {
            console.error('Failed to create user:', error);
        }
    };

    const toggleUserStatus = async (user: User) => {
        try {
            await updateUser(user.id, { isActive: !user.isActive });
            loadUsers();
        } catch (error) {
            console.error('Failed to update user:', error);
        }
    };

    const filtered = users.filter(u =>
        u.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        u.email.toLowerCase().includes(searchTerm.toLowerCase())
    );

    return (
        <div className="page-container">
            <header className="page-header">
                <div>
                    <Link href="/" className="text-secondary hover:text-accent flex items-center mb-2 transition-colors">
                        <ArrowLeft size={16} className="mr-1" /> Back to Dashboard
                    </Link>
                    <h1 className="page-title">User Management</h1>
                    <p className="page-subtitle">Manage system access, roles, and security permissions</p>
                </div>
                <div className="flex gap-4">
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-secondary" size={18} />
                        <input
                            type="text"
                            placeholder="Search users..."
                            className="input-field pl-10"
                            style={{ width: '300px' }}
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                    <button onClick={() => setShowAddModal(true)} className="btn btn-primary">
                        <UserPlus size={18} className="mr-2" /> Invite User
                    </button>
                </div>
            </header>

            <div className="grid gap-6">
                <div className="card p-0 overflow-hidden">
                    <div className="table-container">
                        <table className="data-table">
                            <thead>
                                <tr>
                                    <th>User</th>
                                    <th>Email</th>
                                    <th>Role</th>
                                    <th>Status</th>
                                    <th>Last Login</th>
                                    <th align="right">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filtered.map((user) => (
                                    <tr key={user.id} className={!user.isActive ? 'opacity-50' : ''}>
                                        <td>
                                            <div className="flex items-center gap-3">
                                                <div className="w-8 h-8 rounded-full bg-gold/20 flex items-center justify-center text-gold font-bold">
                                                    {user.name.charAt(0)}
                                                </div>
                                                <span className="font-semibold">{user.name}</span>
                                            </div>
                                        </td>
                                        <td>
                                            <div className="flex items-center gap-2 text-secondary">
                                                <Mail size={14} /> {user.email}
                                            </div>
                                        </td>
                                        <td>
                                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${user.role === 'admin' ? 'border-rose text-rose' :
                                                    user.role === 'manager' ? 'border-gold text-gold' :
                                                        'border-secondary text-secondary'
                                                }`}>
                                                {user.role}
                                            </span>
                                        </td>
                                        <td>
                                            <div className="flex items-center gap-2">
                                                <div className={`w-2 h-2 rounded-full ${user.isActive ? 'bg-green' : 'bg-secondary'}`} />
                                                <span className="text-xs">{user.isActive ? 'Active' : 'Disabled'}</span>
                                            </div>
                                        </td>
                                        <td>
                                            <span className="text-xs text-secondary">
                                                {user.lastLogin ? new Date(user.lastLogin).toLocaleDateString() : 'Never'}
                                            </span>
                                        </td>
                                        <td align="right">
                                            <div className="flex justify-end gap-2">
                                                <Link href={`/admin/users/${user.id}/permissions`} className="p-2 hover:bg-white/5 rounded-lg transition-colors" title="Manage Permissions">
                                                    <Lock size={16} className="text-accent" />
                                                </Link>
                                                <button
                                                    onClick={() => toggleUserStatus(user)}
                                                    className="p-2 hover:bg-white/5 rounded-lg transition-colors"
                                                    title={user.isActive ? 'Disable User' : 'Enable User'}
                                                >
                                                    {user.isActive ? <UserX size={16} className="text-rose" /> : <Check size={16} className="text-green" />}
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    {filtered.length === 0 && (
                        <div className="py-20 text-center text-secondary">
                            <Users size={48} className="mx-auto mb-4 opacity-20" />
                            <p>No users found matching your search.</p>
                        </div>
                    )}
                </div>
            </div>

            {/* Add User Modal (Simplified) */}
            {showAddModal && (
                <div className="modal-overlay">
                    <div className="glass-card" style={{ width: '400px', padding: '2rem' }}>
                        <h2 className="mb-6">Invite New User</h2>
                        <div className="space-y-4">
                            <div>
                                <label>Full Name</label>
                                <input
                                    className="input-field"
                                    value={newUser.name}
                                    onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
                                />
                            </div>
                            <div>
                                <label>Email Address</label>
                                <input
                                    className="input-field"
                                    value={newUser.email}
                                    onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                                />
                            </div>
                            <div>
                                <label>Initial Role</label>
                                <select
                                    className="input-field"
                                    value={newUser.role}
                                    onChange={(e) => setNewUser({ ...newUser, role: e.target.value as any })}
                                >
                                    <option value="viewer">Viewer</option>
                                    <option value="sales">Sales</option>
                                    <option value="workshop">Workshop</option>
                                    <option value="manager">Manager</option>
                                    <option value="admin">Admin</option>
                                </select>
                            </div>
                        </div>
                        <div className="flex gap-4 mt-8">
                            <button className="btn flex-1" onClick={() => setShowAddModal(false)}>Cancel</button>
                            <button className="btn btn-primary flex-1" onClick={handleAddUser}>Create User</button>
                        </div>
                    </div>
                </div>
            )}

            <style jsx>{`
                .modal-overlay {
                    position: fixed;
                    inset: 0;
                    background: rgba(0,0,0,0.8);
                    backdrop-filter: blur(8px);
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    z-index: 1000;
                }
                .pl-10 { padding-left: 2.5rem; }
                .mb-6 { margin-bottom: 1.5rem; }
                .mb-2 { margin-bottom: 0.5rem; }
                .mt-8 { margin-top: 2rem; }
                .opacity-50 { opacity: 0.5; }
                .space-y-4 > * + * { margin-top: 1rem; }
                .flex-1 { flex: 1; }
            `}</style>
        </div>
    );
}
