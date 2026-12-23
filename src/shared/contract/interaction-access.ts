/**
 * Vertrag der Aktivierung der Interaktionsseiten (agent-driven-interactions/10, Q75, Q92): die Wahl der Umgebung
 * des Fensters (Vorgabe, ein, aus), die globale Vorgabe (Einstellung `interactionsDefault` der Erweiterung) und
 * was daraus gilt. `available` sagt, ob dieser Build einen Lauf überhaupt vorbereiten kann; ob die installierte
 * CLI den Server annimmt, sagt die Fähigkeit `interactions` von `native.capabilities`. Nichts davon ändert die
 * Konfiguration von Claude.
 */
import * as v from 'valibot'
import { ACTIVATION_CHOICES } from '../interactions/activation'
import { FILE_DECISIONS, type FileAccessItem } from '../interactions/file-access'
import { counterSchema, interactionIdSchema, localIdSchema } from '../interactions/ids'
import { NETWORK_FAILURES, NETWORK_METHODS, type NetworkAccessItem } from '../interactions/network-access'
import { PROJECT_CONTENT_KINDS } from '../interactions/project-content'
import { INTERACTION_REASONS } from '../interactions/reasons'
import { none, request, schemaOf } from './define'

const state = v.object({
  choice: v.picklist(ACTIVATION_CHOICES),
  globalDefault: v.boolean(),
  active: v.boolean(),
  source: v.picklist(['environment', 'default']),
  available: v.boolean()
})
export type InteractionAccessState = v.InferOutput<typeof state>

/** `no-environment`: Das Fenster zeigt keine Umgebung; `unsaved`: Die Wahl ließ sich nicht speichern. */
const refused = v.object({ reason: v.picklist(['no-environment', 'unsaved']) })

const fileItem = schemaOf<FileAccessItem>()(
  v.object({
    id: localIdSchema,
    kind: v.exactOptional(v.picklist(PROJECT_CONTENT_KINDS)),
    path: v.pipe(v.string(), v.maxLength(1_024)),
    purpose: v.pipe(v.string(), v.maxLength(200)),
    decision: v.picklist([...FILE_DECISIONS, 'ask']),
    target: v.picklist(['ok', 'outside', 'missing', 'too-large'])
  })
)
const fileRefused = v.object({ reason: v.picklist(INTERACTION_REASONS) })

const headerValue = v.exactOptional(v.pipe(v.string(), v.maxLength(200)))

const networkItem = schemaOf<NetworkAccessItem>()(
  v.object({
    id: localIdSchema,
    purpose: v.pipe(v.string(), v.maxLength(200)),
    method: v.picklist(NETWORK_METHODS),
    url: v.pipe(v.string(), v.maxLength(2_048)),
    // Je erlaubte Kopfzeile ein Feld statt `record` mit Auswahl: So lässt sich das Manifest als JSON Schema schreiben.
    headers: v.exactOptional(
      v.object({ accept: headerValue, 'accept-language': headerValue, 'content-type': headerValue })
    ),
    body: v.exactOptional(v.pipe(v.string(), v.maxLength(16 * 1024))),
    decision: v.picklist([...FILE_DECISIONS, 'ask']),
    outcome: v.exactOptional(
      v.picklist(['received', 'kept', ...NETWORK_FAILURES.filter((reason) => reason !== 'not-granted')])
    )
  })
)

export const interactionAccess = {
  /** Was für die Umgebung dieses Fensters gilt. */
  state: request('interaction-access.state', { in: none, out: v.union([state, refused]), reads: true }),
  /** Setzt die Wahl der Umgebung dieses Fensters; gilt ab dem nächsten Lauf. */
  choose: request('interaction-access.choose', {
    in: v.strictObject({ choice: v.picklist(ACTIVATION_CHOICES) }),
    out: v.union([state, refused])
  }),
  /**
   * Die Dateien, die eine Custom-Seite als Kopie braucht, mit Zweck, Entscheidung und Zustand ihres Ziels (Q17,
   * Q32); nur für eine Frage der Umgebung dieses Fensters, sonst `unauthorized`.
   */
  files: request('interaction-access.files', {
    in: v.object({ interactionId: interactionIdSchema }),
    out: v.union([v.array(fileItem), fileRefused]),
    reads: true
  }),
  /**
   * Ablehnen, einmal erlauben, bis Widerruf erlauben oder widerrufen, für die gezeigte Fassung. Wirkt ab dem
   * nächsten Öffnen des Gastes; schon kopierte Daten holt ein Widerruf nicht zurück.
   */
  decideFile: request('interaction-access.decide-file', {
    in: v.object({
      interactionId: interactionIdSchema,
      version: counterSchema,
      fileId: localIdSchema,
      choice: v.picklist([...FILE_DECISIONS, 'revoke'])
    }),
    out: v.union([v.array(fileItem), fileRefused])
  }),
  /**
   * Die Netzaufrufe einer Custom-Seite mit Zweck, Methode, Ziel, Daten, Entscheidung und letztem Abruf (Ticket 35);
   * nur für eine Frage der Umgebung dieses Fensters, sonst `unauthorized`; ohne Transport `unavailable`.
   */
  network: request('interaction-access.network', {
    in: v.object({ interactionId: interactionIdSchema }),
    out: v.union([v.array(networkItem), fileRefused]),
    reads: true
  }),
  /**
   * Ablehnen, einmal erlauben, bis Widerruf erlauben (nur `GET`) oder widerrufen, für die gezeigte Fassung. Der
   * Host ruft beim nächsten Öffnen des Gastes ab; was schon an die Seite ging, holt ein Widerruf nicht zurück.
   */
  decideNetwork: request('interaction-access.decide-network', {
    in: v.object({
      interactionId: interactionIdSchema,
      version: counterSchema,
      requestId: localIdSchema,
      choice: v.picklist([...FILE_DECISIONS, 'revoke'])
    }),
    out: v.union([v.array(networkItem), fileRefused])
  })
}
