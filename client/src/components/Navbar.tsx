import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Users, Settings, LogOut, Search, Menu, X } from 'lucide-react';
import { User } from '../types';
import { apiFetch } from '../lib/api';
import { NotificationBell } from './NotificationBell';

interface NavbarProps {
  user: User;
  globalSearch?: string;
  onGlobalSearchChange?: (val: string) => void;
  onLogout: () => void;
}

export function Navbar({ user, globalSearch, onGlobalSearchChange, onLogout }: NavbarProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const handleLogout = async () => {
    await apiFetch('/api/auth/logout', { method: 'POST' });
    onLogout();
    navigate('/login');
  };

  const navLinkClass = (path: string) =>
    `inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap ${
      location.pathname === path
        ? 'bg-[#16a34a] text-white'
        : 'text-black hover:bg-neutral-100'
    }`;

  return (
    <header className="sticky top-0 z-30 bg-white border-b border-neutral-200 w-full">
      <div className="max-w-[1600px] mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4 min-w-0">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <Link to="/" className="flex items-center gap-2 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#16a34a] text-white flex items-center justify-center font-display font-extrabold text-lg shrink-0">
              S
            </div>
            <span className="font-display font-bold text-base sm:text-lg tracking-tight text-black truncate">
              Super Admin Dashboard
            </span>
          </Link>
        </div>

        {onGlobalSearchChange && (
          <div className="flex-1 max-w-sm hidden xl:block min-w-0">
            <div className="relative">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={globalSearch ?? ''}
                onChange={(e) => onGlobalSearchChange(e.target.value)}
                placeholder="Search accounts or managers..."
                className="w-full pl-10 pr-4 py-2 rounded-xl border border-neutral-200 bg-white text-sm text-black placeholder:text-neutral-400 focus:outline-none focus:border-[#16a34a]"
              />
            </div>
          </div>
        )}

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <nav className="hidden md:flex items-center gap-1">
            {user.role === 'SUPER_ADMIN' ? (
              <>
                <Link to="/" className={navLinkClass('/')}>
                  <LayoutDashboard className="w-4 h-4" />
                  <span>Dashboard</span>
                </Link>
                <Link to="/team" className={navLinkClass('/team')}>
                  <Users className="w-4 h-4" />
                  <span>Team</span>
                </Link>
                <Link to="/settings" className={navLinkClass('/settings')}>
                  <Settings className="w-4 h-4" />
                  <span>Settings</span>
                </Link>
              </>
            ) : (
              <>
                <Link to="/manager" className={navLinkClass('/manager')}>
                  <LayoutDashboard className="w-4 h-4" />
                  <span>My Dashboard</span>
                </Link>
                <Link to="/settings" className={navLinkClass('/settings')}>
                  <Settings className="w-4 h-4" />
                  <span>Settings</span>
                </Link>
              </>
            )}
          </nav>

          <NotificationBell isSuperAdmin={user.role === 'SUPER_ADMIN'} />

          <button
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl text-sm font-semibold text-black hover:bg-neutral-100 transition-colors cursor-pointer shrink-0"
            title="Logout"
          >
            <LogOut className="w-4 h-4" />
            <span className="hidden sm:inline">Logout</span>
          </button>

          <button
            onClick={() => setMenuOpen((o) => !o)}
            className="md:hidden p-2 rounded-xl text-black hover:bg-neutral-100 cursor-pointer shrink-0"
            aria-label="Toggle menu"
          >
            {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="md:hidden border-t border-neutral-200 bg-white px-4 py-3 flex flex-col gap-1">
          {user.role === 'SUPER_ADMIN' ? (
            <>
              <Link to="/" onClick={() => setMenuOpen(false)} className={navLinkClass('/')}>
                <LayoutDashboard className="w-4 h-4" />
                <span>Dashboard</span>
              </Link>
              <Link to="/team" onClick={() => setMenuOpen(false)} className={navLinkClass('/team')}>
                <Users className="w-4 h-4" />
                <span>Team</span>
              </Link>
              <Link to="/settings" onClick={() => setMenuOpen(false)} className={navLinkClass('/settings')}>
                <Settings className="w-4 h-4" />
                <span>Settings</span>
              </Link>
            </>
          ) : (
            <Link to="/manager" onClick={() => setMenuOpen(false)} className={navLinkClass('/manager')}>
              <LayoutDashboard className="w-4 h-4" />
              <span>My Dashboard</span>
            </Link>
          )}
        </div>
      )}
    </header>
  );
}
