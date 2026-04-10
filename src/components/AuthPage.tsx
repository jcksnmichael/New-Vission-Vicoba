import React, { useState } from 'react';
import { auth, db } from '../firebase';
import { signInWithEmailAndPassword, createUserWithEmailAndPassword } from 'firebase/auth';
import { doc, setDoc, getDoc } from 'firebase/firestore';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useNavigate } from 'react-router-dom';
import { handleFirestoreError, OperationType, getErrorMessage } from '../lib/error-handler';
import { AlertCircle, Eye, EyeOff } from 'lucide-react';
import { useApp } from '../context/AppContext';

export default function AuthPage({ isAdmin = false }: { isAdmin?: boolean }) {
  const { t } = useApp();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [memberId, setMemberId] = useState('');
  const [isLogin, setIsLogin] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmedEmail = email.trim();
    const trimmedPassword = password.trim();
    try {
      if (isAdmin) {
        try {
          await signInWithEmailAndPassword(auth, trimmedEmail, trimmedPassword);
          navigate('/admin/dashboard');
        } catch (err: any) {
          console.error(err);
          setError(t('invalidCredentials'));
        }
        return;
      }

      if (isLogin) {
        const userCredential = await signInWithEmailAndPassword(auth, trimmedEmail, trimmedPassword);
        let userDoc;
        try {
          userDoc = await getDoc(doc(db, 'users', userCredential.user.uid));
        } catch (err) {
          handleFirestoreError(err, OperationType.GET, `users/${userCredential.user.uid}`);
        }
        
        if (!userDoc?.exists()) {
          setError('Account not found in Vicoba records.');
          auth.signOut();
        } else if (!userDoc.data().isApproved) {
          setError('Account not approved yet.');
          auth.signOut();
        } else {
          navigate('/');
        }
      } else {
        const userCredential = await createUserWithEmailAndPassword(auth, trimmedEmail, trimmedPassword);
        const isAdminEmail = trimmedEmail === 'jcksnmichael44@gmail.com' || trimmedEmail === 'jcksnmandela@gmail.com';
        try {
          await setDoc(doc(db, 'users', userCredential.user.uid), {
            uid: userCredential.user.uid,
            email: trimmedEmail,
            name,
            roles: isAdminEmail ? ['admin', 'member'] : ['member'],
            isApproved: isAdminEmail,
            memberId: memberId || null,
            createdAt: new Date().toISOString()
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `users/${userCredential.user.uid}`);
        }
        if (isAdminEmail) {
          alert('Admin account created and approved! You can now log in to the admin panel.');
          setIsLogin(true);
        } else {
          alert('Signup successful! Please wait for approval.');
        }
      }
    } catch (err: any) {
      console.error(err);
      if (err.code === 'auth/invalid-credential') {
        setError(t('invalidCredentials'));
      } else if (err.code === 'auth/user-not-found') {
        setError(t('invalidCredentials'));
      } else if (err.code === 'auth/wrong-password') {
        setError(t('invalidCredentials'));
      } else if (err.code === 'auth/invalid-email') {
        setError(t('invalidCredentials'));
      } else if (err.code === 'auth/network-request-failed') {
        setError(t('networkError'));
      } else {
        setError(getErrorMessage(err));
      }
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center p-4">
      <Card className="max-w-md w-full border-none shadow-2xl dark:bg-slate-800 transition-colors">
        <CardHeader className="text-center pb-2">
          <CardTitle className="text-3xl font-bold text-blue-950 dark:text-white">
            {isAdmin ? t('adminLogin') : (isLogin ? t('login') : t('signup'))}
          </CardTitle>
          <p className="text-sm text-gray-500 dark:text-slate-400 mt-2">
            {isAdmin ? 'Access the Vicoba administration panel' : 'Manage your Vicoba savings and loans'}
          </p>
        </CardHeader>
        <CardContent>
          {error && (
            <div className="mb-6 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 rounded-lg flex items-center gap-2 text-sm animate-in fade-in slide-in-from-top-1">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              {error}
            </div>
          )}
          <form onSubmit={handleAuth} className="space-y-5">
            {!isAdmin && !isLogin && (
              <>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-gray-500 dark:text-slate-400 uppercase tracking-wider ml-1">{t('fullName')}</label>
                  <input 
                    type="text" 
                    placeholder="Jackson Michael" 
                    value={name} 
                    onChange={(e) => setName(e.target.value)} 
                    className="w-full p-3 bg-gray-50 dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all dark:text-white" 
                    required 
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-gray-500 dark:text-slate-400 uppercase tracking-wider ml-1">{t('memberId')} ({t('optional')})</label>
                  <input 
                    type="text" 
                    placeholder="VIC-1234" 
                    value={memberId} 
                    onChange={(e) => setMemberId(e.target.value)} 
                    className="w-full p-3 bg-gray-50 dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all dark:text-white" 
                  />
                </div>
              </>
            )}
            <div className="space-y-1">
              <label className="text-xs font-semibold text-gray-500 dark:text-slate-400 uppercase tracking-wider ml-1">{t('email')}</label>
              <input 
                type="email" 
                placeholder="email@example.com" 
                value={email} 
                onChange={(e) => setEmail(e.target.value)} 
                className="w-full p-3 bg-gray-50 dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all dark:text-white" 
                required 
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-gray-500 dark:text-slate-400 uppercase tracking-wider ml-1">{t('password')}</label>
              <div className="relative">
                <input 
                  type={showPassword ? "text" : "password"} 
                  placeholder="••••••••" 
                  value={password} 
                  onChange={(e) => setPassword(e.target.value)} 
                  className="w-full p-3 bg-gray-50 dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all dark:text-white" 
                  required 
                />
                <button 
                  type="button" 
                  onClick={() => setShowPassword(!showPassword)} 
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-blue-500 transition-colors"
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>
            <button 
              type="submit" 
              className="w-full bg-blue-950 dark:bg-blue-600 text-white p-3 rounded-xl font-bold hover:bg-blue-900 dark:hover:bg-blue-700 transition-all shadow-lg shadow-blue-900/20"
            >
              {isAdmin ? t('login') : (isLogin ? t('login') : t('signup'))}
            </button>
            
            <div className="flex flex-col gap-3 pt-4 border-t dark:border-slate-700">
              {!isAdmin && (
                <button 
                  type="button" 
                  onClick={() => setIsLogin(!isLogin)} 
                  className="text-sm text-blue-600 dark:text-blue-400 hover:underline font-medium"
                >
                  {isLogin ? t('dontHaveAccount') : t('alreadyHaveAccount')}
                </button>
              )}
              {isAdmin ? (
                <button 
                  type="button" 
                  onClick={() => navigate('/')} 
                  className="text-sm text-gray-500 dark:text-slate-400 hover:underline font-medium"
                >
                  {t('memberLogin')}
                </button>
              ) : (
                <button 
                  type="button" 
                  onClick={() => navigate('/admin')} 
                  className="text-sm text-gray-500 dark:text-slate-400 hover:underline font-medium"
                >
                  {t('adminLogin')}
                </button>
              )}
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
