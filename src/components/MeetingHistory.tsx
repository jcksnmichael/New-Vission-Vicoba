import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { db } from '../firebase';
import { collection, onSnapshot } from 'firebase/firestore';
import { useState, useEffect } from 'react';
import { handleFirestoreError, OperationType } from '../lib/error-handler';
import { useApp } from '../context/AppContext';
import { Calendar, FileText } from 'lucide-react';

export default function MeetingHistory() {
  const { t } = useApp();
  const [meetings, setMeetings] = useState<any[]>([]);

  useEffect(() => {
    const unsubscribe = onSnapshot(collection(db, 'meetings'), (snapshot) => {
      const meetingList: any[] = [];
      snapshot.forEach((doc) => {
        meetingList.push({ id: doc.id, ...doc.data() });
      });
      setMeetings(meetingList.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()));
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'meetings');
    });
    return () => unsubscribe();
  }, []);

  return (
    <Card className="border-none shadow-lg dark:bg-slate-800 transition-colors">
      <CardHeader className="border-b dark:border-slate-700 pb-6">
        <CardTitle className="text-2xl font-bold text-blue-950 dark:text-white flex items-center gap-2">
          <Calendar className="w-6 h-6 text-blue-600 dark:text-blue-400" />
          {t('meetingHistory')}
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-6">
        <div className="space-y-4">
          {meetings.length > 0 ? (
            meetings.map((meeting) => (
              <div key={meeting.id} className="p-4 bg-gray-50 dark:bg-slate-900/50 rounded-xl border dark:border-slate-700 hover:border-blue-300 transition-all group">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 mb-2">
                  <p className="font-bold text-blue-950 dark:text-white flex items-center gap-2">
                    <span className="bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 px-2 py-1 rounded text-xs">
                      {meeting.date}
                    </span>
                    {meeting.topic}
                  </p>
                  <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-slate-400">
                    <span className="bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 px-2 py-0.5 rounded-full font-bold">
                      {meeting.attendance?.length || 0} {t('attendance')}
                    </span>
                  </div>
                </div>
                <div className="flex items-start gap-2 text-sm text-gray-600 dark:text-slate-400 bg-white dark:bg-slate-800 p-3 rounded-lg border dark:border-slate-700">
                  <FileText className="w-4 h-4 mt-0.5 flex-shrink-0 text-gray-400" />
                  <p>{meeting.notes}</p>
                </div>
              </div>
            ))
          ) : (
            <div className="text-center py-12 text-gray-400 italic">
              No meetings found in history.
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
