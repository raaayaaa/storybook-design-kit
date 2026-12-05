// The stories the scan reads: the index's own stories (no maps, no composed refs), with the fields the scan needs.
import type { IndexEntry } from '../shared';

const MAP_TAG = 'kind:map';

export const indexOf = (index: Record<string, unknown> | undefined): IndexEntry[] =>
  Object.values(index ?? {}).flatMap((e) => {
    const x = e as Partial<IndexEntry> & { type?: string; refId?: string; tags?: string[] };
    return x.type === 'story' && !x.refId && x.importPath && x.exportName && !x.tags?.includes(MAP_TAG)
      ? [{ type: 'story' as const, id: x.id!, title: x.title!, name: x.name!, exportName: x.exportName, importPath: x.importPath }]
      : [];
  });
