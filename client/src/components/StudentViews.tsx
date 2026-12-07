import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Briefcase,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Filter,
  Info,
  KeyRound,
  Lock,
  MapPin,
  Megaphone,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Upload,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { api, daysRemaining, formatDate, formatDateTime } from '../api';
import { Announcement, Application, Drive, User } from '../types';
import { AppStatusBadge, DriveStatusBadge, TierBadge } from './Badges';

/* ===================== STUDENT DASHBOARD ===================== */

interface DashboardProps {
  user: User;
  summary: {
    kpis: {
      eligibleDrivesCount: number;
      totalOpenDrives: number;
      appliedCount: number;
      shortlistedCount: number;
      offersCount: number;
    };
    upcomingEvents: Array<{
      id: string;
      title: string;
      subtitle: string;
      datetime: string;
      kind: string;
      status: string;
    }>;
    announcements: Announcement[];
    recentApplications: Application[];
  } | null;
  onNavigate: (tab: string) => void;
}

export const StudentDashboard: React.FC<DashboardProps> = ({ user, summary, onNavigate }) => {
  const readinessChecks = [
    { label: 'Account Verified by T&P', done: user.is_verified },
    { label: 'PDF Resume Uploaded', done: Boolean(user.resume_filename) },
    { label: 'Skills Listed (3+)', done: user.skills.length >= 3 },
    { label: 'LinkedIn / GitHub Added', done: Boolean(user.linkedin_url || user.github_url) },
  ];
  const readinessScore = Math.round(
    (readinessChecks.filter((c) => c.done).length / readinessChecks.length) * 100
  );

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-blue-950 text-white rounded-2xl p-6 sm:p-7 shadow-xl shadow-slate-900/15 relative overflow-hidden">
        <div className="absolute -right-10 -top-10 w-80 h-80 bg-blue-500/20 rounded-full blur-3xl pointer-events-none animate-float-orb" />
        <div className="absolute -left-10 -bottom-12 w-60 h-60 bg-indigo-500/20 rounded-full blur-3xl pointer-events-none animate-float-orb-reverse" />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-blue-200 text-xs font-mono font-semibold">
                {user.college_id}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-slate-200 text-xs font-medium">
                {user.department} • Batch {user.batch_year}
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                  user.placement_status === 'Unplaced'
                    ? 'bg-sky-500/20 text-sky-200'
                    : 'bg-emerald-500/20 text-emerald-200'
                }`}
              >
                {user.placement_status}
                {user.placed_company ? ` (${user.placed_company} • ${user.placed_ctc} LPA)` : ''}
              </span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold">
              Welcome back, {user.full_name.split(' ')[0]}
            </h2>
            <p className="text-slate-300 text-sm mt-1">
              Verified CGPA: <strong className="text-white tabular-nums">{user.cgpa.toFixed(2)}</strong> • Active Backlogs:{' '}
              <strong className="text-white tabular-nums">{user.active_backlogs}</strong> •{' '}
              {user.resume_filename ? 'Resume ready for 1-click applications' : 'Upload resume to apply for drives'}
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => onNavigate('drives')}
              className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-sm font-semibold flex items-center gap-2 shadow-md shadow-blue-600/30 btn-press cursor-pointer"
            >
              <Briefcase className="w-4 h-4" />
              Browse Open Drives
            </button>
            <button
              onClick={() => onNavigate('profile')}
              className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm font-semibold flex items-center gap-2 btn-press transition cursor-pointer"
            >
              <FileText className="w-4 h-4" />
              Resume &amp; Profile
            </button>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div
          onClick={() => onNavigate('drives')}
          className="bg-white rounded-2xl border border-slate-200 p-5 card-elevated card-interactive cursor-pointer animate-fade-up"
          style={{ animationDelay: '40ms' }}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Eligible Drives</span>
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </div>
          <p className="font-display text-3xl font-bold text-slate-900 mt-3 tabular-nums">
            {summary?.kpis.eligibleDrivesCount ?? 0}
            <span className="text-sm font-normal text-slate-400"> / {summary?.kpis.totalOpenDrives ?? 0} open</span>
          </p>
          <p className="text-xs text-emerald-600 font-medium mt-1">Matching your academic profile</p>
        </div>

        <div
          onClick={() => onNavigate('applications')}
          className="bg-white rounded-2xl border border-slate-200 p-5 card-elevated card-interactive cursor-pointer animate-fade-up"
          style={{ animationDelay: '90ms' }}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Active Applications</span>
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <Send className="w-5 h-5" />
            </div>
          </div>
          <p className="font-display text-3xl font-bold text-slate-900 mt-3 tabular-nums">
            {summary?.kpis.appliedCount ?? 0}
          </p>
          <p className="text-xs text-slate-500 mt-1">Submitted this season</p>
        </div>

        <div
          onClick={() => onNavigate('applications')}
          className="bg-white rounded-2xl border border-slate-200 p-5 card-elevated card-interactive cursor-pointer animate-fade-up"
          style={{ animationDelay: '140ms' }}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Shortlisted / Rounds</span>
            <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Sparkles className="w-5 h-5" />
            </div>
          </div>
          <p className="font-display text-3xl font-bold text-slate-900 mt-3 tabular-nums">
            {summary?.kpis.shortlistedCount ?? 0}
          </p>
          <p className="text-xs text-indigo-600 font-medium mt-1">In assessment or interview stage</p>
        </div>

        <div
          className="bg-white rounded-2xl border border-slate-200 p-5 card-elevated animate-fade-up"
          style={{ animationDelay: '190ms' }}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Placement Readiness</span>
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Award className="w-5 h-5" />
            </div>
          </div>
          <p className="font-display text-3xl font-bold text-slate-900 mt-3 tabular-nums">{readinessScore}%</p>
          <div className="w-full h-1.5 bg-slate-100 rounded-full mt-2 overflow-hidden">
            <div
              className="h-full bg-amber-500 rounded-full transition-all"
              style={{ width: `${readinessScore}%` }}
            />
          </div>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Upcoming Schedule */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-display text-lg font-bold text-slate-900">Upcoming Campus Schedule</h3>
              <p className="text-xs text-slate-500">Your scheduled interview rounds &amp; eligible Pre-Placement Talks</p>
            </div>
            <Calendar className="w-5 h-5 text-slate-400" />
          </div>

          {!summary?.upcomingEvents.length ? (
            <div className="py-10 text-center text-sm text-slate-500">
              No upcoming tests or briefings scheduled yet. Apply to open drives to get started!
            </div>
          ) : (
            <div className="space-y-3">
              {summary.upcomingEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200/80"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-blue-600/10 text-blue-700 flex items-center justify-center shrink-0 mt-0.5">
                      <Clock className="w-5 h-5" />
                    </div>
                    <div>
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-blue-600">
                        {ev.kind}
                      </span>
                      <h4 className="font-semibold text-sm text-slate-900">{ev.title}</h4>
                      <p className="text-xs text-slate-500 mt-0.5">{ev.subtitle}</p>
                    </div>
                  </div>
                  <div className="sm:text-right shrink-0">
                    <span className="inline-block px-3 py-1 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-800 tabular-nums">
                      {formatDateTime(ev.datetime)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Recent Application Progress */}
          {summary?.recentApplications && summary.recentApplications.length > 0 && (
            <div className="mt-6 pt-5 border-t border-slate-200">
              <div className="flex items-center justify-between mb-3">
                <h4 className="font-semibold text-sm text-slate-900">Recent Applications</h4>
                <button
                  onClick={() => onNavigate('applications')}
                  className="text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
                >
                  View all →
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {summary.recentApplications.map((app) => (
                  <div
                    key={app.id}
                    className="p-3.5 rounded-xl border border-slate-200 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-sm text-slate-900 truncate">{app.company_name}</p>
                      <p className="text-xs text-slate-500 truncate">{app.role_title}</p>
                    </div>
                    <AppStatusBadge status={app.status} />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Readiness Checklist + Notices */}
        <div className="space-y-6">
          <div
          className="bg-white rounded-2xl border border-slate-200 p-5 card-elevated animate-fade-up"
          style={{ animationDelay: '190ms' }}
        >
            <h3 className="font-display text-base font-bold text-slate-900 mb-3">Profile Checklist</h3>
            <div className="space-y-2.5">
              {readinessChecks.map((item) => (
                <div key={item.label} className="flex items-center gap-2.5 text-sm">
                  {item.done ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  ) : (
                    <XCircle className="w-4 h-4 text-amber-500 shrink-0" />
                  )}
                  <span className={item.done ? 'text-slate-700' : 'text-slate-900 font-medium'}>
                    {item.label}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div
          className="bg-white rounded-2xl border border-slate-200 p-5 card-elevated animate-fade-up"
          style={{ animationDelay: '190ms' }}
        >
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display text-base font-bold text-slate-900">T&amp;P Circulars</h3>
              <button
                onClick={() => onNavigate('notices')}
                className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
              >
                All Notices
              </button>
            </div>
            <div className="space-y-3">
              {(summary?.announcements || []).slice(0, 3).map((notice) => (
                <div key={notice.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span
                      className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                        notice.category === 'Urgent'
                          ? 'bg-rose-100 text-rose-700'
                          : 'bg-blue-100 text-blue-700'
                      }`}
                    >
                      {notice.category}
                    </span>
                    <span className="text-[11px] text-slate-400">{formatDate(notice.created_at)}</span>
                  </div>
                  <p className="font-semibold text-xs text-slate-900 leading-snug">{notice.title}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ===================== CAMPUS DRIVES EXPLORER ===================== */

interface DrivesExplorerProps {
  user: User;
  drives: Drive[];
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
  onNavigateProfile: () => void;
}

export const DrivesExplorer: React.FC<DrivesExplorerProps> = ({
  user,
  drives,
  onRefresh,
  onNotify,
  onNavigateProfile,
}) => {
  const [search, setSearch] = useState('');
  const [eligibleOnly, setEligibleOnly] = useState(false);
  const [tierFilter, setTierFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedDrive, setSelectedDrive] = useState<Drive | null>(null);
  const [applyModalDrive, setApplyModalDrive] = useState<Drive | null>(null);
  const [coverNote, setCoverNote] = useState('');
  const [confirmedTerms, setConfirmedTerms] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const filteredDrives = useMemo(() => {
    const q = search.trim().toLowerCase();
    return drives.filter((d) => {
      if (eligibleOnly && !d.eligibility?.eligible) return false;
      if (tierFilter !== 'ALL' && d.tier !== tierFilter) return false;
      if (statusFilter !== 'ALL' && d.status !== statusFilter) return false;
      if (!q) return true;
      return (
        d.company_name.toLowerCase().includes(q) ||
        d.role_title.toLowerCase().includes(q) ||
        d.location.toLowerCase().includes(q) ||
        d.skills_required.some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [drives, search, eligibleOnly, tierFilter, statusFilter]);

  const handleOpenApply = (drive: Drive) => {
    setCoverNote('');
    setConfirmedTerms(false);
    setApplyModalDrive(drive);
  };

  const handleSubmitApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!applyModalDrive) return;
    setSubmitting(true);
    try {
      await api.post('/api/applications', {
        drive_id: applyModalDrive.id,
        cover_note: coverNote,
        confirmed_terms: confirmedTerms,
      });
      onNotify(`Application submitted to ${applyModalDrive.company_name}!`, 'success');
      setApplyModalDrive(null);
      setSelectedDrive(null);
      await onRefresh();
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Could not submit application', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Filter Toolbar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
        <div className="flex flex-col lg:flex-row gap-3 lg:items-center justify-between">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search company, role, location, or skill (e.g. Google, React, Embedded)..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setEligibleOnly((v) => !v)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold border flex items-center gap-1.5 transition cursor-pointer ${
                eligibleOnly
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              <Filter className="w-3.5 h-3.5" />
              Eligible Only
            </button>

            <select
              value={tierFilter}
              onChange={(e) => setTierFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white text-slate-700"
            >
              <option value="ALL">All Tiers</option>
              <option value="Super Dream">Super Dream (25+ LPA)</option>
              <option value="Dream">Dream (10–25 LPA)</option>
              <option value="Core">Core Engineering</option>
              <option value="Standard">Standard</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white text-slate-700"
            >
              <option value="ALL">All Statuses</option>
              <option value="Open">Open Now</option>
              <option value="Upcoming">Upcoming</option>
              <option value="Closed">Closed</option>
            </select>
          </div>
        </div>
      </div>

      {/* Drive Cards Grid */}
      {filteredDrives.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
          <Briefcase className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <h3 className="font-display font-bold text-slate-900">No matching campus drives</h3>
          <p className="text-sm text-slate-500 mt-1">Try clearing filters or search keywords.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredDrives.map((drive, idx) => {
            const elig = drive.eligibility;
            const applied = drive.my_application && drive.my_application.status !== 'Withdrawn';
            const remDays = daysRemaining(drive.application_deadline);

            return (
              <div
                key={drive.id}
                className="bg-white rounded-2xl border border-slate-200 hover:border-blue-300 card-elevated card-interactive flex flex-col justify-between p-5 animate-fade-up"
                style={{ animationDelay: `${Math.min(idx * 55, 330)}ms` }}
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-11 h-11 rounded-xl flex items-center justify-center text-white font-display font-bold text-lg shrink-0 shadow-sm"
                        style={{ backgroundColor: drive.company_logo_color }}
                      >
                        {drive.company_name.charAt(0)}
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-display font-bold text-slate-900 truncate">
                          {drive.company_name}
                        </h3>
                        <p className="text-xs text-slate-500 truncate">{drive.industry}</p>
                      </div>
                    </div>
                    <DriveStatusBadge status={drive.status} />
                  </div>

                  <h4 className="font-semibold text-base text-slate-900 leading-snug mb-2">
                    {drive.role_title}
                  </h4>

                  <div className="flex flex-wrap gap-1.5 mb-4">
                    <TierBadge tier={drive.tier} />
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700">
                      {drive.job_type}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700">
                      {drive.work_mode}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200/70 mb-4 text-xs">
                    <div>
                      <span className="text-slate-500 block">Package (CTC)</span>
                      <span className="font-bold text-slate-900 text-sm tabular-nums">
                        ₹{drive.ctc_lpa} LPA
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Min CGPA / Backlogs</span>
                      <span className="font-semibold text-slate-800 tabular-nums">
                        {drive.min_cgpa.toFixed(1)} • {drive.max_active_backlogs} max
                      </span>
                    </div>
                    <div className="col-span-2 flex items-center gap-1.5 text-slate-600">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">{drive.location}</span>
                    </div>
                  </div>

                  {/* Eligibility Pill */}
                  {elig && (
                    <div
                      className={`p-2.5 rounded-xl border text-xs mb-4 flex items-center justify-between gap-2 ${
                        elig.eligible
                          ? 'bg-emerald-50/70 border-emerald-200 text-emerald-800'
                          : 'bg-rose-50/70 border-rose-200 text-rose-800'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 font-semibold min-w-0">
                        {elig.eligible ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        ) : (
                          <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                        )}
                        <span className="truncate">
                          {elig.eligible ? 'You are Eligible' : elig.failedReasons[0]}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <div className="text-[11px] text-slate-500 whitespace-nowrap shrink-0">
                    {drive.status === 'Open' && remDays !== null && remDays >= 0 ? (
                      <span className="font-medium text-amber-700">Closes in {remDays}d</span>
                    ) : (
                      <span>Drive: {formatDate(drive.drive_date)}</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setSelectedDrive(drive)}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                    >
                      Details
                    </button>
                    {applied ? (
                      <AppStatusBadge status={drive.my_application!.status} />
                    ) : (
                      <button
                        disabled={!elig?.eligible}
                        onClick={() => handleOpenApply(drive)}
                        className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-semibold transition cursor-pointer disabled:cursor-not-allowed"
                      >
                        Apply Now
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Drive Detail & Eligibility Modal */}
      {selectedDrive && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-backdrop-fade">
          <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-200 animate-modal-pop">
            <div className="sticky top-0 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between z-10">
              <div className="flex items-center gap-3">
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-bold"
                  style={{ backgroundColor: selectedDrive.company_logo_color }}
                >
                  {selectedDrive.company_name.charAt(0)}
                </div>
                <div>
                  <h3 className="font-display font-bold text-lg text-slate-900">
                    {selectedDrive.company_name} — {selectedDrive.role_title}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {selectedDrive.industry} • {selectedDrive.location} ({selectedDrive.work_mode})
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedDrive(null)}
                className="p-2 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-6">
              {/* Top Stats */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-[11px] text-slate-500 block">Compensation</span>
                  <span className="font-bold text-slate-900">₹{selectedDrive.ctc_lpa} LPA</span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-[11px] text-slate-500 block">Openings</span>
                  <span className="font-bold text-slate-900">{selectedDrive.openings} positions</span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-[11px] text-slate-500 block">Drive Date</span>
                  <span className="font-bold text-slate-900">{formatDate(selectedDrive.drive_date)}</span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-[11px] text-slate-500 block">Apply By</span>
                  <span className="font-bold text-amber-700">{formatDate(selectedDrive.application_deadline)}</span>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-blue-50/60 border border-blue-200 text-xs text-slate-700 space-y-1">
                <p><strong>CTC Breakdown:</strong> {selectedDrive.ctc_breakdown}</p>
                <p><strong>Service Bond:</strong> {selectedDrive.bond_details}</p>
                {selectedDrive.ppt_datetime && (
                  <p>
                    <strong>Pre-Placement Talk:</strong> {formatDateTime(selectedDrive.ppt_datetime)} at{' '}
                    {selectedDrive.ppt_venue}
                  </p>
                )}
              </div>

              {/* Description & Responsibilities */}
              <div>
                <h4 className="font-semibold text-sm text-slate-900 mb-2">Role Overview</h4>
                <p className="text-sm text-slate-600 leading-relaxed">{selectedDrive.description}</p>
                {selectedDrive.responsibilities.length > 0 && (
                  <ul className="mt-3 space-y-1.5 list-disc list-inside text-sm text-slate-600">
                    {selectedDrive.responsibilities.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Required Skills */}
              <div>
                <h4 className="font-semibold text-sm text-slate-900 mb-2">Required Skills</h4>
                <div className="flex flex-wrap gap-2">
                  {selectedDrive.skills_required.map((s) => (
                    <span
                      key={s}
                      className="px-3 py-1 rounded-lg bg-slate-100 text-slate-800 text-xs font-medium"
                    >
                      {s}
                    </span>
                  ))}
                </div>
              </div>

              {/* Selection Rounds */}
              <div>
                <h4 className="font-semibold text-sm text-slate-900 mb-2">Hiring &amp; Selection Rounds</h4>
                <div className="flex flex-wrap items-center gap-2">
                  {selectedDrive.selection_rounds.map((round, idx) => (
                    <React.Fragment key={round}>
                      <div className="px-3 py-1.5 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-800 text-xs font-semibold">
                        {idx + 1}. {round}
                      </div>
                      {idx < selectedDrive.selection_rounds.length - 1 && (
                        <span className="text-slate-400 text-xs">→</span>
                      )}
                    </React.Fragment>
                  ))}
                </div>
              </div>

              {/* Automated Eligibility Audit */}
              {selectedDrive.eligibility && (
                <div>
                  <h4 className="font-semibold text-sm text-slate-900 mb-2 flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-blue-600" />
                    Your Real-Time Eligibility Audit
                  </h4>
                  <div className="border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-100">
                    {selectedDrive.eligibility.checks.map((chk) => (
                      <div
                        key={chk.key}
                        className="px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs bg-white"
                      >
                        <div className="flex items-center gap-2">
                          {chk.passed ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                          ) : (
                            <XCircle className="w-4 h-4 text-rose-500 shrink-0" />
                          )}
                          <span className="font-semibold text-slate-800">{chk.label}</span>
                        </div>
                        <div className="text-slate-600 sm:text-right">
                          Required: <strong>{chk.required}</strong> • Yours:{' '}
                          <span className={chk.passed ? 'text-emerald-700 font-semibold' : 'text-rose-700 font-semibold'}>
                            {chk.actual}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="sticky bottom-0 bg-slate-50 border-t border-slate-200 px-6 py-4 flex items-center justify-between">
              <div className="text-xs text-slate-500 flex items-center gap-1.5">
                <Users className="w-4 h-4" />
                {selectedDrive.applicant_count} student(s) applied
              </div>
              <div className="flex items-center gap-3">
                {selectedDrive.company_website && (
                  <a
                    href={selectedDrive.company_website}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-white flex items-center gap-1.5"
                  >
                    Company Site <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
                {selectedDrive.my_application && selectedDrive.my_application.status !== 'Withdrawn' ? (
                  <AppStatusBadge status={selectedDrive.my_application.status} />
                ) : (
                  <button
                    disabled={!selectedDrive.eligibility?.eligible}
                    onClick={() => handleOpenApply(selectedDrive)}
                    className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-sm font-semibold cursor-pointer disabled:cursor-not-allowed"
                  >
                    {selectedDrive.eligibility?.eligible ? 'Proceed to Apply' : 'Not Eligible'}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Apply Confirmation Modal */}
      {applyModalDrive && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-backdrop-fade">
          <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-slate-200 p-6 animate-modal-pop">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display font-bold text-lg text-slate-900">
                Apply to {applyModalDrive.company_name}
              </h3>
              <button
                onClick={() => setApplyModalDrive(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {!user.email_verified ? (
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-sm space-y-3">
                <div className="flex items-center gap-2 font-semibold">
                  <AlertTriangle className="w-5 h-5 text-amber-600" />
                  College Email Verification Required
                </div>
                <p className="text-xs">
                  Please verify your college email via 6-digit OTP before submitting an official application.
                </p>
                <button
                  onClick={() => {
                    setApplyModalDrive(null);
                    onNavigateProfile();
                  }}
                  className="px-4 py-2 rounded-lg bg-amber-600 text-white text-xs font-semibold cursor-pointer"
                >
                  Verify Email in Profile
                </button>
              </div>
            ) : !user.resume_filename ? (
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-sm space-y-3">
                <div className="flex items-center gap-2 font-semibold">
                  <AlertTriangle className="w-5 h-5 text-amber-600" />
                  PDF Resume Required
                </div>
                <p className="text-xs">
                  Please upload your verified PDF resume in your Profile before submitting a campus drive application.
                </p>
                <button
                  onClick={() => {
                    setApplyModalDrive(null);
                    onNavigateProfile();
                  }}
                  className="px-4 py-2 rounded-lg bg-amber-600 text-white text-xs font-semibold cursor-pointer"
                >
                  Go to Profile &amp; Upload Resume
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmitApplication} className="space-y-4">
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                  <p className="font-semibold text-slate-900">Verified Candidate Snapshot</p>
                  <p className="text-slate-600">
                    {user.full_name} ({user.college_id}) • {user.department} • CGPA {user.cgpa.toFixed(2)}
                  </p>
                  <p className="text-emerald-700 font-medium flex items-center gap-1.5 pt-1">
                    <FileText className="w-3.5 h-3.5" />
                    Attached Resume: {user.resume_original_name}
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Note to Recruiter / Highlights (Optional)
                  </label>
                  <textarea
                    rows={3}
                    value={coverNote}
                    onChange={(e) => setCoverNote(e.target.value)}
                    placeholder="Highlight relevant projects, internships, or competitive programming achievements..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <label className="flex items-start gap-2.5 text-xs text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={confirmedTerms}
                    onChange={(e) => setConfirmedTerms(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300"
                  />
                  <span>
                    I confirm my academic data is accurate and agree to attend all selection rounds if
                    shortlisted, under Campus Placement Policy ({applyModalDrive.bond_details}).
                  </span>
                </label>

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setApplyModalDrive(null)}
                    className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting || !confirmedTerms}
                    className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
                  >
                    {submitting ? 'Submitting...' : 'Submit Official Application'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

/* ===================== MY APPLICATIONS TRACKER ===================== */

const STAGES = ['Applied', 'Shortlisted', 'Online Assessment', 'Technical Interview', 'HR Round', 'Selected'];

export const MyApplications: React.FC<{
  applications: Application[];
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}> = ({ applications, onRefresh, onNotify }) => {
  const [busyId, setBusyId] = useState<number | null>(null);

  const handleWithdraw = async (appId: number, company: string) => {
    setBusyId(appId);
    try {
      await api.post(`/api/applications/${appId}/withdraw`);
      onNotify(`Withdrew application from ${company}.`, 'success');
      await onRefresh();
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Failed to withdraw', 'error');
    } finally {
      setBusyId(null);
    }
  };

  if (applications.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
        <Send className="w-10 h-10 text-slate-300 mx-auto mb-3" />
        <h3 className="font-display font-bold text-slate-900">No applications submitted yet</h3>
        <p className="text-sm text-slate-500 mt-1">
          Explore Campus Drives and submit your application to track interview rounds here.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {applications.map((app, idx) => {
        const currentStageIdx = STAGES.indexOf(app.status);
        const isTerminalNeg = app.status === 'Rejected' || app.status === 'Withdrawn';

        return (
          <div
            key={app.id}
            className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5 card-elevated animate-fade-up"
            style={{ animationDelay: `${idx * 65}ms` }}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div
                  className="w-12 h-12 rounded-xl flex items-center justify-center text-white font-display font-bold text-lg shrink-0"
                  style={{ backgroundColor: app.company_logo_color || '#2563eb' }}
                >
                  {(app.company_name || 'C').charAt(0)}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display font-bold text-lg text-slate-900">{app.company_name}</h3>
                    {app.tier && <TierBadge tier={app.tier} />}
                  </div>
                  <p className="text-sm text-slate-600">
                    {app.role_title} • ₹{app.ctc_lpa} LPA • {app.location}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <AppStatusBadge status={app.status} />
                {app.status === 'Applied' && (
                  <button
                    disabled={busyId === app.id}
                    onClick={() => handleWithdraw(app.id, app.company_name || 'drive')}
                    className="px-3 py-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-semibold cursor-pointer"
                  >
                    {busyId === app.id ? 'Withdrawing...' : 'Withdraw'}
                  </button>
                )}
              </div>
            </div>

            {/* Stage Progress Stepper */}
            {!isTerminalNeg && (
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {STAGES.map((stage, idx) => {
                  const completed = currentStageIdx >= idx;
                  return (
                    <div key={stage} className="flex flex-col gap-1.5">
                      <div
                        className={`h-1.5 rounded-full ${
                          completed ? 'bg-blue-600' : 'bg-slate-200'
                        }`}
                      />
                      <span
                        className={`text-[11px] font-medium ${
                          completed ? 'text-blue-700 font-semibold' : 'text-slate-400'
                        }`}
                      >
                        {stage}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Schedule & Remarks */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs bg-slate-50 rounded-xl p-4 border border-slate-200/70">
              <div>
                <span className="text-slate-500 block">Current Stage / Round</span>
                <span className="font-semibold text-slate-900">{app.current_round}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Next Round Schedule</span>
                <span className="font-semibold text-slate-900">
                  {app.next_round_datetime
                    ? `${formatDateTime(app.next_round_datetime)} (${app.next_round_venue || 'TBA'})`
                    : 'Awaiting T&P schedule'}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">T&amp;P / Recruiter Remarks</span>
                <span className="font-medium text-slate-700">
                  {app.tpo_remarks || `Applied on ${formatDate(app.applied_at)}`}
                </span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

/* ===================== NOTICES & PLACEMENT POLICY ===================== */

export const NoticesAndPolicy: React.FC<{ announcements: Announcement[] }> = ({ announcements }) => {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 space-y-4">
        <div className="flex items-center gap-2">
          <Megaphone className="w-5 h-5 text-blue-600" />
          <h3 className="font-display text-lg font-bold text-slate-900">Official T&amp;P Announcements</h3>
        </div>
        {announcements.map((a) => (
          <div key={a.id} className="bg-white rounded-2xl border border-slate-200 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-2">
                <span
                  className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                    a.category === 'Urgent'
                      ? 'bg-rose-100 text-rose-700'
                      : a.category === 'Policy'
                      ? 'bg-purple-100 text-purple-700'
                      : 'bg-blue-100 text-blue-700'
                  }`}
                >
                  {a.category}
                </span>
                <span className="text-xs font-medium text-slate-500">Target: {a.target_branch}</span>
              </div>
              <span className="text-xs text-slate-400">{formatDateTime(a.created_at)}</span>
            </div>
            <h4 className="font-display font-bold text-base text-slate-900">{a.title}</h4>
            <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">{a.content}</p>
            <p className="text-xs text-slate-400 mt-3">Issued by {a.created_by_name}</p>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-6 h-fit space-y-4">
        <div className="flex items-center gap-2">
          <Info className="w-5 h-5 text-indigo-600" />
          <h3 className="font-display text-lg font-bold text-slate-900">Placement Cell Policy</h3>
        </div>
        <div className="space-y-3 text-xs text-slate-600 leading-relaxed">
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <strong className="text-slate-900 block mb-1">1. One-Student One-Job &amp; Upgrade Rule</strong>
            Students selected in Standard/Core drives (&lt; 10 LPA) may appear for one Super Dream upgrade (≥ 25 LPA).
          </div>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <strong className="text-slate-900 block mb-1">2. Mandatory Assessment Attendance</strong>
            Applying and skipping a Pre-Placement Talk or Online Test without prior medical approval incurs a 2-drive cooldown.
          </div>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <strong className="text-slate-900 block mb-1">3. Academic Integrity</strong>
            CGPA, 10th/12th percentages, and backlog counts are verified directly by the Exam Cell. Discrepancies lead to debarment.
          </div>
        </div>
      </div>
    </div>
  );
};

/* ===================== PROFILE, RESUME & SECURITY ===================== */

export const ProfileAndSecurity: React.FC<{
  user: User;
  onUserUpdated: (user: User) => void;
  onOpenEmailVerify: () => void;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}> = ({ user, onUserUpdated, onOpenEmailVerify, onNotify }) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [phone, setPhone] = useState(user.phone || '');
  const [bio, setBio] = useState(user.bio || '');
  const [skillsText, setSkillsText] = useState(user.skills.join(', '));
  const [linkedin, setLinkedin] = useState(user.linkedin_url || '');
  const [github, setGithub] = useState(user.github_url || '');
  const [portfolio, setPortfolio] = useState(user.portfolio_url || '');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [currPass, setCurrPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [changingPass, setChangingPass] = useState(false);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const skills = skillsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await api.put<{ user: User }>('/api/profile', {
        phone,
        bio,
        skills,
        linkedin_url: linkedin,
        github_url: github,
        portfolio_url: portfolio,
      });
      onUserUpdated(res.user);
      onNotify('Profile saved successfully.', 'success');
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Failed to save profile', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleResumeUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('resume', file);
      const res = await api.post<{ user: User; message: string }>('/api/profile/resume', formData);
      onUserUpdated(res.user);
      onNotify(res.message, 'success');
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Resume upload failed', 'error');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setChangingPass(true);
    try {
      await api.post('/api/auth/change-password', {
        current_password: currPass,
        new_password: newPass,
      });
      setCurrPass('');
      setNewPass('');
      onNotify('Password updated securely.', 'success');
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Password change failed', 'error');
    } finally {
      setChangingPass(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Left: Verified Academic Record & Resume Vault */}
      <div className="space-y-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display font-bold text-base text-slate-900">Verified Academic Record</h3>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold flex items-center gap-1 ${
                user.is_verified ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
              }`}
            >
              <Lock className="w-3 h-3" />
              {user.is_verified ? 'TPO Verified' : 'Pending Audit'}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
              <span className="text-slate-500 block">College ID</span>
              <span className="font-mono font-bold text-slate-900">{user.college_id}</span>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
              <span className="text-slate-500 block">Branch &amp; Batch</span>
              <span className="font-bold text-slate-900">{user.department} • {user.batch_year}</span>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
              <span className="text-slate-500 block">Current CGPA</span>
              <span className="font-bold text-blue-700 text-base tabular-nums">{user.cgpa.toFixed(2)}</span>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
              <span className="text-slate-500 block">Active Backlogs</span>
              <span className="font-bold text-slate-900 text-base tabular-nums">{user.active_backlogs}</span>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
              <span className="text-slate-500 block">10th Percentage</span>
              <span className="font-bold text-slate-900 tabular-nums">{user.tenth_pct}%</span>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
              <span className="text-slate-500 block">12th Percentage</span>
              <span className="font-bold text-slate-900 tabular-nums">{user.twelfth_pct}%</span>
            </div>
          </div>
          <p className="text-[11px] text-slate-400 mt-3">
            Academic metrics are locked by T&amp;P Cell to guarantee fair recruiter eligibility screening.
          </p>

          <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
            <div className="text-xs">
              <span className="text-slate-500 block">Email Verification</span>
              <span className={`font-semibold ${user.email_verified ? 'text-emerald-700' : 'text-amber-700'}`}>
                {user.email_verified ? 'Verified via OTP' : 'Not Verified Yet'}
              </span>
            </div>
            {!user.email_verified && (
              <button
                type="button"
                onClick={onOpenEmailVerify}
                className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold btn-press cursor-pointer"
              >
                Verify Email
              </button>
            )}
          </div>
        </div>

        {/* Resume Vault */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6">
          <h3 className="font-display font-bold text-base text-slate-900 mb-2">Resume Vault (PDF Only)</h3>
          <p className="text-xs text-slate-500 mb-4">
            Max 5 MB. Validated with strict PDF binary verification.
          </p>

          {user.resume_filename ? (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 mb-4">
              <div className="flex items-center gap-2 text-emerald-900 font-semibold text-xs truncate">
                <FileText className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="truncate">{user.resume_original_name}</span>
              </div>
              <div className="mt-2.5 flex items-center gap-3">
                <a
                  href={`/api/resumes/${user.id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs font-semibold text-emerald-700 hover:underline flex items-center gap-1"
                >
                  View / Download PDF <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          ) : (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 mb-4">
              No resume uploaded yet. Upload a PDF to apply for drives.
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf,.pdf"
            onChange={handleResumeUpload}
            className="hidden"
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            {uploading ? 'Uploading & Verifying PDF...' : user.resume_filename ? 'Replace Resume PDF' : 'Upload Resume PDF'}
          </button>
        </div>
      </div>

      {/* Right: Editable Skills/Links + Password Security */}
      <div className="lg:col-span-2 space-y-6">
        <form onSubmit={handleSaveProfile} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <h3 className="font-display font-bold text-base text-slate-900">Candidate Profile &amp; Portfolio Links</h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Institute Email</label>
              <input
                type="text"
                disabled
                value={user.email}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Phone Number</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Technical Skills (comma-separated)
            </label>
            <input
              type="text"
              value={skillsText}
              onChange={(e) => setSkillsText(e.target.value)}
              placeholder="React, TypeScript, Node.js, Python, DSA"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Career Summary / Bio</label>
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">LinkedIn URL</label>
              <input
                type="url"
                value={linkedin}
                onChange={(e) => setLinkedin(e.target.value)}
                placeholder="https://linkedin.com/in/..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">GitHub URL</label>
              <input
                type="url"
                value={github}
                onChange={(e) => setGithub(e.target.value)}
                placeholder="https://github.com/..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Portfolio URL</label>
              <input
                type="url"
                value={portfolio}
                onChange={(e) => setPortfolio(e.target.value)}
                placeholder="https://..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Profile Changes'}
            </button>
          </div>
        </form>

        {/* Change Password */}
        <form onSubmit={handleChangePassword} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-slate-700" />
            <h3 className="font-display font-bold text-base text-slate-900">Account Security — Change Password</h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Current Password</label>
              <input
                type="password"
                required
                value={currPass}
                onChange={(e) => setCurrPass(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                New Password (min 8 chars, letter + digit)
              </label>
              <input
                type="password"
                required
                value={newPass}
                onChange={(e) => setNewPass(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={changingPass}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
            >
              {changingPass ? 'Updating...' : 'Update Password'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
