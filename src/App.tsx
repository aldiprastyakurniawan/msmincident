import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ClipboardList,
  Database,
  LayoutDashboard,
  LogOut,
  PlusCircle,
  Settings,
  Ship,
  SlidersHorizontal,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  clearAllIncidentsApi,
  deleteBargingApi,
  deleteIncidentApi,
  deleteRtpApi,
  downloadBlob,
  fetchWorkspaceState,
  getAuthStatus,
  importJsonBackupApi,
  saveBargingApi,
  saveConfigApi,
  saveIncidentApi,
  saveRtpApi,
  toggleRtpApi,
  updateCredentials,
} from './api';
import { BargingView } from './components/BargingView';
import { ConfigView, SettingsView } from './components/ConfigAndSettingsViews';
import { DashboardView } from './components/DashboardView';
import { DatabaseView } from './components/DatabaseView';
import { IncidentFormView } from './components/IncidentFormView';
import { LoginView } from './components/LoginView';
import { RtpView } from './components/RtpView';
import { COMPANY_LOGO_SRC } from './constants';
import type {
  AuthStatusResponse,
  BargingRecord,
  CustomField,
  DropdownOptions,
  Incident,
  RtpRecord,
  ServerWsEvent,
  WorkspaceState,
} from './types';

type PageKey = 'dashboard' | 'database' | 'entry' | 'rtp' | 'barging' | 'settings' | 'config';

const PAGE_LABELS: Record<PageKey, string> = {
  dashboard: 'Dashboard',
  database: 'Database Insiden',
  entry: 'Input Insiden',
  rtp: 'Monitoring RTP',
  barging: 'Rasio Tongkang',
  settings: 'Pengaturan Akun',
  config: 'Konfigurasi Form',
};

const EMPTY_STATE: WorkspaceState = {
  incidents: [],
  rtps: [],
  barging: [],
  customFields: [],
  dropdownOptions: {},
};

function upsertById<T extends { id: string }>(list: T[], item: T): T[] {
  const idx = list.findIndex((x) => x.id === item.id);
  if (idx >= 0) {
    return list.map((x, i) => (i === idx ? item : x));
  }
  return [...list, item];
}

export default function App() {
  const [authStatus, setAuthStatus] = useState<AuthStatusResponse | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [username, setUsername] = useState<string>('msm');

  const [state, setState] = useState<WorkspaceState>(EMPTY_STATE);
  const [activePage, setActivePage] = useState<PageKey>('dashboard');
  const [editingIncident, setEditingIncident] = useState<Incident | null>(null);
  const [selectedIncidentId, setSelectedIncidentId] = useState<string | null>(null);

  const [wsConnected, setWsConnected] = useState(false);
  const [activeComputers, setActiveComputers] = useState(1);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const clientIdRef = useRef<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
    }, 3000);
  }, []);

  // Load initial auth status
  useEffect(() => {
    let active = true;
    getAuthStatus()
      .then((res) => {
        if (active) setAuthStatus(res);
      })
      .catch(() => {
        if (active) {
          setAuthStatus({
            needsSetup: false,
            envPasscodeConfigured: false,
            defaultUsername: 'msm',
          });
        }
      });
    return () => {
      active = false;
    };
  }, []);

  // Initial state load + WebSocket real-time synchronization
  useEffect(() => {
    if (!token) {
      setWsConnected(false);
      return;
    }

    let cancelled = false;
    let ws: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let retryMs = 1500;

    fetchWorkspaceState(token)
      .then((initial) => {
        if (!cancelled) setState(initial);
      })
      .catch((err) => {
        if (!cancelled) {
          showToast(err instanceof Error ? err.message : 'Gagal memuat data dari server.');
        }
      });

    const connectWs = () => {
      if (cancelled) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const socket = new WebSocket(`${proto}//${window.location.host}/ws`);
      ws = socket;

      socket.onopen = () => {
        retryMs = 1500;
        socket.send(JSON.stringify({ type: 'auth', token }));
      };

      socket.onmessage = (evt) => {
        try {
          const msg = JSON.parse(String(evt.data)) as ServerWsEvent;
          switch (msg.type) {
            case 'auth:ok':
              clientIdRef.current = msg.clientId;
              setWsConnected(true);
              break;
            case 'auth:error':
              setWsConnected(false);
              showToast(msg.message);
              break;
            case 'sync:full':
              setState(msg.state);
              break;
            case 'presence:update':
              setActiveComputers(Math.max(1, msg.activeCount));
              break;
            case 'incident:upserted':
              setState((prev) => ({
                ...prev,
                incidents: upsertById(prev.incidents, msg.incident),
              }));
              break;
            case 'incident:deleted':
              setState((prev) => ({
                ...prev,
                incidents: prev.incidents.filter((x) => x.id !== msg.id),
              }));
              break;
            case 'rtp:upserted':
              setState((prev) => ({
                ...prev,
                rtps: upsertById(prev.rtps, msg.rtp),
              }));
              break;
            case 'rtp:deleted':
              setState((prev) => ({
                ...prev,
                rtps: prev.rtps.filter((x) => x.id !== msg.id),
              }));
              break;
            case 'barging:upserted':
              setState((prev) => ({
                ...prev,
                barging: upsertById(prev.barging, msg.record),
              }));
              break;
            case 'barging:deleted':
              setState((prev) => ({
                ...prev,
                barging: prev.barging.filter((x) => x.id !== msg.id),
              }));
              break;
            case 'config:updated':
              setState((prev) => ({
                ...prev,
                customFields: msg.customFields,
                dropdownOptions: msg.dropdownOptions,
              }));
              break;
            case 'data:imported':
              setState(msg.state);
              showToast(`Sinkronisasi: ${msg.summary}`);
              break;
            case 'data:cleared':
              setState((prev) => ({ ...prev, incidents: [] }));
              break;
          }
        } catch {
          // Ignore invalid WS messages
        }
      };

      socket.onclose = () => {
        setWsConnected(false);
        if (!cancelled) {
          reconnectTimer = window.setTimeout(connectWs, retryMs);
          retryMs = Math.min(8000, Math.round(retryMs * 1.5));
        }
      };

      socket.onerror = () => {
        socket.close();
      };
    };

    connectWs();

    return () => {
      cancelled = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) {
        ws.close();
      }
    };
  }, [token, showToast]);

  const handleAuthenticated = (newToken: string, user: string) => {
    setToken(newToken);
    setUsername(user);
    setAuthStatus((prev) => (prev ? { ...prev, needsSetup: false } : prev));
    setActivePage('dashboard');
  };

  const handleLogout = () => {
    setToken(null);
    setWsConnected(false);
    setState(EMPTY_STATE);
    setEditingIncident(null);
    setSelectedIncidentId(null);
  };

  const handleBackupIncidentsJson = () => {
    downloadBlob(
      new Blob([JSON.stringify(state.incidents, null, 2)], { type: 'application/json' }),
      'MSM_Incident_Backup.json',
    );
  };

  const handleSaveIncident = async (payload: Partial<Incident>, editId?: string) => {
    if (!token) return;
    const { incident } = await saveIncidentApi(token, payload, editId);
    setState((prev) => ({
      ...prev,
      incidents: upsertById(prev.incidents, incident),
    }));
    setEditingIncident(null);
    setActivePage('database');
    showToast(editId ? 'Perubahan insiden tersimpan & tersinkron.' : 'Data insiden tersimpan & tersinkron.');
  };

  const handleDeleteIncident = async (id: string) => {
    if (!token) return;
    await deleteIncidentApi(token, id);
    setState((prev) => ({
      ...prev,
      incidents: prev.incidents.filter((x) => x.id !== id),
    }));
    showToast('Data insiden dihapus dari seluruh komputer.');
  };

  const handleSaveRtp = async (payload: Partial<RtpRecord>, editId?: string) => {
    if (!token) return;
    const { rtp } = await saveRtpApi(token, payload, editId);
    setState((prev) => ({
      ...prev,
      rtps: upsertById(prev.rtps, rtp),
    }));
    showToast(editId ? 'Perubahan RTP tersimpan & tersinkron.' : 'Data RTP tersimpan & tersinkron.');
  };

  const handleToggleRtp = async (id: string) => {
    if (!token) return;
    const { rtp } = await toggleRtpApi(token, id);
    setState((prev) => ({
      ...prev,
      rtps: upsertById(prev.rtps, rtp),
    }));
    showToast(`Status RTP diperbarui menjadi ${rtp.status}.`);
  };

  const handleDeleteRtp = async (id: string) => {
    if (!token) return;
    await deleteRtpApi(token, id);
    setState((prev) => ({
      ...prev,
      rtps: prev.rtps.filter((x) => x.id !== id),
    }));
    showToast('RTP dihapus dari seluruh komputer.');
  };

  const handleSaveBarging = async (payload: Partial<BargingRecord>, editId?: string) => {
    if (!token) return;
    const { record } = await saveBargingApi(token, payload, editId);
    setState((prev) => ({
      ...prev,
      barging: upsertById(prev.barging, record),
    }));
    showToast('Data barging tersimpan & tersinkron.');
  };

  const handleDeleteBarging = async (id: string) => {
    if (!token) return;
    await deleteBargingApi(token, id);
    setState((prev) => ({
      ...prev,
      barging: prev.barging.filter((x) => x.id !== id),
    }));
    showToast('Data barging dihapus.');
  };

  const handleSaveConfig = async (payload: {
    customFields?: CustomField[];
    dropdownOptions?: DropdownOptions;
  }) => {
    if (!token) return;
    const updated = await saveConfigApi(token, payload);
    setState((prev) => ({
      ...prev,
      customFields: updated.customFields,
      dropdownOptions: updated.dropdownOptions,
    }));
  };

  const handleUpdateCredentials = async (payload: {
    newUsername: string;
    currentPassword: string;
    newPassword: string;
  }) => {
    if (!token) return;
    try {
      const res = await updateCredentials(token, payload);
      setToken(res.token);
      setUsername(res.username);
      showToast('Kredensial akun berhasil diperbarui di server.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui kredensial.');
    }
  };

  const handleImportJson = async (payload: unknown) => {
    if (!token) return;
    try {
      const res = await importJsonBackupApi(token, payload);
      setState(res.state);
      showToast(`Import berhasil: ${res.summary}.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengimpor file backup.');
    }
  };

  const handleClearAllIncidents = async () => {
    if (!token) return;
    await clearAllIncidentsApi(token);
    setState((prev) => ({ ...prev, incidents: [] }));
    showToast('Database insiden dikosongkan di seluruh komputer.');
  };

  if (!authStatus) {
    return (
      <div className="min-h-screen grid place-items-center bg-[#f4f7fb] text-xs text-[#6b7890]">
        Menghubungkan ke server MSM Incident…
      </div>
    );
  }

  if (!token) {
    return (
      <>
        <LoginView
          authStatus={authStatus}
          onAuthenticated={handleAuthenticated}
          onToast={showToast}
        />
        {toastMsg && (
          <div className="fixed right-5 bottom-5 bg-[#142c50] text-white px-4 py-3 rounded-xl text-xs shadow-lg z-50">
            {toastMsg}
          </div>
        )}
      </>
    );
  }

  const workspaceNav: Array<{ key: PageKey; label: string; icon: React.ReactNode }> = [
    { key: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4 shrink-0" /> },
    { key: 'database', label: 'Database Insiden', icon: <Database className="w-4 h-4 shrink-0" /> },
    { key: 'entry', label: 'Input Insiden', icon: <PlusCircle className="w-4 h-4 shrink-0" /> },
    { key: 'rtp', label: 'Monitoring RTP', icon: <ClipboardList className="w-4 h-4 shrink-0" /> },
    { key: 'barging', label: 'Rasio Tongkang', icon: <Ship className="w-4 h-4 shrink-0" /> },
  ];

  const preferenceNav: Array<{ key: PageKey; label: string; icon: React.ReactNode }> = [
    { key: 'settings', label: 'Pengaturan Akun', icon: <Settings className="w-4 h-4 shrink-0" /> },
    { key: 'config', label: 'Konfigurasi Form', icon: <SlidersHorizontal className="w-4 h-4 shrink-0" /> },
  ];

  const navigateTo = (key: PageKey) => {
    if (key === 'entry' && activePage !== 'entry') {
      setEditingIncident(null);
    }
    setActivePage(key);
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[#f4f7fb] text-[#17243a]">
      {/* Sidebar */}
      <aside className="w-full md:w-[248px] md:fixed md:inset-y-0 md:left-0 bg-[#10264b] text-[#dce8fa] p-3.5 md:p-4 flex flex-col z-30">
        <div className="flex items-center gap-3 pb-3 md:pb-5 border-b border-white/15">
          <div className="w-[74px] h-[46px] bg-white rounded-lg flex items-center justify-center p-1 shrink-0 overflow-hidden">
            <img
              src={COMPANY_LOGO_SRC}
              alt="Logo PT Meta Sedaya Mineral"
              className="w-full h-full object-contain"
              referrerPolicy="no-referrer"
            />
          </div>
          <div className="min-w-0">
            <strong className="block text-sm font-extrabold tracking-wide text-white truncate">
              MSM INCIDENT
            </strong>
          </div>
        </div>

        <div className="hidden md:block text-[10px] text-[#8197b9] tracking-widest font-extrabold px-2.5 pt-5 pb-2">
          WORKSPACE
        </div>
        <nav className="flex md:flex-col gap-1 overflow-x-auto py-2 md:py-0">
          {workspaceNav.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => navigateTo(item.key)}
              className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activePage === item.key
                  ? 'bg-[#234675] text-white'
                  : 'text-[#bdcce2] hover:bg-[#234675]/70 hover:text-white'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}

          <div className="hidden md:block text-[10px] text-[#8197b9] tracking-widest font-extrabold px-2.5 pt-5 pb-1.5">
            PREFERENCES
          </div>
          {preferenceNav.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => navigateTo(item.key)}
              className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activePage === item.key
                  ? 'bg-[#234675] text-white'
                  : 'text-[#bdcce2] hover:bg-[#234675]/70 hover:text-white'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="hidden md:block mt-auto border-t border-white/15 pt-4 px-2 text-[11px] text-[#91a6c4] leading-relaxed">
          <div className="font-semibold text-[#dce8fa]">PT META SEDAYA MINERAL</div>
          <div>Incident Monitoring System</div>
          <div className="mt-1 font-mono tabular-nums text-white/90">
            {state.incidents.length} data tersimpan
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 md:ml-[248px] min-h-screen flex flex-col">
        <header className="h-14 md:h-[68px] bg-white border-b border-[#e2e8f0] flex items-center justify-between px-4 md:px-7 sticky top-0 z-20 gap-4">
          <div className="text-xs text-[#6b7890] whitespace-nowrap truncate">
            MSM / <b className="text-[#17243a]">{PAGE_LABELS[activePage]}</b>
          </div>

          <div className="flex items-center gap-3.5 shrink-0">
            {/* Live real-time WebSocket connection telemetry */}
            <div
              className="hidden sm:flex items-center gap-1.5 text-xs text-[#46546b] whitespace-nowrap"
              title="Status koneksi sinkronisasi real-time antar komputer"
            >
              {wsConnected ? (
                <>
                  <span className="w-2 h-2 rounded-full bg-[#16865b]" />
                  <Wifi className="w-3.5 h-3.5 text-[#16865b]" />
                  <span>
                    Tersambung · <b className="font-mono tabular-nums">{activeComputers}</b>{' '}
                    komputer aktif
                  </span>
                </>
              ) : (
                <>
                  <span className="w-2 h-2 rounded-full bg-[#d8891c]" />
                  <WifiOff className="w-3.5 h-3.5 text-[#d8891c]" />
                  <span>Menyambung ulang…</span>
                </>
              )}
            </div>

            <div className="flex items-center gap-2.5 text-xs">
              <div className="w-8 h-8 rounded-full bg-[#e7f0ff] text-[#1f5ba7] grid place-items-center font-extrabold uppercase">
                {username.slice(0, 1)}
              </div>
              <span className="font-semibold text-[#17243a] hidden sm:inline">{username}</span>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#f1f4f8] text-[#44536b] hover:bg-[#e4e9f0] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Keluar</span>
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 md:p-7 max-w-[1600px] w-full mx-auto">
          {activePage === 'dashboard' && (
            <DashboardView
              incidents={state.incidents}
              dropdownOptions={state.dropdownOptions}
              onBackupJson={handleBackupIncidentsJson}
              onNewIncident={() => {
                setEditingIncident(null);
                setActivePage('entry');
              }}
              onSelectIncident={(id) => {
                setSelectedIncidentId(id);
                setActivePage('database');
              }}
            />
          )}

          {activePage === 'database' && (
            <DatabaseView
              incidents={state.incidents}
              customFields={state.customFields}
              token={token}
              selectedIncidentId={selectedIncidentId}
              onSelectIncident={setSelectedIncidentId}
              onBackupJson={handleBackupIncidentsJson}
              onAddIncident={() => {
                setEditingIncident(null);
                setActivePage('entry');
              }}
              onEditIncident={(inc) => {
                setEditingIncident(inc);
                setActivePage('entry');
              }}
              onDeleteIncident={handleDeleteIncident}
              onToast={showToast}
            />
          )}

          {activePage === 'entry' && (
            <IncidentFormView
              token={token}
              editingIncident={editingIncident}
              customFields={state.customFields}
              dropdownOptions={state.dropdownOptions}
              onSaveIncident={handleSaveIncident}
              onCancel={() => {
                setEditingIncident(null);
                setActivePage('database');
              }}
              onToast={showToast}
            />
          )}

          {activePage === 'rtp' && (
            <RtpView
              token={token}
              rtps={state.rtps}
              dropdownOptions={state.dropdownOptions}
              onSaveRtp={handleSaveRtp}
              onToggleRtp={handleToggleRtp}
              onDeleteRtp={handleDeleteRtp}
              onToast={showToast}
            />
          )}

          {activePage === 'barging' && (
            <BargingView
              barging={state.barging}
              dropdownOptions={state.dropdownOptions}
              onSaveBarging={handleSaveBarging}
              onDeleteBarging={handleDeleteBarging}
            />
          )}

          {activePage === 'config' && (
            <ConfigView
              customFields={state.customFields}
              dropdownOptions={state.dropdownOptions}
              onSaveConfig={handleSaveConfig}
              onToast={showToast}
            />
          )}

          {activePage === 'settings' && (
            <SettingsView
              username={username}
              envPasscodeConfigured={authStatus.envPasscodeConfigured}
              onUpdateCredentials={handleUpdateCredentials}
              onImportJson={handleImportJson}
              onClearAllIncidents={handleClearAllIncidents}
              onToast={showToast}
            />
          )}
        </main>
      </div>

      {toastMsg && (
        <div className="fixed right-5 bottom-5 bg-[#142c50] text-white px-4 py-3 rounded-xl text-xs shadow-lg z-50">
          {toastMsg}
        </div>
      )}
    </div>
  );
}
