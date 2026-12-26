/**
 * Die Namen der Fähigkeiten des Kerns (erweiterungen/26): schlank, ohne Schemas. Manifest, Daten einer Erweiterung
 * (`capabilities` in `definePlugin`) und Register lesen nur dies; Schnittstellen stehen in den Dateien daneben.
 *
 * Der Katalog ist geschlossen und gehört dem Kern. Ein Name darf einen Namensraum `<id>.<name>` tragen, wenn nur
 * diese Kern-Erweiterung die Fähigkeit liest (`design-studio.tabs`, erweiterungen/36); Nutzer-Erweiterungen
 * erklären keine eigenen (erweiterungen/38).
 */
export const CAPABILITY_NAMES = [
  'message-delivery',
  'agent-directory',
  'worktree-view',
  'review-threads',
  'trust-exemption',
  'session-tools',
  'visual-check',
  'design-studio.tabs',
  'pull-request-source',
  'pull-request-view',
  'pull-request-sessions',
  'pull-request-handover',
  'inbox-chats',
  'agent-profiles'
] as const

export type CapabilityName = (typeof CAPABILITY_NAMES)[number]

/**
 * Wer anbieten darf: `any` Kern und Nutzer, `core` nur `origin: 'core'`. Nutzer bieten Haupt-Fähigkeiten über den
 * Erweiterungs-Host an (erweiterungen/35); das geht nur mit asynchronen Methoden (Typsperre `UserOfferable` in
 * `./index.ts`). Asynchron allein öffnet nichts: Jede Öffnung für Nutzer ist eine eigene Entscheidung und eine Zeile
 * hier.
 */
export const OFFERED_BY = {
  // Über den Erweiterungs-Host (erweiterungen/35, Entscheidung 3).
  'message-delivery': 'any',
  'agent-directory': 'any',
  'worktree-view': 'any',
  // Nur Kern, obwohl die Haupt-Seite asynchron ist (erweiterungen/27, Entscheidung 5; erweiterungen/35, Entscheidung 3).
  'review-threads': 'core',
  // Für immer nur Kern: Eine Nutzer-Erweiterung, die die Vertrauensfrage aufheben könnte, höbe Q7 auf (erweiterungen/32).
  'trust-exemption': 'core',
  // Vorerst nur Kern: Keine Nutzer-Erweiterung gibt Sessions einen MCP-Server; eine Öffnung ist eine eigene
  // Entscheidung (Q35/Q36, erweiterungen/32, Entscheidung 7).
  'session-tools': 'core',
  // Die Prüfspalte fragt den Prüftab (erweiterungen/36, Entscheidung 3); heute bietet ihn das Design-Studio an.
  'visual-check': 'any',
  // Reiter des Studios von anderen Erweiterungen, auch von Nutzern (erweiterungen/36, Entscheidung 5).
  'design-studio.tabs': 'any',
  // Entscheidet, was als Pull Request gilt, geprüft und später gemergt wird (ADR 0058).
  'pull-request-source': 'core',
  // Nur Kern: Titel, Diffs und Kommentare des Projekts gehen von hier an gekoppelte Handys (remote-control/12).
  'pull-request-view': 'core',
  // Nur Kern: Wer hier antwortet, bestimmt den Ordner einer vom Handy gestarteten Session (remote-control/13).
  'pull-request-sessions': 'core',
  // Nur Kern: Danach arbeitet auf irgendeinem Rechner ein Agent ohne Aufsicht (remote-control/23).
  'pull-request-handover': 'core',
  // Nur Kern: Nachrichten des Projekts gehen von hier an gekoppelte Handys, und was von dort kommt, lässt Agenten arbeiten (remote-control/80).
  'inbox-chats': 'core',
  // Nur Kern: Bestimmt, mit welchen Rechten Agenten arbeiten (remote-control/81).
  'agent-profiles': 'core'
} as const satisfies Readonly<Record<CapabilityName, 'any' | 'core'>>

/**
 * Auf welchen Seiten eine Fähigkeit eine Schnittstelle hat, ohne die Schemas (erweiterungen/35): Das Manifest prüft
 * damit, dass eine Nutzer-Erweiterung für jede Seite das Bündel hat, das die Umsetzung bringt. Mit dem Katalog
 * gleich hält es ein Test (`tests/unit/shared/capabilities/catalog.test.ts`).
 */
export const CAPABILITY_SIDES = {
  'message-delivery': ['main'],
  'agent-directory': ['renderer'],
  'worktree-view': ['renderer'],
  'review-threads': ['main', 'renderer'],
  'trust-exemption': ['main'],
  'session-tools': ['main'],
  'visual-check': ['renderer'],
  'design-studio.tabs': ['renderer'],
  'pull-request-source': ['main'],
  'pull-request-view': ['main'],
  'pull-request-sessions': ['main'],
  'pull-request-handover': ['main'],
  'inbox-chats': ['main'],
  'agent-profiles': ['main']
} as const satisfies Readonly<Record<CapabilityName, readonly ('main' | 'renderer')[]>>

export const isCapabilityName = (name: string): name is CapabilityName =>
  (CAPABILITY_NAMES as readonly string[]).includes(name)

/** Ob eine Nutzer-Erweiterung diese Fähigkeit anbieten darf: bekannt und für alle offen. */
export const userMayOffer = (name: string): boolean => isCapabilityName(name) && OFFERED_BY[name] === 'any'
