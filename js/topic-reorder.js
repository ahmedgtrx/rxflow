export function createTopicReorder(panel, save, reload) {
  const status = document.createElement("div");
  status.setAttribute("role", "status");
  panel.append(status);
  let active;
  let saving = false;

  function announce(message, error = false) {
    status.className = error ? "topic-order-error" : "sr-only";
    status.textContent = message;
  }

  function attach(row, topic, count) {
    const handle = document.createElement("button");
    handle.type = "button";
    handle.className = "topic-grip";
    handle.dataset.moveTopic = topic.id;
    handle.setAttribute("aria-label", "Move " + topic.title);
    handle.setAttribute("aria-pressed", "false");
    handle.title = "Drag to move, or press Space, use arrow keys, then Space to save. Escape cancels.";
    handle.setAttribute("aria-description", handle.title);
    handle.disabled = count < 2;
    row.classList.add("movable-topic");
    row.prepend(handle);

    handle.onpointerdown = event => {
      if (!event.isPrimary || event.button !== 0 || handle.disabled || saving) return;
      active?.cancel();
      handle.focus({ preventScroll: true });
      handle.setPointerCapture(event.pointerId);
      start(row, handle, event);
    };
    handle.onclick = event => {
      // Keyboard and assistive activation. Pointer release already handled the drop.
      if (event.detail || saving) return;
      if (active) active.drop();
      else start(row, handle);
    };
  }

  function start(row, handle, pointer) {
    const list = row.parentElement;
    const rows = [...list.children];
    const from = rows.indexOf(row);
    let to = from;
    const events = new AbortController();
    const options = { signal: events.signal };
    const origin = list.getBoundingClientRect().top;
    const rects = rows.map(item => item.getBoundingClientRect());
    const source = rects[from];
    let y = pointer?.clientY;
    let dragging = false;
    let frame;
    active = { cancel: () => finish(false), drop: () => finish(true) };
    handle.setAttribute("aria-pressed", "true");
    list.classList.add("ordering-topics");
    row.classList.add("moving-topic");
    announcePosition();

    function announcePosition() {
      announce(`Position ${to + 1} of ${rows.length}. Use arrows to move, Space to save or Escape to cancel.`);
    }

    // Leave controls and focus in place until drop. Each displaced row moves
    // by the dragged row's height, even when notes and links wrap differently.
    function preview(index) {
      if (index === to) return;
      to = index;
      rows.forEach((item, i) => {
        if (i === from) return;
        const shift = i > from && i <= to ? -1 : i < from && i >= to ? 1 : 0;
        item.style.transform = shift ? `translateY(${shift * source.height}px)` : "";
      });
      if (!pointer) {
        const offset = to > from ? rects[to].bottom - source.bottom : rects[to].top - source.top;
        row.style.transform = `translateY(${offset}px)`;
        row.scrollIntoView({ block: "nearest", behavior: "instant" });
        announcePosition();
      }
    }

    function draw(top) {
      const delta = y - pointer.clientY + origin - top;
      const offset = Math.max(origin - source.top, Math.min(delta, rects.at(-1).bottom - source.bottom));
      row.style.transform = `translateY(${offset}px)`;
      let index = from;
      while (index < rows.length - 1 && source.bottom + offset > rects[index + 1].top + rects[index + 1].height / 2) index++;
      while (index > 0 && source.top + offset < rects[index - 1].top + rects[index - 1].height / 2) index--;
      preview(index);
    }

    function tick() {
      const bounds = list.getBoundingClientRect();
      if (!bounds.height) return finish(false);
      const speed = y < 60 && bounds.top < 0 ? y - 60
        : y > innerHeight - 60 && bounds.bottom > innerHeight ? y - innerHeight + 60 : 0;
      if (speed) window.scrollBy({ top: Math.max(-18, Math.min(18, speed / 3)), behavior: "instant" });
      draw(speed ? list.getBoundingClientRect().top : bounds.top);
      frame = requestAnimationFrame(tick);
    }

    if (pointer) {
      const track = event => {
        if (event.pointerId !== pointer.pointerId) return;
        y = event.clientY;
        if (!dragging && Math.abs(y - pointer.clientY) >= 4) {
          dragging = true;
          frame = requestAnimationFrame(tick);
        }
        if (event.type === "pointerup") {
          if (dragging) draw(list.getBoundingClientRect().top);
          finish(true);
        } else if (event.type !== "pointermove") finish(false);
      };
      for (const type of ["pointermove", "pointerup", "pointercancel", "lostpointercapture"]) {
        handle.addEventListener(type, track, options);
      }
    } else {
      handle.addEventListener("blur", active.cancel, options);
    }
    window.addEventListener("blur", active.cancel, options);
    window.addEventListener("resize", active.cancel, options);
    window.addEventListener("keydown", event => {
      if (event.key === "Escape") {
        event.preventDefault();
        finish(false);
      } else if (!pointer && ["ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) {
        event.preventDefault();
        const target = { ArrowUp: to - 1, ArrowDown: to + 1, Home: 0, End: rows.length - 1 };
        preview(Math.max(0, Math.min(rows.length - 1, target[event.key])));
      }
    }, options);

    async function finish(commit) {
      events.abort();
      cancelAnimationFrame(frame);
      active = null;
      if (pointer && handle.hasPointerCapture(pointer.pointerId)) handle.releasePointerCapture(pointer.pointerId);
      handle.setAttribute("aria-pressed", "false");
      list.classList.remove("ordering-topics");
      row.classList.remove("moving-topic");
      for (const item of rows) item.style.transform = "";
      if (!commit || from === to) {
        announce("Order unchanged.");
        if (!pointer && document.activeElement === handle) handle.scrollIntoView({ block: "nearest" });
        return;
      }

      const ids = () => [...list.querySelectorAll(".topic-grip")].map(button => button.dataset.moveTopic);
      const original = ids();
      const next = row.nextSibling;
      list.insertBefore(row, to > from ? rows[to].nextSibling : rows[to]);
      handle.focus({ preventScroll: true });
      saving = true;
      panel.classList.add("saving-topic-order");
      announce("Saving topic order.");
      let saved = false;
      try {
        await save(original, ids());
        saved = true;
        await reload();
        if (document.activeElement === document.body) {
          const replacement = panel.querySelector(`.topic-grip[data-move-topic="${CSS.escape(handle.dataset.moveTopic)}"]`);
          replacement?.focus({ preventScroll: true });
        }
        announce("Topic order saved.");
      } catch (error) {
        if (!saved) {
          const focused = document.activeElement === handle;
          list.insertBefore(row, next);
          if (focused) handle.focus();
        }
        announce(saved ? "Order saved. Reload the page to refresh." : "Order not saved. " + error.message, true);
      } finally {
        saving = false;
        panel.classList.remove("saving-topic-order");
      }
    }
  }

  return { attach, cancel: () => active?.cancel() };
}
