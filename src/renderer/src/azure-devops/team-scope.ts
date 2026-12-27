/**
 * Welche Work Items zum Backlog eines Teams gehören (azure-devops/14), rein und nur aus dem, was in den Dateien steht: der
 * Bereich nach den Regeln des Teams und die Iteration unter seiner Backlog-Iteration. Wie Azure DevOps unterscheidet der
 * Vergleich Groß- und Kleinschreibung nicht und geht Stück für Stück, damit `Portal` nicht zu `Portalseite` passt.
 */
import type { BacklogItem } from '../../../shared/azure-devops/backlog'
import type { TeamScope } from '../../../shared/azure-devops/teams'

const parts = (path: string): string[] => path.toLowerCase().split('\\').filter(Boolean)
const isUnder = (path: readonly string[], top: readonly string[]): boolean =>
  top.every((part, index) => path[index] === part)

export function inTeam({ areas, iteration }: TeamScope): (item: BacklogItem) => boolean {
  const wanted = areas.map(({ path, children }) => ({ top: parts(path), children }))
  const under = parts(iteration)
  return (item) => {
    // Fehlt eines, etwa nach einer Änderung von Hand, ist die Zugehörigkeit nicht belegt.
    if (item.area === undefined || item.iteration === undefined) return false
    const area = parts(item.area)
    // Vorn steht das Projekt; die Backlog-Iteration nennt der Dienst ohne es.
    if (!isUnder(parts(item.iteration).slice(1), under)) return false
    return wanted.some(({ top, children }) => isUnder(area, top) && (children || area.length === top.length))
  }
}
