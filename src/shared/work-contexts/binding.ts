/**
 * Zuordnung einer Arbeitskopie zu einem lokalen Projekt (Forschung 48, ADR 0027, D30, D31).
 * Projekt und konkrete Arbeitskopie sind getrennte Bindungen. Das Projekt hängt an der
 * physischen Identität des gemeinsamen Git-Ordners (`anchor`), nicht an Pfad, Remote,
 * Branch oder HEAD: Verknüpfte Worktrees teilen ihn, unabhängige Klone haben je einen
 * eigenen. Ein Ordner ohne Repository ist sein eigener Anker. Was nicht eindeutig passt,
 * wird nicht verbunden.
 */
import type { UnclearCause } from './model'

/** Was sich an einer Arbeitskopie beobachten lässt; `unreadable`, wenn ihr Git-Ordner nicht eindeutig lesbar ist. */
export type CheckoutFacts =
  | {
      kind: 'git' | 'folder'
      /** Der echte Pfad der Arbeitskopie, ohne Verknüpfungen. */
      path: string
      /** Die physische Identität des Ordners der Arbeitskopie. */
      folder: string
      /** Die physische Identität des gemeinsamen Git-Ordners, ohne Repository die des Ordners. */
      anchor: string
      /** Der echte Pfad dazu. */
      anchorPath: string
    }
  | { kind: 'unreadable' }

/** Eine bekannte Arbeitskopie mit dem Anker ihres Projekts. */
export interface KnownCheckout {
  checkoutId: string
  projectId: string
  path: string
  folder: string
  anchor: string
  anchorPath: string
}

interface KnownProject {
  projectId: string
  anchor: string
  anchorPath: string
}

/** Die bekannten Bindungen, die zu den Fakten passen könnten. */
interface KnownBindings {
  byPath?: KnownCheckout | undefined
  byFolder?: KnownCheckout | undefined
  byAnchor?: KnownProject | undefined
}

/**
 * `known`: genau diese Arbeitskopie ist gebunden; `join`: ein neuer Worktree desselben,
 * unverschobenen Repositorys tritt dem Projekt bei; `new`: neues Projekt mit erster
 * Arbeitskopie; `unclear`: manuelle Wiederverknüpfung nötig, nichts wird geschrieben.
 */
type BindingDecision =
  | { kind: 'known'; projectId: string; checkoutId: string }
  | { kind: 'join'; projectId: string }
  | { kind: 'new' }
  | { kind: 'unclear'; cause: UnclearCause }

export function decideBinding(facts: CheckoutFacts, known: KnownBindings): BindingDecision {
  if (facts.kind === 'unreadable') return { kind: 'unclear', cause: 'unreadable' }
  const { byPath, byFolder, byAnchor } = known
  if (byPath) {
    // Am alten Pfad zählt nur derselbe Ordner im selben, unverschobenen Repository.
    const same =
      byPath.folder === facts.folder && byPath.anchor === facts.anchor && byPath.anchorPath === facts.anchorPath
    return same
      ? { kind: 'known', projectId: byPath.projectId, checkoutId: byPath.checkoutId }
      : { kind: 'unclear', cause: 'path-reused' }
  }
  // Derselbe Ordner unter neuem Pfad: Umzug, keine stille Vererbung.
  if (byFolder) return { kind: 'unclear', cause: 'moved' }
  if (byAnchor) {
    return byAnchor.anchorPath === facts.anchorPath
      ? { kind: 'join', projectId: byAnchor.projectId }
      : { kind: 'unclear', cause: 'moved' }
  }
  return { kind: 'new' }
}
