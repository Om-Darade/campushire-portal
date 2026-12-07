import React from 'react';
import { CheckCircle2, Clock, XCircle } from 'lucide-react';

export const TierBadge: React.FC<{ tier: string }> = ({ tier }) => {
  const styles: Record<string, string> = {
    'Super Dream': 'bg-violet-50 text-violet-700 border-violet-200',
    Dream: 'bg-blue-50 text-blue-700 border-blue-200',
    Core: 'bg-amber-50 text-amber-700 border-amber-200',
    Standard: 'bg-slate-100 text-slate-700 border-slate-200',
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
        styles[tier] || styles.Standard
      }`}
    >
      {tier}
    </span>
  );
};

export const AppStatusBadge: React.FC<{ status: string }> = ({ status }) => {
  const styles: Record<string, string> = {
    Applied: 'bg-sky-50 text-sky-700 border-sky-200',
    Shortlisted: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    'Online Assessment': 'bg-amber-50 text-amber-700 border-amber-200',
    'Technical Interview': 'bg-purple-50 text-purple-700 border-purple-200',
    'HR Round': 'bg-teal-50 text-teal-700 border-teal-200',
    Selected: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Rejected: 'bg-rose-50 text-rose-700 border-rose-200',
    Withdrawn: 'bg-slate-100 text-slate-600 border-slate-200',
  };
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
        styles[status] || styles.Applied
      }`}
    >
      {status === 'Selected' && <CheckCircle2 className="w-3 h-3" />}
      {status === 'Rejected' && <XCircle className="w-3 h-3" />}
      {['Online Assessment', 'Technical Interview', 'HR Round'].includes(status) && (
        <Clock className="w-3 h-3" />
      )}
      {status}
    </span>
  );
};

export const DriveStatusBadge: React.FC<{ status: string }> = ({ status }) => {
  const styles: Record<string, string> = {
    Open: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Upcoming: 'bg-amber-50 text-amber-700 border-amber-200',
    Closed: 'bg-slate-100 text-slate-600 border-slate-200',
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
        styles[status] || styles.Closed
      }`}
    >
      {status === 'Open' && (
        <span className="relative flex h-2 w-2">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
          <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
        </span>
      )}
      {status}
    </span>
  );
};
