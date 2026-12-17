// SuretyAI staging - read-only API load test (k6)
//
// Simulates underwriters browsing: dashboard metrics -> contractor list ->
// contractor detail pages (financials, WIP, exceptions). Read-only: no
// uploads, overrides, approvals or other writes.
//
// Run (PowerShell), credentials come from env vars, never hardcode them:
//   $env:SURETY_STAGING_URL="https://surety.inworkglobal.com"
//   $env:SURETY_STAGING_EMAIL="..." ; $env:SURETY_STAGING_PASSWORD="..."
//   k6 run k6\suretyai-load-test.js                      # default: load profile
//   k6 run -e PROFILE=smoke k6\suretyai-load-test.js     # 1 VU, 30s sanity
//   k6 run -e PROFILE=stress k6\suretyai-load-test.js    # ramps higher
//
// Only point this at staging.

import http from 'k6/http';
import { check, group, sleep } from 'k6';
import { Trend, Rate } from 'k6/metrics';

const BASE = (__ENV.SURETY_STAGING_URL || 'https://surety.inworkglobal.com').replace(/\/$/, '');
const API = `${BASE}/api`;
const EMAIL = __ENV.SURETY_STAGING_EMAIL;
const PASSWORD = __ENV.SURETY_STAGING_PASSWORD;
const PROFILE = __ENV.PROFILE || 'load';

const profiles = {
  smoke: { vus: 1, duration: '30s' },
  load: {
    stages: [
      { duration: '1m', target: 10 },
      { duration: '5m', target: 10 },
      { duration: '1m', target: 20 },
      { duration: '3m', target: 20 },
      { duration: '1m', target: 0 },
    ],
  },
  stress: {
    stages: [
      { duration: '2m', target: 20 },
      { duration: '3m', target: 50 },
      { duration: '3m', target: 100 },
      { duration: '2m', target: 0 },
    ],
  },
};

export const options = {
  ...profiles[PROFILE],
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<2000', 'p(99)<4000'],
    'http_req_duration{name:auth_login}': ['p(95)<1500'],
    'http_req_duration{name:contractor_list}': ['p(95)<2000'],
    'http_req_duration{name:balance_sheet}': ['p(95)<3000'],
    'http_req_duration{name:wip_job_trends}': ['p(95)<3000'],
    checks: ['rate>0.99'],
    login_success: ['rate>0.99'],
  },
};

const loginSuccess = new Rate('login_success');
const detailPageTime = new Trend('contractor_detail_flow_ms', true);

// Per-VU token cache. Tokens expire in ~15 min, so refresh by re-login.
let token = null;
let tokenExpiresAt = 0;

function login() {
  const res = http.post(
    `${API}/auth/login`,
    JSON.stringify({ email: EMAIL, password: PASSWORD }),
    { headers: { 'Content-Type': 'application/json' }, tags: { name: 'auth_login' } },
  );
  const ok = check(res, {
    'login 200': (r) => r.status === 200,
    'login has token': (r) => !!(r.json('data.token')),
  });
  loginSuccess.add(ok);
  if (!ok) return false;
  token = res.json('data.token');
  const ttl = res.json('data.expiresIn') || 900;
  tokenExpiresAt = Date.now() + (ttl - 60) * 1000; // refresh 60s early
  return true;
}

function authed() {
  if (!token || Date.now() >= tokenExpiresAt) {
    if (!login()) return null;
  }
  return { headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } };
}

// allow404: some contractors legitimately have no WIP data (API returns 404
// "No WIP data found"), so that is an expected response for WIP endpoints.
function get(path, name, allow404) {
  const base = authed();
  if (!base) return null;
  const res = http.get(`${API}/${path}`, {
    ...base,
    tags: { name },
    responseCallback: http.expectedStatuses(200, ...(allow404 ? [404] : [])),
  });
  check(res, { [`${name} ok`]: (r) => r.status === 200 || (allow404 && r.status === 404) });
  return res;
}

export function setup() {
  if (!EMAIL || !PASSWORD) {
    throw new Error('Set SURETY_STAGING_EMAIL and SURETY_STAGING_PASSWORD env vars.');
  }
  const res = http.post(
    `${API}/auth/login`,
    JSON.stringify({ email: EMAIL, password: PASSWORD }),
    { headers: { 'Content-Type': 'application/json' } },
  );
  if (res.status !== 200) throw new Error(`Setup login failed: HTTP ${res.status}`);
  const t = res.json('data.token');
  const list = http.get(`${API}/process/contractors/list`, {
    headers: { Authorization: `Bearer ${t}` },
  });
  const ids = (list.json('data.data') || []).map((c) => c.id);
  if (ids.length === 0) throw new Error('No contractors returned by list endpoint.');
  return { contractorIds: ids };
}

export default function (data) {
  group('dashboard', () => {
    get('process/contractors/metrics', 'contractor_metrics');
    get('process/contractors/list', 'contractor_list');
  });
  sleep(Math.random() * 2 + 1);

  group('contractor detail', () => {
    const id = data.contractorIds[Math.floor(Math.random() * data.contractorIds.length)];
    const start = Date.now();
    const c = `process/contractors/${id}`;
    get(c, 'contractor_details');
    const years = get(`${c}/financial-years`, 'financial_years');
    const fy = (years && years.status === 200 && years.json()[0]) || 2026;
    get(`${c}/periods`, 'periods');
    get(`${c}/balance-sheet?fiscalYear=${fy}`, 'balance_sheet');
    get(`${c}/income-statement?fiscalYear=${fy}`, 'income_statement');
    get(`${c}/wip/overview`, 'wip_overview', true);
    get(`${c}/wip/kpi`, 'wip_kpi', true);
    get(`${c}/wip/job-trends`, 'wip_job_trends', true);
    detailPageTime.add(Date.now() - start);
  });
  sleep(Math.random() * 3 + 2);
}
