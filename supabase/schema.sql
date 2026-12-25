-- =============================================================================
-- Team EGO — Utilization Tracker: Consolidated Supabase Schema
--
-- Tables marked [EXACT FROM SOURCE COMMENTS] were embedded directly in the
-- frontend HTML comments.
-- Tables marked [INFERRED FROM FRONTEND] were reconstructed from the REST
-- payloads sent by public/js/*.js and api/*.js.
-- =============================================================================

-- 1. employees [INFERRED FROM FRONTEND]
CREATE TABLE IF NOT EXISTS employees (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name       text NOT NULL UNIQUE,
  email      text UNIQUE,
  role       text DEFAULT 'Associate',
  created_at timestamptz DEFAULT now()
);
-- Existing deployments — run once in Supabase SQL Editor:
--   ALTER TABLE employees ADD COLUMN IF NOT EXISTS role text DEFAULT 'Associate';
--   ALTER TABLE employees ADD COLUMN IF NOT EXISTS email text;

-- 2. entries [INFERRED FROM FRONTEND]
CREATE TABLE IF NOT EXISTS entries (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  employee    text NOT NULL,
  date        date NOT NULL,
  task_type   text NOT NULL,
  count       integer,
  hours       numeric,
  jira_number text,
  description text,
  logged_at   timestamptz DEFAULT now()
);
CREATE INDEX IF NOT EXISTS entries_employee_date_idx ON entries (employee, date);

-- 3. issues [INFERRED FROM FRONTEND]
CREATE TABLE IF NOT EXISTS issues (
  id                bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  employee          text NOT NULL,
  issue_date        date NOT NULL,
  practice_name     text,
  ca_name           text,
  payer             text,
  claim_id          text,
  issue_type        text,
  description       text,
  jira_created      boolean DEFAULT false,
  jira_number       text,
  expected_action   text,
  discussions_count integer DEFAULT 0,
  status            text DEFAULT 'Open',
  current_update    text,
  aging_90_plus     text,
  impacted_dollar   numeric,
  claims_bucket     text,
  resolved_at       timestamptz,
  created_at        timestamptz DEFAULT now(),
  updated_at        timestamptz DEFAULT now()
);

-- 4. audit_tracker [INFERRED FROM FRONTEND]
CREATE TABLE IF NOT EXISTS audit_tracker (
  id                   bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  audit_date           date NOT NULL,
  employee             text NOT NULL,
  practice_name        text,
  audits_performed     integer DEFAULT 0,
  errors_marked        integer DEFAULT 0,
  rebuttal             boolean DEFAULT false,
  rebuttal_accepted    boolean DEFAULT false,
  duplicate_audit      boolean DEFAULT false,
  duplicate_audit_id   text,
  request_sent_quality boolean DEFAULT false,
  duplicate_removed    boolean DEFAULT false,
  notes                text,
  created_at           timestamptz DEFAULT now(),
  updated_at           timestamptz DEFAULT now()
);

-- 5. ca_agenda [EXACT FROM SOURCE COMMENTS]
CREATE TABLE IF NOT EXISTS ca_agenda (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  meeting_date   date NOT NULL,
  employee       text NOT NULL,
  ca_name        text NOT NULL,
  practice_name  text,
  agenda_title   text NOT NULL,
  agenda_points  text,
  action_items   text,
  meeting_status text DEFAULT 'Planned',
  screenshots    jsonb DEFAULT '[]'::jsonb,
  created_at     timestamptz DEFAULT now(),
  updated_at     timestamptz DEFAULT now()
);

-- 6. appeals [EXACT FROM SOURCE COMMENTS]
CREATE TABLE IF NOT EXISTS appeals (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  appeal_date     date NOT NULL,
  employee        text NOT NULL,
  practice_name   text,
  ca_name         text,
  claim_id        text,
  payer           text,
  denial_code     text,
  denial_reason   text,
  appeal_type     text DEFAULT 'First Level',
  appeal_method   text DEFAULT 'Portal',
  appeal_deadline date,
  appeal_amount   numeric,
  jira_created    boolean DEFAULT false,
  jira_number     text,
  status          text DEFAULT 'Pending',
  outcome_notes   text,
  created_at      timestamptz DEFAULT now(),
  updated_at      timestamptz DEFAULT now()
);

-- 7. evbv_records [EXACT FROM SOURCE COMMENTS]
CREATE TABLE IF NOT EXISTS evbv_records (
  id                bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  audit_date        date NOT NULL,
  auditor           text NOT NULL,
  vendor            text,
  username          text,
  url               text,
  business_unit     text,
  specialty         text,
  mrn               text,
  date_of_service   date,
  q1_appt_scheduled text,
  q2_elig_checked   text,
  q3_elig_tasked    text,
  q4_auth_required  text,
  q5_records_sent   text,
  q6_auth_10_days   text,
  q7_auth_tasked    text,
  q8_auth_linked    text,
  q9_be_note        text,
  q10_auth_note     text,
  q11_auth_status   text,
  qa_score          integer DEFAULT 0,
  comments          text,
  created_at        timestamptz DEFAULT now(),
  updated_at        timestamptz DEFAULT now()
);

-- 8. practice_audits [EXACT FROM SOURCE COMMENTS]
CREATE TABLE IF NOT EXISTS practice_audits (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  audit_date      date NOT NULL,
  auditor         text NOT NULL,
  practice_name   text,
  provider_name   text,
  claim_id        text,
  date_of_service date,
  payer           text,
  bucket_type     text,
  reason          text,
  dollar_amount   numeric(10,2),
  notes           text,
  created_at      timestamptz DEFAULT now(),
  updated_at      timestamptz DEFAULT now()
);

-- 9. capa_records [EXACT FROM SOURCE COMMENTS]
CREATE TABLE IF NOT EXISTS capa_records (
  id                bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  record_date       date NOT NULL,
  created_by        text,
  firm_name         text,
  business_unit     text,
  denial_category   text,
  denied_amount     numeric,
  reason            text,
  payer             text,
  findings          text,
  root_cause        text,
  corrective_action text,
  preventive_action text,
  avoidable         text DEFAULT 'Avoidable',
  created_at        timestamptz DEFAULT now(),
  updated_at        timestamptz DEFAULT now()
);

-- 10. kpi_metrics [INFERRED + EXACT MIGRATION COLUMNS FROM SOURCE COMMENTS]
CREATE TABLE IF NOT EXISTS kpi_metrics (
  id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  week_ending         date NOT NULL,
  bu                  text,
  total_ar            numeric,
  adr                 numeric,
  ar90_dollars        numeric,
  denied_dollars      numeric,
  dso                 numeric,
  ar_over_90          numeric,
  denial_rate         numeric,
  dso_manual          boolean DEFAULT false,
  ar_manual           boolean DEFAULT false,
  dso_grade           text,
  ar_grade            text,
  denial_grade        text,
  kpi_grade           text,
  kpi_score           numeric,
  levers              jsonb DEFAULT '[]'::jsonb,
  tent_total_ar       numeric,
  tent_ar90_dollars   numeric,
  tent_denied_dollars numeric,
  tent_dso            numeric,
  tent_ar_over_90     numeric,
  tent_denial_rate    numeric,
  tent_kpi_grade      text,
  tent_kpi_score      numeric,
  notes               text,
  created_at          timestamptz DEFAULT now(),
  updated_at          timestamptz DEFAULT now()
);

-- 11. gmed_agenda [EXACT FROM SOURCE COMMENTS]
CREATE TABLE IF NOT EXISTS gmed_agenda (
  id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  meeting_date     date NOT NULL,
  employee         text NOT NULL,
  practice_name    text,
  section          text DEFAULT 'Performance Metrics',
  agenda_title     text NOT NULL,
  agenda_points    text,
  discussion_notes text,
  action_items     text,
  owner            text,
  due_date         date,
  priority         text DEFAULT 'Medium',
  item_status      text DEFAULT 'Planned',
  attachments      jsonb DEFAULT '[]'::jsonb,
  created_at       timestamptz DEFAULT now(),
  updated_at       timestamptz DEFAULT now()
);

-- 12. gmed_scorecards [INFERRED FROM gscBuildRow]
CREATE TABLE IF NOT EXISTS gmed_scorecards (
  id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  meeting_date        date NOT NULL,
  employee            text NOT NULL,
  practice_name       text,
  client_id           text,
  firm                text,
  qoi_name            text,
  ca_name             text,
  total_ar            numeric,
  ar90_balance        numeric,
  ar90_pct            numeric,
  ar90_pct_manual     boolean DEFAULT false,
  dso                 numeric,
  denial_pct          numeric,
  denied_dollars      numeric,
  levers              jsonb DEFAULT '[]'::jsonb,
  tent_overrides      jsonb DEFAULT '{}'::jsonb,
  tent_total_ar       numeric,
  tent_ar90_balance   numeric,
  tent_ar90_pct       numeric,
  tent_dso            numeric,
  tent_denial_pct     numeric,
  tent_denied_dollars numeric,
  current_grade       text,
  current_score       numeric,
  tentative_grade     text,
  tentative_score     numeric,
  notes               text,
  created_at          timestamptz DEFAULT now(),
  updated_at          timestamptz DEFAULT now()
);

-- 13. todos [EXACT FROM SOURCE COMMENTS]
CREATE TABLE IF NOT EXISTS todos (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner         text NOT NULL,
  title         text NOT NULL,
  description   text,
  priority      text DEFAULT 'medium',
  category      text DEFAULT 'Work',
  deadline      date NOT NULL,
  deadline_time time,
  done          boolean DEFAULT false,
  completed_at  timestamptz,
  created_at    timestamptz DEFAULT now(),
  updated_at    timestamptz DEFAULT now()
);
CREATE INDEX IF NOT EXISTS todos_owner_deadline_idx ON todos (owner, deadline);

-- 14. goal_daily_inputs [INFERRED FROM saveGoalsDaily]
CREATE TABLE IF NOT EXISTS goal_daily_inputs (
  id                    bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  employee_id           bigint NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  entry_date            date NOT NULL,
  mcs_past_due_pct      numeric,
  jira_out_of_tat_count integer,
  updated_by            text,
  created_at            timestamptz DEFAULT now(),
  updated_at            timestamptz DEFAULT now(),
  UNIQUE (employee_id, entry_date)
);

-- 15. goal_monthly_inputs [INFERRED FROM saveGoalsMonthly]
CREATE TABLE IF NOT EXISTS goal_monthly_inputs (
  id                 bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  employee_id        bigint NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  goal_year          integer NOT NULL,
  goal_month         integer NOT NULL,
  working_days       numeric,
  leaves_taken       numeric,
  pkt_score_pct      numeric,
  ideas_submitted    integer DEFAULT 0,
  ideas_notes        text,
  df_practices_count integer DEFAULT 0,
  client_escalations integer DEFAULT 0,
  warning_letter     boolean DEFAULT false,
  no_call_no_show    boolean DEFAULT false,
  updated_by         text,
  created_at         timestamptz DEFAULT now(),
  updated_at         timestamptz DEFAULT now(),
  UNIQUE (employee_id, goal_year, goal_month)
);

-- 16. audit_log [INFERRED FROM logAuditEvent]
CREATE TABLE IF NOT EXISTS audit_log (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  event_type text NOT NULL,
  username   text,
  user_agent text,
  timestamp  timestamptz DEFAULT now()
);

-- 17. practise_findings [PORTED FROM my-performance-tracker-azure.vercel.app]
CREATE TABLE IF NOT EXISTS practise_findings (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  employee       text NOT NULL,
  finding_date   date NOT NULL,
  practice_name  text NOT NULL,
  specialty_name text,
  ca_name        text,
  project_type   text DEFAULT 'New Project',
  status         text DEFAULT 'Live',
  churn_date     date,
  created_at     timestamptz DEFAULT now(),
  updated_at     timestamptz DEFAULT now()
);
-- Existing deployments — run once in Supabase SQL Editor:
--   ALTER TABLE practise_findings ADD COLUMN IF NOT EXISTS project_type text DEFAULT 'New Project';

-- 17b. pf_access_requests (Associate requests to Team Lead for Practice Finding access/edit)
CREATE TABLE IF NOT EXISTS pf_access_requests (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  finding_id     bigint NOT NULL,
  practice_name  text,
  requester      text NOT NULL,
  access_type    text DEFAULT 'view_edit', -- 'view' | 'view_edit'
  reason         text,
  status         text DEFAULT 'pending',   -- 'pending' | 'approved' | 'rejected' | 'revoked'
  reviewed_by    text,
  reviewed_at    timestamptz,
  created_at     timestamptz DEFAULT now()
);

-- 18. app_users [OPTIONAL — server-side table used by api/login.js when APP_USERS_JSON is not set]
CREATE TABLE IF NOT EXISTS app_users (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  username        text NOT NULL UNIQUE,
  password_sha256 text,
  password_hash   text,
  display_name    text,
  role            text DEFAULT 'member',
  created_at      timestamptz DEFAULT now()
);
ALTER TABLE app_users ENABLE ROW LEVEL SECURITY; -- Keep restricted to service_role only!
