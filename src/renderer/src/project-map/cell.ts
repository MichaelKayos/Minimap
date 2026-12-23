import type { MapTexts } from '../../../shared/i18n/de/project-map'
import type { Cell } from './layout'

export function cellText(cell: Cell, t: MapTexts, feature: (id: string) => string) {
  switch (cell.kind) {
    case 'node':
      return ''
    case 'summary':
      return feature(cell.feature.id)
    case 'folded':
      return t.folded(cell.count)
    case 'lane':
      return cell.title
    case 'more':
      return [cell.hidden && t.more(cell.hidden), cell.ended && t.endedSessions(cell.ended)].filter(Boolean).join(' · ')
  }
}
