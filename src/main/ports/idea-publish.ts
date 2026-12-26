/**
 * Der Draft-PR einer Idee (remote-control/22): committet Plan und Tickets, pusht den Branch und legt genau einen Pull
 * Request an oder führt ihn nach. Sonst geht nichts hinaus.
 */
import type { AbsolutePath } from '../../shared/brands'
import type { IdeaPlace, PublishReason } from '../../shared/remote/publish'

export type PublishReply<T> = { value: T } | { reason: PublishReason }

export interface IdeaOrder extends IdeaPlace {
  /** Der Ordner unter `.scratch/`; der Branch heißt nach ihm. */
  area: string
  title: string
  /** Der Abschnitt der Beschreibung, den Minimap pflegt. */
  section: string
  /** Die Nachricht des Commits. */
  message: string
  /** Ob ein fehlender Pull Request entsteht; sonst führt der Auftrag nur einen vorhandenen nach. */
  create: boolean
  /** Unmittelbar vor jedem Schritt gefragt, der etwas hinausgibt. */
  allowed(): boolean
}

export interface IdeaPublish {
  /** Wohin ein Draft-PR aus diesem Ordner ginge. */
  place(cwd: AbsolutePath): Promise<PublishReply<IdeaPlace>>
  /** Die Nummer des einen offenen Pull Requests zum Branch der Idee. */
  publish(cwd: AbsolutePath, order: IdeaOrder): Promise<PublishReply<number>>
}

export interface BranchPull {
  number: number
  /** Der Commit, auf dem er auf GitHub steht. */
  head: string
  body: string
  /** Beim Autopiloten: Den Branch schreibt dann nur er (remote-control/25). */
  handed: boolean
}

/** Was GitHub dazu beiträgt; ein Teil von `GitHubClient`. */
export interface IdeaPulls {
  repository(name: string): Promise<PublishReply<{ isPublic: boolean; base: string }>>
  /** Der offene Pull Request zum Branch; `null`: Es gab nie einen. Gab es nur geschlossene, ist der Grund `closed`. */
  find(repository: string, branch: string): Promise<PublishReply<BranchPull | null>>
  create(
    repository: string,
    pull: { base: string; branch: string; title: string; body: string }
  ): Promise<PublishReply<number>>
  describe(repository: string, number: number, body: string): Promise<boolean>
}
