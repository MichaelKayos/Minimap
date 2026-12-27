import * as v from 'valibot'

const text = v.pipe(v.string(), v.nonEmpty())

/**
 * Die Bestätigung der Workflows, gebunden an ihr Ziel und dessen Stand (workflows/27). Nur sie nutzen sie: die Prüfung
 * unter `src/main/workflows/policy/` und die gespeicherte Freigabe (`src/main/ports/workflow-profile.ts`). Sie ist
 * kein gemeinsames Schema: Die Freigaben an einem Arbeitsstand (`grantSchema` in `src/shared/work-contexts/access.ts`,
 * M15) und die Zugriffe der Agenten-API (`src/shared/agent-api/access.ts`) sind absichtlich eigene, mit eigenem
 * Empfänger, eigener Dauer und eigenem Widerruf.
 *
 * Nur das Ziel ist Pflicht: Jede Bestätigung nennt die Teile, an die sie wirklich gebunden ist. Die Freigabe eines
 * Workflows bindet Datei und Rechte, aber keine Fassung, und läuft nur ab, wenn sie einen Ablauf nennt.
 */
export const confirmationSchema = v.strictObject({
  target: text,
  /** Der Stand, für den bestätigt wurde; Zahl oder Text, je nach Besitzer des Ziels. */
  revision: v.optional(v.union([text, v.pipe(v.number(), v.safeInteger())])),
  /** Der bestätigte Inhalt als vergleichbarer Text: eine Prüfsumme oder der Inhalt selbst. */
  checksum: v.optional(text),
  rights: v.optional(v.array(text)),
  /** Zeitpunkt in Millisekunden, ab dem die Bestätigung nicht mehr gilt. */
  expiresAt: v.optional(v.pipe(v.number(), v.safeInteger()))
})
type Confirmation = v.InferOutput<typeof confirmationSchema>

/** Der Zustand des Ziels unmittelbar vor der Wirkung; `rights` sind die Rechte, die sie braucht. */
type Current = Omit<Confirmation, 'expiresAt'> & { now?: number }

function covers(granted: string[] | undefined, needed: string[] | undefined) {
  if (!granted && !needed) return true
  return !!granted && !!needed?.length && needed.every((right) => granted.includes(right))
}

/**
 * Prüft eine Bestätigung vor der Wirkung erneut. Ein Teil, den nur eine Seite nennt, gilt als Abweichung: Fehlende
 * Angaben machen die Prüfung nie weiter. Ein anderes Ziel ist `denied`, denn dafür liegt keine Bestätigung vor.
 * Reihenfolge der Gründe: Ziel, Stand, Inhalt, Rechte, Ablauf. Was nur die Workflows kennen (`target` für eine
 * ungültige Zielangabe der Aufgabe, `budget`, `duplicate`), prüfen sie selbst (`src/main/workflows/policy/`).
 */
export function stillValid(
  confirmed: Confirmation,
  current: Current
): { ok: true } | { reason: 'stale' | 'changed' | 'denied' | 'expired' } {
  if (confirmed.target !== current.target) return { reason: 'denied' }
  if (confirmed.revision !== current.revision) return { reason: 'stale' }
  if (confirmed.checksum !== current.checksum) return { reason: 'changed' }
  if (!covers(confirmed.rights, current.rights)) return { reason: 'denied' }
  const { expiresAt } = confirmed
  if (expiresAt !== undefined && !(expiresAt > (current.now ?? Infinity))) return { reason: 'expired' }
  return { ok: true }
}
