import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import KucitLogo from './components/KucitLogo.jsx';
import { useAuth } from './context/AuthContext.jsx';
import Layout from './components/Layout.jsx';
import LoginPage from './pages/LoginPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import UsersPage from './pages/UsersPage.jsx';
import WebPage from './pages/WebPage.jsx';
import DnsPage from './pages/DnsPage.jsx';
import MailPage from './pages/MailPage.jsx';
import DatabasesPage from './pages/DatabasesPage.jsx';
import CronPage from './pages/CronPage.jsx';
import BackupsPage from './pages/BackupsPage.jsx';
import FirewallPage from './pages/FirewallPage.jsx';
import FilesPage from './pages/FilesPage.jsx';
import ServerPage from './pages/ServerPage.jsx';
import TerminalPage from './pages/TerminalPage.jsx';

function Protected({ children }) {
  const { connected, checking } = useAuth();
  if (checking) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[var(--bg-canvas)] gap-4">
        <KucitLogo size="md" />
        <div className="flex items-center gap-2 text-sm text-[var(--text-muted)]">
          <Loader2 className="w-4 h-4 animate-spin text-brand-500" />
          Checking active SSH session...
        </div>
      </div>
    );
  }
  if (!connected) return <Navigate to="/login" replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/"
        element={
          <Protected>
            <Layout />
          </Protected>
        }
      >
        <Route index element={<DashboardPage />} />
        <Route path="web" element={<WebPage />} />
        <Route path="dns" element={<DnsPage />} />
        <Route path="mail" element={<MailPage />} />
        <Route path="databases" element={<DatabasesPage />} />
        <Route path="users" element={<UsersPage />} />
        <Route path="cron" element={<CronPage />} />
        <Route path="backups" element={<BackupsPage />} />
        <Route path="firewall" element={<FirewallPage />} />
        <Route path="files" element={<FilesPage />} />
        <Route path="server" element={<ServerPage />} />
        <Route path="terminal" element={<TerminalPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
