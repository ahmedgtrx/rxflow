(() => {
  const defaults = { topics: true, subject_news: true, general_news: true };
  const state = (status, preferences) => ({ status, preferences: { ...defaults, ...preferences } });

  function unavailable() {
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent)
      || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    if (ios && !navigator.standalone && !matchMedia("(display-mode: standalone)").matches) {
      return "install-required";
    }
    if (!window.isSecureContext || !navigator.serviceWorker || !window.PushManager
      || !window.Notification || !window.ServiceWorkerRegistration?.prototype.showNotification) {
      return "unsupported";
    }
    return Notification.permission === "denied" ? "denied" : null;
  }

  async function rpc(name, args) {
    const { data, error } = await supabaseClient.rpc(name, args);
    if (error) throw error;
    return data;
  }

  async function publicKey() {
    try {
      const key = await rpc("push_public_key");
      if (!key) return null;
      const bytes = Uint8Array.from(atob(key.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
      return bytes.length === 65 && bytes[0] === 4 ? bytes : null;
    } catch (error) {
      if (["PGRST202", "42883"].includes(error.code)
        || error.name === "InvalidCharacterError") return null;
      throw error;
    }
  }

  function account() {
    if (!rxSession || authFailed) throw new Error("Sign in again to manage notifications.");
    return rxSession.user.id;
  }

  async function currentSubscription() {
    const registration = await navigator.serviceWorker.getRegistration("/");
    return registration?.pushManager.getSubscription();
  }

  // Read the server total after saved changes. Ignore responses from older
  // requests or a previous account, and keep the last badge while offline.
  let badgeRequest = 0;
  async function refreshBadge() {
    if (!navigator.setAppBadge || !rxSession) return;
    const request = ++badgeRequest;
    const user = rxSession.user.id;
    try {
      if (localStorage.getItem(pushOwnerKey) !== user) return;
      const subscription = await currentSubscription();
      if (!subscription) return;
      const count = await rpc("get_push_badge", { p_endpoint: subscription.endpoint });
      if (request !== badgeRequest || rxSession?.user.id !== user
        || localStorage.getItem(pushOwnerKey) !== user || !Number.isSafeInteger(count)) return;
      if (count > 0) await navigator.setAppBadge(count);
      else await navigator.clearAppBadge();
    } catch { /* Try again when the app resumes. */ }
  }

  function matchesKey(subscription, key) {
    const previous = new Uint8Array(subscription.options?.applicationServerKey);
    return previous.length === key.length && key.every((byte, index) => byte === previous[index]);
  }

  async function getState() {
    const status = unavailable();
    if (status) return state(status);
    await rxAuthReady;
    const user = account();
    const key = await publicKey();
    if (!key) return state("unconfigured");
    const subscription = await currentSubscription();
    if (!subscription || !matchesKey(subscription, key) || Notification.permission !== "granted"
      || localStorage.getItem(pushOwnerKey) !== user) return state("disabled");
    if (pushMigrationPending(user)) {
      try {
        if (await rpc("confirm_migrated_push_subscription", {p_subscription: subscription.toJSON()}) && rxSession?.user.id === user) finishPushMigration();
        else return state("disabled");
      } catch { return state("unconfigured"); }
    }
    const preferences = await rpc("get_push_preferences", { p_endpoint: subscription.endpoint });
    return preferences ? state("enabled", preferences) : state("disabled");
  }

  async function save(subscription, preferences, user) {
    if (account() !== user) throw new Error("Account changed.");
    const result = state("enabled", preferences);
    await rpc("save_push_subscription", {
      p_subscription: subscription.toJSON(), p_preferences: result.preferences
    });
    if (account() !== user) throw new Error("Account changed.");
    return result;
  }

  async function enable() {
    const status = unavailable();
    if (status) return state(status);
    // Safari needs the permission request in the click handler's call stack.
    const permission = Notification.permission === "granted"
      ? "granted" : await Notification.requestPermission();
    if (permission !== "granted") return state(permission === "denied" ? "denied" : "disabled");
    await rxAuthReady;
    const user = account();
    const key = await publicKey();
    if (!key) return state("unconfigured");
    await navigator.serviceWorker.register("/sw.js", { scope: "/" });
    const registration = await navigator.serviceWorker.ready;
    let subscription = await registration.pushManager.getSubscription();
    if (subscription && (localStorage.getItem(pushOwnerKey) !== user || !matchesKey(subscription, key))) {
      await clearDevicePush(null, true);
      subscription = null;
    }
    const existing = subscription;
    subscription ??= await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
    try {
      if (account() !== user) throw new Error("Account changed.");
      localStorage.setItem(pushOwnerKey, user);
      const result = await save(subscription, defaults, user);
      finishPushMigration();
      void refreshBadge();
      localStorage.removeItem(promptKey(user));
      return result;
    } catch (error) {
      if (!existing) {
        localStorage.removeItem(pushOwnerKey);
        await subscription.unsubscribe();
      }
      throw error;
    }
  }

  async function disable() {
    const status = unavailable();
    if (status && status !== "denied") return state(status);
    await rxAuthReady;
    account();
    const subscription = await currentSubscription();
    if (subscription) await rpc("remove_push_subscription", { p_endpoint: subscription.endpoint });
    await clearDevicePush();
    localStorage.setItem(promptKey(account()), "off");
    return state("disabled");
  }

  const promptKey = user => `rxflow:${user}:push-prompt`;
  window.RxPush = { getState, enable, disable, refreshBadge };
  async function refreshMigratedPush() {
    if (rxSession && pushMigrationPending(rxSession.user.id)) try { await getState(); } catch { /* Retry on resume. */ }
    return refreshBadge();
  }
  whenSignedIn(refreshMigratedPush);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") void refreshMigratedPush();
  });
  window.addEventListener("online", refreshMigratedPush);

  async function offerPush() {
    if (!rxProfile?.semester || document.getElementById("profile-push")) return;
    const key = promptKey(account());
    const previous = localStorage.getItem(key);
    if (previous === "off" || Number(previous) > Date.now()
      || (localStorage.getItem(pushOwnerKey) === account() && !pushMigrationPending(account()))) return;
    const { status } = await getState();
    const install = status === "install-required";
    if (install) {
      if (sessionStorage.getItem(key) || !await publicKey()) return;
    } else if (status !== "disabled") return;
    if (!rxSession || document.querySelector("dialog[open]")) return;

    const dialog = document.createElement("dialog");
    dialog.className = "rx-panel push-prompt";
    dialog.setAttribute("aria-labelledby", "push-title");
    dialog.innerHTML = `<h2 id="push-title">Stay up to date</h2>
      <p role="status">Get alerts for upcoming lectures, covered topics, subject news and general announcements in your semester.</p>
      <form method="dialog">
        <button class="segment-button">Maybe later</button>
        <button class="segment-button" type="button">Enable notifications</button>
      </form>`;
    const message = dialog.querySelector("p");
    if (pushMigrationPending(account())) message.textContent = "RxFlow has moved to a new backend. Re-enable notifications to keep receiving alerts.";
    const [later, activate] = dialog.querySelectorAll("button");
    if (install) activate.textContent = "How to enable";
    activate.onclick = async () => {
      if (install) {
        message.textContent = "In Safari, tap Share, then Add to Home Screen. Open RxFlow from your Home Screen to enable notifications.";
      } else {
        activate.disabled = true;
        try {
          const result = await enable();
          if (result.status === "enabled") return dialog.close();
          message.textContent = result.status === "denied"
            ? "Notifications are blocked. Allow them in your browser or device settings."
            : "You can turn on notifications later in Profile.";
        } catch {
          message.textContent = "Could not enable notifications. Try again in Profile.";
        }
      }
      activate.hidden = true;
      later.textContent = "Close";
      later.focus();
    };
    dialog.onclose = () => {
      dialog.remove();
      if (!install && !localStorage.getItem(pushOwnerKey)) {
        localStorage.setItem(key, String(Date.now() + 7 * 86400000));
      }
      if (install) sessionStorage.setItem(key, "shown");
    };
    document.body.append(dialog);
    dialog.showModal();
  }

  whenSignedIn(offerPush).catch(() => { /* Keep study pages usable offline. */ });
})();
