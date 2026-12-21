const startButton = document.getElementById("start-btn");
rxAuthReady.then(() => {
  if (!authFailed && rxSession && isInstalledApp()) {
    location.replace(dashboardUrl(landingDestination() || lastStudyPage()));
    return;
  }
  document.documentElement.classList.remove("app-starting");
  startButton.disabled = false;
  if (authFailed) {
    startButton.textContent = "Retry sign-in";
    startButton.onclick = () => location.reload();
    return;
  }
  if (rxSession) {
    startButton.textContent = rxProfile.semester ? "Open RxFlow" : "Finish setting up";
    startButton.onclick = () => location.assign(dashboardUrl(landingDestination()));
    return;
  }
  startButton.textContent = "Log in";
  startButton.classList.add("google-sign-in");
  startButton.onclick = async () => {
    startButton.disabled = true;
    try { await signInWithGoogle(); }
    catch {
      startButton.disabled = false;
      showRetry("Could not start Google sign-in.");
    }
  };
});
