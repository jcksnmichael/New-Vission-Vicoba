import { useState, useEffect } from 'react';
import { auth, db } from '../firebase';
import { signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { Globe, Moon, Sun, LayoutDashboard, User as UserIcon } from 'lucide-react';
import UserProfile from './UserProfile';

export default function Header({ user }: { user: any }) {
  const navigate = useNavigate();
  const { language, setLanguage, theme, setTheme, t } = useApp();
  const [isLeader, setIsLeader] = useState(false);
  const [userName, setUserName] = useState('');
  const [showProfile, setShowProfile] = useState(false);

  useEffect(() => {
    if (user) {
      const fetchUserData = async () => {
        const userDoc = await getDoc(doc(db, 'users', user.uid));
        if (userDoc.exists()) {
          const data = userDoc.data();
          setUserName(data.name || '');
          const roles = data.roles || [];
          const leaderRoles = ['chairperson', 'secretary', 'treasurer', 'admin'];
          setIsLeader(roles.some((r: string) => leaderRoles.includes(r)));
        }
      };
      fetchUserData();
    } else {
      setIsLeader(false);
      setUserName('');
    }
  }, [user]);

  const handleLogout = async () => {
    await signOut(auth);
    if (window.location.pathname.startsWith('/admin')) {
      navigate('/admin');
    } else {
      navigate('/');
    }
  };

  return (
    <header className="bg-blue-950 dark:bg-slate-900 text-white p-4 shadow-md transition-colors sticky top-0 z-40">
      <div className="container mx-auto flex flex-col md:flex-row justify-between items-center gap-4">
        <div className="flex items-center gap-4">
          <h1 className="text-xl font-bold cursor-pointer" onClick={() => navigate('/')}>New Vision Vicoba</h1>
          {user && userName && (
            <div className="hidden md:block border-l border-blue-800 dark:border-slate-700 pl-4">
              <p className="text-sm font-medium text-blue-200 dark:text-slate-400">
                {t('welcome')}, <span className="text-white font-bold">{userName}</span>
              </p>
            </div>
          )}
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 bg-blue-900/50 dark:bg-slate-800 p-1 rounded-lg">
            <button 
              onClick={() => setLanguage(language === 'en' ? 'sw' : 'en')}
              className="flex items-center gap-1 text-xs px-2 py-1 hover:bg-blue-800 dark:hover:bg-slate-700 rounded transition-colors"
              title={t('language')}
            >
              <Globe className="w-3 h-3" />
              {language === 'en' ? 'SW' : 'EN'}
            </button>
            <button 
              onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
              className="p-1 hover:bg-blue-800 dark:hover:bg-slate-700 rounded transition-colors"
              title={t('theme')}
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
          </div>
          <nav className="flex items-center gap-4">
            {user && (
              <button 
                onClick={() => setShowProfile(true)} 
                className="flex items-center gap-1 text-sm hover:underline bg-blue-800/40 px-3 py-1 rounded transition-colors"
                title={t('profile')}
              >
                <UserIcon className="w-4 h-4" />
                <span className="hidden sm:inline">{t('profile')}</span>
              </button>
            )}
            {user && isLeader && (
              <button 
                onClick={() => navigate('/leaders/dashboard')} 
                className="flex items-center gap-1 text-sm hover:underline bg-blue-800/40 px-3 py-1 rounded transition-colors"
              >
                <LayoutDashboard className="w-4 h-4" />
                <span className="hidden sm:inline">Leaders</span>
              </button>
            )}
            {user && (
              <button onClick={handleLogout} className="text-sm hover:underline bg-red-600/20 hover:bg-red-600/40 px-3 py-1 rounded transition-colors">
                {t('logout')}
              </button>
            )}
          </nav>
        </div>
      </div>
      {showProfile && <UserProfile onClose={() => setShowProfile(false)} />}
    </header>
  );
}
