export type UserRole = 'student' | 'tpo_admin';

export interface User {
  id: number;
  college_id: string;
  role: UserRole;
  full_name: string;
  email: string;
  phone: string;
  department: string;
  batch_year: number;
  cgpa: number;
  tenth_pct: number;
  twelfth_pct: number;
  active_backlogs: number;
  history_backlogs: number;
  skills: string[];
  bio: string;
  linkedin_url: string;
  github_url: string;
  portfolio_url: string;
  resume_filename: string;
  resume_original_name: string;
  resume_uploaded_at: string;
  is_verified: boolean;
  email_verified: boolean;
  placement_status: 'Unplaced' | 'Placed' | 'Dream Placed' | 'Opted Out';
  placed_company: string;
  placed_ctc: number;
}

export interface EligibilityCheck {
  key: string;
  label: string;
  required: string;
  actual: string;
  passed: boolean;
}

export interface EligibilityResult {
  eligible: boolean;
  checks: EligibilityCheck[];
  failedReasons: string[];
}

export interface Application {
  id: number;
  drive_id: number;
  student_id: number;
  status:
    | 'Applied'
    | 'Shortlisted'
    | 'Online Assessment'
    | 'Technical Interview'
    | 'HR Round'
    | 'Selected'
    | 'Rejected'
    | 'Withdrawn';
  cover_note: string;
  resume_snapshot_name: string;
  current_round: string;
  next_round_datetime: string;
  next_round_venue: string;
  tpo_remarks: string;
  applied_at: string;
  updated_at: string;
  // Joined fields
  company_name?: string;
  company_logo_color?: string;
  role_title?: string;
  job_type?: string;
  tier?: string;
  ctc_lpa?: number;
  location?: string;
  work_mode?: string;
  drive_date?: string;
  application_deadline?: string;
  selection_rounds?: string[];
  drive_status?: string;
}

export interface Drive {
  id: number;
  company_name: string;
  company_logo_color: string;
  company_website: string;
  industry: string;
  role_title: string;
  job_type: 'Full-Time' | 'Intern + PPO' | 'Summer Internship';
  tier: 'Super Dream' | 'Dream' | 'Core' | 'Standard';
  ctc_lpa: number;
  ctc_breakdown: string;
  stipend_monthly: number;
  location: string;
  work_mode: 'On-site' | 'Hybrid' | 'Remote';
  openings: number;
  bond_months: number;
  bond_details: string;
  description: string;
  responsibilities: string[];
  skills_required: string[];
  selection_rounds: string[];
  min_cgpa: number;
  min_tenth: number;
  min_twelfth: number;
  max_active_backlogs: number;
  allow_backlog_history: boolean;
  allowed_branches: string[];
  eligible_batch: number;
  allow_already_placed: boolean;
  ppt_datetime: string;
  ppt_venue: string;
  drive_date: string;
  application_deadline: string;
  status: 'Open' | 'Upcoming' | 'Closed';
  applicant_count: number;
  my_application: Application | null;
  eligibility: EligibilityResult | null;
}

export interface Announcement {
  id: number;
  title: string;
  content: string;
  category: 'Drive Alert' | 'Schedule' | 'Policy' | 'Urgent';
  target_branch: string;
  is_pinned: number;
  created_by_name: string;
  created_at: string;
}

export interface NotificationItem {
  id: number;
  user_id: number;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning';
  link_tab: string;
  is_read: number;
  created_at: string;
}

export interface AuditLog {
  id: number;
  user_id: number | null;
  college_id: string | null;
  action: string;
  details: string;
  ip_address: string;
  created_at: string;
}

export interface ApplicantRecord extends Application {
  college_id: string;
  full_name: string;
  email: string;
  phone: string;
  department: string;
  batch_year: number;
  cgpa: number;
  tenth_pct: number;
  twelfth_pct: number;
  active_backlogs: number;
  placement_status: string;
  resume_original_name: string;
  has_resume: boolean;
  skills: string[];
  is_verified: boolean;
}

export interface MailOutboxItem {
  id: number;
  to_email: string;
  subject: string;
  body_text: string;
  body_html: string;
  purpose: string;
  created_at: string;
}
