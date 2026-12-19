// Resolve the identity once per page. Progress is loaded only by views that need it.
let rxSession = null;
let rxProfile = null;
let authFailed = false;
const profileKey = "rxflow:navigation-profile";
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
  if (!document.querySelector(".page-navigation") || document.body.classList.contains("profile-app")) return null;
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
  if (cached) return cached;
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

async function startSession() {
  try {
    if (!supabaseClient) throw new Error("The sign-in service is unavailable.");
    const { data, error } = await supabaseClient.auth.getSession();
    if (error) throw error;
    rxSession = data.session;
    const page = location.pathname.split("/").pop() || "index.html";
    if (!rxSession) {
      cacheNavigationProfile(null);
      if (!["index.html", "auth-callback.html"].includes(page)) {
        const next = page + location.search + location.hash;
        location.replace("index.html?next=" + encodeURIComponent(next));
      }
      return;
    }
    const user = rxSession.user;
    supabaseClient.auth.onAuthStateChange?.((event, session) => {
      if (event === "SIGNED_OUT" || (session && session.user.id !== user.id)) {
        cacheNavigationProfile(null);
        rxSession = rxProfile = null;
        location.replace("index.html");
      }
    });
    window.addEventListener("pageshow", async (event) => {
      if (!event.persisted) return;
      const result = await supabaseClient.auth.getSession();
      if (result.data?.session?.user.id !== user.id) location.replace("index.html");
    });
    rxProfile = await loadProfile(user);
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
    location.replace(dashboardUrl(next));
  }
  else document.getElementById("callback-status").textContent = "Sign-in did not complete. Go back and try again.";
}
