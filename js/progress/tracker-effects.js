const motion = matchMedia("(prefers-reduced-motion: no-preference)");

export function animateProgress(row, increased) {
  if (!motion.matches) return;
  row.counter.animate([{ scale: "1" }, { scale: "1.12" }, { scale: "1" }], 250);
  if (increased) {
    row.bar.parentElement.animate([
      { backgroundPosition: "120% 0", opacity: 0 },
      { opacity: 1, offset: .35 },
      { backgroundPosition: "-20% 0", opacity: 0 }
    ], { duration: 420, pseudoElement: "::after" });
  }
}

let dismiss;
export function celebrate(box, group, completed, total) {
  if (!box.checked) {
    clearTimeout(dismiss);
    document.querySelectorAll(".tracker-reward, .tracker-particle").forEach(node => node.remove());
    return;
  }
  const milestone = Math.floor(completed * 4 / total);
  const crossed = milestone > Math.floor((completed - 1) * 4 / total);
  const finished = !group.querySelector("input[data-topic-id]:not(:checked)");
  if (!finished && !crossed) return;

  const complete = completed === total;
  const message = complete ? "Module complete!" : crossed ? `${milestone * 25}% milestone reached!` : "Subject complete!";
  let notice = document.querySelector(".tracker-reward");
  if (!notice) {
    notice = document.createElement("div");
    notice.className = "tracker-reward";
    notice.setAttribute("role", "status");
    document.body.append(notice);
  }
  clearTimeout(dismiss);
  notice.textContent = "✓  " + message;
  dismiss = setTimeout(() => notice.remove(), 1800);
  if (!motion.matches || !finished) return;

  const rect = box.getBoundingClientRect();
  const count = complete ? 24 : 9;
  for (let i = 0; i < count; i++) {
    const dot = document.createElement("i");
    dot.className = "tracker-particle";
    dot.setAttribute("aria-hidden", "true");
    dot.style.left = complete ? Math.random() * 100 + "vw" : rect.left + rect.width / 2 + "px";
    dot.style.top = complete ? "-8px" : rect.top + rect.height / 2 + "px";
    dot.style.background = complete ? ["#50dbb7", "#f5bd55", "#83b8ff"][i % 3] : "var(--accent)";
    document.body.append(dot);
    const angle = i * 2 * Math.PI / count;
    const x = Math.cos(angle) * 46;
    const y = complete ? 55 + Math.random() * 45 + "vh" : Math.sin(angle) * 46 + "px";
    const animation = dot.animate([
      { transform: "translate(0,0)", opacity: 1 },
      { transform: `translate(${x}px,${y}) rotate(360deg)`, opacity: 0 }
    ], { duration: complete ? 1000 : 600, easing: complete ? "ease-in" : "ease-out" });
    animation.onfinish = () => dot.remove();
  }
}

// Only direct media files expose playback events. Keep provider pages as links.
export function playRecording(event, panel) {
  const link = event.target.closest("a.topic-link-audio");
  if (!link || event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  if (!/\.(mp3|m4a|wav|ogg|aac|opus|webm)$/i.test(link.pathname)) return;
  event.preventDefault();
  const existing = panel.querySelector(".tracker-player");
  const row = link.closest(".news-topic");
  if (existing && row.contains(existing)) {
    existing.querySelector("audio, a").focus();
    return;
  }
  existing?.remove();
  const player = document.createElement("div");
  player.className = "tracker-player";
  player.innerHTML = '<span aria-hidden="true"><i></i><i></i><i></i><i></i></span><audio controls></audio><button type="button" aria-label="Close audio">×</button>';
  const audio = player.querySelector("audio");
  audio.setAttribute("aria-label", link.getAttribute("aria-label"));
  audio.onplaying = () => player.classList.add("playing");
  audio.onpause = audio.onwaiting = audio.onended = () => player.classList.remove("playing");
  audio.onerror = () => {
    const fallback = createTextElement("a", "Open recording in a new tab");
    fallback.href = link.href;
    fallback.target = "_blank";
    fallback.rel = "noopener";
    player.classList.remove("playing");
    audio.replaceWith(fallback);
  };
  player.querySelector("button").onclick = () => {
    player.remove();
    link.focus();
  };
  row.append(player);
  audio.src = link.href;
  void audio.play().catch(() => {});
}
