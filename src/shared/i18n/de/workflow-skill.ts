/**
 * Gerüsttexte eines Workflow-Skills (workflows/29, S10). Sie gehen an Agenten, kommen aber bewusst
 * aus dem Katalog, damit der Skill in der gewählten Sprache entsteht. Alle Parameter sind schon
 * escaped: Namen, Pfade und Bedingungen kommen als fertiges Markdown herein. Keine Werkzeugnamen
 * nur eines Anbieters.
 */
const list = (items: readonly string[], word: string) =>
  items.length < 2 ? (items[0] ?? '') : items.slice(0, -1).join(', ') + ' ' + word + ' ' + items.at(-1)

export const workflowSkill = {
  and: (items: readonly string[]) => list(items, 'und'),
  or: (items: readonly string[]) => list(items, 'oder'),
  describe: (name: string) => `Führt den Workflow „${name}“ aus.`,
  useWhen: (occasions: string) => `Verwenden, wenn ${occasions}.`,
  manual: (name: string) => `der Nutzer den Workflow „${name}“ starten will`,
  schedule: (minutes: number) => `der Ablauf regelmäßig laufen soll (alle ${minutes} Minuten)`,
  completion: (id: string) => `der Workflow ${id} abgeschlossen ist`,
  events: {
    timer: (minutes: number) => `${minutes} Minuten vergangen sind`,
    file: (path: string) => `sich die Datei ${path} ändert`,
    ticket: (path: string) => `das Ticket ${path} bereit ist`,
    feature: (path: string) => `die Spezifikation ${path} angelegt ist`,
    git: 'ein neuer Commit vorliegt',
    event: (name: string) => `das Ereignis ${name} eintritt`,
    decision: (id: string) => `die Entscheidung ${id} freigegeben ist`
  },
  about: (name: string, version: string) =>
    `Dieser Skill beschreibt den Workflow „${name}“ in der veröffentlichten Fassung ${version}.`,
  standards: (files: string) => `Halte dich an ${files}.`,
  inputs: 'Eingaben',
  inputsIntro: 'Frag den Nutzer vor dem ersten Schritt nach diesen Angaben, sofern sie noch fehlen:',
  required: 'Pflicht',
  defaultValue: (value: string) => `Vorgabe ${value}`,
  types: {
    string: 'Text',
    number: 'Zahl',
    boolean: 'Ja oder Nein',
    json: 'JSON',
    file: 'Pfad einer Datei'
  },
  steps: 'Schritte',
  stepsIntro: 'Arbeite die Schritte der Reihe nach ab. Jeder Schritt sagt, wie es weitergeht.',
  templates: 'In Anweisungen steht `{{…}}` für eine Eingabe (`start.…`) oder ein Ergebnis eines früheren Schritts.',
  kinds: {
    start: 'Start',
    end: 'Ende',
    human: 'Rückfrage',
    prompt: 'Anweisung',
    agent: 'Agentenaufgabe',
    service: 'Dienst',
    exclusive: 'Entscheidung',
    parallel: 'Parallele Schritte',
    subprocess: 'Teilablauf',
    call: 'Aufruf'
  },
  instruction: 'Anweisung:',
  instructionIn: (link: string) => `Die Anweisung steht in ${link}. Lies sie und folge ihr.`,
  role: (role: string) => `Rolle: ${role}.`,
  after: (steps: string) => `Erst nach Schritt ${steps}.`,
  read: (path: string) => `Lies ${path}.`,
  skill: (name: string, path: string) => `Nutze den Skill ${name} (${path}).`,
  stepInputs: 'Eingaben dieses Schritts:',
  bound: (name: string, source: string) => `${name} aus ${source}`,
  outputs: 'Ergebnis:',
  ask: 'Halte an und frage den Nutzer.',
  askFields: 'Frag nach diesen Angaben:',
  answers: 'Mögliche Antworten:',
  accept: 'annehmen: Der Schritt ist erledigt.',
  reject: 'ablehnen: Brich den Ablauf ab.',
  revise: (steps: string) => `überarbeiten: Geh zurück zu dem Schritt, den der Nutzer nennt (Schritt ${steps}).`,
  decidesNext: (step: number) => `Die Antwort entscheidet in Schritt ${step}, wie es weitergeht.`,
  wait: (event: string) => `Warte hier, bis ${event}, dann mach weiter. Kannst du nicht warten, frag den Nutzer.`,
  command: 'Führe diesen Befehl aus:',
  cwd: (folder: string) => `Im Ordner ${folder}.`,
  placeholder:
    'Ersetze Platzhalter in spitzen Klammern durch den passenden Befehl dieses Projekts. Findest du ihn nicht, frag den Nutzer.',
  script: 'Führe dieses Skript mit Node aus:',
  row: (path: string, heading: string) =>
    `Füge in ${path} unter ${heading} genau eine Tabellenzeile mit der Entscheidung an:`,
  file: (path: string) => `Schreibe die Datei ${path} mit diesem Inhalt:`,
  ticket: (path: string) => `Lege das Ticket ${path} mit diesem Inhalt an:`,
  messageUser: 'Teile dem Nutzer mit:',
  messageRole: (role: string) => `Gib diese Nachricht an die Rolle ${role} weiter:`,
  git: {
    compare: (branch: string) => `Vergleiche den Stand mit dem Branch ${branch}.`,
    commit: (branch: string) => `Committe die Änderungen auf ${branch} mit dieser Nachricht:`,
    merge: (branch: string) => `Führe den Branch ${branch} zusammen.`,
    rebase: (branch: string) => `Setze die Änderungen auf den Branch ${branch} auf (Rebase).`,
    resolve: (branch: string) => `Löse die Konflikte auf ${branch}.`,
    cleanup: (branch: string) => `Räume den Arbeitsstand ${branch} auf.`
  },
  http: (method: string, name: string) =>
    `Sende eine HTTP-Anfrage (${method}) an das Ziel „${name}“. Adresse und Zugang kennt der Nutzer.`,
  pull: (head: string, base: string, title: string) =>
    `Öffne einen Pull Request als Entwurf von ${head} nach ${base} mit dem Titel „${title}“.`,
  secrets: (names: string) => `Zugangsdaten: ${names}. Hier stehen nur die Namen, die Werte gibt dir der Nutzer.`,
  rights: { 'read-only': 'nur lesen, nichts ändern', workspace: 'Dateien ändern', full: 'volle Rechte' },
  isolation: { worktree: 'in einem eigenen Git-Worktree arbeiten', workspace: 'direkt im Projektordner arbeiten' },
  tokens: (count: number) => `höchstens ${count} Tokens`,
  cost: (amount: number) => `Kosten höchstens ${amount}`,
  stepLimits: (limits: string) => `Grenzen: ${limits}.`,
  next: (step: number) => `Weiter mit Schritt ${step}.`,
  nextJoin: (step: number) => `Weiter mit Schritt ${step}, sobald alle parallelen Schritte davor fertig sind.`,
  back: (step: number) => `Geh zurück zu Schritt ${step}.`,
  loopLimit:
    'Grenze setzen: Leg vorher fest, wie oft du zurückgehst. Ist die Grenze erreicht, halte an und frag den Nutzer.',
  finished: 'Danach ist der Ablauf fertig.',
  finishedPart: (step: number) => `Damit ist der Teilablauf aus Schritt ${step} fertig.`,
  part: (first: number, last: number) => `Dieser Teilablauf umfasst die Schritte ${first} bis ${last}.`,
  emptyPart: 'Dieser Teilablauf hat keine eigenen Schritte.',
  afterPart: 'Ist er fertig:',
  decide: 'Entscheide:',
  when: (condition: string, then: string) => `Wenn ${condition}: ${then}`,
  otherwise: (then: string) => `Sonst: ${then}`,
  compare: {
    '==': (left: string, right: string) => `${left} gleich ${right} ist`,
    '!=': (left: string, right: string) => `${left} ungleich ${right} ist`,
    '<': (left: string, right: string) => `${left} kleiner als ${right} ist`,
    '>': (left: string, right: string) => `${left} größer als ${right} ist`,
    '<=': (left: string, right: string) => `${left} höchstens ${right} ist`,
    '>=': (left: string, right: string) => `${left} mindestens ${right} ist`
  },
  parallel: (steps: string) =>
    `Die Schritte ${steps} sind unabhängig und dürfen parallel laufen, mit Subagenten, wenn dein Agent welche hat.`,
  taskList: 'Teilaufgaben, in dieser Reihenfolge:',
  itemAfter: (items: string) => `nach ${items}`,
  parallelItems: 'Teilaufgaben ohne offene Abhängigkeit dürfen parallel laufen.',
  maxParallel: (count: number) => `Höchstens ${count} gleichzeitig.`,
  onlyOnError: 'Nur wenn ein Schritt scheitert oder in die Zeit läuft, siehe „Wenn es scheitert“.',
  onlyOnCancel: 'Nur beim Abbrechen, siehe „Wenn du abbrichst“.',
  onlyReferenced: 'Nur, wenn ein anderer Schritt hierher verweist.',
  limits: 'Grenzen',
  done: 'Fertig, wenn',
  doneStep: (step: number, rules: string) => `Schritt ${step}: ${rules}`,
  doneStepIfRun: (step: number, rules: string) => `Schritt ${step}, falls ausgeführt: ${rules}`,
  rules: {
    confirmation: 'der Nutzer hat das Ergebnis bestätigt',
    result: 'das Ergebnis liegt vor',
    artifact: 'die Datei liegt vor',
    command: 'der Befehl ist ohne Fehler beendet (Exit-Code 0)',
    ticket: 'das Ticket ist angelegt'
  },
  facts: {
    checks: (pull: string) => `die CI des Pull Requests ${pull} ist auf seinem aktuellen Commit grün`,
    draft: (pull: string, draft: boolean) => `der Pull Request ${pull} ist ${draft ? 'ein' : 'kein'} Entwurf`,
    label: (pull: string, label: string, fresh: boolean) =>
      `der Pull Request ${pull} hat das Label ${label}${fresh ? ', in diesem Schritt für seinen aktuellen Commit gesetzt' : ''}`,
    review: (pull: string, verdict: 'approved' | 'changes') =>
      verdict === 'approved'
        ? `ein Review genehmigt den aktuellen Commit des Pull Requests ${pull}`
        : `ein Review verlangt Änderungen am aktuellen Commit des Pull Requests ${pull}`,
    opened: (branch: string, draft: boolean) =>
      `ein neuer Pull Request vom Branch ${branch} ist ${draft ? 'als Entwurf ' : ''}angelegt`,
    within: (rules: string, minutes: number) => `${rules} (Frist: ${minutes} Minuten)`
  },
  artifactAt: (path: string) => `die Datei ${path} liegt vor`,
  failure: 'Wenn es scheitert',
  failureDefault: 'Scheitert ein Schritt ohne eigene Regel, halte an und frag den Nutzer, statt weiterzumachen.',
  failureStep: (step: number, rules: string) => `Schritt ${step}: ${rules}`,
  failureAll: (rules: string) => `Alle Schritte: ${rules}`,
  retries: (count: number) => (count === 1 ? 'Ein weiterer Versuch.' : `Bis zu ${count} weitere Versuche.`),
  timeout: (minutes: number) => `Nach ${minutes} Minuten aufgeben.`,
  onError: (then: string) => `Scheitert er: ${then}`,
  onTimeout: (then: string) => `Läuft die Zeit ab: ${then}`,
  cancel: 'Wenn du abbrichst',
  compensate: (done: number, undo: number) =>
    `Hast du Schritt ${done} schon erledigt, führe Schritt ${undo} aus, um ihn zurückzunehmen.`
}
