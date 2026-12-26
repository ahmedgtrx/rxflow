// The wrong-answers bank.
//
// Every answer given on the practice screen is kept against the student's
// account, not only in this browser: which questions they missed, how many
// times, and when they last answered. Answering a question right later marks it
// mastered instead of deleting the row, so the history survives and the question
// leaves the Wrong answers set.
//
// localStorage is still the source on the device. It is written on the same
// click as the answer, so the screen works with no network and with nobody
// signed in, and the account is brought up to date behind it. Signing in merges
// what the device holds into the account instead of throwing it away.
const wrongAnswersTable = "mcq_answers";
const wrongAnswersKeyPrefix = "rxflow:mcq-answers:v1:";
const wrongAnswersGuestKey = "rxflow:guest:mcq-answers:v1";
const wrongAnswersListeners = new Set();
let wrongAnswersState = null;
let wrongAnswersStateUser = null;
const wrongAnswersFlushing = new WeakSet();
let wrongAnswersReading = null;

function wrongAnswersUserId() {
  return typeof rxSession !== "undefined" ? rxSession?.user?.id ?? null : null;
}

function wrongAnswersKey(userId) {
  return userId ? wrongAnswersKeyPrefix + userId : wrongAnswersGuestKey;
}

function wrongAnswersRead(userId) {
  try {
    const parsed = JSON.parse(localStorage.getItem(wrongAnswersKey(userId)) ?? "null");
    if (parsed && typeof parsed === "object" && parsed.rows && typeof parsed.rows === "object") {
      return { rows: parsed.rows, pending: parsed.pending ?? {} };
    }
  } catch { /* Storage may be disabled or hold an older shape. */ }
  return { rows: {}, pending: {} };
}

function wrongAnswersWrite(state) {
  if (state !== wrongAnswersState || wrongAnswersStateUser !== wrongAnswersUserId()) return false;
  try {
    localStorage.setItem(wrongAnswersKey(wrongAnswersStateUser), JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

// The state belongs to one identity: the guest store while signed out, the
// account's store once there is a session.
function wrongAnswersLoad() {
  const userId = wrongAnswersUserId();
  if (!wrongAnswersState || wrongAnswersStateUser !== userId) {
    wrongAnswersStateUser = userId;
    wrongAnswersState = wrongAnswersRead(userId);
  }
  return wrongAnswersState;
}

function wrongAnswersNotify() {
  for (const render of wrongAnswersListeners) render();
}

// Keep unacknowledged misses even if the account has a newer answer.
function wrongAnswersAdoptGuest() {
  if (!wrongAnswersUserId()) return;
  let guest = null;
  try { guest = JSON.parse(localStorage.getItem(wrongAnswersGuestKey) ?? "null"); } catch { /* ignore */ }
  if (!guest?.rows || !Object.keys(guest.rows).length) return;
  const state = wrongAnswersLoad();
  for (const [key, row] of Object.entries(guest.rows)) {
    if (!row) continue;
    const local = state.rows[key];
    const latest = !local || Date.parse(row.lastAnsweredAt) > Date.parse(local.lastAnsweredAt) ? row : local;
    state.rows[key] = {
      ...latest,
      wrongCount: Math.max(row.wrongCount ?? 0, local?.wrongCount ?? 0),
      firstWrongAt: earliestMiss(local?.firstWrongAt, row.firstWrongAt),
      missIds: [...new Set([...(local?.missIds ?? []), ...(row.missIds ?? [])])]
    };
    state.pending[key] = true;
  }
  if (wrongAnswersWrite(state)) {
    try { localStorage.removeItem(wrongAnswersGuestKey); } catch { /* ignore */ }
  }
  wrongAnswersNotify();
}

function earliestMiss(a, b) {
  if (!a || !b) return a || b || null;
  return Date.parse(a) <= Date.parse(b) ? a : b;
}

function wrongAnswersRowFor(key, now) {
  return {
    key,
    semester: "",
    setKey: "",
    setName: "",
    correct: false,
    wrongCount: 0,
    firstWrongAt: null,
    lastAnsweredAt: now,
    masteredAt: null
  };
}

// One answer, from the practice screen. Wrong keeps the row wrong and counts
// the miss; right masters it and keeps the count it had.
function wrongAnswersRecord({ question, correct, semester, setKey, setName }) {
  if (!question) return null;
  const key = questionKey(question);
  const state = wrongAnswersLoad();
  const now = new Date().toISOString();
  // An upload may still hold the previous answer, even in the same millisecond.
  const row = state.rows[key] ? { ...state.rows[key] } : wrongAnswersRowFor(key, now);
  if (semester) row.semester = semester;
  if (setKey) row.setKey = setKey;
  if (setName) row.setName = setName;
  row.lastAnsweredAt = now;
  if (correct) {
    row.correct = true;
    row.masteredAt ??= now;
  } else {
    row.correct = false;
    row.masteredAt = null;
    row.wrongCount = (row.wrongCount ?? 0) + 1;
    if (globalThis.crypto?.randomUUID) {
      row.missIds = [...(row.missIds ?? []), crypto.randomUUID()];
    }
    row.firstWrongAt ??= now;
  }
  state.rows[key] = row;
  state.pending[key] = true;
  wrongAnswersWrite(state);
  wrongAnswersNotify();
  void wrongAnswersFlush();
  return row;
}

function wrongAnswersPayload(userId, row) {
  return {
    user_id: userId,
    question_key: row.key,
    semester: row.semester || (typeof getSelectedSemester === "function" ? getSelectedSemester() : "") || "",
    set_key: row.setKey || "",
    set_name: row.setName || "",
    last_correct: Boolean(row.correct),
    wrong_count: row.wrongCount ?? 0,
    first_wrong_at: row.firstWrongAt,
    last_answered_at: row.lastAnsweredAt,
    mastered_at: row.masteredAt
  };
}

function answerFromServer(entry) {
  return {
    key: entry.question_key,
    semester: entry.semester ?? "",
    setKey: entry.set_key ?? "",
    setName: entry.set_name ?? "",
    correct: Boolean(entry.last_correct),
    wrongCount: entry.wrong_count ?? 0,
    firstWrongAt: entry.first_wrong_at,
    lastAnsweredAt: entry.last_answered_at,
    masteredAt: entry.mastered_at
  };
}

// Pending rows go up one at a time and are dropped only when the server took
// them, so a failed write is retried rather than lost.
async function wrongAnswersFlush() {
  const userId = wrongAnswersUserId();
  if (!userId || !supabaseClient) return;
  const state = wrongAnswersLoad();
  if (wrongAnswersFlushing.has(state)) return;
  const keys = Object.keys(state.pending);
  if (!keys.length) return;
  wrongAnswersFlushing.add(state);
  try {
    for (const key of keys) {
      const row = state.rows[key];
      if (!row) {
        delete state.pending[key];
        continue;
      }
      if (wrongAnswersUserId() !== userId || state !== wrongAnswersState) return;
      const { data, error } = await supabaseClient.rpc("merge_mcq_answer", {
        answer: wrongAnswersPayload(userId, row),
        miss_ids: row.missIds ?? []
      }).single();
      if (error) throw error;
      if (wrongAnswersUserId() !== userId || state !== wrongAnswersState) return;
      const current = state.rows[key];
      if (current === row) {
        state.rows[key] = answerFromServer(data);
        delete state.pending[key];
      } else {
        // Another click arrived during the request. Retire only acknowledged IDs.
        const sent = new Set(row.missIds);
        current.missIds = (current.missIds ?? []).filter(id => !sent.has(id));
        current.wrongCount = Math.max(current.wrongCount, data.wrong_count + current.missIds.length);
        current.firstWrongAt = earliestMiss(current.firstWrongAt, data.first_wrong_at);
      }
      wrongAnswersWrite(state);
      if (current === row && row.correct !== data.last_correct) wrongAnswersNotify();
    }
  } catch (error) {
    console.warn("Wrong answers not synced yet", error?.message ?? error);
    return;
  } finally {
    wrongAnswersFlushing.delete(state);
  }
  // Drain answers added during this batch. Failed batches wait for a refresh.
  if (state === wrongAnswersState && wrongAnswersUserId() === userId && Object.keys(state.pending).length) {
    await wrongAnswersFlush();
  }
}

// Do not replace edits or acknowledgements made while a snapshot was loading.
async function wrongAnswersMerge() {
  const userId = wrongAnswersUserId();
  if (!userId || !supabaseClient) return;
  wrongAnswersAdoptGuest();
  const state = wrongAnswersLoad();
  if (wrongAnswersStateUser !== userId) return;
  const snapshot = { ...state.rows };
  try {
    const server = [];
    const size = 500;
    for (let offset = 0; ; offset += size) {
      const { data, error } = await supabaseClient.from(wrongAnswersTable)
        .select("question_key, semester, set_key, set_name, last_correct, wrong_count, first_wrong_at, last_answered_at, mastered_at")
        .eq("user_id", userId)
        .order("question_key")
        .range(offset, offset + size - 1);
      if (error) throw error;
      if (state !== wrongAnswersState || wrongAnswersUserId() !== userId) return;
      server.push(...data);
      if (data.length < size) break;
    }
    for (const entry of server) {
      const local = state.rows[entry.question_key];
      if (local !== snapshot[entry.question_key] || state.pending[entry.question_key]) continue;
      const remoteTime = Date.parse(entry.last_answered_at);
      if (local && Date.parse(local.lastAnsweredAt) > remoteTime) {
        // A delayed read must not requeue an already acknowledged answer.
        continue;
      }
      state.rows[entry.question_key] = answerFromServer(entry);
    }
    wrongAnswersWrite(state);
    wrongAnswersNotify();
  } catch (error) {
    console.warn("Wrong answers unavailable", error?.message ?? error);
  }
  void wrongAnswersFlush();
}

function wrongAnswersRefresh() {
  if (!wrongAnswersReading) {
    wrongAnswersReading = wrongAnswersMerge().finally(() => { wrongAnswersReading = null; });
  }
  return wrongAnswersReading;
}

const wrongAnswersAuth = Promise.resolve()
  .then(() => (typeof rxAuthReady === "undefined" ? null : rxAuthReady))
  .catch(() => {});

// Library browsing needs no history download. Still send offline work promptly.
let wrongAnswersReady;
function resumeWrongAnswers() {
  if (wrongAnswersReady) return wrongAnswersRefresh();
  wrongAnswersAdoptGuest();
  return wrongAnswersFlush();
}
void wrongAnswersAuth.then(resumeWrongAnswers);
window.addEventListener("online", resumeWrongAnswers);
window.addEventListener("pageshow", event => { if (event.persisted) resumeWrongAnswers(); });
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") resumeWrongAnswers();
});

window.rxWrongAnswers = {
  record: wrongAnswersRecord,
  rows: () => Object.values(wrongAnswersLoad().rows),
  refresh: wrongAnswersRefresh,
  subscribe(render) {
    wrongAnswersListeners.add(render);
    return () => wrongAnswersListeners.delete(render);
  },
  ready: () => wrongAnswersReady ??= wrongAnswersAuth.then(wrongAnswersRefresh)
};
