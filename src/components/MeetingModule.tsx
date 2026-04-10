import React, { useState, useEffect } from 'react';
import { db } from '../firebase';
import { collection, addDoc, getDocs } from 'firebase/firestore';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Link } from 'react-router-dom';
import { handleFirestoreError, OperationType, getErrorMessage } from '../lib/error-handler';
import { AlertCircle, History, Save, UserCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';

export default function MeetingModule() {
  const { t } = useApp();
  const [topic, setTopic] = useState('');
  const [notes, setNotes] = useState('');
  const [date, setDate] = useState('');
  const [members, setMembers] = useState<{ id: string; name: string }[]>([]);
  const [attendance, setAttendance] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fetchMembers = async () => {
      try {
        const usersSnapshot = await getDocs(collection(db, 'users'));
        const memberList = usersSnapshot.docs
          .filter(doc => (doc.data().roles || []).includes('member'))
          .map(doc => ({ id: doc.id, name: doc.data().name }));
        setMembers(memberList);
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'users');
      }
    };
    fetchMembers();
  }, []);

  const toggleAttendance = (memberId: string) => {
    setAttendance(prev => ({ ...prev, [memberId]: !prev[memberId] }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await addDoc(collection(db, 'meetings'), {
        topic,
        notes,
        date,
        attendance: Object.entries(attendance)
          .filter(([_, present]) => present)
          .map(([id, _]) => id)
      });
      setTopic('');
      setNotes('');
      setDate('');
      setAttendance({});
      alert(t('success'));
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.CREATE, 'meetings');
      } catch (finalErr) {
        setError(getErrorMessage(finalErr));
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="border-none shadow-lg dark:bg-slate-800 transition-colors">
      <CardHeader className="flex flex-row justify-between items-center border-b dark:border-slate-700 pb-6">
        <CardTitle className="text-2xl font-bold text-blue-950 dark:text-white">{t('newMeeting')}</CardTitle>
        <Link to="/meetings/history" className="flex items-center gap-2 text-sm text-blue-600 dark:text-blue-400 hover:underline font-medium">
          <History className="w-4 h-4" />
          {t('meetingHistory')}
        </Link>
      </CardHeader>
      <CardContent className="pt-6">
        {error && (
          <div className="mb-6 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 rounded-lg flex items-center gap-2 text-sm">
            <AlertCircle className="w-4 h-4" />
            {error}
          </div>
        )}
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-gray-500 dark:text-slate-400 uppercase tracking-wider ml-1">{t('date')}</label>
              <input 
                type="date" 
                value={date} 
                onChange={(e) => setDate(e.target.value)} 
                className="w-full p-3 bg-gray-50 dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all dark:text-white" 
                required 
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-gray-500 dark:text-slate-400 uppercase tracking-wider ml-1">{t('topic')}</label>
              <input 
                type="text" 
                placeholder="Meeting Topic" 
                value={topic} 
                onChange={(e) => setTopic(e.target.value)} 
                className="w-full p-3 bg-gray-50 dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all dark:text-white" 
                required 
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-gray-500 dark:text-slate-400 uppercase tracking-wider ml-1">{t('notes')}</label>
            <textarea 
              placeholder="Meeting Notes" 
              value={notes} 
              onChange={(e) => setNotes(e.target.value)} 
              className="w-full p-3 bg-gray-50 dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all dark:text-white min-h-[120px]" 
              required 
            />
          </div>
          
          <div className="space-y-3 bg-gray-50 dark:bg-slate-900/50 p-4 rounded-xl border dark:border-slate-700">
            <h3 className="font-bold flex items-center gap-2 text-blue-950 dark:text-white">
              <UserCheck className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              {t('attendance')}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {members.map(member => (
                <label 
                  key={member.id} 
                  className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-all ${
                    attendance[member.id] 
                      ? 'bg-blue-50 border-blue-200 dark:bg-blue-900/20 dark:border-blue-800' 
                      : 'bg-white border-gray-200 dark:bg-slate-800 dark:border-slate-700 hover:border-blue-300'
                  }`}
                >
                  <input 
                    type="checkbox" 
                    checked={!!attendance[member.id]} 
                    onChange={() => toggleAttendance(member.id)} 
                    className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
                  />
                  <span className={`text-sm font-medium ${attendance[member.id] ? 'text-blue-700 dark:text-blue-300' : 'text-gray-600 dark:text-slate-400'}`}>
                    {member.name}
                  </span>
                </label>
              ))}
            </div>
          </div>
          
          <button 
            type="submit" 
            disabled={loading}
            className="w-full md:w-auto flex items-center justify-center gap-2 bg-blue-950 dark:bg-blue-600 text-white px-8 py-3 rounded-xl font-bold hover:bg-blue-900 dark:hover:bg-blue-700 transition-all shadow-lg shadow-blue-900/20 disabled:opacity-50"
          >
            {loading ? <span className="animate-pulse">{t('loading')}</span> : (
              <>
                <Save className="w-5 h-5" />
                {t('saveMeeting')}
              </>
            )}
          </button>
        </form>
      </CardContent>
    </Card>
  );
}
