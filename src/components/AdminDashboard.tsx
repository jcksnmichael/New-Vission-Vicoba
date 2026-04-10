import React, { useState, useEffect } from 'react';
import { db, auth } from '../firebase';
import { collection, onSnapshot, doc, updateDoc, getDoc, query, where, deleteDoc, addDoc, setDoc } from 'firebase/firestore';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth, createUserWithEmailAndPassword, signOut as secondarySignOut } from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { useNavigate } from 'react-router-dom';
import { handleFirestoreError, OperationType, getErrorMessage } from '../lib/error-handler';
import { AlertCircle, Eye, ChevronDown, ChevronUp, Filter, SortAsc, SortDesc, PiggyBank, FileText, Search, Trash2, Edit, Plus, X, Users, Settings, Bell, ArrowLeft, Download, Calendar } from 'lucide-react';
import { useApp } from '../context/AppContext';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';

export default function AdminDashboard({ user }: { user: any }) {
  const { t } = useApp();
  const [currentModule, setCurrentModule] = useState<'overview' | 'users' | 'savings' | 'loans' | 'meetings' | 'notifications' | 'audit_logs' | 'help'>('overview');
  const [users, setUsers] = useState<any[]>([]);
  const [savings, setSavings] = useState<any[]>([]);
  const [loans, setLoans] = useState<any[]>([]);
  const [meetings, setMeetings] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [userRoles, setUserRoles] = useState<string[]>([]);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedUserId, setExpandedUserId] = useState<string | null>(null);
  const [userSavings, setUserSavings] = useState<Record<string, any[]>>({});
  const [userLoans, setUserLoans] = useState<Record<string, any[]>>({});
  
  useEffect(() => {
    const fetchUserRoles = async () => {
      const user = auth.currentUser;
      if (!user) return;
      const userDoc = await getDoc(doc(db, 'users', user.uid));
      if (userDoc.exists()) {
        setUserRoles(userDoc.data().roles || []);
      }
    };
    fetchUserRoles();
  }, []);
  
  const hasRole = (role: string) => userRoles.includes(role);
  const isPrivileged = () => isAdmin || hasRole('chairperson') || hasRole('secretary') || hasRole('treasurer');
  
  // Filter, Sort, and Search State
  const [filterStatus, setFilterStatus] = useState<'all' | 'approved' | 'pending'>('all');
  const [sortBy, setSortBy] = useState<'name' | 'date'>('name');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [searchQuery, setSearchQuery] = useState('');

  // Modals State
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | null>(null);
  const [showRejectConfirm, setShowRejectConfirm] = useState<string | null>(null);
  const [editingUser, setEditingUser] = useState<any | null>(null);
  const [showAddUserForm, setShowAddUserForm] = useState(false);
  const [newUser, setNewUser] = useState({ 
    name: '', 
    email: '', 
    password: '', 
    memberId: '', 
    role: 'member',
    isApproved: true
  });
  const [showLoanForm, setShowLoanForm] = useState(false);
  const [newLoan, setNewLoan] = useState({ applicantId: '', amount: '', status: 'pending' });
  const [showAddSavingsForm, setShowAddSavingsForm] = useState(false);
  const [newSavings, setNewSavings] = useState({ memberId: '', amount: '', date: new Date().toISOString().split('T')[0] });
  const [showAddNotificationForm, setShowAddNotificationForm] = useState(false);
  const [newNotification, setNewNotification] = useState({ message: '', type: 'info' });
  const [savingsDateRange, setSavingsDateRange] = useState({ start: '', end: '' });
  const [loanStatusFilter, setLoanStatusFilter] = useState<'all' | 'pending' | 'treasurer_approved' | 'chairperson_approved' | 'approved' | 'rejected'>('all');
  const [loanApplicantFilter, setLoanApplicantFilter] = useState('');

  const navigate = useNavigate();

  useEffect(() => {
    const checkAdmin = async () => {
      if (!user) {
        navigate('/admin');
        return;
      }
      const userDoc = await getDoc(doc(db, 'users', user.uid));
      const isAdminEmail = user.email === 'jcksnmichael44@gmail.com' || user.email === 'jcksnmandela@gmail.com';
      if (isAdminEmail || (userDoc.exists() && (userDoc.data().roles || []).includes('admin'))) {
        setIsAdmin(true);
      } else {
        navigate('/');
      }
    };
    checkAdmin();
  }, [user, navigate]);

  useEffect(() => {
    console.log('AdminDashboard useEffect [isAdmin, navigate]:', { isAdmin, user });
    if (!isAdmin || !user) return;
    
    console.log('Fetching data for admin:', user.email);

    const unsubscribe = onSnapshot(collection(db, 'users'), (snapshot) => {
      const userList: any[] = [];
      snapshot.forEach((doc) => userList.push({ id: doc.id, ...doc.data() }));
      setUsers(userList);
    }, (err) => {
      console.error('Error fetching users:', err);
      handleFirestoreError(err, OperationType.LIST, 'users');
    });

    const unsubscribeSavings = onSnapshot(collection(db, 'savings'), (snapshot) => {
      const list: any[] = [];
      snapshot.forEach((doc) => list.push({ id: doc.id, ...doc.data() }));
      setSavings(list);
    }, (err) => {
      console.error('Error fetching savings:', err);
      handleFirestoreError(err, OperationType.LIST, 'savings');
    });

    const unsubscribeLoans = onSnapshot(collection(db, 'loan_applications'), (snapshot) => {
      const list: any[] = [];
      snapshot.forEach((doc) => list.push({ id: doc.id, ...doc.data() }));
      setLoans(list);
    }, (err) => {
      console.error('Error fetching loans:', err);
      handleFirestoreError(err, OperationType.LIST, 'loan_applications');
    });

    const unsubscribeMeetings = onSnapshot(collection(db, 'meetings'), (snapshot) => {
      const list: any[] = [];
      snapshot.forEach((doc) => list.push({ id: doc.id, ...doc.data() }));
      setMeetings(list);
    }, (err) => {
      handleFirestoreError(err, OperationType.LIST, 'meetings');
    });

    const unsubscribeNotifications = onSnapshot(collection(db, 'notifications'), (snapshot) => {
      const list: any[] = [];
      snapshot.forEach((doc) => list.push({ id: doc.id, ...doc.data() }));
      setNotifications(list);
    }, (err) => {
      handleFirestoreError(err, OperationType.LIST, 'notifications');
    });

    const unsubscribeAuditLogs = onSnapshot(collection(db, 'audit_logs'), (snapshot) => {
      const list: any[] = [];
      snapshot.forEach((doc) => list.push({ id: doc.id, ...doc.data() }));
      setAuditLogs(list.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()));
    }, (err) => {
      handleFirestoreError(err, OperationType.LIST, 'audit_logs');
    });

    const unsubscribeTransactions = onSnapshot(collection(db, 'transactions'), (snapshot) => {
      const list: any[] = [];
      snapshot.forEach((doc) => list.push({ id: doc.id, ...doc.data() }));
      setTransactions(list);
    }, (err) => {
      console.error('Error fetching transactions:', err);
      handleFirestoreError(err, OperationType.LIST, 'transactions');
    });

    return () => {
      unsubscribe();
      unsubscribeSavings();
      unsubscribeLoans();
      unsubscribeMeetings();
      unsubscribeNotifications();
      unsubscribeAuditLogs();
      unsubscribeTransactions();
    };
  }, [isAdmin, navigate, user]);

  const exportToPDF = () => {
    const doc = new jsPDF();
    doc.text("Vicoba Members List", 14, 15);
    const tableData = filteredAndSortedUsers.map(u => [u.name, u.email, u.memberId || 'N/A', (u.roles || []).join(', '), u.isApproved ? 'Approved' : 'Pending']);
    autoTable(doc, {
      head: [['Name', 'Email', 'Member ID', 'Roles', 'Status']],
      body: tableData,
      startY: 20,
    });
    doc.save('vicoba_members.pdf');
  };

  const exportToExcel = () => {
    const data = filteredAndSortedUsers.map(u => ({
      Name: u.name,
      Email: u.email,
      'Member ID': u.memberId || 'N/A',
      Roles: (u.roles || []).join(', '),
      Status: u.isApproved ? 'Approved' : 'Pending'
    }));
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Members");
    XLSX.writeFile(wb, "vicoba_members.xlsx");
  };

  const exportLoansToPDF = () => {
    const doc = new jsPDF();
    doc.text("Vicoba Loan Applications", 14, 15);
    const tableData = loans.map(l => {
      const applicant = users.find(u => u.uid === l.applicantId);
      return [applicant?.name || 'Unknown', l.amount.toLocaleString(), l.date, l.status];
    });
    autoTable(doc, {
      head: [['Applicant', 'Amount (TZS)', 'Date', 'Status']],
      body: tableData,
      startY: 20,
    });
    doc.save('vicoba_loans.pdf');
  };

  const exportLoansToExcel = () => {
    const data = loans.map(l => {
      const applicant = users.find(u => u.uid === l.applicantId);
      return {
        Applicant: applicant?.name || 'Unknown',
        Amount: l.amount,
        Date: l.date,
        Status: l.status
      };
    });
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Loans");
    XLSX.writeFile(wb, "vicoba_loans.xlsx");
  };

  const fetchUserDetails = async (userId: string, memberId: string) => {
    if (userSavings[userId] && userLoans[userId]) return;

    // Fetch Savings
    if (memberId) {
      const savingsQuery = query(collection(db, 'savings'), where('memberId', '==', memberId));
      onSnapshot(savingsQuery, (snapshot) => {
        const list: any[] = [];
        snapshot.forEach((doc) => list.push({ id: doc.id, ...doc.data() }));
        setUserSavings(prev => ({ ...prev, [userId]: list }));
      });
    }

    // Fetch Loans
    const loansQuery = query(collection(db, 'loan_applications'), where('applicantId', '==', userId));
    onSnapshot(loansQuery, (snapshot) => {
      const list: any[] = [];
      snapshot.forEach((doc) => list.push({ id: doc.id, ...doc.data() }));
      setUserLoans(prev => ({ ...prev, [userId]: list }));
    });
  };

  const toggleExpand = (user: any) => {
    if (expandedUserId === user.id) {
      setExpandedUserId(null);
    } else {
      setExpandedUserId(user.id);
      fetchUserDetails(user.id, user.memberId);
    }
  };

  const logAction = async (action: string, targetId: string, targetType: string, details: string) => {
    const user = auth.currentUser;
    if (!user) return;
    try {
      const userDoc = await getDoc(doc(db, 'users', user.uid));
      const adminName = userDoc.exists() ? userDoc.data().name : user.email;
      await addDoc(collection(db, 'audit_logs'), {
        adminId: user.uid,
        adminName,
        action,
        targetId,
        targetType,
        details,
        timestamp: new Date().toISOString()
      });
    } catch (err) {
      console.error('Failed to log action:', err);
    }
  };

  const updateUser = async (userId: string, data: any) => {
    setUpdatingId(userId);
    setError(null);
    try {
      await updateDoc(doc(db, 'users', userId), data);
      await logAction('UPDATE_USER', userId, 'user', JSON.stringify(data));
      if (editingUser) setEditingUser(null);
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.UPDATE, `users/${userId}`);
      } catch (finalErr) {
        setError(getErrorMessage(finalErr));
      }
    } finally {
      setUpdatingId(null);
    }
  };

  const deleteUser = async (userId: string) => {
    setError(null);
    try {
      await deleteDoc(doc(db, 'users', userId));
      await logAction('DELETE_USER', userId, 'user', 'User deleted');
      setShowDeleteConfirm(null);
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.DELETE, `users/${userId}`);
      } catch (finalErr) {
        setError(getErrorMessage(finalErr));
      }
    }
  };

  const toggleRole = (userId: string, currentRoles: string[], role: string) => {
    const newRoles = currentRoles.includes(role)
      ? currentRoles.filter((r) => r !== role)
      : [...currentRoles, role];
    updateUser(userId, { roles: newRoles });
  };

  const approveUser = async (user: any) => {
    const updateData: any = { isApproved: true };
    if (!user.memberId) {
      updateData.memberId = `MEM-${Math.floor(1000 + Math.random() * 9000)}`;
    }
    await updateUser(user.id, updateData);
    await logAction('APPROVE_USER', user.id, 'user', 'User approved');
  };

  const updateLoanStatus = async (loanId: string, status: 'treasurer_approved' | 'chairperson_approved' | 'approved' | 'rejected', rejectionReason?: string) => {
    setUpdatingId(loanId);
    setError(null);
    try {
      const loanRef = doc(db, 'loan_applications', loanId);
      const loanDoc = await getDoc(loanRef);
      if (!loanDoc.exists()) return;
      const loanData = loanDoc.data();
      
      const updateData: any = { status };
      if (status === 'treasurer_approved') updateData.treasurerApproved = true;
      if (status === 'chairperson_approved') updateData.chairpersonApproved = true;
      if (status === 'rejected' && rejectionReason) updateData.rejectionReason = rejectionReason;
      
      const auditTrail = loanData.auditTrail || [];
      auditTrail.push({
        action: status,
        actorId: auth.currentUser?.uid,
        timestamp: new Date().toISOString(),
        reason: rejectionReason || null
      });
      updateData.auditTrail = auditTrail;
      
      await updateDoc(loanRef, updateData);
      await logAction('UPDATE_LOAN_STATUS', loanId, 'loan', `Loan ${status}${rejectionReason ? `: ${rejectionReason}` : ''}`);
      // alert(t(status === 'approved' ? 'loanApproved' : 'loanRejected'));
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.UPDATE, `loan_applications/${loanId}`);
      } catch (finalErr) {
        setError(getErrorMessage(finalErr));
      }
    } finally {
      setUpdatingId(null);
    }
  };

  const handleCreateLoan = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await addDoc(collection(db, 'loan_applications'), {
        ...newLoan,
        amount: Number(newLoan.amount),
        date: new Date().toISOString().split('T')[0]
      });
      setShowLoanForm(false);
      setNewLoan({ applicantId: '', amount: '', status: 'pending' });
      alert(t('success'));
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.CREATE, 'loan_applications');
      } catch (finalErr) {
        setError(getErrorMessage(finalErr));
      }
    }
  };

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setUpdatingId('adding');
    setError(null);
    let secondaryApp;
    try {
      const appName = `Secondary-${Date.now()}`;
      secondaryApp = initializeApp(firebaseConfig, appName);
      const secondaryAuth = getAuth(secondaryApp);
      
      const userCredential = await createUserWithEmailAndPassword(secondaryAuth, newUser.email, newUser.password);
      const uid = userCredential.user.uid;
      
      await setDoc(doc(db, 'users', uid), {
        uid,
        name: newUser.name,
        email: newUser.email,
        memberId: newUser.memberId || `MEM-${Math.floor(1000 + Math.random() * 9000)}`,
        roles: [newUser.role],
        isApproved: newUser.isApproved,
        createdAt: new Date().toISOString()
      });
      await logAction('CREATE_USER', uid, 'user', `User created: ${newUser.email}`);
      
      await secondarySignOut(secondaryAuth);
      setShowAddUserForm(false);
      setNewUser({ name: '', email: '', password: '', memberId: '', role: 'member', isApproved: true });
      alert(t('userAdded'));
    } catch (err: any) {
      console.error(err);
      setError(getErrorMessage(err));
    } finally {
      if (secondaryApp) await deleteApp(secondaryApp);
      setUpdatingId(null);
    }
  };

  const handleAddSavings = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await addDoc(collection(db, 'savings'), {
        ...newSavings,
        amount: Number(newSavings.amount),
        createdAt: new Date().toISOString()
      });
      setShowAddSavingsForm(false);
      setNewSavings({ memberId: '', amount: '', date: new Date().toISOString().split('T')[0] });
      alert(t('success'));
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.CREATE, 'savings');
      } catch (finalErr) {
        setError(getErrorMessage(finalErr));
      }
    }
  };

  const handleSendNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await addDoc(collection(db, 'notifications'), {
        ...newNotification,
        date: new Date().toISOString(),
        readBy: []
      });
      setShowAddNotificationForm(false);
      setNewNotification({ message: '', type: 'info' });
      alert(t('success'));
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.CREATE, 'notifications');
      } catch (finalErr) {
        setError(getErrorMessage(finalErr));
      }
    }
  };

  // Filter, Sort, and Search Logic
  const filteredAndSortedUsers = users
    .filter(u => {
      const matchesSearch = (u.name || '').toLowerCase().includes(searchQuery.toLowerCase());
      if (!matchesSearch) return false;
      
      if (filterStatus === 'all') return true;
      if (filterStatus === 'approved') return u.isApproved;
      if (filterStatus === 'pending') return !u.isApproved;
      return true;
    })
    .sort((a, b) => {
      let comparison = 0;
      if (sortBy === 'name') {
        comparison = (a.name || '').localeCompare(b.name || '');
      } else if (sortBy === 'date') {
        comparison = (a.createdAt || '').localeCompare(b.createdAt || '');
      }
      return sortOrder === 'asc' ? comparison : -comparison;
    });

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      {/* Navigation Bar */}
      <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 p-4 flex items-center justify-between sticky top-0 z-10">
        <h1 className="text-xl font-black text-blue-950 dark:text-white uppercase tracking-tight">Vicoba Admin</h1>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setCurrentModule('overview')}
            className={`px-4 py-2 rounded-lg text-sm font-black uppercase tracking-wider transition-all ${
              currentModule === 'overview'
                ? 'bg-blue-700 text-white shadow-lg shadow-blue-700/30'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            Overview
          </button>

          <div className="relative group">
            <button className="px-4 py-2 rounded-lg text-sm font-black uppercase tracking-wider text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all flex items-center gap-1">
              Menu
              <ChevronDown className="w-4 h-4" />
            </button>
            <div className="absolute right-0 mt-2 w-48 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-20">
              {['users', 'savings', 'loans', 'meetings', 'notifications', 'audit_logs', 'help'].map((module) => (
                <button
                  key={module}
                  onClick={() => setCurrentModule(module as any)}
                  className={`block w-full text-left px-4 py-2 text-sm font-black uppercase tracking-wider transition-all ${
                    currentModule === module
                      ? 'bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {t(module as any)}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="p-8">
        {currentModule === 'overview' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* Stats Cards */}
            <Card 
              className="cursor-pointer hover:shadow-2xl transition-all border-l-4 border-l-blue-600 bg-white dark:bg-slate-800 group shadow-lg"
              onClick={() => setCurrentModule('users')}
            >
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight">{t('userManagement')}</CardTitle>
                <div className="p-2 bg-blue-100 dark:bg-blue-900/40 rounded-lg">
                  <Users className="w-6 h-6 text-blue-700 dark:text-blue-400 group-hover:scale-110 transition-transform" />
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-4xl font-black text-blue-700 dark:text-blue-400">{users.length}</p>
                <p className="text-sm font-bold text-slate-600 dark:text-slate-400 mt-2">Manage members and roles</p>
              </CardContent>
            </Card>

            <Card 
              className="cursor-pointer hover:shadow-2xl transition-all border-l-4 border-l-green-600 bg-white dark:bg-slate-800 group shadow-lg"
              onClick={() => setCurrentModule('savings')}
            >
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight">{t('totalSavings')}</CardTitle>
                <div className="p-2 bg-green-100 dark:bg-green-900/40 rounded-lg">
                  <PiggyBank className="w-6 h-6 text-green-700 dark:text-green-400 group-hover:scale-110 transition-transform" />
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-4xl font-black text-green-700 dark:text-green-400">TZS {savings.reduce((acc, curr) => acc + (curr.amount || 0), 0).toLocaleString()}</p>
                <p className="text-sm font-bold text-slate-600 dark:text-slate-400 mt-2">View all member savings</p>
              </CardContent>
            </Card>

            <Card 
              className="cursor-pointer hover:shadow-2xl transition-all border-l-4 border-l-purple-600 bg-white dark:bg-slate-800 group shadow-lg"
              onClick={() => setCurrentModule('loans')}
            >
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight">{t('loanApplications')}</CardTitle>
                <div className="p-2 bg-purple-100 dark:bg-purple-900/40 rounded-lg">
                  <FileText className="w-6 h-6 text-purple-700 dark:text-purple-400 group-hover:scale-110 transition-transform" />
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-4xl font-black text-purple-700 dark:text-purple-400">{loans.length}</p>
                <p className="text-sm font-bold text-slate-600 dark:text-slate-400 mt-2">Review and manage loans</p>
              </CardContent>
            </Card>

            <Card 
              className="cursor-pointer hover:shadow-2xl transition-all border-l-4 border-l-amber-600 bg-white dark:bg-slate-800 group shadow-lg"
              onClick={() => setCurrentModule('meetings')}
            >
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight">{t('meetingModule')}</CardTitle>
                <div className="p-2 bg-amber-100 dark:bg-amber-900/40 rounded-lg">
                  <Calendar className="w-6 h-6 text-amber-700 dark:text-amber-400 group-hover:scale-110 transition-transform" />
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-4xl font-black text-amber-700 dark:text-amber-400">{meetings.length}</p>
                <p className="text-sm font-bold text-slate-600 dark:text-slate-400 mt-2">Track meeting attendance</p>
              </CardContent>
            </Card>

            <Card 
              className="cursor-pointer hover:shadow-2xl transition-all border-l-4 border-l-red-600 bg-white dark:bg-slate-800 group shadow-lg"
              onClick={() => setCurrentModule('notifications')}
            >
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight">{t('recentNotifications')}</CardTitle>
                <div className="p-2 bg-red-100 dark:bg-red-900/40 rounded-lg">
                  <Bell className="w-6 h-6 text-red-700 dark:text-red-400 group-hover:scale-110 transition-transform" />
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-4xl font-black text-red-700 dark:text-red-400">{notifications.length}</p>
                <p className="text-sm font-bold text-slate-600 dark:text-slate-400 mt-2">Broadcast messages to members</p>
              </CardContent>
            </Card>

            <Card 
              className="cursor-pointer hover:shadow-2xl transition-all border-l-4 border-l-slate-600 bg-white dark:bg-slate-800 group shadow-lg"
              onClick={() => setCurrentModule('audit_logs')}
            >
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight">{t('auditLogs')}</CardTitle>
                <div className="p-2 bg-slate-100 dark:bg-slate-900/40 rounded-lg">
                  <Settings className="w-6 h-6 text-slate-700 dark:text-slate-400 group-hover:scale-110 transition-transform" />
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-4xl font-black text-slate-700 dark:text-slate-400">{auditLogs.length}</p>
                <p className="text-sm font-bold text-slate-600 dark:text-slate-400 mt-2">View administrative actions</p>
              </CardContent>
            </Card>

            <Card 
              className="cursor-pointer hover:shadow-2xl transition-all border-l-4 border-l-blue-400 bg-white dark:bg-slate-800 group shadow-lg"
              onClick={() => setCurrentModule('help')}
            >
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight">{t('helpGuide')}</CardTitle>
                <div className="p-2 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                  <AlertCircle className="w-6 h-6 text-blue-500 dark:text-blue-300 group-hover:scale-110 transition-transform" />
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-sm font-bold text-slate-600 dark:text-slate-400 mt-2">Learn how to use the system</p>
              </CardContent>
            </Card>
          </div>
        )}

      {currentModule === 'users' && (
        <Card className="border-none shadow-2xl bg-white dark:bg-slate-900 transition-colors overflow-hidden">
          <CardHeader className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b-2 border-blue-600 bg-blue-50 dark:bg-slate-800 pb-6">
            <div>
              <CardTitle className="text-2xl font-black text-slate-900 dark:text-white uppercase tracking-tight">{t('userManagement')}</CardTitle>
              <p className="text-sm font-bold text-blue-700 dark:text-blue-400 mt-1">Manage Vicoba members and their roles</p>
            </div>
            
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2 mr-4">
                <button 
                  onClick={exportToPDF}
                  className="flex items-center gap-2 bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg text-xs font-black uppercase tracking-wider transition-all shadow-md"
                >
                  <Download className="w-4 h-4" />
                  PDF
                </button>
                <button 
                  onClick={exportToExcel}
                  className="flex items-center gap-2 bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg text-xs font-black uppercase tracking-wider transition-all shadow-md"
                >
                  <Download className="w-4 h-4" />
                  Excel
                </button>
              </div>

              {/* Search */}
              <div className="relative flex-1 min-w-[200px]">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-900 dark:text-slate-400" />
                <input 
                  type="text" 
                  placeholder={t('searchByName')} 
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-white dark:bg-slate-700 border-2 border-slate-200 dark:border-slate-600 rounded-lg text-sm font-bold focus:border-blue-600 outline-none dark:text-white transition-all"
                />
              </div>

              {/* Filter */}
              <div className="flex items-center gap-2 bg-white dark:bg-slate-700 p-1 rounded-lg border-2 border-slate-200 dark:border-slate-600">
                <Filter className="w-4 h-4 text-slate-900 dark:text-slate-400 ml-2" />
                <select 
                  value={filterStatus} 
                  onChange={(e) => setFilterStatus(e.target.value as any)}
                  className="bg-transparent text-sm font-bold border-none focus:ring-0 py-1.5 pr-8 dark:text-white cursor-pointer"
                >
                  <option value="all">{t('all')}</option>
                  <option value="approved">{t('approved')}</option>
                  <option value="pending">{t('pending')}</option>
                </select>
              </div>

              <button 
                onClick={() => setShowAddUserForm(true)}
                className="flex items-center gap-2 bg-blue-700 hover:bg-blue-800 text-white px-5 py-2.5 rounded-lg text-sm font-black uppercase tracking-wider shadow-lg shadow-blue-700/30 transition-all"
              >
                <Plus className="w-5 h-5" />
                {t('addUser')}
              </button>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {/* ... table content ... */}
          {error && (
            <div className="m-4 p-4 bg-red-100 dark:bg-red-900/40 border-2 border-red-600 text-red-700 dark:text-red-400 rounded-lg flex items-center gap-3 text-sm font-black uppercase tracking-tight">
              <AlertCircle className="w-5 h-5" />
              {error}
            </div>
          )}
          
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-200 uppercase text-xs font-black tracking-widest border-b-2 border-slate-200 dark:border-slate-700">
                  <th className="px-6 py-5"></th>
                  <th 
                    className="px-6 py-5 cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                    onClick={() => {
                      if (sortBy === 'name') {
                        setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
                      } else {
                        setSortBy('name');
                        setSortOrder('asc');
                      }
                    }}
                  >
                    <div className="flex items-center gap-2">
                      {t('name')}
                      {sortBy === 'name' && (sortOrder === 'asc' ? <SortAsc className="w-4 h-4" /> : <SortDesc className="w-4 h-4" />)}
                    </div>
                  </th>
                  <th className="px-6 py-5">{t('email')}</th>
                  <th className="px-6 py-5">{t('memberId')}</th>
                  <th 
                    className="px-6 py-5 cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                    onClick={() => {
                      if (sortBy === 'date') {
                        setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
                      } else {
                        setSortBy('date');
                        setSortOrder('asc');
                      }
                    }}
                  >
                    <div className="flex items-center gap-2">
                      {t('registrationDate')}
                      {sortBy === 'date' && (sortOrder === 'asc' ? <SortAsc className="w-4 h-4" /> : <SortDesc className="w-4 h-4" />)}
                    </div>
                  </th>
                  <th className="px-6 py-5">{t('role')}</th>
                  <th className="px-6 py-5">{t('status')}</th>
                  <th className="px-6 py-5 text-right">{t('actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y-2 divide-slate-100 dark:divide-slate-800">
                {filteredAndSortedUsers.map((user, idx) => (
                  <React.Fragment key={user.id}>
                    <tr className={`${idx % 2 === 0 ? 'bg-white dark:bg-slate-900' : 'bg-slate-50/50 dark:bg-slate-800/50'} hover:bg-blue-50 dark:hover:bg-slate-800 transition-colors group`}>
                      <td className="px-6 py-4">
                        <button 
                          onClick={() => toggleExpand(user)}
                          className="p-1.5 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors border border-slate-200 dark:border-slate-700"
                        >
                          {expandedUserId === user.id ? <ChevronUp className="w-5 h-5 text-slate-900 dark:text-white" /> : <ChevronDown className="w-5 h-5 text-slate-900 dark:text-white" />}
                        </button>
                      </td>
                      <td className="px-6 py-4 font-black text-slate-900 dark:text-white">{user.name}</td>
                      <td className="px-6 py-4 font-bold text-slate-700 dark:text-slate-400">{user.email}</td>
                      <td className="px-6 py-4">
                        <span className="font-black text-xs bg-slate-200 dark:bg-slate-700 px-3 py-1.5 rounded-lg text-slate-900 dark:text-slate-200 border border-slate-300 dark:border-slate-600">
                          {user.memberId || 'N/A'}
                        </span>
                      </td>
                      <td className="px-6 py-4 font-bold text-slate-700 dark:text-slate-400">
                        {user.createdAt ? new Date(user.createdAt).toLocaleDateString() : 'N/A'}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex flex-wrap gap-2 max-w-[220px]">
                          {['member', 'chairperson', 'secretary', 'treasurer', 'admin'].map((role) => (
                            <button
                              key={role}
                              onClick={() => toggleRole(user.id, user.roles || [], role)}
                              disabled={updatingId === user.id}
                              className={`text-[10px] sm:text-xs px-2.5 py-1.5 rounded-lg border-2 font-black uppercase tracking-tighter transition-all duration-200 ${
                                (user.roles || []).includes(role)
                                  ? 'bg-blue-700 border-blue-700 text-white shadow-md shadow-blue-700/20'
                                  : 'bg-white border-slate-200 text-slate-500 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-400 hover:border-blue-600 hover:text-blue-700'
                              } disabled:opacity-50 disabled:cursor-not-allowed`}
                              title={t(role as any)}
                            >
                              {t(role as any)}
                            </button>
                          ))}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest border-2 ${
                          user.isApproved 
                            ? 'bg-green-100 text-green-800 border-green-600 dark:bg-green-900/40 dark:text-green-400' 
                            : 'bg-amber-100 text-amber-800 border-amber-600 dark:bg-amber-900/40 dark:text-amber-400'
                        }`}>
                          {user.isApproved ? t('approved') : t('pending')}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-3">
                          <button 
                            onClick={() => navigate(`/admin/member/${user.id}`)}
                            className="p-2 text-blue-700 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/40 rounded-lg transition-colors border-2 border-blue-200 dark:border-blue-800"
                            title={t('details')}
                          >
                            <Eye className="w-5 h-5" />
                          </button>
                          <button 
                            onClick={() => setEditingUser(user)}
                            className="flex items-center gap-2 px-3 py-2 text-amber-700 dark:text-amber-400 hover:bg-amber-100 dark:hover:bg-amber-900/40 rounded-lg transition-colors text-xs font-black uppercase tracking-wider border-2 border-amber-200 dark:border-amber-800"
                            title={t('editProfile')}
                          >
                            <Edit className="w-4 h-4" />
                            {t('editProfile')}
                          </button>
                          <button 
                            onClick={() => setShowDeleteConfirm(user.id)}
                            className="p-2 text-red-700 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/40 rounded-lg transition-colors border-2 border-red-200 dark:border-red-800"
                            title={t('delete')}
                          >
                            <Trash2 className="w-5 h-5" />
                          </button>
                          {!user.isApproved && (
                            <div className="flex gap-2 ml-2">
                              <button 
                                disabled={updatingId === user.id}
                                onClick={() => approveUser(user)} 
                                className="bg-green-700 hover:bg-green-800 text-white text-[10px] font-black uppercase tracking-widest px-3 py-2 rounded-lg shadow-md transition-all disabled:opacity-50"
                              >
                                {updatingId === user.id ? '...' : t('approve')}
                              </button>
                              <button 
                                disabled={updatingId === user.id}
                                onClick={() => setShowRejectConfirm(user.id)} 
                                className="bg-red-700 hover:bg-red-800 text-white text-[10px] font-black uppercase tracking-widest px-3 py-2 rounded-lg shadow-md transition-all disabled:opacity-50"
                              >
                                {updatingId === user.id ? '...' : t('reject')}
                              </button>
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                    
                    {/* Expanded Section */}
                    {expandedUserId === user.id && (
                      <tr className="bg-gray-50/80 dark:bg-slate-900/30">
                        <td colSpan={8} className="px-12 py-6">
                          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                            {/* Savings Section */}
                            <div className="space-y-3">
                              <h4 className="text-sm font-bold flex items-center gap-2 text-green-700 dark:text-green-400">
                                <PiggyBank className="w-4 h-4" />
                                {t('savingsHistory')}
                              </h4>
                              <div className="bg-white dark:bg-slate-800 rounded-lg border dark:border-slate-700 overflow-hidden shadow-sm">
                                <table className="w-full text-xs">
                                  <thead className="bg-gray-50 dark:bg-slate-900/50 text-gray-500">
                                    <tr>
                                      <th className="px-4 py-2 text-left">{t('date')}</th>
                                      <th className="px-4 py-2 text-right">{t('amount')}</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y dark:divide-slate-700">
                                    {(userSavings[user.id] || []).length > 0 ? (
                                      userSavings[user.id].map(s => (
                                        <tr key={s.id}>
                                          <td className="px-4 py-2">{s.date}</td>
                                          <td className="px-4 py-2 text-right font-medium">TZS {s.amount.toLocaleString()}</td>
                                        </tr>
                                      ))
                                    ) : (
                                      <tr>
                                        <td colSpan={2} className="px-4 py-4 text-center text-gray-400 italic">{t('noSavingsFound')}</td>
                                      </tr>
                                    )}
                                  </tbody>
                                </table>
                              </div>
                            </div>

                            {/* Loans Section */}
                            <div className="space-y-3">
                              <h4 className="text-sm font-bold flex items-center gap-2 text-purple-700 dark:text-purple-400">
                                <FileText className="w-4 h-4" />
                                {t('loanApplications')}
                              </h4>
                              <div className="bg-white dark:bg-slate-800 rounded-lg border dark:border-slate-700 overflow-hidden shadow-sm">
                                <table className="w-full text-xs">
                                  <thead className="bg-gray-50 dark:bg-slate-900/50 text-gray-500">
                                    <tr>
                                      <th className="px-4 py-2 text-left">{t('date')}</th>
                                      <th className="px-4 py-2 text-left">{t('loanAmount')}</th>
                                      <th className="px-4 py-2 text-right">{t('status')}</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y dark:divide-slate-700">
                                    {(userLoans[user.id] || []).length > 0 ? (
                                      userLoans[user.id].map(l => (
                                        <tr key={l.id}>
                                          <td className="px-4 py-2">{l.date || 'N/A'}</td>
                                          <td className="px-4 py-2 font-medium">TZS {l.amount.toLocaleString()}</td>
                                          <td className="px-4 py-2 text-right">
                                            <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                                              l.status === 'approved' ? 'text-green-600' : l.status === 'rejected' ? 'text-red-600' : 'text-yellow-600'
                                            }`}>
                                              {l.status}
                                            </span>
                                          </td>
                                        </tr>
                                      ))
                                    ) : (
                                      <tr>
                                        <td colSpan={3} className="px-4 py-4 text-center text-gray-400 italic">{t('noLoansFound')}</td>
                                      </tr>
                                    )}
                                  </tbody>
                                </table>
                              </div>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>
          </CardContent>
        </Card>
      )}

      {currentModule === 'savings' && (
        <Card className="border-none shadow-2xl bg-white dark:bg-slate-900 transition-colors overflow-hidden">
          <CardHeader className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b-2 border-green-600 bg-green-50 dark:bg-slate-800 pb-6">
            <div>
              <CardTitle className="text-2xl font-black text-slate-900 dark:text-white uppercase tracking-tight">{t('totalSavings')}</CardTitle>
              <p className="text-sm font-bold text-green-700 dark:text-green-400 mt-1">Manage and report member savings</p>
            </div>
            
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2 bg-white dark:bg-slate-700 p-2 rounded-lg border-2 border-slate-200 dark:border-slate-600">
                <Calendar className="w-4 h-4 text-slate-400" />
                <input 
                  type="date" 
                  value={savingsDateRange.start}
                  onChange={(e) => setSavingsDateRange({...savingsDateRange, start: e.target.value})}
                  className="bg-transparent text-xs font-bold dark:text-white outline-none"
                />
                <span className="text-slate-400">-</span>
                <input 
                  type="date" 
                  value={savingsDateRange.end}
                  onChange={(e) => setSavingsDateRange({...savingsDateRange, end: e.target.value})}
                  className="bg-transparent text-xs font-bold dark:text-white outline-none"
                />
              </div>

              <div className="flex items-center gap-2">
                <button 
                  onClick={() => {
                    const filtered = savings.filter(s => {
                      if (!savingsDateRange.start && !savingsDateRange.end) return true;
                      const date = new Date(s.date).getTime();
                      const start = savingsDateRange.start ? new Date(savingsDateRange.start).getTime() : 0;
                      const end = savingsDateRange.end ? new Date(savingsDateRange.end).getTime() : Infinity;
                      return date >= start && date <= end;
                    });
                    const doc = new jsPDF();
                    doc.text("Savings Report", 14, 15);
                    const tableData = filtered.map(s => [s.memberId, s.amount.toLocaleString(), s.date]);
                    autoTable(doc, {
                      head: [['Member ID', 'Amount (TZS)', 'Date']],
                      body: tableData,
                      startY: 20,
                    });
                    doc.save('savings_report.pdf');
                  }}
                  className="flex items-center gap-2 bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg text-xs font-black uppercase tracking-wider transition-all shadow-md"
                >
                  <Download className="w-4 h-4" />
                  PDF
                </button>
                <button 
                  onClick={() => {
                    const filtered = savings.filter(s => {
                      if (!savingsDateRange.start && !savingsDateRange.end) return true;
                      const date = new Date(s.date).getTime();
                      const start = savingsDateRange.start ? new Date(savingsDateRange.start).getTime() : 0;
                      const end = savingsDateRange.end ? new Date(savingsDateRange.end).getTime() : Infinity;
                      return date >= start && date <= end;
                    });
                    const ws = XLSX.utils.json_to_sheet(filtered.map(s => ({ 'Member ID': s.memberId, 'Amount': s.amount, 'Date': s.date })));
                    const wb = XLSX.utils.book_new();
                    XLSX.utils.book_append_sheet(wb, ws, "Savings");
                    XLSX.writeFile(wb, "savings_report.xlsx");
                  }}
                  className="flex items-center gap-2 bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg text-xs font-black uppercase tracking-wider transition-all shadow-md"
                >
                  <Download className="w-4 h-4" />
                  Excel
                </button>
              </div>

              <button 
                onClick={() => setShowAddSavingsForm(true)}
                className="flex items-center gap-2 bg-green-700 hover:bg-green-800 text-white px-5 py-2.5 rounded-lg text-sm font-black uppercase tracking-wider shadow-lg shadow-green-700/30 transition-all"
              >
                <Plus className="w-5 h-5" />
                {t('addSavings')}
              </button>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-200 uppercase text-xs font-black tracking-widest border-b-2 border-slate-200 dark:border-slate-700">
                    <th className="px-6 py-5">{t('memberId')}</th>
                    <th className="px-6 py-5">{t('date')}</th>
                    <th className="px-6 py-5 text-right">{t('amount')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y-2 divide-slate-100 dark:divide-slate-800">
                  {savings.map((s, idx) => (
                    <tr key={s.id} className={idx % 2 === 0 ? 'bg-white dark:bg-slate-900' : 'bg-slate-50/50 dark:bg-slate-800/50'}>
                      <td className="px-6 py-4 font-black text-xs text-slate-900 dark:text-slate-200">{s.memberId}</td>
                      <td className="px-6 py-4 font-bold text-slate-700 dark:text-slate-400">{s.date}</td>
                      <td className="px-6 py-4 text-right font-black text-green-700 dark:text-green-400">TZS {s.amount.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {currentModule === 'loans' && (
        <Card className="border-none shadow-2xl bg-white dark:bg-slate-900 transition-colors overflow-hidden">
          <CardHeader className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b-2 border-purple-600 bg-purple-50 dark:bg-slate-800 pb-6">
            <CardTitle className="text-2xl font-black text-slate-900 dark:text-white uppercase tracking-tight">{t('loanApplications')}</CardTitle>
            <div className="flex items-center gap-3">
              <select value={loanStatusFilter} onChange={(e) => setLoanStatusFilter(e.target.value as any)} className="p-2 border rounded text-sm">
                <option value="all">All Statuses</option>
                <option value="pending">Pending</option>
                <option value="treasurer_approved">Treasurer Approved</option>
                <option value="chairperson_approved">Chairperson Approved</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
              </select>
              <input type="text" placeholder="Filter by applicant" value={loanApplicantFilter} onChange={(e) => setLoanApplicantFilter(e.target.value)} className="p-2 border rounded text-sm" />
              <div className="flex items-center gap-2 mr-4">
                <button 
                  onClick={exportLoansToPDF}
                  className="flex items-center gap-2 bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg text-xs font-black uppercase tracking-wider transition-all shadow-md"
                >
                  <Download className="w-4 h-4" />
                  PDF
                </button>
                <button 
                  onClick={exportLoansToExcel}
                  className="flex items-center gap-2 bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg text-xs font-black uppercase tracking-wider transition-all shadow-md"
                >
                  <Download className="w-4 h-4" />
                  Excel
                </button>
              </div>
              <button 
                onClick={() => setShowLoanForm(true)}
                className="flex items-center gap-2 bg-purple-700 hover:bg-purple-800 text-white px-5 py-2.5 rounded-lg text-sm font-black uppercase tracking-wider shadow-lg shadow-purple-700/30 transition-all"
              >
                <Plus className="w-5 h-5" />
                {t('createLoan')}
              </button>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-200 uppercase text-xs font-black tracking-widest border-b-2 border-slate-200 dark:border-slate-700">
                    <th className="px-6 py-5">{t('applicantId')}</th>
                    <th className="px-6 py-5">{t('date')}</th>
                    <th className="px-6 py-5">{t('loanAmount')}</th>
                    <th className="px-6 py-5">{t('outstandingBalance')}</th>
                    <th className="px-6 py-5 text-right">{t('status')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y-2 divide-slate-100 dark:divide-slate-800">
                  {loans.filter(l => (loanStatusFilter === 'all' || l.status === loanStatusFilter) && (loanApplicantFilter === '' || l.applicantId.toLowerCase().includes(loanApplicantFilter.toLowerCase()))).map((l, idx) => {
                    const loanRepayments = transactions.filter(t => t.type === 'loan_repayment' && t.loanId === l.id);
                    const totalRepaid = loanRepayments.reduce((acc, curr) => acc + (curr.amount || 0), 0);
                    const outstandingBalance = l.amount - totalRepaid;
                    return (
                      <tr key={l.id} className={idx % 2 === 0 ? 'bg-white dark:bg-slate-900' : 'bg-slate-50/50 dark:bg-slate-800/50'}>
                        <td className="px-6 py-4 font-black text-xs text-slate-900 dark:text-slate-200">{l.applicantId}</td>
                        <td className="px-6 py-4 font-bold text-slate-700 dark:text-slate-400">{l.date}</td>
                        <td className="px-6 py-4 font-black text-slate-900 dark:text-white">TZS {l.amount.toLocaleString()}</td>
                        <td className="px-6 py-4 font-black text-slate-900 dark:text-white">TZS {outstandingBalance.toLocaleString()}</td>
                        <td className="px-6 py-4 text-right">
                          <span className={`px-2 py-1 rounded-full text-xs font-bold ${
                            l.status === 'approved' ? 'bg-green-100 text-green-800' :
                            l.status === 'rejected' ? 'bg-red-100 text-red-800' :
                            'bg-yellow-100 text-yellow-800'
                          }`}>
                            {l.status}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-3">
                            {l.status === 'pending' && hasRole('treasurer') && (
                              <button 
                                onClick={() => updateLoanStatus(l.id, 'treasurer_approved')}
                                className="bg-amber-700 hover:bg-amber-800 text-white text-[10px] font-black uppercase tracking-widest px-3 py-2 rounded-lg shadow-md transition-all disabled:opacity-50"
                                disabled={updatingId === l.id}
                              >
                                {t('approve')} (Treasurer)
                              </button>
                            )}
                            {l.status === 'treasurer_approved' && hasRole('chairperson') && (
                              <button 
                                onClick={() => updateLoanStatus(l.id, 'chairperson_approved')}
                                className="bg-blue-700 hover:bg-blue-800 text-white text-[10px] font-black uppercase tracking-widest px-3 py-2 rounded-lg shadow-md transition-all disabled:opacity-50"
                                disabled={updatingId === l.id}
                              >
                                {t('approve')} (Chairperson)
                              </button>
                            )}
                            {l.status === 'chairperson_approved' && isAdmin() && (
                              <button 
                                onClick={() => updateLoanStatus(l.id, 'approved')}
                                className="bg-green-700 hover:bg-green-800 text-white text-[10px] font-black uppercase tracking-widest px-3 py-2 rounded-lg shadow-md transition-all disabled:opacity-50"
                                disabled={updatingId === l.id}
                              >
                                {t('approve')} (Final)
                              </button>
                            )}
                            {['pending', 'treasurer_approved', 'chairperson_approved'].includes(l.status) && isPrivileged() && (
                              <button 
                                onClick={() => {
                                  const reason = prompt(t('enterRejectionReason'));
                                  if (reason) updateLoanStatus(l.id, 'rejected', reason);
                                }}
                                className="bg-red-700 hover:bg-red-800 text-white text-[10px] font-black uppercase tracking-widest px-3 py-2 rounded-lg shadow-md transition-all disabled:opacity-50"
                                disabled={updatingId === l.id}
                              >
                                {t('reject')}
                              </button>
                            )}
                            <button 
                              onClick={() => {
                                if (window.confirm(t('confirmDelete'))) {
                                  deleteDoc(doc(db, 'loan_applications', l.id));
                                }
                              }}
                              className="p-2 text-red-700 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/40 rounded-lg transition-colors border-2 border-red-200 dark:border-red-800"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {currentModule === 'meetings' && (
        <Card className="border-none shadow-2xl bg-white dark:bg-slate-900 transition-colors overflow-hidden">
          <CardHeader className="border-b-2 border-amber-600 bg-amber-50 dark:bg-slate-800 pb-6">
            <CardTitle className="text-2xl font-black text-slate-900 dark:text-white uppercase tracking-tight">{t('meetingModule')}</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-200 uppercase text-xs font-black tracking-widest border-b-2 border-slate-200 dark:border-slate-700">
                    <th className="px-6 py-5">{t('date')}</th>
                    <th className="px-6 py-5">{t('topic')}</th>
                    <th className="px-6 py-5 text-right">{t('attendance')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y-2 divide-slate-100 dark:divide-slate-800">
                  {meetings.map((m, idx) => (
                    <tr key={m.id} className={idx % 2 === 0 ? 'bg-white dark:bg-slate-900' : 'bg-slate-50/50 dark:bg-slate-800/50'}>
                      <td className="px-6 py-4 font-bold text-slate-700 dark:text-slate-400">{m.date}</td>
                      <td className="px-6 py-4 font-black text-slate-900 dark:text-white">{m.topic}</td>
                      <td className="px-6 py-4 text-right font-black text-amber-700 dark:text-amber-400">{(m.attendance || []).length} members</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {currentModule === 'notifications' && (
        <Card className="border-none shadow-2xl bg-white dark:bg-slate-900 transition-colors overflow-hidden">
          <CardHeader className="flex flex-row items-center justify-between border-b-2 border-red-600 bg-red-50 dark:bg-slate-800 pb-6">
            <CardTitle className="text-2xl font-black text-slate-900 dark:text-white uppercase tracking-tight">{t('recentNotifications')}</CardTitle>
            <button 
              onClick={() => setShowAddNotificationForm(true)}
              className="flex items-center gap-2 bg-red-700 hover:bg-red-800 text-white px-5 py-2.5 rounded-lg text-sm font-black uppercase tracking-wider shadow-lg shadow-red-700/30 transition-all"
            >
              <Plus className="w-5 h-5" />
              {t('sendNotification')}
            </button>
          </CardHeader>
          <CardContent className="p-6">
            <div className="space-y-4">
              {notifications.map((n) => (
                <div key={n.id} className="p-5 bg-slate-50 dark:bg-slate-800 rounded-2xl border-2 border-slate-200 dark:border-slate-700 shadow-sm">
                  <p className="text-base font-black text-slate-900 dark:text-white tracking-tight">{n.message}</p>
                  <div className="flex items-center justify-between mt-4">
                    <span className="text-xs font-black text-slate-500 uppercase tracking-widest">{n.date}</span>
                    <span className={`px-2 py-1 rounded text-[10px] font-black uppercase tracking-tighter ${
                      n.type === 'urgent' ? 'bg-red-100 text-red-700' : 'bg-blue-100 text-blue-700'
                    }`}>
                      {n.type}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {currentModule === 'audit_logs' && (
        <Card className="border-none shadow-2xl bg-white dark:bg-slate-900 transition-colors overflow-hidden">
          <CardHeader className="border-b-2 border-slate-600 bg-slate-50 dark:bg-slate-800 pb-6">
            <CardTitle className="text-2xl font-black text-slate-900 dark:text-white uppercase tracking-tight">{t('auditLogs')}</CardTitle>
            <p className="text-sm font-bold text-slate-600 dark:text-slate-400 mt-1">Track all administrative actions</p>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-200 uppercase text-xs font-black tracking-widest border-b-2 border-slate-200 dark:border-slate-700">
                    <th className="px-6 py-5">{t('timestamp')}</th>
                    <th className="px-6 py-5">{t('adminAction')}</th>
                    <th className="px-6 py-5">{t('target')}</th>
                    <th className="px-6 py-5">{t('details')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y-2 divide-slate-100 dark:divide-slate-800">
                  {auditLogs.length > 0 ? auditLogs.map((log, idx) => (
                    <tr key={log.id} className={`${idx % 2 === 0 ? 'bg-white dark:bg-slate-900' : 'bg-slate-50/50 dark:bg-slate-800/50'} hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors`}>
                      <td className="px-6 py-4 text-xs font-bold text-slate-500">{new Date(log.timestamp).toLocaleString()}</td>
                      <td className="px-6 py-4">
                        <div className="flex flex-col">
                          <span className="font-black text-slate-900 dark:text-white text-sm">{log.action}</span>
                          <span className="text-xs text-slate-500 font-bold">{log.adminName}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className="px-2 py-1 bg-slate-200 dark:bg-slate-700 rounded text-[10px] font-black uppercase tracking-tight">
                          {log.targetType}: {log.targetId}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-xs text-slate-600 dark:text-slate-400 font-medium max-w-xs truncate" title={log.details}>
                        {log.details}
                      </td>
                    </tr>
                  )) : (
                    <tr>
                      <td colSpan={4} className="px-6 py-10 text-center text-slate-400 font-bold uppercase tracking-widest">{t('noLogsFound')}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {currentModule === 'help' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card className="border-none shadow-2xl bg-white dark:bg-slate-900 transition-colors overflow-hidden border-l-4 border-l-blue-600">
            <CardHeader>
              <CardTitle className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-tight flex items-center gap-2">
                <Users className="w-6 h-6 text-blue-600" />
                {t('userManagement')}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm font-bold text-slate-600 dark:text-slate-400">{t('userManagementGuide')}</p>
            </CardContent>
          </Card>

          <Card className="border-none shadow-2xl bg-white dark:bg-slate-900 transition-colors overflow-hidden border-l-4 border-l-green-600">
            <CardHeader>
              <CardTitle className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-tight flex items-center gap-2">
                <PiggyBank className="w-6 h-6 text-green-600" />
                {t('totalSavings')}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm font-bold text-slate-600 dark:text-slate-400">{t('savingsGuide')}</p>
            </CardContent>
          </Card>

          <Card className="border-none shadow-2xl bg-white dark:bg-slate-900 transition-colors overflow-hidden border-l-4 border-l-purple-600">
            <CardHeader>
              <CardTitle className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-tight flex items-center gap-2">
                <FileText className="w-6 h-6 text-purple-600" />
                {t('loanApplications')}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm font-bold text-slate-600 dark:text-slate-400">{t('loansGuide')}</p>
            </CardContent>
          </Card>

          <Card className="border-none shadow-2xl bg-white dark:bg-slate-900 transition-colors overflow-hidden border-l-4 border-l-amber-600">
            <CardHeader>
              <CardTitle className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-tight flex items-center gap-2">
                <Calendar className="w-6 h-6 text-amber-600" />
                {t('meetingModule')}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm font-bold text-slate-600 dark:text-slate-400">{t('meetingsGuide')}</p>
            </CardContent>
          </Card>

          <Card className="border-none shadow-2xl bg-white dark:bg-slate-900 transition-colors overflow-hidden border-l-4 border-l-red-600">
            <CardHeader>
              <CardTitle className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-tight flex items-center gap-2">
                <Bell className="w-6 h-6 text-red-600" />
                {t('recentNotifications')}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm font-bold text-slate-600 dark:text-slate-400">{t('notificationsGuide')}</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Delete Confirmation */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-md flex items-center justify-center z-50 p-4">
          <Card className="max-w-sm w-full shadow-2xl dark:bg-slate-800 border-4 border-red-600 animate-in zoom-in duration-200">
            <CardHeader>
              <CardTitle className="text-center text-red-600 font-black uppercase tracking-widest text-2xl">{t('delete')}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <p className="text-center text-slate-900 dark:text-slate-200 font-bold text-base">{t('confirmDelete')}</p>
              <div className="flex gap-3">
                <button onClick={() => setShowDeleteConfirm(null)} className="flex-1 px-4 py-3 bg-slate-100 dark:bg-slate-700 text-slate-900 dark:text-white rounded-xl font-black uppercase tracking-wider hover:bg-slate-200 dark:hover:bg-slate-600 transition-all border-2 border-slate-200 dark:border-slate-600">
                  {t('cancel')}
                </button>
                <button onClick={() => deleteUser(showDeleteConfirm)} className="flex-1 px-4 py-3 bg-red-600 text-white rounded-xl font-black uppercase tracking-wider hover:bg-red-700 transition-all shadow-lg shadow-red-600/30 border-2 border-red-700">
                  {t('delete')}
                </button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Add User Modal */}
      {showAddUserForm && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-md flex items-center justify-center z-50 p-4">
          <Card className="max-w-md w-full shadow-2xl dark:bg-slate-800 border-4 border-blue-600 animate-in zoom-in duration-200">
            <CardHeader className="flex flex-row justify-between items-center border-b-2 border-slate-100 dark:border-slate-700 pb-4">
              <CardTitle className="font-black uppercase tracking-tight text-xl text-slate-900 dark:text-white">{t('addUser')}</CardTitle>
              <button onClick={() => setShowAddUserForm(false)} className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xl transition-colors">
                <X className="w-6 h-6 text-slate-900 dark:text-white" />
              </button>
            </CardHeader>
            <CardContent className="pt-6">
              <form onSubmit={handleAddUser} className="space-y-5">
                <div className="space-y-2">
                  <label className="text-xs font-black text-slate-900 dark:text-slate-400 uppercase tracking-widest ml-1">{t('name')}</label>
                  <input 
                    type="text" 
                    value={newUser.name} 
                    onChange={(e) => setNewUser({...newUser, name: e.target.value})}
                    className="w-full p-3 bg-slate-50 dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 rounded-xl font-bold text-slate-900 dark:text-white focus:border-blue-600 outline-none transition-all"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-black text-slate-900 dark:text-slate-400 uppercase tracking-widest ml-1">{t('email')}</label>
                  <input 
                    type="email" 
                    value={newUser.email} 
                    onChange={(e) => setNewUser({...newUser, email: e.target.value})}
                    className="w-full p-3 bg-slate-50 dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 rounded-xl font-bold text-slate-900 dark:text-white focus:border-blue-600 outline-none transition-all"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-black text-slate-900 dark:text-slate-400 uppercase tracking-widest ml-1">{t('password')}</label>
                  <input 
                    type="password" 
                    value={newUser.password} 
                    onChange={(e) => setNewUser({...newUser, password: e.target.value})}
                    className="w-full p-3 bg-slate-50 dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 rounded-xl font-bold text-slate-900 dark:text-white focus:border-blue-600 outline-none transition-all"
                    required
                    minLength={6}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-black text-slate-900 dark:text-slate-400 uppercase tracking-widest ml-1">{t('memberId')} (Optional)</label>
                  <input 
                    type="text" 
                    value={newUser.memberId} 
                    onChange={(e) => setNewUser({...newUser, memberId: e.target.value})}
                    className="w-full p-3 bg-slate-50 dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 rounded-xl font-bold text-slate-900 dark:text-white focus:border-blue-600 outline-none transition-all"
                  />
                </div>
                <div className="flex items-center gap-3 pt-2 bg-slate-50 dark:bg-slate-900 p-3 rounded-xl border-2 border-slate-200 dark:border-slate-700">
                  <input 
                    type="checkbox" 
                    id="isApproved"
                    checked={newUser.isApproved} 
                    onChange={(e) => setNewUser({...newUser, isApproved: e.target.checked})}
                    className="w-5 h-5 text-blue-600 rounded-lg border-2 border-slate-300 focus:ring-blue-500 cursor-pointer"
                  />
                  <label htmlFor="isApproved" className="text-sm font-black text-slate-900 dark:text-slate-200 uppercase tracking-tight cursor-pointer">
                    {t('approved')}
                  </label>
                </div>
                <button 
                  type="submit" 
                  disabled={updatingId === 'adding'}
                  className="w-full bg-blue-700 text-white py-4 rounded-xl font-black uppercase tracking-widest hover:bg-blue-800 transition-all disabled:opacity-50 shadow-lg shadow-blue-700/30 border-2 border-blue-800"
                >
                  {updatingId === 'adding' ? t('loading') : t('addUser')}
                </button>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Reject Confirmation */}
      {showRejectConfirm && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <Card className="max-w-sm w-full shadow-2xl dark:bg-slate-800">
            <CardHeader>
              <CardTitle className="text-center text-red-600">{t('rejectApplication')}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <p className="text-center text-gray-600 dark:text-slate-400 text-sm">{t('confirmReject')}</p>
              <div className="flex gap-3">
                <button onClick={() => setShowRejectConfirm(null)} className="flex-1 px-4 py-2 bg-gray-100 dark:bg-slate-700 text-gray-700 dark:text-white rounded-lg hover:bg-gray-200 dark:hover:bg-slate-600 transition-colors">
                  {t('cancel')}
                </button>
                <button onClick={async () => {
                  await deleteUser(showRejectConfirm);
                  setShowRejectConfirm(null);
                }} className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors shadow-lg shadow-red-600/20">
                  {t('reject')}
                </button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Edit User Modal */}
      {editingUser && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-md flex items-center justify-center z-50 p-4">
          <Card className="max-w-md w-full shadow-2xl dark:bg-slate-800 border-4 border-amber-600 animate-in zoom-in duration-200">
            <CardHeader className="flex flex-row justify-between items-center border-b-2 border-slate-100 dark:border-slate-700 pb-4">
              <CardTitle className="font-black uppercase tracking-tight text-xl text-slate-900 dark:text-white">{t('editProfile')}</CardTitle>
              <button onClick={() => setEditingUser(null)} className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xl transition-colors">
                <X className="w-6 h-6 text-slate-900 dark:text-white" />
              </button>
            </CardHeader>
            <CardContent className="pt-6">
              <form onSubmit={(e) => {
                e.preventDefault();
                updateUser(editingUser.id, {
                  name: editingUser.name,
                  email: editingUser.email,
                  memberId: editingUser.memberId,
                  roles: editingUser.roles,
                  isApproved: editingUser.isApproved
                });
              }} className="space-y-5">
                <div className="space-y-2">
                  <label className="text-xs font-black text-slate-900 dark:text-slate-400 uppercase tracking-widest ml-1">{t('name')}</label>
                  <input 
                    type="text" 
                    value={editingUser.name} 
                    onChange={(e) => setEditingUser({...editingUser, name: e.target.value})}
                    className="w-full p-3 bg-slate-50 dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 rounded-xl font-bold text-slate-900 dark:text-white focus:border-amber-600 outline-none transition-all"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-black text-slate-900 dark:text-slate-400 uppercase tracking-widest ml-1">{t('email')}</label>
                  <input 
                    type="email" 
                    value={editingUser.email} 
                    onChange={(e) => setEditingUser({...editingUser, email: e.target.value})}
                    className="w-full p-3 bg-slate-50 dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 rounded-xl font-bold text-slate-900 dark:text-white focus:border-amber-600 outline-none transition-all"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-black text-slate-900 dark:text-slate-400 uppercase tracking-widest ml-1">{t('memberId')}</label>
                  <input 
                    type="text" 
                    value={editingUser.memberId || ''} 
                    onChange={(e) => setEditingUser({...editingUser, memberId: e.target.value})}
                    className="w-full p-3 bg-slate-50 dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 rounded-xl font-bold text-slate-900 dark:text-white focus:border-amber-600 outline-none transition-all"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-black text-slate-900 dark:text-slate-400 uppercase tracking-widest ml-1">{t('role')}</label>
                  <select 
                    multiple
                    value={editingUser.roles || []}
                    onChange={(e) => setEditingUser({...editingUser, roles: Array.from(e.target.selectedOptions).map((option: any) => option.value)})}
                    className="w-full p-3 bg-slate-50 dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 rounded-xl font-bold text-slate-900 dark:text-white focus:border-amber-600 outline-none transition-all min-h-[120px]"
                  >
                    <option value="member">{t('member')}</option>
                    <option value="chairperson">{t('chairperson')}</option>
                    <option value="secretary">{t('secretary')}</option>
                    <option value="treasurer">{t('treasurer')}</option>
                    <option value="admin">{t('admin')}</option>
                  </select>
                  <p className="text-[10px] font-bold text-slate-500 uppercase tracking-tighter mt-1 ml-1">Hold Ctrl/Cmd to select multiple</p>
                </div>
                <div className="flex items-center gap-3 pt-2 bg-slate-50 dark:bg-slate-900 p-3 rounded-xl border-2 border-slate-200 dark:border-slate-700">
                  <input 
                    type="checkbox" 
                    id="isApprovedEdit"
                    checked={editingUser.isApproved} 
                    onChange={(e) => setEditingUser({...editingUser, isApproved: e.target.checked})}
                    className="w-5 h-5 text-blue-600 rounded-lg border-2 border-slate-300 focus:ring-blue-500 cursor-pointer"
                  />
                  <label htmlFor="isApprovedEdit" className="text-sm font-black text-slate-900 dark:text-slate-200 uppercase tracking-tight cursor-pointer">
                    {t('approved')}
                  </label>
                </div>
                <button 
                  type="submit" 
                  disabled={updatingId === editingUser.id}
                  className="w-full bg-amber-600 text-white py-4 rounded-xl font-black uppercase tracking-widest hover:bg-amber-700 transition-all disabled:opacity-50 shadow-lg shadow-amber-600/30 border-2 border-amber-700"
                >
                  {updatingId === editingUser.id ? t('loading') : t('saveChanges')}
                </button>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Loan Form Modal */}
      {showLoanForm && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-md flex items-center justify-center z-50 p-4">
          <Card className="max-w-md w-full shadow-2xl dark:bg-slate-800 border-4 border-purple-600 animate-in zoom-in duration-200">
            <CardHeader className="flex flex-row justify-between items-center border-b-2 border-slate-100 dark:border-slate-700 pb-4">
              <CardTitle className="font-black uppercase tracking-tight text-xl text-slate-900 dark:text-white">{t('createLoan')}</CardTitle>
              <button onClick={() => setShowLoanForm(false)} className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xl transition-colors">
                <X className="w-6 h-6 text-slate-900 dark:text-white" />
              </button>
            </CardHeader>
            <CardContent className="pt-6">
              <form onSubmit={handleCreateLoan} className="space-y-5">
                <div className="space-y-2">
                  <label className="text-xs font-black text-slate-900 dark:text-slate-400 uppercase tracking-widest ml-1">{t('applicantId')}</label>
                  <select 
                    value={newLoan.applicantId}
                    onChange={(e) => setNewLoan({...newLoan, applicantId: e.target.value})}
                    className="w-full p-3 bg-slate-50 dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 rounded-xl font-bold text-slate-900 dark:text-white focus:border-purple-600 outline-none transition-all cursor-pointer"
                    required
                  >
                    <option value="">{t('selectMember')}</option>
                    {users.map(u => (
                      <option key={u.id} value={u.uid}>{u.name} ({u.memberId || 'No ID'})</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-black text-slate-900 dark:text-slate-400 uppercase tracking-widest ml-1">{t('loanAmount')}</label>
                  <input 
                    type="number" 
                    value={newLoan.amount}
                    onChange={(e) => setNewLoan({...newLoan, amount: e.target.value})}
                    className="w-full p-3 bg-slate-50 dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 rounded-xl font-bold text-slate-900 dark:text-white focus:border-purple-600 outline-none transition-all"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-black text-slate-900 dark:text-slate-400 uppercase tracking-widest ml-1">{t('loanStatus')}</label>
                  <select 
                    value={newLoan.status}
                    onChange={(e) => setNewLoan({...newLoan, status: e.target.value})}
                    className="w-full p-3 bg-slate-50 dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 rounded-xl font-bold text-slate-900 dark:text-white focus:border-purple-600 outline-none transition-all cursor-pointer"
                  >
                    <option value="pending">{t('pending')}</option>
                    <option value="approved">{t('approved')}</option>
                    <option value="rejected">Rejected</option>
                  </select>
                </div>
                <button 
                  type="submit" 
                  className="w-full bg-purple-700 text-white py-4 rounded-xl font-black uppercase tracking-widest hover:bg-purple-800 transition-all shadow-lg shadow-purple-700/30 border-2 border-purple-800"
                >
                  {t('submit')}
                </button>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Add Savings Modal */}
      {showAddSavingsForm && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-md flex items-center justify-center z-50 p-4">
          <Card className="max-w-md w-full shadow-2xl dark:bg-slate-800 border-4 border-green-600 animate-in zoom-in duration-200">
            <CardHeader className="flex flex-row justify-between items-center border-b-2 border-slate-100 dark:border-slate-700 pb-4">
              <CardTitle className="font-black uppercase tracking-tight text-xl text-slate-900 dark:text-white">{t('addSavings')}</CardTitle>
              <button onClick={() => setShowAddSavingsForm(false)} className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xl transition-colors">
                <X className="w-6 h-6 text-slate-900 dark:text-white" />
              </button>
            </CardHeader>
            <CardContent className="pt-6">
              <form onSubmit={handleAddSavings} className="space-y-5">
                <div className="space-y-2">
                  <label className="text-xs font-black text-slate-900 dark:text-slate-400 uppercase tracking-widest ml-1">{t('memberId')}</label>
                  <select 
                    value={newSavings.memberId}
                    onChange={(e) => setNewSavings({...newSavings, memberId: e.target.value})}
                    className="w-full p-3 bg-slate-50 dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 rounded-xl font-bold text-slate-900 dark:text-white focus:border-green-600 outline-none transition-all cursor-pointer"
                    required
                  >
                    <option value="">{t('selectMember')}</option>
                    {users.map(u => (
                      <option key={u.id} value={u.memberId}>{u.name} ({u.memberId || 'No ID'})</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-black text-slate-900 dark:text-slate-400 uppercase tracking-widest ml-1">{t('amount')}</label>
                  <input 
                    type="number" 
                    value={newSavings.amount}
                    onChange={(e) => setNewSavings({...newSavings, amount: e.target.value})}
                    className="w-full p-3 bg-slate-50 dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 rounded-xl font-bold text-slate-900 dark:text-white focus:border-green-600 outline-none transition-all"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-black text-slate-900 dark:text-slate-400 uppercase tracking-widest ml-1">{t('date')}</label>
                  <input 
                    type="date" 
                    value={newSavings.date}
                    onChange={(e) => setNewSavings({...newSavings, date: e.target.value})}
                    className="w-full p-3 bg-slate-50 dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 rounded-xl font-bold text-slate-900 dark:text-white focus:border-green-600 outline-none transition-all"
                    required
                  />
                </div>
                <button 
                  type="submit" 
                  className="w-full bg-green-700 text-white py-4 rounded-xl font-black uppercase tracking-widest hover:bg-green-800 transition-all shadow-lg shadow-green-700/30 border-2 border-green-800"
                >
                  {t('submit')}
                </button>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Send Notification Modal */}
      {showAddNotificationForm && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-md flex items-center justify-center z-50 p-4">
          <Card className="max-w-md w-full shadow-2xl dark:bg-slate-800 border-4 border-red-600 animate-in zoom-in duration-200">
            <CardHeader className="flex flex-row justify-between items-center border-b-2 border-slate-100 dark:border-slate-700 pb-4">
              <CardTitle className="font-black uppercase tracking-tight text-xl text-slate-900 dark:text-white">{t('sendNotification')}</CardTitle>
              <button onClick={() => setShowAddNotificationForm(false)} className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xl transition-colors">
                <X className="w-6 h-6 text-slate-900 dark:text-white" />
              </button>
            </CardHeader>
            <CardContent className="pt-6">
              <form onSubmit={handleSendNotification} className="space-y-5">
                <div className="space-y-2">
                  <label className="text-xs font-black text-slate-900 dark:text-slate-400 uppercase tracking-widest ml-1">{t('message')}</label>
                  <textarea 
                    value={newNotification.message}
                    onChange={(e) => setNewNotification({...newNotification, message: e.target.value})}
                    className="w-full p-3 bg-slate-50 dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 rounded-xl font-bold text-slate-900 dark:text-white focus:border-red-600 outline-none transition-all min-h-[120px]"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-black text-slate-900 dark:text-slate-400 uppercase tracking-widest ml-1">{t('type')}</label>
                  <select 
                    value={newNotification.type}
                    onChange={(e) => setNewNotification({...newNotification, type: e.target.value})}
                    className="w-full p-3 bg-slate-50 dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 rounded-xl font-bold text-slate-900 dark:text-white focus:border-red-600 outline-none transition-all cursor-pointer"
                  >
                    <option value="info">Info</option>
                    <option value="warning">Warning</option>
                    <option value="success">Success</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>
                <button 
                  type="submit" 
                  className="w-full bg-red-700 text-white py-4 rounded-xl font-black uppercase tracking-widest hover:bg-red-800 transition-all shadow-lg shadow-red-700/30 border-2 border-red-800"
                >
                  {t('send')}
                </button>
              </form>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
    </div>
  );
}
