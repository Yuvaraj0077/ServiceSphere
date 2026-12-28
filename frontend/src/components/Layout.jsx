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

export default function Layout() {
  const { user, settings, unreadCount, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const navigate = useNavigate();

  const roleLabel = {
    owner: 'Shop Owner',
    technician: 'Technician',
    customer: 'Customer',
  }[user?.role] || 'User';

  const navItems = [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['owner', 'technician', 'customer'] },
    { to: '/tickets', label: user?.role === 'technician' ? 'Assigned Jobs' : 'Repair Tickets', icon: Wrench, roles: ['owner', 'technician', 'customer'] },
    { to: '/devices', label: 'Devices', icon: Smartphone, roles: ['owner', 'technician', 'customer'] },
    { to: '/inventory', label: 'Spare Parts', icon: Boxes, roles: ['owner', 'technician'] },
    { to: '/billing', label: 'Billing & Invoices', icon: Receipt, roles: ['owner', 'customer'] },
    { to: '/ai-assistant', label: 'AI Assistant', icon: Cpu, roles: ['owner', 'technician', 'customer'] },
    { to: '/analytics', label: 'Reports & Analytics', icon: BarChart3, roles: ['owner'] },
    { to: '/users', label: 'Team & Customers', icon: Users, roles: ['owner'] },
    { to: '/notifications', label: 'Notifications', icon: Bell, roles: ['owner', 'technician', 'customer'], badge: unreadCount },
    { to: '/settings', label: 'Shop Settings', icon: Settings, roles: ['owner'] },
  ].filter((item) => item.roles.includes(user?.role));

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
        className={`no-print fixed inset-y-0 left-0 z-40 w-64 bg-slate-900 text-slate-100 flex flex-col transition-transform lg:translate-x-0 lg:static ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between px-5 py-5 border-b border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <img src="/icon.svg" alt="ServiceSphere" className="h-8 w-8 rounded-lg shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-bold tracking-tight text-white truncate">ServiceSphere</p>
              <p className="text-[11px] text-slate-400 truncate">AI Repair Platform</p>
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
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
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

        <div className="border-t border-slate-800 p-4">
          <div className="flex items-center gap-3 mb-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-500/20 text-blue-300 font-bold text-sm">
              {(user?.full_name || 'U').slice(0, 1).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white truncate">{user?.full_name}</p>
              <p className="text-xs text-slate-400 truncate">{roleLabel}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 rounded-lg bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 transition"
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
            <span className="hidden sm:inline-flex items-center rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
              {roleLabel}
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
