const startButton = document.getElementById("start-btn");
rxAuthReady.then(() => {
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
  startButton.textContent = "Continue with Google";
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
