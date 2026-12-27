// Text der Oberfläche kommt aus dem Katalog in src/shared/i18n (docs/adr/0005).
// Dieser Wächter findet festen Text, der daran vorbeigeht:
//
// - in Vorlagen von .vue: Text zwischen Tags und die Attribute title,
//   aria-label, placeholder, label, alt, ohne `:` davor;
// - in Code von Hauptprozess, Preload und Oberfläche: Zeichenketten mit
//   Umlaut oder ß, und deutsche Sätze ohne Umlaut (häufige Wörter);
// - im Hauptprozess: `new Error(` mit einem Satz. Was über IPC geht, ist ein
//   `Failed` mit Art und Text aus dem Katalog (Feinschliff 17, A8).
//
// Ausnahmen stehen in `allowed` mit Begründung: Logs und Diagnose bleiben
// deutsch, Text für oder von `claude` wird nie übersetzt (.scratch/app-rahmen/specs/i18n.md,
// Abschnitt 3). Was an ein Modell geht, steht im Katalog der Prompttexte in
// src/shared/prompts/texts (docs/adr/0046); er ist wie der Katalog der Oberfläche
// ganz ausgenommen.
import { matchesGlob } from 'node:path'
import { describe, expect, it } from 'vitest'
import { sources as allSources } from './quellen'

/** Muster der Datei (nur ihr Name, damit ein Umzug nichts bricht) und ein Stück der Zeile, das die Ausnahme trifft. */
const allowed: { file: string; text: string; why: string }[] = [
  {
    file: 'src/main/remote-control/session-start.ts',
    text: 'Meldung enthält den Auftrag',
    why: 'Steht nur im Protokoll, anstelle einer Meldung, die aus dem Auftrag zitiert'
  },
  {
    file: '**/StudioDevUrlDialog.vue',
    text: 'http://localhost:5173/',
    why: 'Beispieladresse im Feld, kein Satz (design-studio/08)'
  },
  {
    file: 'src/shared/workflow/review-verdict.ts',
    text: 'zurückgeben',
    why: 'Festes Schlüsselwort für das maschinenlesbare Urteil im Ticket (Q14)'
  },
  { file: '**/plan-trace.ts', text: 'kann', why: 'Rang einer Anforderung, Schlüsselwort im Plan (projektkarte/09)' },
  { file: '**/plan-trace.ts', text: 'erfüllt', why: 'Urteil eines Gates, Schlüsselwort im Plan (projektkarte/09)' },
  {
    file: '**/plan-trace.ts',
    text: 'übersprungen',
    why: 'Urteil eines Gates, Schlüsselwort im Plan (projektkarte/09)'
  },
  { file: '**/check-plan.ts', text: 'Prüfung:', why: 'Kennzeichen des Prüfplans in einer Ticketdatei' },
  { file: '**/ticket-body.ts', text: 'Prüfung:', why: 'Kennzeichen im Markdown des Tickets, kein Oberflächentext' },
  { file: '**/studio-handoffs.ts', text: 'Auftrag zurückhalten', why: 'Log: Name der Anfrage im Protokoll' },
  { file: '**/studio-notes.ts', text: 'Löschen', why: 'Log: Name der Anfrage im Protokoll' },
  { file: '**/stores/studio.ts', text: 'Prototyp öffnen', why: 'Log: Name der Anfrage im Protokoll' },
  { file: '**/delivery-resume.ts', text: 'Lauf für eine Antwort starten', why: 'Log: Name des Schritts im Protokoll' },
  { file: '**/use-interaction-handover.ts', text: 'Empfänger', why: 'Log: Name der Anfrage im Protokoll' },
  { file: '**/use-interaction-handover.ts', text: 'Bestätigung', why: 'Log: Name der Anfrage im Protokoll' },
  {
    file: 'src/shared/interactions/c4/findings.ts',
    text: 'ruft auf',
    why: 'Daten: vage Aktion, die der Hinweis im Modell des Agenten erkennt, kein Oberflächentext'
  },
  { file: '**/studio-design-system-apply.ts', text: 'Übernehmen-Auftrag', why: 'Log: Name der Anfrage im Protokoll' },
  { file: '**/studio-design-system-apply.ts', text: 'Hash zurücksetzen', why: 'Log: Name der Anfrage im Protokoll' },
  { file: '**/studio-design-system-apply.ts', text: 'Verknüpfung ändern', why: 'Log: Name der Anfrage im Protokoll' },
  {
    file: 'src/main/adapters/app-data/inbox-key-format.ts',
    text: ':3: der',
    why: 'Node-Kennung für Distinguished Encoding Rules (PKCS#8 und SPKI), kein deutscher Artikel und kein Oberflächentext'
  },
  { file: '**/terminal.ts', text: 'Keine kurze ID', why: 'Log, erste Zeile des Satzes' },
  {
    file: '**/event-sink.ts',
    text: 'not-kernel:',
    why: 'Log: Grund als Wort mit dem Namen des Ereignisses, geht nur ins Protokoll (architecture/135)'
  },
  {
    file: '**/local-events.ts',
    text: 'im Hauptprozess',
    why: 'Log: Name des Vorgangs im Protokoll, wenn ein Zuhörer im Hauptprozess wirft (architecture/135)'
  },
  {
    file: '**/unix.ts',
    text: 'Variablen der Login-Shell',
    why: 'Log: Der Fehler geht nur ins Protokoll'
  },
  {
    file: '**/job-object.ts',
    text: 'Kein Pfad zum Addon',
    why: 'Log: Das Detail steht nur im Protokoll des Helfers (terminal/25)'
  },
  {
    file: '**/index.ts',
    text: 'Minimap läuft nur unter macOS, Windows und Linux',
    why: 'Beim Laden des Moduls, bevor es eine Sprache gibt'
  },
  {
    file: '**/define.ts',
    text: 'passt nicht zum Vertrag',
    why: 'Diagnose im Entwicklungs-Build und im Fake-Transport, nie in der Oberfläche (architecture/66)'
  },
  {
    file: '**/define.ts',
    text: 'Schema und Typ unterscheiden sich in',
    why: 'Typfehler des Übersetzers für Entwickler, kein Laufzeittext (architecture/95)'
  },
  {
    file: '**/router.ts',
    text: 'Kein Handler für',
    why: 'Programmierfehler beim Start, der Übersetzer schließt ihn aus (architecture/95)'
  },
  {
    file: '**/no-follow.ts',
    text: 'too many symbolic links',
    why: 'Unter Windows dieselbe Meldung wie die des Systems (ELOOP) unter macOS und Linux'
  },
  // Die erste Nachricht einer Session aus einem Ticket geht an `claude`; ihre Vorgabe gibt es deutsch und englisch.
  ...['Bearbeite {{datei}}', 'Ich teste das Feature', 'Wir beginnen das Feature'].map((text) => ({
    file: '**/prompt.ts',
    text,
    why: 'Text für claude: Vorgabe der ersten Nachricht'
  })),
  // Den Auftrag der ersten Nachricht (`{{auftrag}}`) nach Phase und Typ setzt session-tasks.ts ein (cli-aufrufe/34).
  ...[
    'Kläre die offene Frage',
    'Recherchiere die Frage',
    'Baue einen Clickdummy',
    'Prüfe Commit',
    'Setze das Ticket um',
    'Triagiere das Ticket',
    'Dem Ticket fehlen',
    'Das Ticket ist für',
    'Prüfe nach, was umgesetzt wurde',
    'Review: zurückgeben',
    'Prüfung: <Art>'
  ].map((text) => ({
    file: '**/session-tasks.ts',
    text,
    why: 'Text für claude: Auftrag der ersten Nachricht'
  })),
  // Die Texte der Startvorlagen gehen als erste Nachricht an `claude`; Namen und Beschreibungen stehen im Katalog.
  ...['Kläre die offene Frage', 'Lies zuerst CLAUDE.md', 'Prüfe die Arbeit zu', 'Setze {{datei}} um'].map((text) => ({
    file: '**/builtin-templates.ts',
    text,
    why: 'Text für claude: Startvorlage, deutsche Fassung'
  })),
  {
    file: '**/builtin-templates.ts',
    text: '{{baustein:',
    why: 'Text für claude: Startvorlage mit Bausteinen aus dem Katalog der Prompttexte (cli-aufrufe/23, ADR 0046)'
  },
  // Die Vorlagen des Autopiloten (always-on-agents/05) gehen ebenso an `claude`.
  ...[
    'Prüfe vor dem parallelen Bauen',
    '1. Lesen und planen',
    '2. Bauen',
    '3. Prüfen',
    '4. Review',
    '5. Verbessern',
    '6. Abschließen',
    'Ist eine Prüfung am Ende rot',
    'beginnt, darunter die Ausgabe der Prüfung',
    'Behebe den Bug in'
  ].map((text) => ({
    file: '**/builtin-templates.ts',
    text,
    why: 'Text für claude: Vorlage des Autopiloten, deutsche Fassung'
  })),
  // „Knapp“ (session-templates/13) geht ebenso als erste Nachricht an `claude`.
  {
    file: '**/builtin-templates.ts',
    text: 'Du arbeitest in einer Minimap-Umgebung',
    why: 'Text für claude: Vorlage „Knapp“, deutsche Fassung'
  },
  // Das erste Ticket eines neuen Features steht in seiner Datei, deutsch oder englisch.
  ...['Ziel, Nutzer, Umfang', 'Die Spezifikation beschreibt', 'Offene Fragen sind', 'Die ersten Tickets sind'].map(
    (text) => ({
      file: '**/prompt.ts',
      text,
      why: 'Text der Ticket-Datei „Erstes Konzept“, nicht der Oberfläche'
    })
  ),
  {
    file: '**/prompt.ts',
    text: 'Auf wontfix gesetzt',
    why: 'Vermerk in der Ticket-Datei beim Einstellen eines Features, nicht der Oberfläche'
  },
  {
    file: '**/prompt.ts',
    text: 'wiederhergestellt, weil das Feature wiederbelebt wurde',
    why: 'Vermerk in der Ticket-Datei beim Wiederbeleben eines Features, nicht der Oberfläche'
  },
  {
    file: '**/session-tasks.ts',
    text: 'Behebe den Fehler im Ticket',
    why: 'Auftrag eines Bug-Tickets an claude, nicht der Oberfläche'
  },
  {
    file: '**/prompt.ts',
    text: 'Schritte zum Nachstellen',
    why: 'Überschrift in der Datei eines Bug-Tickets, nicht der Oberfläche'
  },
  {
    file: '**/prompt.ts',
    text: 'Ein Test stellt den Fehler nach',
    why: 'Kriterium in der Datei eines Bug-Tickets, nicht der Oberfläche'
  },
  {
    file: '**/prompt.ts',
    text: 'Mit den Schritten zum Nachstellen',
    why: 'Kriterium in der Datei eines Bug-Tickets, nicht der Oberfläche'
  },
  {
    file: '**/session-tasks.ts',
    text: 'Hake danach jedes erfüllte',
    why: 'Text für claude: Bau-Auftrag endet in „Nachprüfen“ (workflow-board/40)'
  },
  // Der Absatz über den Worktree steht in der ersten Nachricht an `claude`, deutsch oder englisch (Q24).
  ...['Du arbeitest im Worktree', 'ohne Branch', 'Committe auf diesem Branch', 'Dein Ticket liegt im Worktree'].map(
    (text) => ({
      file: '**/worktree-agent.ts',
      text,
      why: 'Text für claude: Absatz über den Worktree (worktree-management/07)'
    })
  ),
  {
    file: '**/new-worktree.ts',
    text: 'ß',
    why: 'Kein Text: ß wird im Namen eines Branches zu ss'
  },
  // Wörter in Werten der Vorlagenvariablen; sie gehen mit der Vorlage an `claude` (cli-aufrufe/34).
  ...['die Dokumentation zum Feature', 'noch keine Features'].map((text) => ({
    file: 'src/shared/template-variables/labels.ts',
    text,
    why: 'Text für claude: Wert einer Vorlagenvariablen, nicht der Oberfläche'
  })),
  {
    file: '**/event-journal/index.ts',
    text: 'Journal der Ereignisse schreiben',
    why: 'Log: Name des Vorgangs im Protokoll (erweiterungen/14)'
  },
  ...[
    'Einstellungen einer Erweiterung lesen',
    'Einstellung einer Erweiterung speichern',
    'Daten einer Erweiterung lesen',
    'Daten einer Erweiterung speichern'
  ].map((text) => ({
    file: 'src/main/adapters/app-data/extension-profile.ts',
    text,
    why: 'Log: Name des Vorgangs im Protokoll, wenn das Lesen oder Schreiben scheitert'
  })),
  { file: '**/stores/extension-trust.ts', text: 'Vertrauen zurücknehmen', why: 'Log: Name der Anfrage im Protokoll' },
  ...['Teile aus dem Manifest fehlen im Bündel', 'Zähler ${area} gescheitert'].map((text) => ({
    file: '**/extension-api/lazy.ts',
    text,
    why: 'Log der Erweiterung (`api.logger.error`) für ihren Autor, nicht der Oberfläche (erweiterungen/29)'
  })),
  {
    file: '**/extension-api/client.ts',
    text: 'steht nicht in uses',
    why: 'Log der Erweiterung (`api.logger.warn`) für ihren Autor, nicht der Oberfläche'
  },
  {
    file: '**/adapters/mcp-server-process.ts',
    text: 'Minimap-MCP-Server: Die Eingabe',
    why: 'Diagnose auf stderr des MCP-Prozesses für `claude` und die CI, nicht der Oberfläche'
  },
  {
    file: '**/contract/manifest.ts',
    text: 'Manifest für',
    why: 'Diagnose: Ein Eintrag des Vertrags lässt sich nicht als JSON Schema beschreiben (Programmierfehler)'
  },
  ...['Kanal außerhalb des Vertrags', 'serve gehört nicht in eine Erweiterung'].map((text) => ({
    file: 'src/main/ipc/plugins/core-activation.ts',
    text,
    why: 'Programmierfehler beim Start einer Kern-Erweiterung (erweiterungen/19); der Start fängt ihn und protokolliert'
  })),
  {
    file: 'src/main/ipc/plugins/core-context.ts',
    text: 'keine Verbindung des Kerns',
    why: 'Programmierfehler: `context.api` ohne Client im Zusammenbau (erweiterungen/19); nie an der Oberfläche'
  },
  {
    file: 'src/main/ipc/plugins/define.ts',
    text: 'läuft nicht',
    why: 'Start einer Kern-Erweiterung ohne ihre `uses`; `activate` fängt ihn, protokolliert und meldet `load-failed`'
  },
  // Löschen einer Sandbox (sandbox-projekt/04).
  {
    file: 'src/main/app/phases/late-parts.ts',
    text: 'compose: not ready:',
    why: 'Programmierfehler: Ein Teil des Zusammenbaus wird gebraucht, bevor seine Phase ihn eingetragen hat'
  },
  ...[{ file: 'src/main/app/sandbox-deletion-parts.ts', text: 'native Sessions:' }].map((entry) => ({
    ...entry,
    why: 'Log: Der Fehler geht nur ins Protokoll'
  })),
  ...[
    'gilt für die ganze App',
    'nur Kennungen von Sessions',
    'nach Kennung der Inbox',
    'das Register im Speicher',
    'nennt nur Konfigurationsordner'
  ].map((text) => ({
    file: 'src/main/adapters/app-data/folder-rules.ts',
    text,
    why: 'Begründung in der Tabelle für Entwickler, wird nie angezeigt'
  })),
  {
    file: '**/backlog-file.ts',
    text: 'Aus Azure DevOps übernommen',
    why: 'Kennzeichen in der Datei eines Work Items; sie ist für jeden Rechner gleich, auch bei anderer Sprache (azure-devops/03)'
  },
  ...['ä', 'ö', 'ü', 'Ä', 'Ö', 'Ü', 'ß'].map((text) => ({
    file: '**/html-tokens.ts',
    text,
    why: 'Das Zeichen zu einem HTML-Zeichenverweis wie `&auml;` (azure-devops/03)'
  }))
]

const sources = allSources.filter(
  ({ file }) =>
    /^src\/(main|preload|renderer\/src|shared)\//.test(file) &&
    !file.startsWith('src/shared/i18n/') &&
    !file.startsWith('src/shared/prompts/texts/') &&
    /\.(ts|vue)$/.test(file) &&
    !file.endsWith('.test.ts')
)

/** Ohne Kommentare, Zeile für Zeile mit Nummer. Grob, aber für diesen Zweck genug. */
function codeLines(text: string): { line: number; code: string }[] {
  let inBlock = false
  return text.split('\n').flatMap((raw, index) => {
    let code = raw
    if (inBlock) {
      const end = code.indexOf('*/')
      if (end < 0) return []
      code = code.slice(end + 2)
      inBlock = false
    }
    code = code.replace(/\/\*.*?\*\//g, '')
    const start = code.indexOf('/*')
    if (start >= 0) {
      inBlock = true
      code = code.slice(0, start)
    }
    code = code.replace(/(^|[^:'"`])\/\/.*$/, '$1').replace(/<!--.*?-->/g, '')
    return code.trim() ? [{ line: index + 1, code }] : []
  })
}

const LETTERS = /\p{L}{2,}/u
const UMLAUT = /[äöüÄÖÜß]/
/**
 * Häufige deutsche Wörter, die es im Englischen nicht gibt. So fällt auch ein
 * Satz ohne Umlaut auf, etwa „Die Session ist weg.“
 */
const GERMAN_WORDS =
  /(?<![\p{L}\w.-])(der|das|und|nicht|ist|ein|eine|einen|einem|einer|kein|keine|keinen|wird|werden|wurde|sich|auf|noch|nur|oder|auch|zu|im|den|dem|des|sind|beim|vom|zum|zur|nach|ohne|kann|konnte|bitte|gibt|fehlt|hat|haben|leer)(?![\p{L}\w-])/u
const isGerman = (text: string): boolean => UMLAUT.test(text) || GERMAN_WORDS.test(text)

/** Die Vorlage einer .vue-Datei und die Zeile, in der sie beginnt. */
function template(text: string): { start: number; body: string } | undefined {
  const lines = text.split('\n')
  const start = lines.findIndex((line) => line.startsWith('<template'))
  const end = lines.findLastIndex((line) => line.startsWith('</template>'))
  if (start < 0 || end < 0) return undefined
  return { start: start + 2, body: lines.slice(start + 1, end).join('\n') }
}

/**
 * Text zwischen Tags, ohne Kommentare, `{{ … }}` und den Inhalt von <kbd> und
 * <code> (Tasten und Befehle bleiben, wie sie sind). Dazu feste Attribute, die
 * man liest.
 */
function templateFindings(file: string, text: string): string[] {
  const found = template(text)
  if (!found) return []
  const lineAt = (offset: number): number => found.start + found.body.slice(0, offset).split('\n').length - 1
  // Gleich lang ersetzen, damit die Zeilen stimmen.
  const blank = (match: string): string => match.replace(/[^\n]/g, ' ')
  const body = found.body
    .replace(/<!--[\s\S]*?-->/g, blank)
    .replace(/\{\{[\s\S]*?\}\}/g, blank)
    .replace(/<(kbd|code)\b[^>]*>[\s\S]*?<\/\1>/g, blank)
  const findings: string[] = []
  // Tags samt Attributen überspringen; dazwischen steht Text.
  for (const match of body.matchAll(/>([^<>]+)</g)) {
    let offset = match.index! + 1
    for (const piece of match[1]!.split('\n')) {
      if (LETTERS.test(piece)) findings.push(`${file}:${lineAt(offset)}: ${piece.trim()}`)
      offset += piece.length + 1
    }
  }
  for (const match of body.matchAll(/(?<![:\w-])(title|aria-label|placeholder|label|alt)="([^"]*)"/g)) {
    if (LETTERS.test(match[2]!)) findings.push(`${file}:${lineAt(match.index!)}: ${match[1]}="${match[2]}"`)
  }
  return findings.sort((a, b) => Number(a.split(':')[1]) - Number(b.split(':')[1]))
}

/** Protokoll und Konsole bleiben deutsch (.scratch/app-rahmen/specs/i18n.md, Abschnitt 3). */
const LOG_CALL = /\b(logError|logInfo|logWarn|reportError|log\.(error|info)|console\.(error|warn|info|log))\(/

function scriptFindings(file: string, text: string): string[] {
  const script = file.endsWith('.vue')
    ? text.replace(/<template[\s\S]*<\/template>/, (block) => block.replace(/[^\n]/g, ''))
    : text
  return codeLines(script)
    .filter(({ code }) => !LOG_CALL.test(code))
    .flatMap(({ line, code }) =>
      [...code.matchAll(/'([^'\n]*)'|"([^"\n]*)"|`([^`]*)`/g)]
        .map((match) => match[1] ?? match[2] ?? match[3] ?? '')
        .filter(isGerman)
        .map((literal) => `${file}:${line}: ${literal}`)
    )
}

/**
 * Im Hauptprozess: `new Error(` mit einem Satz als Text. Ein Fehler mit
 * Meldung geht als `Failed` mit Art, sein Text kommt aus dem Katalog.
 */
function errorFindings(file: string, text: string): string[] {
  if (!file.startsWith('src/main/')) return []
  return codeLines(text).flatMap(({ line, code }) =>
    [...code.matchAll(/new Error\(\s*(?:'([^'\n]*)'|"([^"\n]*)"|`([^`]*)`)/g)]
      .map((match) => match[1] ?? match[2] ?? match[3] ?? '')
      .filter((literal) => /\p{L}{2,}[^\p{L}]+\p{L}{2,}/u.test(literal.replace(/\$\{[^}]*\}/g, '')))
      .map((literal) => `${file}:${line}: new Error(${literal})`)
  )
}

/** Ein Fund hat die Form `datei:zeile: text`; die Ausnahme trifft ihn, wenn Muster und Text passen. */
const matches = (finding: string, { file, text }: { file: string; text: string }): boolean =>
  matchesGlob(finding.slice(0, finding.indexOf(':')), file) && finding.includes(text)

function isAllowed(finding: string): boolean {
  return allowed.some((exception) => matches(finding, exception))
}

function findingsOf(file: string, text: string): string[] {
  return [
    ...(file.endsWith('.vue') ? templateFindings(file, text) : []),
    ...scriptFindings(file, text),
    ...errorFindings(file, text)
  ]
}

describe('Fester Text an der Oberfläche', () => {
  it('kommt nur aus dem Katalog', () => {
    const findings = sources.flatMap(({ file, text }) => findingsOf(file, text))
    expect(findings.filter((finding) => !isAllowed(finding))).toEqual([])
  })

  it('jede Ausnahme wird noch gebraucht', () => {
    const findings = sources.flatMap(({ file, text }) => findingsOf(file, text))
    const unused = allowed.filter((exception) => !findings.some((finding) => matches(finding, exception)))
    expect(unused).toEqual([])
  })

  it('findet einen neuen deutschen Text in einer Komponente', () => {
    const probe = '<template>\n  <button title="Schließen">Öffnen</button>\n</template>\n'
    expect(templateFindings('src/renderer/src/components/Probe.vue', probe)).toEqual([
      'src/renderer/src/components/Probe.vue:2: Öffnen',
      'src/renderer/src/components/Probe.vue:2: title="Schließen"'
    ])
    expect(scriptFindings('src/main/probe.ts', "const label = 'Datei öffnen'\n")).toEqual([
      'src/main/probe.ts:1: Datei öffnen'
    ])
  })

  it('findet einen deutschen Satz ohne Umlaut (Feinschliff 17)', () => {
    expect(scriptFindings('src/main/probe.ts', "const text = 'Die Session ist weg.'\n")).toEqual([
      'src/main/probe.ts:1: Die Session ist weg.'
    ])
    expect(scriptFindings('src/renderer/src/probe.ts', 'const text = `Ordner ${name} fehlt`\n')).toEqual([
      'src/renderer/src/probe.ts:1: Ordner ${name} fehlt'
    ])
    // Englisch, Schlüssel und Kanäle bleiben unbemerkt.
    expect(
      scriptFindings(
        'src/main/probe.ts',
        [
          "const a = 'The session is gone.'",
          "const b = 'sessions:stop.cli'",
          "const c = 'die'",
          "logInfo('attention.alert')"
        ].join('\n')
      )
    ).toEqual([])
  })

  it('findet new Error mit einem Satz im Hauptprozess (Feinschliff 17)', () => {
    expect(errorFindings('src/main/probe.ts', 'throw new Error(`Unexpected ID: ${value}`)\n')).toEqual([
      'src/main/probe.ts:1: new Error(Unexpected ID: ${value})'
    ])
    expect(
      errorFindings(
        'src/main/probe.ts',
        [
          'throw new Error(messages().failures.common.unknown)',
          'reject(new Error(message.error))',
          "new Error('a')"
        ].join('\n')
      )
    ).toEqual([])
    expect(errorFindings('src/renderer/src/probe.ts', "throw new Error('Not here at all')\n")).toEqual([])
  })
})
