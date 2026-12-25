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
let wrongAnswersFlushing = false;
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

// What the device collected while signed out joins the account on the next
// sign-in. Rows the account already has a newer answer for are left alone.
function wrongAnswersAdoptGuest() {
  if (!wrongAnswersUserId()) return;
  let guest = null;
  try { guest = JSON.parse(localStorage.getItem(wrongAnswersGuestKey) ?? "null"); } catch { /* ignore */ }
  if (!guest?.rows || !Object.keys(guest.rows).length) return;
  const state = wrongAnswersLoad();
  for (const [key, row] of Object.entries(guest.rows)) {
    if (!row) continue;
    const local = state.rows[key];
    if (!local || String(row.lastAnsweredAt ?? "") > String(local.lastAnsweredAt ?? "")) {
      state.rows[key] = row;
      state.pending[key] = true;
    }
  }
  wrongAnswersWrite(state);
  try { localStorage.removeItem(wrongAnswersGuestKey); } catch { /* ignore */ }
  wrongAnswersNotify();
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
  const row = state.rows[key] ?? wrongAnswersRowFor(key, now);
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

// Pending rows go up one at a time and are dropped only when the server took
// them, so a failed write is retried rather than lost.
async function wrongAnswersFlush() {
  const userId = wrongAnswersUserId();
  if (!userId || !supabaseClient || wrongAnswersFlushing) return;
  const state = wrongAnswersLoad();
  if (wrongAnswersStateUser !== userId) return;
  const keys = Object.keys(state.pending);
  if (!keys.length) return;
  wrongAnswersFlushing = true;
  try {
    for (const key of keys) {
      const row = state.rows[key];
      if (!row) {
        delete state.pending[key];
        continue;
      }
      if (wrongAnswersUserId() !== userId) return;
      const { error } = await supabaseClient.from(wrongAnswersTable)
        .upsert(wrongAnswersPayload(userId, row), { onConflict: "user_id,question_key" });
      if (error) throw error;
      if (state.pending[key]) delete state.pending[key];
      wrongAnswersWrite(state);
    }
  } catch (error) {
    console.warn("Wrong answers not synced yet", error?.message ?? error);
  } finally {
    wrongAnswersFlushing = false;
  }
}

// Sign-in and every page load: take the account's rows, keep whichever answer
// is newer on each side, then push what only this device has.
async function wrongAnswersMerge() {
  const userId = wrongAnswersUserId();
  if (!userId || !supabaseClient) return;
  wrongAnswersAdoptGuest();
  const state = wrongAnswersLoad();
  if (wrongAnswersStateUser !== userId) return;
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
      server.push(...data);
      if (data.length < size) break;
    }
    for (const entry of server) {
      const local = state.rows[entry.question_key];
      if (local && String(local.lastAnsweredAt ?? "") >= String(entry.last_answered_at ?? "")) {
        state.pending[entry.question_key] = true;
        continue;
      }
      state.rows[entry.question_key] = {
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

const wrongAnswersReady = Promise.resolve()
  .then(() => (typeof rxAuthReady === "undefined" ? null : rxAuthReady))
  .then(() => wrongAnswersRefresh())
  .catch(() => {});

window.addEventListener("online", wrongAnswersRefresh);
window.addEventListener("pageshow", event => { if (event.persisted) wrongAnswersRefresh(); });
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") wrongAnswersRefresh();
});

window.rxWrongAnswers = {
  record: wrongAnswersRecord,
  rows: () => Object.values(wrongAnswersLoad().rows),
  refresh: wrongAnswersRefresh,
  subscribe(render) {
    wrongAnswersListeners.add(render);
    return () => wrongAnswersListeners.delete(render);
  },
  ready: () => wrongAnswersReady
};
