/**
 * GET /api/goals-compute?employee_id=<id>&year=<YYYY>&month=<1-12>
 *
 * RECONSTRUCTED SERVERLESS FUNCTION
 * The original server-side source code on Vercel is private and not publicly served.
 * Matches the exact response schema consumed by public/js/19-my-goals.js:
 *   {
 *     employee: { id, name },
 *     period: { year, month, days_elapsed, days_total, is_current_month },
 *     totals: { score, rating, rating_label },
 *     projection: { score, rating, rating_label } | null,
 *     metrics: [{
 *       metric_key, metric_label, category, weightage_pct,
 *       rating_type, achieved, rating, weighted_score, explanation, source
 *     }],
 *     ai_payload: { ... }
 *   }
 *
 * Adjust RUBRIC weights and thresholds below to match your exact internal scorecard.
 */

const RUBRIC = {
  utilization:      { label: 'Utilization',         category: 'Productivity',            weight: 25, type: 'higher_better', source: 'entries' },
  attendance:       { label: 'Attendance',          category: 'Productivity',            weight: 10, type: 'higher_better', source: 'monthly' },
  ata_accuracy:     { label: 'ATA Accuracy',        category: 'Accuracy & TAT',          weight: 20, type: 'higher_better', source: 'audit_tracker' },
  pkt_accuracy:     { label: 'PKT Accuracy',        category: 'Accuracy & TAT',          weight: 15, type: 'higher_better', source: 'monthly' },
  mcs_past_due:     { label: 'MCS Past Due %',      category: 'Accuracy & TAT',          weight: 10, type: 'lower_better',  source: 'daily' },
  jira_out_of_tat:  { label: 'JIRA Out of TAT',     category: 'Accuracy & TAT',          weight: 10, type: 'lower_better',  source: 'daily' },
  ideas_submitted:  { label: 'Ideas Submitted',     category: 'Continuous Improvement',  weight: 5,  type: 'higher_better', source: 'monthly' },
  df_practices:     { label: 'D&F Practices',       category: 'Continuous Improvement',  weight: 5,  type: 'higher_better', source: 'monthly' },
  client_esc:       { label: 'Client Escalations',  category: 'Reverse Metric',          weight: -5, type: 'penalty',       source: 'monthly' },
  warning_letter:   { label: 'Warning Letter',      category: 'Reverse Metric',          weight: -5, type: 'boolean',       source: 'monthly' },
  no_call_no_show:  { label: 'No-Call No-Show',     category: 'Reverse Metric',          weight: -5, type: 'boolean',       source: 'monthly' },
};

const TARGET_MAP = {
  mcs: { mode: 'count', target: 30 },
  audit: { mode: 'count', target: 30 },
  payer: { mode: 'hours', target: 8 },
  jira: { mode: 'hours', target: 8 },
  research: { mode: 'hours', target: 8 },
  others: { mode: 'hours', target: 8 },
  downtime: { mode: 'hours', target: 8 },
};

function getRatingLabel(rating) {
  if (rating >= 5) return 'Outstanding';
  if (rating >= 4) return 'Exceeds Expectations';
  if (rating >= 3) return 'Meets Expectations';
  if (rating >= 2) return 'Needs Improvement';
  if (rating >= 1) return 'Below Expectations';
  return 'Pending Data';
}

function scoreHigherBetter(val, thresholds) {
  if (val == null || !Number.isFinite(val)) return null;
  // thresholds = [r5, r4, r3, r2]
  if (val >= thresholds[0]) return 5;
  if (val >= thresholds[1]) return 4;
  if (val >= thresholds[2]) return 3;
  if (val >= thresholds[3]) return 2;
  return 1;
}

function scoreLowerBetter(val, thresholds) {
  if (val == null || !Number.isFinite(val)) return null;
  // thresholds = [r5, r4, r3, r2]
  if (val <= thresholds[0]) return 5;
  if (val <= thresholds[1]) return 4;
  if (val <= thresholds[2]) return 3;
  if (val <= thresholds[3]) return 2;
  return 1;
}

async function sbFetch(table, query) {
  const sbUrl = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
  const sbKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;
  if (!sbUrl || !sbKey) {
    throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_ANON_KEY) must be set.');
  }
  const resp = await fetch(`${sbUrl}/rest/v1/${table}?${query}`, {
    headers: { apikey: sbKey, Authorization: `Bearer ${sbKey}` },
  });
  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error(`Supabase ${table} error (${resp.status}): ${errText.slice(0, 120)}`);
  }
  return resp.json();
}

function makeMetric(key, achieved, rating, explanation) {
  const def = RUBRIC[key];
  const weighted = rating == null
    ? null
    : def.weight < 0
      ? Number((rating * (def.weight / 100)).toFixed(4))
      : Number(((rating * def.weight) / 100).toFixed(4));
  return {
    metric_key: key,
    metric_label: def.label,
    category: def.category,
    weightage_pct: def.weight,
    rating_type: def.type,
    achieved,
    rating,
    weighted_score: weighted,
    explanation,
    source: def.source,
  };
}

function avg(nums) {
  const valid = nums.filter((n) => n != null && Number.isFinite(Number(n))).map(Number);
  if (!valid.length) return null;
  return valid.reduce((a, b) => a + b, 0) / valid.length;
}

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const employeeId = parseInt(url.searchParams.get('employee_id'), 10);
    const year = parseInt(url.searchParams.get('year'), 10);
    const month = parseInt(url.searchParams.get('month'), 10);

    if (!employeeId || !year || !month || month < 1 || month > 12) {
      return res.status(400).json({ error: 'Valid employee_id, year, and month (1-12) are required.' });
    }

    const monthStart = new Date(Date.UTC(year, month - 1, 1)).toISOString().slice(0, 10);
    const monthEnd = new Date(Date.UTC(year, month, 1)).toISOString().slice(0, 10);
    const daysTotal = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const now = new Date();
    const isCurrentMonth = now.getUTCFullYear() === year && now.getUTCMonth() + 1 === month;
    const daysElapsed = isCurrentMonth ? Math.min(now.getUTCDate(), daysTotal) : daysTotal;

    const empRows = await sbFetch('employees', `id=eq.${employeeId}&select=id,name&limit=1`);
    const employee = empRows[0];
    if (!employee) {
      return res.status(404).json({ error: `Employee ${employeeId} not found.` });
    }

    const empName = encodeURIComponent(employee.name);
    const [entries, dailyRows, monthlyRows, auditRows] = await Promise.all([
      sbFetch('entries', `employee=eq.${empName}&date=gte.${monthStart}&date=lt.${monthEnd}`),
      sbFetch('goal_daily_inputs', `employee_id=eq.${employeeId}&entry_date=gte.${monthStart}&entry_date=lt.${monthEnd}`).catch(() => []),
      sbFetch('goal_monthly_inputs', `employee_id=eq.${employeeId}&goal_year=eq.${year}&goal_month=eq.${month}&limit=1`).catch(() => []),
      sbFetch('audit_tracker', `employee=eq.${empName}&audit_date=gte.${monthStart}&audit_date=lt.${monthEnd}`).catch(() => []),
    ]);

    const monthly = monthlyRows[0] || {};

    // Utilization: average daily utilization % from logged entries
    const byDate = {};
    for (const e of entries) {
      const cfg = TARGET_MAP[e.task_type];
      if (!cfg) continue;
      const pct = cfg.mode === 'count'
        ? (Number(e.count || 0) / cfg.target) * 100
        : (Number(e.hours || 0) / cfg.target) * 100;
      byDate[e.date] = (byDate[e.date] || 0) + pct;
    }
    const utilAvg = avg(Object.values(byDate));
    const utilRating = scoreHigherBetter(utilAvg, [105, 100, 90, 80]);

    // Attendance %
    const workingDays = monthly.working_days != null ? Number(monthly.working_days) : null;
    const leaves = monthly.leaves_taken != null ? Number(monthly.leaves_taken) : 0;
    const attendancePct = workingDays && workingDays > 0
      ? Math.max(0, Math.min(100, ((workingDays - leaves) / workingDays) * 100))
      : null;
    const attendanceRating = scoreHigherBetter(attendancePct, [98, 95, 90, 85]);

    // ATA Accuracy % from audit_tracker
    const totalAudits = auditRows.reduce((s, r) => s + Number(r.audits_performed || 0), 0);
    const totalErrors = auditRows.reduce((s, r) => s + Number(r.errors_marked || 0), 0);
    const ataPct = totalAudits > 0 ? ((totalAudits - totalErrors) / totalAudits) * 100 : null;
    const ataRating = scoreHigherBetter(ataPct, [99, 97, 95, 92]);

    // PKT Accuracy %
    const pktPct = monthly.pkt_score_pct != null ? Number(monthly.pkt_score_pct) : null;
    const pktRating = scoreHigherBetter(pktPct, [98, 95, 90, 85]);

    // Daily averages: MCS past due %, JIRA out of TAT
    const mcsAvg = avg(dailyRows.map((d) => d.mcs_past_due_pct));
    const mcsRating = scoreLowerBetter(mcsAvg, [1, 3, 5, 10]);

    const jiraTotal = dailyRows.length
      ? dailyRows.reduce((s, d) => s + Number(d.jira_out_of_tat_count || 0), 0)
      : null;
    const jiraRating = scoreLowerBetter(jiraTotal, [0, 1, 3, 5]);

    // Continuous Improvement
    const ideasCount = monthly.ideas_submitted != null ? Number(monthly.ideas_submitted) : null;
    const ideasRating = scoreHigherBetter(ideasCount, [3, 2, 1, 0]);

    const dfCount = monthly.df_practices_count != null ? Number(monthly.df_practices_count) : null;
    const dfRating = scoreHigherBetter(dfCount, [3, 2, 1, 0]);

    // Reverse metrics (penalties)
    const escCount = Number(monthly.client_escalations || 0);
    const escRating = escCount > 0 ? Math.min(5, escCount) : 0;

    const warningFlag = monthly.warning_letter ? 1 : 0;
    const noShowFlag = monthly.no_call_no_show ? 1 : 0;

    const metrics = [
      makeMetric('utilization', utilAvg, utilRating, utilAvg == null ? 'No logged entries this month.' : `Average across ${Object.keys(byDate).length} active day(s).`),
      makeMetric('attendance', attendancePct, attendanceRating, attendancePct == null ? 'Enter working days & leaves in Monthly Inputs.' : `${workingDays - leaves} of ${workingDays} working days present.`),
      makeMetric('ata_accuracy', ataPct, ataRating, ataPct == null ? 'No audit records logged this month.' : `${totalAudits - totalErrors}/${totalAudits} audits error-free.`),
      makeMetric('pkt_accuracy', pktPct, pktRating, pktPct == null ? 'Enter PKT score % in Monthly Inputs.' : 'Monthly PKT assessment score.'),
      makeMetric('mcs_past_due', mcsAvg, mcsRating, mcsAvg == null ? 'No daily MCS updates logged.' : `Average of ${dailyRows.length} daily update(s).`),
      makeMetric('jira_out_of_tat', jiraTotal, jiraRating, jiraTotal == null ? 'No daily JIRA TAT entries logged.' : 'Cumulative out-of-TAT count for the month.'),
      makeMetric('ideas_submitted', ideasCount, ideasRating, ideasCount == null ? 'Enter ideas submitted in Monthly Inputs.' : 'Approved/submitted improvement ideas.'),
      makeMetric('df_practices', dfCount, dfRating, dfCount == null ? 'Enter D&F practices in Monthly Inputs.' : 'Practices supported with D&F.'),
      makeMetric('client_esc', escCount, escCount > 0 ? escRating : null, escCount > 0 ? `${escCount} client escalation(s) recorded.` : 'No client escalations.'),
      makeMetric('warning_letter', warningFlag ? 'Yes' : 'No', warningFlag ? 5 : null, warningFlag ? 'Warning letter issued this month.' : 'No warning letter.'),
      makeMetric('no_call_no_show', noShowFlag ? 'Yes' : 'No', noShowFlag ? 5 : null, noShowFlag ? 'No-call no-show recorded.' : 'No unexcused absences.'),
    ];

    const positiveWeightUsed = metrics
      .filter((m) => m.weightage_pct > 0 && m.rating != null)
      .reduce((s, m) => s + m.weightage_pct, 0);

    const rawPositiveWeighted = metrics
      .filter((m) => m.weightage_pct > 0 && m.weighted_score != null)
      .reduce((s, m) => s + m.weighted_score, 0);

    const penalties = metrics
      .filter((m) => m.weightage_pct < 0 && m.weighted_score != null)
      .reduce((s, m) => s + m.weighted_score, 0);

    const normalizedScore = positiveWeightUsed > 0
      ? Math.max(0, Math.min(5, (rawPositiveWeighted / (positiveWeightUsed / 100)) + penalties))
      : 0;
    const roundedRating = normalizedScore > 0 ? Math.max(1, Math.min(5, Math.round(normalizedScore))) : 0;

    const projection = isCurrentMonth && daysElapsed > 0
      ? {
          score: Number(normalizedScore.toFixed(2)),
          rating: roundedRating,
          rating_label: getRatingLabel(roundedRating),
        }
      : null;

    const snapshot = {
      employee,
      period: {
        year,
        month,
        days_elapsed: daysElapsed,
        days_total: daysTotal,
        is_current_month: isCurrentMonth,
      },
      totals: {
        score: Number(normalizedScore.toFixed(2)),
        rating: roundedRating,
        rating_label: getRatingLabel(roundedRating),
      },
      projection,
      metrics,
    };

    snapshot.ai_payload = {
      employee_name: employee.name,
      period: snapshot.period,
      totals: snapshot.totals,
      metrics: metrics.map((m) => ({
        key: m.metric_key,
        label: m.metric_label,
        category: m.category,
        weight: m.weightage_pct,
        achieved: m.achieved,
        rating: m.rating,
        weighted_score: m.weighted_score,
      })),
    };

    return res.status(200).json(snapshot);
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to compute goals snapshot' });
  }
};
