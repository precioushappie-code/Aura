"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { db } from './services/db';
import { Logo } from './components/Logo';
import { formatGBP, formatINR } from './services/pricingEngine';
import { useAuth } from './contexts/AuthContext';

export default function Home() {
  const { user, hasPermission, logout } = useAuth();
  const [stats, setStats] = useState({
    totalItems: 0,
    availableItems: 0,
    soldItems: 0,
    faultyItems: 0,
    reservedItems: 0,
    stockValueGBP: 0,
    totalRevenue: 0,
    totalProfit: 0,
  });

  useEffect(() => {
    loadStats();
  }, []);

  const loadStats = async () => {
    try {
      const [items, sales] = await Promise.all([
        db.items.toArray(),
        db.sales.toArray(),
      ]);

      const available = items.filter(i => i.status === 'not sold' || i.status === '');
      const sold = items.filter(i => i.status === 'sold');
      const faulty = items.filter(i => i.status === 'faulty');
      const reserved = items.filter(i => i.status === 'reserved');

      const stockValueGBP = available.reduce((sum, i) => sum + (i.postDiscountPrice || 0), 0);
      const totalRevenue = sales.reduce((sum, s) => sum + (s.soldPrice || 0), 0);
      const totalProfit = sales.reduce((sum, s) => sum + (s.profitAmount || 0), 0);

      setStats({
        totalItems: items.length,
        availableItems: available.length,
        soldItems: sold.length + sales.length,
        faultyItems: faulty.length,
        reservedItems: reserved.length,
        stockValueGBP,
        totalRevenue,
        totalProfit,
      });
    } catch (e) {
      console.error('Error loading dashboard stats:', e);
    }
  };

  const kpiCards = [
    { label: 'Stock Value', value: formatGBP(stats.stockValueGBP), icon: '💎', color: 'var(--color-brand-silver)', visible: hasPermission('canViewFinancialReports') || hasPermission('canViewCosts') },
    { label: 'Available', value: `${stats.availableItems}`, subtitle: `of ${stats.totalItems} items`, icon: '📦', color: '#22c55e', visible: true },
    { label: 'Sold', value: `${stats.soldItems}`, subtitle: hasPermission('canViewFinancialReports') ? formatGBP(stats.totalRevenue) : undefined, icon: '🛒', color: '#3b82f6', visible: true },
    { label: 'Profit', value: formatGBP(stats.totalProfit), icon: '📈', color: stats.totalProfit >= 0 ? '#22c55e' : '#ef4444', visible: hasPermission('canViewProfitMargins') },
  ].filter(card => card.visible);

  const navSections = [
    {
      title: 'Inventory',
      visible: true,
      items: [
        { href: '/inventory', icon: '💎', label: 'Inventory Grid', badge: stats.totalItems, desc: 'View & manage all stock', visible: hasPermission('canViewCosts') },
        { href: '/pos', icon: '🛒', label: 'Point of Sale', desc: 'Fast SKU lookup & sales', visible: hasPermission('canProcessSales') },
        { href: '/suppliers', icon: '🏭', label: 'Suppliers', desc: 'Manage your vendors', visible: hasPermission('canCreatePO') || hasPermission('canReceiveGoods') },
      ]
    },
    {
      title: 'Consignments & Memos',
      visible: hasPermission('canReceiveGoods') || hasPermission('canViewCosts'),
      items: [
        { href: '/consignment', icon: '🤝', label: 'Consignment Dashboard', desc: 'Manage memos in & out', visible: hasPermission('canViewCosts') },
        { href: '/memos/out', icon: '↗️', label: 'Memo Out', desc: 'Send items to customers', visible: hasPermission('canViewCosts') },
        { href: '/memos/in', icon: '↙️', label: 'Memo In', desc: 'Receive items from suppliers', visible: hasPermission('canReceiveGoods') },
      ]
    },
    {
      title: 'Data',
      visible: hasPermission('canBulkImport') || hasPermission('canExportData') || hasPermission('canManageSettings'),
      items: [
        { href: '/settings/import', icon: '📥', label: 'Import Spreadsheet', desc: 'Upload your Excel file', visible: hasPermission('canBulkImport') },
        { href: '/settings/export', icon: '📤', label: 'Export to Excel', desc: 'Download with formulas', visible: hasPermission('canExportData') },
        { href: '/settings/columns', icon: '🔧', label: 'Custom Columns', desc: 'Add fields & formulas', visible: hasPermission('canManageSettings') },
      ]
    },
    {
      title: 'Reports',
      visible: hasPermission('canViewFinancialReports') || hasPermission('canViewSupplierPerformance'),
      items: [
        { href: '/reports/profit-by-supplier', icon: '📊', label: 'Profit by Supplier', desc: 'Revenue & margins per vendor', visible: hasPermission('canViewProfitMargins') },
        { href: '/reports/slow-movers', icon: '🐌', label: 'Slow Movers', desc: 'Items unsold >90 days', visible: true },
        { href: '/reports/sales-by-location', icon: '📍', label: 'Sales by Location', desc: 'Stall, Openday, In Person', visible: true },
        { href: '/reports/faulty-items', icon: '⚠️', label: 'Faulty Items', desc: 'Defective & returned stock', visible: true },
      ]
    },
    {
      title: 'Settings',
      visible: hasPermission('canManageUsers') || hasPermission('canManageSettings') || hasPermission('canBackupData') || hasPermission('canViewAuditLog'),
      items: [
        { href: '/admin/settings', icon: '⚙️', label: 'System Settings', desc: 'Exchange rate, defaults', visible: hasPermission('canManageSettings') },
        { href: '/admin/backup', icon: '💾', label: 'Backup & Restore', desc: 'Data protection', visible: hasPermission('canBackupData') },
        { href: '/admin/audit', icon: '👁️', label: 'Audit Logs', desc: 'View system activity', visible: hasPermission('canViewAuditLog') },
        { href: '/admin/users', icon: '👥', label: 'User Management', desc: 'Roles & Permissions', visible: hasPermission('canManageUsers') },
      ]
    },
  ];

  if (!user) return null; // Logic handled by AuthProvider redirect, but prevents flash

  return (
    <div className="container" style={{ paddingTop: 'var(--space-2xl)', paddingBottom: '4rem' }}>
      {/* Header */}
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 'var(--space-2xl)' }}>
        <Logo variant="full" size="lg" />
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
          <div style={{ marginRight: '1rem', textAlign: 'right' }}>
            <div style={{ fontSize: '0.9rem', fontWeight: 600 }}>{user.name}</div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', textTransform: 'capitalize' }}>{user.role}</div>
          </div>
          {hasPermission('canBulkImport') && (
            <Link href="/settings/import" className="btn btn-primary" style={{ fontSize: '0.8rem' }}>📥 Import</Link>
          )}
          {hasPermission('canProcessSales') && (
            <Link href="/pos" className="btn btn-primary" style={{ fontSize: '0.8rem' }}>🛒 POS</Link>
          )}
          <button onClick={logout} className="btn" style={{ fontSize: '0.8rem', background: 'rgba(255,255,255,0.1)' }}>Logout</button>
        </div>
      </header>

      {/* KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 'var(--space-md)', marginBottom: 'var(--space-2xl)' }}>
        {kpiCards.map((kpi, i) => (
          <div key={i} className="card" style={{ padding: 'var(--space-lg)', textAlign: 'center' }}>
            <div style={{ fontSize: '2rem', marginBottom: '0.25rem' }}>{kpi.icon}</div>
            <div style={{ fontSize: '1.8rem', fontWeight: 700, color: kpi.color, fontFamily: '"Playfair Display", serif' }}>{kpi.value}</div>
            {kpi.subtitle && <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.15rem' }}>{kpi.subtitle}</div>}
            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '0.25rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{kpi.label}</div>
          </div>
        ))}
      </div>

      {/* Quick Stats Bar */}
      {stats.faultyItems > 0 && (
        <div style={{ background: 'rgba(239, 68, 68, 0.15)', border: '1px solid rgba(239, 68, 68, 0.3)', borderRadius: '8px', padding: '0.75rem 1rem', marginBottom: 'var(--space-lg)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span>⚠️</span>
          <span style={{ fontSize: '0.9rem' }}>{stats.faultyItems} faulty item{stats.faultyItems > 1 ? 's' : ''} need attention</span>
          <Link href="/reports/faulty-items" style={{ marginLeft: 'auto', fontSize: '0.8rem', color: 'var(--color-brand-silver)' }}>View →</Link>
        </div>
      )}

      {/* Navigation Sections */}
      {navSections.filter(s => s.visible).map((section, si) => (
        <div key={si} style={{ marginBottom: 'var(--space-2xl)' }}>
          <h2 style={{ fontSize: '1.1rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 'var(--space-md)', fontFamily: 'var(--font-sans)', fontWeight: 600 }}>{section.title}</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 'var(--space-md)' }}>
            {section.items.filter(item => item.visible).map((item, ii) => (
              <Link key={ii} href={item.href} style={{ textDecoration: 'none' }}>
                <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-md)', padding: 'var(--space-md) var(--space-lg)', cursor: 'pointer' }}>
                  <span style={{ fontSize: '1.8rem' }}>{item.icon}</span>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 600, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      {item.label}
                      {item.badge !== undefined && item.badge > 0 && (
                        <span style={{ fontSize: '0.7rem', background: 'rgba(232, 232, 232, 0.3)', padding: '2px 8px', borderRadius: '10px', color: 'var(--color-brand-silver)' }}>{item.badge}</span>
                      )}
                    </div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '2px' }}>{item.desc}</div>
                  </div>
                  <span style={{ color: 'var(--text-secondary)', fontSize: '1.2rem' }}>›</span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
