import React from 'react';

const LINKEDIN_URL = 'https://www.linkedin.com/in/om-darade-';
const GITHUB_URL = 'https://github.com/Om-Darade';

const LinkedInIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
  </svg>
);

const GitHubIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M12 2A10 10 0 0 0 2 12c0 4.42 2.87 8.17 6.84 9.5.5.08.66-.23.66-.5v-1.69c-2.77.6-3.36-1.34-3.36-1.34-.46-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.6.07-.6 1 .07 1.53 1.03 1.53 1.03.87 1.52 2.34 1.07 2.91.83.09-.65.35-1.09.63-1.34-2.22-.25-4.55-1.11-4.55-4.92 0-1.11.38-2 1.03-2.71-.1-.25-.45-1.29.1-2.64 0 0 .84-.27 2.75 1.02.79-.22 1.65-.33 2.5-.33.85 0 1.71.11 2.5.33 1.91-1.29 2.75-1.02 2.75-1.02.55 1.35.2 2.39.1 2.64.65.71 1.03 1.6 1.03 2.71 0 3.82-2.34 4.66-4.57 4.91.36.31.69.92.69 1.85V21c0 .27.16.59.67.5C19.14 20.16 22 16.42 22 12A10 10 0 0 0 12 2z" />
  </svg>
);

export const CreatorBadge: React.FC<{ variant?: 'dark' | 'light' }> = ({ variant = 'light' }) => {
  const isDark = variant === 'dark';
  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-2 text-xs ${
        isDark ? 'text-slate-300' : 'text-slate-500'
      }`}
    >
      <span>
        Created by <strong className={isDark ? 'text-white' : 'text-slate-800'}>Om Darade</strong>
      </span>
      <div className="flex items-center gap-2">
        <a
          href={LINKEDIN_URL}
          target="_blank"
          rel="noreferrer"
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-medium transition ${
            isDark
              ? 'bg-white/10 hover:bg-blue-500/25 text-blue-200 border border-white/10'
              : 'bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200/80'
          }`}
        >
          <LinkedInIcon className="w-3.5 h-3.5" />
          LinkedIn
        </a>
        <a
          href={GITHUB_URL}
          target="_blank"
          rel="noreferrer"
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-medium transition ${
            isDark
              ? 'bg-white/10 hover:bg-white/20 text-slate-100 border border-white/10'
              : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200'
          }`}
        >
          <GitHubIcon className="w-3.5 h-3.5" />
          GitHub
        </a>
      </div>
    </div>
  );
};
