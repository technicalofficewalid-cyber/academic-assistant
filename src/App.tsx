import { HashRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { AuthProviderComponent, useAuth } from './auth/AuthContext';
import { Layout } from './components/Layout';
import { AboutPage } from './pages/AboutPage';
import { HomePage } from './pages/HomePage';
import { LibraryPage } from './pages/LibraryPage';
import { LoginPage } from './pages/LoginPage';
import { ReferencePage } from './pages/ReferencePage';
import { ResultsPage } from './pages/ResultsPage';
import { SettingsPage } from './pages/SettingsPage';
import { AppProvider } from './state/app';
import { LibraryProvider } from './state/library';
import { SearchProvider } from './state/search';

function RequireAuth() {
  const { status, isGuest } = useAuth();
  if (status === 'loading') {
    return (
      <div className="grid min-h-screen place-items-center text-sm text-slate-500">
        <span className="animate-pulse">…</span>
      </div>
    );
  }
  if (status === 'signed-out' && !isGuest) return <Navigate to="/login" replace />;
  return <Outlet />;
}

export default function App() {
  return (
    <AppProvider>
      <AuthProviderComponent>
        <LibraryProvider>
          <SearchProvider>
            <HashRouter>
              <Routes>
                <Route path="/login" element={<LoginPage />} />
                <Route element={<RequireAuth />}>
                  <Route element={<Layout />}>
                    <Route index element={<HomePage />} />
                    <Route path="results" element={<ResultsPage />} />
                    <Route path="reference/:id" element={<ReferencePage />} />
                    <Route path="library" element={<LibraryPage />} />
                    <Route path="settings" element={<SettingsPage />} />
                    <Route path="about" element={<AboutPage />} />
                  </Route>
                </Route>
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </HashRouter>
          </SearchProvider>
        </LibraryProvider>
      </AuthProviderComponent>
    </AppProvider>
  );
}
