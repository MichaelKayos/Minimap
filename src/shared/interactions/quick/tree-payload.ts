/**
 * Die Antwort eines Bausteins mit Werten je Blatt (Ticket 11, 43): für den Compose-Baum die Werte selbst, für
 * Kurztypen mit eigener Rechnung (budget: Budget des Agenten als Vorgabe; scope: getrimmt, Grenzen auch leer)
 * deren Nutzlast. Dieselbe Rechnung wie im Host; Rahmen und Vorschau zeigen so, was gesendet würde.
 */
import { accessPayloadOf } from './access'
import { apiPayloadOf } from './api'
import { batchPayloadOf } from './batch'
import { budgetPayloadOf } from './budget'
import { componentValuesOf } from './component'
import { composePayloadOf, type ComposeNode } from './compose-tree'
import { databasePayloadOf } from './database'
import { failurePayloadOf } from './failure'
import { fieldPayloadOf } from './field-type'
import { impactPayloadOf } from './impact'
import { matrixPayloadOf } from './matrix'
import { scopePayloadOf } from './scope'

type PayloadOf = (nodes: readonly ComposeNode[], values: unknown) => Record<string, unknown> | undefined

/** Kurztypen, deren Antwort nicht genau die Werte je Blatt sind. */
const OWN_PAYLOAD: Readonly<Record<string, PayloadOf>> = {
  budget: budgetPayloadOf,
  scope: scopePayloadOf,
  // Ticket 45: Felder unverändert, ein unberührtes optionales Textfeld als leerer Text.
  sources: fieldPayloadOf,
  // Ticket 44: Antwort in der Form der Spezifikation, nicht die Werte je Blatt.
  matrix: matrixPayloadOf,
  batch: batchPayloadOf,
  bug: fieldPayloadOf,
  handoff: fieldPayloadOf,
  // Ticket 54: alle gezeigten Änderungen mit Weg und Hinweis.
  api: apiPayloadOf,
  // Ticket 55: der Vorschlag mit erster Tabelle und dem Füllwert aus Typ und Pflicht.
  database: databasePayloadOf,
  // Ticket 56: retries und pauseMs nur bei retry, auch wenn der Entwurf sie noch hält.
  failure: failurePayloadOf,
  // Ticket 58: Ausgangspunkt und nur die von ihm aus erreichbaren Prüfbereiche.
  impact: impactPayloadOf,
  // Ticket 57: jede Zelle der Matrix und die Begründung, sobald ein Zugriff vorgeschlagen ist.
  access: accessPayloadOf,
  // Ticket 53: optionId, reason und revisit, eine unberührte Wiedervorlage als leerer Text.
  adr: fieldPayloadOf,
  // Ticket 60: die Werte der Felder, leere optionale entfallen; Komponente und Version legt der Typ darum.
  component: componentValuesOf
}

/** Die Nutzlast zum Entwurf eines Bausteins; `undefined`, solange er nicht zum Senden reicht. */
export const blockPayloadOf = (
  block: string | undefined,
  nodes: readonly ComposeNode[],
  values: unknown
): Record<string, unknown> | undefined => ((block && OWN_PAYLOAD[block]) || composePayloadOf)(nodes, values)
