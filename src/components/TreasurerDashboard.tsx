import React, { useState, useEffect } from 'react';
import { db, auth } from '../firebase';
import { collection, onSnapshot, addDoc, query, where, getDocs, doc, getDoc } from 'firebase/firestore';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { handleFirestoreError, OperationType, getErrorMessage } from '../lib/error-handler';
import { useApp } from '../context/AppContext';
import { AlertCircle, CheckCircle2, Loader2, PiggyBank, Receipt, ShieldAlert } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function TreasurerDashboard() {
  const { t } = useApp();
  const navigate = useNavigate();
  const [users, setUsers] = useState<any[]>([]);
  const [loans, setLoans] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isAuthorized, setIsAuthorized] = useState<boolean | null>(null);

  // Form state
  const [repayment, setRepayment] = useState({
    memberId: '',
    loanId: '',
    amount: '',
    date: new Date().toISOString().split('T')[0]
  });

  useEffect(() => {
    const checkAuth = async () => {
      const user = auth.currentUser;
      if (!user) {
        navigate('/');
        return;
      }

      try {
        const userDoc = await getDoc(doc(db, 'users', user.uid));
        if (userDoc.exists()) {
          const roles = userDoc.data().roles || [];
          if (roles.includes('treasurer') || roles.includes('admin')) {
            setIsAuthorized(true);
          } else {
            setIsAuthorized(false);
          }
        } else {
          setIsAuthorized(false);
        }
      } catch (err) {
        console.error('Error checking authorization:', err);
        setIsAuthorized(false);
      }
    };

    checkAuth();
  }, [navigate]);

  useEffect(() => {
    if (isAuthorized === false) {
      const timer = setTimeout(() => navigate('/'), 3000);
      return () => clearTimeout(timer);
    }

    if (!isAuthorized) return;

    const unsubscribeUsers = onSnapshot(collection(db, 'users'), (snapshot) => {
      const list: any[] = [];
      snapshot.forEach((doc) => list.push({ id: doc.id, ...doc.data() }));
      setUsers(list.filter(u => u.isApproved));
      setLoading(false);
    }, (err) => {
      handleFirestoreError(err, OperationType.LIST, 'users');
    });

    const unsubscribeLoans = onSnapshot(collection(db, 'loan_applications'), (snapshot) => {
      const list: any[] = [];
      snapshot.forEach((doc) => list.push({ id: doc.id, ...doc.data() }));
      // Only show approved loans that might need repayment
      setLoans(list.filter(l => l.status === 'approved'));
    }, (err) => {
      handleFirestoreError(err, OperationType.LIST, 'loan_applications');
    });

    return () => {
      unsubscribeUsers();
      unsubscribeLoans();
    };
  }, [isAuthorized, navigate]);

  const handleRepaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    // Validation
    if (!repayment.memberId || !repayment.loanId || !repayment.amount || !repayment.date) {
      setError('All fields are required.');
      return;
    }

    if (Number(repayment.amount) <= 0) {
      setError('Amount must be greater than zero.');
      return;
    }

    setSubmitting(true);
    try {
      // Record the transaction
      await addDoc(collection(db, 'transactions'), {
        type: 'loan_repayment',
        memberId: repayment.memberId,
        loanId: repayment.loanId,
        amount: Number(repayment.amount),
        date: repayment.date,
        recordedBy: auth.currentUser?.uid,
        createdAt: new Date().toISOString()
      });

      // Log the action
      await addDoc(collection(db, 'audit_logs'), {
        adminId: auth.currentUser?.uid,
        adminName: auth.currentUser?.email,
        action: 'RECORD_LOAN_REPAYMENT',
        targetId: repayment.loanId,
        targetType: 'loan',
        details: `Recorded repayment of ${repayment.amount} for loan ${repayment.loanId}`,
        timestamp: new Date().toISOString()
      });

      setSuccess('Loan repayment recorded successfully!');
      setRepayment({
        memberId: '',
        loanId: '',
        amount: '',
        date: new Date().toISOString().split('T')[0]
      });
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.CREATE, 'transactions');
      } catch (finalErr) {
        setError(getErrorMessage(finalErr));
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (isAuthorized === false) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-4">
        <ShieldAlert className="w-16 h-16 text-red-600" />
        <h1 className="text-2xl font-black uppercase tracking-tight">Access Denied</h1>
        <p className="text-slate-600 font-bold">You do not have the required permissions to access the Treasurer Dashboard.</p>
        <p className="text-sm text-slate-400 italic">Redirecting to home...</p>
      </div>
    );
  }

  if (loading || isAuthorized === null) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-black text-slate-900 dark:text-white uppercase tracking-tight">Treasurer Dashboard</h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="shadow-xl border-none bg-white dark:bg-slate-900">
          <CardHeader className="border-b border-slate-100 dark:border-slate-800">
            <CardTitle className="flex items-center gap-2 text-xl font-black uppercase tracking-tight">
              <Receipt className="w-6 h-6 text-blue-600" />
              Record Loan Repayment
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-6">
            <form onSubmit={handleRepaymentSubmit} className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">Member</label>
                <select
                  value={repayment.memberId}
                  onChange={(e) => setRepayment({ ...repayment, memberId: e.target.value, loanId: '' })}
                  className="w-full p-3 bg-slate-50 dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-xl focus:border-blue-600 outline-none transition-all font-bold"
                >
                  <option value="">Select Member</option>
                  {users.map(u => (
                    <option key={u.id} value={u.memberId}>{u.name} ({u.memberId})</option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">Loan Application</label>
                <select
                  value={repayment.loanId}
                  onChange={(e) => setRepayment({ ...repayment, loanId: e.target.value })}
                  disabled={!repayment.memberId}
                  className="w-full p-3 bg-slate-50 dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-xl focus:border-blue-600 outline-none transition-all font-bold disabled:opacity-50"
                >
                  <option value="">Select Loan</option>
                  {loans
                    .filter(l => {
                      const applicant = users.find(u => u.uid === l.applicantId);
                      return applicant?.memberId === repayment.memberId;
                    })
                    .map(l => (
                      <option key={l.id} value={l.id}>Loan {l.id.slice(-4)} - TZS {l.amount.toLocaleString()}</option>
                    ))
                  }
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">Amount (TZS)</label>
                <input
                  type="number"
                  value={repayment.amount}
                  onChange={(e) => setRepayment({ ...repayment, amount: e.target.value })}
                  placeholder="Enter amount"
                  className="w-full p-3 bg-slate-50 dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-xl focus:border-blue-600 outline-none transition-all font-bold"
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">Date</label>
                <input
                  type="date"
                  value={repayment.date}
                  onChange={(e) => setRepayment({ ...repayment, date: e.target.value })}
                  className="w-full p-3 bg-slate-50 dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-xl focus:border-blue-600 outline-none transition-all font-bold"
                />
              </div>

              {error && (
                <div className="p-4 bg-red-50 dark:bg-red-900/20 border-2 border-red-200 dark:border-red-800 rounded-xl flex items-center gap-3 text-red-700 dark:text-red-400 text-sm font-bold">
                  <AlertCircle className="w-5 h-5" />
                  {error}
                </div>
              )}

              {success && (
                <div className="p-4 bg-green-50 dark:bg-green-900/20 border-2 border-green-200 dark:border-green-800 rounded-xl flex items-center gap-3 text-green-700 dark:text-green-400 text-sm font-bold">
                  <CheckCircle2 className="w-5 h-5" />
                  {success}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white p-4 rounded-xl font-black uppercase tracking-widest shadow-lg shadow-blue-600/30 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {submitting ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Record Repayment'}
              </button>
            </form>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card className="shadow-xl border-none bg-white dark:bg-slate-900">
            <CardHeader className="border-b border-slate-100 dark:border-slate-800">
              <CardTitle className="flex items-center gap-2 text-xl font-black uppercase tracking-tight">
                <PiggyBank className="w-6 h-6 text-green-600" />
                Quick Stats
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-6 space-y-4">
              <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-xl">
                <p className="text-sm font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider">Active Loans</p>
                <p className="text-3xl font-black text-slate-900 dark:text-white">{loans.length}</p>
              </div>
              <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-xl">
                <p className="text-sm font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider">Total Members</p>
                <p className="text-3xl font-black text-slate-900 dark:text-white">{users.length}</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
