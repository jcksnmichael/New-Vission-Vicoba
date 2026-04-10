/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from './firebase';
import { AppProvider } from './context/AppContext';
import Dashboard from './components/Dashboard';
import Layout from './components/Layout';
import MeetingModule from './components/MeetingModule';
import MeetingHistory from './components/MeetingHistory';
import AuthPage from './components/AuthPage';
import AdminDashboard from './components/AdminDashboard';
import ChairpersonDashboard from './components/ChairpersonDashboard';
import SecretaryDashboard from './components/SecretaryDashboard';
import TreasurerDashboard from './components/TreasurerDashboard';
import LeadersDashboard from './components/LeadersDashboard';
import MemberDetail from './components/MemberDetail';
import ErrorBoundary from './components/ErrorBoundary';

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  if (loading) return <div className="flex items-center justify-center min-h-screen">Loading...</div>;

  return (
    <ErrorBoundary>
      <AppProvider>
        <BrowserRouter>
          <Layout user={user}>
            <Routes>
              <Route path="/" element={user ? <Dashboard /> : <AuthPage />} />
              <Route path="/admin" element={<AuthPage isAdmin />} />
              <Route path="/admin/dashboard" element={user ? <AdminDashboard user={user} /> : <AuthPage isAdmin />} />
              <Route path="/chairperson/dashboard" element={user ? <ChairpersonDashboard /> : <AuthPage />} />
              <Route path="/secretary/dashboard" element={user ? <SecretaryDashboard /> : <AuthPage />} />
              <Route path="/treasurer/dashboard" element={user ? <TreasurerDashboard /> : <AuthPage />} />
              <Route path="/leaders/dashboard" element={<LeadersDashboard />} />
              <Route path="/admin/member/:userId" element={<MemberDetail />} />
              <Route path="/meetings/new" element={user ? <MeetingModule /> : <AuthPage />} />
              <Route path="/meetings/history" element={user ? <MeetingHistory /> : <AuthPage />} />
            </Routes>
          </Layout>
        </BrowserRouter>
      </AppProvider>
    </ErrorBoundary>
  );
}
