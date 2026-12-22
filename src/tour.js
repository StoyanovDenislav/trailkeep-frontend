// First-visit tour of the map page: which steps to show and where the card goes. Pure, so it's tested.

export const TOUR_STEPS = [
  { target: ".panel", title: "Your people", body: "Everyone you share with, and what they're doing right now. Select someone to follow them and see their day." },
  { target: ".pill", title: "Groups", body: "Choose which group shows on the map, start a new group, or leave one." },
  { target: ".globe", title: "See everyone", body: "Zoom out so everyone fits on the map." },
  { target: ".pointer", title: "People off the map", body: "Bubbles at the edge point to people outside the view. Select one to go to them." },
  { target: ".invite", title: "Invite people", body: "Make a one-time link or QR code to bring someone into a group." },
  { target: ".account", title: "You and your phones", body: "Set up a phone here: it shows a code that fills in the app for you. You can also sign out or replay this tour." },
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
