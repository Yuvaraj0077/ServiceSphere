import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  Boxes,
  Cpu,
  LayoutDashboard,
  LogOut,
  Menu,
  Receipt,
  Settings,
  Smartphone,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import InstallAppButton from './InstallAppButton';

export default function Layout() {
  const { user, settings, unreadCount, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const navigate = useNavigate();

  const roleMeta = {
    owner: {
      label: 'Shop Owner',
      portalTitle: 'Owner Portal',
      sidebarBg: 'bg-slate-900',
      activeNav: 'bg-blue-600 text-white shadow-sm',
      badge: 'bg-blue-50 text-blue-700 border-blue-200',
      portalChip: 'bg-blue-500/20 text-blue-300 border-blue-500/30',
      avatar: 'bg-blue-500/20 text-blue-300',
    },
    technician: {
      label: 'Technician',
      portalTitle: 'Tech Workbench',
      sidebarBg: 'bg-indigo-950',
      activeNav: 'bg-violet-600 text-white shadow-sm',
      badge: 'bg-violet-50 text-violet-700 border-violet-200',
      portalChip: 'bg-violet-500/20 text-violet-300 border-violet-500/30',
      avatar: 'bg-violet-500/20 text-violet-300',
    },
    customer: {
      label: 'Customer',
      portalTitle: 'Customer Portal',
      sidebarBg: 'bg-teal-950',
      activeNav: 'bg-emerald-600 text-white shadow-sm',
      badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      portalChip: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
      avatar: 'bg-emerald-500/20 text-emerald-300',
    },
  }[user?.role] || {
    label: 'User',
    portalTitle: 'Portal',
    sidebarBg: 'bg-slate-900',
    activeNav: 'bg-blue-600 text-white shadow-sm',
    badge: 'bg-slate-100 text-slate-700 border-slate-200',
    portalChip: 'bg-slate-700 text-slate-200 border-slate-600',
    avatar: 'bg-blue-500/20 text-blue-300',
  };

  const navByRole = {
    owner: [
      { to: '/dashboard', label: 'Operations Overview', icon: LayoutDashboard },
      { to: '/tickets', label: 'All Repair Requests', icon: Wrench },
      { to: '/devices', label: 'Customer Devices', icon: Smartphone },
      { to: '/inventory', label: 'Spare-Parts Inventory', icon: Boxes },
      { to: '/billing', label: 'Billing & Payments', icon: Receipt },
      { to: '/ai-assistant', label: 'AI Business Insights', icon: Cpu },
      { to: '/analytics', label: 'Reports & Analytics', icon: BarChart3 },
      { to: '/users', label: 'Team & Customers', icon: Users },
      { to: '/notifications', label: 'Alerts & Updates', icon: Bell, badge: unreadCount },
      { to: '/settings', label: 'Shop Settings', icon: Settings },
    ],
    technician: [
      { to: '/dashboard', label: 'My Workbench', icon: LayoutDashboard },
      { to: '/tickets', label: 'Assigned Jobs', icon: Wrench },
      { to: '/devices', label: 'Job Devices', icon: Smartphone },
      { to: '/inventory', label: 'Parts Stock', icon: Boxes },
      { to: '/ai-assistant', label: 'AI Troubleshooting', icon: Cpu },
      { to: '/notifications', label: 'Job Alerts', icon: Bell, badge: unreadCount },
    ],
    customer: [
      { to: '/dashboard', label: 'My Repair Status', icon: LayoutDashboard },
      { to: '/tickets', label: 'My Requests', icon: Wrench },
      { to: '/devices', label: 'My Devices', icon: Smartphone },
      { to: '/billing', label: 'Estimates & Invoices', icon: Receipt },
      { to: '/ai-assistant', label: 'AI Symptom Check', icon: Cpu },
      { to: '/notifications', label: 'Notifications', icon: Bell, badge: unreadCount },
    ],
  };

  const navItems = navByRole[user?.role] || navByRole.customer;

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/50 lg:hidden no-print"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`no-print fixed inset-y-0 left-0 z-40 w-64 ${roleMeta.sidebarBg} text-slate-100 flex flex-col transition-transform lg:translate-x-0 lg:static ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between px-5 py-5 border-b border-white/10">
          <div className="flex items-center gap-2.5 min-w-0">
            <img src="/icon.svg" alt="ServiceSphere" className="h-8 w-8 rounded-lg shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-bold tracking-tight text-white truncate">ServiceSphere</p>
              <span className={`inline-flex mt-0.5 rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${roleMeta.portalChip}`}>
                {roleMeta.portalTitle}
              </span>
            </div>
          </div>
          <button
            type="button"
            className="lg:hidden rounded-lg p-1 text-slate-400 hover:text-white"
            onClick={() => setSidebarOpen(false)}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                    isActive
                      ? roleMeta.activeNav
                      : 'text-slate-200/80 hover:bg-white/10 hover:text-white'
                  }`
                }
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge > 0 && (
                  <span className="rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-bold text-white">
                    {item.badge}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-white/10 p-4">
          <div className="flex items-center gap-3 mb-3">
            <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-bold text-sm ${roleMeta.avatar}`}>
              {(user?.full_name || 'U').slice(0, 1).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white truncate">{user?.full_name}</p>
              <p className="text-xs text-slate-300/80 truncate">{roleMeta.label}</p>
            </div>
          </div>
          <InstallAppButton variant="dark" className="w-full mb-2" />
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 rounded-lg bg-white/10 px-3 py-2 text-xs font-semibold text-white hover:bg-white/20 transition"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="no-print sticky top-0 z-20 flex items-center justify-between gap-4 border-b border-slate-200 bg-white/90 backdrop-blur px-4 sm:px-6 h-16">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden rounded-lg p-2 text-slate-600 hover:bg-slate-100"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-900 truncate">
                {settings?.shop_name || 'ServiceSphere Repair Center'}
              </p>
              <p className="hidden sm:block text-xs text-slate-500 truncate">
                {settings?.tagline || 'One Platform. Every Repair. Better Management.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <span className={`inline-flex items-center rounded-full border px-2 py-0.5 sm:px-2.5 sm:py-1 text-[10px] sm:text-xs font-bold whitespace-nowrap ${roleMeta.badge}`}>
              <span className="sm:hidden">{roleMeta.label}</span>
              <span className="hidden sm:inline">{roleMeta.label} &bull; {roleMeta.portalTitle}</span>
            </span>
            <button
              type="button"
              onClick={() => navigate('/notifications')}
              className="relative rounded-lg p-2 text-slate-600 hover:bg-slate-100 transition"
              title="Notifications"
            >
              <Bell className="h-5 w-5" />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white" />
              )}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
