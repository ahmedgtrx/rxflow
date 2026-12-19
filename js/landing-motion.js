(() => {
  const art = document.querySelector(".premium-visual");
  if (!art || !window.gsap) return;

  // Each curve samples the same rising current at a different phase.
  function animateSteam(context) {
    const ink = context.createLinearGradient(0, 110, 0, 8);
    ink.addColorStop(0, "rgba(22,50,79,0)");
    ink.addColorStop(0.16, "rgba(22,50,79,.86)");
    ink.addColorStop(1, "rgba(22,50,79,0)");
    context.setTransform(2, 0, 0, 2, 0, 0);
    context.strokeStyle = ink;
    return time => {
      context.clearRect(0, 0, 105, 115);
      for (let i = 0; i < 3; i++) {
        const phase = time * 2.3 + i * 2;
        context.lineWidth = i === 1 ? 4.4 : 3.4;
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
    function trace(selector, delay, duration) {
      const path = art.querySelector(selector);
      const length = path.getTotalLength();
      gsap.set(path, { strokeDasharray: length });
      gsap.from(path, { strokeDashoffset: length, delay, duration, ease: "power1.inOut" });
    }
    trace("#arrow-left path", 0.28, 0.52);
    trace("#arrow-left path:last-child", 0.76, 0.2);
    trace("#arrow-right path", 0.92, 0.72);
    gsap.to("#student-head", {
      svgOrigin: "1062 363", rotation: -4, y: 2, duration: 1.35,
      repeat: -1, yoyo: true, ease: "sine.inOut"
    });
    gsap.to("#doodles > g", {
      y: i => i % 2 ? 6 : -7,
      rotation: i => i % 2 ? -2 : 2,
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

  media.add("(prefers-reduced-motion: no-preference) and (pointer: fine)", () => {
    const moveX = gsap.quickTo("#illustration", "x", { duration: 0.8 });
    const moveY = gsap.quickTo("#illustration", "y", { duration: 0.8 });
    const depth = gsap.quickTo("#doodles", "x", { duration: 1 });
    function move(event) {
      const x = event.clientX / innerWidth - 0.5;
      moveX(x * 16);
      moveY((event.clientY / innerHeight - 0.5) * 14);
      depth(x * 14);
    }
    function reset() {
      moveX(0);
      moveY(0);
      depth(0);
    }
    window.addEventListener("pointermove", move);
    document.documentElement.addEventListener("pointerleave", reset);
    return () => {
      window.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", reset);
    };
  }, art);
})();
