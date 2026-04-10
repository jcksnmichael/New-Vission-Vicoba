import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { db, auth } from '../firebase';
import { doc, getDoc, collection, query, where, onSnapshot } from 'firebase/firestore';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { User, PiggyBank, FileText, ArrowLeft, Loader2, AlertCircle } from 'lucide-react';
import { handleFirestoreError, OperationType, getErrorMessage } from '../lib/error-handler';
import { useApp } from '../context/AppContext';
import { onAuthStateChanged } from 'firebase/auth';

export default function MemberDetail() {
  const { t } = useApp();
  const { userId } = useParams<{ userId: string }>();
  const navigate = useNavigate();
  const [member, setMember] = useState<any>(null);
  const [savings, setSavings] = useState<any[]>([]);
  const [loans, setLoans] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setLoading(false);
        setError(t('notAuthenticated'));
        return;
      }

      if (!userId) return;

      let unsubscribeSavings: () => void = () => {};
      let unsubscribeLoans: () => void = () => {};

      const fetchMemberData = async () => {
        try {
          const userDoc = await getDoc(doc(db, 'users', userId));
          if (userDoc.exists()) {
            const userData = { id: userDoc.id, ...userDoc.data() } as any;
            setMember(userData);

            // Fetch Savings for this member
            if (userData.memberId) {
              const savingsQuery = query(collection(db, 'savings'), where('memberId', '==', userData.memberId));
              unsubscribeSavings = onSnapshot(savingsQuery, (snapshot) => {
                const savingsList: any[] = [];
                snapshot.forEach((doc) => {
                  savingsList.push({ id: doc.id, ...doc.data() });
                });
                setSavings(savingsList.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()));
              }, (err) => {
                handleFirestoreError(err, OperationType.LIST, 'savings');
              });
            }

            // Fetch Loans for this member
            const loansQuery = query(collection(db, 'loan_applications'), where('applicantId', '==', userData.uid));
            unsubscribeLoans = onSnapshot(loansQuery, (snapshot) => {
              const loansList: any[] = [];
              snapshot.forEach((doc) => {
                loansList.push({ id: doc.id, ...doc.data() });
              });
              setLoans(loansList);
            }, (err) => {
              handleFirestoreError(err, OperationType.LIST, 'loan_applications');
            });

          } else {
            setError(t('noMembersFound'));
          }
        } catch (err) {
          try {
            handleFirestoreError(err, OperationType.GET, `users/${userId}`);
          } catch (finalErr) {
            setError(getErrorMessage(finalErr));
          }
        } finally {
          setLoading(false);
        }
      };

      fetchMemberData();

      return () => {
        unsubscribeSavings();
        unsubscribeLoans();
      };
    });

    return () => unsubscribeAuth();
  }, [userId, t]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  if (error || !member) {
    return (
      <div className="p-4">
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 p-4 rounded-md flex items-center gap-2">
          <AlertCircle className="w-5 h-5" />
          {error || t('noMembersFound')}
        </div>
        <button onClick={() => navigate('/admin/dashboard')} className="mt-4 flex items-center gap-2 text-blue-600 dark:text-blue-400 hover:underline">
          <ArrowLeft className="w-4 h-4" /> {t('backToDashboard')}
        </button>
      </div>
    );
  }

  return (
    <div className="p-4 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <button onClick={() => navigate('/admin/dashboard')} className="flex items-center gap-2 text-gray-600 dark:text-slate-400 hover:text-gray-900 dark:hover:text-white transition-colors">
          <ArrowLeft className="w-4 h-4" /> {t('backToDashboard')}
        </button>
        <h1 className="text-2xl font-bold text-blue-950 dark:text-white">{t('memberDetails')}</h1>
        <div className="hidden sm:block w-24"></div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Personal Info */}
        <Card className="lg:col-span-1 border-none shadow-md dark:bg-slate-800 transition-colors">
          <CardHeader className="bg-blue-50/50 dark:bg-slate-900/50 border-b dark:border-slate-700">
            <CardTitle className="flex items-center gap-2 text-blue-900 dark:text-blue-400">
              <User className="w-5 h-5" />
              {t('personalInformation')}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 pt-6">
            <div>
              <label className="text-xs font-bold text-gray-400 dark:text-slate-500 uppercase tracking-wider">{t('name')}</label>
              <p className="text-lg font-semibold text-gray-900 dark:text-white">{member.name}</p>
            </div>
            <div>
              <label className="text-xs font-bold text-gray-400 dark:text-slate-500 uppercase tracking-wider">{t('email')}</label>
              <p className="text-gray-700 dark:text-slate-300">{member.email}</p>
            </div>
            <div>
              <label className="text-xs font-bold text-gray-400 dark:text-slate-500 uppercase tracking-wider">{t('memberId')}</label>
              <p className="font-mono text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-900/30 px-2 py-1 rounded inline-block mt-1">{member.memberId || 'Not Assigned'}</p>
            </div>
            <div>
              <label className="text-xs font-bold text-gray-400 dark:text-slate-500 uppercase tracking-wider">{t('role')}</label>
              <div className="flex flex-wrap gap-1 mt-1">
                {(member.roles || []).map((r: string) => (
                  <span key={r} className="px-2 py-0.5 bg-gray-100 dark:bg-slate-700 text-gray-600 dark:text-slate-300 rounded text-xs capitalize">{r}</span>
                ))}
              </div>
            </div>
            <div>
              <label className="text-xs font-bold text-gray-400 dark:text-slate-500 uppercase tracking-wider">{t('status')}</label>
              <p className="mt-1">
                <span className={`px-2 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
                  member.isApproved 
                    ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' 
                    : 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400'
                }`}>
                  {member.isApproved ? t('approved') : t('pending')}
                </span>
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Savings History */}
        <Card className="lg:col-span-2 border-none shadow-md dark:bg-slate-800 transition-colors">
          <CardHeader className="bg-green-50/50 dark:bg-slate-900/50 border-b dark:border-slate-700">
            <CardTitle className="flex items-center gap-2 text-green-900 dark:text-green-400">
              <PiggyBank className="w-5 h-5" />
              {t('savingsHistory')}
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-6">
            {savings.length === 0 ? (
              <div className="text-center py-12">
                <PiggyBank className="w-12 h-12 text-gray-200 dark:text-slate-700 mx-auto mb-2" />
                <p className="text-gray-500 dark:text-slate-500 italic">{t('noSavingsFound')}</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b dark:border-slate-700 text-gray-500 dark:text-slate-400">
                      <th className="text-left py-3 font-bold uppercase text-xs tracking-wider">{t('date')}</th>
                      <th className="text-right py-3 font-bold uppercase text-xs tracking-wider">{t('amount')} (TZS)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y dark:divide-slate-700">
                    {savings.map((s) => (
                      <tr key={s.id} className="hover:bg-gray-50 dark:hover:bg-slate-700/50 transition-colors">
                        <td className="py-3 text-gray-700 dark:text-slate-300">{s.date}</td>
                        <td className="py-3 text-right font-semibold text-gray-900 dark:text-white">{s.amount.toLocaleString()}</td>
                      </tr>
                    ))}
                    <tr className="bg-green-50/30 dark:bg-green-900/10 font-bold text-green-900 dark:text-green-400">
                      <td className="py-4 px-2">{t('totalSavings')}</td>
                      <td className="py-4 px-2 text-right">
                        TZS {savings.reduce((acc, curr) => acc + curr.amount, 0).toLocaleString()}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Loan History */}
        <Card className="lg:col-span-3 border-none shadow-md dark:bg-slate-800 transition-colors">
          <CardHeader className="bg-purple-50/50 dark:bg-slate-900/50 border-b dark:border-slate-700">
            <CardTitle className="flex items-center gap-2 text-purple-900 dark:text-purple-400">
              <FileText className="w-5 h-5" />
              {t('loanApplications')}
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-6">
            {loans.length === 0 ? (
              <div className="text-center py-12">
                <FileText className="w-12 h-12 text-gray-200 dark:text-slate-700 mx-auto mb-2" />
                <p className="text-gray-500 dark:text-slate-500 italic">{t('noLoansFound')}</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b dark:border-slate-700 text-gray-500 dark:text-slate-400">
                      <th className="text-left py-3 font-bold uppercase text-xs tracking-wider">{t('date')}</th>
                      <th className="text-left py-3 font-bold uppercase text-xs tracking-wider">{t('loanAmount')} (TZS)</th>
                      <th className="text-right py-3 font-bold uppercase text-xs tracking-wider">{t('status')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y dark:divide-slate-700">
                    {loans.map((l) => (
                      <React.Fragment key={l.id}>
                        <tr className="hover:bg-gray-50 dark:hover:bg-slate-700/50 transition-colors">
                          <td className="py-3 text-gray-700 dark:text-slate-300">{l.date || 'N/A'}</td>
                          <td className="py-3 font-semibold text-gray-900 dark:text-white">{l.amount.toLocaleString()}</td>
                          <td className="py-3 text-right">
                            <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                              l.status === 'approved' ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' : 
                              l.status === 'rejected' ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400' : 
                              'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400'
                            }`}>
                              {l.status}
                            </span>
                          </td>
                        </tr>
                        <tr>
                          <td colSpan={3} className="px-4 py-2 bg-gray-50 dark:bg-slate-900">
                            <div className="text-xs text-gray-500 dark:text-slate-400">
                              <p className="font-bold mb-1">{t('auditTrail')}:</p>
                              {l.auditTrail?.map((entry: any, idx: number) => (
                                <p key={idx}>
                                  {new Date(entry.timestamp).toLocaleString()}: {entry.action} {entry.reason ? `(${entry.reason})` : ''}
                                </p>
                              ))}
                            </div>
                          </td>
                        </tr>
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
