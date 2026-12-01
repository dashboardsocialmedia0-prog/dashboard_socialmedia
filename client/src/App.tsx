import { useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from './lib/api';
import { User } from './types';
import { LoginPage } from './pages/LoginPage';
import { SuperAdminDashboard } from './pages/SuperAdminDashboard';
import { ManagerDashboard } from './pages/ManagerDashboard';
import { AccountInsightsPage } from './pages/AccountInsightsPage';
import { TeamMembersPage } from './pages/TeamMembersPage';
import { SettingsPage } from './pages/SettingsPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function ForcePasswordChangeModal({ onSuccess }: { onSuccess: () => void }) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await apiFetch('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      onSuccess();
    } catch (err: any) {
      setError(err.message || 'Failed to update password');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
      <div className="bg-white border border-neutral-200 rounded-3xl p-6 max-w-md w-full shadow-xl">
        <h2 className="font-display font-extrabold text-xl text-black mb-1">
          Change Default Password
        </h2>
        <p className="text-xs text-neutral-500 mb-4">
          For security, please update your password before continuing.
        </p>
        {error && (
          <div className="mb-3 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
            {error}
          </div>
        )}
        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            type="password"
            required
            placeholder="Current Password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 text-sm text-black"
          />
          <input
            type="password"
            required
            minLength={6}
            placeholder="New Password (min 6 chars)"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 text-sm text-black"
          />
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-xl bg-[#16a34a] hover:bg-[#15803d] text-white font-display font-bold text-sm cursor-pointer"
          >
            {loading ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      </div>
    </div>
  );
}

function AppRoutes() {
  const qc = useQueryClient();
  const meQuery = useQuery({
    queryKey: ['me'],
    queryFn: () => apiFetch<{ user: User }>('/api/auth/me'),
    retry: false,
  });

  if (meQuery.isLoading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center text-sm text-neutral-500">
        Loading...
      </div>
    );
  }

  const user = meQuery.data?.user || null;

  const handleLogin = (u: User) => {
    qc.setQueryData(['me'], { user: u });
  };

  const handleLogout = () => {
    qc.setQueryData(['me'], null);
    qc.clear();
  };

  return (
    <>
      {user?.mustChangePassword && (
        <ForcePasswordChangeModal
          onSuccess={() => qc.invalidateQueries({ queryKey: ['me'] })}
        />
      )}

      <Routes>
        <Route
          path="/login"
          element={
            user ? (
              <Navigate to={user.role === 'SUPER_ADMIN' ? '/' : '/manager'} replace />
            ) : (
              <LoginPage onLogin={handleLogin} />
            )
          }
        />

        <Route
          path="/"
          element={
            !user ? (
              <Navigate to="/login" replace />
            ) : user.role === 'SUPER_ADMIN' ? (
              <SuperAdminDashboard user={user} onLogout={handleLogout} />
            ) : (
              <Navigate to="/manager" replace />
            )
          }
        />

        <Route
          path="/manager"
          element={
            !user ? (
              <Navigate to="/login" replace />
            ) : (
              <ManagerDashboard user={user} onLogout={handleLogout} />
            )
          }
        />

        <Route
          path="/youtube/:id"
          element={
            !user ? (
              <Navigate to="/login" replace />
            ) : (
              <AccountInsightsPage user={user} onLogout={handleLogout} />
            )
          }
        />

        <Route
          path="/instagram/:id"
          element={
            !user ? (
              <Navigate to="/login" replace />
            ) : (
              <AccountInsightsPage user={user} onLogout={handleLogout} />
            )
          }
        />

        <Route
          path="/team"
          element={
            !user ? (
              <Navigate to="/login" replace />
            ) : user.role === 'SUPER_ADMIN' ? (
              <TeamMembersPage user={user} onLogout={handleLogout} />
            ) : (
              <Navigate to="/manager" replace />
            )
          }
        />

        <Route
          path="/settings"
          element={
            !user ? (
              <Navigate to="/login" replace />
            ) : user.role === 'SUPER_ADMIN' ? (
              <SettingsPage user={user} onLogout={handleLogout} />
            ) : (
              <Navigate to="/manager" replace />
            )
          }
        />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </QueryClientProvider>
  );
}
