export function intersectingWindows(windows, from, to) {
  return windows.filter(window =>
    Date.parse(window.deploymentStartAt) < +to && Date.parse(window.deploymentEndAt) > +from
  ).sort((a, b) => Date.parse(a.deploymentStartAt) - Date.parse(b.deploymentStartAt));
}

export function conflictingIds(windows, from, to) {
  const conflicts = new Set();
  let latest = null;
  let latestEnd = -Infinity;
  for (const window of intersectingWindows(windows, from, to)) {
    const start = Math.max(Date.parse(window.deploymentStartAt), +from);
    const end = Math.min(Date.parse(window.deploymentEndAt), +to);
    if (start < latestEnd) {
      conflicts.add(window.id);
      conflicts.add(latest.id);
    }
    if (end > latestEnd) {
      latest = window;
      latestEnd = end;
    }
  }
  return conflicts;
}
