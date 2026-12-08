import fs from 'node:fs';
import path from 'node:path';
import { hashPassword } from './security.js';
import { UPLOADS_DIR } from './db.js';

function createMinimalResumePdf(studentName, collegeId, department, cgpa) {
  const safeText = (str) => String(str).replace(/[()\\]/g, '');
  const lines = [
    `${safeText(studentName)} - ${safeText(collegeId)}`,
    `Department: ${safeText(department)} | Batch 2027 | CGPA: ${cgpa}`,
    `Verified Academic Resume - CampusHire Placement Cell`,
    `Technical Skills: Data Structures, Algorithms, Full-Stack Web, Databases`,
    `Projects: Campus Distributed Task Scheduler, Cloud Analytics Dashboard`,
    `Education: B.Tech in ${safeText(department)}, Institute of Engineering & Technology`,
  ];

  const streamContent = [
    'BT',
    '/F1 16 Tf',
    '50 750 Td',
    `(${lines[0]}) Tj`,
    '/F1 11 Tf',
    '0 -26 Td',
    `(${lines[1]}) Tj`,
    '0 -22 Td',
    `(${lines[2]}) Tj`,
    '0 -26 Td',
    `(${lines[3]}) Tj`,
    '0 -20 Td',
    `(${lines[4]}) Tj`,
    '0 -20 Td',
    `(${lines[5]}) Tj`,
    'ET',
  ].join('\n');

  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj',
    `4 0 obj\n<< /Length ${Buffer.byteLength(streamContent, 'utf8')} >>\nstream\n${streamContent}\nendstream\nendobj`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj + '\n';
  }
  const xrefOffset = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(pdf, 'utf8');
}

export async function seedDatabaseIfEmpty(db) {
  const countRow = await db.get('SELECT COUNT(*) AS count FROM users');
  if (Number(countRow?.count || 0) > 0) return;

  fs.mkdirSync(UPLOADS_DIR, { recursive: true });

  const futureDate = (daysAhead, hour = 18, min = 0) => {
    const d = new Date();
    d.setDate(d.getDate() + daysAhead);
    d.setHours(hour, min, 0, 0);
    return d.toISOString();
  };

  const pastDate = (daysAgo) => {
    const d = new Date();
    d.setDate(d.getDate() - daysAgo);
    return d.toISOString();
  };

  const studentPassHash = hashPassword('Campus@2026');
  const adminPassHash = hashPassword('Admin@2026');

  const insertUserSql = `
    INSERT INTO users (
      college_id, password_hash, role, full_name, email, phone, department, batch_year,
      cgpa, tenth_pct, twelfth_pct, active_backlogs, history_backlogs, skills_json, bio,
      linkedin_url, github_url, portfolio_url, resume_filename, resume_original_name,
      resume_uploaded_at, is_verified, email_verified, placement_status, placed_company, placed_ctc
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;

  const saveSampleResume = async (userId, collegeId, name, dept, cgpa, originalName) => {
    const filename = `seed_${collegeId.toLowerCase()}.pdf`;
    const buf = createMinimalResumePdf(name, collegeId, dept, cgpa);
    try {
      fs.writeFileSync(path.join(UPLOADS_DIR, filename), buf);
    } catch { /* ignore on read-only fs */ }
    await db.run(
      `INSERT INTO resume_files (user_id, filename, mime_type, file_data)
       VALUES (?, ?, 'application/pdf', ?)
       ON CONFLICT(user_id) DO UPDATE SET filename = excluded.filename, file_data = excluded.file_data`,
      [userId, originalName, buf]
    );
  };

  const aaravId = (
    await db.run(insertUserSql, [
      '22CS101', studentPassHash, 'student', 'Aarav Sharma', 'aarav.22cs101@college.edu',
      '+91 98765 43210', 'CSE', 2027, 8.75, 94.2, 91.6, 0, 0,
      JSON.stringify(['TypeScript', 'React', 'Node.js', 'Python', 'PostgreSQL', 'Docker', 'DSA']),
      'Final-year Computer Science undergraduate passionate about distributed backend systems and full-stack product engineering.',
      'https://linkedin.com/in/aarav-sharma-cs', 'https://github.com/aarav-sharma', 'https://aarav.dev',
      'seed_22cs101.pdf', 'Aarav_Sharma_Resume_2027.pdf', new Date().toISOString(), 1, 1, 'Unplaced', '', 0,
    ])
  ).lastInsertRowid;
  await saveSampleResume(aaravId, '22CS101', 'Aarav Sharma', 'CSE', 8.75, 'Aarav_Sharma_Resume_2027.pdf');

  const priyaId = (
    await db.run(insertUserSql, [
      '22EC104', studentPassHash, 'student', 'Priya Nair', 'priya.22ec104@college.edu',
      '+91 98220 11456', 'ECE', 2027, 7.45, 88.0, 84.5, 0, 0,
      JSON.stringify(['Embedded C', 'Verilog', 'VLSI', 'MATLAB', 'Python', 'RTOS']),
      'Electronics & Communication student focusing on RTL design, low-power embedded firmware, and signal processing.',
      'https://linkedin.com/in/priya-nair-ece', 'https://github.com/priya-nair', '',
      'seed_22ec104.pdf', 'Priya_Nair_ECE_CV.pdf', new Date().toISOString(), 1, 1, 'Unplaced', '', 0,
    ])
  ).lastInsertRowid;
  await saveSampleResume(priyaId, '22EC104', 'Priya Nair', 'ECE', 7.45, 'Priya_Nair_ECE_CV.pdf');

  const rohanId = (
    await db.run(insertUserSql, [
      '22CS118', studentPassHash, 'student', 'Rohan Kulkarni', 'rohan.22cs118@college.edu',
      '+91 97654 22110', 'CSE', 2027, 6.8, 79.0, 74.0, 1, 2,
      JSON.stringify(['Java', 'Spring Boot', 'MySQL', 'HTML/CSS', 'Git']),
      'Backend Java developer interested in enterprise microservices and cloud infrastructure.',
      'https://linkedin.com/in/rohan-kulkarni', 'https://github.com/rohan-k', '',
      'seed_22cs118.pdf', 'Rohan_Kulkarni_CV.pdf', new Date().toISOString(), 1, 1, 'Placed', 'Infosys', 6.5,
    ])
  ).lastInsertRowid;
  await saveSampleResume(rohanId, '22CS118', 'Rohan Kulkarni', 'CSE', 6.8, 'Rohan_Kulkarni_CV.pdf');

  const ananyaId = (
    await db.run(insertUserSql, [
      '22AI109', studentPassHash, 'student', 'Ananya Verma', 'ananya.22ai109@college.edu',
      '+91 99100 55432', 'AI&DS', 2027, 9.15, 96.0, 95.0, 0, 0,
      JSON.stringify(['Python', 'PyTorch', 'LLMs', 'SQL', 'FastAPI', 'Kubernetes', 'C++']),
      'AI & Data Science honors student researching applied machine learning and scalable inference pipelines.',
      'https://linkedin.com/in/ananya-verma-ai', 'https://github.com/ananya-verma', '',
      'seed_22ai109.pdf', 'Ananya_Verma_ML_Resume.pdf', new Date().toISOString(), 1, 1, 'Unplaced', '', 0,
    ])
  ).lastInsertRowid;
  await saveSampleResume(ananyaId, '22AI109', 'Ananya Verma', 'AI&DS', 9.15, 'Ananya_Verma_ML_Resume.pdf');

  const vikramId = (
    await db.run(insertUserSql, [
      '22ME112', studentPassHash, 'student', 'Vikram Patel', 'vikram.22me112@college.edu',
      '+91 98980 77665', 'MECH', 2027, 7.9, 85.0, 82.0, 0, 1,
      JSON.stringify(['AutoCAD', 'SolidWorks', 'ANSYS', 'Six Sigma', 'Python']),
      'Mechanical Engineering student with industrial automation internship experience and CAD modeling expertise.',
      'https://linkedin.com/in/vikram-patel-mech', '', '',
      'seed_22me112.pdf', 'Vikram_Patel_MECH.pdf', new Date().toISOString(), 1, 1, 'Unplaced', '', 0,
    ])
  ).lastInsertRowid;
  await saveSampleResume(vikramId, '22ME112', 'Vikram Patel', 'MECH', 7.9, 'Vikram_Patel_MECH.pdf');

  const adminId = (
    await db.run(insertUserSql, [
      'TPO-ADMIN', adminPassHash, 'tpo_admin', 'Dr. Meera Deshmukh', 'tpo@college.edu',
      '+91 20 2550 7100', 'T&P Cell', 2027, 0, 0, 0, 0, 0,
      JSON.stringify(['Campus Recruitment', 'Corporate Relations']),
      'Dean & Chief Training and Placement Officer overseeing campus drives, corporate partnerships, and student readiness.',
      '', '', '', '', '', '', 1, 1, 'Opted Out', '', 0,
    ])
  ).lastInsertRowid;

  const insertDriveSql = `
    INSERT INTO drives (
      company_name, company_logo_color, company_website, industry, role_title,
      job_type, tier, ctc_lpa, ctc_breakdown, stipend_monthly, location, work_mode,
      openings, bond_months, bond_details, description, responsibilities_json,
      skills_required_json, selection_rounds_json, min_cgpa, min_tenth, min_twelfth,
      max_active_backlogs, allow_backlog_history, allowed_branches_json, eligible_batch,
      allow_already_placed, ppt_datetime, ppt_venue, drive_date, application_deadline,
      status, created_by
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;

  const googleId = (
    await db.run(insertDriveSql, [
      'Google India', '#2563eb', 'https://careers.google.com', 'Cloud & Search Technology',
      'Software Engineer, University Graduate', 'Full-Time', 'Super Dream',
      32.5, 'Base ₹19.5L + Sign-on ₹3L + RSUs ₹10L/yr', 0, 'Bengaluru / Hyderabad', 'Hybrid',
      12, 0, 'No service bond',
      'Join Google Core Engineering teams building next-generation cloud infrastructure, distributed storage, and AI-assisted developer tooling used by billions worldwide.',
      JSON.stringify([
        'Design, develop, test, deploy, and maintain scalable backend & full-stack services.',
        'Collaborate with cross-functional product, SRE, and ML engineering teams.',
        'Participate in code reviews, architecture design docs, and performance optimization.',
      ]),
      JSON.stringify(['DSA', 'C++ / Java / Python / Go', 'System Design', 'Distributed Systems', 'SQL']),
      JSON.stringify(['Resume Screening', 'Online Coding Assessment (90 mins)', 'Technical Interview 1 (DSA)', 'Technical Interview 2 (Design & Coding)', 'Googliness & Leadership Round']),
      8.0, 80.0, 80.0, 0, 0, JSON.stringify(['CSE', 'IT', 'AI&DS', 'ECE']), 2027, 0,
      futureDate(3, 17, 0), 'Main Auditorium + Live Stream', futureDate(9, 9, 30), futureDate(6, 23, 59),
      'Open', adminId,
    ])
  ).lastInsertRowid;

  await db.run(insertDriveSql, [
    'Microsoft', '#0ea5e9', 'https://careers.microsoft.com', 'Enterprise Cloud & AI',
    'Software Engineering Intern (PPO Track)', 'Intern + PPO', 'Super Dream',
    28.0, 'Stipend ₹1,25,000/mo • PPO CTC ₹28L+', 125000, 'Hyderabad', 'Hybrid',
    18, 0, 'No bond; PPO based on internship review',
    '6-month engineering internship with Azure & Copilot Platform teams. Top performers receive direct Pre-Placement Offers for SDE-1 roles upon graduation.',
    JSON.stringify([
      'Build resilient microservices and telemetry pipelines on Microsoft Azure.',
      'Write clean, well-tested production code in C#, TypeScript, or Python.',
      'Deliver a high-impact capstone engineering project with your mentor.',
    ]),
    JSON.stringify(['Algorithms', 'TypeScript / C# / Java', 'Cloud Fundamentals', 'REST APIs']),
    JSON.stringify(['Shortlist', 'Codility Online Test', '2 Technical Interviews', 'AA / Hiring Manager Round']),
    7.5, 75.0, 75.0, 0, 1, JSON.stringify(['CSE', 'IT', 'AI&DS']), 2027, 0,
    futureDate(4, 16, 0), 'Seminar Hall B', futureDate(11, 10, 0), futureDate(7, 23, 59),
    'Open', adminId,
  ]);

  const razorpayId = (
    await db.run(insertDriveSql, [
      'Razorpay', '#4f46e5', 'https://razorpay.com/jobs', 'FinTech & Payments',
      'Backend Software Engineer - I', 'Full-Time', 'Dream',
      21.0, 'Base ₹16.0L + Variable ₹2.0L + ESOPs ₹3.0L', 0, 'Bengaluru', 'Hybrid',
      10, 0, 'No service bond',
      'Architect high-throughput payment gateways, ledger systems, and real-time fraud detection APIs processing millions of transactions daily.',
      JSON.stringify([
        'Develop low-latency payment processing APIs with 99.99% availability.',
        'Optimize database schemas, caching strategies, and message queues.',
        'Ensure strict financial security and PCI-DSS compliance.',
      ]),
      JSON.stringify(['Node.js / Go / Java', 'PostgreSQL', 'Redis', 'Kafka', 'Microservices']),
      JSON.stringify(['Resume Shortlist', 'HackerRank OA', 'Machine Coding Round', 'System & DB Design Interview', 'Culture Fit']),
      7.0, 70.0, 70.0, 0, 1, JSON.stringify(['CSE', 'IT', 'ECE', 'AI&DS']), 2027, 0,
      futureDate(2, 18, 0), 'T&P Virtual Meet Room', futureDate(8, 10, 0), futureDate(5, 23, 59),
      'Open', adminId,
    ])
  ).lastInsertRowid;

  const tiId = (
    await db.run(insertDriveSql, [
      'Texas Instruments', '#dc2626', 'https://careers.ti.com', 'Semiconductors & Embedded',
      'Analog & Embedded Systems Engineer', 'Full-Time', 'Core',
      18.5, 'Base ₹14.5L + Joining Bonus ₹2L + Benefits ₹2L', 0, 'Bengaluru', 'On-site',
      8, 0, 'No service bond',
      'Work on cutting-edge automotive microcontrollers, mixed-signal SoCs, and low-power embedded firmware with TI India R&D.',
      JSON.stringify([
        'Design and verify RTL blocks and embedded C/RTOS firmware drivers.',
        'Perform silicon bring-up, lab validation, and power profiling.',
        'Collaborate with global semiconductor architecture teams.',
      ]),
      JSON.stringify(['Embedded C', 'Verilog / SystemVerilog', 'Digital Electronics', 'RTOS', 'Microcontrollers']),
      JSON.stringify(['Technical Aptitude + Core Test', 'Technical Panel 1 (Core ECE)', 'Technical Panel 2', 'HR Interview']),
      7.2, 75.0, 75.0, 0, 0, JSON.stringify(['ECE', 'EEE']), 2027, 0,
      futureDate(5, 15, 30), 'ECE Block Auditorium', futureDate(12, 9, 0), futureDate(8, 23, 59),
      'Open', adminId,
    ])
  ).lastInsertRowid;

  const deloitteId = (
    await db.run(insertDriveSql, [
      'Deloitte USI', '#16a34a', 'https://www2.deloitte.com', 'Consulting & Enterprise Tech',
      'Analyst - Technology & Transformation', 'Full-Time', 'Dream',
      11.2, 'Fixed ₹9.6L + Performance Bonus ₹1.6L', 0, 'Hyderabad / Pune', 'Hybrid',
      30, 0, 'No service bond',
      'Deliver cloud modernization, enterprise ERP, cybersecurity, and data engineering solutions for Fortune 500 global clients.',
      JSON.stringify([
        'Build full-stack enterprise applications and cloud data pipelines.',
        'Work directly with global engineering leads in agile delivery pods.',
        'Analyze client workflows and translate requirements into scalable architectures.',
      ]),
      JSON.stringify(['SQL', 'Python / Java / JavaScript', 'Cloud Basics', 'Communication']),
      JSON.stringify(['Versant & Aptitude Test', 'Group Discussion / Case Jam', 'Technical + Behavioral Interview']),
      6.5, 65.0, 65.0, 0, 1, JSON.stringify(['ALL']), 2027, 0,
      futureDate(1, 16, 30), 'Central Auditorium', futureDate(7, 9, 0), futureDate(4, 23, 59),
      'Open', adminId,
    ])
  ).lastInsertRowid;

  await db.run(insertDriveSql, [
    'Larsen & Toubro (L&T)', '#d97706', 'https://www.larsentoubro.com', 'Core Engineering & Infrastructure',
    'Graduate Engineer Trainee (GET)', 'Full-Time', 'Core',
    9.5, 'CTC ₹9.5L (incl. site & relocation allowances)', 0, 'Mumbai / Chennai / Vadodara', 'On-site',
    22, 24, '24-month training & service agreement (₹2L)',
    'Lead large-scale industrial automation, smart infrastructure, and heavy engineering design projects across L&T divisions.',
    JSON.stringify([
      'Execute CAD modeling, structural/thermal analysis, and plant automation.',
      'Coordinate vendor quality audits and commissioning schedules.',
      'Complete 12-month rotational engineering leadership program.',
    ]),
    JSON.stringify(['AutoCAD', 'SolidWorks', 'ANSYS', 'Project Management', 'Core Engineering']),
    JSON.stringify(['L&T Online Engineering Test', 'Technical Panel Interview', 'HR & Medical Fitness']),
    6.5, 65.0, 65.0, 0, 1, JSON.stringify(['MECH', 'CIVIL', 'EEE']), 2027, 0,
    futureDate(6, 11, 0), 'Mechanical Seminar Hall', futureDate(14, 9, 0), futureDate(10, 23, 59),
    'Open', adminId,
  ]);

  await db.run(insertDriveSql, [
    'Atlassian', '#1d4ed8', 'https://www.atlassian.com/company/careers', 'Developer Collaboration SaaS',
    'Associate Software Engineer', 'Full-Time', 'Super Dream',
    42.0, 'Base ₹22L + Bonus ₹4L + RSU ₹16L/yr', 0, 'Bengaluru', 'Remote',
    6, 0, 'No service bond',
    'Join Jira & Confluence engineering teams to build high-craft collaborative software for 300,000+ global teams.',
    JSON.stringify([
      'Build highly reliable distributed microservices and React UI features.',
      'Champion code quality, automated testing, and developer experience.',
    ]),
    JSON.stringify(['Java / Kotlin / TypeScript', 'Data Structures', 'System Design', 'React']),
    JSON.stringify(['HackerRank Coding Assessment', 'Karat Technical Screen', 'Code Design Interview', 'Values Interview']),
    8.5, 85.0, 85.0, 0, 0, JSON.stringify(['CSE', 'IT', 'AI&DS']), 2027, 0,
    futureDate(13, 17, 0), 'Virtual Pre-Placement Talk', futureDate(18, 9, 30), futureDate(16, 23, 59),
    'Upcoming', adminId,
  ]);

  const infosysId = (
    await db.run(insertDriveSql, [
      'Infosys', '#0284c7', 'https://www.infosys.com/careers', 'IT Services & Digital',
      'Specialist Programmer / Systems Engineer', 'Full-Time', 'Standard',
      6.5, 'Base ₹6.5L + Training Stipend', 0, 'Pune / Mysuru', 'On-site',
      65, 12, '12-month initial training agreement',
      'Campus mass-hiring drive for digital transformation, cloud migration, and enterprise software delivery.',
      JSON.stringify([
        'Develop and maintain enterprise web applications and APIs.',
        'Complete Infosys Mysuru Global Education Center boot camp.',
      ]),
      JSON.stringify(['Java / Python', 'SQL', 'OOP', 'Web Fundamentals']),
      JSON.stringify(['InfyTQ Online Test', 'Technical + HR Interview']),
      6.0, 60.0, 60.0, 1, 1, JSON.stringify(['ALL']), 2027, 1,
      pastDate(18), 'Main Auditorium', pastDate(12), pastDate(14),
      'Closed', adminId,
    ])
  ).lastInsertRowid;

  const insertAppSql = `
    INSERT INTO applications (
      drive_id, student_id, status, cover_note, resume_snapshot_name,
      current_round, next_round_datetime, next_round_venue, tpo_remarks, applied_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;

  await db.run(insertAppSql, [
    razorpayId, aaravId, 'Online Assessment',
    'Built a high-throughput Node.js payment webhook simulator as my semester project; excited to contribute to Razorpay core APIs.',
    'Aarav_Sharma_Resume_2027.pdf', 'HackerRank Online Assessment',
    futureDate(4, 19, 0), 'Online HackerRank Link (Proctored)', 'Shortlisted based on backend projects and 8.75 CGPA.',
    pastDate(1),
  ]);

  await db.run(insertAppSql, [
    deloitteId, aaravId, 'Shortlisted',
    'Strong foundation in SQL, TypeScript, and agile full-stack delivery.',
    'Aarav_Sharma_Resume_2027.pdf', 'Group Discussion / Case Jam',
    futureDate(7, 10, 30), 'Placement Block Room 204', 'Academic verification cleared.',
    pastDate(2),
  ]);

  await db.run(insertAppSql, [
    googleId, ananyaId, 'Shortlisted',
    'Published ML inference optimization project and solved 500+ algorithmic challenges.',
    'Ananya_Verma_ML_Resume.pdf', 'Online Coding Assessment (90 mins)',
    futureDate(9, 10, 0), 'Central Computer Lab 1', 'Top CGPA shortlist.',
    pastDate(1),
  ]);

  await db.run(insertAppSql, [
    tiId, priyaId, 'Technical Interview',
    'Completed summer project in Verilog UART controller and STM32 RTOS firmware.',
    'Priya_Nair_ECE_CV.pdf', 'Technical Panel 1 (Core ECE)',
    futureDate(12, 11, 0), 'ECE Seminar Room 3', 'Scored 88% in Core TI test.',
    pastDate(2),
  ]);

  await db.run(insertAppSql, [
    infosysId, rohanId, 'Selected',
    'Interested in Java Spring Boot enterprise engineering.',
    'Rohan_Kulkarni_CV.pdf', 'Offer Extended',
    '', 'T&P Cell Offer Desk', 'Congratulations! Offer letter issued by Infosys HR.',
    pastDate(15),
  ]);

  const insertNoticeSql = `
    INSERT INTO announcements (title, content, category, target_branch, is_pinned, created_by_name)
    VALUES (?, ?, ?, ?, ?, ?)
  `;
  await db.run(insertNoticeSql, [
    'Google India & Microsoft Campus Drives Open — Strict Deadlines',
    'Eligible 2027 batch students must ensure their latest verified PDF resume is uploaded before applying. No late entries will be entertained by the corporate HR teams once the portal closes.',
    'Urgent', 'ALL', 1, 'Dr. Meera Deshmukh',
  ]);
  await db.run(insertNoticeSql, [
    'Razorpay Online Assessment Instructions',
    'Shortlisted candidates for Razorpay Backend Engineer-I must log into HackerRank 15 minutes prior with college ID card and webcam enabled. Use of external AI tools is strictly prohibited.',
    'Schedule', 'CSE, IT, ECE, AI&DS', 1, 'T&P Coordinator',
  ]);
  await db.run(insertNoticeSql, [
    'One-Student One-Job & Super Dream Upgrade Policy (2026-27)',
    'Students holding a Standard/Core offer (< 10 LPA) remain eligible to appear for Super Dream drives (≥ 25 LPA) as a one-time upgrade opportunity.',
    'Policy', 'ALL', 0, 'Dr. Meera Deshmukh',
  ]);
  await db.run(insertNoticeSql, [
    'Texas Instruments Core ECE Pre-Placement Talk',
    'All registered ECE and EEE students must attend the mandatory TI Technical Briefing at ECE Block Auditorium in formal dress code.',
    'Drive Alert', 'ECE, EEE', 0, 'T&P Coordinator',
  ]);

  const insertNotifSql = `
    INSERT INTO notifications (user_id, title, message, type, link_tab, is_read)
    VALUES (?, ?, ?, ?, ?, ?)
  `;
  await db.run(insertNotifSql, [
    aaravId, 'Razorpay OA Scheduled',
    'You advanced to Online Assessment for Razorpay (Backend Software Engineer - I). Check schedule details.',
    'success', 'applications', 0,
  ]);
  await db.run(insertNotifSql, [
    aaravId, 'New Super Dream Drive: Google India',
    'You meet all eligibility criteria for Google India (32.5 LPA). Deadline closes in 6 days.',
    'info', 'drives', 0,
  ]);
  await db.run(insertNotifSql, [
    priyaId, 'TI Technical Interview Scheduled',
    'Congratulations! You cleared Texas Instruments Core Test and are scheduled for Technical Panel 1.',
    'success', 'applications', 0,
  ]);
  await db.run(insertNotifSql, [
    vikramId, 'New Core Drive: Larsen & Toubro',
    'L&T Graduate Engineer Trainee (9.5 LPA) is now open for MECH, CIVIL, and EEE.',
    'info', 'drives', 0,
  ]);

  const insertAuditSql = `
    INSERT INTO audit_logs (user_id, college_id, action, details, ip_address)
    VALUES (?, ?, ?, ?, ?)
  `;
  await db.run(insertAuditSql, [adminId, 'TPO-ADMIN', 'SYSTEM_INIT', 'Initialized 2026-27 Campus Placement Cycle & verified student roster', '127.0.0.1']);
  await db.run(insertAuditSql, [adminId, 'TPO-ADMIN', 'DRIVE_PUBLISHED', 'Published Google India (Super Dream - 32.5 LPA) campus drive', '127.0.0.1']);
  await db.run(insertAuditSql, [aaravId, '22CS101', 'APPLICATION_SUBMITTED', 'Applied to Razorpay - Backend Software Engineer - I', '127.0.0.1']);
}
