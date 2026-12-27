import type { ImportItem } from './outside-import'
export function report(items: Pick<ImportItem, 'directory' | 'size' | 'status'>[]) {
  const counts = { copied: 0, skipped: 0, pending: 0, failed: 0, copying: 0, undone: 0, files: 0, bytes: 0 }
  for (const item of items) {
    if (item.directory) continue
    counts.files++
    counts.bytes += item.size
    counts[item.status]++
  }
  return counts
}
