import React, { Suspense, lazy } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { AppProvider } from './context/AppContext';
import { useApp } from './context/appContextInstance';
import { HeaderBar } from './components/HeaderBar';
import { BottomNav } from './components/BottomNav';
import { SettingsModal } from './components/SettingsModal';
import { TodayDashboard } from './components/TodayDashboard';

const WorkoutModule = lazy(() =>
  import('./components/WorkoutModule').then((m) => ({ default: m.WorkoutModule }))
);
const NutritionModule = lazy(() =>
  import('./components/NutritionModule').then((m) => ({ default: m.NutritionModule }))
);
const ScheduleModule = lazy(() =>
  import('./components/ScheduleModule').then((m) => ({ default: m.ScheduleModule }))
);
const ProgressBiaModule = lazy(() =>
  import('./components/ProgressBiaModule').then((m) => ({ default: m.ProgressBiaModule }))
);

const ModuleFallback: React.FC = () => (
  <div className="glass-card" style={{ textAlign: 'center', padding: '28px 16px' }}>
    <span className="mono" style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
      Ładowanie modułu PRO...
    </span>
  </div>
);

const AppShellContent: React.FC = () => {
  const { activeTab, toast } = useApp();

  const toastBorderColor =
    toast?.tone === 'orange'
      ? 'var(--accent-orange-border)'
      : toast?.tone === 'violet'
        ? 'var(--accent-violet-border)'
        : toast?.tone === 'red'
          ? 'var(--accent-red-border)'
          : 'var(--accent-emerald-border)';

  const toastIconColor =
    toast?.tone === 'orange'
      ? '#ff9838'
      : toast?.tone === 'violet'
        ? '#c77dff'
        : toast?.tone === 'red'
          ? '#f87171'
          : '#34d399';

  return (
    <div className="app-shell">
      {toast && (
        <div
          className="toast-banner"
          style={{ borderColor: toastBorderColor }}
          role="status"
          aria-live="polite"
        >
          <CheckCircle2 size={19} style={{ color: toastIconColor, flexShrink: 0 }} />
          <span style={{ fontSize: '0.83rem', fontWeight: 700 }}>{toast.text}</span>
        </div>
      )}

      <HeaderBar />

      <main className="app-main">
        {activeTab === 'today' && <TodayDashboard />}
        <Suspense fallback={<ModuleFallback />}>
          {activeTab === 'workout' && <WorkoutModule />}
          {activeTab === 'nutrition' && <NutritionModule />}
          {activeTab === 'schedule' && <ScheduleModule />}
          {activeTab === 'progress' && <ProgressBiaModule />}
        </Suspense>
      </main>

      <BottomNav />
      <SettingsModal />
    </div>
  );
};

export function App() {
  return (
    <AppProvider>
      <AppShellContent />
    </AppProvider>
  );
}

export default App;
