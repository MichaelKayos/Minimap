/**
 * Wie ein Pfad in der Eingabe von claude stehen muss, damit er die Datei liest.
 * Und wie die App einen Namen mit Zeichen zeigt, die dort nicht hindürfen.
 */

/**
 * Zeichen, die im Terminal etwas abschicken oder auslösen könnten (Steuerzeichen
 * samt Zeilenumbruch und Escape, Zeilen- und Absatztrenner), und solche, die die
 * Schreibrichtung drehen und so etwas anderes zeigen, als dasteht.
 */
const UNSAFE = /[\p{Cc}\p{Zl}\p{Zp}\u202a-\u202e\u2066-\u2069]/u

/** Für die Anzeige eines Dateinamens: Solche Zeichen stehen als „�“ da. */
export function visibleName(text: string): string {
  return text.replace(new RegExp(UNSAFE, 'gu'), '\ufffd')
}

// Die Regeln darunter stammen aus claude 2.1.326.

/**
 * Auch mitten im Pfad beginnt nach Leerraum oder diesen Satzzeichen eine
 * weitere Erwähnung, selbst zwischen Anführungszeichen.
 */
const SECOND_MENTION = /[\s。、？！]@/

/**
 * `#L10` meint Zeilen einer Datei. Passt der Pfad auf dieses Muster, liest
 * claude nur den Teil vor dem ersten `#`.
 */
const CUT_AT_HASH = /^[^#]+(#L\d+(-\d+)?)?(#[^#]*)?$/

/**
 * `@pfad`, oder mit Anführungszeichen `@"pfad"`. `undefined`: Der Name darf
 * nicht ins Terminal, oder claude kennt für ihn keine Schreibweise. Einzelne
 * Zeichen wegzulassen oder zu ersetzen, ergäbe den Pfad einer anderen Datei.
 *
 * Ohne Anführungszeichen endet der Pfad am ersten Leerraum, und am Ende fällt
 * alles weg, was kein ASCII-Buchstabe, keine Ziffer und kein `_` ist. Mit
 * Anführungszeichen endet er am nächsten `"`. Dort lässt sich keines schreiben.
 */
export function fileMention(path: string): string | undefined {
  if (UNSAFE.test(path) || SECOND_MENTION.test(path)) return undefined
  // Leerraum am Rand schneidet claude weg.
  if (path !== path.trim() || (path.includes('#') && CUT_AT_HASH.test(path))) return undefined
  // `~` meint sonst den eigenen Ordner des Nutzers, `agent-` einen Agenten.
  const target = /^(~|agent-)/.test(path) ? `./${path}` : path
  if (!/\s/.test(target) && !target.startsWith('"') && /\w$/.test(target)) return `@${target}`
  // `@"… (agent)"` meint einen Agenten.
  if (target.includes('"') || target.endsWith(' (agent)')) return undefined
  return `@"${target}"`
}

/**
 * Was beim Ziehen oder Einfügen eines Eintrags aus dem Baum ins Terminal kommt.
 * Dateien und Ordner schreibt claude gleich: Bei einem Ordner liest er seinen
 * Inhalt, ein Schrägstrich am Ende ist nicht nötig. Bei einem Verweis nach
 * außen oder ohne Ziel läse claude ein Ziel, dem die App selbst nicht folgt.
 */
export function entryMention(
  link: 'inside' | 'outside' | 'broken' | undefined,
  path: string
): string | undefined {
  if (link === 'outside' || link === 'broken') return undefined
  return fileMention(path)
}

/** Ein Eintrag des Baums, soweit es für seine Erwähnung zählt. */
export interface MentionedEntry {
  path: string
  kind: 'file' | 'folder'
  link?: 'inside' | 'outside' | 'broken' | undefined
}

/**
 * Die Dateien für „Neue Session mit Datei…“ (session-templates/08 und 10),
 * mit ihrer Erwähnung. Gehört die angeklickte Datei zur Auswahl, alle
 * markierten Dateien in der Reihenfolge von `selection` (der des Baums),
 * sonst nur sie. Ordner und Einträge, die sich nicht erwähnen lassen, fallen
 * weg. Auf einem Ordner, oder wenn nichts bleibt, gibt es den Eintrag nicht:
 * dann leer.
 */
export function sessionFiles(
  clicked: MentionedEntry,
  selection: readonly MentionedEntry[]
): { path: string; mention: string }[] {
  if (clicked.kind !== 'file') return []
  const entries = selection.some((entry) => entry.path === clicked.path) ? selection : [clicked]
  return entries.flatMap((entry) => {
    const mention = entry.kind === 'file' ? entryMention(entry.link, entry.path) : undefined
    return mention === undefined ? [] : [{ path: entry.path, mention }]
  })
}
