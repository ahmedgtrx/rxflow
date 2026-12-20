(() => {
  const art = document.querySelector(".premium-visual");
  if (!art || !window.gsap) return;

  // Drag the outer group independently of the small idle motion inside it.
  function enableDrag(icon) {
    const branch = art.querySelector(`#${icon.id}-wisp`);
    const start = branch.getPointAtLength(0);
    const curve = branch.getAttribute("d").slice(branch.getAttribute("d").search(/[CQ]/));
    const offset = { x: 0, y: 0 };
    let grip;

    function render() {
      icon.setAttribute("transform", `translate(${offset.x} ${offset.y})`);
      branch.setAttribute("d", `M${start.x + offset.x} ${start.y + offset.y} ${curve}`);
    }

    function point(event) {
      return new DOMPoint(event.clientX, event.clientY).matrixTransform(art.getScreenCTM().inverse());
    }

    icon.addEventListener("pointerdown", event => {
      if (event.button !== 0 || grip) return;
      icon.setPointerCapture(event.pointerId);
      gsap.killTweensOf(offset);
      const { x, y } = point(event);
      grip = { id: event.pointerId, x: x - offset.x, y: y - offset.y };
    });
    icon.addEventListener("pointermove", event => {
      if (event.pointerId !== grip?.id) return;
      const { x, y } = point(event);
      offset.x = x - grip.x;
      offset.y = y - grip.y;
      render();
    });
    // Capture ends on release, touch cancellation or loss of the pointer.
    icon.addEventListener("lostpointercapture", event => {
      if (event.pointerId !== grip?.id) return;
      grip = null;
      gsap.to(offset, {
        x: 0, y: 0, ease: "power3.out", onUpdate: render,
        duration: matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : .65
      });
    });
  }
  art.querySelectorAll("#doodles > g").forEach(enableDrag);

  // Each curve samples the same rising current at a different phase.
  function animateSteam(context) {
    const ink = context.createLinearGradient(0, 110, 0, 8);
    ink.addColorStop(0, "rgba(251,233,205,0)");
    ink.addColorStop(0.16, "rgba(251,233,205,.86)");
    ink.addColorStop(1, "rgba(251,233,205,0)");
    context.setTransform(2, 0, 0, 2, 0, 0);
    context.strokeStyle = ink;
    return time => {
      context.clearRect(0, 0, 105, 115);
      for (let i = 0; i < 3; i++) {
        const phase = time * 2.3 + i * 2;
        context.lineWidth = i === 1 ? 2.9 : 2.3;
        context.globalAlpha = 0.74 + 0.26 * Math.sin(phase);
        context.beginPath();
        for (let h = 0; h <= 104; h += 2) {
          const curl = Math.sin(h * 0.115 - phase) * (2 + h * 0.08);
          const drift = Math.sin(time * 1.25 - h * 0.04) * h * 0.15;
          context.lineTo(37 + i * 13 + drift + curl, 111 - h);
        }
        context.stroke();
      }
    };
  }

  const media = gsap.matchMedia();
  media.add("(prefers-reduced-motion: no-preference)", () => {
    let draw;
    const context = art.querySelector("#steam").getContext("2d");
    if (context) {
      gsap.set(".coffee-steam", { display: "none" });
      draw = animateSteam(context);
      gsap.ticker.add(draw);
    }

    gsap.set(".rxf-sweep", { display: "inline" });
    gsap.to(".rxf-sweep use", {
      strokeDashoffset: "-=100", duration: 3.8, repeat: -1, ease: "none"
    });
    gsap.to("#outgoing-wisp", {
      attr: { d: "M504 239 C542 221 550 247 586 225 S617 201 644 205" },
      duration: 4.1, repeat: -1, yoyo: true, ease: "sine.inOut"
    });
    // The same light passes through the branches, lettering and outgoing mist.
    gsap.to("#stream-light, #letter-light", {
      attr: { x1: 650, x2: 830 },
      duration: 7, repeat: -1, ease: "none"
    });
    gsap.timeline({ repeat: -1, repeatDelay: 2.4 }).to("#infinity", {
      filter: "drop-shadow(0 0 9px #92f6df)", delay: 3.3,
      duration: .65, repeat: 1, yoyo: true, ease: "sine.inOut"
    });
    gsap.to("#student-head", {
      svgOrigin: "685 248", rotation: -4, y: 2, duration: 1.35,
      repeat: -1, yoyo: true, ease: "sine.inOut"
    });
    gsap.to("#doodles > g > g", {
      y: i => i % 2 ? "+=1.8" : "-=2",
      rotation: i => i % 2 ? -.6 : .6,
      transformOrigin: "50% 50%",
      duration: i => 1.8 + (i * 7 % 9) * 0.14,
      stagger: { each: 0.14, repeat: -1, yoyo: true },
      ease: "sine.inOut"
    });
    return () => {
      if (!draw) return;
      gsap.ticker.remove(draw);
      context.clearRect(0, 0, 105, 115);
    };
  }, art);
})();
