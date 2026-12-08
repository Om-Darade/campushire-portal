import React, { useEffect, useState } from 'react';
import {
  Award,
  BarChart3,
  Briefcase,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  Mail,
  Megaphone,
  Plus,
  Search,
  Send,
  ShieldAlert,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { api, formatDate, formatDateTime } from '../api';
import { Announcement, ApplicantRecord, AuditLog, Drive, User } from '../types';
import { AppStatusBadge, DriveStatusBadge, TierBadge } from './Badges';

/* ===================== ADMIN OVERVIEW & ANALYTICS ===================== */

interface AdminSummary {
  kpis: {
    totalStudents: number;
    placedStudents: number;
    placementRate: number;
    activeDrives: number;
    totalDrives: number;
    totalApplications: number;
    highestCtc: number;
    avgCtc: number;
  };
  branchStats: Array<{ branch: string; total: number; placed: number }>;
  tierStats: Array<{ tier: string; count: number }>;
  announcements: Announcement[];
}

export const AdminOverview: React.FC<{
  summary: AdminSummary | null;
  onNavigate: (tab: string) => void;
}> = ({ summary, onNavigate }) => {
  const k = summary?.kpis;
  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 text-white rounded-2xl p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative overflow-hidden shadow-xl shadow-slate-900/15">
        <div className="absolute -right-10 -top-10 w-72 h-72 bg-blue-500/20 rounded-full blur-3xl pointer-events-none animate-float-orb" />
        <div className="relative z-10">
          <span className="text-xs font-semibold uppercase tracking-wider text-blue-300">
            Training &amp; Placement Control Center
          </span>
          <h2 className="font-display text-2xl sm:text-3xl font-bold mt-1">
            2026–27 Campus Recruitment Analytics
          </h2>
          <p className="text-slate-300 text-sm mt-1">
            Monitor placement conversion, manage visiting recruiters, and audit candidate eligibility.
          </p>
        </div>
        <div className="flex gap-3 relative z-10">
          <button
            onClick={() => onNavigate('admin-drives')}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-sm font-semibold flex items-center gap-2 shadow-md shadow-blue-600/25 btn-press cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Publish Drive
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 card-elevated card-interactive animate-fade-up" style={{ animationDelay: '40ms' }}>
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Placement Rate</span>
          <p className="font-display text-3xl font-bold text-emerald-600 mt-2 tabular-nums">
            {k?.placementRate ?? 0}%
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {k?.placedStudents ?? 0} of {k?.totalStudents ?? 0} registered students placed
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5 card-elevated card-interactive animate-fade-up" style={{ animationDelay: '90ms' }}>
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Active Campus Drives</span>
          <p className="font-display text-3xl font-bold text-slate-900 mt-2 tabular-nums">
            {k?.activeDrives ?? 0}
            <span className="text-sm font-normal text-slate-400"> / {k?.totalDrives ?? 0} total</span>
          </p>
          <p className="text-xs text-blue-600 font-medium mt-1">Open for applications</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5 card-elevated card-interactive animate-fade-up" style={{ animationDelay: '140ms' }}>
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Highest Package</span>
          <p className="font-display text-3xl font-bold text-indigo-600 mt-2 tabular-nums">
            ₹{k?.highestCtc ?? 0} <span className="text-base font-semibold">LPA</span>
          </p>
          <p className="text-xs text-slate-500 mt-1">Avg placed CTC: ₹{k?.avgCtc ?? 0} LPA</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5 card-elevated card-interactive animate-fade-up" style={{ animationDelay: '190ms' }}>
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Total Applications</span>
          <p className="font-display text-3xl font-bold text-slate-900 mt-2 tabular-nums">
            {k?.totalApplications ?? 0}
          </p>
          <p className="text-xs text-slate-500 mt-1">Across all active pipelines</p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-6">
          <div className="flex items-center gap-2 mb-4">
            <BarChart3 className="w-5 h-5 text-blue-600" />
            <h3 className="font-display font-bold text-base text-slate-900">Department-Wise Placement Roster</h3>
          </div>
          <div className="space-y-3.5">
            {(summary?.branchStats || []).map((b) => {
              const pct = b.total ? Math.round((b.placed / b.total) * 100) : 0;
              return (
                <div key={b.branch}>
                  <div className="flex justify-between text-xs font-semibold mb-1">
                    <span className="text-slate-800">{b.branch}</span>
                    <span className="text-slate-500 tabular-nums">
                      {b.placed} placed / {b.total} {b.total === 1 ? 'student' : 'students'} ({pct}%)
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-blue-600 to-indigo-600 rounded-full animate-progress-grow"
                      style={{ width: `${Math.max(pct, b.placed > 0 ? 8 : 0)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6">
          <div className="flex items-center gap-2 mb-4">
            <Award className="w-5 h-5 text-indigo-600" />
            <h3 className="font-display font-bold text-base text-slate-900">Visiting Drives by Tier</h3>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {(summary?.tierStats || []).map((t) => (
              <div key={t.tier} className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <TierBadge tier={t.tier} />
                <p className="font-display text-2xl font-bold text-slate-900 mt-2 tabular-nums">
                  {t.count} <span className="text-xs font-normal text-slate-500">drive(s)</span>
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

/* ===================== ADMIN MANAGE DRIVES ===================== */

const ALL_BRANCHES = ['CSE', 'IT', 'AI&DS', 'ECE', 'EEE', 'MECH', 'CIVIL'];

export const AdminDrives: React.FC<{
  drives: Drive[];
  onRefresh: () => Promise<void>;
  onSelectDriveApplicants: (driveId: number) => void;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}> = ({ drives, onRefresh, onSelectDriveApplicants, onNotify }) => {
  const [showCreate, setShowCreate] = useState(false);
  const [saving, setSaving] = useState(false);

  const defaultDeadline = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 16);
  const defaultDriveDate = new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 16);

  const [form, setForm] = useState({
    company_name: '',
    company_logo_color: '#2563eb',
    company_website: '',
    industry: 'Software & Cloud',
    role_title: '',
    job_type: 'Full-Time',
    tier: 'Dream',
    ctc_lpa: '16.0',
    ctc_breakdown: '',
    location: 'Bengaluru',
    work_mode: 'Hybrid',
    openings: '10',
    bond_details: 'No service bond',
    description: '',
    skills_text: 'DSA, TypeScript, SQL',
    rounds_text: 'Resume Screening, Online Assessment, Technical Interview, HR Round',
    min_cgpa: '7.0',
    min_tenth: '70',
    min_twelfth: '70',
    max_active_backlogs: '0',
    allow_backlog_history: true,
    all_branches: false,
    branches: ['CSE', 'IT', 'AI&DS'] as string[],
    eligible_batch: '2027',
    allow_already_placed: false,
    ppt_venue: 'Main Auditorium',
    drive_date: defaultDriveDate,
    application_deadline: defaultDeadline,
    status: 'Open',
  });

  const toggleBranch = (b: string) => {
    setForm((prev) => ({
      ...prev,
      branches: prev.branches.includes(b)
        ? prev.branches.filter((x) => x !== b)
        : [...prev.branches, b],
    }));
  };

  const handleCreateDrive = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/api/drives', {
        ...form,
        ctc_lpa: Number(form.ctc_lpa),
        openings: Number(form.openings),
        min_cgpa: Number(form.min_cgpa),
        min_tenth: Number(form.min_tenth),
        min_twelfth: Number(form.min_twelfth),
        max_active_backlogs: Number(form.max_active_backlogs),
        eligible_batch: Number(form.eligible_batch),
        skills_required: form.skills_text.split(',').map((s) => s.trim()).filter(Boolean),
        selection_rounds: form.rounds_text.split(',').map((s) => s.trim()).filter(Boolean),
        allowed_branches: form.all_branches ? ['ALL'] : form.branches,
        drive_date: new Date(form.drive_date).toISOString(),
        application_deadline: new Date(form.application_deadline).toISOString(),
      });
      onNotify(`Published campus drive for ${form.company_name}! Eligible students notified.`, 'success');
      setShowCreate(false);
      await onRefresh();
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Failed to create drive', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (driveId: number, status: string) => {
    try {
      await api.patch(`/api/drives/${driveId}/status`, { status });
      onNotify(`Drive status updated to ${status}.`, 'success');
      await onRefresh();
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Update failed', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-lg font-bold text-slate-900">Campus Drives Directory</h3>
          <p className="text-xs text-slate-500">Create new job openings, configure cutoffs, and inspect applicant counts.</p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold flex items-center gap-2 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Publish New Drive
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <th className="py-3.5 px-4">Company &amp; Role</th>
              <th className="py-3.5 px-4">Tier / CTC</th>
              <th className="py-3.5 px-4">Eligibility Cutoff</th>
              <th className="py-3.5 px-4">Deadline</th>
              <th className="py-3.5 px-4">Applicants</th>
              <th className="py-3.5 px-4">Status</th>
              <th className="py-3.5 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {drives.map((d) => (
              <tr key={d.id} className="hover:bg-slate-50/70">
                <td className="py-3.5 px-4">
                  <div className="flex items-center gap-3">
                    <div
                      className="w-9 h-9 rounded-lg flex items-center justify-center text-white font-bold text-sm shrink-0"
                      style={{ backgroundColor: d.company_logo_color }}
                    >
                      {d.company_name.charAt(0)}
                    </div>
                    <div>
                      <p className="font-semibold text-slate-900">{d.company_name}</p>
                      <p className="text-xs text-slate-500">{d.role_title}</p>
                    </div>
                  </div>
                </td>
                <td className="py-3.5 px-4">
                  <div className="flex flex-col gap-1 items-start">
                    <TierBadge tier={d.tier} />
                    <span className="text-xs font-bold text-slate-800 tabular-nums">₹{d.ctc_lpa} LPA</span>
                  </div>
                </td>
                <td className="py-3.5 px-4 text-xs text-slate-600">
                  <p>CGPA ≥ <strong>{d.min_cgpa.toFixed(1)}</strong></p>
                  <p className="truncate max-w-[180px]">{d.allowed_branches.join(', ')}</p>
                </td>
                <td className="py-3.5 px-4 text-xs text-slate-600 tabular-nums">
                  {formatDate(d.application_deadline)}
                </td>
                <td className="py-3.5 px-4">
                  <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 text-xs font-bold tabular-nums">
                    {d.applicant_count}
                  </span>
                </td>
                <td className="py-3.5 px-4">
                  <select
                    value={d.status}
                    onChange={(e) => handleStatusChange(d.id, e.target.value)}
                    className="px-2.5 py-1 rounded-lg border border-slate-300 text-xs font-semibold bg-white"
                  >
                    <option value="Open">Open</option>
                    <option value="Upcoming">Upcoming</option>
                    <option value="Closed">Closed</option>
                  </select>
                </td>
                <td className="py-3.5 px-4 text-right">
                  <button
                    onClick={() => onSelectDriveApplicants(d.id)}
                    className="px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold cursor-pointer"
                  >
                    Review Applicants
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Create Drive Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-backdrop-fade">
          <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[92vh] overflow-y-auto shadow-2xl border border-slate-200 p-6 animate-modal-pop">
            <div className="flex items-center justify-between mb-5">
              <h3 className="font-display font-bold text-lg text-slate-900">Publish New Campus Drive</h3>
              <button onClick={() => setShowCreate(false)} className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateDrive} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Company Name *</label>
                  <input
                    type="text"
                    required
                    value={form.company_name}
                    onChange={(e) => setForm({ ...form, company_name: e.target.value })}
                    placeholder="e.g. Stripe India"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Industry *</label>
                  <input
                    type="text"
                    required
                    value={form.industry}
                    onChange={(e) => setForm({ ...form, industry: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Role Title *</label>
                  <input
                    type="text"
                    required
                    value={form.role_title}
                    onChange={(e) => setForm({ ...form, role_title: e.target.value })}
                    placeholder="Software Engineer"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Tier</label>
                  <select
                    value={form.tier}
                    onChange={(e) => setForm({ ...form, tier: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option>Super Dream</option>
                    <option>Dream</option>
                    <option>Core</option>
                    <option>Standard</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Job Type</label>
                  <select
                    value={form.job_type}
                    onChange={(e) => setForm({ ...form, job_type: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option>Full-Time</option>
                    <option>Intern + PPO</option>
                    <option>Summer Internship</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">CTC (LPA) *</label>
                  <input
                    type="number"
                    step="0.1"
                    required
                    value={form.ctc_lpa}
                    onChange={(e) => setForm({ ...form, ctc_lpa: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Openings</label>
                  <input
                    type="number"
                    min="1"
                    value={form.openings}
                    onChange={(e) => setForm({ ...form, openings: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Location *</label>
                  <input
                    type="text"
                    required
                    value={form.location}
                    onChange={(e) => setForm({ ...form, location: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Drive Date *</label>
                  <input
                    type="datetime-local"
                    required
                    value={form.drive_date}
                    onChange={(e) => setForm({ ...form, drive_date: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Application Deadline *</label>
                  <input
                    type="datetime-local"
                    required
                    value={form.application_deadline}
                    onChange={(e) => setForm({ ...form, application_deadline: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Job Description *</label>
                <textarea
                  rows={2}
                  required
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Describe engineering responsibilities, team mission, and growth track..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Min CGPA</label>
                  <input
                    type="number"
                    step="0.1"
                    value={form.min_cgpa}
                    onChange={(e) => setForm({ ...form, min_cgpa: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-sm bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Min 10th %</label>
                  <input
                    type="number"
                    value={form.min_tenth}
                    onChange={(e) => setForm({ ...form, min_tenth: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-sm bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Min 12th %</label>
                  <input
                    type="number"
                    value={form.min_twelfth}
                    onChange={(e) => setForm({ ...form, min_twelfth: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-sm bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Max Active Backlogs</label>
                  <input
                    type="number"
                    min="0"
                    value={form.max_active_backlogs}
                    onChange={(e) => setForm({ ...form, max_active_backlogs: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-sm bg-white"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-slate-600">Eligible Branches</label>
                  <label className="text-xs flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.all_branches}
                      onChange={(e) => setForm({ ...form, all_branches: e.target.checked })}
                    />
                    All Branches
                  </label>
                </div>
                {!form.all_branches && (
                  <div className="flex flex-wrap gap-2">
                    {ALL_BRANCHES.map((b) => (
                      <button
                        key={b}
                        type="button"
                        onClick={() => toggleBranch(b)}
                        className={`px-3 py-1 rounded-lg text-xs font-semibold border cursor-pointer ${
                          form.branches.includes(b)
                            ? 'bg-blue-600 text-white border-blue-600'
                            : 'bg-white text-slate-700 border-slate-300'
                        }`}
                      >
                        {b}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold cursor-pointer"
                >
                  {saving ? 'Publishing...' : 'Publish Campus Drive'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

/* ===================== ADMIN APPLICANT PIPELINE ===================== */

export const AdminApplicants: React.FC<{
  drives: Drive[];
  initialDriveId: number | null;
  onRefreshDrives: () => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}> = ({ drives, initialDriveId, onRefreshDrives, onNotify }) => {
  const [selectedDriveId, setSelectedDriveId] = useState<number>(
    initialDriveId || drives[0]?.id || 0
  );
  const [applicants, setApplicants] = useState<ApplicantRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [editingApp, setEditingApp] = useState<ApplicantRecord | null>(null);
  const [stageForm, setStageForm] = useState({
    status: 'Shortlisted',
    current_round: '',
    next_round_datetime: '',
    next_round_venue: '',
    tpo_remarks: '',
  });

  useEffect(() => {
    if (initialDriveId) setSelectedDriveId(initialDriveId);
  }, [initialDriveId]);

  const loadApplicants = async (driveId: number) => {
    if (!driveId) return;
    setLoading(true);
    try {
      const res = await api.get<{ applicants: ApplicantRecord[] }>(
        `/api/admin/drives/${driveId}/applicants`
      );
      setApplicants(res.applicants);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Failed to load applicants', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadApplicants(selectedDriveId);
  }, [selectedDriveId]);

  const openManageModal = (app: ApplicantRecord) => {
    setEditingApp(app);
    setStageForm({
      status: app.status === 'Withdrawn' ? 'Applied' : app.status,
      current_round: app.current_round || '',
      next_round_datetime: app.next_round_datetime ? app.next_round_datetime.slice(0, 16) : '',
      next_round_venue: app.next_round_venue || '',
      tpo_remarks: app.tpo_remarks || '',
    });
  };

  const handleUpdateStage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingApp) return;
    try {
      await api.patch(`/api/admin/applications/${editingApp.id}`, {
        ...stageForm,
        next_round_datetime: stageForm.next_round_datetime
          ? new Date(stageForm.next_round_datetime).toISOString()
          : '',
      });
      onNotify(`Updated ${editingApp.full_name} to ${stageForm.status}.`, 'success');
      setEditingApp(null);
      await loadApplicants(selectedDriveId);
      await onRefreshDrives();
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Update failed', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 flex-1">
          <Briefcase className="w-5 h-5 text-blue-600 shrink-0" />
          <select
            value={selectedDriveId}
            onChange={(e) => setSelectedDriveId(Number(e.target.value))}
            className="w-full sm:max-w-md px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-semibold bg-white"
          >
            {drives.map((d) => (
              <option key={d.id} value={d.id}>
                {d.company_name} — {d.role_title} ({d.applicant_count} applicants)
              </option>
            ))}
          </select>
        </div>

        {selectedDriveId > 0 && (
          <a
            href={`/api/admin/drives/${selectedDriveId}/export`}
            className="px-4 py-2 rounded-xl border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-800 flex items-center gap-2 w-fit"
          >
            <Download className="w-4 h-4" />
            Export Applicants CSV
          </a>
        )}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">Loading applicants...</div>
        ) : applicants.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">No students have applied to this drive yet.</div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3.5 px-4">Student</th>
                <th className="py-3.5 px-4">Branch &amp; CGPA</th>
                <th className="py-3.5 px-4">Resume</th>
                <th className="py-3.5 px-4">Current Stage</th>
                <th className="py-3.5 px-4">Next Round</th>
                <th className="py-3.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {applicants.map((a) => (
                <tr key={a.id} className="hover:bg-slate-50/70">
                  <td className="py-3.5 px-4">
                    <p className="font-semibold text-slate-900">{a.full_name}</p>
                    <p className="font-mono text-xs text-slate-500">{a.college_id} • {a.email}</p>
                  </td>
                  <td className="py-3.5 px-4 text-xs">
                    <span className="font-semibold text-slate-800">{a.department}</span> • CGPA{' '}
                    <strong className="text-blue-700 tabular-nums">{a.cgpa.toFixed(2)}</strong>
                    <p className="text-slate-500">Backlogs: {a.active_backlogs}</p>
                  </td>
                  <td className="py-3.5 px-4">
                    {a.has_resume ? (
                      <a
                        href={`/api/resumes/${a.student_id}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
                      >
                        <FileText className="w-3.5 h-3.5" /> PDF <ExternalLink className="w-3 h-3" />
                      </a>
                    ) : (
                      <span className="text-xs text-slate-400">None</span>
                    )}
                  </td>
                  <td className="py-3.5 px-4">
                    <AppStatusBadge status={a.status} />
                    <p className="text-[11px] text-slate-500 mt-1">{a.current_round}</p>
                  </td>
                  <td className="py-3.5 px-4 text-xs text-slate-600">
                    {a.next_round_datetime ? (
                      <>
                        <p className="font-semibold text-slate-800">{formatDateTime(a.next_round_datetime)}</p>
                        <p>{a.next_round_venue}</p>
                      </>
                    ) : (
                      <span className="text-slate-400">Not scheduled</span>
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <button
                      onClick={() => openManageModal(a)}
                      className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                    >
                      Update Stage
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Update Stage Modal */}
      {editingApp && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-backdrop-fade">
          <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-slate-200 p-6 animate-modal-pop">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-display font-bold text-lg text-slate-900">
                  Update Candidate Pipeline
                </h3>
                <p className="text-xs text-slate-500">
                  {editingApp.full_name} ({editingApp.college_id})
                </p>
              </div>
              <button onClick={() => setEditingApp(null)} className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            {editingApp.cover_note && (
              <div className="mb-4 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700">
                <strong className="block text-slate-900 mb-0.5">Candidate Note:</strong>
                {editingApp.cover_note}
              </div>
            )}

            <form onSubmit={handleUpdateStage} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Pipeline Status</label>
                <select
                  value={stageForm.status}
                  onChange={(e) => setStageForm({ ...stageForm, status: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  {['Applied', 'Shortlisted', 'Online Assessment', 'Technical Interview', 'HR Round', 'Selected', 'Rejected'].map(
                    (s) => (
                      <option key={s} value={s}>{s}</option>
                    )
                  )}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Current Round Label</label>
                <input
                  type="text"
                  value={stageForm.current_round}
                  onChange={(e) => setStageForm({ ...stageForm, current_round: e.target.value })}
                  placeholder="e.g. Technical Interview Round 1"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Next Round Date/Time</label>
                  <input
                    type="datetime-local"
                    value={stageForm.next_round_datetime}
                    onChange={(e) => setStageForm({ ...stageForm, next_round_datetime: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Venue / Meeting Link</label>
                  <input
                    type="text"
                    value={stageForm.next_round_venue}
                    onChange={(e) => setStageForm({ ...stageForm, next_round_venue: e.target.value })}
                    placeholder="Lab 2 / Zoom Link"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">T&amp;P / Interviewer Remarks</label>
                <textarea
                  rows={2}
                  value={stageForm.tpo_remarks}
                  onChange={(e) => setStageForm({ ...stageForm, tpo_remarks: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingApp(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold cursor-pointer"
                >
                  Save &amp; Notify Student
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

/* ===================== ADMIN STUDENT ROSTER ===================== */

export const AdminStudents: React.FC<{
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}> = ({ onNotify }) => {
  const [students, setStudents] = useState<User[]>([]);
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<User | null>(null);
  const [form, setForm] = useState({
    cgpa: '8.0',
    active_backlogs: '0',
    is_verified: true,
    placement_status: 'Unplaced',
    placed_company: '',
    placed_ctc: '0',
  });

  const loadStudents = async () => {
    const res = await api.get<{ students: User[] }>('/api/admin/students');
    setStudents(res.students);
  };

  useEffect(() => {
    loadStudents();
  }, []);

  const openEdit = (s: User) => {
    setEditing(s);
    setForm({
      cgpa: String(s.cgpa),
      active_backlogs: String(s.active_backlogs),
      is_verified: s.is_verified,
      placement_status: s.placement_status,
      placed_company: s.placed_company || '',
      placed_ctc: String(s.placed_ctc || 0),
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    try {
      await api.patch(`/api/admin/students/${editing.id}`, {
        cgpa: Number(form.cgpa),
        active_backlogs: Number(form.active_backlogs),
        is_verified: form.is_verified,
        placement_status: form.placement_status,
        placed_company: form.placed_company,
        placed_ctc: Number(form.placed_ctc),
      });
      onNotify(`Verified & updated ${editing.college_id}.`, 'success');
      setEditing(null);
      await loadStudents();
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Update failed', 'error');
    }
  };

  const filtered = students.filter((s) => {
    const q = query.toLowerCase();
    return (
      s.college_id.toLowerCase().includes(q) ||
      s.full_name.toLowerCase().includes(q) ||
      s.department.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center gap-3">
        <Search className="w-4 h-4 text-slate-400" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search student by College ID, Name, or Branch..."
          className="flex-1 text-sm focus:outline-none"
        />
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <th className="py-3.5 px-4">Student</th>
              <th className="py-3.5 px-4">Branch</th>
              <th className="py-3.5 px-4">CGPA / Backlogs</th>
              <th className="py-3.5 px-4">Verification</th>
              <th className="py-3.5 px-4">Placement Status</th>
              <th className="py-3.5 px-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {filtered.map((s) => (
              <tr key={s.id} className="hover:bg-slate-50/70">
                <td className="py-3.5 px-4">
                  <p className="font-semibold text-slate-900">{s.full_name}</p>
                  <p className="font-mono text-xs text-slate-500">{s.college_id}</p>
                </td>
                <td className="py-3.5 px-4 text-xs font-semibold text-slate-700">
                  {s.department} ({s.batch_year})
                </td>
                <td className="py-3.5 px-4 text-xs tabular-nums">
                  <strong>{s.cgpa.toFixed(2)}</strong> CGPA • {s.active_backlogs} active backlogs
                </td>
                <td className="py-3.5 px-4">
                  {s.is_verified ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Verified
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-xs font-semibold">
                      Pending
                    </span>
                  )}
                </td>
                <td className="py-3.5 px-4 text-xs">
                  <span className="font-semibold text-slate-800">{s.placement_status}</span>
                  {s.placed_company && <span className="text-slate-500"> ({s.placed_company})</span>}
                </td>
                <td className="py-3.5 px-4 text-right">
                  <button
                    onClick={() => openEdit(s)}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-semibold cursor-pointer"
                  >
                    Verify / Edit
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-backdrop-fade">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 p-6 animate-modal-pop">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display font-bold text-lg text-slate-900">
                Verify {editing.full_name} ({editing.college_id})
              </h3>
              <button onClick={() => setEditing(null)} className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Verified CGPA</label>
                  <input
                    type="number"
                    step="0.01"
                    value={form.cgpa}
                    onChange={(e) => setForm({ ...form, cgpa: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Active Backlogs</label>
                  <input
                    type="number"
                    min="0"
                    value={form.active_backlogs}
                    onChange={(e) => setForm({ ...form, active_backlogs: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Placement Status</label>
                <select
                  value={form.placement_status}
                  onChange={(e) => setForm({ ...form, placement_status: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  <option>Unplaced</option>
                  <option>Placed</option>
                  <option>Dream Placed</option>
                  <option>Opted Out</option>
                </select>
              </div>

              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.is_verified}
                  onChange={(e) => setForm({ ...form, is_verified: e.target.checked })}
                />
                Mark Academic Transcript as TPO Verified
              </label>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold cursor-pointer"
                >
                  Save Record
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

/* ===================== ADMIN NOTICES & SECURITY AUDIT LOGS ===================== */

export const AdminNoticesAndLogs: React.FC<{
  announcements: Announcement[];
  onRefreshAnnouncements: () => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}> = ({ announcements, onRefreshAnnouncements, onNotify }) => {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState('Drive Alert');
  const [targetBranch, setTargetBranch] = useState('ALL');

  const loadLogs = async () => {
    const res = await api.get<{ logs: AuditLog[] }>('/api/admin/audit-logs');
    setLogs(res.logs);
  };

  useEffect(() => {
    loadLogs();
  }, []);

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/api/announcements', {
        title,
        content,
        category,
        target_branch: targetBranch,
        is_pinned: category === 'Urgent',
      });
      setTitle('');
      setContent('');
      onNotify('Announcement published to student portal.', 'success');
      await onRefreshAnnouncements();
      await loadLogs();
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Failed to publish', 'error');
    }
  };

  const handleDeleteNotice = async (id: number) => {
    await api.del(`/api/announcements/${id}`);
    await onRefreshAnnouncements();
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div className="space-y-5">
        <form onSubmit={handlePublish} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3.5">
          <div className="flex items-center gap-2">
            <Megaphone className="w-5 h-5 text-blue-600" />
            <h3 className="font-display font-bold text-base text-slate-900">Broadcast T&amp;P Notice</h3>
          </div>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Notice headline..."
            className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
          />
          <div className="grid grid-cols-2 gap-3">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
            >
              <option>Drive Alert</option>
              <option>Schedule</option>
              <option>Policy</option>
              <option>Urgent</option>
            </select>
            <input
              type="text"
              value={targetBranch}
              onChange={(e) => setTargetBranch(e.target.value)}
              placeholder="Target branch (ALL or CSE, IT)"
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <textarea
            rows={3}
            required
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Full circular details..."
            className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
          >
            Publish Notice
          </button>
        </form>

        <div className="space-y-3">
          {announcements.map((a) => (
            <div key={a.id} className="bg-white rounded-xl border border-slate-200 p-4 flex justify-between gap-3">
              <div>
                <span className="text-[10px] font-bold uppercase text-blue-600">{a.category}</span>
                <h4 className="font-semibold text-sm text-slate-900">{a.title}</h4>
                <p className="text-xs text-slate-600 mt-1">{a.content}</p>
              </div>
              <button
                onClick={() => handleDeleteNotice(a.id)}
                className="text-slate-400 hover:text-rose-600 p-1 h-fit cursor-pointer"
                title="Delete notice"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Security Audit Log */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 h-fit">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-emerald-600" />
            <h3 className="font-display font-bold text-base text-slate-900">Security &amp; Action Audit Log</h3>
          </div>
          <span className="text-xs text-slate-400">Latest 100 events</span>
        </div>

        <div className="divide-y divide-slate-100 max-h-[560px] overflow-y-auto">
          {logs.map((log) => (
            <div key={log.id} className="py-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-mono font-bold text-slate-800">{log.action}</span>
                <span className="text-slate-400 tabular-nums">{formatDateTime(log.created_at)}</span>
              </div>
              <p className="text-slate-600 mt-0.5">{log.details}</p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Actor: {log.college_id || 'Anonymous'} • IP: {log.ip_address}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

/* ===================== ADMIN EMAIL / HTTPS & SMTP SETTINGS ===================== */

const EMAIL_PRESETS = [
  { id: 'brevo_api', label: 'Brevo HTTPS API (Render Free)', host: 'api.brevo.com', port: 443, secure: true },
  { id: 'gmail_https', label: 'Gmail HTTPS Bridge (Apps Script)', host: '', port: 443, secure: true },
  { id: 'resend_api', label: 'Resend HTTPS API', host: 'api.resend.com', port: 443, secure: true },
  { id: 'gmail', label: 'Gmail SMTP (Local / VPS)', host: 'smtp.gmail.com', port: 587, secure: false },
  { id: 'custom', label: 'Custom SMTP', host: '', port: 587, secure: false },
];

const APPS_SCRIPT_CODE = `function doPost(e) {
  var d = JSON.parse(e.postData.contents);
  MailApp.sendEmail({ to: d.to, subject: d.subject, body: d.text, htmlBody: d.html, name: d.fromName || 'CampusHire' });
  return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(ContentService.MimeType.JSON);
}`;

export const AdminEmailSettings: React.FC<{
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}> = ({ onNotify }) => {
  const [status, setStatus] = useState<{
    configured: boolean;
    mode: string;
    host: string | null;
    fromEmail: string | null;
    source: string | null;
    isRenderHosted?: boolean;
  } | null>(null);
  const [hasSavedPassword, setHasSavedPassword] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    provider: 'brevo_api',
    host: 'api.brevo.com',
    port: 443,
    secure: true,
    smtp_user: '',
    smtp_pass: '',
    from_name: 'CampusHire T&P Cell',
    from_email: '',
    test_email: '',
  });

  const loadConfig = async () => {
    try {
      const res = await api.get<{
        status: any;
        settings: {
          enabled: boolean;
          provider: string;
          host: string;
          port: number;
          secure: boolean;
          smtp_user: string;
          has_password: boolean;
          from_name: string;
          from_email: string;
        };
      }>('/api/admin/smtp');
      setStatus(res.status);
      setHasSavedPassword(res.settings.has_password);
      setForm((prev) => ({
        ...prev,
        provider: res.settings.enabled ? res.settings.provider : res.status?.isRenderHosted ? 'brevo_api' : res.settings.provider || 'brevo_api',
        host: res.settings.enabled ? res.settings.host : res.status?.isRenderHosted ? 'api.brevo.com' : res.settings.host || 'api.brevo.com',
        port: res.settings.port || 443,
        secure: Boolean(res.settings.secure),
        smtp_user: res.settings.smtp_user || '',
        from_name: res.settings.from_name || 'CampusHire T&P Cell',
        from_email: res.settings.from_email || '',
      }));
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Failed loading email settings', 'error');
    }
  };

  useEffect(() => {
    loadConfig();
  }, []);

  const applyPreset = (id: string) => {
    const p = EMAIL_PRESETS.find((x) => x.id === id);
    if (!p) return;
    setForm((prev) => ({
      ...prev,
      provider: p.id,
      host: p.id === 'gmail_https' ? (prev.host.startsWith('https://') ? prev.host : '') : p.host || prev.host,
      port: p.port,
      secure: p.secure,
    }));
  };

  const isApiKeyProvider = form.provider === 'brevo_api' || form.provider === 'resend_api';
  const isBridgeProvider = form.provider === 'gmail_https';
  const isSmtpProvider = !isApiKeyProvider && !isBridgeProvider;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.put<{ message: string; status: any }>('/api/admin/smtp', form);
      setStatus(res.status);
      setForm((prev) => ({ ...prev, smtp_pass: '' }));
      setHasSavedPassword(true);
      onNotify(res.message, 'success');
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Email verification failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDisable = async () => {
    try {
      const res = await api.del<{ message: string; status: any }>('/api/admin/smtp');
      setStatus(res.status);
      onNotify(res.message, 'success');
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Failed disabling email config', 'error');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 card-elevated space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <Mail className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display font-bold text-lg text-slate-900">
                Real Email Delivery (HTTPS API &amp; SMTP)
              </h3>
              <p className="text-xs text-slate-500">
                Deliver real OTP verification &amp; password reset emails directly to students&apos; real inboxes.
              </p>
            </div>
          </div>
          <span
            className={`px-3 py-1 rounded-full text-xs font-semibold shrink-0 ${
              status?.configured
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : 'bg-amber-50 text-amber-700 border border-amber-200'
            }`}
          >
            {status?.configured ? `Active: ${status.host}` : 'Not Configured Yet'}
          </span>
        </div>

        <div className="p-3.5 rounded-xl bg-indigo-50 border border-indigo-200 text-xs text-indigo-950 leading-relaxed">
          <strong>Important for Render Free Hosting:</strong> Render&apos;s free tier blocks outbound SMTP ports (465 &amp; 587).
          Choose <strong>Brevo HTTPS API</strong> (free 300 emails/day) or <strong>Gmail HTTPS Bridge</strong> (uses your own Gmail over port 443) so emails work reliably on Render!
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-2">Delivery Method</label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {EMAIL_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => applyPreset(p.id)}
                className={`px-3 py-2 rounded-xl text-xs font-semibold border transition text-left cursor-pointer ${
                  form.provider === p.id
                    ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          {isBridgeProvider && (
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Google Apps Script Web App URL *
              </label>
              <input
                type="url"
                required
                value={form.host}
                onChange={(e) => setForm({ ...form, host: e.target.value })}
                placeholder="https://script.google.com/macros/s/.../exec"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          )}

          {isSmtpProvider && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">SMTP Host *</label>
                  <input
                    type="text"
                    required
                    value={form.host}
                    onChange={(e) => setForm({ ...form, host: e.target.value })}
                    placeholder="smtp.gmail.com"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Port *</label>
                  <input
                    type="number"
                    required
                    value={form.port}
                    onChange={(e) => setForm({ ...form, port: Number(e.target.value) })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  SMTP Email / Username *
                </label>
                <input
                  type="text"
                  required
                  value={form.smtp_user}
                  onChange={(e) => setForm({ ...form, smtp_user: e.target.value })}
                  placeholder="your-email@gmail.com"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </>
          )}

          {!isBridgeProvider && (
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                {isApiKeyProvider
                  ? `${form.provider === 'brevo_api' ? 'Brevo' : 'Resend'} API Key`
                  : 'SMTP Password / App Password'}{' '}
                {hasSavedPassword ? '(leave blank to keep saved)' : '*'}
              </label>
              <input
                type="password"
                required={!hasSavedPassword}
                value={form.smtp_pass}
                onChange={(e) => setForm({ ...form, smtp_pass: e.target.value })}
                placeholder={
                  form.provider === 'brevo_api'
                    ? 'xkeysib-...'
                    : form.provider === 'resend_api'
                    ? 're_...'
                    : '16-char Gmail App Password'
                }
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Sender Display Name</label>
              <input
                type="text"
                value={form.from_name}
                onChange={(e) => setForm({ ...form, from_name: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                {isApiKeyProvider ? 'Verified Sender Email *' : 'From Email (optional)'}
              </label>
              <input
                type="email"
                required={isApiKeyProvider}
                value={form.from_email}
                onChange={(e) => setForm({ ...form, from_email: e.target.value })}
                placeholder="your-verified-email@gmail.com"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>

          <div className="p-4 rounded-xl bg-blue-50/60 border border-blue-200">
            <label className="block text-xs font-semibold text-blue-950 mb-1">
              Send Live Test Email To (Recommended)
            </label>
            <input
              type="email"
              value={form.test_email}
              onChange={(e) => setForm({ ...form, test_email: e.target.value })}
              placeholder="Enter your real Gmail/email to receive an instant test email"
              className="w-full px-3.5 py-2 rounded-xl border border-blue-200 bg-white text-sm"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            {status?.configured && status.source === 'db' ? (
              <button
                type="button"
                onClick={handleDisable}
                className="px-4 py-2 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-semibold cursor-pointer"
              >
                Disable Database Mailer
              </button>
            ) : (
              <span className="text-xs text-slate-400">
                API keys &amp; passwords are encrypted at rest with AES-256-GCM.
              </span>
            )}
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 disabled:opacity-60 text-white text-sm font-semibold flex items-center gap-2 shadow-md shadow-blue-600/20 btn-press cursor-pointer"
            >
              <Send className="w-4 h-4" />
              {saving ? 'Verifying & Sending...' : 'Verify, Save & Test Real Email'}
            </button>
          </div>
        </form>
      </div>

      {/* Dynamic Setup Guide */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 h-fit space-y-4 card-elevated">
        {form.provider === 'brevo_api' ? (
          <>
            <h3 className="font-display font-bold text-base text-slate-900">
              Brevo Free HTTPS Setup (Works on Render Free)
            </h3>
            <ol className="space-y-3 text-xs text-slate-600 list-decimal list-inside leading-relaxed">
              <li>
                Create a free account on <strong>brevo.com</strong> (300 emails/day free, no credit card).
              </li>
              <li>
                Go to <strong>SMTP &amp; API → API Keys</strong> and generate an API key (<code className="text-slate-800">xkeysib-...</code>).
              </li>
              <li>
                Enter the Gmail/email you signed up with in <em>Verified Sender Email</em>.
              </li>
              <li>
                Enter your email in <em>Send Live Test Email To</em> and click <strong>Verify, Save &amp; Test Real Email</strong>.
              </li>
            </ol>
          </>
        ) : form.provider === 'gmail_https' ? (
          <>
            <h3 className="font-display font-bold text-base text-slate-900">
              Send From Your Gmail on Render Free
            </h3>
            <ol className="space-y-2.5 text-xs text-slate-600 list-decimal list-inside leading-relaxed">
              <li>Open <strong>script.google.com</strong> → <strong>New Project</strong>.</li>
              <li>Paste this 4-line script &amp; click <strong>Deploy → New deployment → Web app</strong> (Execute as: <em>Me</em>, Who has access: <em>Anyone</em>):</li>
            </ol>
            <pre className="p-3 rounded-xl bg-slate-900 text-slate-100 text-[10px] overflow-x-auto leading-relaxed">
              {APPS_SCRIPT_CODE}
            </pre>
            <p className="text-xs text-slate-600">
              3. Paste the generated <code className="text-slate-800">https://script.google.com/macros/s/.../exec</code> URL on the left and test!
            </p>
          </>
        ) : (
          <>
            <h3 className="font-display font-bold text-base text-slate-900">
              Gmail App Password Setup (Local / VPS)
            </h3>
            <ol className="space-y-3 text-xs text-slate-600 list-decimal list-inside leading-relaxed">
              <li>
                Enable <strong>2-Step Verification</strong> on your Google Account (<code className="text-slate-800">myaccount.google.com/security</code>).
              </li>
              <li>
                Create an <strong>App password</strong> named <em>CampusHire</em> and paste the 16-char code.
              </li>
              <li>
                Note: For Render Free cloud hosting, switch to <strong>Brevo HTTPS API</strong> or <strong>Gmail HTTPS Bridge</strong> above because Render Free blocks SMTP ports 465/587.
              </li>
            </ol>
          </>
        )}
      </div>
    </div>
  );
};
