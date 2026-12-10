// Projected edges may cover one or more canonical links. A self-link or a
// node used in both directions must not arbitrarily be labelled as a source.
export function traceEndpoints(ends, link, canonicalIds, selectedId) {
  if (!selectedId || (link.id !== selectedId && !canonicalIds?.includes(selectedId))) return;
  const mark = (id, role) => {
    const prior = ends.get(id);
    ends.set(id, prior && prior !== role ? 'both' : role);
  };
  mark(link.from, 'from');
  mark(link.to, 'to');
}
