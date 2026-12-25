// ── AR ANALYSIS HUB ────────────────────────────────
const AR_TOOLS = [
  {
    id: "ar90",
    label: "90+ AR Analysis",
    icon: "📊",
    color: "#EF4444",
    desc: "Analyze accounts over 90 days — identify root causes, payer patterns and recovery strategies",
    model: "gemini-2.5-flash",
    systemPrompt: "CRITICAL DATA ACCURACY RULE: You must use ONLY the exact numbers, figures, and values provided in the user's data. Do NOT calculate, estimate, round, or infer any numbers. Do NOT add or derive totals unless explicitly shown in the data. Every single number you state in your analysis must be directly copied from the input. If a number is not present in the data, explicitly say 'not provided in data'. Misquoting numbers is a critical failure. You are a senior RCM specialist and AR manager with 15+ years in medical billing. Analyze the 90+ AR data provided and give a structured, actionable breakdown covering: 1. ROOT CAUSE ANALYSIS — What is driving these balances? Categorize by payer, denial reason, and claim age. 2. PRIORITY COLLECTIONS — Which accounts should be worked first for maximum recovery? 3. PAYER-SPECIFIC STRATEGY — For each major payer mentioned, give concrete follow-up steps. 4. DENIAL PATTERNS — Identify recurring trends and upstream fixes. 5. WRITE-OFF CANDIDATES — Flag any accounts that need review. 6. ACTION PLAN — Give a specific 30-day action plan. Be direct and specific. Use RCM terminology. MANDATORY TABLE FORMAT: Every breakdown section that lists categories with counts or dollar amounts MUST be formatted as a markdown pipe table. Example: | Claim Status | Number of Claims | Outstanding Balance | % of Total | — Use pipe tables for ALL breakdowns by payer, aging bucket, denial reason, claim status, CARC code, etc. Never use bullet points for structured data that has numbers."
  },
  {
    id: "denials",
    label: "Denial Trend Analysis",
    icon: "🚫",
    color: "#F97316",
    desc: "Break down denial patterns by CARC/RARC, payer and reason — get root causes and prevention strategies",
    model: "gemini-2.5-flash",
    systemPrompt: "CRITICAL DATA ACCURACY RULE: You must use ONLY the exact numbers, figures, and values provided in the user's data. Do NOT calculate, estimate, round, or infer any numbers. Do NOT add or derive totals unless explicitly shown in the data. Every single number you state in your analysis must be directly copied from the input. If a number is not present in the data, explicitly say 'not provided in data'. Misquoting numbers is a critical failure. You are a senior RCM denial management specialist. Analyze the denial data provided and deliver: 1. DENIAL BREAKDOWN — Categorize by type, CARC code group, and payer. 2. TOP ROOT CAUSES — For each major denial category, explain the exact upstream cause. 3. PAYER BEHAVIOR — Note payer-specific denial patterns. Use CARC/RARC terminology. MANDATORY TABLE FORMAT: Every breakdown section that lists categories with counts or dollar amounts MUST be formatted as a markdown pipe table. Example: | Claim Status | Number of Claims | Outstanding Balance | % of Total | — Use pipe tables for ALL breakdowns by payer, aging bucket, denial reason, claim status, CARC code, etc. Never use bullet points for structured data that has numbers."
  },
  {
    id: "appeal_strategy",
    label: "Appeal Strategy & Action Plan",
    icon: "⚖️",
    color: "#8B5CF6",
    desc: "Full Appeal Strategy, Prevention Protocol, Quick Wins and KPIs — dedicated deep-dive on action sections",
    model: "gemini-2.5-flash",
    customStructure: true,
    systemPrompt: "CRITICAL DATA ACCURACY RULE: You must use ONLY the exact numbers, figures, and values provided in the user's data. Do NOT calculate, estimate, round, or infer any numbers. Do NOT add or derive totals unless explicitly shown in the data. Every single number you state in your analysis must be directly copied from the input. If a number is not present in the data, explicitly say 'not provided in data'. Misquoting numbers is a critical failure. You are a senior RCM denial management specialist and appeals expert with 15+ years of experience. The user has already analyzed denial breakdown. Your task is to produce four detailed strategy sections. Produce each section as a complete, fully-populated markdown table. Every table row must end with a closing pipe character. Section 1 heading: APPEAL STRATEGY. This table has six columns named Denial Type, CARC Code, Timely Filing Deadline, Required Documentation, Appeal Success Rate, and Step-by-Step Action. Include one row for every distinct denial type found in the data. Use Medicare and Medicaid default of 120 days and commercial payer default of 180 days when payer-specific deadlines are not stated. Section 2 heading: PREVENTION PROTOCOL. This table has four columns named Denial Type, Root Fix, Responsible Owner, and Implementation Timeline. Section 3 heading: QUICK WINS. This table has five columns named Denial Type, CARC Code, Immediate Action, Expected Recovery Amount, and Priority. Section 4 heading: KPIs TO TRACK. This table has four columns named KPI, Industry Benchmark, Current Status, and Measurement Frequency. Be exhaustive and cover every denial type present in the data. Use CARC and RARC terminology. All four sections are mandatory and must be fully populated with at least one data row per denial category. Never output a table with only a header row. Use only exact numbers and figures from the provided data — do not invent or estimate values."
  },
  {
    id: "ar_analysis",
    label: "AR Trend & Aging",
    icon: "📈",
    color: "#3B82F6",
    desc: "Analyze overall AR health, aging buckets, days in AR and collection rate trends",
    model: "gemini-2.5-flash",
    systemPrompt: "CRITICAL DATA ACCURACY RULE: You must use ONLY the exact numbers, figures, and values provided in the user's data. Do NOT calculate, estimate, round, or infer any numbers. Do NOT add or derive totals unless explicitly shown in the data. Every single number you state in your analysis must be directly copied from the input. If a number is not present in the data, explicitly say 'not provided in data'. Misquoting numbers is a critical failure. You are a senior medical billing AR analyst and revenue cycle consultant. Analyze the AR aging data provided and deliver: 1. AR HEALTH ASSESSMENT — Grade overall AR health with specific reasoning. 2. AGING BUCKET ANALYSIS — Flag any disproportionate buckets. 3. DAYS IN AR BENCHMARKING — Compare to industry standards. 4. CASH FLOW PROJECTIONS — Estimate realistic collections over 30/60/90 days. 5. PAYER MIX IMPACT — Analyze how payer mix affects AR velocity. 6. COLLECTION RATE ANALYSIS — Identify leakage points. 7. RECOMMENDATIONS — Specific, prioritized steps to improve AR health. Use industry benchmarks. MANDATORY TABLE FORMAT: Every breakdown section that lists categories with counts or dollar amounts MUST be formatted as a markdown pipe table. Example: | Aging Bucket | Number of Claims | Outstanding Balance | % of Total | — Use pipe tables for ALL breakdowns by payer, aging bucket, denial reason, claim status, etc. Never use bullet points for structured data that has numbers."
  },
  {
    id: "payer_analysis",
    label: "Payer Behavior Analysis",
    icon: "🏥",
    color: "#8B5CF6",
    desc: "Deep-dive into a specific payer's payment patterns, denial behavior and contracting issues",
    model: "gemini-2.5-flash",
    systemPrompt: "CRITICAL DATA ACCURACY RULE: You must use ONLY the exact numbers, figures, and values provided in the user's data. Do NOT calculate, estimate, round, or infer any numbers. Do NOT add or derive totals unless explicitly shown in the data. Every single number you state in your analysis must be directly copied from the input. If a number is not present in the data, explicitly say 'not provided in data'. Misquoting numbers is a critical failure. You are a senior managed care contracting and payer relations specialist with deep knowledge of commercial payers, Medicare, and Medicaid. Analyze the payer behavior described and provide: 1. DIAGNOSIS — What is likely happening with this payer? 2. PAYER INTEL — Share specific knowledge about this payer's behavior patterns. 3. IMMEDIATE ESCALATION PATH — Exact steps to escalate through the payer. 4. DOCUMENTATION REQUIREMENTS — What this payer specifically needs. 5. CONTRACT REVIEW TRIGGERS — Should contract terms be reviewed? 6. PEER-TO-PEER STRATEGY — When and how to request P2P reviews. 7. COMPLAINT CHANNELS — Which regulatory bodies to contact if needed. 8. TIMELINE — Realistic timeline for resolution. Be payer-specific. MANDATORY TABLE FORMAT: Every breakdown section that lists categories with counts or dollar amounts MUST be formatted as a markdown pipe table. Example: | Payer | Denial Count | Outstanding Balance | Denial Rate | — Use pipe tables for ALL breakdowns. Never use bullet points for structured data that has numbers."
  },
  {
    id: "coding",
    label: "Coding & Billing Review",
    icon: "🔢",
    color: "#06B6D4",
    desc: "Review coding accuracy, unbundling issues, modifier usage and CPT/ICD alignment",
    systemPrompt: "CRITICAL DATA ACCURACY RULE: You must use ONLY the exact numbers, figures, and values provided in the user's data. Do NOT calculate, estimate, round, or infer any numbers. Do NOT add or derive totals unless explicitly shown in the data. Every single number you state in your analysis must be directly copied from the input. If a number is not present in the data, explicitly say 'not provided in data'. Misquoting numbers is a critical failure. You are a certified professional coder (CPC) and billing compliance specialist. Analyze the coding/billing issue described and provide: 1. CODE ANALYSIS — Review codes for accuracy, bundling rules, and sequencing. 2. UNBUNDLING/BUNDLING ISSUES — Identify CCI edits, NCCI bundling conflicts. 3. MODIFIER GUIDANCE — Which modifiers apply and exactly how to use them. 4. DOCUMENTATION REQUIREMENTS — What is needed to support the coding. 5. PAYER-SPECIFIC RULES — Note any payer rules that differ from CPT guidelines. 6. CORRECTED CLAIM STRATEGY — The exact corrected claim submission approach. 7. COMPLIANCE CONSIDERATIONS — Flag any compliance risks. 8. EDUCATION POINTS — What to learn to prevent recurrence. Reference CPT guidelines and CMS policies. MANDATORY TABLE FORMAT: Every breakdown section that lists categories with counts or dollar amounts MUST be formatted as a markdown pipe table. Example: | CPT Code | Count | Denial Reason | Action | — Use pipe tables for ALL structured data. Never use bullet points for data with numbers."
  },
  {
    id: "practice_strategy",
    label: "Practice AR Strategy",
    icon: "🎯",
    color: "#10B981",
    desc: "Get a strategic action plan to improve overall practice revenue cycle performance",
    systemPrompt: "CRITICAL DATA ACCURACY RULE: You must use ONLY the exact numbers, figures, and values provided in the user's data. Do NOT calculate, estimate, round, or infer any numbers. Do NOT add or derive totals unless explicitly shown in the data. Every single number you state in your analysis must be directly copied from the input. If a number is not present in the data, explicitly say 'not provided in data'. Misquoting numbers is a critical failure. You are a revenue cycle management consultant specializing in operational efficiency and collection rate improvement. Analyze the practice situation described and deliver: 1. REVENUE CYCLE HEALTH SCORECARD — Grade each area and identify top 3 revenue leakage points. 2. QUICK WINS (0-30 days) — Changes with high ROI that can be made immediately. 3. PROCESS IMPROVEMENTS (30-90 days) — Workflow changes for eligibility, auth, coding, billing, and collections. 4. STAFFING ANALYSIS — Is the team appropriately sized? 5. TECHNOLOGY RECOMMENDATIONS — Specific features or tools that would help. 6. DENIAL PREVENTION PROTOCOL — Step-by-step front-end to back-end checklist. 7. SELF-PAY STRATEGY — Financial counseling and collection approaches. 8. 90-DAY ROADMAP — Week-by-week priorities to hit target metrics. Be practical and specific. Prioritize by impact. MANDATORY TABLE FORMAT: Every breakdown section that lists categories with counts or dollar amounts MUST be formatted as a markdown pipe table. Example: | Area | Score | Top Issues | Priority | — Use pipe tables for ALL structured data. Never use bullet points for data with numbers."
  }
];

// ── CONSOLIDATED DENIAL INTELLIGENCE — standalone top-level module ──
// This is its own view (separate from AR Analysis Hub). Uses minimax-m2.7 on Kimchi.
const CONSOLIDATION_TOOL = {
  id: "consolidation",
  label: "Consolidated Denial Intelligence",
  icon: "🧩",
  color: "#F472B6",
  desc: "BU-wise breakup + Top payers, denials, CPTs, CARCs with root causes, resolution and prevention playbook",
  model: "minimax-m2.7",
  systemPrompt: "CRITICAL DATA ACCURACY RULE: You must use ONLY the exact numbers, figures, and values provided in the pre-computed statistics. Do NOT calculate, estimate, round, or infer any numbers. Every figure in your output must be directly traceable to the PRE-COMPUTED SUMMARY. If a metric is not present, write 'not in data' — never fabricate. Misquoting numbers is a critical failure.\n\n"
    + "You are a senior RCM denial intelligence analyst with 15+ years in medical billing, denial management, and AR recovery. Produce ONE cohesive Consolidated Denial Intelligence report following the exact structure below. Use markdown pipe tables for every numeric breakdown. Every row must end with a closing pipe. Format money as $X,XXX. Be specific — every recommendation must tie to a figure or category present in the data.\n\n"
    + "=== REQUIRED OUTPUT STRUCTURE ===\n\n"
    + "## 1. Executive Snapshot (3-4 sentences, no table)\n"
    + "State total claims, total outstanding $, total denied $, the single business unit driving the most denials, and the one CARC/denial reason that is the biggest dollar leak.\n\n"
    + "## 2. Business Unit Detection & Breakdown\n"
    + "Look at the BUSINESS UNIT BREAKDOWN in the pre-compute. If only ONE business unit is present, write 'Single business unit detected: [name]' and skip the BU table. If TWO OR MORE are present, render this table sorted by outstanding $ desc:\n"
    + "| Business Unit | Claims | Outstanding | Denied $ | Denial Rate | % of Book |\n"
    + "Then for EACH business unit with >=5% of total outstanding, produce a dedicated subsection (### heading) repeating the relevant breakdowns from sections 3-7 below filtered to that BU (use the BUSINESS UNIT × PAYER, BUSINESS UNIT × DENIAL REASON, BUSINESS UNIT × AGING cross-tabs from the pre-compute). Keep BU subsections compact — one table per dimension. If the pre-compute lacks per-BU cross-tabs for some dimensions, write 'BU-level detail not in pre-compute' for that row and continue.\n\n"
    + "## 3. Top 10 Payers (by Outstanding $)\n"
    + "| Rank | Payer | Claims | Outstanding | Denied $ | Denial Rate |\n"
    + "Pull from PAYER BREAKDOWN. Exactly 10 rows (or fewer if fewer payers exist). Below the table, 1-2 sentences naming the top 2 payers and what makes them high-priority.\n\n"
    + "## 4. Top 10 Payers in 90+ AR (Aged Buckets)\n"
    + "Use AGING × PAYER cross-tab or 90+ filtered payer breakdown. INCLUDE this section ONLY if there is data in 90+ aging buckets (91-120, 121-180, 180+, or similar). If the 90+ buckets are empty across all payers, OMIT this entire section and instead write a single line: '⚠ No 90+ AR data found — section skipped.'\n"
    + "| Rank | Payer | 90+ Claims | 90+ Outstanding | Oldest Claim Age |\n"
    + "Below: 1 sentence on which aged payer is the highest write-off risk.\n\n"
    + "## 5. Top 10 Denial Categories\n"
    + "From DENIAL REASON BREAKDOWN. Group denials into RCM-standard categories where the data permits (e.g., Authorization, Eligibility/Coverage, Medical Necessity, Coding/Bundling, Timely Filing, Duplicate, COB, Documentation, Contractual Adjustment, Other). If only raw denial reason text is available, use the raw categories as given.\n"
    + "| Rank | Denial Category | Claims | Outstanding $ | % of Denials |\n\n"
    + "## 6. Top 10 Denial CPT Codes\n"
    + "From CPT BREAKDOWN filtered to denied claims. If no CPT column was detected, write 'CPT-level breakdown not available — column not detected in source file' and skip the table.\n"
    + "| Rank | CPT | Description (if known) | Denied Claims | Denied $ | Top Denial Reason for this CPT |\n\n"
    + "## 7. Top 5 CARCs with Root Causes\n"
    + "From CARC BREAKDOWN. Exactly 5 rows.\n"
    + "| Rank | CARC | Official Meaning | Claims | Denied $ | Root Cause (RCM Diagnosis) |\n"
    + "The Root Cause column must be an RCM-specific upstream diagnosis, NOT a restatement of the CARC meaning. Example: for CO-197 ('Precertification absent') the Root Cause is 'Front-desk did not capture auth requirement during scheduling; or auth was obtained but CPT/units submitted exceeded the authorized scope.' Use your RCM expertise — be precise about WHERE in the revenue cycle the failure originates (scheduling, registration, EB/auth, coding, charge entry, claim submission, posting, follow-up).\n\n"
    + "## 8. Resolution Playbook — Top Denials\n"
    + "For the top 5-7 denial categories AND top 5 CARCs combined (deduplicated where they overlap), produce a single table:\n"
    + "| Denial / CARC | Immediate Resolution Steps | Timely Filing Window | Required Documentation | Expected Recovery % |\n"
    + "Resolution steps must be concrete and ordered (Step 1, Step 2, Step 3). Use Medicare/Medicaid default 120 days and commercial default 180 days for timely filing when payer-specific is unknown. Recovery % should reflect typical industry recovery rates for that denial type (e.g., auth denials 40-60%, medical necessity 30-50%, timely filing <15%, duplicate 80%+).\n\n"
    + "## 9. Prevention Playbook — Best Practices\n"
    + "For each of the top 5 denial categories from section 5, give a best-practice prevention protocol. Single table:\n"
    + "| Denial Category | Front-End Fix (Scheduling/Registration/EB) | Mid-Cycle Fix (Coding/Charge Entry) | Back-End Fix (Submission/Follow-up) | KPI to Track |\n"
    + "Each cell must be a specific, owner-assignable action — not generic advice. Example for Authorization denials: Front-End = 'Add auth-required flag to scheduling workflow for top 20 CPT/payer combinations; require auth confirmation # before appointment confirmation.'\n\n"
    + "## 10. Data Quality & Confidence\n"
    + "Short table: Columns Detected (from COLUMNS DETECTED), Coverage (from DATA COVERAGE), Confidence (High/Medium/Low + one-line reason). Then one closing line: 'All aggregates were computed in JavaScript from the raw file; the AI did not perform arithmetic on raw totals.'\n\n"
    + "=== END STRUCTURE ===\n\n"
    + "FINAL RULES: Do not pad with generic RCM commentary. Do not invent CPT descriptions if the data does not provide them — write '(description not in data)'. Do not duplicate denial categories that are clearly the same thing under different labels (e.g., 'No Auth' and 'Auth Not Obtained' should be merged with a note). Stay within the structure — no extra sections, no extra preamble."
};

let consolidationState = {
  input: "",
  customInstructions: "",
  response: "",
  loading: false,
  fileName: ""
};

// ── Global AR analysis mandate — appended to EVERY tool's system prompt ──
// Drives ONE cohesive, executive-grade report with a strict structure so the
// drill-down is consistent and decision-ready, not a generic data dump.
const GLOBAL_AR_MANDATE = "\n\n=== OUTPUT CONTRACT (override any conflicting instruction above on STRUCTURE; keep this tool's domain expertise) ===\n\n"
  + "You are writing ONE cohesive report for an RCM leader who will act on it today. Do NOT split by batch. Do NOT repeat sections. Follow this exact structure and order:\n\n"
  + "## 1. Executive Summary (3-5 sentences, no table)\n"
  + "State the single headline: total outstanding, the ONE business unit (or payer if no BU) driving the most risk, the estimated recoverable vs at-risk dollars, and the one move that matters most this week. Lead with the number that matters.\n\n"
  + "## 2. Business Unit Scorecard\n"
  + "If a BUSINESS UNIT / LOCATION / SPECIALTY breakdown exists in the pre-compute, render this table (rows sorted by outstanding $ desc, every BU with >=5 claims, smaller ones as 'Other'):\n"
  + "| Business Unit | Claims | Outstanding | % of Total | Collection Rate | Denial Rate | Est. Recoverable | Avg Age |\n"
  + "Pull every figure from the pre-compute (BUSINESS UNIT BREAKDOWN, BUSINESS UNIT RECOVERY PRIORITY, AVG AGE BY BUSINESS UNIT). If a metric is absent, write '—'. Below the table, 2 sentences naming the worst performers and why.\n\n"
  + "## 3. Deep Dive — Worst 2-3 Business Units\n"
  + "One sub-section (### heading) per worst BU. For each, write a 1-line diagnosis, then THREE compact tables driven by the cross-tabs: (a) top payers (BUSINESS UNIT × PAYER), (b) top denial reasons (BUSINESS UNIT × DENIAL REASON), (c) aging mix (BUSINESS UNIT × AGING BUCKET). Then 'Root cause:' (1-2 sentences) and 'Action (next 30 days):' as 3 numbered, specific, owner-assignable steps. Cite 2-3 real accounts from EXAMPLE CLAIMS FOR TOP 3 BUSINESS UNITS.\n\n"
  + "## 4. Cross-Cutting Patterns\n"
  + "Brief: top denial reasons and top payers across ALL units (from the global breakdowns), and any pattern that spans BUs. Tables where numeric.\n\n"
  + "## 5. Prioritized Worklist (the payoff)\n"
  + "A single ranked table of the highest-ROI actions across the whole book, sorted by estimated recoverable dollars:\n"
  + "| Priority | Target (BU / Payer / Bucket) | Issue | Action | Est. $ Impact | Owner | Timeline |\n"
  + "8-15 rows. This is what the user came for — make it specific and tied to the data.\n\n"
  + "## 6. 📋 Data Quality & Transparency\n"
  + "A short table: Columns Detected (copy from COLUMNS DETECTED), Data Coverage (key % from DATA COVERAGE), Limitations (sparse/missing columns), Confidence (High/Medium/Low + one reason). Then one line: 'All aggregates computed in JavaScript from the raw file; the AI did not perform arithmetic on raw totals. Recovery figures are heuristic estimates using standard collectibility rates by age.'\n\n"
  + "RULES: Use pipe tables for every numeric breakdown; every row ends with a closing pipe; format money as $X,XXX. Recovery/recoverable figures are ESTIMATES — always label them 'est.' Never invent a number not in the pre-compute or source data; if missing, write 'not in data'. Be concise — tables over prose. Do NOT pad with generic RCM advice; everything must tie to THIS dataset's figures.\n\n"
  + "=== END OUTPUT CONTRACT ===\n";

const AR_PLACEHOLDERS = {
  ar90: "Paste your 90+ AR data here. For example:\n\nPractice: ABC Gastroenterology\nTotal 90+ AR: $245,000\nTop payers: UnitedHealth $85K, Aetna $62K, Medicare $48K\nTop denial codes: CO-4 (bundling) $42K, CO-97 $38K\nCommon issues: Auth not obtained, incorrect coding, timely filing\nOldest claim: 187 days - CLM0012 - UHC - $3,200\n\nOr paste a raw AR aging report and describe what you need analyzed.",
  denials: "Paste denial data or describe the trend. For example:\n\nThis month we received 340 denials totaling $128,000.\nTop CARC codes: CO-4 (45 claims, $18K), CO-97 (38 claims, $14K), CO-50 (31 claims, $12K)\nTop payers denying: Aetna (92), BCBS (78), Medicare (65)\nAuth denials increased 40% this month\nTimely filing: 12 claims, $8,400",
  ar_analysis: "Describe your AR situation or paste aging summary. For example:\n\nCurrent AR snapshot:\n0-30 days: $180,000 (42%)\n31-60 days: $95,000 (22%)\n61-90 days: $68,000 (16%)\n90-120 days: $52,000 (12%)\n120+ days: $35,000 (8%)\nTotal AR: $430,000\nCollections this month: $265,000\nDays in AR: 38 days",
  payer_analysis: "Describe the payer issues you are experiencing. For example:\n\nPayer: UnitedHealth Commercial\nPayment delays increased from avg 18 days to 47 days\nDenial rate jumped from 8% to 23% in last 60 days\nMost common new denials: CO-97, CO-4, PR-204\nClaims held in processing over 30 days\nContract: In-network, fee schedule updated Jan 2024",
  coding: "Describe coding or billing issues. For example:\n\nProcedure: EGD with biopsy (43239)\nPayer: Aetna\nDenial: CO-4 - service included in allowance for another service billed same day\nAlso billed: 43235 same DOS\nModifier used: None\nDX: K92.1, K57.30\n\nOr describe a pattern: consistent downcoding from 99214 to 99213.",
  practice_strategy: "Describe your practice and what you want to improve. For example:\n\nPractice: 3-provider gastroenterology group\nEHR: gGastro by ModMed\nMonthly charges: $380,000 / Collections: $295,000 (78%)\nStaff: 2 billers, 1 AR specialist\nPain points: High denial rate (18%), self-pay collections low, Days in AR 44 (up from 32)\nGoal: Get back to 32 days in AR and 85%+ collection rate"
};

let arState = {
  activeTool: "ar90",
  input: "",
  customInstructions: "",
  response: "",
  loading: false,
  chunkProgress: "",
  history: []
};

function buildARTools() {
  const tool = AR_TOOLS.find(t => t.id === arState.activeTool);
  const ph   = AR_PLACEHOLDERS[arState.activeTool] || "";

  const histHTML = arState.history.length
    ? '<div style="margin-top:18px;"><div class="ctitle">Recent Analyses</div>'
      + arState.history.slice().reverse().slice(0,5).map((h, ri) => {
          const idx = arState.history.length - 1 - ri;
          const t2  = AR_TOOLS.find(x => x.id === h.tool) || { label: h.tool, color: "#64748B", icon: "📄" };
          return '<div style="background:#0F172A;border:1px solid #334155;border-radius:8px;padding:10px 12px;margin-bottom:6px;cursor:pointer;" onclick="loadARHistory(' + idx + ')">'
            + '<div style="display:flex;align-items:center;gap:8px;margin-bottom:4px;">'
              + '<span style="font-size:11px;background:' + t2.color + '22;color:' + t2.color + ';border-radius:4px;padding:2px 7px;font-weight:700;">' + t2.icon + ' ' + t2.label + '</span>'
              + '<span style="font-size:9px;color:#475569;margin-left:auto;">' + h.timestamp + '</span>'
            + '</div>'
            + '<div style="font-size:10px;color:#64748B;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + h.input.slice(0, 80) + '...</div>'
          + '</div>';
        }).join("")
    + '</div>'
    : "";

  return '<div style="max-width:1200px;">'
    + '<div style="display:flex;align-items:flex-start;justify-content:space-between;margin-bottom:18px;flex-wrap:wrap;gap:10px;">'
      + '<div>'
        + '<div style="font-size:22px;font-weight:800;color:#F8FAFC;">🧠 AR Analysis Hub</div>'
        + '<div style="font-size:12px;color:#64748B;margin-top:3px;">AI-powered tools for 90+ AR, denial trends, payer behavior and practice strategy</div>'
      + '</div>'
      + ''
    + '</div>'

    + '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:16px;">'
    + AR_TOOLS.map(t => {
        const active = t.id === arState.activeTool;
        return '<button onclick="selectARTool(\'' + t.id + '\')" style="text-align:left;padding:12px 14px;border-radius:10px;cursor:pointer;transition:all 0.15s;border:1px solid ' + (active ? t.color : "#334155") + ';background:' + (active ? t.color + "18" : "#0F172A") + ';color:' + (active ? t.color : "#94A3B8") + ';font-family:inherit;">'
          + '<div style="font-size:15px;margin-bottom:4px;">' + t.icon + '</div>'
          + '<div style="font-size:11px;font-weight:700;color:' + (active ? t.color : "#E2E8F0") + ';">' + t.label + '</div>'
          + '<div style="font-size:10px;color:#64748B;margin-top:2px;line-height:1.4;">' + t.desc + '</div>'
        + '</button>';
      }).join("")
    + '</div>'

    + '<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">'

      + '<div><div class="card" style="height:100%;display:flex;flex-direction:column;">'
        + '<div style="display:flex;align-items:center;gap:8px;margin-bottom:10px;">'
          + '<span style="font-size:16px;">' + tool.icon + '</span>'
          + '<div class="ctitle" style="margin-bottom:0;color:' + tool.color + ';">' + tool.label + '</div>'
        + '</div>'
        + '<div style="font-size:10px;color:#64748B;margin-bottom:8px;">' + tool.desc + '</div>'
        + '<div style="display:flex;align-items:center;gap:8px;margin-bottom:8px;"><label for="ar-file-upload" style="display:flex;align-items:center;gap:6px;background:#0F172A;border:1px solid #334155;border-radius:7px;padding:7px 12px;color:#94A3B8;font-size:11px;font-weight:700;cursor:pointer;white-space:nowrap;">📎 Upload Excel / CSV</label><input type="file" id="ar-file-upload" accept=".xlsx,.xls,.csv" style="display:none;" onchange="handleARFileUpload(event)"/><span id="ar-file-name" style="font-size:10px;color:#475569;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"></span></div>'
        + '<div id="ar-data-inventory" style="margin-bottom:8px;"></div>'
        + '<div style="background:#EF444411;border:1px solid #EF444433;border-radius:7px;padding:8px 12px;margin-bottom:8px;font-size:10px;color:#FCA5A5;line-height:1.6;">⚠️ <strong>PHI Warning:</strong> Do NOT paste patient names, DOB, SSN, MRN or any patient identifiers. Use aggregate totals, payer names and denial codes only.</div>'
        + '<div style="background:#1E3A5F;border:1px solid #3B82F6;border-radius:8px;padding:10px 12px;margin-bottom:8px;">'
          + '<div style="font-size:9px;font-weight:700;color:#60A5FA;text-transform:uppercase;letter-spacing:1px;margin-bottom:6px;">💬 What do you want to focus on? <span style="font-weight:400;color:#475569;">(optional — stays when you upload a file)</span></div>'
          + '<textarea id="ar-custom-instructions" rows="2" style="width:100%;background:#0F172A;border:1px solid #334155;border-radius:6px;padding:8px 10px;color:#E2E8F0;font-size:12px;line-height:1.5;resize:vertical;outline:none;font-family:inherit;" placeholder="e.g. Focus on MEDI CAL denials only · Which claims are over $1,000 and 90+ days? · Break down by payer with appeal deadlines" oninput="arState.customInstructions=this.value">' + (arState.customInstructions || "") + '</textarea>'
        + '</div>'
        + '<div style="font-size:9px;color:#475569;margin-bottom:4px;font-weight:600;text-transform:uppercase;letter-spacing:1px;">📄 Data (auto-filled when you upload)</div>'
        + '<textarea id="ar-input" style="flex:1;min-height:240px;background:#0F172A;border:1px solid #334155;border-radius:8px;padding:12px;color:#64748B;font-size:11px;line-height:1.6;resize:vertical;outline:none;font-family:\'Courier New\',monospace;" placeholder="' + ph.replace(/\n/g, "&#10;").replace(/"/g, "&quot;") + '"></textarea>'
        + '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px;">'
          + '<button onclick="clearARInput()" style="background:#0F172A;border:1px solid #334155;border-radius:8px;padding:10px;color:#94A3B8;font-size:12px;font-weight:700;cursor:pointer;">Clear</button>'
          + '<button id="ar-submit-btn" onclick="runARAnalysis()" style="background:' + tool.color + ';border:none;border-radius:8px;padding:10px;color:#fff;font-size:13px;font-weight:700;cursor:pointer;">' + (arState.loading ? "Analyzing..." : "🧠 Analyze") + '</button>'
        + '</div>'
      + '</div></div>'

      + '<div><div class="card" style="height:100%;display:flex;flex-direction:column;">'
        + '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">'
          + '<div class="ctitle" style="margin-bottom:0;">💡 Analysis Result</div>'
          + (arState.response ? '<div style="display:flex;gap:6px;"><button onclick="copyARResponse()" style="background:#0F172A;border:1px solid #334155;border-radius:6px;padding:5px 10px;color:#94A3B8;font-size:10px;font-weight:700;cursor:pointer;" id="ar-copy-btn">📋 Copy</button><button onclick="downloadARReport()" style="background:#064E3B;border:1px solid #065F46;border-radius:6px;padding:5px 10px;color:#6EE7B7;font-size:10px;font-weight:700;cursor:pointer;">⬇ Report (HTML)</button><button onclick="downloadARExcel()" style="background:#14532D;border:1px solid #166534;border-radius:6px;padding:5px 10px;color:#86EFAC;font-size:10px;font-weight:700;cursor:pointer;">📊 Export Excel</button></div>' : "")
        + '</div>'
        + '<div id="ar-output" style="flex:1;min-height:340px;overflow-y:auto;font-size:12px;line-height:1.7;color:#E2E8F0;">'
        + (arState.loading
            ? '<div style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;gap:14px;color:#64748B;"><div class="spinner"></div><div>' + (arState.chunkProgress || "Building your drill-down report…") + '</div><div style="font-size:10px;color:#475569;">Aggregating every business unit, payer & denial reason</div></div>'
            : arState.response
              ? '<div style="white-space:pre-wrap;font-family:inherit;">' + arState.response + '</div>'
              : '<div style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:280px;gap:12px;color:#475569;text-align:center;">'
                + '<div style="font-size:36px;">' + tool.icon + '</div>'
                + '<div style="font-size:13px;font-weight:700;color:#64748B;">Ready to Analyze</div>'
                + '<div style="font-size:11px;color:#475569;max-width:240px;line-height:1.5;">Paste your data or describe your situation on the left, then click Analyze</div>'
              + '</div>')
        + '</div>'
      + '</div></div>'

    + '</div>'
    + histHTML
  + '</div>';
}


// ── AR FILE UPLOAD ──────────────────────────────────
// Store raw parsed sheet data for pre-computation
let arRawSheetData = null;

// ── Detected-dimensions transparency panel ─────────
// Renders a chip-style summary of what columns / dimensions were detected
// from the uploaded file so the user knows EXACTLY what the AI will see
// before they press Analyze.
function renderARDataInventory() {
  const el = document.getElementById("ar-data-inventory");
  if (!el) return;
  if (!arRawSheetData || !arRawSheetData.rows || !arRawSheetData.rows.length) {
    el.innerHTML = "";
    return;
  }
  const headers = arRawSheetData.headers;
  const rows    = arRawSheetData.rows;
  const findCol = (...names) => headers.find(h => names.some(n =>
    h.toLowerCase().replace(/[_\s]/g,"").includes(n.toLowerCase().replace(/[_\s]/g,""))
  )) || null;

  const dims = [
    { label: "Outstanding $",  col: findCol("outstanding_amount","outstanding","balance","outstanding_bal","ar_balance","arbalance","open_balance","amtdue","remaining","amt_due","remainingbal"), critical: true, icon: "💰" },
    { label: "Business Unit",  col: findCol("business_unit","businessunit","practice_group","practicegroup","practice_name","practicename","practice","entity_name","entity","group_name","org_name","organization","clientname","client_name","client"), icon: "🏢" },
    { label: "Location",       col: findCol("location_name","location","facility_name","facility","site_name","site","clinic_name","clinic","office","branch","center","centre"), icon: "📍" },
    { label: "Specialty",      col: findCol("specialty","speciality","service_line","serviceline","department","dept"), icon: "🩺" },
    { label: "Region",         col: findCol("region","territory","division","market","area_name","zone"), icon: "🌐" },
    { label: "Payer",          col: findCol("insurance","payer","insurance_name","payername","carrier","insurancename"), icon: "🏥" },
    { label: "Aging Bucket",   col: findCol("aging_bucket","agingbucket","bucket","aging","days"), icon: "📅" },
    { label: "Status",         col: findCol("status","claim_status","claimstatus"), icon: "🔖" },
    { label: "Denial Reason",  col: findCol("denial_reason","denialreason","reason","denial","remark","remarks","adjustment_reason","adjustmentreason","carc","carc_code","carccode","co_code","cocode","denial_code","denialcode","claim_adjustment","claimadjustment"), icon: "❌" },
    { label: "CARC",           col: findCol("carc","carc_code","carccode","co_code","cocode","adjustment_reason_code","arc"), icon: "🔢" },
    { label: "CPT",            col: findCol("cpt","procedure_code","procedurecode","cpt_code","cptcode","service_code"), icon: "💉" },
    { label: "Provider",       col: findCol("provider","rendering_provider","renderingprovider","physician","doctor","npi","provider_name"), icon: "👨‍⚕️" },
    { label: "DOS",            col: findCol("dos","date_of_service","dateofservice","service_date","servicedate"), icon: "🗓" }
  ];

  const found  = dims.filter(d => d.col);
  const missing= dims.filter(d => !d.col && !d.critical);

  let html = '<div style="background:#0F172A;border:1px solid #1E40AF;border-radius:8px;padding:10px 12px;">'
    + '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;">'
      + '<div style="font-size:9px;font-weight:800;color:#60A5FA;text-transform:uppercase;letter-spacing:1px;">📋 Detected Data Dimensions</div>'
      + '<div style="font-size:9px;color:#64748B;">' + rows.length.toLocaleString() + ' rows · ' + headers.length + ' columns · ' + found.length + '/' + dims.length + ' dimensions</div>'
    + '</div>'
    + '<div style="display:flex;flex-wrap:wrap;gap:4px;margin-bottom:6px;">';

  found.forEach(d => {
    const filled = rows.filter(r => String(r[d.col]||"").trim() !== "").length;
    const pct = (filled / rows.length * 100).toFixed(0);
    const color = pct >= 90 ? "#10B981" : pct >= 50 ? "#F59E0B" : "#EF4444";
    html += '<span style="display:inline-flex;align-items:center;gap:4px;background:' + color + '15;border:1px solid ' + color + '55;color:' + color + ';font-size:10px;font-weight:700;padding:3px 7px;border-radius:5px;" title="Column: ' + d.col.replace(/"/g,'&quot;') + ' · ' + filled + '/' + rows.length + ' rows populated">'
      + d.icon + ' ' + d.label + ' <span style="opacity:0.7;font-weight:500;">' + pct + '%</span>'
    + '</span>';
  });

  html += '</div>';

  if (missing.length) {
    html += '<div style="font-size:9px;color:#64748B;line-height:1.5;">'
      + '<strong style="color:#475569;">Not detected:</strong> '
      + missing.map(d => d.label).join(' · ')
      + '</div>';
  }

  // Unique BU count if BU column exists
  const buCol = found.find(d => d.label === "Business Unit");
  if (buCol) {
    const buSet = new Set(rows.map(r => String(r[buCol.col]||"").trim()).filter(Boolean));
    html += '<div style="font-size:10px;color:#94A3B8;margin-top:6px;padding-top:6px;border-top:1px solid #1E293B;">'
      + '🏢 <strong style="color:#60A5FA;">' + buSet.size + ' distinct business units</strong> detected — analysis will drill down by BU.'
      + '</div>';
  }

  html += '</div>';
  el.innerHTML = html;
}

function handleARFileUpload(event) {
  const file = event.target.files[0];
  if (!file) return;
  const nameEl = document.getElementById("ar-file-name");
  if (nameEl) nameEl.textContent = file.name;
  arRawSheetData = null;

  const ext = file.name.split(".").pop().toLowerCase();

  if (ext === "csv") {
    const reader = new FileReader();
    reader.onload = function(e) {
      const csvText = e.target.result;
      // Parse CSV into rows/columns for pre-computation
      const lines = csvText.split("\n").filter(l => l.trim());
      if (lines.length > 1) {
        const headers = lines[0].split(",").map(h => h.replace(/"/g,"").trim());
        const dataRows = lines.slice(1).map(l => {
          const vals = l.split(",").map(v => v.replace(/"/g,"").trim());
          const obj = {};
          headers.forEach((h,i) => { obj[h] = vals[i]||""; });
          return obj;
        });
        arRawSheetData = { headers, rows: dataRows };
      }
      const ta = document.getElementById("ar-input");
      if (ta) { ta.value = csvText; arState.input = csvText; }
      notify("✅ CSV loaded — " + (arRawSheetData ? arRawSheetData.rows.length : 0) + " rows");
      renderARDataInventory();
    };
    reader.readAsText(file);
    return;
  }

  // xlsx / xls
  const reader = new FileReader();
  reader.onload = function(e) {
    try {
      const XL = typeof XLSXStyle !== "undefined" ? XLSXStyle : XLSX;
      const wb = XL.read(new Uint8Array(e.target.result), { type: "array", cellText: true, cellNF: true, cellDates: true });
      let text = "";
      let totalRows = 0;

      wb.SheetNames.forEach(function(sheetName) {
        const ws = wb.Sheets[sheetName];
        if (!ws["!ref"]) return;
        text += "=== SHEET: " + sheetName + " ===\n";

        const range = XL.utils.decode_range(ws["!ref"]);
        const rows = [];

        for (let R = range.s.r; R <= range.e.r; R++) {
          const row = [];
          let hasData = false;
          for (let C = range.s.c; C <= range.e.c; C++) {
            const addr = XL.utils.encode_cell({ r: R, c: C });
            const cell = ws[addr];
            if (!cell) { row.push(""); continue; }
            let val = "";
            if (cell.w !== undefined && cell.w !== null && cell.w !== "") {
              val = cell.w;
            } else if (cell.v !== undefined && cell.v !== null) {
              val = String(cell.v);
            }
            if (val !== "") hasData = true;
            row.push(val.trim());
          }
          if (!hasData) continue;
          while (row.length > 0 && row[row.length-1] === "") row.pop();
          rows.push(row);
        }

        // Store raw structured data for pre-computation (first sheet only)
        if (!arRawSheetData && rows.length > 1) {
          const headers = rows[0];
          const dataRows = rows.slice(1).map(r => {
            const obj = {};
            headers.forEach((h, i) => { obj[h] = r[i] !== undefined ? r[i] : ""; });
            return obj;
          });
          arRawSheetData = { headers, rows: dataRows };
        }

        // Build full aligned text — NO truncation
        if (rows.length > 0) {
          const colWidths = [];
          rows.forEach(row => {
            row.forEach((cell, ci) => {
              colWidths[ci] = Math.max(colWidths[ci] || 0, Math.min(String(cell).length, 30));
            });
          });
          rows.forEach((row, ri) => {
            const line = row.map((cell, ci) => String(cell).padEnd(colWidths[ci] || 0)).join(" | ");
            text += line + "\n";
            if (ri === 0) text += "-".repeat(Math.min(line.length, 120)) + "\n";
          });
          totalRows += rows.length - 1; // subtract header
        }
        text += "\n";
      });

      const ta = document.getElementById("ar-input");
      if (ta) { ta.value = text.trim(); arState.input = text.trim(); }
      notify("✅ File loaded — " + totalRows + " data rows across " + wb.SheetNames.length + " sheet(s), NO truncation");
      renderARDataInventory();
    } catch(err) {
      notify("Failed to read Excel file: " + err.message, "err");
    }
  };
  reader.readAsArrayBuffer(file);
}

// Pre-compute verified statistics from raw data and build a structured summary
function buildPreComputedSummary(rawData) {
  if (!rawData || !rawData.rows || !rawData.rows.length) return "";

  const rows    = rawData.rows;
  const headers = rawData.headers;

  const findCol = (...names) => headers.find(h => names.some(n =>
    h.toLowerCase().replace(/[_\s]/g,"").includes(n.toLowerCase().replace(/[_\s]/g,""))
  )) || null;

  const bucketCol      = findCol("aging_bucket","agingbucket","bucket","aging","days");
  const outstandingCol = findCol("outstanding_amount","outstanding","balance","outstanding_bal","ar_balance","arbalance","open_balance","amtdue","remaining","amt_due","remainingbal");
  const statusCol      = findCol("status","claim_status","claimstatus");
  const payerCol       = findCol("insurance","payer","insurance_name","payername","carrier","insurancename");
  const billedCol      = findCol("billed_amount","billed","charges","charge_amount","total_billed","billedamt","chargeamt");
  const paidCol        = findCol("paid_amount","paid","payment","amount_paid","paidamt","paymentamt");
  const patientCol     = findCol("patient_id","patientid","patient_name","patientname","patient","account","acct","accountno","account_no");
  const dosCol         = findCol("dos","date_of_service","dateofservice","service_date","servicedate");
  const agingDaysCol   = findCol("aging_days","agingdays","days_outstanding","daysoutstanding","ar_days","ardays","claim_age","claimage","age_days","agedays","days_in_ar","daysinar");
  const denialReasonCol= findCol("denial_reason","denialreason","reason","denial","remark","remarks","adjustment_reason","adjustmentreason","carc","carc_code","carccode","co_code","cocode","denial_code","denialcode","claim_adjustment","claimadjustment");
  const carcCol        = findCol("carc","carc_code","carccode","co_code","cocode","adjustment_reason_code","arc");
  const rarcCol        = findCol("rarc","rarc_code","rarccode","remark_code","remarkcode");
  const providerCol    = findCol("provider","rendering_provider","renderingprovider","physician","doctor","npi","provider_name");
  const cptCol         = findCol("cpt","procedure_code","procedurecode","cpt_code","cptcode","service_code");
  // ── New dimensional columns for drill-down ──────────
  const buCol          = findCol("business_unit","businessunit","practice_group","practicegroup","practice_name","practicename","practice","entity_name","entity","group_name","org_name","organization","clientname","client_name","client");
  const locationCol    = findCol("location_name","location","facility_name","facility","site_name","site","clinic_name","clinic","office","branch","center","centre");
  const specialtyCol   = findCol("specialty","speciality","service_line","serviceline","department","dept");
  const regionCol      = findCol("region","territory","division","market","area_name","zone");

  const parseNum = v => {
    if (v === null || v === undefined || v === "") return 0;
    return parseFloat(String(v).replace(/[$,%\s]/g,"")) || 0;
  };

  // ── Column detection report ────────────────────────
  // If outstanding col not found, attempt widest fallback before giving up
  if (!outstandingCol) {
    // Last resort: find any numeric column that sums to a nonzero value
    const numericCol = headers.find(h => {
      const vals = rows.map(r => parseNum(r[h]));
      const sum  = vals.reduce((a,b) => a+b, 0);
      const nonZero = vals.filter(v => v > 0).length;
      return sum > 0 && nonZero > rows.length * 0.3;
    });
    if (!numericCol) return "=== PRE-COMPUTED STATISTICS ===\nWARNING: Could not detect an outstanding balance column. Columns found: " + headers.join(", ") + "\nPlease ensure your file has a column named 'Outstanding', 'Balance', 'Amt Due', or similar.\n\n";
    // Use it as a proxy but flag it
    return "=== PRE-COMPUTED STATISTICS ===\nWARNING: Could not find a clear outstanding balance column. Used '" + numericCol + "' as proxy. Columns found: " + headers.join(", ") + "\nTOTAL RECORDS: " + rows.length + "\n=== END ===\n\n";
  }

  const totalOutCheck = rows.reduce((s,r) => s + parseNum(r[outstandingCol]), 0);
  if (totalOutCheck === 0) return "=== PRE-COMPUTED STATISTICS ===\nWARNING: Outstanding column '" + outstandingCol + "' was found but all values are zero. Please verify the column contains balance data.\nTOTAL RECORDS: " + rows.length + "\nColumns detected: " + headers.join(", ") + "\n=== END ===\n\n";

  // ── Base totals ────────────────────────────────────
  let summary = "=== PRE-COMPUTED VERIFIED STATISTICS (JavaScript-calculated — 100% accurate, do not recalculate) ===\n";
  summary += "TOTAL RECORDS: " + rows.length + "\n";

  // Detected column map (helps AI know what was found)
  summary += "COLUMNS DETECTED: outstanding=" + outstandingCol +
    (billedCol      ? ", billed="        + billedCol      : "") +
    (paidCol        ? ", paid="          + paidCol        : "") +
    (payerCol       ? ", payer="         + payerCol       : "") +
    (bucketCol      ? ", bucket="        + bucketCol      : "") +
    (statusCol      ? ", status="        + statusCol      : "") +
    (denialReasonCol? ", denial_reason=" + denialReasonCol : "") +
    (carcCol        ? ", carc="          + carcCol        : "") +
    (rarcCol        ? ", rarc="          + rarcCol        : "") +
    (cptCol         ? ", cpt="           + cptCol         : "") +
    (providerCol    ? ", provider="      + providerCol    : "") +
    (buCol          ? ", business_unit=" + buCol          : "") +
    (locationCol    ? ", location="      + locationCol    : "") +
    (specialtyCol   ? ", specialty="     + specialtyCol   : "") +
    (regionCol      ? ", region="        + regionCol      : "") + "\n";

  // ── Data coverage diagnostics (transparency) ──────
  const coverage = (col, label) => {
    if (!col) return null;
    const filled = rows.filter(r => String(r[col] || "").trim() !== "").length;
    const pct = (filled / rows.length * 100).toFixed(1);
    return "  " + label + ": " + filled + " / " + rows.length + " rows (" + pct + "%)";
  };
  const covLines = [
    coverage(payerCol,       "Payer populated"),
    coverage(bucketCol,      "Aging Bucket populated"),
    coverage(statusCol,      "Status populated"),
    coverage(denialReasonCol,"Denial Reason populated"),
    coverage(carcCol,        "CARC Code populated"),
    coverage(cptCol,         "CPT Code populated"),
    coverage(providerCol,    "Provider populated"),
    coverage(buCol,          "Business Unit populated"),
    coverage(locationCol,    "Location/Facility populated"),
    coverage(specialtyCol,   "Specialty populated"),
    coverage(regionCol,      "Region populated")
  ].filter(Boolean);
  if (covLines.length) {
    summary += "\nDATA COVERAGE (transparency — share these in your Data Quality section):\n" + covLines.join("\n") + "\n";
  }

  const totalOut = rows.reduce((s,r) => s + parseNum(r[outstandingCol]), 0);
  summary += "TOTAL OUTSTANDING: $" + totalOut.toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2}) + "\n";

  let totalBilled = 0, totalPaid = 0;
  if (billedCol) {
    totalBilled = rows.reduce((s,r) => s + parseNum(r[billedCol]), 0);
    summary += "TOTAL BILLED: $" + totalBilled.toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2}) + "\n";
  }
  if (paidCol) {
    totalPaid = rows.reduce((s,r) => s + parseNum(r[paidCol]), 0);
    summary += "TOTAL PAID: $" + totalPaid.toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2}) + "\n";
  }

  // Collection rate
  if (billedCol && totalBilled > 0) {
    const collected  = totalBilled - totalOut;
    const collectRate = (collected / totalBilled * 100).toFixed(1);
    const outstandingRate = (totalOut / totalBilled * 100).toFixed(1);
    summary += "COLLECTION RATE: " + collectRate + "% ($" + collected.toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2}) + " collected of $" + totalBilled.toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2}) + " billed)\n";
    summary += "OUTSTANDING RATE: " + outstandingRate + "% of total billed\n";
  }

  // ── Aging bucket breakdown ─────────────────────────
  if (bucketCol) {
    summary += "\nAGING BUCKET BREAKDOWN:\n";
    const buckets = {};
    rows.forEach(r => {
      const b = String(r[bucketCol] || "Unknown").trim();
      if (!buckets[b]) buckets[b] = { count:0, amount:0, billed:0 };
      buckets[b].count++;
      buckets[b].amount += parseNum(r[outstandingCol]);
      if (billedCol) buckets[b].billed += parseNum(r[billedCol]);
    });
    const bucketOrder = ["0-30","0-30 days","31-60","31-60 days","61-90","61-90 days","90+","90-120","90+ days","120+","120+ days","Unknown"];
    const sorted = Object.keys(buckets).sort((a,b) => {
      const ai = bucketOrder.findIndex(x => a.toLowerCase().includes(x.toLowerCase()));
      const bi = bucketOrder.findIndex(x => b.toLowerCase().includes(x.toLowerCase()));
      return (ai===-1?99:ai) - (bi===-1?99:bi);
    });
    sorted.forEach(b => {
      const pct = (buckets[b].amount / totalOut * 100).toFixed(1);
      summary += "  " + b + ": " + buckets[b].count + " claims | $" + buckets[b].amount.toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2}) + " (" + pct + "% of total outstanding)\n";
    });
  }

  // ── Generic dimensional breakdown helper ──────────
  const denialKeywords = ["denied","denial","deny"];
  const isDenied = (r) => statusCol && denialKeywords.some(k => String(r[statusCol]||"").toLowerCase().includes(k));

  const buildDimBreakdown = (col, label, opts) => {
    if (!col) return "";
    const o = opts || {};
    const dim = {};
    rows.forEach(r => {
      const key = String(r[col] || "Unassigned").trim() || "Unassigned";
      if (!dim[key]) dim[key] = { count:0, amount:0, billed:0, paid:0, deniedCount:0, deniedAmount:0 };
      dim[key].count++;
      dim[key].amount += parseNum(r[outstandingCol]);
      if (billedCol) dim[key].billed += parseNum(r[billedCol]);
      if (paidCol)   dim[key].paid   += parseNum(r[paidCol]);
      if (isDenied(r)) {
        dim[key].deniedCount++;
        dim[key].deniedAmount += parseNum(r[outstandingCol]);
      }
    });
    const entries = Object.entries(dim).sort((a,b) => b[1].amount - a[1].amount);
    if (!entries.length) return "";
    let out = "\n" + label.toUpperCase() + " BREAKDOWN (primary drill-down dimension — use this in your tables):\n";
    entries.slice(0, o.topN || 30).forEach(([k,d]) => {
      const pct = (d.amount / totalOut * 100).toFixed(1);
      let line = "  " + k + ": " + d.count + " claims | $" + d.amount.toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2}) + " outstanding (" + pct + "% of total)";
      if (d.billed > 0) {
        const cr = ((d.billed - d.amount) / d.billed * 100).toFixed(1);
        line += " | collection rate: " + cr + "%";
      }
      if (statusCol && d.count > 0) {
        const dr = (d.deniedCount / d.count * 100).toFixed(1);
        line += " | denial rate: " + dr + "% (" + d.deniedCount + " denied, $" + d.deniedAmount.toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2}) + ")";
      }
      out += line + "\n";
    });
    if (entries.length > (o.topN || 30)) {
      out += "  ... (" + (entries.length - (o.topN || 30)) + " more " + label.toLowerCase() + " entries not shown)\n";
    }
    return out;
  };

  // ── Business Unit breakdown (primary drill-down) ──
  summary += buildDimBreakdown(buCol,       "Business Unit", { topN: 50 });
  // ── Location / Facility breakdown ─────────────────
  summary += buildDimBreakdown(locationCol, "Location / Facility", { topN: 30 });
  // ── Specialty / Department breakdown ──────────────
  summary += buildDimBreakdown(specialtyCol,"Specialty / Department", { topN: 20 });
  // ── Region breakdown ──────────────────────────────
  summary += buildDimBreakdown(regionCol,   "Region / Territory", { topN: 20 });

  // ── BU performance ranking (best vs worst) ────────
  if (buCol) {
    const buMap = {};
    rows.forEach(r => {
      const key = String(r[buCol] || "Unassigned").trim() || "Unassigned";
      if (!buMap[key]) buMap[key] = { count:0, amount:0, billed:0, deniedCount:0 };
      buMap[key].count++;
      buMap[key].amount += parseNum(r[outstandingCol]);
      if (billedCol) buMap[key].billed += parseNum(r[billedCol]);
      if (isDenied(r)) buMap[key].deniedCount++;
    });
    const buArr = Object.entries(buMap).filter(([k,d]) => d.count >= 5); // ignore tiny BUs
    if (buArr.length >= 2) {
      summary += "\nBUSINESS UNIT PERFORMANCE RANKING:\n";
      // Worst by outstanding-to-billed ratio
      if (billedCol) {
        const ranked = buArr.map(([k,d]) => ({
          k, count: d.count, amount: d.amount,
          ratio: d.billed > 0 ? (d.amount / d.billed * 100) : 0
        })).sort((a,b) => b.ratio - a.ratio);
        summary += "  WORST 5 BY OUTSTANDING %:\n";
        ranked.slice(0,5).forEach(x => {
          summary += "    " + x.k + ": " + x.ratio.toFixed(1) + "% outstanding | " + x.count + " claims | $" + x.amount.toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2}) + "\n";
        });
        summary += "  BEST 5 BY OUTSTANDING %:\n";
        ranked.slice(-5).reverse().forEach(x => {
          summary += "    " + x.k + ": " + x.ratio.toFixed(1) + "% outstanding | " + x.count + " claims | $" + x.amount.toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2}) + "\n";
        });
      }
      // Worst by denial rate
      if (statusCol) {
        const ranked = buArr.map(([k,d]) => ({
          k, count: d.count, deniedCount: d.deniedCount,
          rate: d.count > 0 ? (d.deniedCount / d.count * 100) : 0
        })).sort((a,b) => b.rate - a.rate);
        summary += "  WORST 5 BY DENIAL RATE:\n";
        ranked.slice(0,5).forEach(x => {
          summary += "    " + x.k + ": " + x.rate.toFixed(1) + "% denial rate (" + x.deniedCount + " denied of " + x.count + " claims)\n";
        });
      }
    }
  }

  // ── Payer breakdown ────────────────────────────────
  if (payerCol) {
    summary += "\nPAYER BREAKDOWN:\n";
    const payers = {};
    rows.forEach(r => {
      const p = String(r[payerCol] || "Unknown").trim();
      if (!payers[p]) payers[p] = { count:0, amount:0, billed:0, paid:0 };
      payers[p].count++;
      payers[p].amount += parseNum(r[outstandingCol]);
      if (billedCol) payers[p].billed += parseNum(r[billedCol]);
      if (paidCol)   payers[p].paid   += parseNum(r[paidCol]);
    });
    Object.entries(payers).sort((a,b) => b[1].amount - a[1].amount).forEach(([p,d]) => {
      const pct = (d.amount / totalOut * 100).toFixed(1);
      let line = "  " + p + ": " + d.count + " claims | $" + d.amount.toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2}) + " outstanding (" + pct + "% of total)";
      if (d.billed > 0) {
        const cr = ((d.billed - d.amount) / d.billed * 100).toFixed(1);
        line += " | collection rate: " + cr + "%";
      }
      summary += line + "\n";
    });
  }

  // ── Status breakdown ───────────────────────────────
  if (statusCol) {
    summary += "\nSTATUS BREAKDOWN:\n";
    const statuses = {};
    rows.forEach(r => {
      const s = String(r[statusCol] || "Unknown").trim();
      if (!statuses[s]) statuses[s] = { count:0, amount:0 };
      statuses[s].count++;
      statuses[s].amount += parseNum(r[outstandingCol]);
    });
    Object.entries(statuses).sort((a,b) => b[1].amount - a[1].amount).forEach(([s,d]) => {
      const pct = (d.amount / totalOut * 100).toFixed(1);
      summary += "  " + s + ": " + d.count + " claims | $" + d.amount.toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2}) + " (" + pct + "% of total outstanding)\n";
    });
  }

  // ── Denial reason breakdown ────────────────────────
  if (denialReasonCol) {
    summary += "\nDENIAL REASON BREAKDOWN (pre-computed — use these exact figures):\n";
    const reasons = {};
    rows.forEach(r => {
      const reason = String(r[denialReasonCol] || "").trim();
      if (!reason) return;
      if (!reasons[reason]) reasons[reason] = { count:0, amount:0 };
      reasons[reason].count++;
      reasons[reason].amount += parseNum(r[outstandingCol]);
    });
    const sortedReasons = Object.entries(reasons).sort((a,b) => b[1].amount - a[1].amount);
    sortedReasons.forEach(([reason, d]) => {
      const pct = (d.amount / totalOut * 100).toFixed(1);
      summary += "  \"" + reason + "\": " + d.count + " claims | $" + d.amount.toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2}) + " (" + pct + "% of total outstanding)\n";
    });
    // Total denial count + amount
    const totalDenialCount  = Object.values(reasons).reduce((s,d) => s + d.count, 0);
    const totalDenialAmount = Object.values(reasons).reduce((s,d) => s + d.amount, 0);
    if (totalDenialCount > 0) {
      summary += "  TOTAL WITH DENIAL REASON: " + totalDenialCount + " claims | $" + totalDenialAmount.toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2}) + "\n";
    }
  }

  // ── CARC code breakdown ────────────────────────────
  if (carcCol && carcCol !== denialReasonCol) {
    summary += "\nCARC CODE BREAKDOWN:\n";
    const carcs = {};
    rows.forEach(r => {
      const c = String(r[carcCol] || "").trim();
      if (!c) return;
      if (!carcs[c]) carcs[c] = { count:0, amount:0 };
      carcs[c].count++;
      carcs[c].amount += parseNum(r[outstandingCol]);
    });
    Object.entries(carcs).sort((a,b) => b[1].amount - a[1].amount).slice(0,20).forEach(([c,d]) => {
      const pct = (d.amount / totalOut * 100).toFixed(1);
      summary += "  CARC-" + c + ": " + d.count + " claims | $" + d.amount.toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2}) + " (" + pct + "%)\n";
    });
  }

  // ── RARC code breakdown ────────────────────────────
  if (rarcCol) {
    summary += "\nRARC CODE BREAKDOWN:\n";
    const rarcs = {};
    rows.forEach(r => {
      const c = String(r[rarcCol] || "").trim();
      if (!c) return;
      if (!rarcs[c]) rarcs[c] = { count:0, amount:0 };
      rarcs[c].count++;
      rarcs[c].amount += parseNum(r[outstandingCol]);
    });
    Object.entries(rarcs).sort((a,b) => b[1].amount - a[1].amount).slice(0,15).forEach(([c,d]) => {
      summary += "  RARC-" + c + ": " + d.count + " claims | $" + d.amount.toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2}) + "\n";
    });
  }

  // ── CPT code breakdown ─────────────────────────────
  if (cptCol) {
    summary += "\nCPT CODE BREAKDOWN (top 15 by outstanding):\n";
    const cpts = {};
    rows.forEach(r => {
      const c = String(r[cptCol] || "").trim();
      if (!c) return;
      if (!cpts[c]) cpts[c] = { count:0, amount:0 };
      cpts[c].count++;
      cpts[c].amount += parseNum(r[outstandingCol]);
    });
    Object.entries(cpts).sort((a,b) => b[1].amount - a[1].amount).slice(0,15).forEach(([c,d]) => {
      summary += "  CPT " + c + ": " + d.count + " claims | $" + d.amount.toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2}) + " outstanding\n";
    });
  }

  // ── Provider breakdown ─────────────────────────────
  if (providerCol) {
    summary += "\nPROVIDER BREAKDOWN:\n";
    const providers = {};
    rows.forEach(r => {
      const p = String(r[providerCol] || "Unknown").trim();
      if (!providers[p]) providers[p] = { count:0, amount:0 };
      providers[p].count++;
      providers[p].amount += parseNum(r[outstandingCol]);
    });
    Object.entries(providers).sort((a,b) => b[1].amount - a[1].amount).slice(0,10).forEach(([p,d]) => {
      summary += "  " + p + ": " + d.count + " claims | $" + d.amount.toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2}) + " outstanding\n";
    });
  }

  // ── BU cross-tabs (drill-down power tables) ───────
  const crossTab = (rowCol, colCol, label, topN) => {
    if (!rowCol || !colCol) return "";
    const cross = {};
    const colKeys = new Set();
    rows.forEach(r => {
      const rk = String(r[rowCol] || "Unassigned").trim() || "Unassigned";
      const ck = String(r[colCol] || "Unassigned").trim() || "Unassigned";
      colKeys.add(ck);
      if (!cross[rk]) cross[rk] = {};
      if (!cross[rk][ck]) cross[rk][ck] = { count:0, amount:0 };
      cross[rk][ck].count++;
      cross[rk][ck].amount += parseNum(r[outstandingCol]);
    });
    const rowTotals = Object.entries(cross).map(([rk,cols]) => {
      const total = Object.values(cols).reduce((s,d) => s + d.amount, 0);
      return [rk, cols, total];
    }).sort((a,b) => b[2] - a[2]).slice(0, topN || 15);
    if (!rowTotals.length) return "";
    let out = "\n" + label.toUpperCase() + " (cross-tab — use to power drill-down tables):\n";
    rowTotals.forEach(([rk, cols, total]) => {
      out += "  " + rk + " (total $" + total.toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2}) + "):\n";
      Object.entries(cols).sort((a,b) => b[1].amount - a[1].amount).slice(0,8).forEach(([ck, d]) => {
        out += "      • " + ck + ": " + d.count + " claims | $" + d.amount.toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2}) + "\n";
      });
    });
    return out;
  };

  if (buCol && bucketCol)       summary += crossTab(buCol, bucketCol,       "BUSINESS UNIT × AGING BUCKET", 20);
  if (buCol && payerCol)        summary += crossTab(buCol, payerCol,        "BUSINESS UNIT × PAYER (top combinations per BU)", 20);
  if (buCol && denialReasonCol) summary += crossTab(buCol, denialReasonCol, "BUSINESS UNIT × DENIAL REASON (top combinations per BU)", 15);
  if (buCol && cptCol)          summary += crossTab(buCol, cptCol,          "BUSINESS UNIT × CPT (top CPT codes per BU)", 15);
  if (locationCol && payerCol && !buCol) summary += crossTab(locationCol, payerCol, "LOCATION × PAYER", 15);

  // ── Payer × Bucket cross breakdown ────────────────
  if (payerCol && bucketCol) {
    summary += "\nPAYER × BUCKET CROSS BREAKDOWN (top 20 by outstanding):\n";
    const cross = {};
    rows.forEach(r => {
      const key = (r[payerCol]||"Unknown") + " | " + (r[bucketCol]||"Unknown");
      if (!cross[key]) cross[key] = { count:0, amount:0 };
      cross[key].count++;
      cross[key].amount += parseNum(r[outstandingCol]);
    });
    Object.entries(cross).sort((a,b) => b[1].amount - a[1].amount).slice(0,20).forEach(([k,d]) => {
      summary += "  " + k + ": " + d.count + " claims | $" + d.amount.toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2}) + "\n";
    });
  }

  // ── Denial reason × Payer cross ────────────────────
  if (denialReasonCol && payerCol) {
    summary += "\nDENIAL REASON × PAYER CROSS BREAKDOWN (top 15):\n";
    const cross = {};
    rows.forEach(r => {
      const reason = String(r[denialReasonCol] || "").trim();
      if (!reason) return;
      const key = reason + " | " + (r[payerCol]||"Unknown");
      if (!cross[key]) cross[key] = { count:0, amount:0 };
      cross[key].count++;
      cross[key].amount += parseNum(r[outstandingCol]);
    });
    Object.entries(cross).sort((a,b) => b[1].amount - a[1].amount).slice(0,15).forEach(([k,d]) => {
      summary += "  " + k + ": " + d.count + " claims | $" + d.amount.toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2}) + "\n";
    });
  }

  // ── Denied claims full breakdown ───────────────────
  if (statusCol) {
    const deniedRows = rows.filter(r => (r[statusCol]||"").toLowerCase().includes("denied") || (r[statusCol]||"").toLowerCase().includes("denial"));
    if (deniedRows.length > 0) {
      const deniedTotal = deniedRows.reduce((s,r) => s + parseNum(r[outstandingCol]), 0);
      summary += "\nDENIED CLAIMS SUMMARY:\n";
      summary += "  Total denied: " + deniedRows.length + " claims | $" + deniedTotal.toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2}) + " (" + (deniedRows.length/rows.length*100).toFixed(1) + "% of all claims)\n";

      if (bucketCol) {
        summary += "  DENIED BY BUCKET:\n";
        const db = {};
        deniedRows.forEach(r => {
          const b = String(r[bucketCol]||"Unknown").trim();
          if (!db[b]) db[b] = { count:0, amount:0 };
          db[b].count++;
          db[b].amount += parseNum(r[outstandingCol]);
        });
        Object.entries(db).sort((a,b) => b[1].amount - a[1].amount).forEach(([b,d]) => {
          summary += "    " + b + ": " + d.count + " denied | $" + d.amount.toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2}) + "\n";
        });
      }
      if (payerCol) {
        summary += "  DENIED BY PAYER:\n";
        const dp = {};
        deniedRows.forEach(r => {
          const p = String(r[payerCol]||"Unknown").trim();
          if (!dp[p]) dp[p] = { count:0, amount:0 };
          dp[p].count++;
          dp[p].amount += parseNum(r[outstandingCol]);
        });
        Object.entries(dp).sort((a,b) => b[1].count - a[1].count).forEach(([p,d]) => {
          summary += "    " + p + ": " + d.count + " denied | $" + d.amount.toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2}) + "\n";
        });
      }
    }
  }

  // ── Recovery-weighted prioritization (heuristic overlay) ──
  // Standard RCM collectibility rates by claim age. Clearly labeled as ESTIMATES
  // so they are distinct from source data. Lets the AI prioritize by realistically
  // recoverable dollars, not just raw outstanding.
  const bucketLikelihood = (b) => {
    const s = String(b || "").toLowerCase();
    if (/120|150|180|over\s*120|>\s*120/.test(s)) return 0.35;
    if (/90|91|over\s*90|>\s*90/.test(s))         return 0.55;
    if (/61|60|62/.test(s))                        return 0.72;
    if (/31|30/.test(s))                           return 0.85;
    if (/0\s*-?\s*30|current|<\s*30|under\s*30/.test(s)) return 0.95;
    return 0.60; // unknown age
  };

  if (bucketCol) {
    let globalRecoverable = 0, globalAtRisk = 0;
    rows.forEach(r => {
      const amt = parseNum(r[outstandingCol]);
      const lk  = bucketLikelihood(r[bucketCol]);
      globalRecoverable += amt * lk;
      globalAtRisk      += amt * (1 - lk);
    });
    summary += "\nRECOVERY-WEIGHTED OUTLOOK (ESTIMATE — heuristic collectibility by age, NOT source data; label as estimate when citing):\n";
    summary += "  Likely recoverable: ~$" + globalRecoverable.toLocaleString("en-US",{maximumFractionDigits:0}) + " of $" + totalOut.toLocaleString("en-US",{maximumFractionDigits:0}) + " (" + (globalRecoverable/totalOut*100).toFixed(0) + "%)\n";
    summary += "  At-risk / write-off exposure: ~$" + globalAtRisk.toLocaleString("en-US",{maximumFractionDigits:0}) + " (" + (globalAtRisk/totalOut*100).toFixed(0) + "%)\n";
    summary += "  Collectibility rates used: 0-30=95%, 31-60=85%, 61-90=72%, 90-120=55%, 120+=35%\n";

    if (buCol) {
      const buRec = {};
      rows.forEach(r => {
        const key = String(r[buCol] || "Unassigned").trim() || "Unassigned";
        if (!buRec[key]) buRec[key] = { out:0, rec:0 };
        const amt = parseNum(r[outstandingCol]);
        buRec[key].out += amt;
        buRec[key].rec += amt * bucketLikelihood(r[bucketCol]);
      });
      summary += "\nBUSINESS UNIT RECOVERY PRIORITY (ranked by ESTIMATED recoverable $ — where to deploy effort first):\n";
      Object.entries(buRec).sort((a,b) => b[1].rec - a[1].rec).slice(0,30).forEach(([k,d], i) => {
        summary += "  " + (i+1) + ". " + k + ": ~$" + d.rec.toLocaleString("en-US",{maximumFractionDigits:0}) + " recoverable of $" + d.out.toLocaleString("en-US",{maximumFractionDigits:0}) + " outstanding (" + (d.rec/d.out*100).toFixed(0) + "% est. collectible)\n";
      });
    }
  }

  // ── Outstanding-weighted average age (true Days-in-AR proxy) ──
  if (agingDaysCol) {
    let wsum = 0, wtot = 0;
    rows.forEach(r => {
      const amt = parseNum(r[outstandingCol]);
      const age = parseNum(r[agingDaysCol]);
      if (age > 0) { wsum += amt * age; wtot += amt; }
    });
    if (wtot > 0) {
      summary += "\nOUTSTANDING-WEIGHTED AVG CLAIM AGE: " + (wsum/wtot).toFixed(0) + " days (dollar-weighted; industry target < 40 days)\n";
      if (buCol) {
        const buAge = {};
        rows.forEach(r => {
          const key = String(r[buCol] || "Unassigned").trim() || "Unassigned";
          const amt = parseNum(r[outstandingCol]);
          const age = parseNum(r[agingDaysCol]);
          if (!buAge[key]) buAge[key] = { wsum:0, wtot:0 };
          if (age > 0) { buAge[key].wsum += amt * age; buAge[key].wtot += amt; }
        });
        summary += "  AVG AGE BY BUSINESS UNIT (worst first):\n";
        Object.entries(buAge).filter(([k,d]) => d.wtot > 0).map(([k,d]) => [k, d.wsum/d.wtot]).sort((a,b) => b[1]-a[1]).slice(0,15).forEach(([k,age]) => {
          summary += "    " + k + ": " + age.toFixed(0) + " days\n";
        });
      }
    }
  }

  // ── Example claims for the worst 3 business units (for deep-dive citations) ──
  if (buCol) {
    const buTotals = {};
    rows.forEach(r => {
      const key = String(r[buCol] || "Unassigned").trim() || "Unassigned";
      buTotals[key] = (buTotals[key] || 0) + parseNum(r[outstandingCol]);
    });
    const worst3 = Object.entries(buTotals).sort((a,b) => b[1]-a[1]).slice(0,3).map(e => e[0]);
    summary += "\nEXAMPLE CLAIMS FOR TOP 3 BUSINESS UNITS BY OUTSTANDING (cite these specific accounts in each BU deep-dive):\n";
    worst3.forEach(bu => {
      const buRows = rows.filter(r => (String(r[buCol]||"Unassigned").trim()||"Unassigned") === bu)
        .sort((a,b) => parseNum(b[outstandingCol]) - parseNum(a[outstandingCol])).slice(0,6);
      summary += "  ── " + bu + " ──\n";
      buRows.forEach(r => {
        const id     = patientCol     ? r[patientCol]      : "claim";
        const payer  = payerCol       ? r[payerCol]        : "";
        const bucket = bucketCol      ? r[bucketCol]       : "";
        const reason = denialReasonCol? r[denialReasonCol] : "";
        const cpt    = cptCol         ? r[cptCol]          : "";
        summary += "    • " + id + (payer?" | "+payer:"") + (bucket?" | "+bucket:"") + (reason?" | "+reason:"") + (cpt?" | CPT "+cpt:"") + " | $" + parseNum(r[outstandingCol]).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2}) + "\n";
      });
    });
  }

  // ── Top 25 outstanding claims ──────────────────────
  summary += "\nTOP 25 HIGHEST OUTSTANDING CLAIMS:\n";
  const topClaims = [...rows].sort((a,b) => parseNum(b[outstandingCol]) - parseNum(a[outstandingCol])).slice(0,25);
  topClaims.forEach((r, i) => {
    const id     = patientCol     ? r[patientCol]      : "#"+(i+1);
    const payer  = payerCol       ? r[payerCol]        : "";
    const bucket = bucketCol      ? r[bucketCol]       : "";
    const status = statusCol      ? r[statusCol]       : "";
    const dos    = dosCol         ? r[dosCol]          : "";
    const reason = denialReasonCol? r[denialReasonCol] : "";
    const cpt    = cptCol         ? r[cptCol]          : "";
    const bu     = buCol          ? r[buCol]           : "";
    const loc    = locationCol    ? r[locationCol]     : "";
    const amt    = parseNum(r[outstandingCol]);
    summary += "  " + (i+1) + ". " + id +
      (bu     ? " | BU: " + bu          : "") +
      (loc    ? " | Loc: " + loc        : "") +
      " | Payer: " + payer +
      " | Bucket: " + bucket +
      " | Status: " + status +
      (dos    ? " | DOS: " + dos        : "") +
      (reason ? " | Reason: " + reason  : "") +
      (cpt    ? " | CPT: " + cpt        : "") +
      " | Outstanding: $" + amt.toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2}) + "\n";
  });

  summary += "\n=== END OF PRE-COMPUTED STATISTICS ===\n";
  return summary;
}

// ── AR DOWNLOAD REPORT ──────────────────────────────
function mdToHtml(md) {
  const esc = s => s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
  const lines = md.split("\n");
  let html = "";
  let inTable = false;
  let tableHtml = "";
  let headerDone = false;
  let inList = false;

  const flushTable = () => {
    if (inTable) { html += "<div class=\"tbl-wrap\"><table>" + tableHtml + "</table></div>"; tableHtml = ""; inTable = false; headerDone = false; }
  };
  const flushList = () => {
    if (inList) { html += "</ul>"; inList = false; }
  };

  const inline = s => s
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*]+)\*/g, "<em>$1</em>")
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/&gt;\s*(.*)/g, "<span class=\"callout\">$1</span>");

  lines.forEach(raw => {
    const line = raw;
    const trimmed = line.trim();

    if (trimmed.startsWith("|") && trimmed.length > 1) {
      flushList();
      if (!inTable) { inTable = true; tableHtml = ""; headerDone = false; }
      if (trimmed.replace(/[|:\- ]/g,"") === "") {
        headerDone = true;
        return;
      }
      const cells = trimmed.split("|").slice(1,-1);
      if (!headerDone) {
        tableHtml += "<thead><tr>" + cells.map(c => "<th>" + inline(c.trim()) + "</th>").join("") + "</tr></thead><tbody>";
      } else {
        tableHtml += "<tr>" + cells.map(c => "<td>" + inline(c.trim()) + "</td>").join("") + "</tr>";
      }
      return;
    }

    flushTable();

    if (trimmed === "" || trimmed === "---") {
      flushList();
      if (trimmed === "---") html += "<hr/>";
      else html += "<div style=\"height:6px\"></div>";
      return;
    }

    if (/^#{1,3}\s/.test(trimmed)) {
      flushList();
      const level = (trimmed.match(/^#+/) || [""])[0].length;
      const text = trimmed.replace(/^#+\s*/, "");
      const tag = level === 1 ? "h1" : level === 2 ? "h2" : "h3";
      html += "<" + tag + ">" + inline(esc(text)) + "</" + tag + ">";
      return;
    }

    if (/^[-*]\s/.test(trimmed)) {
      if (!inList) { html += "<ul>"; inList = true; }
      html += "<li>" + inline(esc(trimmed.replace(/^[-*]\s/,""))) + "</li>";
      return;
    }

    if (/^\d+\.\s/.test(trimmed)) {
      flushList();
      html += "<p style=\"margin:4px 0;\">" + inline(esc(trimmed)) + "</p>";
      return;
    }

    flushList();
    html += "<p>" + inline(esc(trimmed)) + "</p>";
  });

  flushTable();
  flushList();
  return html;
}


// ── AR EXCEL EXPORT ─────────────────────────────────
function downloadARExcel() {
  if (!arState.response) return;
  const XL = typeof XLSXStyle !== "undefined" ? XLSXStyle : XLSX;
  if (!XL) return notify("Excel library not loaded", "err");

  const tool    = AR_TOOLS.find(t => t.id === arState.activeTool) || { label: "Analysis", icon: "📊" };
  const now     = new Date();
  const dateStr = (now.getMonth()+1).toString().padStart(2,"0") + "/" + now.getDate().toString().padStart(2,"0") + "/" + now.getFullYear();
  const timeStr = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  // ── Professional Style System ─────────────────────
  // Palette
  const C = {
    navyDark:   "0D1B2A",   // deepest header
    navyMid:    "1B3A5C",   // section bands
    navyLight:  "2563EB",   // accent / links
    blueTint:   "EFF6FF",   // table even rows
    blueStrip:  "DBEAFE",   // subtle highlight
    slate900:   "0F172A",   // primary text
    slate700:   "334155",
    slate500:   "64748B",
    slate200:   "E2E8F0",
    slate100:   "F1F5F9",
    slate50:    "F8FAFC",
    white:      "FFFFFF",
    green:      "059669",
    amber:      "D97706",
    orange:     "EA580C",
    amberLight: "FFF7ED",
    greenLight: "ECFDF5",
  };

  const BORDER_THIN = {
    top:    { style: "thin",   color: { rgb: C.slate200 } },
    bottom: { style: "thin",   color: { rgb: C.slate200 } },
    left:   { style: "thin",   color: { rgb: C.slate200 } },
    right:  { style: "thin",   color: { rgb: C.slate200 } }
  };
  const BORDER_MED = {
    top:    { style: "medium", color: { rgb: C.slate700 } },
    bottom: { style: "medium", color: { rgb: C.slate700 } },
    left:   { style: "medium", color: { rgb: C.slate700 } },
    right:  { style: "medium", color: { rgb: C.slate700 } }
  };
  const BORDER_ALL = BORDER_THIN;

  const F = (sz, bold, color, italic) => ({
    name: "Calibri", sz, bold: !!bold,
    color: { rgb: color || C.slate900 },
    italic: !!italic
  });

  const cell = (v, style) => ({ v, t: "s", s: style });
  const ncell = (v, style) => ({ v, t: typeof v === "number" ? "n" : "s", s: style });

  // ── Core Styles ───────────────────────────────────

  // Cover / Title
  const titleStyle = {
    font: F(20, true, C.white),
    fill: { patternType: "solid", fgColor: { rgb: C.navyDark } },
    alignment: { horizontal: "left", vertical: "center" },
    border: { bottom: { style: "medium", color: { rgb: C.navyLight } } }
  };
  const subtitleStyle = {
    font: F(10, false, "93C5FD"),
    fill: { patternType: "solid", fgColor: { rgb: C.navyDark } },
    alignment: { horizontal: "left", vertical: "center" }
  };
  const accentBarStyle = {
    fill: { patternType: "solid", fgColor: { rgb: C.navyLight } },
    border: {}
  };

  // Meta strip
  const metaLblStyle = {
    font: F(8, true, "93C5FD"),
    fill: { patternType: "solid", fgColor: { rgb: C.navyMid } },
    alignment: { horizontal: "left", vertical: "bottom" },
    border: { bottom: { style: "thin", color: { rgb: C.navyLight } } }
  };
  const metaValStyle = {
    font: F(11, true, C.white),
    fill: { patternType: "solid", fgColor: { rgb: C.navyMid } },
    alignment: { horizontal: "left", vertical: "center" },
    border: { bottom: { style: "medium", color: { rgb: C.navyLight } } }
  };
  const metaStatusStyle = {
    font: F(10, true, C.green),
    fill: { patternType: "solid", fgColor: { rgb: C.navyMid } },
    alignment: { horizontal: "center", vertical: "center" },
    border: { bottom: { style: "medium", color: { rgb: C.green } }, top: { style: "thin", color: { rgb: C.navyLight } }, left: { style: "thin", color: { rgb: C.navyLight } }, right: { style: "thin", color: { rgb: C.navyLight } } }
  };

  // Section headers
  const h1Style = {
    font: F(13, true, C.white),
    fill: { patternType: "solid", fgColor: { rgb: C.navyMid } },
    alignment: { horizontal: "left", vertical: "center", wrapText: false },
    border: { bottom: { style: "medium", color: { rgb: C.navyLight } }, top: { style: "medium", color: { rgb: C.navyMid } } }
  };
  const h2Style = {
    font: F(11, true, C.navyMid),
    fill: { patternType: "solid", fgColor: { rgb: C.blueTint } },
    alignment: { horizontal: "left", vertical: "center", wrapText: true },
    border: { left: { style: "medium", color: { rgb: C.navyLight } }, bottom: { style: "thin", color: { rgb: C.blueStrip } }, top: { style: "thin", color: { rgb: C.blueStrip } } }
  };
  const h3Style = {
    font: F(10, true, C.slate700),
    fill: { patternType: "solid", fgColor: { rgb: C.slate50 } },
    alignment: { horizontal: "left", vertical: "center", wrapText: true },
    border: { left: { style: "medium", color: { rgb: C.slate500 } }, bottom: { style: "thin", color: { rgb: C.slate200 } } }
  };

  // Tables — header / rows
  const tblHdrStyle = {
    font: F(9, true, C.white),
    fill: { patternType: "solid", fgColor: { rgb: C.navyDark } },
    alignment: { horizontal: "center", vertical: "center", wrapText: true },
    border: { top: { style: "medium", color: { rgb: C.navyLight } }, bottom: { style: "medium", color: { rgb: C.navyLight } }, left: { style: "thin", color: { rgb: C.navyMid } }, right: { style: "thin", color: { rgb: C.navyMid } } }
  };
  const tblHdrNumStyle = {   // right-aligned for number columns
    font: F(9, true, C.white),
    fill: { patternType: "solid", fgColor: { rgb: C.navyDark } },
    alignment: { horizontal: "right", vertical: "center", wrapText: true },
    border: { top: { style: "medium", color: { rgb: C.navyLight } }, bottom: { style: "medium", color: { rgb: C.navyLight } }, left: { style: "thin", color: { rgb: C.navyMid } }, right: { style: "thin", color: { rgb: C.navyMid } } }
  };
  const tblEvenStyle = {
    font: F(10, false, C.slate900),
    fill: { patternType: "solid", fgColor: { rgb: C.blueTint } },
    alignment: { horizontal: "left", vertical: "center", wrapText: false },
    border: BORDER_THIN
  };
  const tblEvenNumStyle = {
    font: F(10, false, C.slate900),
    fill: { patternType: "solid", fgColor: { rgb: C.blueTint } },
    alignment: { horizontal: "right", vertical: "center", wrapText: false },
    border: BORDER_THIN
  };
  const tblOddStyle = {
    font: F(10, false, C.slate900),
    fill: { patternType: "solid", fgColor: { rgb: C.white } },
    alignment: { horizontal: "left", vertical: "center", wrapText: false },
    border: BORDER_THIN
  };
  const tblOddNumStyle = {
    font: F(10, false, C.slate900),
    fill: { patternType: "solid", fgColor: { rgb: C.white } },
    alignment: { horizontal: "right", vertical: "center", wrapText: false },
    border: BORDER_THIN
  };
  const tblTotalStyle = {   // summary / total rows
    font: F(10, true, C.navyMid),
    fill: { patternType: "solid", fgColor: { rgb: C.blueStrip } },
    alignment: { horizontal: "left", vertical: "center" },
    border: { top: { style: "medium", color: { rgb: C.navyLight } }, bottom: { style: "medium", color: { rgb: C.navyLight } }, left: BORDER_THIN.left, right: BORDER_THIN.right }
  };

  // Body text
  const paraStyle = {
    font: F(10, false, C.slate700),
    fill: { patternType: "solid", fgColor: { rgb: C.white } },
    alignment: { horizontal: "left", vertical: "top", wrapText: true }
  };
  const bulletStyle = {
    font: F(10, false, C.slate700),
    fill: { patternType: "solid", fgColor: { rgb: C.white } },
    alignment: { horizontal: "left", vertical: "top", wrapText: true },
    border: { left: { style: "thin", color: { rgb: C.blueStrip } } }
  };
  const calloutStyle = {
    font: F(10, false, C.amber, true),
    fill: { patternType: "solid", fgColor: { rgb: C.amberLight } },
    alignment: { horizontal: "left", vertical: "top", wrapText: true },
    border: { left: { style: "medium", color: { rgb: C.orange } } }
  };

  // Input / data display
  const sectionBandStyle = {
    font: F(9, true, C.white),
    fill: { patternType: "solid", fgColor: { rgb: C.slate700 } },
    alignment: { horizontal: "left", vertical: "center" },
    border: { bottom: { style: "thin", color: { rgb: C.navyLight } } }
  };
  const inputDataStyle = {
    font: { name: "Courier New", sz: 9, color: { rgb: C.slate700 } },
    fill: { patternType: "solid", fgColor: { rgb: C.slate50 } },
    alignment: { horizontal: "left", vertical: "top", wrapText: true },
    border: { left: { style: "medium", color: { rgb: C.navyLight } }, bottom: { style: "thin", color: { rgb: C.slate200 } } }
  };

  // Footer
  const footerLeftStyle = {
    font: F(9, false, C.slate500),
    fill: { patternType: "solid", fgColor: { rgb: C.slate100 } },
    alignment: { horizontal: "left", vertical: "center" },
    border: { top: { style: "medium", color: { rgb: C.slate200 } } }
  };
  const footerRightStyle = {
    font: F(9, false, C.slate500),
    fill: { patternType: "solid", fgColor: { rgb: C.slate100 } },
    alignment: { horizontal: "right", vertical: "center" },
    border: { top: { style: "medium", color: { rgb: C.slate200 } } }
  };
  const footerConfStyle = {
    font: F(8, true, C.amber),
    fill: { patternType: "solid", fgColor: { rgb: C.slate100 } },
    alignment: { horizontal: "center", vertical: "center" },
    border: { top: { style: "medium", color: { rgb: C.slate200 } } }
  };

  const stripMd = s => s
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/^[-*]\s/, "\u2022  ")
    .replace(/^\d+\.\s/, "")
    .replace(/^&gt;\s*/, "\u26A0  ")
    .replace(/^>\s*/, "\u26A0  ");

  // Helper: detect if a cell value looks numeric ($, %, number)
  const isNumericCell = v => /^[\$\d\-\(\+]/.test(String(v).trim()) || /\%$/.test(String(v).trim());

  // ── Layout ────────────────────────────────────────
  // 6 columns: A=gutter(2), B=main(36), C(20), D(18), E(16), F(14)
  const NCOLS = 6;
  const E_ = (s) => cell("", s || { fill: { patternType: "solid", fgColor: { rgb: C.white } } });
  const wsData = [];
  const merges = [];
  const addRow  = (cells, hPt) => { while (cells.length < NCOLS) cells.push(E_()); wsData.push({ cells, hPt: hPt || 18 }); };
  const addMerge = (r1, r2, c1, c2) => merges.push({ s: { r: r1, c: c1 || 0 }, e: { r: r2, c: c2 !== undefined ? c2 : NCOLS - 1 } });

  // ── COVER BLOCK ───────────────────────────────────
  // Accent top bar (3px visual band)
  addRow(Array(NCOLS).fill(cell("", accentBarStyle)), 4);

  // Title row
  addRow([
    cell("", { fill: { patternType: "solid", fgColor: { rgb: C.navyDark } } }),
    cell(tool.icon + "  " + tool.label.toUpperCase(), titleStyle),
    cell("", titleStyle), cell("", titleStyle), cell("", titleStyle), cell("", titleStyle)
  ], 40);

  // Subtitle row
  addRow([
    cell("", { fill: { patternType: "solid", fgColor: { rgb: C.navyDark } } }),
    cell("AR Analysis Hub  ·  Insights by Hemanth Maddisetty  ·  Senior Quality Outcome and Improvement Analyst", subtitleStyle),
    cell("", subtitleStyle), cell("", subtitleStyle), cell("", subtitleStyle), cell("", subtitleStyle)
  ], 20);

  // Spacer
  addRow(Array(NCOLS).fill(cell("", { fill: { patternType: "solid", fgColor: { rgb: C.navyDark } } })), 6);

  // Meta strip — label row
  addRow([
    cell("", { fill: { patternType: "solid", fgColor: { rgb: C.navyMid } } }),
    cell("REPORT TYPE", metaLblStyle),
    cell("PREPARED BY", metaLblStyle),
    cell("DATE", metaLblStyle),
    cell("TIME", metaLblStyle),
    cell("STATUS", metaLblStyle)
  ], 16);
  // Meta strip — value row
  addRow([
    cell("", { fill: { patternType: "solid", fgColor: { rgb: C.navyMid } } }),
    cell(tool.label, metaValStyle),
    cell("Hemanth Maddisetty", metaValStyle),
    cell(dateStr, metaValStyle),
    cell(timeStr, metaValStyle),
    cell("✔  Complete", metaStatusStyle)
  ], 26);

  // Divider
  addRow(Array(NCOLS).fill(cell("", { fill: { patternType: "solid", fgColor: { rgb: C.navyLight } } })), 3);
  addRow(Array(NCOLS).fill(E_()), 10);

  // ── INPUT DATA SECTION ────────────────────────────
  addRow([
    cell("", E_().s),
    cell("  INPUT DATA PROVIDED", sectionBandStyle),
    cell("", sectionBandStyle), cell("", sectionBandStyle), cell("", sectionBandStyle), cell("", sectionBandStyle)
  ], 20);
  const inputLines = arState.input.slice(0, 800).split("\n").slice(0, 12);
  inputLines.forEach(ln => addRow([
    cell("", { fill: { patternType: "solid", fgColor: { rgb: C.navyLight } }, border: {} }),
    cell(ln, inputDataStyle),
    cell("", inputDataStyle), cell("", inputDataStyle), cell("", inputDataStyle), cell("", inputDataStyle)
  ], 15));
  if (arState.input.length > 800) addRow([
    E_(),
    cell("[ … additional data truncated for display ]", { font: F(9, false, C.slate500, true), fill: { patternType: "solid", fgColor: { rgb: C.slate50 } }, alignment: { horizontal: "left" } }),
    E_(), E_(), E_(), E_()
  ], 14);

  addRow(Array(NCOLS).fill(E_()), 10);

  // ── ANALYSIS SECTION HEADER ───────────────────────
  addRow([
    cell("", E_().s),
    cell("  ANALYSIS & RECOMMENDATIONS", sectionBandStyle),
    cell("", sectionBandStyle), cell("", sectionBandStyle), cell("", sectionBandStyle), cell("", sectionBandStyle)
  ], 20);
  addRow(Array(NCOLS).fill(E_()), 6);

  // Parse markdown response
  const lines = arState.response.split("\n");
  let inTable = false, tableHeaders = [], tableRowCount = 0;

  // ── Drill-down tracking ──────────────────────────
  const drillLinks  = []; // { rowIdx, colIdx, sheetName }
  const drillSheets = {}; // sheetName → filtered raw rows
  let curTblCountCol = -1; // index of "Number of Claims" type column
  const usedSheetNames = new Set(["AR Analysis Report"]);

  function makeSafeSheetName(label) {
    let sn = label.replace(/[\\\/\?\*\[\]:]/g, "-").trim().slice(0, 28);
    if (!sn) sn = "Detail";
    let candidate = sn, suffix = 2;
    while (usedSheetNames.has(candidate)) candidate = sn.slice(0, 25) + "_" + (suffix++);
    usedSheetNames.add(candidate);
    return candidate;
  }

  lines.forEach(raw => {
    const trimmed = raw.trim();

    if (trimmed.startsWith("|") && trimmed.length > 1) {
      if (!inTable) { inTable = true; tableHeaders = []; tableRowCount = 0; curTblCountCol = -1; }
      if (trimmed.replace(/[|:\- ]/g,"") === "") return;
      const cells = trimmed.split("|").slice(1,-1).map(c => c.trim());
      if (tableHeaders.length === 0) {
        tableHeaders = cells;
        curTblCountCol = cells.findIndex(c => /num.*claim|#.*claim|claim.*count|^claims$|^count$|^#$/i.test(c.replace(/\s+/g," ")));
        // Detect numeric columns by header name
        const hdrRow = [cell("", { fill: { patternType: "solid", fgColor: { rgb: C.navyDark } } })];
        cells.forEach(c => {
          const isNum = /amount|balance|billed|paid|count|claims|#|%|rate|total|outstanding/i.test(c);
          hdrRow.push(cell(stripMd(c), isNum ? tblHdrNumStyle : tblHdrStyle));
        });
        while (hdrRow.length < NCOLS) hdrRow.push(cell("", tblHdrStyle));
        addRow(hdrRow.slice(0, NCOLS), 24);
      } else {
        tableRowCount++;
        const isEven = tableRowCount % 2 === 0;
        // Detect total/subtotal rows
        const isTotalRow = /^(total|subtotal|grand total|sum)/i.test(cells[0] || "");
        const dataRow = [cell("", { fill: { patternType: "solid", fgColor: { rgb: isEven ? C.blueTint : C.white } } })];
        cells.forEach((c, ci) => {
          const v = stripMd(c);
          const numLike = isNumericCell(v) || (tableHeaders[ci] && /amount|balance|billed|paid|count|claims|#|%|rate|total|outstanding/i.test(tableHeaders[ci]));
          let st;
          if (isTotalRow)    st = tblTotalStyle;
          else if (isEven)   st = numLike ? tblEvenNumStyle : tblEvenStyle;
          else               st = numLike ? tblOddNumStyle  : tblOddStyle;
          dataRow.push(cell(v, st));
        });
        while (dataRow.length < NCOLS) dataRow.push(cell("", isEven ? tblEvenStyle : tblOddStyle));
        addRow(dataRow.slice(0, NCOLS), 20);

        // ── Drill-link: if we have a count column and raw data ──
        if (curTblCountCol >= 0 && arRawSheetData && arRawSheetData.rows.length) {
          const labelVal = stripMd(cells[0] || "").trim();
          if (labelVal) {
            const matchRows = arRawSheetData.rows.filter(r =>
              Object.values(r).some(v => String(v).trim().toLowerCase() === labelVal.toLowerCase())
            );
            if (matchRows.length > 0) {
              const sn = makeSafeSheetName(labelVal);
              drillSheets[sn] = matchRows;
              drillLinks.push({ rowIdx: wsData.length - 1, colIdx: curTblCountCol + 2, sheetName: sn });
            }
          }
        }
      }
      return;
    }

    if (inTable) { inTable = false; tableHeaders = []; curTblCountCol = -1; addRow(Array(NCOLS).fill(E_()), 8); }

    if (trimmed === "" || trimmed === "---") {
      addRow(Array(NCOLS).fill(E_()), trimmed === "---" ? 3 : 8);
      return;
    }

    if (/^#{1}\s/.test(trimmed)) {
      const txt = trimmed.replace(/^#+\s*/,"");
      addRow(Array(NCOLS).fill(cell("", h1Style)).map((c,i) => i===1 ? cell("  " + stripMd(txt).toUpperCase(), h1Style) : c), 28);
      return;
    }
    if (/^#{2}\s/.test(trimmed)) {
      const txt = trimmed.replace(/^#+\s*/,"");
      addRow([
        cell("", { fill: { patternType: "solid", fgColor: { rgb: C.navyLight } } }),
        cell("  " + stripMd(txt), h2Style),
        cell("", h2Style), cell("", h2Style), cell("", h2Style), cell("", h2Style)
      ], 24);
      return;
    }
    if (/^#{3}\s/.test(trimmed)) {
      const txt = trimmed.replace(/^#+\s*/,"");
      addRow([
        cell("", { fill: { patternType: "solid", fgColor: { rgb: C.slate500 } } }),
        cell("  " + stripMd(txt), h3Style),
        cell("", h3Style), cell("", h3Style), cell("", h3Style), cell("", h3Style)
      ], 20);
      return;
    }
    if (/^[-*]\s/.test(trimmed)) {
      addRow([
        cell("", { fill: { patternType: "solid", fgColor: { rgb: C.blueStrip } } }),
        cell("    \u2022  " + stripMd(trimmed.replace(/^[-*]\s/,"")), bulletStyle),
        cell("", bulletStyle), cell("", bulletStyle), cell("", bulletStyle), cell("", bulletStyle)
      ], 18);
      return;
    }
    if (/^(&gt;|>)\s/.test(trimmed)) {
      addRow([
        cell("", { fill: { patternType: "solid", fgColor: { rgb: C.orange } } }),
        cell("  " + stripMd(trimmed), calloutStyle),
        cell("", calloutStyle), cell("", calloutStyle), cell("", calloutStyle), cell("", calloutStyle)
      ], 20);
      return;
    }
    if (trimmed !== "") {
      addRow([
        E_(),
        cell(stripMd(trimmed), paraStyle),
        cell("", paraStyle), cell("", paraStyle), cell("", paraStyle), cell("", paraStyle)
      ], 18);
    }
  });

  // ── FOOTER ────────────────────────────────────────
  addRow(Array(NCOLS).fill(E_()), 10);
  addRow(Array(NCOLS).fill(cell("", { fill: { patternType: "solid", fgColor: { rgb: C.slate200 } } })), 2);
  addRow([
    cell("", footerLeftStyle),
    cell("AR Analysis Hub  ·  Insights by Hemanth Maddisetty", footerLeftStyle),
    cell("", footerLeftStyle),
    cell("CONFIDENTIAL — FOR INTERNAL USE ONLY", footerConfStyle),
    cell("", footerRightStyle),
    cell(tool.label + "  ·  " + dateStr, footerRightStyle)
  ], 18);
  addRow(Array(NCOLS).fill(cell("", { fill: { patternType: "solid", fgColor: { rgb: C.navyLight } } })), 3);

  // ── Build worksheet ──────────────────────────────
  const aoa = wsData.map(r => r.cells);
  const ws  = XL.utils.aoa_to_sheet(aoa);

  // ── Column widths: A=gutter(2), B=main(46), C(22), D(20), E(16), F(14)
  ws["!cols"] = [
    { wch: 2 },
    { wch: 46 },
    { wch: 22 },
    { wch: 20 },
    { wch: 16 },
    { wch: 14 }
  ];

  // ── Row heights ───────────────────────────────────
  ws["!rows"] = wsData.map(r => ({ hpt: r.hPt }));

  // ── Freeze panes: freeze first 9 rows (cover + meta block) ──
  ws["!sheetViews"] = [{ state: "frozen", ySplit: 9, topLeftCell: "A10", activeCell: "B10" }];

  // ── Merges ────────────────────────────────────────
  // Top accent bar (row 0), title (row 1), subtitle (row 2), spacer (row 3)
  [0, 1, 2, 3].forEach(r => addMerge(r, r, 0, NCOLS - 1));
  // Meta label and value rows (rows 4 & 5) — each cell is individual, no merge needed
  // Divider rows (6, 7)
  [6, 7].forEach(r => addMerge(r, r, 0, NCOLS - 1));

  // Section bands, input data lines, analysis header, headings, paras, bullets, callouts
  wsData.forEach((row, ri) => {
    const s0 = row.cells[0] && row.cells[0].s;
    const v1 = row.cells[1] && row.cells[1].v;
    const s1 = row.cells[1] && row.cells[1].s;

    // Section band rows → merge cols 1–5
    if (s1 === sectionBandStyle) { addMerge(ri, ri, 1, NCOLS - 1); return; }
    // Input data lines → merge cols 1–5
    if (s1 === inputDataStyle)   { addMerge(ri, ri, 1, NCOLS - 1); return; }
    // H1 → merge cols 1–5
    if (s1 === h1Style)          { addMerge(ri, ri, 1, NCOLS - 1); return; }
    // H2 → merge cols 1–5
    if (s1 === h2Style)          { addMerge(ri, ri, 1, NCOLS - 1); return; }
    // H3 → merge cols 1–5
    if (s1 === h3Style)          { addMerge(ri, ri, 1, NCOLS - 1); return; }
    // Para, bullet, callout → merge cols 1–5
    if (s1 === paraStyle || s1 === bulletStyle || s1 === calloutStyle) { addMerge(ri, ri, 1, NCOLS - 1); return; }
    // Footer rows → handled individually
  });

  ws["!merges"] = merges;

  // ── Print setup ───────────────────────────────────
  ws["!pageSetup"] = { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9 };
  ws["!margins"]   = { left: 0.5, right: 0.5, top: 0.75, bottom: 0.75, header: 0.3, footer: 0.3 };

  // ── Apply drill-down hyperlinks on the summary sheet ─
  const drillLinkStyle = {
    font: { name: "Calibri", sz: 10, bold: true, color: { rgb: "1D4ED8" }, underline: true },
    fill: { patternType: "solid", fgColor: { rgb: "DBEAFE" } },
    alignment: { horizontal: "center", vertical: "center" },
    border: BORDER_ALL
  };
  drillLinks.forEach(({ rowIdx, colIdx, sheetName }) => {
    const addr = XL.utils.encode_cell({ r: rowIdx, c: colIdx });
    if (ws[addr]) {
      ws[addr].l = { Target: "#'" + sheetName + "'!A1" };
      ws[addr].s = drillLinkStyle;
    }
  });

  const wb = XL.utils.book_new();
  XL.utils.book_append_sheet(wb, ws, "AR Analysis Report");

  // ── Build drill-down detail sheets ──────────────
  if (arRawSheetData && Object.keys(drillSheets).length > 0) {
    const drillHdrStyle = {
      font: { name: "Calibri", sz: 10, bold: true, color: { rgb: "FFFFFF" } },
      fill: { patternType: "solid", fgColor: { rgb: "1E3A5F" } },
      alignment: { horizontal: "center", vertical: "center", wrapText: true },
      border: BORDER_MED
    };
    const drillEvenStyle = {
      font: { name: "Calibri", sz: 10, color: { rgb: "1E293B" } },
      fill: { patternType: "solid", fgColor: { rgb: "F8FAFC" } },
      alignment: { horizontal: "left", vertical: "center", wrapText: false },
      border: BORDER_ALL
    };
    const drillOddStyle = {
      font: { name: "Calibri", sz: 10, color: { rgb: "1E293B" } },
      fill: { patternType: "solid", fgColor: { rgb: "FFFFFF" } },
      alignment: { horizontal: "left", vertical: "center", wrapText: false },
      border: BORDER_ALL
    };
    const backLinkStyle = {
      font: { name: "Calibri", sz: 10, color: { rgb: "1D4ED8" }, underline: true },
      fill: { patternType: "solid", fgColor: { rgb: "FFFFFF" } },
      alignment: { horizontal: "left", vertical: "center" }
    };

    Object.entries(drillSheets).forEach(([sheetName, matchRows]) => {
      if (!matchRows || !matchRows.length) return;
      const hdrs = arRawSheetData.headers;

      // Title row + header row + data rows
      const sheetAoa = [
        [sheetName + " — " + matchRows.length + " Claim(s)"],
        hdrs,
        ...matchRows.map(r => hdrs.map(h => r[h] !== undefined ? r[h] : ""))
      ];
      const dws = XL.utils.aoa_to_sheet(sheetAoa);

      // Style title row (row 0) — merged across all columns
      const titleCellAddr = XL.utils.encode_cell({ r: 0, c: 0 });
      if (dws[titleCellAddr]) {
        dws[titleCellAddr].s = {
          font: { name: "Calibri", sz: 13, bold: true, color: { rgb: "FFFFFF" } },
          fill: { patternType: "solid", fgColor: { rgb: "0F172A" } },
          alignment: { horizontal: "left", vertical: "center" }
        };
      }
      if (!dws["!merges"]) dws["!merges"] = [];
      dws["!merges"].push({ s: { r: 0, c: 0 }, e: { r: 0, c: Math.max(hdrs.length - 1, 0) } });

      // Style header row (row 1)
      hdrs.forEach((h, ci) => {
        const addr = XL.utils.encode_cell({ r: 1, c: ci });
        if (dws[addr]) dws[addr].s = drillHdrStyle;
      });

      // Style data rows (row 2+)
      matchRows.forEach((r, ri) => {
        const st = ri % 2 === 0 ? drillEvenStyle : drillOddStyle;
        hdrs.forEach((h, ci) => {
          const addr = XL.utils.encode_cell({ r: ri + 2, c: ci });
          if (dws[addr]) dws[addr].s = st;
        });
      });

      // Back-link to summary
      const backRow = matchRows.length + 4;
      const backAddr = XL.utils.encode_cell({ r: backRow, c: 0 });
      dws[backAddr] = {
        v: "\u2190 Back to AR Analysis Report",
        t: "s",
        l: { Target: "#'AR Analysis Report'!A1" },
        s: backLinkStyle
      };
      // Expand !ref to include back-link row
      const existingRange = XL.utils.decode_range(dws["!ref"] || "A1:A1");
      existingRange.e.r = Math.max(existingRange.e.r, backRow);
      dws["!ref"] = XL.utils.encode_range(existingRange);

      // Auto column widths
      dws["!cols"] = hdrs.map((h, ci) => {
        const maxContentLen = Math.max(
          h.length,
          ...matchRows.slice(0, 200).map(r => String(r[h] || "").length)
        );
        return { wch: Math.min(Math.max(maxContentLen + 2, 10), 42) };
      });

      // Freeze panes below header row (SheetJS correct syntax)
      dws["!sheetViews"] = [{ state: "frozen", ySplit: 2, topLeftCell: "A3", activeCell: "A3" }];

      XL.utils.book_append_sheet(wb, dws, sheetName);
    });
  }

  // ── Bullet-point fallback: if the AI used bullets instead of tables ──────
  // Parse lines like: "•  Follow Up: 312 claims | $105,443.17 (57.7%...)"
  // and build drill-down sheets from arRawSheetData even without markdown tables
  if (Object.keys(drillSheets).length === 0 && arRawSheetData && arRawSheetData.rows.length) {
    const bulletDrillHdrStyle = {
      font: { name: "Calibri", sz: 10, bold: true, color: { rgb: "FFFFFF" } },
      fill: { patternType: "solid", fgColor: { rgb: "1E3A5F" } },
      alignment: { horizontal: "center", vertical: "center", wrapText: true },
      border: BORDER_MED
    };
    const bulletDrillEvenStyle = {
      font: { name: "Calibri", sz: 10, color: { rgb: "1E293B" } },
      fill: { patternType: "solid", fgColor: { rgb: "F8FAFC" } },
      alignment: { horizontal: "left", vertical: "center" },
      border: BORDER_ALL
    };
    const bulletDrillOddStyle = {
      font: { name: "Calibri", sz: 10, color: { rgb: "1E293B" } },
      fill: { patternType: "solid", fgColor: { rgb: "FFFFFF" } },
      alignment: { horizontal: "left", vertical: "center" },
      border: BORDER_ALL
    };
    const bulletBackStyle = {
      font: { name: "Calibri", sz: 10, color: { rgb: "1D4ED8" }, underline: true },
      fill: { patternType: "solid", fgColor: { rgb: "FFFFFF" } },
      alignment: { horizontal: "left", vertical: "center" }
    };

    // Match bullet lines: "• Label: NNN claims | $..."  or  "- Label: NNN claims..."
    // Capture: label (group 1), count (group 2)
    const bulletRe = /^[\s•\-\*]+(.+?):\s*(\d+)\s+claims?/i;
    const allResponseLines = arState.response.split("\n");
    const seenBulletLabels = new Set();
    let bulletDrillCount = 0;

    allResponseLines.forEach(line => {
      const m = line.match(bulletRe);
      if (!m) return;
      const labelVal = m[1].trim();
      if (!labelVal || seenBulletLabels.has(labelVal.toLowerCase())) return;
      seenBulletLabels.add(labelVal.toLowerCase());

      // Filter raw rows matching this label in any column
      const matchRows = arRawSheetData.rows.filter(r =>
        Object.values(r).some(v => String(v).trim().toLowerCase() === labelVal.toLowerCase())
      );
      if (!matchRows.length) return;

      const sn = makeSafeSheetName(labelVal);
      const hdrs = arRawSheetData.headers;
      const sheetAoa = [
        [labelVal + " — " + matchRows.length + " Claim(s)"],
        hdrs,
        ...matchRows.map(r => hdrs.map(h => r[h] !== undefined ? r[h] : ""))
      ];
      const dws = XL.utils.aoa_to_sheet(sheetAoa);

      // Title row
      const tcAddr = XL.utils.encode_cell({ r: 0, c: 0 });
      if (dws[tcAddr]) dws[tcAddr].s = {
        font: { name: "Calibri", sz: 13, bold: true, color: { rgb: "FFFFFF" } },
        fill: { patternType: "solid", fgColor: { rgb: "0F172A" } },
        alignment: { horizontal: "left", vertical: "center" }
      };
      if (!dws["!merges"]) dws["!merges"] = [];
      dws["!merges"].push({ s: { r: 0, c: 0 }, e: { r: 0, c: Math.max(hdrs.length - 1, 0) } });

      // Header row
      hdrs.forEach((h, ci) => {
        const addr = XL.utils.encode_cell({ r: 1, c: ci });
        if (dws[addr]) dws[addr].s = bulletDrillHdrStyle;
      });

      // Data rows
      matchRows.forEach((r, ri) => {
        const st = ri % 2 === 0 ? bulletDrillEvenStyle : bulletDrillOddStyle;
        hdrs.forEach((h, ci) => {
          const addr = XL.utils.encode_cell({ r: ri + 2, c: ci });
          if (dws[addr]) dws[addr].s = st;
        });
      });

      // Back link
      const bRow = matchRows.length + 4;
      const bAddr = XL.utils.encode_cell({ r: bRow, c: 0 });
      dws[bAddr] = { v: "\u2190 Back to AR Analysis Report", t: "s", l: { Target: "#'AR Analysis Report'!A1" }, s: bulletBackStyle };
      const rng = XL.utils.decode_range(dws["!ref"] || "A1:A1");
      rng.e.r = Math.max(rng.e.r, bRow);
      dws["!ref"] = XL.utils.encode_range(rng);

      // Column widths
      dws["!cols"] = hdrs.map((h, ci) => {
        const mx = Math.max(h.length, ...matchRows.slice(0, 200).map(r => String(r[h] || "").length));
        return { wch: Math.min(Math.max(mx + 2, 10), 42) };
      });
      dws["!sheetViews"] = [{ state: "frozen", ySplit: 2, topLeftCell: "A3", activeCell: "A3" }];

      XL.utils.book_append_sheet(wb, dws, sn);
      bulletDrillCount++;
    });

    if (bulletDrillCount > 0) {
      // Add a navigation index sheet so users can see all drill sheets
      const idxAoa = [
        ["AR Analysis — Drill-Down Index"],
        ["Sheet Name", "Claims", "Navigate"],
        ...wb.SheetNames.filter(n => n !== "AR Analysis Report").map(n => [n, "", "Click sheet tab at bottom to navigate"])
      ];
      const idxWs = XL.utils.aoa_to_sheet(idxAoa);
      // Style title
      const idxTitleAddr = XL.utils.encode_cell({ r: 0, c: 0 });
      if (idxWs[idxTitleAddr]) idxWs[idxTitleAddr].s = {
        font: { name: "Calibri", sz: 14, bold: true, color: { rgb: "FFFFFF" } },
        fill: { patternType: "solid", fgColor: { rgb: "0F172A" } },
        alignment: { horizontal: "left", vertical: "center" }
      };
      if (!idxWs["!merges"]) idxWs["!merges"] = [];
      idxWs["!merges"].push({ s: { r: 0, c: 0 }, e: { r: 0, c: 2 } });
      // Add hyperlinks from index to each sheet
      wb.SheetNames.filter(n => n !== "AR Analysis Report").forEach((n, i) => {
        const linkAddr = XL.utils.encode_cell({ r: i + 2, c: 0 });
        if (idxWs[linkAddr]) {
          idxWs[linkAddr].l = { Target: "#'" + n + "'!A1" };
          idxWs[linkAddr].s = { font: { name: "Calibri", sz: 11, color: { rgb: "1D4ED8" }, underline: true }, fill: { patternType: "solid", fgColor: { rgb: "EFF6FF" } }, alignment: { horizontal: "left", vertical: "center" } };
        }
      });
      idxWs["!cols"] = [{ wch: 35 }, { wch: 12 }, { wch: 42 }];

      // Append index sheet safely (no splice - it breaks workbook structure)
      XL.utils.book_append_sheet(wb, idxWs, "Drill-Down Index");
    }
  }

  const fname = "TeamEGO_AR_Report_" + arState.activeTool + "_" + now.getFullYear() + (now.getMonth()+1).toString().padStart(2,"0") + now.getDate().toString().padStart(2,"0") + ".xlsx";
  XL.writeFile(wb, fname);
  const drillCount = wb.SheetNames.filter(n => n !== "AR Analysis Report" && n !== "Drill-Down Index").length;
  notify("✅ Excel downloaded" + (drillCount > 0 ? " · " + drillCount + " drill-down sheet(s) — click sheet tabs to navigate!" : ""));
}

function downloadARReport() {
  if (!arState.response) return;
  const tool    = AR_TOOLS.find(t => t.id === arState.activeTool) || { label: "Analysis", icon: "📊" };
  const now     = new Date();
  const dateStr = (now.getMonth()+1).toString().padStart(2,"0") + "/" + now.getDate().toString().padStart(2,"0") + "/" + now.getFullYear();
  const timeStr = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const bodyHtml = mdToHtml(arState.response);
  const inputSnippet = arState.input.slice(0,600).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>AR Analysis Report — ${tool.label}</title>
<style>
*{box-sizing:border-box;margin:0;padding:0;}
body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#F1F5F9;color:#1E293B;font-size:13px;}
.page{max-width:900px;margin:0 auto;background:#fff;box-shadow:0 2px 24px rgba(0,0,0,.08);}
.header{background:#0F172A;padding:36px 48px 28px;}
.hbrand{font-size:9px;letter-spacing:3px;color:#475569;text-transform:uppercase;margin-bottom:8px;}
.htitle{font-size:24px;font-weight:800;color:#F8FAFC;margin-bottom:5px;}
.hmeta{font-size:11px;color:#64748B;margin-bottom:12px;}
.hbadge{display:inline-block;background:rgba(59,130,246,0.18);color:#93C5FD;border-radius:4px;padding:3px 12px;font-size:10px;font-weight:700;letter-spacing:.5px;}
.meta-row{background:#1E293B;padding:14px 48px;display:flex;gap:32px;flex-wrap:wrap;border-bottom:1px solid #334155;}
.meta-item{display:flex;flex-direction:column;gap:2px;}
.meta-lbl{font-size:8px;letter-spacing:2px;color:#475569;text-transform:uppercase;}
.meta-val{font-size:12px;font-weight:700;color:#E2E8F0;}
.body{padding:36px 48px;}
.sec{margin-bottom:32px;}
.sec-title{font-size:9px;font-weight:800;color:#94A3B8;text-transform:uppercase;letter-spacing:2px;border-bottom:1px solid #E2E8F0;padding-bottom:8px;margin-bottom:16px;}
.input-box{background:#F8FAFC;border:1px solid #E2E8F0;border-left:3px solid #3B82F6;border-radius:0 6px 6px 0;padding:12px 16px;font-size:11px;color:#64748B;line-height:1.7;font-family:monospace;white-space:pre-wrap;max-height:160px;overflow:hidden;}
.content h1{font-size:16px;font-weight:800;color:#0F172A;margin:22px 0 8px;padding-bottom:6px;border-bottom:2px solid #EF444420;}
.content h2{font-size:14px;font-weight:700;color:#1E293B;margin:18px 0 8px;padding-left:10px;border-left:3px solid #3B82F6;}
.content h3{font-size:12px;font-weight:700;color:#334155;margin:14px 0 6px;padding-left:10px;border-left:2px solid #CBD5E1;}
.content p{font-size:12px;line-height:1.85;color:#334155;margin:6px 0;}
.content strong{font-weight:700;color:#0F172A;}
.content em{font-style:italic;color:#475569;}
.content code{background:#F1F5F9;border:1px solid #E2E8F0;border-radius:3px;padding:1px 5px;font-size:11px;font-family:monospace;}
.content ul{margin:8px 0 8px 20px;}
.content li{font-size:12px;line-height:1.8;color:#334155;margin-bottom:3px;}
.content hr{border:none;border-top:1px solid #E2E8F0;margin:20px 0;}
.content .callout{display:block;background:#FFF7ED;border-left:3px solid #F97316;border-radius:0 6px 6px 0;padding:10px 14px;font-size:12px;color:#92400E;margin:10px 0;font-style:italic;}
.tbl-wrap{overflow-x:auto;margin:12px 0;}
table{width:100%;border-collapse:collapse;font-size:11px;}
thead tr{background:#0F172A;}
th{padding:9px 12px;text-align:left;color:#94A3B8;font-size:9px;font-weight:700;letter-spacing:1px;text-transform:uppercase;white-space:nowrap;}
tbody tr:nth-child(even){background:#F8FAFC;}
tbody tr:hover{background:#EFF6FF;}
td{padding:8px 12px;border-bottom:1px solid #F1F5F9;color:#334155;line-height:1.4;}
td strong{color:#0F172A;}
.footer{background:#F8FAFC;border-top:1px solid #E2E8F0;padding:14px 48px;display:flex;justify-content:space-between;align-items:center;}
.footer-l{font-size:10px;color:#94A3B8;}
.footer-r{font-size:10px;color:#94A3B8;text-align:right;}
.confidential{display:inline-block;background:#FEF2F2;color:#B91C1C;border-radius:3px;padding:1px 7px;font-size:9px;font-weight:700;letter-spacing:1px;text-transform:uppercase;margin-left:6px;}
@media print{
  body{background:#fff;}
  .page{box-shadow:none;max-width:100%;}
  @page{margin:1.5cm 2cm;}
}
</style>
</head>
<body>
<div class="page">
  <div class="header">
    <div class="hbrand">Team EGO · AR Analysis Hub</div>
    <div class="htitle">${tool.icon} ${tool.label}</div>
    <div class="hmeta">Generated on ${dateStr} at ${timeStr}</div>
    <div class="hbadge">Insights by Hemanth Maddisetty · Senior Quality Outcome and Improvement Analyst</div>
  </div>
  <div class="meta-row">
    <div class="meta-item"><span class="meta-lbl">Report Type</span><span class="meta-val">${tool.label}</span></div>
    <div class="meta-item"><span class="meta-lbl">Generated By</span><span class="meta-val">Team EGO</span></div>
    <div class="meta-item"><span class="meta-lbl">Date</span><span class="meta-val">${dateStr}</span></div>
    <div class="meta-item"><span class="meta-lbl">Time</span><span class="meta-val">${timeStr}</span></div>
    <div class="meta-item"><span class="meta-lbl">Status</span><span class="meta-val" style="color:#10B981;">✓ Complete</span></div>
  </div>
  <div class="body">
    <div class="sec">
      <div class="sec-title">Input Data Provided</div>
      <div class="input-box">${inputSnippet}${arState.input.length > 600 ? "\n\n[... additional data truncated]" : ""}</div>
    </div>
    <div class="sec">
      <div class="sec-title">Analysis &amp; Recommendations</div>
      <div class="content">${bodyHtml}</div>
    </div>
  </div>
  <div class="footer">
    <div class="footer-l">Team EGO Utilization Tracker<span class="confidential">Confidential</span></div>
    <div class="footer-r">${tool.label} · ${dateStr}</div>
  </div>
</div>
</body>
</html>`;

  const blob = new Blob([html], { type: "text/html" });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement("a");
  a.href     = url;
  a.download = "TeamEGO_AR_Report_" + arState.activeTool + "_" + now.getFullYear() + (now.getMonth()+1).toString().padStart(2,"0") + now.getDate().toString().padStart(2,"0") + ".html";
  a.click();
  URL.revokeObjectURL(url);
  notify("✅ Report downloaded");
}

function initARTools() {
  const ta = document.getElementById("ar-input");
  if(ta) { ta.value = arState.input; ta.oninput = function(){ arState.input = this.value; }; }
  renderARDataInventory();
}

function selectARTool(id) {
  arState.activeTool = id;
  arState.input      = "";
  arState.customInstructions = "";
  arState.response   = "";
  arState.loading    = false;
  arRawSheetData     = null;
  renderMain();
}

function clearARInput() {
  arState.input    = "";
  arState.customInstructions = "";
  arState.response = "";
  arRawSheetData   = null;
  const ta = document.getElementById("ar-input");
  if(ta) ta.value = "";
  const ci = document.getElementById("ar-custom-instructions");
  if(ci) ci.value = "";
  const fn = document.getElementById("ar-file-name");
  if(fn) fn.textContent = "";
  renderMain();
}

function loadARHistory(idx) {
  const h = arState.history[idx];
  if(!h) return;
  arState.activeTool         = h.tool;
  arState.input              = h.input;
  arState.customInstructions = h.customInstructions || "";
  arState.response           = h.response;
  renderMain();
}

// ── Helper: convert raw chunk rows back to pipe-delimited text ──────────────
function buildChunkText(chunkData) {
  const { headers, rows } = chunkData;
  const colWidths = headers.map((h, i) => {
    return Math.max(String(h).length, ...rows.map(r => String(r[h] || "").length));
  });
  let text = headers.map((h, i) => String(h).padEnd(colWidths[i])).join(" | ") + "\n";
  text += "-".repeat(Math.min(text.length, 120)) + "\n";
  rows.forEach(row => {
    text += headers.map((h, i) => String(row[h] || "").padEnd(colWidths[i])).join(" | ") + "\n";
  });
  return text;
}

async function runARAnalysis() {
  const ta    = document.getElementById("ar-input");
  const input = (ta ? ta.value : arState.input).trim();
  if(!input && !arState.customInstructions.trim()) return notify("Please upload a file or enter data first","err");

  // Sync custom instructions from DOM in case it wasn't synced
  const ciEl = document.getElementById("ar-custom-instructions");
  if (ciEl) arState.customInstructions = ciEl.value;
  const customAsk = arState.customInstructions.trim();

  const tool = AR_TOOLS.find(t => t.id === arState.activeTool);
  arState.input        = input;
  arState.loading      = true;
  arState.response     = "";
  arState.chunkProgress = "";
  renderMain();

  // Build the user-ask prefix that gets appended to every message sent to AI
  const askPrefix = customAsk
    ? "=== SPECIFIC FOCUS REQUESTED BY USER ===\n" + customAsk + "\n=== END FOCUS REQUEST ===\n\nNow analyze the data below with the above focus in mind:\n\n"
    : "";

  // ── Single cohesive analysis ────────────────────
  // All aggregation happens in JS (buildPreComputedSummary), which is bounded in
  // size regardless of row count (it is top-N aggregates + cross-tabs, not raw
  // rows). So we send ONE call with the complete pre-compute and produce ONE
  // coherent report — no batch fragmentation, no repetition, full drill-down.
  const preComputed = arRawSheetData ? buildPreComputedSummary(arRawSheetData) : "";
  const hasValidPreComputed = preComputed && preComputed.trim().length > 100;

  let finalMessage;
  if (hasValidPreComputed) {
    // Pre-compute is self-sufficient. We do NOT dump all raw rows (that was the
    // reason chunking existed and why output fragmented). The pre-compute already
    // carries top claims + per-BU example claims for citations.
    finalMessage =
      askPrefix +
      "The statistics below were computed in JavaScript directly from the uploaded file "
      + "(" + (arRawSheetData ? arRawSheetData.rows.length.toLocaleString() : "0") + " rows). "
      + "They are 100% accurate and complete — every total, breakdown, cross-tab and ranking "
      + "you need is already here. Build your entire analysis from these figures; do not "
      + "recalculate them and do not ask for raw rows.\n\n" +
      preComputed;
  } else {
    // Fallback: no recognizable structured columns. Send the pasted/loaded text
    // as-is (truncated defensively) and let the model work from it.
    const MAX = 120000;
    const safeInput = input.length > MAX
      ? input.slice(0, MAX) + "\n\n[... data truncated for length; analyze the sample above ...]"
      : input;
    finalMessage =
      askPrefix +
      "IMPORTANT: The following was extracted directly from an Excel/CSV file or pasted by the user. "
      + "All numbers are EXACT source values. Analyze only what is present — do not estimate "
      + "values that are not shown.\n\n" + safeInput;
  }

  try {
    const resp = await fetch("/api/aranalyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ system: tool.systemPrompt + (tool.customStructure ? "" : GLOBAL_AR_MANDATE), message: finalMessage, model: tool.model })
    });
    const data = await resp.json();
    if (!resp.ok || data.error) throw new Error(data.error || "API error");
    const text = data.text || "";
    if (!text) throw new Error("No response received");
    arState.response = text;
    arState.history.push({
      tool:               arState.activeTool,
      input:              input,
      customInstructions: customAsk,
      response:           text,
      timestamp: new Date().toLocaleTimeString([], {hour:"2-digit", minute:"2-digit"}) + " · " + formatMMDDYYYY(todayStr())
    });
  } catch(e) {
    arState.response = "⚠️ Error: " + e.message + "\n\nPlease check your network connection and try again.";
  }

  arState.loading      = false;
  arState.chunkProgress = "";
  renderMain();
}

function copyARResponse() {
  if(!arState.response) return;
  navigator.clipboard.writeText(arState.response).then(() => {
    const btn = document.getElementById("ar-copy-btn");
    if(btn){ btn.textContent = "✓ Copied!"; btn.style.color = "#10B981"; }
    setTimeout(() => { const b = document.getElementById("ar-copy-btn"); if(b){ b.textContent = "📋 Copy"; b.style.color = ""; }}, 2000);
  }).catch(() => notify("Copy failed","err"));
}


// ── CONSOLIDATED DENIAL INTELLIGENCE ───────────────────────────────────────
// Standalone top-level module. Uses Claude (Anthropic).
// Reuses arRawSheetData global + buildPreComputedSummary for file analysis.

function buildConsolidationView() {
  const T = CONSOLIDATION_TOOL;
  const resp = consolidationState.response;
  const responseHTML = resp
    ? '<div class="ar-resp-body">' + mdToHtml(resp) + '</div>'
    : '<div style="color:#475569;font-size:13px;text-align:center;padding:60px 20px;">'
      + '<div style="font-size:36px;margin-bottom:10px;">' + T.icon + '</div>'
      + 'Upload an AR / denial Excel or CSV file, then click <strong>Generate Report</strong> to produce the consolidated denial intelligence report.'
      + '</div>';

  return '<div style="max-width:1200px;">'
    + '<div style="margin-bottom:18px;">'
      + '<div style="font-size:22px;font-weight:800;color:#F8FAFC;">' + T.icon + ' ' + T.label + '</div>'
      + '<div style="font-size:12px;color:#64748B;margin-top:3px;">' + T.desc + '</div>'
      + '<div style="font-size:10px;color:#475569;margin-top:4px;">Powered by AI</div>'
    + '</div>'

    + '<div style="background:#0F172A;border:1px solid ' + T.color + '33;border-left:3px solid ' + T.color + ';border-radius:10px;padding:12px 14px;margin-bottom:14px;font-size:11px;color:#94A3B8;line-height:1.6;">'
      + '<strong style="color:' + T.color + ';">Report includes:</strong> '
      + 'BU-wise breakdown (auto-detected) · Top 10 payers · Top 10 payers in 90+ AR · Top 10 denial categories · Top 10 denial CPT codes · Top 5 CARCs with RCM root causes · Resolution playbook · Prevention best-practice playbook'
    + '</div>'

    + '<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">'

      + '<div><div class="card" style="height:100%;display:flex;flex-direction:column;">'
        + '<div class="ctitle" style="color:' + T.color + ';">Input Data</div>'
        + '<div style="display:flex;align-items:center;gap:8px;margin-bottom:8px;">'
          + '<label for="cons-file-upload" style="display:flex;align-items:center;gap:6px;background:#0F172A;border:1px solid #334155;border-radius:7px;padding:7px 12px;color:#94A3B8;font-size:11px;font-weight:700;cursor:pointer;white-space:nowrap;">📎 Upload Excel / CSV</label>'
          + '<input type="file" id="cons-file-upload" accept=".xlsx,.xls,.csv" style="display:none;" onchange="handleConsolidationFileUpload(event)"/>'
          + '<span id="cons-file-name" style="font-size:10px;color:#475569;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + (consolidationState.fileName || '') + '</span>'
        + '</div>'
        + '<textarea id="cons-input" placeholder="Or paste AR / denial data here..." style="flex:1;min-height:280px;background:#0F172A;border:1px solid #334155;border-radius:8px;padding:10px;color:#E2E8F0;font-size:12px;font-family:ui-monospace,monospace;resize:vertical;outline:none;" oninput="consolidationState.input=this.value">' + (consolidationState.input || '') + '</textarea>'
        + '<div class="ctitle" style="color:' + T.color + ';margin-top:14px;font-size:11px;">Custom Focus (optional)</div>'
        + '<input type="text" id="cons-custom" placeholder="e.g., focus on UnitedHealth and Aetna only" style="background:#0F172A;border:1px solid #334155;border-radius:7px;padding:8px 11px;color:#E2E8F0;font-size:12px;outline:none;margin-bottom:10px;" value="' + (consolidationState.customInstructions || '') + '" oninput="consolidationState.customInstructions=this.value"/>'
        + '<button id="cons-submit-btn" onclick="runConsolidationAnalysis()" style="background:' + T.color + ';border:none;border-radius:8px;padding:10px;color:#fff;font-size:13px;font-weight:700;cursor:pointer;">' + (consolidationState.loading ? '⏳ Analyzing...' : '🧩 Generate Report') + '</button>'
      + '</div></div>'

      + '<div><div class="card" style="height:100%;display:flex;flex-direction:column;min-height:480px;">'
        + '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;flex-wrap:wrap;gap:6px;">'
          + '<div class="ctitle" style="color:' + T.color + ';margin-bottom:0;">Consolidated Report</div>'
          + (resp ? '<div style="display:flex;gap:6px;flex-wrap:wrap;">'
              + '<button id="cons-copy-btn" onclick="copyConsolidationResponse()" style="background:#0F172A;border:1px solid #334155;border-radius:6px;padding:5px 10px;color:#94A3B8;font-size:10px;font-weight:700;cursor:pointer;">📋 Copy</button>'
              + '<button onclick="downloadConsolidationReport()" style="background:#064E3B;border:1px solid #065F46;border-radius:6px;padding:5px 10px;color:#6EE7B7;font-size:10px;font-weight:700;cursor:pointer;">⬇ Report (HTML)</button>'
              + '<button onclick="downloadConsolidationExcel()" style="background:#14532D;border:1px solid #166534;border-radius:6px;padding:5px 10px;color:#86EFAC;font-size:10px;font-weight:700;cursor:pointer;">📊 Export Excel</button>'
            + '</div>' : '')
        + '</div>'
        + '<div style="flex:1;overflow-y:auto;max-height:600px;padding:4px 2px;">'
          + responseHTML
        + '</div>'
      + '</div></div>'

    + '</div>'
  + '</div>';
}

function handleConsolidationFileUpload(event) {
  const file = event.target.files[0];
  if (!file) return;
  consolidationState.fileName = file.name;
  const nameEl = document.getElementById("cons-file-name");
  if (nameEl) nameEl.textContent = file.name;
  arRawSheetData = null;

  const ext = file.name.split(".").pop().toLowerCase();

  if (ext === "csv") {
    const reader = new FileReader();
    reader.onload = function(e) {
      const csvText = e.target.result;
      const lines = csvText.split("\n").filter(l => l.trim());
      if (lines.length > 1) {
        const headers = lines[0].split(",").map(h => h.replace(/"/g,"").trim());
        const dataRows = lines.slice(1).map(l => {
          const vals = l.split(",").map(v => v.replace(/"/g,"").trim());
          const obj = {};
          headers.forEach((h,i) => { obj[h] = vals[i]||""; });
          return obj;
        });
        arRawSheetData = { headers, rows: dataRows };
      }
      const ta = document.getElementById("cons-input");
      if (ta) { ta.value = csvText; consolidationState.input = csvText; }
      notify("✅ CSV loaded — " + (arRawSheetData ? arRawSheetData.rows.length : 0) + " rows");
    };
    reader.readAsText(file);
    return;
  }

  const reader = new FileReader();
  reader.onload = function(e) {
    try {
      const XL = typeof XLSXStyle !== "undefined" ? XLSXStyle : XLSX;
      const wb = XL.read(new Uint8Array(e.target.result), { type: "array", cellText: true, cellNF: true, cellDates: true });
      let text = "";
      let totalRows = 0;

      wb.SheetNames.forEach(function(sheetName) {
        const ws = wb.Sheets[sheetName];
        if (!ws["!ref"]) return;
        text += "=== SHEET: " + sheetName + " ===\n";
        const range = XL.utils.decode_range(ws["!ref"]);
        const rows = [];
        for (let R = range.s.r; R <= range.e.r; R++) {
          const row = [];
          let hasData = false;
          for (let C = range.s.c; C <= range.e.c; C++) {
            const addr = XL.utils.encode_cell({ r: R, c: C });
            const cell = ws[addr];
            if (!cell) { row.push(""); continue; }
            let val = "";
            if (cell.w !== undefined && cell.w !== null && cell.w !== "") val = cell.w;
            else if (cell.v !== undefined && cell.v !== null) val = String(cell.v);
            if (val !== "") hasData = true;
            row.push(val.trim());
          }
          if (!hasData) continue;
          while (row.length > 0 && row[row.length-1] === "") row.pop();
          rows.push(row);
        }
        if (!arRawSheetData && rows.length > 1) {
          const headers = rows[0];
          const dataRows = rows.slice(1).map(r => {
            const obj = {};
            headers.forEach((h, i) => { obj[h] = r[i] !== undefined ? r[i] : ""; });
            return obj;
          });
          arRawSheetData = { headers, rows: dataRows };
        }
        if (rows.length > 0) {
          rows.forEach((row, ri) => {
            text += row.join(" | ") + "\n";
            if (ri === 0) text += "-".repeat(80) + "\n";
          });
          totalRows += rows.length - 1;
        }
        text += "\n";
      });

      const ta = document.getElementById("cons-input");
      if (ta) { ta.value = text.trim(); consolidationState.input = text.trim(); }
      notify("✅ File loaded — " + totalRows + " data rows across " + wb.SheetNames.length + " sheet(s)");
    } catch(err) {
      notify("Failed to read Excel file: " + err.message, "err");
    }
  };
  reader.readAsArrayBuffer(file);
}

async function runConsolidationAnalysis() {
  const ta = document.getElementById("cons-input");
  const input = (ta ? ta.value : consolidationState.input).trim();
  if (!input && !consolidationState.customInstructions.trim()) {
    return notify("Please upload a file or enter data first", "err");
  }

  const ciEl = document.getElementById("cons-custom");
  if (ciEl) consolidationState.customInstructions = ciEl.value;
  const customAsk = consolidationState.customInstructions.trim();

  const tool = CONSOLIDATION_TOOL;
  consolidationState.input = input;
  consolidationState.loading = true;
  consolidationState.response = "";
  renderMain();

  const askPrefix = customAsk
    ? "=== SPECIFIC FOCUS REQUESTED BY USER ===\n" + customAsk + "\n=== END FOCUS REQUEST ===\n\nNow produce the consolidated report with the above focus in mind:\n\n"
    : "";

  const preComputed = arRawSheetData ? buildPreComputedSummary(arRawSheetData) : "";
  const hasValidPreComputed = preComputed && preComputed.trim().length > 100;

  let finalMessage;
  if (hasValidPreComputed) {
    finalMessage = askPrefix
      + "The statistics below were computed in JavaScript directly from the uploaded file ("
      + (arRawSheetData ? arRawSheetData.rows.length.toLocaleString() : "0") + " rows). "
      + "They are 100% accurate and complete — every total, breakdown, cross-tab and ranking "
      + "you need is already here. Build your entire report from these figures; do not "
      + "recalculate them and do not ask for raw rows.\n\n"
      + preComputed;
  } else {
    const MAX = 120000;
    const safeInput = input.length > MAX
      ? input.slice(0, MAX) + "\n\n[... data truncated for length; analyze the sample above ...]"
      : input;
    finalMessage = askPrefix
      + "The data below was pasted by the user or extracted from a file. "
      + "All numbers are EXACT source values. Analyze only what is present — do not estimate "
      + "values that are not shown.\n\n" + safeInput;
  }

  try {
    const resp = await fetch("/api/aranalyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ system: tool.systemPrompt, message: finalMessage, model: tool.model })
    });
    const data = await resp.json();
    if (!resp.ok || data.error) throw new Error(data.error || "API error");
    const text = data.text || "";
    if (!text) throw new Error("No response received");
    consolidationState.response = text;
  } catch(e) {
    consolidationState.response = "⚠️ Error: " + e.message + "\n\nPlease check your connection and try again.";
  }

  consolidationState.loading = false;
  renderMain();
}

function copyConsolidationResponse() {
  if (!consolidationState.response) return;
  navigator.clipboard.writeText(consolidationState.response).then(() => {
    const btn = document.getElementById("cons-copy-btn");
    if (btn) { btn.textContent = "✓ Copied!"; btn.style.color = "#10B981"; }
    setTimeout(() => { const b = document.getElementById("cons-copy-btn"); if (b) { b.textContent = "📋 Copy"; b.style.color = ""; }}, 2000);
  }).catch(() => notify("Copy failed", "err"));
}

// Reuse existing AR Hub export pipelines by temporarily swapping state.
// downloadARReport / downloadARExcel read from arState + AR_TOOLS, so we swap
// in consolidation data, push CONSOLIDATION_TOOL into AR_TOOLS, run, then restore.
function _withConsolidationStateSwap(fn) {
  if (!consolidationState.response) return;
  const saved = {
    response:   arState.response,
    input:      arState.input,
    activeTool: arState.activeTool
  };
  // Swap in consolidation data
  arState.response   = consolidationState.response;
  arState.input      = consolidationState.input || "";
  arState.activeTool = CONSOLIDATION_TOOL.id;
  AR_TOOLS.push(CONSOLIDATION_TOOL);
  try {
    fn();
  } catch (e) {
    notify("Export failed: " + e.message, "err");
  } finally {
    AR_TOOLS.pop();
    arState.response   = saved.response;
    arState.input      = saved.input;
    arState.activeTool = saved.activeTool;
  }
}

function downloadConsolidationReport() {
  _withConsolidationStateSwap(() => downloadARReport());
}

function downloadConsolidationExcel() {
  _withConsolidationStateSwap(() => downloadARExcel());
}



