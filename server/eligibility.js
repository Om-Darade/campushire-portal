import { safeJsonParse } from './security.js';

/**
 * Evaluates a student's eligibility for a given campus drive with detailed
 * per-criterion check results. Used both for UI display and strict server-side
 * enforcement during job application submission.
 */
export function evaluateEligibility(student, drive) {
  const allowedBranches = safeJsonParse(drive.allowed_branches_json, []);
  const checks = [];

  // 1. Drive Status & Deadline
  const now = new Date();
  const deadline = new Date(drive.application_deadline);
  const isOpen = drive.status === 'Open';
  const beforeDeadline = !Number.isNaN(deadline.getTime()) && deadline > now;
  checks.push({
    key: 'deadline',
    label: 'Drive Open & Deadline',
    required: `${drive.status} (until ${deadline.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })})`,
    actual: isOpen ? (beforeDeadline ? 'Active' : 'Deadline Passed') : drive.status,
    passed: isOpen && beforeDeadline,
  });

  // 2. Graduation Batch
  const batchMatch = Number(student.batch_year) === Number(drive.eligible_batch);
  checks.push({
    key: 'batch',
    label: 'Graduation Batch',
    required: `Batch ${drive.eligible_batch}`,
    actual: `Batch ${student.batch_year}`,
    passed: batchMatch,
  });

  // 3. Branch / Department
  const branchMatch =
    allowedBranches.includes('ALL') || allowedBranches.includes(student.department);
  checks.push({
    key: 'branch',
    label: 'Eligible Branches',
    required: allowedBranches.join(', '),
    actual: student.department,
    passed: branchMatch,
  });

  // 4. CGPA
  const cgpaMatch = Number(student.cgpa) >= Number(drive.min_cgpa);
  checks.push({
    key: 'cgpa',
    label: 'Minimum CGPA',
    required: `≥ ${Number(drive.min_cgpa).toFixed(2)}`,
    actual: Number(student.cgpa).toFixed(2),
    passed: cgpaMatch,
  });

  // 5. 10th & 12th Marks
  const tenthMatch = Number(student.tenth_pct) >= Number(drive.min_tenth);
  checks.push({
    key: 'tenth',
    label: '10th Standard %',
    required: `≥ ${drive.min_tenth}%`,
    actual: `${student.tenth_pct}%`,
    passed: tenthMatch,
  });

  const twelfthMatch = Number(student.twelfth_pct) >= Number(drive.min_twelfth);
  checks.push({
    key: 'twelfth',
    label: '12th / Diploma %',
    required: `≥ ${drive.min_twelfth}%`,
    actual: `${student.twelfth_pct}%`,
    passed: twelfthMatch,
  });

  // 6. Active Backlogs
  const activeBacklogsMatch =
    Number(student.active_backlogs) <= Number(drive.max_active_backlogs);
  checks.push({
    key: 'active_backlogs',
    label: 'Active Backlogs',
    required: `≤ ${drive.max_active_backlogs}`,
    actual: `${student.active_backlogs}`,
    passed: activeBacklogsMatch,
  });

  // 7. History of Backlogs
  const historyMatch =
    Boolean(drive.allow_backlog_history) || Number(student.history_backlogs) === 0;
  checks.push({
    key: 'history_backlogs',
    label: 'Backlog History',
    required: drive.allow_backlog_history ? 'Allowed' : 'No history allowed',
    actual: Number(student.history_backlogs) > 0 ? `${student.history_backlogs} past` : 'Clean record',
    passed: historyMatch,
  });

  // 8. Placement Policy (Already Placed / Tier Upgrade)
  const isAlreadyPlaced =
    student.placement_status === 'Placed' || student.placement_status === 'Dream Placed';
  const placementAllowed =
    student.placement_status !== 'Opted Out' &&
    (!isAlreadyPlaced ||
      Boolean(drive.allow_already_placed) ||
      (student.placement_status === 'Placed' && drive.tier === 'Super Dream'));

  checks.push({
    key: 'placement_policy',
    label: 'Campus Placement Policy',
    required: drive.allow_already_placed
      ? 'Open to all (incl. placed)'
      : 'Unplaced or Super Dream upgrade',
    actual: student.placement_status,
    passed: placementAllowed,
  });

  const failedReasons = checks.filter((c) => !c.passed).map((c) => `${c.label}: needs ${c.required} (yours: ${c.actual})`);
  const eligible = failedReasons.length === 0;

  return {
    eligible,
    checks,
    failedReasons,
  };
}
