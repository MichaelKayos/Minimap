/**
 * Jede Beschriftung des Leitstands an einer Stelle: Seite, PDF, Textausgabe und Warnungen. Was über ein Vorhaben selbst
 * gesagt wird, steht nie hier, sondern in seinen Laufdateien.
 */

/** Die Stufen eines Pakets in ihrer Reihenfolge. */
export const STAGES = ['geplant', 'im Bau', 'gebaut', 'geprüft', 'freigegeben', 'übertragen'] as const
export type Stage = (typeof STAGES)[number]

export type Status = 'Braucht dich' | 'Angehalten' | 'Hakt' | 'Läuft'

const number = new Intl.NumberFormat('de-DE')
/** `1.448` */
const count = (n: number): string => number.format(n)
const noun = (n: number): string => (n === 1 ? 'Ticket' : 'Tickets')
/** `1 Ticket`, `2 Tickets`. */
const tickets = (n: number): string => `${count(n)} ${noun(n)}`
const cents = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
/** `505 $`, `1.118,40 $`. */
const usd = (n: number): string => `${Number.isInteger(n) ? count(n) : cents.format(n)} $`
/** Mehr Namen in einer Meldung helfen niemandem. */
const MOST_NAMES = 5
const listed = (names: readonly string[]): string =>
  names.slice(0, MOST_NAMES).join(', ') + (names.length > MOST_NAMES ? ` und ${names.length - MOST_NAMES} weitere` : '')
const percent = (n: number): string => `${n} %`

/** Was eine Stufe heißt, für jemanden, der den Ablauf nicht kennt. */
const STAGE_MEANS: Record<Stage, string> = {
  geplant: '',
  'im Bau': '',
  gebaut: ' (fertig, aber noch ungeprüft)',
  geprüft: ' (kein schwerer Fehler offen)',
  freigegeben: ' (Produkt, Bedienung und Architektur haben zugestimmt)',
  übertragen: ' (im Pull Request angekommen)'
}

const PAGE = {
  documentTitle: (title: string) => `Leitstand ${title}`,
  search:
    'Leitstand eines großen Bauvorhabens: Kurzfassung mit Stand, Hindernissen und offenen Entscheidungen, Fortschritt je Pull Request in Zahlen, als Balken und als Tabelle je Meilenstein, Fragen mit Knöpfen zum Antworten und Schalter zum Steuern. Weiß, schwarz und ein gelbes Feld für das, was der Nutzer tun muss.',
  status: (status: Status): string => status,
  /** Steht neben dem Zustand, wenn das Tempo nicht „weiter“ ist und der Zustand es nicht schon sagt. */
  slowed: { weiter: '', abschliessen: 'nur Begonnenes wird fertig', anhalten: 'alles angehalten' },
  updated: (when: string) => `Stand ${when}`,
  /** Steht neben dem Stand, wenn die Sätze oben älter sind als erlaubt. */
  written: (when: string) => `Kurzfassung vom ${when}`,
  savePdf: 'Als PDF laden',
  brief: 'Kurz gesagt',
  goal: 'Ziel:',
  where: 'Wo wir stehen',
  whereNone: 'Noch keine Angabe.',
  stuck: 'Wo es hakt',
  you: 'Wo du eingreifen musst',
  nowhere: 'Gerade nirgends.',
  whole: 'Das ganze Vorhaben',
  count,
  percent,
  total: (n: number) => `${noun(n)} insgesamt`,
  built: (share: string) => `gebaut, das sind ${share}`,
  proven: 'belegt, warten auf deine Abnahme',
  open: 'noch offen',
  delivered: 'im Hauptprojekt',
  usd,
  costNote: 'Verbrauch zu Listenpreisen',
  track: (built: number, total: number, proven: number) =>
    `${count(built)} von ${tickets(total)} gebaut, ${count(proven)} belegt`,
  /** Die Zahlenfelder eines Strangs, mit einer kleinen Zeile darunter, wo eine nötig ist. */
  figures: {
    total: noun,
    built: 'gebaut',
    proven: 'davon belegt',
    inReview: (n: number) => `${count(n)} in Prüfung`,
    open: 'offen',
    ready: 'davon jetzt baubar',
    yours: (n: number) => `${noun(n)} für dich`,
    yoursNote: 'zusätzlich, geben Bautickets frei',
    criteria: 'Abnahmekriterien abgehakt',
    criteriaNote: 'erst nach grünem CI-Lauf'
  },
  outOf: (part: number, total: number) => `${count(part)} von ${count(total)}`,
  columns: {
    title: 'Meilenstein',
    total: 'Tickets',
    built: 'gebaut',
    proven: 'belegt',
    open: 'offen',
    share: 'Anteil gebaut',
    state: 'Zustand'
  },
  milestones: (strand: string) => `Meilensteine: ${strand}`,
  sum: 'Zusammen',
  areas: 'Tickets nach Bereich, gebaut von allen',
  milestoneStates: {
    delivered: 'im Hauptprojekt',
    proven: 'belegt',
    built: 'gebaut, wird geprüft',
    started: 'im Bau',
    later: 'kommt noch'
  },
  key: { proven: 'belegt', built: 'gebaut, noch in Prüfung', rest: 'kommt noch' },
  keyMore: 'Belegt heißt: Jedes Abnahmekriterium des Tickets hat einen Nachweis.',
  decisions: 'Deine Entscheidungen',
  noDecisions: 'Gerade wartet nichts auf dich.',
  recommendation: 'Empfehlung:',
  blocks: (what: string) => `Hält auf: ${what}`,
  accept: 'Empfehlung annehmen',
  other: 'Anders antworten',
  answer: 'Deine Antwort',
  sendAnswer: 'Antwort speichern',
  steer: 'Steuern',
  steerNote:
    'Gilt, sobald der Art-Director es gelesen hat. Bereit setzen, mergen und Zugriffe erteilen gehen nur im Chat oder in GitHub.',
  pace: {
    weiter: 'Weiter wie geplant',
    abschliessen: 'Begonnenes abschließen, nichts Neues',
    anhalten: 'Alles anhalten'
  },
  message: 'Nachricht an den Art-Director',
  messageHint: 'Nachricht an den Art-Director, etwa was zuerst kommen soll',
  sendMessage: 'Nachricht speichern',
  recent: 'Zuletzt geschafft',
  packages: 'Woran gerade gearbeitet wird',
  packagesMore: `Ein Paket durchläuft sechs Stufen: ${STAGES.map((stage) => stage + STAGE_MEANS[stage]).join(', ')}.`,
  hold: (what: string) => `Hält: ${what}`,
  departments: 'Fachbereiche',
  warnings: 'Auffällig'
}
export type PageText = typeof PAGE

const PRINT_STATUS: Record<Status, string> = {
  'Braucht dich': 'Braucht eine Entscheidung',
  Angehalten: 'Angehalten',
  Hakt: 'Hakt',
  Läuft: 'Läuft'
}

const SEVERITY_WORDS: Record<string, string> = { P0: 'sehr schwer', P1: 'schwer' }

export const TEXT = {
  page: PAGE,
  /** Das PDF hängt an einem Bericht: Es spricht niemanden mit „du“ an. */
  print: {
    ...PAGE,
    status: (status: Status) => PRINT_STATUS[status],
    you: 'Was zu entscheiden ist',
    nowhere: 'Gerade nichts.',
    proven: 'belegt, warten auf die Abnahme',
    figures: { ...PAGE.figures, yours: (n: number) => `${noun(n)} für den Auftraggeber` },
    decisions: 'Offene Entscheidungen',
    noDecisions: 'Gerade ist nichts zu entscheiden.',
    unread: 'kein aktueller Stand'
  } satisfies PageText & { unread: string },
  pageNumber: { before: 'Seite ', between: ' von ' },
  /** Meldungen, die das Skript der Seite nach einem Klick zeigt; `{}` ist die Stelle für den Wert. */
  script: {
    saving: 'Speichert …',
    saved: 'Gespeichert {at}: {text}. ',
    arrived: 'Angekommen.',
    arrivedWith: 'Angekommen: {}',
    later:
      'Der Art-Director liest es beim nächsten Abgleich. Soll es sofort gelten, schreib im Chat „Leitstand lesen“.',
    notSaved: 'Hier nicht gespeichert. Schreib das im Chat: „{}“',
    accepted: 'Empfehlung angenommen'
  },
  text: {
    progress: (total: number, built: number, proven: number, delivered: number) =>
      `${count(built)} von ${tickets(total)} gebaut, ${count(proven)} belegt, ${count(delivered)} im Hauptprojekt`,
    figures: (title: string, parts: readonly string[]) => `${title}: ${parts.join(', ')}`,
    ready: (n: number) => `${count(n)} jetzt baubar`,
    yours: (n: number) => `${count(n)} für dich`,
    criteria: (done: number, total: number) => `${count(done)} von ${count(total)} Kriterien abgehakt`,
    pace: (pace: string) => `Tempo: ${pace}`,
    waiting: 'Wartet auf dich',
    nothing: 'Nichts.',
    packages: (n: number, stages: string) => `${n} Pakete: ${stages}`,
    packageList: 'Pakete',
    noPackages: 'Noch keine.',
    noDepartments: 'Keine.'
  },
  releases: { product: 'Produkt', ux: 'UX', architecture: 'Architektur' },
  holds: {
    unowned: 'niemand',
    finding: (title: string, severity: string, owner: string) => `${title} (${severity || 'ohne Stufe'}, ${owner})`,
    printed: (title: string, severity: string, owner: string) =>
      `${title} (${SEVERITY_WORDS[severity] ?? 'Schwere noch unklar'}, zuständig: ${owner})`,
    review: 'neuer Stand, Prüfung steht aus',
    refused: 'die Prüfung hält es auf',
    release: 'neuer Stand, Freigabe steht aus',
    notReleased: (who: string) => `ohne Freigabe: ${who}`
  },
  lead: 'Art-Director',
  /** Was `zaehlen` zu einem Strang sagt. */
  counting: {
    none: 'Kein Strang und kein Meilenstein nennt seine Tickets. Setzen mit: meilenstein <strang>/<nummer> --tickets kasse/04,kasse/05',
    strand: (title: string, parts: readonly string[]) => `Strang „${title}“: ${parts.join(', ')}.`,
    ready: 'jetzt baubar',
    yours: 'für den Nutzer',
    building: 'schon im Bau, darum nicht mitgezählt',
    held: 'Blocker erfüllt, wartet aber auf einen Pull Request oder den Nutzer',
    missing: (stand: string) => `nicht auf ${stand}`,
    ambiguous: 'Nummer mehrfach vergeben, nenne den Dateinamen (<bereich>/<nummer>-<titel>)',
    mergeByNumber: (ticket: string, id: string) => `${ticket} (ein Merge nennt nur ${id})`,
    packageByNumber: (ticket: string, id: string) => `${ticket} (ein Paket nennt nur ${id})`,
    outside: 'in keinem Meilenstein',
    repeated: 'Mehrfach genannt, lass jedes Ticket nur an einer Stelle stehen',
    shallow:
      'Der Klon ist flach, ihm fehlen ältere Commits: Gebaute Tickets blieben unerkannt. Erst git fetch --unshallow, dann noch einmal.',
    next: `Der Satz unter „jetzt baubar“ ist älter als diese Zahl. Neu setzen: strang <id> --metriken '{"next":"…"}'`,
    partial: 'nur ein Teil der Meilensteine nennt Tickets, darum ohne Zahlen zum ganzen Strang'
  },
  problems: {
    empty: 'ohne Branch und ohne Stand',
    noFile: 'ohne Namen der Laufdatei',
    missing: (branch: string) => `keine Laufdatei auf ${branch}`,
    name: (name: string) =>
      `„${name}“ ist als Name in Git nicht erlaubt; Pfade gehen vom Projekt aus und trennen mit /`,
    broken: (branch: string, why: string) => `Laufdatei auf ${branch} ist nicht lesbar. ${why}`
  },
  warnings: {
    silent: (hours: number) => `seit ${hours} Stunden kein neuer Stand`,
    summary: 'Die Kurzfassung ist älter als erlaubt oder fehlt',
    unowned: (id: string) => `Befund ${id} hat keinen zuständigen Fachbereich`,
    lost: (title: string, severity: string) => `Schwerer Befund ohne bekanntes Paket: ${title} (${severity})`,
    lostPrinted: (title: string) => `Schwerer Fehler offen: ${title}`,
    disputed: (id: string, named: readonly string[], packages: readonly string[]) =>
      `Befund ${id} steht mit verschiedenen Schweren in den Laufdateien: ${named.join(', ')}. ${
        packages.length > 1 ? `Er zählt je Paket für sich (${listed(packages)})` : `Es gilt ${named[0]}`
      }; meinen die Dateien Verschiedenes, braucht jeder Befund eine eigene Kennung`,
    several: (id: string, packages: readonly string[]) =>
      `Unter der Kennung ${id} stehen Befunde in mehreren Paketen: ${listed(packages)}. Jeder zählt für sich; gib jedem eine eigene Kennung`,
    titles: (id: string, titles: readonly string[]) =>
      `Befund ${id} heißt in den Laufdateien verschieden: ${listed(titles.map((title) => `„${title}“`))}. Er zählt als einer; meinen die Dateien Verschiedenes, braucht jeder Befund eine eigene Kennung`,
    unclosed: (id: string) =>
      `Befund ${id} ist in einer Laufdatei erledigt, in einer anderen nicht. Er gilt als offen, bis ihn alle erledigt nennen`,
    unrated: (id: string) => `Befund ${id} hat keine Stufe und hält sein Paket auf, bis er eine hat`,
    severity: (id: string, severity: string) => `Befund ${id} hat eine unbekannte Stufe: ${severity}`,
    state: (id: string, state: string, known: string) =>
      `Befund ${id} hat einen unbekannten Zustand: ${state}. Er gilt als offen; möglich: ${known}`,
    clash: (id: string) => `Die Kennung ${id} steht für verschiedene Fragen; jede offene ist zu sehen`,
    borrowed: (id: string, from: string) =>
      `Die Frage „${id}“ gilt nur als beantwortet, weil ${from} eine Antwort auf den früheren Wortlaut hat. Passt sie, trag sie ein (frage ${id} --antwort "…"), sonst nimm den Wortlaut heraus (frage ${id} --wortlaut "")`,
    borrowedPrinted: (text: string) =>
      `Als entschieden geführt, die Antwort galt aber einem früheren Wortlaut: ${text}`,
    misnamed: (field: string, meant: string) =>
      `${field}: Dieses Feld gibt es nicht, sein Inhalt zählt nicht. Gemeint ist wohl „${meant}“`,
    relay: (id: string, to: string) => `Die Antwort auf „${id}“ fehlt noch in der Laufdatei von ${to}: weitergeben`,
    waiting: (n: number) => `${n} gebaute Pakete warten auf Prüfung: erst prüfen und beheben, dann neu beginnen`,
    waitingPrinted: (n: number) => `${n} gebaute Pakete warten auf Prüfung`,
    behind: (n: number, strand?: string) =>
      `${n} neue Commits in main fehlen ${strand ? `im Stand von ${strand}` : 'im Stand'}`,
    behindPrinted: (n: number, strand?: string) =>
      (strand ? `${strand}: ` : '') +
      (n === 1
        ? 'Eine neue Änderung aus dem Hauptprojekt ist noch nicht übernommen'
        : `${count(n)} neue Änderungen aus dem Hauptprojekt sind noch nicht übernommen`),
    unknownBranch: (stand: string, main: string) =>
      `Ob dem Stand Commits aus main fehlen, ist unbekannt: Git kennt ${stand} oder ${main} hier nicht`,
    shallow:
      'Was dem Stand aus main fehlt, ist unbekannt: Der Klon ist flach, ihm fehlen ältere Commits. Erst git fetch --unshallow',
    progress: (key: string) => `Fortschritt „${key}“ passt zu keinem Meilenstein`,
    moreStuck: (n: number) => (n === 1 ? 'und ein weiterer schwerer Befund' : `und ${n} weitere schwere Befunde`),
    more: (n: number) => `und ${n} weitere kaputte Angaben`
  },
  answers: {
    accepted: (recommendation: string) => `Empfehlung angenommen: ${recommendation}`,
    entered: 'Eingetragen.',
    known: 'Schon eingetragen.',
    outdated: 'Die Frage lautet inzwischen anders, bitte noch einmal antworten.',
    gone: 'Diese Frage gibt es nicht mehr.',
    superseded: 'Überholt, es gilt die spätere Antwort.',
    read: 'Gelesen.',
    kept: (answer: string) => `Nicht eingetragen, es gilt schon: ${answer}`,
    conflict: (id: string, held: string) =>
      `Widerspruch: Eingetragen ist „${held}“. Soll die neue gelten: frage ${id} --antwort "…"`,
    relay: (id: string, to: string) => `An ${to} weitergeben: Antwort „${id}“`
  }
}
