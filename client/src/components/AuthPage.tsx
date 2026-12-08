import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  Inbox,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import { api } from '../api';
import { User } from '../types';
import { CreatorBadge } from './CreatorBadge';
import { LocalWebmailModal, OtpInputBoxes } from './OtpWidgets';

interface AuthPageProps {
  onSuccess: (user: User) => void;
}

const DEMO_ACCOUNTS = [
  { id: '22CS101', pass: 'Campus@2026', label: 'Aarav (CSE • 8.75 CGPA)', role: 'Student' },
  { id: '22EC104', pass: 'Campus@2026', label: 'Priya (ECE • 7.45 CGPA)', role: 'Student' },
  { id: '22CS118', pass: 'Campus@2026', label: 'Rohan (1 Backlog • Placed)', role: 'Policy Test' },
  { id: 'TPO-ADMIN', pass: 'Admin@2026', label: 'Dr. Meera (T&P Officer)', role: 'Admin' },
];

export const AuthPage: React.FC<AuthPageProps> = ({ onSuccess }) => {
  const [mode, setMode] = useState<'login' | 'register' | 'forgot' | 'verify-reg'>('login');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [mailboxOpen, setMailboxOpen] = useState(false);
  const [mailerStatus, setMailerStatus] = useState<{
    configured: boolean;
    host: string | null;
    localMailboxAvailable?: boolean;
  }>({
    configured: false,
    host: null,
    localMailboxAvailable: false,
  });

  useEffect(() => {
    api
      .get<{ configured: boolean; host: string | null; localMailboxAvailable?: boolean }>('/api/auth/mailer-status')
      .then((res) =>
        setMailerStatus({
          configured: res.configured,
          host: res.host,
          localMailboxAvailable: res.localMailboxAvailable,
        })
      )
      .catch(() => {});
  }, []);

  // Login state
  const [collegeId, setCollegeId] = useState('');
  const [password, setPassword] = useState('');

  // Forgot password state
  const [forgotStep, setForgotStep] = useState<1 | 2>(1);
  const [forgotIdentifier, setForgotIdentifier] = useState('');
  const [forgotOtp, setForgotOtp] = useState('');
  const [resetPasswordVal, setResetPasswordVal] = useState('');
  const [resetConfirmVal, setResetConfirmVal] = useState('');

  // Post-registration email verification state
  const [pendingUser, setPendingUser] = useState<User | null>(null);
  const [regOtp, setRegOtp] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);

  // Register state
  const [regForm, setRegForm] = useState({
    college_id: '',
    full_name: '',
    email: '',
    phone: '',
    department: 'CSE',
    batch_year: 2027,
    cgpa: '8.20',
    tenth_pct: '88.0',
    twelfth_pct: '85.0',
    active_backlogs: '0',
    history_backlogs: '0',
    password: '',
  });

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setTimeout(() => setResendCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [resendCooldown]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setLoading(true);
    try {
      const data = await api.post<{ user: User }>('/api/auth/login', {
        college_id: collegeId,
        password,
      });
      onSuccess(data.user);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setLoading(true);
    try {
      const data = await api.post<{ user: User }>('/api/auth/register', {
        ...regForm,
        batch_year: Number(regForm.batch_year),
        cgpa: Number(regForm.cgpa),
        tenth_pct: Number(regForm.tenth_pct),
        twelfth_pct: Number(regForm.twelfth_pct),
        active_backlogs: Number(regForm.active_backlogs),
        history_backlogs: Number(regForm.history_backlogs),
      });
      setPendingUser(data.user);
      setRegOtp('');
      setResendCooldown(30);
      setSuccessMsg(`A 6-digit verification OTP was sent to ${data.user.email}.`);
      setMode('verify-reg');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyRegistrationEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingUser) return;
    setError('');
    setLoading(true);
    try {
      const res = await api.post<{ user: User }>('/api/auth/verify-email', { otp: regOtp });
      onSuccess(res.user);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Invalid verification OTP');
    } finally {
      setLoading(false);
    }
  };

  const handleResendRegOtp = async () => {
    setError('');
    try {
      const res = await api.post<{ message: string }>('/api/auth/send-verification-otp');
      setResendCooldown(30);
      setSuccessMsg(res.message);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not resend OTP');
    }
  };

  const handleForgotSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setLoading(true);
    try {
      const res = await api.post<{ message: string }>('/api/auth/forgot-password', {
        identifier: forgotIdentifier,
      });
      setSuccessMsg(res.message);
      setForgotOtp('');
      setForgotStep(2);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Request failed');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (resetPasswordVal !== resetConfirmVal) {
      setError('New password and confirmation do not match.');
      return;
    }
    setLoading(true);
    try {
      const res = await api.post<{ message: string }>('/api/auth/reset-password', {
        identifier: forgotIdentifier,
        otp: forgotOtp,
        new_password: resetPasswordVal,
      });
      setMode('login');
      setForgotStep(1);
      setCollegeId(forgotIdentifier.includes('@') ? '' : forgotIdentifier.toUpperCase());
      setPassword('');
      setResetPasswordVal('');
      setResetConfirmVal('');
      setSuccessMsg(res.message);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Password reset failed');
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = (id: string, pass: string) => {
    setMode('login');
    setError('');
    setSuccessMsg('');
    setCollegeId(id);
    setPassword(pass);
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col lg:flex-row">
      {/* Left Brand Showcase */}
      <div className="lg:w-1/2 relative overflow-hidden bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white p-8 lg:p-14 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-slate-800">
        <div className="absolute -top-24 -left-24 w-96 h-96 bg-blue-600/25 rounded-full blur-3xl pointer-events-none animate-float-orb" />
        <div className="absolute -bottom-24 -right-24 w-96 h-96 bg-indigo-500/25 rounded-full blur-3xl pointer-events-none animate-float-orb-reverse" />

        <div className="relative z-10 animate-fade-up">
          <div className="flex items-center gap-3 mb-10">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-blue-600/35">
              <GraduationCap className="w-6 h-6 text-white" />
            </div>
            <div>
              <span className="font-display text-xl font-bold tracking-tight block leading-none">
                CampusHire
              </span>
              <span className="text-xs text-blue-300 font-medium tracking-wider uppercase">
                Training &amp; Placement Cell
              </span>
            </div>
          </div>

          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/15 border border-blue-400/25 text-blue-200 text-xs font-medium mb-6">
            <Sparkles className="w-3.5 h-3.5 text-blue-400 animate-pulse" />
            2026–27 Campus Recruitment Cycle Active
          </div>

          <h1 className="font-display text-3xl lg:text-5xl font-extrabold tracking-tight leading-tight mb-5">
            Your Gateway to <span className="text-blue-400">Campus Careers</span> &amp; Verified Drives.
          </h1>
          <p className="text-slate-300 text-base lg:text-lg max-w-xl leading-relaxed">
            Explore visiting recruiters, verify real-time academic eligibility, track interview rounds,
            and submit verified applications securely with your College ID &amp; Email OTP.
          </p>
        </div>

        <div className="relative z-10 mt-10 grid grid-cols-1 sm:grid-cols-2 gap-4 animate-fade-up" style={{ animationDelay: '90ms' }}>
          <div className="p-4 rounded-xl bg-white/5 border border-white/10 backdrop-blur-sm hover:bg-white/10 transition duration-300">
            <ShieldCheck className="w-5 h-5 text-emerald-400 mb-2" />
            <h3 className="font-semibold text-sm text-white">Email OTP &amp; Scrypt Security</h3>
            <p className="text-xs text-slate-400 mt-1">
              Verified institute email OTPs, HttpOnly sessions, &amp; tamper-proof eligibility checks.
            </p>
          </div>
          <div className="p-4 rounded-xl bg-white/5 border border-white/10 backdrop-blur-sm hover:bg-white/10 transition duration-300">
            <Building2 className="w-5 h-5 text-blue-400 mb-2" />
            <h3 className="font-semibold text-sm text-white">Live Drive Intelligence</h3>
            <p className="text-xs text-slate-400 mt-1">
              CTC breakdowns, bond terms, branch cutoffs, PPT venues, &amp; multi-round pipeline tracking.
            </p>
          </div>
          <div className="p-4 rounded-xl bg-white/5 border border-white/10 backdrop-blur-sm hover:bg-white/10 transition duration-300">
            <CheckCircle2 className="w-5 h-5 text-indigo-400 mb-2" />
            <h3 className="font-semibold text-sm text-white">Instant Eligibility Audit</h3>
            <p className="text-xs text-slate-400 mt-1">
              See exact criterion-by-criterion qualification status before applying to any drive.
            </p>
          </div>
          <div className="p-4 rounded-xl bg-white/5 border border-white/10 backdrop-blur-sm hover:bg-white/10 transition duration-300">
            <Award className="w-5 h-5 text-amber-400 mb-2" />
            <h3 className="font-semibold text-sm text-white">Verified Resume Vault</h3>
            <p className="text-xs text-slate-400 mt-1">
              Strict PDF validation with direct T&amp;P recruiter shortlist export &amp; round scheduling.
            </p>
          </div>
        </div>

        <div className="relative z-10 mt-8 pt-5 border-t border-white/10">
          <CreatorBadge variant="dark" />
        </div>
      </div>

      {/* Right Auth Card */}
      <div className="lg:w-1/2 bg-slate-50 flex items-center justify-center p-6 sm:p-10">
        <div
          key={mode}
          className="w-full max-w-md bg-white rounded-2xl shadow-xl shadow-slate-200/80 border border-slate-200/90 p-7 sm:p-8 animate-fade-up"
        >
          {(mode === 'login' || mode === 'register') && (
            <div className="flex bg-slate-100 p-1 rounded-xl mb-6">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                  setSuccessMsg('');
                }}
                className={`flex-1 py-2 text-sm font-semibold rounded-lg transition-all cursor-pointer ${
                  mode === 'login'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                College ID Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError('');
                  setSuccessMsg('');
                }}
                className={`flex-1 py-2 text-sm font-semibold rounded-lg transition-all cursor-pointer ${
                  mode === 'register'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Student Register
              </button>
            </div>
          )}

          {error && (
            <div className="mb-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-medium animate-fade-up">
              {error}
            </div>
          )}

          {successMsg && (
            <div className="mb-5 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-medium animate-fade-up">
              {successMsg}
            </div>
          )}

          {mode === 'login' && (
            <>
              <div className="mb-6">
                <h2 className="font-display text-2xl font-bold text-slate-900">Welcome back</h2>
                <p className="text-sm text-slate-500 mt-1">
                  Enter your official College Roll ID and password to access the placement portal.
                </p>
              </div>

              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                    College ID / Roll Number
                  </label>
                  <input
                    type="text"
                    required
                    value={collegeId}
                    onChange={(e) => setCollegeId(e.target.value.toUpperCase())}
                    placeholder="e.g. 22CS101 or TPO-ADMIN"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 uppercase transition"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setMode('forgot');
                        setForgotStep(1);
                        setError('');
                        setSuccessMsg('');
                      }}
                      className="text-xs font-semibold text-blue-600 hover:text-blue-700 hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                      aria-label="Toggle password visibility"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-md shadow-blue-600/25 btn-press cursor-pointer"
                >
                  <Lock className="w-4 h-4" />
                  {loading ? 'Authenticating...' : 'Sign In Securely'}
                </button>
              </form>

              <div className="mt-7 pt-6 border-t border-slate-200">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
                  Quick Demo Accounts (Click to Autofill)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {DEMO_ACCOUNTS.map((acc) => (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => fillDemo(acc.id, acc.pass)}
                      className="text-left p-2.5 rounded-xl border border-slate-200 hover:border-blue-400 hover:bg-blue-50/50 hover:-translate-y-0.5 transition-all duration-200 cursor-pointer"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs font-bold text-slate-900">{acc.id}</span>
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                          {acc.role}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5 truncate">{acc.label}</p>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {mode === 'register' && (
            <>
              <div className="mb-4">
                <h2 className="font-display text-xl font-bold text-slate-900">Student Activation</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Register with your Roll ID &amp; college email (verified via 6-digit Email OTP).
                </p>
              </div>

              <form onSubmit={handleRegister} className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">College ID *</label>
                    <input
                      type="text"
                      required
                      value={regForm.college_id}
                      onChange={(e) => setRegForm({ ...regForm, college_id: e.target.value.toUpperCase() })}
                      placeholder="22CS150"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm uppercase"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Department *</label>
                    <select
                      value={regForm.department}
                      onChange={(e) => setRegForm({ ...regForm, department: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                    >
                      {['CSE', 'IT', 'AI&DS', 'ECE', 'EEE', 'MECH', 'CIVIL'].map((d) => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={regForm.full_name}
                    onChange={(e) => setRegForm({ ...regForm, full_name: e.target.value })}
                    placeholder="Siddharth Joshi"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">College Email *</label>
                    <input
                      type="email"
                      required
                      value={regForm.email}
                      onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                      placeholder="id@college.edu"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Phone</label>
                    <input
                      type="text"
                      value={regForm.phone}
                      onChange={(e) => setRegForm({ ...regForm, phone: e.target.value })}
                      placeholder="+91 98..."
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Batch</label>
                    <input
                      type="number"
                      value={regForm.batch_year}
                      onChange={(e) => setRegForm({ ...regForm, batch_year: Number(e.target.value) })}
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">CGPA *</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      max="10"
                      required
                      value={regForm.cgpa}
                      onChange={(e) => setRegForm({ ...regForm, cgpa: e.target.value })}
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">10th % *</label>
                    <input
                      type="number"
                      step="0.1"
                      required
                      value={regForm.tenth_pct}
                      onChange={(e) => setRegForm({ ...regForm, tenth_pct: e.target.value })}
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">12th % *</label>
                    <input
                      type="number"
                      step="0.1"
                      required
                      value={regForm.twelfth_pct}
                      onChange={(e) => setRegForm({ ...regForm, twelfth_pct: e.target.value })}
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Active Backlogs</label>
                    <input
                      type="number"
                      min="0"
                      value={regForm.active_backlogs}
                      onChange={(e) => setRegForm({ ...regForm, active_backlogs: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Password *</label>
                    <input
                      type="password"
                      required
                      value={regForm.password}
                      onChange={(e) => setRegForm({ ...regForm, password: e.target.value })}
                      placeholder="Min 8 chars, letter+num"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-md shadow-indigo-600/20 btn-press cursor-pointer mt-2"
                >
                  <UserPlus className="w-4 h-4" />
                  {loading ? 'Creating Account...' : 'Create Account & Send Email OTP'}
                </button>
              </form>
            </>
          )}

          {mode === 'verify-reg' && pendingUser && (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                  <Mail className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="font-display text-xl font-bold text-slate-900">Verify College Email</h2>
                  <p className="text-xs text-slate-500">{pendingUser.email}</p>
                </div>
              </div>

              <form onSubmit={handleVerifyRegistrationEmail} className="space-y-4">
                <OtpInputBoxes value={regOtp} onChange={setRegOtp} disabled={loading} />

                <div className="flex items-center justify-between text-xs">
                  <button
                    type="button"
                    disabled={resendCooldown > 0}
                    onClick={handleResendRegOtp}
                    className="font-semibold text-blue-600 hover:underline disabled:text-slate-400 cursor-pointer"
                  >
                    {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend OTP'}
                  </button>
                  {mailerStatus.configured ? (
                    <span className="text-[11px] font-semibold text-emerald-700">
                      Sent via {mailerStatus.host}
                    </span>
                  ) : mailerStatus.localMailboxAvailable ? (
                    <button
                      type="button"
                      onClick={() => setMailboxOpen(true)}
                      className="font-semibold text-indigo-600 hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <Inbox className="w-3.5 h-3.5" />
                      Local Preview Inbox
                    </button>
                  ) : (
                    <span className="text-[11px] font-medium text-amber-700">
                      Configure in TPO-ADMIN → Email
                    </span>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={loading || regOtp.length < 6}
                  className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-semibold btn-press cursor-pointer"
                >
                  {loading ? 'Verifying...' : 'Verify & Enter Portal'}
                </button>

                <button
                  type="button"
                  onClick={() => onSuccess(pendingUser)}
                  className="w-full py-2 text-xs font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  Skip for now (verify later inside portal)
                </button>
              </form>
            </div>
          )}

          {mode === 'forgot' && (
            <div className="space-y-4">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                  setSuccessMsg('');
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to Sign In
              </button>

              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <KeyRound className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-display text-xl font-bold text-slate-900">Forgot Password</h2>
                  <p className="text-xs text-slate-500">
                    {forgotStep === 1
                      ? 'Receive a 6-digit recovery OTP on your registered college email.'
                      : 'Enter the 6-digit OTP and set a strong new password.'}
                  </p>
                </div>
              </div>

              {forgotStep === 1 ? (
                <form onSubmit={handleForgotSendOtp} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                      College ID or Registered Email
                    </label>
                    <input
                      type="text"
                      required
                      value={forgotIdentifier}
                      onChange={(e) => setForgotIdentifier(e.target.value)}
                      placeholder="e.g. 22CS101 or aarav.22cs101@college.edu"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-semibold btn-press cursor-pointer"
                  >
                    {loading ? 'Sending OTP...' : 'Send Password Reset OTP'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleForgotResetPassword} className="space-y-4">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-xs font-semibold text-slate-600">6-Digit Email OTP</label>
                      {mailerStatus.configured ? (
                        <span className="text-[11px] font-semibold text-emerald-700">
                          Sent to your real email ({mailerStatus.host})
                        </span>
                      ) : mailerStatus.localMailboxAvailable ? (
                        <button
                          type="button"
                          onClick={() => setMailboxOpen(true)}
                          className="text-xs font-semibold text-indigo-600 hover:underline flex items-center gap-1 cursor-pointer"
                        >
                          <Inbox className="w-3.5 h-3.5" />
                          Local Preview Inbox
                        </button>
                      ) : (
                        <span className="text-[11px] font-medium text-amber-700">
                          Configure in TPO-ADMIN → Email
                        </span>
                      )}
                    </div>
                    <OtpInputBoxes value={forgotOtp} onChange={setForgotOtp} disabled={loading} />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      New Password (min 8 chars, letter + digit)
                    </label>
                    <input
                      type="password"
                      required
                      value={resetPasswordVal}
                      onChange={(e) => setResetPasswordVal(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Confirm New Password
                    </label>
                    <input
                      type="password"
                      required
                      value={resetConfirmVal}
                      onChange={(e) => setResetConfirmVal(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>

                  <div className="flex gap-2.5">
                    <button
                      type="button"
                      onClick={() => setForgotStep(1)}
                      className="px-4 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer"
                    >
                      Change ID
                    </button>
                    <button
                      type="submit"
                      disabled={loading || forgotOtp.length < 6}
                      className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-semibold btn-press cursor-pointer"
                    >
                      {loading ? 'Resetting...' : 'Reset Password'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      </div>

      <LocalWebmailModal
        open={mailboxOpen}
        onClose={() => setMailboxOpen(false)}
        filterEmail={
          mode === 'verify-reg'
            ? pendingUser?.email
            : forgotIdentifier.includes('@')
            ? forgotIdentifier
            : undefined
        }
        onPickOtp={(code) => {
          if (mode === 'verify-reg') setRegOtp(code);
          if (mode === 'forgot') setForgotOtp(code);
        }}
      />
    </div>
  );
};
