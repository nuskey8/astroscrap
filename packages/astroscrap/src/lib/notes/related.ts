interface NoteLinks {
  id: string;
  targets: readonly string[];
}

export interface RelatedNoteGroups {
  oneHop: string[];
  twoHop: Map<string, string[]>;
}

export type RelatedNoteGraph = Map<string, RelatedNoteGroups>;

export function buildRelatedNotes(notes: readonly NoteLinks[]): RelatedNoteGraph {
  const edges = new Map<string, Set<string>>();

  function connect(from: string, to: string) {
    const targets = edges.get(from) ?? new Set();
    targets.add(to);
    edges.set(from, targets);
  }

  for (const { id, targets } of notes) {
    const source = `note:${id}`;
    for (const target of targets) {
      if (target === id) continue;
      const destination = `note:${target}`;
      connect(source, destination);
      connect(destination, source);
    }
  }

  return new Map(
    notes.map(({ id }) => {
      const direct = edges.get(`note:${id}`) ?? new Set<string>();
      const indirect = new Map<string, string>();
      for (const neighbor of direct) {
        for (const candidate of edges.get(neighbor) ?? []) {
          if (!indirect.has(candidate)) indirect.set(candidate, neighbor);
        }
      }

      const oneHop: string[] = [];
      const twoHop = new Map<string, string[]>();
      for (const { id: candidate } of notes) {
        if (candidate === id) continue;
        const key = `note:${candidate}`;
        if (direct.has(key)) {
          oneHop.push(candidate);
          continue;
        }

        const via = indirect.get(key);
        if (!via) continue;
        const group = twoHop.get(via) ?? [];
        group.push(candidate);
        twoHop.set(via, group);
      }
      return [id, { oneHop, twoHop }] as const;
    }),
  );
}
