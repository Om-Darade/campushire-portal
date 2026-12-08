import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Briefcase,
  CheckCircle2,
  ClipboardList,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Mail,
  Megaphone,
  Menu,
  ShieldCheck,
  User as UserIcon,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { api, formatDateTime } from './api';
import { AuthPage } from './components/AuthPage';
import { CreatorBadge } from './components/CreatorBadge';
import { EmailVerifyModal } from './components/OtpWidgets';
import {
  DrivesExplorer,
  MyApplications,
  NoticesAndPolicy,
  ProfileAndSecurity,
  StudentDashboard,
} from './components/StudentViews';
import {
  AdminApplicants,
  AdminDrives,
  AdminEmailSettings,
  AdminNoticesAndLogs,
  AdminOverview,
  AdminStudents,
} from './components/AdminViews';
import { Announcement, Application, Drive, NotificationItem, User } from './types';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [drives, setDrives] = useState<Drive[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [summary, setSummary] = useState<any>(null);

  const [notifOpen, setNotifOpen] = useState(false);
  const [verifyModalOpen, setVerifyModalOpen] = useState(false);
  const [adminSelectedDriveId, setAdminSelectedDriveId] = useState<number | null>(null);
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);

  const showToast = useCallback((msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4000);
  }, []);

  const loadPortalData = useCallback(async (currentUser: User) => {
    try {
      const [drivesRes, sumRes, annRes, notifRes] = await Promise.all([
        api.get<{ drives: Drive[] }>('/api/drives'),
        api.get<any>('/api/dashboard/summary'),
        api.get<{ announcements: Announcement[] }>('/api/announcements'),
        api.get<{ notifications: NotificationItem[] }>('/api/notifications'),
      ]);
      setDrives(drivesRes.drives);
      setSummary(sumRes);
      setAnnouncements(annRes.announcements);
      setNotifications(notifRes.notifications);

      if (currentUser.role === 'student') {
        const appsRes = await api.get<{ applications: Application[] }>('/api/applications/mine');
        setApplications(appsRes.applications);
      }
    } catch (err) {
      console.error('Failed loading portal data:', err);
    }
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const res = await api.get<{ user: User }>('/api/auth/me');
        setUser(res.user);
        setActiveTab(res.user.role === 'tpo_admin' ? 'admin-overview' : 'dashboard');
        await loadPortalData(res.user);
      } catch {
        setUser(null);
      } finally {
        setAuthChecked(true);
      }
    })();
  }, [loadPortalData]);

  const handleAuthSuccess = async (loggedInUser: User) => {
    setUser(loggedInUser);
    setActiveTab(loggedInUser.role === 'tpo_admin' ? 'admin-overview' : 'dashboard');
    await loadPortalData(loggedInUser);
    showToast(`Welcome, ${loggedInUser.full_name}!`, 'success');
  };

  const handleLogout = async () => {
    await api.post('/api/auth/logout');
    setUser(null);
    setDrives([]);
    setApplications([]);
    setSummary(null);
  };

  const handleMarkAllRead = async () => {
    await api.post('/api/notifications/read-all');
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
  };

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-white text-sm">
        Loading CampusHire Portal...
      </div>
    );
  }

  if (!user) {
    return <AuthPage onSuccess={handleAuthSuccess} />;
  }

  const navItems =
    user.role === 'student'
      ? [
          { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
          { id: 'drives', label: 'Campus Drives', icon: Briefcase },
          { id: 'applications', label: 'My Applications', icon: ClipboardList },
          { id: 'notices', label: 'Notices & Policy', icon: Megaphone },
          { id: 'profile', label: 'Profile & Resume', icon: UserIcon },
        ]
      : [
          { id: 'admin-overview', label: 'T&P Overview', icon: LayoutDashboard },
          { id: 'admin-drives', label: 'Manage Drives', icon: Briefcase },
          { id: 'admin-applicants', label: 'Applicant Pipeline', icon: ClipboardList },
          { id: 'admin-students', label: 'Student Roster', icon: Users },
          { id: 'admin-smtp', label: 'Email (SMTP) Settings', icon: Mail },
          { id: 'admin-notices', label: 'Notices & Audit Log', icon: ShieldCheck },
        ];

  const currentTitle = navItems.find((n) => n.id === activeTab)?.label || 'Portal';

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-68 bg-slate-950 text-slate-200 flex flex-col justify-between transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div>
          <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800/80">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center text-white">
                <GraduationCap className="w-5 h-5" />
              </div>
              <div>
                <span className="font-display font-bold text-white text-base block leading-none">
                  CampusHire
                </span>
                <span className="text-[10px] text-blue-400 font-semibold uppercase tracking-wider">
                  {user.role === 'tpo_admin' ? 'T&P Admin Console' : 'Student Placement Portal'}
                </span>
              </div>
            </div>
            <button
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden p-1 text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-4">
            <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 mb-4">
              <p className="font-semibold text-sm text-white truncate">{user.full_name}</p>
              <p className="font-mono text-xs text-blue-400 mt-0.5">{user.college_id}</p>
              <p className="text-[11px] text-slate-400 mt-1">
                {user.department}
                {user.role === 'student' ? ` • CGPA ${user.cgpa.toFixed(2)}` : ' • Placement Cell'}
              </p>
            </div>

            <nav className="space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 cursor-pointer group ${
                      active
                        ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-600/25'
                        : 'text-slate-400 hover:text-white hover:bg-slate-900 hover:translate-x-0.5'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0 transition-transform duration-200 group-hover:scale-110" />
                    {item.label}
                  </button>
                );
              })}
            </nav>
          </div>
        </div>

        <div className="p-4 border-t border-slate-800/80 space-y-3">
          <div className="px-1">
            <CreatorBadge variant="dark" />
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-slate-400 hover:text-rose-400 hover:bg-slate-900 transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="font-display font-bold text-lg sm:text-xl text-slate-900">
              {currentTitle}
            </h1>
          </div>

          <div className="flex items-center gap-3 relative">
            <div className="hidden sm:flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
              </span>
              Secure Session
            </div>

            <button
              onClick={() => setNotifOpen((o) => !o)}
              className="relative p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 transition cursor-pointer"
              aria-label="Notifications"
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center animate-bounce">
                  {unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 top-12 w-80 sm:w-96 bg-white rounded-2xl shadow-2xl border border-slate-200 z-50 overflow-hidden animate-dropdown">
                <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
                  <span className="font-semibold text-sm text-slate-900">Notifications</span>
                  {unreadCount > 0 && (
                    <button
                      onClick={handleMarkAllRead}
                      className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
                    >
                      Mark all read
                    </button>
                  )}
                </div>
                <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                  {notifications.length === 0 ? (
                    <div className="p-6 text-center text-xs text-slate-500">No notifications yet.</div>
                  ) : (
                    notifications.map((n) => (
                      <div
                        key={n.id}
                        onClick={async () => {
                          if (!n.is_read) {
                            await api.patch(`/api/notifications/${n.id}/read`);
                            setNotifications((prev) =>
                              prev.map((x) => (x.id === n.id ? { ...x, is_read: 1 } : x))
                            );
                          }
                          if (n.link_tab && user.role === 'student') {
                            setActiveTab(n.link_tab);
                          }
                          setNotifOpen(false);
                        }}
                        className={`p-3.5 text-xs cursor-pointer hover:bg-slate-50 ${
                          !n.is_read ? 'bg-blue-50/40' : 'bg-white'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-900">{n.title}</span>
                          {!n.is_read && <span className="w-2 h-2 rounded-full bg-blue-600 shrink-0" />}
                        </div>
                        <p className="text-slate-600 mt-1">{n.message}</p>
                        <p className="text-[10px] text-slate-400 mt-1">{formatDateTime(n.created_at)}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </header>

        <main key={activeTab} className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto animate-tab-enter">
          {user.role === 'student' && !user.email_verified && (
            <div className="mb-6 p-4 rounded-2xl bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
              <div className="flex items-start sm:items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-semibold text-sm text-amber-950">
                    College Email Verification Pending ({user.email})
                  </p>
                  <p className="text-xs text-amber-800">
                    Verify your email via 6-digit OTP to unlock one-click campus drive applications.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setVerifyModalOpen(true)}
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold flex items-center gap-1.5 shrink-0 btn-press cursor-pointer"
              >
                <Mail className="w-3.5 h-3.5" />
                Verify Email Now
              </button>
            </div>
          )}

          {user.role === 'student' && (
            <>
              {activeTab === 'dashboard' && (
                <StudentDashboard user={user} summary={summary} onNavigate={setActiveTab} />
              )}
              {activeTab === 'drives' && (
                <DrivesExplorer
                  user={user}
                  drives={drives}
                  onRefresh={() => loadPortalData(user)}
                  onNotify={showToast}
                  onNavigateProfile={() => setActiveTab('profile')}
                />
              )}
              {activeTab === 'applications' && (
                <MyApplications
                  applications={applications}
                  onRefresh={() => loadPortalData(user)}
                  onNotify={showToast}
                />
              )}
              {activeTab === 'notices' && <NoticesAndPolicy announcements={announcements} />}
              {activeTab === 'profile' && (
                <ProfileAndSecurity
                  user={user}
                  onUserUpdated={(updated) => {
                    setUser(updated);
                    loadPortalData(updated);
                  }}
                  onOpenEmailVerify={() => setVerifyModalOpen(true)}
                  onNotify={showToast}
                />
              )}
            </>
          )}

          {user.role === 'tpo_admin' && (
            <>
              {activeTab === 'admin-overview' && (
                <AdminOverview summary={summary} onNavigate={setActiveTab} />
              )}
              {activeTab === 'admin-drives' && (
                <AdminDrives
                  drives={drives}
                  onRefresh={() => loadPortalData(user)}
                  onSelectDriveApplicants={(driveId) => {
                    setAdminSelectedDriveId(driveId);
                    setActiveTab('admin-applicants');
                  }}
                  onNotify={showToast}
                />
              )}
              {activeTab === 'admin-applicants' && (
                <AdminApplicants
                  drives={drives}
                  initialDriveId={adminSelectedDriveId}
                  onRefreshDrives={() => loadPortalData(user)}
                  onNotify={showToast}
                />
              )}
              {activeTab === 'admin-students' && <AdminStudents onNotify={showToast} />}
              {activeTab === 'admin-smtp' && <AdminEmailSettings onNotify={showToast} />}
              {activeTab === 'admin-notices' && (
                <AdminNoticesAndLogs
                  announcements={announcements}
                  onRefreshAnnouncements={() => loadPortalData(user)}
                  onNotify={showToast}
                />
              )}
            </>
          )}

          <footer className="mt-10 pt-5 border-t border-slate-200/80">
            <CreatorBadge variant="light" />
          </footer>
        </main>
      </div>

      <EmailVerifyModal
        open={verifyModalOpen}
        user={user}
        onClose={() => setVerifyModalOpen(false)}
        onVerified={(updated) => {
          setUser(updated);
          loadPortalData(updated);
        }}
        onNotify={showToast}
      />

      {/* Toast Feedback */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl shadow-lg border flex items-center gap-2.5 text-sm font-medium animate-modal-pop ${
            toast.type === 'success'
              ? 'bg-slate-900 text-white border-slate-800'
              : 'bg-rose-600 text-white border-rose-700'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          ) : (
            <XCircle className="w-4 h-4 text-white" />
          )}
          {toast.msg}
        </div>
      )}
    </div>
  );
}
