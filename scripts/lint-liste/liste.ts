// Die Arbeitsliste aus den Warnungen von oxlint (quality/41): zählen, ordnen und als Markdown ausgeben. Liest und schreibt nichts.

/** Ein Befund, wie ihn `oxlint -f json` nennt; nur die Felder, die die Liste braucht. */
export interface Befund {
  code: string
  message: string
  filename: string
  labels: readonly { span: { line: number } }[]
}
interface Stelle {
  datei: string
  zeilen: number[]
}
interface Regel {
  name: string
  anzahl: number
  stellen: Stelle[]
}
interface Liste {
  anzahl: number
  /** Regeln mit Befunden, die mit den wenigsten zuerst: Sie sind am schnellsten fertig. */
  regeln: Regel[]
  /** Regeln ohne Befund im ganzen Code: Sie können als Fehler nach `.oxlintrc.json`. */
  fertig: string[]
  bereiche: { name: string; anzahl: number }[]
}

/** `typescript(no-unsafe-call)` heißt in der Konfiguration `typescript/no-unsafe-call`, `eslint(radix)` nur `radix`. */
export function regelName(code: string): string {
  const [, plugin, regel] = /^([\w-]+)\((.+)\)$/.exec(code) ?? []
  if (!plugin || !regel) return code
  return plugin === 'eslint' ? regel : `${plugin}/${regel}`
}

/** `src/main/sessions/x.ts` gehört zu `src/main/sessions`, `src/renderer/src/stores/x.ts` zu `src/renderer/src/stores`. */
const bereichVon = (datei: string) =>
  datei
    .split('/')
    .slice(0, -1)
    .slice(0, datei.startsWith('src/renderer/src/') ? 4 : 3)
    .join('/')

function gruppiert<T>(alle: readonly T[], schluessel: (eins: T) => string): [string, T[]][] {
  const gruppen = new Map<string, T[]>()
  for (const eins of alle) {
    const name = schluessel(eins)
    gruppen.set(name, [...(gruppen.get(name) ?? []), eins])
  }
  return [...gruppen]
}

const nachName = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)

/** `regeln`: alle eingeschalteten; `vollstaendig`: über den ganzen Code gelaufen, sonst sagt „ohne Befund“ nichts. */
export function listeAus(befunde: readonly Befund[], regeln: readonly string[], vollstaendig: boolean): Liste {
  const gefunden = gruppiert(befunde, ({ code }) => regelName(code)).map(([name, eigene]) => ({
    name,
    anzahl: eigene.length,
    stellen: gruppiert(eigene, ({ filename }) => filename.replaceAll('\\', '/'))
      .map(([datei, hier]) => ({
        datei,
        zeilen: hier.map(({ labels }) => labels[0]?.span.line ?? 1).sort((a, b) => a - b)
      }))
      .sort((a, b) => nachName(a.datei, b.datei))
  }))
  const namen = new Set(gefunden.map(({ name }) => name))
  return {
    anzahl: befunde.length,
    regeln: gefunden.sort((a, b) => a.anzahl - b.anzahl || nachName(a.name, b.name)),
    fertig: vollstaendig ? regeln.filter((name) => !namen.has(name)).sort(nachName) : [],
    bereiche: gruppiert(befunde, ({ filename }) => bereichVon(filename.replaceAll('\\', '/')))
      .map(([name, eigene]) => ({ name, anzahl: eigene.length }))
      .sort((a, b) => b.anzahl - a.anzahl || nachName(a.name, b.name))
  }
}

/** Die Zahlen ohne Stellen, für Konsole und Zusammenfassung der CI. */
export function uebersicht(liste: Liste): string {
  return [
    `**${liste.anzahl} Warnungen** in ${liste.regeln.length} Regeln.`,
    '',
    '| Regel | Warnungen | Dateien |',
    '| --- | ---: | ---: |',
    ...liste.regeln.map(({ name, anzahl, stellen }) => `| ${name} | ${anzahl} | ${stellen.length} |`),
    '',
    '| Bereich | Warnungen |',
    '| --- | ---: |',
    ...liste.bereiche.slice(0, 15).map(({ name, anzahl }) => `| ${name} | ${anzahl} |`),
    ...(liste.fertig.length > 0
      ? ['', `Ohne Befund, können als Fehler nach \`.oxlintrc.json\`: ${liste.fertig.join(', ')}`]
      : [])
  ].join('\n')
}

/** Die ganze Liste: Übersicht, dann je Regel die Dateien zum Abhaken. */
export function alsMarkdown(liste: Liste): string {
  const teile = liste.regeln.map(({ name, anzahl, stellen }) =>
    [
      `## ${name} (${anzahl})`,
      '',
      ...stellen.map(({ datei, zeilen }) => `- [ ] \`${datei}\`: Zeile ${zeilen.join(', ')}`)
    ].join('\n')
  )
  return ['# Verbesserungsliste aus dem Linter', uebersicht(liste), ...teile].join('\n\n') + '\n'
}
