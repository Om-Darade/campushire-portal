import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Inbox,
  Mail,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { api, formatDateTime } from '../api';
import { MailOutboxItem, User } from '../types';

/* ===================== 6-DIGIT SEGMENTED OTP INPUT ===================== */

export const OtpInputBoxes: React.FC<{
  value: string;
  onChange: (val: string) => void;
  disabled?: boolean;
}> = ({ value, onChange, disabled }) => {
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length: 6 }, (_, i) => value[i] || '');

  const handleDigitChange = (idx: number, raw: string) => {
    const clean = raw.replace(/\D/g, '');
    if (!clean) {
      const next = digits.map((d, i) => (i === idx ? '' : d)).join('');
      onChange(next);
      return;
    }

    if (clean.length > 1) {
      const pasted = clean.slice(0, 6);
      onChange(pasted);
      const focusIdx = Math.min(5, pasted.length - 1);
      inputRefs.current[focusIdx]?.focus();
      return;
    }

    const arr = [...digits];
    arr[idx] = clean;
    onChange(arr.join(''));
    if (idx < 5) {
      inputRefs.current[idx + 1]?.focus();
    }
  };

  const handleKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[idx] && idx > 0) {
      inputRefs.current[idx - 1]?.focus();
    }
  };

  return (
    <div className="flex items-center justify-between gap-2">
      {digits.map((digit, idx) => (
        <input
          key={idx}
          ref={(el) => {
            inputRefs.current[idx] = el;
          }}
          type="text"
          inputMode="numeric"
          maxLength={6}
          disabled={disabled}
          value={digit}
          onChange={(e) => handleDigitChange(idx, e.target.value)}
          onKeyDown={(e) => handleKeyDown(idx, e)}
          className={`w-11 h-12 sm:w-12 sm:h-13 text-center font-mono text-lg font-bold rounded-xl border transition-all focus:outline-none focus:ring-2 focus:ring-blue-500 ${
            digit
              ? 'border-blue-500 bg-blue-50/50 text-blue-800 shadow-xs scale-[1.02]'
              : 'border-slate-300 bg-white text-slate-900'
          }`}
          aria-label={`OTP digit ${idx + 1}`}
        />
      ))}
    </div>
  );
};

/* ===================== LOCAL CAMPUS WEBMAIL VIEWER MODAL ===================== */

export const LocalWebmailModal: React.FC<{
  open: boolean;
  onClose: () => void;
  filterEmail?: string;
  onPickOtp?: (otp: string) => void;
}> = ({ open, onClose, filterEmail, onPickOtp }) => {
  const [messages, setMessages] = useState<MailOutboxItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  const fetchMail = async () => {
    setLoading(true);
    try {
      const qs = filterEmail ? `?email=${encodeURIComponent(filterEmail)}` : '';
      const res = await api.get<{ messages: MailOutboxItem[] }>(`/api/dev/mailbox${qs}`);
      setMessages(res.messages);
    } catch {
      setMessages([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) fetchMail();
  }, [open, filterEmail]);

  if (!open) return null;

  const extractOtp = (text: string) => {
    const match = text.match(/\b(\d{6})\b/);
    return match ? match[1] : '';
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 animate-backdrop-fade">
      <div className="bg-white rounded-2xl max-w-lg w-full max-h-[82vh] flex flex-col shadow-2xl border border-slate-200 animate-modal-pop">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Inbox className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display font-bold text-base text-slate-900">
                Campus Webmail Inbox
              </h3>
              <p className="text-[11px] text-slate-500">
                Local SMTP preview • Simulated college email delivery
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={fetchMail}
              className="p-2 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              title="Refresh inbox"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-4 overflow-y-auto space-y-3 flex-1 bg-slate-50/70">
          {messages.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              No OTP emails in inbox yet. Request a verification or password reset code first.
            </div>
          ) : (
            messages.map((m) => {
              const code = extractOtp(m.body_text);
              return (
                <div
                  key={m.id}
                  className="p-4 rounded-xl bg-white border border-slate-200 shadow-xs space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700">
                      To: {m.to_email}
                    </span>
                    <span className="text-[10px] text-slate-400">{formatDateTime(m.created_at)}</span>
                  </div>
                  <h4 className="font-semibold text-sm text-slate-900">{m.subject}</h4>
                  <p className="text-xs text-slate-600 whitespace-pre-line leading-relaxed">
                    {m.body_text}
                  </p>
                  {code && (
                    <div className="pt-2 flex items-center justify-between border-t border-slate-100">
                      <span className="font-mono text-sm font-bold text-indigo-700 tracking-widest">
                        OTP: {code}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(code);
                            setCopiedId(m.id);
                            setTimeout(() => setCopiedId(null), 1500);
                          }}
                          className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center gap-1 cursor-pointer"
                        >
                          {copiedId === m.id ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          {copiedId === m.id ? 'Copied' : 'Copy'}
                        </button>
                        {onPickOtp && (
                          <button
                            type="button"
                            onClick={() => {
                              onPickOtp(code);
                              onClose();
                            }}
                            className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
                          >
                            Use OTP
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

/* ===================== EMAIL VERIFICATION MODAL ===================== */

export const EmailVerifyModal: React.FC<{
  open: boolean;
  user: User;
  onClose: () => void;
  onVerified: (user: User) => void;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}> = ({ open, user, onClose, onVerified, onNotify }) => {
  const [otp, setOtp] = useState('');
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [mailboxOpen, setMailboxOpen] = useState(false);
  const [mailerStatus, setMailerStatus] = useState<{ configured: boolean; localMailboxAvailable?: boolean }>({
    configured: false,
    localMailboxAvailable: false,
  });
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!open) return;
    api
      .get<{ configured: boolean; localMailboxAvailable?: boolean }>('/api/auth/mailer-status')
      .then((res) => setMailerStatus(res))
      .catch(() => {});
  }, [open]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  if (!open) return null;

  const handleSendOtp = async () => {
    setErr('');
    setSending(true);
    try {
      const res = await api.post<{ message: string }>('/api/auth/send-verification-otp');
      setCooldown(30);
      onNotify(res.message, 'success');
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : 'Failed to send OTP');
    } finally {
      setSending(false);
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setVerifying(true);
    try {
      const res = await api.post<{ user: User; message: string }>('/api/auth/verify-email', { otp });
      onVerified(res.user);
      onNotify(res.message, 'success');
      onClose();
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : 'Invalid OTP');
    } finally {
      setVerifying(false);
    }
  };

  return (
    <>
      <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 animate-backdrop-fade">
        <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 p-6 animate-modal-pop">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                <Mail className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display font-bold text-lg text-slate-900">Verify College Email</h3>
                <p className="text-xs text-slate-500">{user.email}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <p className="text-xs text-slate-600 mb-4 leading-relaxed">
            Enter the 6-digit verification OTP sent to your institute email to unlock campus drive applications.
          </p>

          {err && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
              {err}
            </div>
          )}

          <form onSubmit={handleVerify} className="space-y-4">
            <OtpInputBoxes value={otp} onChange={setOtp} disabled={verifying} />

            <div className="flex items-center justify-between text-xs">
              <button
                type="button"
                disabled={sending || cooldown > 0}
                onClick={handleSendOtp}
                className="font-semibold text-blue-600 hover:underline disabled:text-slate-400 cursor-pointer"
              >
                {cooldown > 0 ? `Resend OTP in ${cooldown}s` : sending ? 'Sending...' : 'Send / Resend OTP'}
              </button>
              {mailerStatus.configured ? (
                <span className="text-[11px] font-semibold text-emerald-700">
                  Real Email Delivery Active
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
                  Email setup needed in TPO-ADMIN
                </span>
              )}
            </div>

            <button
              type="submit"
              disabled={verifying || otp.length < 6}
              className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-semibold flex items-center justify-center gap-2 btn-press cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              {verifying ? 'Verifying...' : 'Verify Email Address'}
            </button>
          </form>
        </div>
      </div>

      <LocalWebmailModal
        open={mailboxOpen}
        onClose={() => setMailboxOpen(false)}
        filterEmail={user.email}
        onPickOtp={(code) => setOtp(code)}
      />
    </>
  );
};
