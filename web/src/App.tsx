import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { UserRole } from './types';
import { useAuthStore } from './stores/useAuthStore';

// Layouts
import { PublicLayout } from './layouts/PublicLayout';
import { PassengerLayout } from './layouts/PassengerLayout';
import { DriverLayout } from './layouts/DriverLayout';
import { AdminLayout } from './layouts/AdminLayout';
import { AuthLayout } from './layouts/AuthLayout';

// Public Pages
import { LandingPage } from './pages/public/LandingPage';
import { SafetyPage } from './pages/public/SafetyPage';

// Passenger Pages
import { BookRidePage } from './pages/passenger/BookRidePage';
import { CarpoolSearchPage } from './pages/passenger/CarpoolSearchPage';
import { RideHistoryPage } from './pages/passenger/RideHistoryPage';

// Driver Pages
import { DriverDashboard } from './pages/driver/DriverDashboard';
import { OfferRidePage } from './pages/driver/OfferRidePage';
import { EarningsPage } from './pages/driver/EarningsPage';

// Admin Pages
import { AdminDashboard } from './pages/admin/AdminDashboard';

// Auth Pages
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';

const RequireAuth: React.FC<{ children: React.ReactNode; roles: UserRole[] }> = ({ children, roles }) => {
  const { user, isAuthenticated, isLoading } = useAuthStore();
  if (isLoading) {
    return <div className="p-8 text-center text-slate-600">Checking your session…</div>;
  }
  if (!isAuthenticated || !user) {
    return <Navigate to="/auth/login" replace />;
  }
  if (!roles.includes(user.role)) {
    return <Navigate to={user.role === 'driver' ? '/driver' : user.role === 'admin' ? '/admin' : '/passenger'} replace />;
  }
  return <>{children}</>;
};

export const App: React.FC = () => {
  const initialized = React.useRef(false);
  const initialize = useAuthStore((state) => state.initialize);
  const { isLoading, error, clearError } = useAuthStore();

  React.useEffect(() => {
    if (!initialized.current) {
      initialized.current = true;
      void initialize();
    }
  }, [initialize]);

  if (isLoading) {
    return <div className="min-h-screen flex items-center justify-center text-slate-600">Loading GOHOP…</div>;
  }

  return (
    <BrowserRouter>
      {error && (
        <div role="alert" className="bg-red-50 px-4 py-2 text-sm text-red-800 flex items-center justify-between">
          <span>{error}</span>
          <button type="button" onClick={clearError} className="font-semibold underline">Dismiss</button>
        </div>
      )}
      <Routes>
        <Route element={<PublicLayout />}>
          <Route path="/" element={<LandingPage />} />
          <Route path="/safety" element={<SafetyPage />} />
        </Route>

        <Route path="/passenger" element={<RequireAuth roles={['passenger']}><PassengerLayout /></RequireAuth>}>
          <Route index element={<Navigate to="/passenger/book" replace />} />
          <Route path="book" element={<BookRidePage />} />
          <Route path="carpool" element={<CarpoolSearchPage />} />
          <Route path="rides" element={<RideHistoryPage />} />
        </Route>

        <Route path="/driver" element={<RequireAuth roles={['driver']}><DriverLayout /></RequireAuth>}>
          <Route index element={<DriverDashboard />} />
          <Route path="offer-ride" element={<OfferRidePage />} />
          <Route path="earnings" element={<EarningsPage />} />
        </Route>

        <Route path="/admin" element={<RequireAuth roles={['admin']}><AdminLayout /></RequireAuth>}>
          <Route index element={<AdminDashboard />} />
          <Route path="dispatch" element={<AdminDashboard />} />
          <Route path="users" element={<AdminDashboard />} />
        </Route>

        <Route path="/auth" element={<AuthLayout />}>
          <Route index element={<Navigate to="/auth/login" replace />} />
          <Route path="login" element={<LoginPage />} />
          <Route path="register" element={<RegisterPage />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
};

export default App;
