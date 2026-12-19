(() => {
  const anchor = document.querySelector("#start-btn, #night-toggle");
  const standalone = matchMedia("(display-mode: standalone)");
  if (!anchor || standalone.matches || navigator.standalone) return;

  const icons = {
    install: '<path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"/>',
    share: '<path d="M12 15V2m-5 5 5-5 5 5M8 10H4v12h16V10h-4"/>',
    add: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M12 7v10M7 12h10"/>',
    menu: '<path stroke-width="3.5" d="M12 5h0m0 7h0m0 7h0"/>',
    check: '<path d="m4 12 5 5L20 6"/>'
  };
  function icon(name) {
    return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${icons[name]}</svg>`;
  }

  const button = document.createElement("button");
  button.type = "button";
  button.className = "install-app";
  button.title = "Install RxFlow";
  button.setAttribute("aria-label", button.title);
  button.innerHTML = icon("install") + "<span>Install</span>";
  anchor.before(button);

  function safariGuide() {
    return `
      <div class="safari-steps">
        <div role="img" aria-label="Step 1. In Safari, tap Share, or open the page menu and choose Share.">
          <span class="safari-bar"><span>‹</span><span>›</span><strong>${icon("share")} Share</strong><span>•••</span></span>
        </div>
        <div role="img" aria-label="Step 2. Scroll down the share sheet and tap Add to Home Screen.">
          <span class="safari-row">Add Bookmark <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M5 3h14v18l-7-5-7 5z"/></svg></span>
          <strong class="safari-row">Add to Home Screen ${icon("add")}</strong>
        </div>
        <div role="img" aria-label="Step 3. Leave Open as Web App on if available, then tap Add in the upper right.">
          <span class="safari-row"><span>Cancel</span><strong>Add</strong></span>
          <span class="safari-name"><img src="assets/rxflow-180.png?v=2" width="30" height="30" alt="">RxFlow</span>
          <span class="safari-row">Open as Web App <i></i></span>
        </div>
      </div>`;
  }

  function instructions(ua) {
    if (/Android/i.test(ua)) {
      return [
        ["menu", "Open RxFlow in <b>Chrome</b> and tap the three dots."],
        ["add", "Choose <b>Add to Home screen</b> or <b>Install app</b>."],
        ["check", "Tap <b>Install</b> or <b>Add</b> to confirm."]
      ];
    }
    if (/Macintosh/.test(ua) && /Safari/.test(ua) && !/Chrome/.test(ua)) {
      return [["share", "In Safari, open <b>File → Add to Dock</b>."], ["check", "Confirm the name and click <b>Add</b>."]];
    }
    return [
      ["install", "In Chrome or Edge, look for the <b>Install</b> icon in the address bar or the browser’s Apps menu."],
      ["check", "Choose <b>Install RxFlow</b> and confirm. If the option is missing, check whether RxFlow is already installed."]
    ];
  }

  function showGuide() {
    const dialog = document.createElement("dialog");
    dialog.className = "install-guide";
    dialog.setAttribute("aria-labelledby", "install-title");
    const ua = navigator.userAgent;
    const ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    dialog.innerHTML = `
      <img src="assets/rxflow-192.png?v=2" width="48" height="48" alt="">
      <h2 id="install-title">Install RxFlow${ios ? " in Safari" : ""}</h2>
      ${ios ? safariGuide() : `<ol>${instructions(ua).map(([name, step]) => `<li>${icon(name)}<span>${step}</span></li>`).join("")}</ol>`}
      <form method="dialog"><button>Got it</button></form>`;
    document.body.append(dialog);
    dialog.addEventListener("close", () => dialog.remove(), { once: true });
    dialog.showModal();
  }

  let prompt;
  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    prompt = event;
  });
  window.addEventListener("appinstalled", () => {
    button.remove();
    document.querySelector(".install-guide")?.close();
  });
  button.addEventListener("click", async () => {
    if (!prompt) return showGuide();
    const request = prompt;
    prompt = null;
    try {
      await request.prompt();
    } catch {
      showGuide();
    }
  });
})();
