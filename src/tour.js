// First-visit tour of the map page: which steps to show and where the card goes. Pure, so it's tested.
// title and body are message keys (src/locales/en.json).

export const TOUR_STEPS = [
  { target: ".panel", title: "tour.people.title", body: "tour.people.body" },
  { target: ".pill", title: "tour.groups.title", body: "tour.groups.body" },
  { target: ".globe", title: "tour.everyone.title", body: "tour.everyone.body" },
  { target: ".pointer", title: "tour.offMap.title", body: "tour.offMap.body" },
  { target: ".invite", title: "tour.invite.title", body: "tour.invite.body" },
  { target: ".account", title: "tour.account.title", body: "tour.account.body" },
];

/** Keeps steps whose target is on screen. rects: target selector -> {left, top, width, height} or null. */
export function visibleSteps(steps, rects, viewport) {
  return steps.filter(({ target }) => {
    const r = rects[target];
    return !!r && r.width > 0 && r.height > 0 && r.left < viewport.width && r.top < viewport.height && r.left + r.width > 0 && r.top + r.height > 0;
  });
}

/** Card under the target when it fits, else above it, else pinned to the bottom; clamped to the screen. */
export function cardPosition(rect, card, viewport, gap = 12, margin = 16) {
  const left = Math.min(Math.max(margin, rect.left), Math.max(margin, viewport.width - card.width - margin));
  const below = rect.top + rect.height + gap;
  if (below + card.height + margin <= viewport.height) return { left, top: below };
  const above = rect.top - gap - card.height;
  if (above >= margin) return { left, top: above };
  return { left, top: Math.max(margin, viewport.height - card.height - margin) };
}
