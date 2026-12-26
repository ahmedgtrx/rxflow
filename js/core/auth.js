// Resolve the identity once per page. Progress is loaded only by views that need it.
let rxSession = null;
let rxProfile = null;
let authFailed = false;
const profileKey = "rxflow:navigation-profile";
const rxRelease = "__RXFLOW_RELEASE__";
const pushOwnerKey = "rxflow:push-owner";
const pushMigrationKey = "rxflow:push-migration-v1";
const pushMigrationActive = () => window.RxFlowPushMigration === true && location.origin === "https://ahmedsayed.app";
function pushMigrationPending(user) {
  if (!pushMigrationActive()) return false;
  try {
    const value = JSON.parse(localStorage.getItem(pushMigrationKey));
    return !!value && value.owner === user && value.until > Date.now();
  } catch { return false; }
}
function finishPushMigration() {
  if (pushMigrationActive()) localStorage.setItem(pushMigrationKey, "done");
}
async function preservePushDuringMigration(userId) {
  if (!pushMigrationActive()) return false;
  const owner = localStorage.getItem(pushOwnerKey);
  if (!owner || (userId && userId !== owner)) return false;
  if (!localStorage.getItem(pushMigrationKey)) {
    const reg = await navigator.serviceWorker?.getRegistration("/");
    if (!await reg?.pushManager?.getSubscription()) return false;
    localStorage.setItem(pushMigrationKey, JSON.stringify({owner,until:Date.now()+7*86400000}));
  }
  return pushMigrationPending(owner);
}
const rxAuthReady = startSession();
const rxOwnerReady = rxAuthReady.then(async () => {
  if (authFailed || !rxSession || !document.querySelector(".page-navigation")) return false;
  try {
    const { data, error } = await supabaseClient.rpc("is_site_owner");
    return !error && data === true;
  } catch { return false; }
});

function whenSignedIn(render) {
  return rxAuthReady.then(() => {
    if (!authFailed && rxSession) return render();
  });
}

function showRetry(message) {
  // Placeholders go with the retry: an empty list under a failed page would
  // only look like content that never arrives.
  document.querySelectorAll(".skeleton, .module-skeleton").forEach(placeholder => {
    const list = placeholder.closest(".module-list");
    placeholder.remove();
    if (list && !list.childElementCount) list.hidden = true;
  });
  document.querySelector(".profile-name")?.removeAttribute("aria-busy");
  const status = document.querySelector("#hero-session, #callback-status, #onboarding-status") ||
    document.body.insertBefore(document.createElement("p"), document.body.firstChild);
  status.setAttribute("role", "alert");
  const retry = document.createElement("button");
  retry.type = "button";
  retry.textContent = "Retry";
  retry.onclick = () => location.reload();
  status.replaceChildren(message + " ", retry);
}

// Only navigation details are reusable. Session and permissions stay live.
function navigationProfile(userId) {
  if (!document.querySelector(".page-navigation")) return null;
  try {
    const cached = JSON.parse(sessionStorage.getItem(profileKey));
    if (cached?.id === userId && cached.expires > Date.now()) return cached;
  } catch {}
  return null;
}

function cacheNavigationProfile(profile) {
  try {
    if (!profile) return sessionStorage.removeItem(profileKey);
    const { id, semester, avatar_url } = profile;
    const expires = Date.now() + 5 * 60 * 1000;
    sessionStorage.setItem(profileKey, JSON.stringify({ id, semester, avatar_url, expires }));
  } catch {}
}

async function loadProfile(user) {
  const cached = navigationProfile(user.id);
  if (cached && !document.body.classList.contains("profile-app")) return cached;
  // Profile still needs a fresh account record, but its photo can load in parallel.
  if (cached?.avatar_url) showNavigationPhoto(cached.avatar_url);
  const { data, error } = await supabaseClient.from("profiles")
    .select("id, semester, full_name, avatar_url, migrated_at").eq("id", user.id).maybeSingle();
  if (error) throw error;
  let profile = data;
  if (!profile) {
    const meta = user.user_metadata ?? {};
    const created = await supabaseClient.from("profiles").upsert({
      id: user.id,
      full_name: meta.full_name ?? meta.name ?? "",
      avatar_url: meta.avatar_url ?? meta.picture ?? ""
    }).select().single();
    if (created.error) throw created.error;
    profile = created.data;
  }
  if (rxSession?.user.id === user.id) cacheNavigationProfile(profile);
  return profile;
}

// Runs even on pages without the Profile controls. An endpoint belongs to
// the browser, so never carry it over to another signed-in account.
async function clearDevicePush(keepUser, removeRemote = false) {
  if (!navigator.serviceWorker || !window.PushManager) return;
  if (keepUser && localStorage.getItem(pushOwnerKey) === keepUser) return;
  const registration = await navigator.serviceWorker.getRegistration("/");
  if (!registration?.pushManager) return;
  const subscription = await registration.pushManager.getSubscription();
  if (keepUser && localStorage.getItem(pushOwnerKey) === keepUser) return;
  if (subscription) {
    await subscription.unsubscribe();
    if (await registration.pushManager.getSubscription()) throw new Error("Could not unsubscribe");
  }
  localStorage.removeItem(pushOwnerKey);
  finishPushMigration();
  try { await navigator.clearAppBadge?.(); } catch { /* Badges may be disabled. */ }
  try {
    const visible = await registration.getNotifications?.();
    visible?.forEach(notification => notification.close());
  } catch { /* Revoked notification permission can prevent enumeration. */ }
  if (subscription && removeRemote) {
    // A retired endpoint cannot receive pushes, even if server cleanup fails.
    try {
      const { error } = await supabaseClient.rpc("remove_push_subscription", { p_endpoint: subscription.endpoint });
      if (error) throw error;
    } catch { console.warn("Could not remove the retired endpoint from the server."); }
  }
}

async function reconcileDevicePush(userId, initial = false) {
  try {
    if (initial && await preservePushDuringMigration(userId)) return;
    if (pushMigrationActive() && localStorage.getItem(pushMigrationKey) !== "done" && !pushMigrationPending(userId)) {
      if (userId && localStorage.getItem(pushOwnerKey) === userId) await clearDevicePush(null, true);
      finishPushMigration();
    }
    await clearDevicePush(userId);
  }
  catch { console.warn("Could not clear this device's previous push subscription."); }
}

async function startSession() {
  try {
    if (!supabaseClient) throw new Error("The sign-in service is unavailable.");
    const { data, error } = await supabaseClient.auth.getSession();
    if (error) throw error;
    rxSession = data.session;
    const page = location.pathname.split("/").pop() || "index.html";
    if (!rxSession) {
      await reconcileDevicePush(undefined, true);
      cacheNavigationProfile(null);
      if (!["index.html", "auth-callback.html", "auth-callback"].includes(page)) {
        const next = page + location.search + location.hash;
        location.replace("index.html?next=" + encodeURIComponent(next));
      }
      return;
    }
    const user = rxSession.user;
    const pushReady = reconcileDevicePush(user.id, true);
    supabaseClient.auth.onAuthStateChange?.((event, session) => {
      if (event === "SIGNED_OUT" || (session && session.user.id !== user.id)) {
        cacheNavigationProfile(null);
        rxSession = rxProfile = null;
        void pushReady.then(() => reconcileDevicePush(session?.user.id))
          .then(() => location.replace("index.html"));
      }
    });
    window.addEventListener("pageshow", async (event) => {
      if (!event.persisted) return;
      const result = await supabaseClient.auth.getSession();
      if (result.data?.session?.user.id !== user.id) {
        await reconcileDevicePush(result.data?.session?.user.id);
        location.replace("index.html");
      }
    });
    // Fetch the profile during device cleanup, but finish cleanup even on failure.
    let profile;
    try {
      profile = await loadProfile(user);
    } finally {
      await pushReady;
    }
    if (rxSession?.user.id !== user.id) return;
    rxProfile = profile;
    if (isInstalledApp() && studyDestination(page)) trackStudyPage(user.id);
    if (typeof initializeNavigation === "function") initializeNavigation();
  } catch (error) {
    authFailed = true;
    console.warn("Session initialization failed", error.message);
    const note = document.getElementById("hero-session");
    if (note) note.textContent = "Could not load your account. Check your connection.";
    else showRetry("Could not load your account. Check your connection.");
  }
}

// Only local study pages can be resumed. Keep the OAuth callback URL fixed.
function studyDestination(value) {
  return /^(home|library|lecture|news|exams|exam-practice|profile)(\.html)?([?#]|$)/.test(value)
    ? value : "";
}

function isInstalledApp() {
  return window.top === window && (matchMedia("(display-mode: standalone)").matches || navigator.standalone);
}

function trackStudyPage(userId) {
  const version = rxRelease;
  let checking = false;
  async function checkRelease() {
    if (checking || version.startsWith("__") || document.querySelector(".release-notice")) return;
    checking = true;
    try {
      const response = await fetch("/release.json", { cache: "no-store", signal: AbortSignal.timeout(10000) });
      if (!response.ok) return;
      const latest = await response.json();
      if (!latest.version || latest.version === version || rxSession?.user.id !== userId) return;

      const notice = document.createElement("div");
      notice.className = "release-notice";
      notice.setAttribute("role", "status");
      notice.innerHTML = 'Update available <button type="button">Refresh</button> <button type="button" aria-label="Dismiss update">×</button>';
      const [refresh, dismiss] = notice.querySelectorAll("button");
      refresh.onclick = () => location.reload();
      dismiss.onclick = () => notice.remove();
      document.body.append(notice);
    } catch { /* Offline or interrupted. Keep the study session open. */ }
    finally { checking = false; }
  }

  function savePage() {
    if (rxSession?.user.id !== userId) return;
    const page = location.pathname.split("/").pop();
    const destination = studyDestination(page + location.search + location.hash);
    if (!destination) return;
    try { localStorage.setItem("rxflow:last-page:" + userId, destination); } catch {}
  }

  savePage();
  window.addEventListener("pageshow", savePage);
  window.addEventListener("hashchange", savePage);
  // Library tabs and semester switches update the URL without loading a page.
  window.navigation?.addEventListener("currententrychange", savePage);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) savePage();
    else checkRelease();
  });
}

function lastStudyPage() {
  try {
    return studyDestination(localStorage.getItem("rxflow:last-page:" + rxSession.user.id));
  } catch { return ""; }
}

function landingDestination() {
  return studyDestination(new URLSearchParams(location.search).get("next"));
}

async function signInWithGoogle() {
  try { sessionStorage.setItem("rxflow:next", landingDestination()); } catch {}
  const { error } = await supabaseClient.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: new URL("auth-callback.html", location.href).href }
  });
  if (error) throw error;
}

async function signOutNow() {
  const button = document.getElementById("sign-out");
  button.disabled = true;
  try {
    // Browser storage restrictions must never prevent account sign-out.
    try { await clearDevicePush(null, true); }
    catch { console.warn("Could not clear device notifications before sign-out."); }
    const { error } = await supabaseClient.auth.signOut();
    if (error) throw error;
    const result = await supabaseClient.auth.getSession();
    if (result.error || result.data.session) throw new Error("Session still active");
    rxSession = rxProfile = null;
    location.replace("index.html");
  } catch {
    document.getElementById("profile-status").textContent = "Sign-out failed. Please try again.";
    button.disabled = false;
  }
}

// The database owns the rule: the owner may edit every semester, an admin only
// the semesters on their row. Each page asks about the semester it is showing.
async function rxIsSemesterAdmin(semester) {
  try {
    const { data, error } = await supabaseClient.rpc("is_semester_admin", { p_semester: semester });
    return !error && data === true;
  } catch { return false; }
}

let savingSemester = false;
async function setSemester(value) {
  if (!rxSession || savingSemester || !isSupportedSemester(value)) return false;
  savingSemester = true;
  try {
    const { error, data } = await supabaseClient.rpc("set_my_semester", { p_semester: value });
    if (error || data !== value) return false;
    rxProfile.semester = value;
    cacheNavigationProfile(rxProfile);
    return true;
  } catch { return false; }
  finally { savingSemester = false; }
}

function dashboardUrl(next = "") {
  if (rxProfile?.semester) return next || "library.html?semester=" + rxProfile.semester;
  return next ? "onboarding.html?next=" + encodeURIComponent(next) : "onboarding.html";
}

function routeAfterSignIn() {
  if (authFailed) return;
  if (rxSession) {
    let next = "";
    try {
      next = studyDestination(sessionStorage.getItem("rxflow:next"));
      sessionStorage.removeItem("rxflow:next");
    } catch {}
    // The staged Worker carries the validated next route through OAuth state.
    if (window.RxCloudflareClient) next = studyDestination(new URLSearchParams(location.search).get("next")) || next;
    location.replace(dashboardUrl(next));
  }
  else document.getElementById("callback-status").textContent = "Sign-in did not complete. Go back and try again.";
}
