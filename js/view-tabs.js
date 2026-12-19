import { createElement as h, createRoot } from "./vendor/schedule-react.js";

const motion = matchMedia("(prefers-reduced-motion: no-preference)");
const running = new WeakMap();

export function enterView(element, direction) {
  running.get(element)?.cancel();
  if (!direction || !motion.matches || !element.animate) return;
  const animation = element.animate([
    { opacity: 0.35, transform: `translateX(${Math.sign(direction) * 12}px)` },
    { opacity: 1, transform: "translateX(0)" }
  ], { duration: 220, easing: "cubic-bezier(.2,.7,.3,1)" });
  running.set(element, animation);
  return animation;
}

// A pill that travels between the tabs instead of every tab repainting its own
// background, so a switch reads as movement rather than a jump. It sits beside
// the React host, never inside it: React owns the buttons and would reconcile a
// foreign node away. The frame only exists to give the pill something to be
// positioned against; the switcher keeps its own layout.
function createPill(switcher) {
  const frame = document.createElement("div");
  frame.className = "tab-pill-frame";
  switcher.before(frame);
  frame.append(switcher);
  const pill = document.createElement("span");
  pill.className = "tab-pill";
  pill.setAttribute("aria-hidden", "true");
  frame.append(pill);
  let placed = false;

  function place(button, glide = true) {
    if (!button || !pill.isConnected) return;
    const box = button.getBoundingClientRect();
    const home = frame.getBoundingClientRect();
    // A closed module has no layout yet; the observer places the pill when it
    // opens instead of parking it at zero width.
    if (!box.width || !home.width) return;
    const offset = `translate(${box.left - home.left}px, ${box.top - home.top}px)`;
    const width = `${box.width}px`;
    if (!placed || !glide) {
      // The first position and any resize land without a glide: only a switch
      // is a move worth animating.
      pill.style.transition = "none";
      pill.style.transform = offset;
      pill.style.width = width;
      void pill.offsetWidth;
      pill.style.transition = "";
    } else {
      pill.style.transform = offset;
      pill.style.width = width;
    }
    pill.style.height = `${box.height}px`;
    pill.classList.add("ready");
    placed = true;
  }

  const active = () => switcher.querySelector('.segment-button[aria-pressed="true"]');
  const refresh = (glide = false) => place(active(), glide);
  new ResizeObserver(() => refresh(false)).observe(switcher);
  window.addEventListener("resize", () => refresh(false));

  return { place, refresh, frame };
}

// Only the fixed SVGs in moduleViewIcons are passed here.
export function ViewTabs({ items, selected, onSelect }) {
  return items.map(item => h("button", {
    ...item.attributes,
    key: item.value,
    type: "button",
    title: item.title,
    "data-view": item.value,
    className: "segment-button" + (item.value === selected ? " active" : "") + (item.unread ? " has-unread" : ""),
    "aria-pressed": item.value === selected,
    onClick: () => onSelect(item.value)
  }, item.icon && h("span", { className: "module-icon", dangerouslySetInnerHTML: { __html: item.icon } }), item.label,
  item.count != null && h("span", null, item.count || "")));
}

// React owns the switch. Existing panels retain their form values and listeners.
export function mountTabs(host, items, selected, onChange, options = {}) {
  const root = createRoot(host);
  const pill = options.pill ? createPill(host) : null;
  const index = value => items.findIndex(item => item.value === value);
  const buttonFor = value => host.querySelector(`.segment-button[data-view="${CSS.escape(value)}"]`);
  function render() {
    root.render(h(ViewTabs, { items, selected, onSelect: select }));
  }
  function select(value) {
    const direction = index(value) - index(selected);
    selected = value;
    // The buttons are already in the document with their final geometry, so the
    // pill can start moving in this same frame while React repaints the labels.
    pill?.place(buttonFor(value), true);
    render();
    onChange(value, direction);
  }
  render();
  // React commits the buttons a task later, so the first placement waits a
  // frame; it never glides.
  requestAnimationFrame(() => pill?.refresh(false));
  return {
    select,
    // The switcher lives inside the pill's frame now, so this is what belongs
    // where the switcher used to be appended.
    frame: pill?.frame,
    update(value, changes) {
      items = items.map(item => item.value === value ? { ...item, ...changes } : item);
      render();
      requestAnimationFrame(() => pill?.refresh(false));
    },
    refreshPill: () => pill?.refresh(false)
  };
}
