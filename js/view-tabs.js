import { createElement as h, createRoot, useLayoutEffect, useRef } from "./vendor/schedule-react.js";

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

// Only the fixed SVGs in moduleViewIcons are passed here.
function ModuleIcon({ svg, percent }) {
  const host = useRef(null);
  useLayoutEffect(() => {
    const ring = host.current.querySelector(".topic-ring");
    if (ring) ring.style.strokeDashoffset = 100 - (percent ?? 0);
  }, [percent]);
  return h("span", { ref: host, className: "module-icon", dangerouslySetInnerHTML: { __html: svg } });
}

export function ViewTabs({ items, selected, onSelect }) {
  return items.map(item => h("button", {
    ...item.attributes,
    key: item.value,
    type: "button",
    title: item.title,
    className: "segment-button" + (item.value === selected ? " active" : "") + (item.unread ? " has-unread" : ""),
    "aria-pressed": item.value === selected,
    onClick: () => onSelect(item.value)
  }, item.icon && h(ModuleIcon, { svg: item.icon, percent: item.percent }), item.label,
  item.count != null && h("span", null, item.count || "")));
}

// React owns the switch. Existing panels retain their form values and listeners.
export function mountTabs(host, items, selected, onChange) {
  const root = createRoot(host);
  const index = value => items.findIndex(item => item.value === value);
  function render() {
    root.render(h(ViewTabs, { items, selected, onSelect: select }));
  }
  function select(value) {
    const direction = index(value) - index(selected);
    selected = value;
    render();
    onChange(value, direction);
  }
  render();
  return {
    select,
    update(value, changes) {
      items = items.map(item => item.value === value ? { ...item, ...changes } : item);
      render();
    }
  };
}
