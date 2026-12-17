import React, { useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Camera,
  CreditCard,
  Dumbbell,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export const SIDEBAR_ITEMS = [
  { label: 'Dashboard', to: '/dashboard', Icon: LayoutDashboard },
  { label: 'Add New Member', to: '/members/new', Icon: UserPlus },
  { label: 'All Members', to: '/members', Icon: Users, end: true },
  { label: 'Payment Management', to: '/payments', Icon: CreditCard },
  { label: 'Payment History', to: '/payment-history', Icon: History },
  { label: 'Reports', to: '/reports', Icon: BarChart3 },
];

const DEFAULT_AVATAR = `${import.meta.env.BASE_URL}admin-avatar.jpg`;

export default function AdminLayout({ title, subtitle, actions, children }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => {
    return localStorage.getItem('arnold_gym_sidebar_collapsed') === 'true';
  });
  const [avatarUrl, setAvatarUrl] = useState(() => {
    return localStorage.getItem('arnold_gym_admin_avatar') || DEFAULT_AVATAR;
  });

  const fileInputRef = useRef(null);
  const { logout, username } = useAuth();
  const navigate = useNavigate();

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem('arnold_gym_sidebar_collapsed', String(next));
      return next;
    });
  };

  const handleAvatarUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        localStorage.setItem('arnold_gym_admin_avatar', reader.result);
        setAvatarUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const renderSidebarBody = (isMobile = false) => {
    const isMini = !isMobile && collapsed;

    return (
      <div className="flex h-full flex-col justify-between bg-white border-r border-gray-200">
        <div>
          {/* Brand Header: ARNOLD STRONG GYM (always displays completely) */}
          <div
            className={`flex items-center border-b border-gray-200 ${
              isMini ? 'h-[58px] justify-center px-2' : 'min-h-[64px] justify-between px-4 py-2.5'
            }`}
          >
            <Link
              to="/dashboard"
              title="Arnold Strong Gym"
              className={`flex items-center gap-2.5 group ${isMini ? 'justify-center' : 'min-w-0'}`}
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#D4AF37] to-[#9E7B16] text-white shadow-sm">
                <Dumbbell className="h-4 w-4" />
              </span>
              {!isMini && (
                <div>
                  <span className="block font-display text-[13px] font-bold tracking-wide text-gray-900 leading-snug whitespace-nowrap">
                    ARNOLD STRONG GYM
                  </span>
                  <span className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-[#9E7B16]">
                    4 Years of Excellence
                  </span>
                </div>
              )}
            </Link>

            {isMobile ? (
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100 hover:text-gray-900"
                aria-label="Close sidebar"
              >
                <X className="h-5 w-5" />
              </button>
            ) : (
              !isMini && (
                <button
                  type="button"
                  onClick={toggleCollapsed}
                  title="Collapse sidebar"
                  aria-label="Collapse sidebar"
                  className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-800 transition shrink-0"
                >
                  <PanelLeftClose className="h-4 w-4" />
                </button>
              )
            )}
          </div>

          {isMini && (
            <div className="flex justify-center pt-2.5">
              <button
                type="button"
                onClick={toggleCollapsed}
                title="Expand sidebar"
                aria-label="Expand sidebar"
                className="rounded-lg border border-gray-200 bg-gray-50 p-1.5 text-gray-500 hover:border-[#D4AF37] hover:bg-[#FAF6EA] hover:text-[#8A6A10] transition"
              >
                <PanelLeftOpen className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Navigation Links */}
          <div className={isMini ? 'px-2 py-3' : 'px-3 py-4'}>
            {!isMini && (
              <p className="px-3 mb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-gray-400">
                Menu
              </p>
            )}
            <nav className="space-y-1">
              {SIDEBAR_ITEMS.map(({ label, to, Icon, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  title={isMini ? label : undefined}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `group relative flex items-center rounded-xl transition-all duration-200 ${
                      isMini ? 'justify-center p-2.5' : 'gap-3 px-3 py-2 text-[13px]'
                    } ${
                      isActive
                        ? 'bg-[#FAF6EA] text-[#7A5D0D] font-semibold border border-[#E7D9A7] shadow-sm'
                        : 'text-gray-600 font-medium hover:bg-gray-100 hover:text-gray-900 border border-transparent'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <Icon
                        className={`h-4 w-4 shrink-0 transition-colors ${
                          isActive ? 'text-[#B58F22]' : 'text-gray-400 group-hover:text-gray-700'
                        }`}
                      />
                      {!isMini && <span className="truncate">{label}</span>}
                    </>
                  )}
                </NavLink>
              ))}
            </nav>
          </div>
        </div>

        {/* Bottom: Admin Profile Card + Logout */}
        <div
          className={`border-t border-gray-200 bg-gray-50/80 ${
            isMini ? 'p-2 space-y-2' : 'p-3 space-y-2'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleAvatarUpload}
            className="hidden"
          />

          <div
            className={`flex items-center rounded-xl border border-gray-200 bg-white ${
              isMini ? 'justify-center p-1.5' : 'gap-2.5 p-2 shadow-sm'
            }`}
          >
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Change admin profile picture"
              className="relative group shrink-0"
            >
              <img
                src={avatarUrl}
                onError={(e) => {
                  e.currentTarget.src = DEFAULT_AVATAR;
                }}
                alt="Admin profile"
                className="h-9 w-9 rounded-full object-cover ring-2 ring-[#D4AF37]/70"
              />
              <span className="absolute -bottom-0.5 -right-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-gray-700 ring-2 ring-white">
                <Camera className="h-2 w-2 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
              </span>
            </button>

            {!isMini && (
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-gray-900 truncate capitalize">
                  {username || 'admin'}
                </p>
                <p className="text-[11px] font-medium text-[#9E7B16] truncate">
                  Owner • Head Coach
                </p>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleLogout}
            title={isMini ? 'Logout' : undefined}
            className={`flex w-full items-center justify-center rounded-xl border border-gray-300 bg-white text-xs font-semibold text-gray-700 hover:bg-gray-100 hover:text-gray-900 transition ${
              isMini ? 'p-2' : 'gap-2 px-3 py-1.5'
            }`}
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" />
            {!isMini && <span>Logout</span>}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen flex bg-[#F3F4F6] text-gray-900 font-sans">
      {/* Desktop Flexible / Collapsible Left Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 sticky top-0 h-screen transition-all duration-300 ease-in-out ${
          collapsed ? 'w-[74px]' : 'w-[268px]'
        }`}
      >
        {renderSidebarBody(false)}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-gray-900/40 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] h-full z-10 shadow-2xl">
            {renderSidebarBody(true)}
          </aside>
        </div>
      )}

      {/* Main Content Area — Compact single-screen frame */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 border-b border-gray-200 bg-white/95 backdrop-blur-md">
          <div className="w-full px-4 sm:px-6 min-h-[58px] py-2 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open sidebar"
                className="lg:hidden rounded-xl border border-gray-200 bg-white p-1.5 text-gray-700 hover:bg-gray-50"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <h1 className="font-display text-base sm:text-lg font-bold tracking-tight text-gray-900 truncate">
                  {title}
                </h1>
                {subtitle && (
                  <p className="text-[11px] text-gray-500 truncate">{subtitle}</p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {actions}
              <div className="hidden sm:flex items-center gap-2 rounded-full border border-gray-200 bg-gray-50 pl-1 pr-3 py-0.5">
                <img
                  src={avatarUrl}
                  onError={(e) => {
                    e.currentTarget.src = DEFAULT_AVATAR;
                  }}
                  alt="Admin"
                  className="h-7 w-7 rounded-full object-cover ring-1 ring-[#D4AF37]"
                />
                <div className="leading-none">
                  <span className="block text-[11px] font-bold text-gray-800 capitalize">
                    {username || 'admin'}
                  </span>
                  <span className="block text-[9px] font-semibold uppercase tracking-wider text-[#9E7B16]">
                    Admin
                  </span>
                </div>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 w-full px-4 sm:px-6 py-3.5">
          <div className="space-y-3.5">{children}</div>
        </main>
      </div>
    </div>
  );
}
