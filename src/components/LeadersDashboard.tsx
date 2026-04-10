import { useState, useEffect } from 'react';
import { db, auth } from '../firebase';
import { collection, onSnapshot, query, where, getDoc, doc } from 'firebase/firestore';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { onAuthStateChanged } from 'firebase/auth';
import { useNavigate } from 'react-router-dom';
import { Users, Calendar, FileText, AlertCircle } from 'lucide-react';
import { useApp } from '../context/AppContext';

export default function LeadersDashboard() {
  const { t } = useApp();
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [isLeader, setIsLeader] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState({
    totalMembers: 0,
    pendingApprovals: 0,
    upcomingMeetings: 0,
    activeLoans: 0
  });
  const navigate = useNavigate();

  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
      if (user) {
        const userDoc = await getDoc(doc(db, 'users', user.uid));
        const roles = userDoc.data()?.roles || [];
        const leaderRoles = ['chairperson', 'secretary', 'treasurer', 'admin'];
        if (userDoc.exists() && roles.some((r: string) => leaderRoles.includes(r))) {
          setIsLeader(true);
        } else {
          navigate('/');
        }
      } else {
        navigate('/');
      }
      setIsAuthReady(true);
    });
    return () => unsubscribeAuth();
  }, [navigate]);

  useEffect(() => {
    if (!isAuthReady || !isLeader) return;

    const usersUnsubscribe = onSnapshot(collection(db, 'users'), (snapshot) => {
      let pending = 0;
      snapshot.forEach(doc => {
        if (!doc.data().isApproved) pending++;
      });
      setStats(prev => ({ ...prev, totalMembers: snapshot.size, pendingApprovals: pending }));
    });

    const loansUnsubscribe = onSnapshot(query(collection(db, 'loan_applications'), where('status', '==', 'approved')), (snapshot) => {
      setStats(prev => ({ ...prev, activeLoans: snapshot.size }));
    });

    const meetingsUnsubscribe = onSnapshot(collection(db, 'meetings'), (snapshot) => {
      setStats(prev => ({ ...prev, upcomingMeetings: snapshot.size }));
    });

    return () => {
      usersUnsubscribe();
      loansUnsubscribe();
      meetingsUnsubscribe();
    };
  }, [isAuthReady, isLeader]);

  if (!isAuthReady) return <div className="flex items-center justify-center min-h-screen">Loading...</div>;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 p-4 flex items-center justify-between sticky top-0 z-10">
        <h1 className="text-xl font-black text-blue-950 dark:text-white uppercase tracking-tight">Leaders Dashboard</h1>
        <div className="flex items-center gap-2">
          <button
            onClick={() => navigate('/meetings')}
            className="px-4 py-2 rounded-lg text-sm font-black uppercase tracking-wider text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all"
          >
            Meetings
          </button>
          <button
            onClick={() => navigate('/admin/dashboard')}
            className="px-4 py-2 rounded-lg text-sm font-black uppercase tracking-wider text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all"
          >
            Admin
          </button>
        </div>
      </div>

      <div className="p-8 space-y-6">
        {error && (
          <div className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 rounded-md flex items-center gap-2 text-sm">
            <AlertCircle className="w-4 h-4" />
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <Card className="border-none shadow-md dark:bg-slate-800 transition-colors">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-gray-500 dark:text-slate-400">Total Members</CardTitle>
              <Users className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-gray-900 dark:text-white">{stats.totalMembers}</div>
            </CardContent>
          </Card>
          <Card className="border-none shadow-md dark:bg-slate-800 transition-colors">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-gray-500 dark:text-slate-400">Pending Approvals</CardTitle>
              <AlertCircle className="h-4 w-4 text-yellow-600 dark:text-yellow-400" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-gray-900 dark:text-white">{stats.pendingApprovals}</div>
            </CardContent>
          </Card>
          <Card className="border-none shadow-md dark:bg-slate-800 transition-colors">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-gray-500 dark:text-slate-400">Total Meetings</CardTitle>
              <Calendar className="h-4 w-4 text-green-600 dark:text-green-400" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-gray-900 dark:text-white">{stats.upcomingMeetings}</div>
            </CardContent>
          </Card>
          <Card className="border-none shadow-md dark:bg-slate-800 transition-colors">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-gray-500 dark:text-slate-400">Active Loans</CardTitle>
              <FileText className="h-4 w-4 text-purple-600 dark:text-purple-400" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-gray-900 dark:text-white">{stats.activeLoans}</div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
