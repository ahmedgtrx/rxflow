import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter } from 'k6/metrics';

const base = 'http://127.0.0.1:' + Number(__ENV.PORT);
const profiles = {
  smoke: [[10, 2], [10, 4]],
  ramp: [[500, 10], [500, 12], [1000, 10], [1000, 12], [5000, 40], [5000, 60]],
  spike: [[5000, 2], [5000, 30]],
  stress: [[10000, 100], [10000, 30]],
  soak: [[2000, 30], [2000, 3600]]
};
const sessions = new Counter('sessions_started');
export const options = {
  discardResponseBodies: true,
  maxRedirects: 0,
  scenarios: { study: {
    executor: 'ramping-vus', startVUs: 0, gracefulStop: '5s',
    stages: profiles[__ENV.PROFILE].map(([target, seconds]) => ({ target, duration: seconds + 's' }))
  } },
  thresholds: {
    checks: ['rate>0.99'],
    http_req_failed: [{ threshold: 'rate<0.01', abortOnFail: true, delayAbortEval: '10s' }],
    http_req_duration: ['p(95)<1000']
  }
};

// Repeat the same uncached subset of requests after each reading pause.
// Answer selection is local. No database requests or external URLs.
export default function () {
  const slot = ((__VU - 1) * 37) % 100;
  const kind = slot < 40 ? 'quiz' : slot < 70 ? 'lecture' : slot < 85 ? 'library' :
    slot < 93 ? 'schedule' : 'news';
  function get(path) {
    const res = http.get(base + '/' + path, { tags: { kind }, timeout: '5s' });
    check(res, { '200 and nonempty': r => r.status === 200 && Number(r.headers['Content-Length']) > 0 });
  }
  if (__ITER === 0) sessions.add(1);
  if (slot < 85) {
    get('library.html');
    get('content/101/catalog.js');
    if (kind === 'quiz') get('content/101/mcqs.js');
    if (kind === 'lecture') {
      get('lecture.html');
      get('content/101/lectures/101-bio101-biochemistry-carbohydrates-20f9f367.js');
    }
  } else if (kind === 'schedule') {
    get('home.html');
    get('content/101/schedule.js');
  } else {
    get('news.html');
    get('content/101/assignments.js');
  }
  sleep(__ENV.PROFILE === 'smoke' ? 2 : 15 + Math.random() * 15);
}
