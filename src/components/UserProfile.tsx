import React, { useState, useEffect } from 'react';
import { auth, db } from '../firebase';
import { doc, getDoc } from 'firebase/firestore';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { User, Mail, Hash, Shield, Calendar, X, Loader2 } from 'lucide-react';
import { useApp } from '../context/AppContext';

export default function UserProfile({ onClose }: { onClose: () => void }) {
  const { t } = useApp();
  const [userData, setUserData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchUserData = async () => {
      if (auth.currentUser) {
        const userDoc = await getDoc(doc(db, 'users', auth.currentUser.uid));
        if (userDoc.exists()) {
          setUserData(userDoc.data());
        }
      }
      setLoading(false);
    };
    fetchUserData();
  }, []);

  if (loading) {
    return (
      <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50">
        <Loader2 className="w-8 h-8 animate-spin text-white" />
      </div>
    );
  }

  if (!userData) return null;

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <Card className="w-full max-w-md bg-white dark:bg-slate-900 border-none shadow-2xl animate-in zoom-in duration-200">
        <CardHeader className="flex flex-row items-center justify-between border-b dark:border-slate-800 pb-4">
          <CardTitle className="text-xl font-bold flex items-center gap-2 text-blue-950 dark:text-white">
            <User className="w-5 h-5 text-blue-600" />
            {t('profile')}
          </CardTitle>
          <button onClick={onClose} className="p-1 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-full transition-colors">
            <X className="w-6 h-6 text-gray-500" />
          </button>
        </CardHeader>
        <CardContent className="pt-6 space-y-6">
          <div className="flex flex-col items-center gap-2 mb-4">
            <div className="w-20 h-20 bg-blue-100 dark:bg-blue-900/30 rounded-full flex items-center justify-center">
              <User className="w-10 h-10 text-blue-600 dark:text-blue-400" />
            </div>
            <h2 className="text-xl font-bold text-gray-900 dark:text-white">{userData.name}</h2>
            <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
              userData.isApproved 
                ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' 
                : 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400'
            }`}>
              {userData.isApproved ? t('approved') : t('pending')}
            </span>
          </div>

          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <Mail className="w-5 h-5 text-gray-400" />
              <div>
                <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">{t('email')}</p>
                <p className="text-gray-700 dark:text-slate-300">{userData.email}</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Hash className="w-5 h-5 text-gray-400" />
              <div>
                <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">{t('memberId')}</p>
                <p className="text-gray-700 dark:text-slate-300 font-mono">{userData.memberId || 'N/A'}</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Shield className="w-5 h-5 text-gray-400" />
              <div>
                <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">{t('role')}</p>
                <div className="flex flex-wrap gap-1 mt-1">
                  {(userData.roles || []).map((r: string) => (
                    <span key={r} className="px-2 py-0.5 bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300 rounded text-xs capitalize border border-blue-100 dark:border-blue-800">
                      {r}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Calendar className="w-5 h-5 text-gray-400" />
              <div>
                <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">{t('registrationDate')}</p>
                <p className="text-gray-700 dark:text-slate-300">
                  {userData.createdAt ? new Date(userData.createdAt).toLocaleDateString() : 'N/A'}
                </p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
