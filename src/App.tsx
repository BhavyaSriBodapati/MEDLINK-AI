import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Bell,
  BookmarkCheck,
  CalendarClock,
  LayoutDashboard,
  Package,
  Receipt,
  Search,
  ShieldAlert,
} from 'lucide-react';
import { AdminDashboard } from './components/admin/AdminDashboard';
import { MedilinkAssistantDrawer } from './components/assistant/MedilinkAssistantDrawer';
import { AppShell, NavItem } from './components/common/AppShell';
import { ToastBanner, ToastState } from './components/common/ToastBanner';
import { DemoLoginPage } from './components/DemoLoginPage';
import { LandingPage } from './components/LandingPage';
import { PatientDashboard } from './components/patient/PatientDashboard';
import { PharmacyDashboard } from './components/pharmacy/PharmacyDashboard';
import { AppProvider, useApp } from './context/AppContext';

type Screen = 'landing' | 'login' | 'dashboard';

const MainApp: React.FC = () => {
  const {
    db,
    currentUser,
    shortageAnalyses,
    expiryRecords,
    storageWarning,
    dismissStorageWarning,
    loginAsRole,
    logout,
    resetDemoData,
    markNotificationRead,
    markAllNotificationsRead,
  } = useApp();

  const [screen, setScreen] = useState<Screen>(() => (currentUser ? 'dashboard' : 'landing'));
  const [patientTab, setPatientTab] = useState('search');
  const [pharmacyTab, setPharmacyTab] = useState('inventory');
  const [adminTab, setAdminTab] = useState('overview');
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = (nextToast: ToastState) => {
    setToast(nextToast);
    window.setTimeout(() => {
      setToast((curr) => (curr === nextToast ? null : curr));
    }, 4500);
  };

  const scopedNotifications = useMemo(() => {
    if (!currentUser) return [];
    return db.notifications.filter((n) => {
      if (n.targetRole === 'all') return true;
      if (currentUser.role === 'patient') {
        return (
          n.targetRole === 'patient' &&
          (!n.targetUserId || n.targetUserId === currentUser.id)
        );
      }
      if (currentUser.role === 'pharmacy') {
        return (
          n.targetRole === 'pharmacy' &&
          (!n.targetPharmacyId || n.targetPharmacyId === currentUser.pharmacyId)
        );
      }
      return n.targetRole === 'admin';
    });
  }, [db.notifications, currentUser]);

  const handleQuickRole = (role: 'patient' | 'pharmacy' | 'admin') => {
    loginAsRole(role);
    setScreen('dashboard');
  };

  const handleResetDemo = () => {
    resetDemoData();
    showToast({ type: 'success', text: 'Demo data reset to clean Guntur district seed state.' });
  };

  if (screen === 'landing' && !currentUser) {
    return (
      <LandingPage
        onGetStarted={() => setScreen('login')}
        onLoginClick={() => setScreen('login')}
        onQuickRole={handleQuickRole}
      />
    );
  }

  if (screen === 'login' || !currentUser) {
    return (
      <DemoLoginPage
        onBack={() => setScreen('landing')}
        onLoginSuccess={() => setScreen('dashboard')}
      />
    );
  }

  // Role-based sidebar configuration with clean section grouping
  let roleLabel = 'Patient Portal';
  let navItems: NavItem[] = [];
  let activeTab = '';
  let onSelectTab: (id: string) => void = () => {};

  if (currentUser.role === 'patient') {
    const myResCount = db.reservations.filter(
      (r) => r.patientId === currentUser.id && (r.status === 'Pending' || r.status === 'Accepted')
    ).length;
    const unreadPatient = scopedNotifications.filter((n) => !n.read).length;

    roleLabel = 'Patient Portal';
    activeTab = patientTab;
    onSelectTab = setPatientTab;
    navItems = [
      { id: 'search', label: 'Find Medicines', icon: Search, section: 'Patient Access' },
      {
        id: 'reservations',
        label: 'My Reservations',
        icon: BookmarkCheck,
        badge: myResCount,
        section: 'Patient Access',
      },
      {
        id: 'notifications',
        label: 'Notifications',
        icon: Bell,
        badge: unreadPatient,
        section: 'Updates',
      },
    ];
  } else if (currentUser.role === 'pharmacy') {
    const phId = currentUser.pharmacyId ?? 'ph-1';
    const pendingRes = db.reservations.filter(
      (r) => r.pharmacyId === phId && r.status === 'Pending'
    ).length;
    const criticalAlerts = shortageAnalyses.filter(
      (a) => a.pharmacyId === phId && a.riskLevel === 'CRITICAL'
    ).length;
    const expAttention = expiryRecords.filter(
      (e) =>
        e.pharmacyId === phId &&
        (e.bucket === 'EXPIRING_7D' || e.bucket === 'EXPIRING_30D' || e.bucket === 'EXPIRED')
    ).length;

    roleLabel = 'Pharmacy Operations';
    activeTab = pharmacyTab;
    onSelectTab = setPharmacyTab;
    navItems = [
      {
        id: 'inventory',
        label: 'Inventory Management',
        icon: Package,
        section: 'Store Operations',
      },
      {
        id: 'reservations',
        label: 'Reservations',
        icon: BookmarkCheck,
        badge: pendingRes,
        section: 'Store Operations',
      },
      { id: 'sales', label: 'Sales & History', icon: Receipt, section: 'Store Operations' },
      {
        id: 'shortages',
        label: 'Shortage Alerts',
        icon: ShieldAlert,
        badge: criticalAlerts,
        section: 'Predictive & Safety',
      },
      {
        id: 'forecast',
        label: 'AI Demand Forecast',
        icon: BarChart3,
        section: 'Predictive & Safety',
      },
      {
        id: 'expiry',
        label: 'Expiry & FEFO',
        icon: CalendarClock,
        badge: expAttention,
        section: 'Predictive & Safety',
      },
    ];
  } else {
    const criticalNetwork = shortageAnalyses.filter((a) => a.riskLevel === 'CRITICAL').length;
    const expNetwork = expiryRecords.filter(
      (e) => e.bucket === 'EXPIRING_7D' || e.bucket === 'EXPIRED'
    ).length;

    roleLabel = 'Healthcare Administrator';
    activeTab = adminTab;
    onSelectTab = setAdminTab;
    navItems = [
      {
        id: 'overview',
        label: 'District Overview',
        icon: LayoutDashboard,
        section: 'Network Command',
      },
      {
        id: 'shortages',
        label: 'Shortage Matrix',
        icon: ShieldAlert,
        badge: criticalNetwork,
        section: 'Predictive & Safety',
      },
      {
        id: 'forecast',
        label: 'AI Demand Forecast',
        icon: BarChart3,
        section: 'Predictive & Safety',
      },
      {
        id: 'expiry',
        label: 'Network Expiry Ledger',
        icon: CalendarClock,
        badge: expNetwork,
        section: 'Predictive & Safety',
      },
    ];
  }

  return (
    <>
      <AppShell
        user={currentUser}
        roleLabel={roleLabel}
        navItems={navItems}
        activeTab={activeTab}
        onSelectTab={onSelectTab}
        notifications={scopedNotifications}
        onMarkRead={markNotificationRead}
        onMarkAllRead={markAllNotificationsRead}
        onOpenAssistant={() => setAssistantOpen(true)}
        onSwitchRole={() => setScreen('login')}
        onResetDemo={handleResetDemo}
        onLogout={() => {
          logout();
          setScreen('landing');
        }}
        storageWarning={storageWarning}
        onDismissStorageWarning={dismissStorageWarning}
      >
        {currentUser.role === 'patient' && (
          <PatientDashboard
            activeTab={patientTab}
            onSelectTab={setPatientTab}
            onNotify={showToast}
          />
        )}

        {currentUser.role === 'pharmacy' && (
          <PharmacyDashboard
            activeTab={pharmacyTab}
            onSelectTab={setPharmacyTab}
            onNotify={showToast}
          />
        )}

        {currentUser.role === 'admin' && (
          <AdminDashboard activeTab={adminTab} onNotify={showToast} />
        )}
      </AppShell>

      <MedilinkAssistantDrawer open={assistantOpen} onClose={() => setAssistantOpen(false)} />
      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </>
  );
};

export default function App() {
  return (
    <AppProvider>
      <MainApp />
    </AppProvider>
  );
}
