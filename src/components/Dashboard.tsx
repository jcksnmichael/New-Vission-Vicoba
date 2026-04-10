import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PiggyBank, FileText, AlertCircle, Bell, Receipt, History, Loader2 } from 'lucide-react';
import { db, auth } from '../firebase';
import { collection, onSnapshot, query, where, getDoc, doc, orderBy } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import { useApp } from '../context/AppContext';
import { handleFirestoreError, OperationType } from '../lib/error-handler';

export default function Dashboard() {
  const { t } = useApp();
  const [userData, setUserData] = useState<any>(null);
  const [mySavings, setMySavings] = useState<any[]>([]);
  const [myLoans, setMyLoans] = useState<any[]>([]);
  const [myRepayments, setMyRepayments] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setLoading(false);
        return;
      }

      try {
        const userDoc = await getDoc(doc(db, 'users', user.uid));
        if (userDoc.exists()) {
          const data = userDoc.data();
          setUserData(data);

          // Fetch My Savings
          if (data.memberId) {
            const savingsQuery = query(
              collection(db, 'savings'), 
              where('memberId', '==', data.memberId),
              orderBy('date', 'desc')
            );
            onSnapshot(savingsQuery, (snapshot) => {
              const list: any[] = [];
              snapshot.forEach((doc) => list.push({ id: doc.id, ...doc.data() }));
              setMySavings(list);
            }, (error) => handleFirestoreError(error, OperationType.LIST, 'savings'));
          }

          // Fetch My Loans
          const loansQuery = query(
            collection(db, 'loan_applications'), 
            where('applicantId', '==', user.uid),
            orderBy('date', 'desc')
          );
          onSnapshot(loansQuery, (snapshot) => {
            const list: any[] = [];
            snapshot.forEach((doc) => list.push({ id: doc.id, ...doc.data() }));
            setMyLoans(list);
          }, (error) => handleFirestoreError(error, OperationType.LIST, 'loan_applications'));

          // Fetch My Repayments (Transactions)
          const repaymentsQuery = query(
            collection(db, 'transactions'),
            where('type', '==', 'loan_repayment'),
            where('memberId', '==', data.memberId || user.uid),
            orderBy('date', 'desc')
          );
          onSnapshot(repaymentsQuery, (snapshot) => {
            const list: any[] = [];
            snapshot.forEach((doc) => list.push({ id: doc.id, ...doc.data() }));
            setMyRepayments(list);
          }, (error) => handleFirestoreError(error, OperationType.LIST, 'transactions'));
        }
      } catch (error) {
        console.error("Error fetching dashboard data:", error);
      } finally {
        setLoading(false);
      }
    });

    // Fetch Notifications (Global)
    const notificationsQuery = query(collection(db, 'notifications'), orderBy('date', 'desc'));
    const unsubscribeNotifications = onSnapshot(notificationsQuery, (snapshot) => {
      const notes: any[] = [];
      snapshot.forEach((doc) => notes.push({ id: doc.id, ...doc.data() }));
      setNotifications(notes);
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'notifications'));

    return () => {
      unsubscribeAuth();
      unsubscribeNotifications();
    };
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  const totalSavingsAmount = mySavings.reduce((acc, curr) => acc + (curr.amount || 0), 0);
  const totalLoansAmount = myLoans.filter(l => l.status === 'approved').reduce((acc, curr) => acc + (curr.amount || 0), 0);
  const totalRepaymentsAmount = myRepayments.reduce((acc, curr) => acc + (curr.amount || 0), 0);

  return (
    <div className="p-4 space-y-8 max-w-7xl mx-auto">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-black text-blue-950 dark:text-white uppercase tracking-tight">{t('dashboard')}</h1>
        <p className="text-slate-500 dark:text-slate-400 font-medium">Welcome back to your New Vision Vicoba account summary.</p>
      </div>
      
      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="border-none shadow-xl bg-white dark:bg-slate-800 border-l-4 border-l-green-600 transition-all hover:scale-[1.02]">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">{t('mySavings')}</CardTitle>
            <PiggyBank className="h-5 w-5 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-black text-slate-900 dark:text-white">TZS {totalSavingsAmount.toLocaleString()}</div>
            <p className="text-xs text-slate-400 mt-1 font-bold">Total contributions to date</p>
          </CardContent>
        </Card>
        
        <Card className="border-none shadow-xl bg-white dark:bg-slate-800 border-l-4 border-l-purple-600 transition-all hover:scale-[1.02]">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">{t('myLoans')}</CardTitle>
            <FileText className="h-5 w-5 text-purple-600" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-black text-slate-900 dark:text-white">TZS {totalLoansAmount.toLocaleString()}</div>
            <p className="text-xs text-slate-400 mt-1 font-bold">{myLoans.filter(l => l.status === 'pending').length} pending applications</p>
          </CardContent>
        </Card>
        
        <Card className="border-none shadow-xl bg-white dark:bg-slate-800 border-l-4 border-l-blue-600 transition-all hover:scale-[1.02]">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">{t('myRepayments')}</CardTitle>
            <Receipt className="h-5 w-5 text-blue-600" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-black text-slate-900 dark:text-white">TZS {totalRepaymentsAmount.toLocaleString()}</div>
            <p className="text-xs text-slate-400 mt-1 font-bold">Total loan repayments made</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Saving Statement */}
        <Card className="border-none shadow-xl bg-white dark:bg-slate-800 overflow-hidden">
          <CardHeader className="bg-slate-50 dark:bg-slate-900/50 border-b dark:border-slate-700 flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-lg font-black uppercase tracking-tight text-slate-900 dark:text-white">
              <History className="h-5 w-5 text-green-600" />
              {t('savingStatement')}
            </CardTitle>
            <button className="text-xs font-black uppercase tracking-widest text-blue-600 hover:underline">
              {t('viewFullStatement')}
            </button>
          </CardHeader>
          <CardContent className="p-0">
            <div className="max-h-[300px] overflow-y-auto">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 bg-slate-50 dark:bg-slate-900 z-10">
                  <tr className="text-[10px] font-black uppercase tracking-widest text-slate-400 border-b dark:border-slate-700">
                    <th className="px-6 py-3">{t('date')}</th>
                    <th className="px-6 py-3 text-right">{t('amount')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y dark:divide-slate-700">
                  {mySavings.length > 0 ? mySavings.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                      <td className="px-6 py-4 text-sm font-bold text-slate-600 dark:text-slate-400">{s.date}</td>
                      <td className="px-6 py-4 text-sm text-right font-black text-slate-900 dark:text-white">TZS {s.amount.toLocaleString()}</td>
                    </tr>
                  )) : (
                    <tr>
                      <td colSpan={2} className="px-6 py-8 text-center text-slate-400 italic text-sm">{t('noSavingsFound')}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        {/* Loan Statement */}
        <Card className="border-none shadow-xl bg-white dark:bg-slate-800 overflow-hidden">
          <CardHeader className="bg-slate-50 dark:bg-slate-900/50 border-b dark:border-slate-700">
            <CardTitle className="flex items-center gap-2 text-lg font-black uppercase tracking-tight text-slate-900 dark:text-white">
              <FileText className="h-5 w-5 text-purple-600" />
              {t('loanStatement')}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="max-h-[300px] overflow-y-auto">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 bg-slate-50 dark:bg-slate-900 z-10">
                  <tr className="text-[10px] font-black uppercase tracking-widest text-slate-400 border-b dark:border-slate-700">
                    <th className="px-6 py-3">{t('date')}</th>
                    <th className="px-6 py-3">{t('amount')}</th>
                    <th className="px-6 py-3 text-right">{t('status')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y dark:divide-slate-700">
                  {myLoans.length > 0 ? myLoans.map((l) => (
                    <tr key={l.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                      <td className="px-6 py-4 text-sm font-bold text-slate-600 dark:text-slate-400">{l.date || 'N/A'}</td>
                      <td className="px-6 py-4 text-sm font-black text-slate-900 dark:text-white">TZS {l.amount.toLocaleString()}</td>
                      <td className="px-6 py-4 text-right">
                        <span className={`px-2 py-1 rounded text-[10px] font-black uppercase tracking-tighter ${
                          l.status === 'approved' ? 'bg-green-100 text-green-700' : 
                          l.status === 'rejected' ? 'bg-red-100 text-red-700' : 
                          'bg-amber-100 text-amber-700'
                        }`}>
                          {l.status}
                        </span>
                      </td>
                    </tr>
                  )) : (
                    <tr>
                      <td colSpan={3} className="px-6 py-8 text-center text-slate-400 italic text-sm">{t('noLoansFound')}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        {/* Repayment Statement */}
        <Card className="border-none shadow-xl bg-white dark:bg-slate-800 overflow-hidden">
          <CardHeader className="bg-slate-50 dark:bg-slate-900/50 border-b dark:border-slate-700">
            <CardTitle className="flex items-center gap-2 text-lg font-black uppercase tracking-tight text-slate-900 dark:text-white">
              <Receipt className="h-5 w-5 text-blue-600" />
              {t('repaymentStatement')}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="max-h-[300px] overflow-y-auto">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 bg-slate-50 dark:bg-slate-900 z-10">
                  <tr className="text-[10px] font-black uppercase tracking-widest text-slate-400 border-b dark:border-slate-700">
                    <th className="px-6 py-3">{t('date')}</th>
                    <th className="px-6 py-3">{t('loanId')}</th>
                    <th className="px-6 py-3 text-right">{t('amount')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y dark:divide-slate-700">
                  {myRepayments.length > 0 ? myRepayments.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                      <td className="px-6 py-4 text-sm font-bold text-slate-600 dark:text-slate-400">{r.date}</td>
                      <td className="px-6 py-4 text-sm font-mono text-blue-600 dark:text-blue-400">{r.loanId || 'N/A'}</td>
                      <td className="px-6 py-4 text-sm text-right font-black text-slate-900 dark:text-white">TZS {r.amount.toLocaleString()}</td>
                    </tr>
                  )) : (
                    <tr>
                      <td colSpan={3} className="px-6 py-8 text-center text-slate-400 italic text-sm">{t('noRepaymentsFound')}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        {/* Notifications */}
        <Card className="border-none shadow-xl bg-white dark:bg-slate-800 overflow-hidden">
          <CardHeader className="bg-slate-50 dark:bg-slate-900/50 border-b dark:border-slate-700">
            <CardTitle className="flex items-center gap-2 text-lg font-black uppercase tracking-tight text-slate-900 dark:text-white">
              <Bell className="h-5 w-5 text-red-600" />
              {t('recentNotifications')}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6">
            <div className="space-y-4 max-h-[300px] overflow-y-auto pr-2">
              {notifications.length > 0 ? (
                notifications.map((n) => (
                  <div key={n.id} className="p-4 bg-slate-50 dark:bg-slate-900/50 rounded-xl border border-slate-100 dark:border-slate-700">
                    <p className="text-sm font-bold text-slate-700 dark:text-slate-300">{n.message}</p>
                    <div className="flex items-center justify-between mt-2">
                      <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{n.date}</span>
                      <span className={`px-2 py-0.5 rounded text-[8px] font-black uppercase tracking-tighter ${
                        n.type === 'urgent' ? 'bg-red-100 text-red-700' : 'bg-blue-100 text-blue-700'
                      }`}>
                        {n.type}
                      </span>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-8 text-slate-400 italic text-sm">No notifications found.</div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
