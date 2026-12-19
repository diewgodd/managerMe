import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { AlertsDrawer } from './components/AlertsDrawer';
import { AnalyticsView } from './components/AnalyticsView';
import { AssistantView, type ChatEntry } from './components/AssistantView';
import { CalendarView } from './components/CalendarView';
import { FinanceView } from './components/FinanceView';
import { MissionModal } from './components/MissionModal';
import { MissionsView } from './components/MissionsView';
import { OverviewView } from './components/OverviewView';
import { PlanningView } from './components/PlanningView';
import { Sidebar } from './components/Sidebar';
import { SmartSearchView } from './components/SmartSearchView';
import { TopBar } from './components/TopBar';
import { TransactionModal } from './components/TransactionModal';
import { createSeedState } from './data/seedData';
import { auth, authFetch, logOut, signInWithGoogle } from './lib/firebase';
import type {
  BudgetPlan,
  LifeStatsState,
  Mission,
  NavView,
  SavingsGoal,
  Transaction,
  TransactionType,
} from './types/app';
import { getMissionAlerts, getYearProgress, toISODate } from './utils/lifeStats';
import {
  clearAppState,
  loadAppState,
  loadBrowserNotifPref,
  saveAppState,
  saveBrowserNotifPref,
} from './utils/storage';

interface ToastState {
  id: number;
  message: string;
  tone: 'success' | 'info' | 'error';
}

function createId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export default function App() {
  const [state, setState] = useState<LifeStatsState>(() => loadAppState());
  const [activeView, setActiveView] = useState<NavView>('overview');
  const [now, setNow] = useState<Date>(() => new Date());
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  // Mission modal
  const [missionModalOpen, setMissionModalOpen] = useState(false);
  const [editingMission, setEditingMission] = useState<Mission | null>(null);
  const [missionDefaultDate, setMissionDefaultDate] = useState<string | undefined>(undefined);

  // Transaction modal
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [txDefaultDate, setTxDefaultDate] = useState<string | undefined>(undefined);
  const [txDefaultType, setTxDefaultType] = useState<TransactionType>('expense');

  // Toast & Auth feedback
  const [toast, setToast] = useState<ToastState | null>(null);
  const [authUser, setAuthUser] = useState<FirebaseUser | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatEntry[]>([]);
  const [resetCloudToo, setResetCloudToo] = useState(true);
  const [browserNotifEnabled, setBrowserNotifEnabled] = useState<boolean>(() =>
    loadBrowserNotifPref(),
  );
  const [browserNotifDenied, setBrowserNotifDenied] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return false;
    return window.Notification.permission === 'denied';
  });

  const budgetDebounceRef = useRef<number | null>(null);
  const notifiedMissionIdsRef = useRef<Set<string>>(new Set());
  const storageUidRef = useRef<string | null>(null);

  const browserNotifSupported =
    typeof window !== 'undefined' && 'Notification' in window;

  const showToast = useCallback(
    (message: string, tone: 'success' | 'info' | 'error' = 'success') => {
      setToast({ id: Date.now(), message, tone });
    },
    [],
  );

  const syncToCloud = useCallback(
    async (input: string, init: RequestInit, errorMessage: string): Promise<boolean> => {
      try {
        const res = await authFetch(input, init);
        if (!res.ok) {
          let serverMsg = errorMessage;
          try {
            const body = await res.json();
            if (body?.error && typeof body.error === 'string') serverMsg = body.error;
          } catch {
            // Keep default errorMessage
          }
          showToast(serverMsg, 'error');
          return false;
        }
        return true;
      } catch (err) {
        console.error('Cloud sync error:', err);
        showToast(errorMessage, 'error');
        return false;
      }
    },
    [showToast],
  );

  // Load workspace from account storage when signed in via Google Auth
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setAuthUser(user);
      if (!user) {
        storageUidRef.current = null;
        return;
      }
      storageUidRef.current = user.uid;
      try {
        const res = await authFetch('/api/workspace');
        if (!res.ok) {
          showToast('ไม่สามารถโหลดข้อมูลจากบัญชีได้ในขณะนี้', 'error');
          return;
        }
        const data = await res.json();
        const isEmpty =
          (!data.missions || data.missions.length === 0) &&
          (!data.transactions || data.transactions.length === 0) &&
          (!data.savingsGoals || data.savingsGoals.length === 0);

        if (isEmpty) {
          // Seed starter/local records once into account for first-time sign-in
          const currentLocal = loadAppState(null);
          const ok = await syncToCloud(
            '/api/workspace/sync',
            {
              method: 'POST',
              body: JSON.stringify({
                missions: currentLocal.missions,
                transactions: currentLocal.transactions,
                budgetPlan: currentLocal.budgetPlan,
                savingsGoals: currentLocal.savingsGoals,
                dismissedAlertIds: currentLocal.dismissedAlertIds,
              }),
            },
            'ซิงก์ข้อมูลเริ่มต้นขึ้นบัญชีไม่สำเร็จ',
          );
          if (ok) {
            setState((prev) => ({
              ...currentLocal,
              darkMode: prev.darkMode,
            }));
            showToast('ซิงก์ข้อมูลของคุณขึ้นบัญชีเรียบร้อยแล้ว');
          }
        } else {
          setState((prev) => ({
            ...prev,
            missions: Array.isArray(data.missions) ? data.missions : prev.missions,
            transactions: Array.isArray(data.transactions) ? data.transactions : prev.transactions,
            budgetPlan: data.budgetPlan ?? prev.budgetPlan,
            savingsGoals: Array.isArray(data.savingsGoals) ? data.savingsGoals : prev.savingsGoals,
            dismissedAlertIds: Array.isArray(data.dismissedAlertIds)
              ? data.dismissedAlertIds
              : prev.dismissedAlertIds,
          }));
          if (Array.isArray(data.chatMessages)) {
            setChatMessages(data.chatMessages);
          }
          showToast('โหลดข้อมูลจากบัญชีของคุณเรียบร้อยแล้ว', 'info');
        }
      } catch (err) {
        console.error('Failed to sync account workspace:', err);
        showToast('เชื่อมต่อบัญชีไม่สำเร็จ กำลังแสดงข้อมูลในเครื่องชั่วคราว', 'error');
      }
    });
    return () => unsubscribe();
  }, [showToast, syncToCloud]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), toast.tone === 'error' ? 4800 : 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Persist to account-scoped localStorage
  useEffect(() => {
    saveAppState(state, storageUidRef.current);
  }, [state]);

  // Sync Tailwind v4 class-based dark mode on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (state.darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [state.darkMode]);

  // Live clock tick
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const yearProgress = useMemo(() => getYearProgress(now), [now]);
  const alerts = useMemo(
    () => getMissionAlerts(state.missions, now, state.dismissedAlertIds),
    [state.missions, now, state.dismissedAlertIds],
  );

  // Trigger optional browser notifications for due/overdue missions once per session
  useEffect(() => {
    if (!browserNotifSupported || !browserNotifEnabled) return;
    if (window.Notification.permission !== 'granted') return;

    const dueList = [...alerts.overdue, ...alerts.today];
    for (const mission of dueList) {
      if (notifiedMissionIdsRef.current.has(mission.id)) continue;
      notifiedMissionIdsRef.current.add(mission.id);
      try {
        new window.Notification(`Chivit: ${mission.title}`, {
          body: `กำหนด ${mission.date} เวลา ${mission.time} น.`,
          tag: `chivit-mission-${mission.id}`,
        });
      } catch {
        // Ignore browser notification restrictions inside iframes
      }
    }
  }, [alerts.overdue, alerts.today, browserNotifEnabled, browserNotifSupported]);

  const handleToggleBrowserNotif = async () => {
    if (!browserNotifSupported) return;
    if (browserNotifEnabled) {
      setBrowserNotifEnabled(false);
      saveBrowserNotifPref(false);
      showToast('ปิดการแจ้งเตือนผ่านเบราว์เซอร์แล้ว', 'info');
      return;
    }
    try {
      const perm = await window.Notification.requestPermission();
      if (perm === 'granted') {
        setBrowserNotifDenied(false);
        setBrowserNotifEnabled(true);
        saveBrowserNotifPref(true);
        showToast('เปิดการแจ้งเตือนผ่านเบราว์เซอร์เรียบร้อยแล้ว');
      } else if (perm === 'denied') {
        setBrowserNotifDenied(true);
        setBrowserNotifEnabled(false);
        saveBrowserNotifPref(false);
        showToast('เบราว์เซอร์ไม่อนุญาตการแจ้งเตือน กรุณาเปิดในตั้งค่าเว็บไซต์', 'info');
      }
    } catch {
      showToast('ไม่สามารถขอสิทธิ์การแจ้งเตือนในเบราว์เซอร์นี้ได้', 'info');
    }
  };

  // Handlers: Theme
  const handleToggleDarkMode = () => {
    setState((prev) => ({ ...prev, darkMode: !prev.darkMode }));
  };

  // Handlers: Missions
  const openAddMission = (dateISO?: string) => {
    setEditingMission(null);
    setMissionDefaultDate(dateISO);
    setMissionModalOpen(true);
  };

  const openEditMission = (mission: Mission) => {
    setEditingMission(mission);
    setMissionDefaultDate(mission.date);
    setMissionModalOpen(true);
  };

  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code: unknown }).code)
          : '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/user-cancelled') {
        showToast('ยกเลิกการเข้าสู่ระบบด้วย Google แล้ว', 'info');
        return;
      }
      if (code === 'auth/cancelled-popup-request') {
        return;
      }
      if (code === 'auth/popup-blocked') {
        showToast('เบราว์เซอร์บล็อกหน้าต่างเข้าสู่ระบบ กรุณาอนุญาตป๊อปอัปแล้วลองอีกครั้ง', 'info');
        return;
      }
      if (code === 'auth/unauthorized-domain') {
        showToast('โดเมนนี้ยังไม่ได้รับอนุญาตให้เข้าสู่ระบบด้วย Google', 'info');
        return;
      }
      console.error('Sign in failed:', err);
      showToast('ไม่สามารถเข้าสู่ระบบด้วย Google ได้ในขณะนี้', 'info');
    }
  };

  const handleSignOut = async () => {
    const prevUid = authUser?.uid ?? null;
    try {
      await logOut();
      if (prevUid) {
        clearAppState(prevUid);
      }
      storageUidRef.current = null;
      notifiedMissionIdsRef.current.clear();
      const darkMode = state.darkMode;
      setState({ ...loadAppState(null), darkMode });
      setChatMessages([]);
      showToast('ออกจากระบบและล้างแคชบัญชีในเครื่องแล้ว', 'info');
    } catch (err) {
      console.error('Sign out failed:', err);
      showToast('ออกจากระบบไม่สำเร็จ กรุณาลองอีกครั้ง', 'error');
    }
  };

  const handleSaveMission = (
    data: Omit<Mission, 'id' | 'createdAt'>,
    editingId?: string,
  ) => {
    let saved: Mission | null = null;
    if (editingId) {
      setState((prev) => ({
        ...prev,
        missions: prev.missions.map((m) => {
          if (m.id !== editingId) return m;
          saved = { ...m, ...data };
          return saved;
        }),
      }));
      showToast('อัปเดตภารกิจเรียบร้อยแล้ว');
    } else {
      const created: Mission = {
        ...data,
        id: createId('m'),
        createdAt: toISODate(new Date()),
      };
      saved = created;
      setState((prev) => ({
        ...prev,
        missions: [created, ...prev.missions],
      }));
      showToast(`เพิ่มภารกิจ "${created.title}" เรียบร้อยแล้ว`);
    }
    if (authUser && saved) {
      const target: Mission = saved;
      void syncToCloud(
        `/api/missions/${encodeURIComponent(target.id)}`,
        {
          method: 'PUT',
          body: JSON.stringify(target),
        },
        'บันทึกภารกิจขึ้นบัญชีไม่สำเร็จ',
      );
    }
  };

  const handleToggleMission = (id: string) => {
    let becameDone = false;
    let updatedMission: Mission | null = null;
    setState((prev) => ({
      ...prev,
      missions: prev.missions.map((m) => {
        if (m.id !== id) return m;
        becameDone = !m.completed;
        updatedMission = { ...m, completed: !m.completed };
        return updatedMission;
      }),
    }));
    showToast(becameDone ? 'ทำเครื่องหมายภารกิจเสร็จสิ้นแล้ว' : 'เปลี่ยนสถานะเป็นยังไม่เสร็จแล้ว', 'info');
    if (authUser && updatedMission) {
      const target: Mission = updatedMission;
      void syncToCloud(
        `/api/missions/${encodeURIComponent(id)}`,
        {
          method: 'PUT',
          body: JSON.stringify(target),
        },
        'อัปเดตสถานะภารกิจขึ้นบัญชีไม่สำเร็จ',
      );
    }
  };

  const handleToggleReminder = (id: string) => {
    let updatedMission: Mission | null = null;
    const nextDismissed = state.dismissedAlertIds.filter((item) => item !== id);
    setState((prev) => ({
      ...prev,
      missions: prev.missions.map((m) => {
        if (m.id !== id) return m;
        updatedMission = { ...m, reminderEnabled: !m.reminderEnabled };
        return updatedMission;
      }),
      dismissedAlertIds: nextDismissed,
    }));
    showToast('อัปเดตการตั้งค่าแจ้งเตือนแล้ว', 'info');
    if (authUser && updatedMission) {
      const target: Mission = updatedMission;
      void syncToCloud(
        `/api/missions/${encodeURIComponent(id)}`,
        {
          method: 'PUT',
          body: JSON.stringify(target),
        },
        'บันทึกการตั้งค่าแจ้งเตือนขึ้นบัญชีไม่สำเร็จ',
      );
      void syncToCloud(
        '/api/alerts/dismissed',
        {
          method: 'PUT',
          body: JSON.stringify({ ids: nextDismissed }),
        },
        'อัปเดตสถานะแจ้งเตือนขึ้นบัญชีไม่สำเร็จ',
      );
    }
  };

  const handleDeleteMission = (id: string) => {
    const nextDismissed = state.dismissedAlertIds.filter((item) => item !== id);
    setState((prev) => ({
      ...prev,
      missions: prev.missions.filter((m) => m.id !== id),
      dismissedAlertIds: nextDismissed,
    }));
    showToast('ลบภารกิจออกจากรายการแล้ว', 'info');
    if (authUser) {
      void syncToCloud(
        `/api/missions/${encodeURIComponent(id)}`,
        { method: 'DELETE' },
        'ลบภารกิจจากบัญชีไม่สำเร็จ',
      );
      void syncToCloud(
        '/api/alerts/dismissed',
        {
          method: 'PUT',
          body: JSON.stringify({ ids: nextDismissed }),
        },
        'อัปเดตสถานะแจ้งเตือนขึ้นบัญชีไม่สำเร็จ',
      );
    }
  };

  const handleDismissAlert = (id: string) => {
    const nextDismissed = state.dismissedAlertIds.includes(id)
      ? state.dismissedAlertIds
      : [...state.dismissedAlertIds, id];
    setState((prev) => ({
      ...prev,
      dismissedAlertIds: nextDismissed,
    }));
    showToast('ซ่อนการแจ้งเตือนนี้แล้ว', 'info');
    if (authUser) {
      void syncToCloud(
        '/api/alerts/dismissed',
        {
          method: 'PUT',
          body: JSON.stringify({ ids: nextDismissed }),
        },
        'ซิงก์การซ่อนแจ้งเตือนขึ้นบัญชีไม่สำเร็จ',
      );
    }
  };

  // Handlers: Transactions
  const openAddTransaction = (type: TransactionType = 'expense', dateISO?: string) => {
    setEditingTx(null);
    setTxDefaultType(type);
    setTxDefaultDate(dateISO);
    setTxModalOpen(true);
  };

  const openEditTransaction = (tx: Transaction) => {
    setEditingTx(tx);
    setTxDefaultType(tx.type);
    setTxDefaultDate(tx.date);
    setTxModalOpen(true);
  };

  const handleSaveTransaction = (
    data: Omit<Transaction, 'id' | 'createdAt'>,
    editingId?: string,
  ) => {
    let saved: Transaction | null = null;
    if (editingId) {
      setState((prev) => ({
        ...prev,
        transactions: prev.transactions.map((t) => {
          if (t.id !== editingId) return t;
          saved = { ...t, ...data };
          return saved;
        }),
      }));
      showToast('อัปเดตรายการการเงินเรียบร้อยแล้ว');
    } else {
      const created: Transaction = {
        ...data,
        id: createId('tx'),
        createdAt: toISODate(new Date()),
      };
      saved = created;
      setState((prev) => ({
        ...prev,
        transactions: [created, ...prev.transactions],
      }));
      showToast(
        created.type === 'income' ? 'บันทึกรายรับเรียบร้อยแล้ว' : 'บันทึกรายจ่ายเรียบร้อยแล้ว',
      );
    }
    if (authUser && saved) {
      const target: Transaction = saved;
      void syncToCloud(
        `/api/transactions/${encodeURIComponent(target.id)}`,
        {
          method: 'PUT',
          body: JSON.stringify(target),
        },
        'บันทึกรายการการเงินขึ้นบัญชีไม่สำเร็จ',
      );
    }
  };

  const handleDeleteTransaction = (id: string) => {
    setState((prev) => ({
      ...prev,
      transactions: prev.transactions.filter((t) => t.id !== id),
    }));
    showToast('ลบรายการการเงินเรียบร้อยแล้ว', 'info');
    if (authUser) {
      void syncToCloud(
        `/api/transactions/${encodeURIComponent(id)}`,
        { method: 'DELETE' },
        'ลบรายการการเงินจากบัญชีไม่สำเร็จ',
      );
    }
  };

  // Handlers: Planning
  const handleUpdateBudgetPlan = (budgetPlan: BudgetPlan) => {
    setState((prev) => ({ ...prev, budgetPlan }));
    if (authUser) {
      if (budgetDebounceRef.current) window.clearTimeout(budgetDebounceRef.current);
      budgetDebounceRef.current = window.setTimeout(() => {
        void syncToCloud(
          '/api/budget',
          {
            method: 'PUT',
            body: JSON.stringify(budgetPlan),
          },
          'บันทึกแผนงบประมาณขึ้นบัญชีไม่สำเร็จ',
        );
      }, 600);
    }
  };

  const handleAddSavingsGoal = (goal: Omit<SavingsGoal, 'id'>) => {
    const created: SavingsGoal = { ...goal, id: createId('sg') };
    setState((prev) => ({
      ...prev,
      savingsGoals: [created, ...prev.savingsGoals],
    }));
    showToast(`เพิ่มเป้าหมาย "${goal.name}" แล้ว`);
    if (authUser) {
      void syncToCloud(
        `/api/goals/${encodeURIComponent(created.id)}`,
        {
          method: 'PUT',
          body: JSON.stringify(created),
        },
        'บันทึกเป้าหมายการออมขึ้นบัญชีไม่สำเร็จ',
      );
    }
  };

  const handleContributeGoal = (id: string, amount: number) => {
    let updatedGoal: SavingsGoal | null = null;
    setState((prev) => ({
      ...prev,
      savingsGoals: prev.savingsGoals.map((g) => {
        if (g.id !== id) return g;
        updatedGoal = { ...g, currentAmount: g.currentAmount + amount };
        return updatedGoal;
      }),
    }));
    showToast('เติมเงินเข้าเป้าหมายการออมเรียบร้อยแล้ว');
    if (authUser && updatedGoal) {
      const target: SavingsGoal = updatedGoal;
      void syncToCloud(
        `/api/goals/${encodeURIComponent(id)}`,
        {
          method: 'PUT',
          body: JSON.stringify(target),
        },
        'อัปเดตยอดออมขึ้นบัญชีไม่สำเร็จ',
      );
    }
  };

  const handleDeleteGoal = (id: string) => {
    setState((prev) => ({
      ...prev,
      savingsGoals: prev.savingsGoals.filter((g) => g.id !== id),
    }));
    showToast('ลบเป้าหมายการออมแล้ว', 'info');
    if (authUser) {
      void syncToCloud(
        `/api/goals/${encodeURIComponent(id)}`,
        { method: 'DELETE' },
        'ลบเป้าหมายการออมจากบัญชีไม่สำเร็จ',
      );
    }
  };

  const handleClearChat = () => {
    setChatMessages([]);
    if (authUser) {
      void syncToCloud(
        '/api/chat/history',
        { method: 'DELETE' },
        'ล้างประวัติแชทในบัญชีไม่สำเร็จ',
      );
    }
    showToast('ล้างประวัติการสนทนาแล้ว', 'info');
  };

  // Handlers: Reset demo data
  const handleConfirmReset = async () => {
    const darkMode = state.darkMode;
    clearAppState(storageUidRef.current);
    const fresh = createSeedState(new Date());
    setState({ ...fresh, darkMode });
    setChatMessages([]);
    notifiedMissionIdsRef.current.clear();
    setConfirmResetOpen(false);

    if (authUser && resetCloudToo) {
      const ok = await syncToCloud(
        '/api/workspace/reset',
        {
          method: 'POST',
          body: JSON.stringify({
            missions: fresh.missions,
            transactions: fresh.transactions,
            budgetPlan: fresh.budgetPlan,
            savingsGoals: fresh.savingsGoals,
          }),
        },
        'รีเซ็ตข้อมูลในเครื่องแล้ว แต่ไม่สามารถรีเซ็ตในบัญชีออนไลน์ได้',
      );
      if (ok) {
        showToast('รีเซ็ตข้อมูลทั้งในเครื่องและในบัญชีเรียบร้อยแล้ว', 'info');
      }
      return;
    }

    showToast('รีเซ็ตกลับเป็นข้อมูลตัวอย่างในเครื่องเรียบร้อยแล้ว', 'info');
  };

  const handleQuickAdd = () => {
    if (activeView === 'finance' || activeView === 'planning') {
      openAddTransaction('expense');
    } else {
      openAddMission();
    }
  };

  return (
    <div className="flex min-h-screen bg-[#F4F6FB] text-slate-900 dark:bg-[#0B1120] dark:text-slate-100">
      <Sidebar
        activeView={activeView}
        onSelectView={setActiveView}
        alertCount={alerts.totalActiveAlerts}
        yearProgress={yearProgress}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onResetDemo={() => setConfirmResetOpen(true)}
        userEmail={authUser?.email ?? null}
        onSignIn={() => void handleSignIn()}
        onSignOut={() => void handleSignOut()}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          activeView={activeView}
          now={now}
          darkMode={state.darkMode}
          alertCount={alerts.totalActiveAlerts}
          onToggleDarkMode={handleToggleDarkMode}
          onOpenAlerts={() => setAlertsOpen(true)}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onQuickAdd={handleQuickAdd}
        />

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
          {activeView === 'overview' && (
            <OverviewView
              now={now}
              darkMode={state.darkMode}
              missions={state.missions}
              transactions={state.transactions}
              budgetPlan={state.budgetPlan}
              alerts={alerts}
              onNavigate={setActiveView}
              onToggleMission={handleToggleMission}
              onAddMission={() => openAddMission()}
              onAddTransaction={() => openAddTransaction('expense')}
            />
          )}

          {activeView === 'calendar' && (
            <CalendarView
              today={now}
              missions={state.missions}
              transactions={state.transactions}
              onToggleMission={handleToggleMission}
              onAddMissionForDate={(dateISO) => openAddMission(dateISO)}
              onAddTransactionForDate={(dateISO) => openAddTransaction('expense', dateISO)}
            />
          )}

          {activeView === 'missions' && (
            <MissionsView
              today={now}
              missions={state.missions}
              onAddMission={() => openAddMission()}
              onEditMission={openEditMission}
              onDeleteMission={handleDeleteMission}
              onToggleComplete={handleToggleMission}
              onToggleReminder={handleToggleReminder}
            />
          )}

          {activeView === 'finance' && (
            <FinanceView
              today={now}
              transactions={state.transactions}
              onAddTransaction={(type) => openAddTransaction(type ?? 'expense')}
              onEditTransaction={openEditTransaction}
              onDeleteTransaction={handleDeleteTransaction}
              onExportSuccess={() => showToast('ส่งออกไฟล์ CSV เรียบร้อยแล้ว')}
            />
          )}

          {activeView === 'planning' && (
            <PlanningView
              today={now}
              transactions={state.transactions}
              budgetPlan={state.budgetPlan}
              savingsGoals={state.savingsGoals}
              onUpdateBudgetPlan={handleUpdateBudgetPlan}
              onAddSavingsGoal={handleAddSavingsGoal}
              onContributeGoal={handleContributeGoal}
              onDeleteGoal={handleDeleteGoal}
            />
          )}

          {activeView === 'analytics' && (
            <AnalyticsView
              today={now}
              darkMode={state.darkMode}
              missions={state.missions}
              transactions={state.transactions}
              budgetPlan={state.budgetPlan}
            />
          )}

          {activeView === 'smart_search' && (
            <SmartSearchView
              missions={state.missions}
              transactions={state.transactions}
              savingsGoals={state.savingsGoals}
              isSignedIn={Boolean(authUser)}
              onNavigate={setActiveView}
            />
          )}

          {activeView === 'assistant' && (
            <AssistantView
              today={now}
              missions={state.missions}
              transactions={state.transactions}
              budgetPlan={state.budgetPlan}
              savingsGoals={state.savingsGoals}
              messages={chatMessages}
              isSignedIn={Boolean(authUser)}
              onAddMessages={(entries) => setChatMessages((prev) => [...prev, ...entries])}
              onClearMessages={handleClearChat}
            />
          )}
        </main>
      </div>

      {/* Drawers & Modals */}
      <AlertsDrawer
        open={alertsOpen}
        alerts={alerts}
        browserNotifSupported={browserNotifSupported}
        browserNotifEnabled={browserNotifEnabled}
        browserNotifDenied={browserNotifDenied}
        onToggleBrowserNotif={() => void handleToggleBrowserNotif()}
        onClose={() => setAlertsOpen(false)}
        onCompleteMission={handleToggleMission}
        onDismissAlert={handleDismissAlert}
        onGoToMissions={() => setActiveView('missions')}
      />

      <MissionModal
        open={missionModalOpen}
        editingMission={editingMission}
        defaultDate={missionDefaultDate}
        onClose={() => setMissionModalOpen(false)}
        onSave={handleSaveMission}
      />

      <TransactionModal
        open={txModalOpen}
        editingTransaction={editingTx}
        defaultDate={txDefaultDate}
        defaultType={txDefaultType}
        onClose={() => setTxModalOpen(false)}
        onSave={handleSaveTransaction}
      />

      {/* Reset Confirmation Modal */}
      {confirmResetOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="ยืนยันการรีเซ็ตข้อมูล"
        >
          <button
            type="button"
            aria-label="ปิดหน้าต่าง"
            onClick={() => setConfirmResetOpen(false)}
            className="absolute inset-0 bg-slate-950/50 backdrop-blur-[1px]"
          />
          <div className="relative w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-[#0F172A]">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              รีเซ็ตกลับเป็นข้อมูลตัวอย่าง?
            </h2>
            <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
              ข้อมูลภารกิจ รายรับ-รายจ่าย และเป้าหมายของคุณจะถูกแทนที่ด้วยชุดข้อมูลตัวอย่างเริ่มต้น
            </p>
            {authUser && (
              <label className="mt-4 flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={resetCloudToo}
                  onChange={(e) => setResetCloudToo(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-rose-600 focus:ring-rose-500"
                />
                <span>
                  รีเซ็ตข้อมูลในบัญชีออนไลน์ด้วย (รวมถึงล้างประวัติแชทและการซ่อนแจ้งเตือน)
                </span>
              </label>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmReset()}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
              >
                {authUser && resetCloudToo ? 'รีเซ็ตทั้งเครื่องและบัญชี' : 'รีเซ็ตเฉพาะในเครื่อง'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          role={toast.tone === 'error' ? 'alert' : 'status'}
          aria-live={toast.tone === 'error' ? 'assertive' : 'polite'}
          className={`fixed right-4 bottom-4 z-50 flex max-w-sm items-center gap-2.5 rounded-xl border px-4 py-3 text-xs font-medium shadow-lg ${
            toast.tone === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/40 dark:bg-rose-950 dark:text-rose-200'
              : 'border-slate-200 bg-white text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100'
          }`}
        >
          {toast.tone === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
          ) : toast.tone === 'error' ? (
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-500" />
          ) : (
            <Info className="h-4 w-4 shrink-0 text-indigo-500" />
          )}
          <span className="flex-1">{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="ปิดข้อความแจ้งเตือน"
            className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
