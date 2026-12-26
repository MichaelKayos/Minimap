/** Der Gesprächsbaum: Jeder Chat kennt, woraus er entstand. Daraus folgen Verlauf, Liste und Mindmap. */
import { reactive } from 'vue'
import type { RemoteDraft } from '@src/shared/remote/draft'
import type { SessionStatus } from '@src/shared/session'

export interface Nachricht {
  own?: true
  text: string
}
export interface Knoten {
  id: string
  /** Woraus er entstand: ein Chat beim Abzweigen, mehrere beim Zusammenführen. */
  aus: string[]
  /** Nach so vielen Nachrichten des Vorgängers. */
  nach?: number
  titel: string
  status: SessionStatus
  alter: string
  eigene: Nachricht[]
  /** Die offene Frage. */
  frage?: { text: string; wahl: string[] }
  /** Nur beim Konzept: der Entwurf und sein Pull Request. */
  entwurf?: RemoteDraft
  pr?: { nummer: number; fertig: number; tickets: number }
}

const sagt = (text: string): Nachricht => ({ text })
const ich = (text: string): Nachricht => ({ own: true, text })

export const beispiel = (): Knoten[] => [
  {
    id: 'export',
    aus: [],
    titel: 'Buchungen exportieren',
    status: 'free',
    alter: '4 Min.',
    eigene: [
      ich('Kunden fragen ständig nach einem Export ihrer Buchungen. Was wäre das Kleinste, das hilft?'),
      sagt(
        'Eine Datei mit den Buchungen eines Zeitraums, per Knopf über der Liste.\n\nZwei Dinge entscheiden, ob sie wirklich hilft: **wohin** die Datei geht und **wer** sie öffnet.'
      ),
      ich('Die meisten geben sie an ihr Steuerbüro weiter.'),
      sagt(
        'Dann zählt das Format mehr als der Knopf. Steuerbüros lesen meist **DATEV** oder eine einfache Tabelle. Ich würde mit der Tabelle anfangen und DATEV getrennt prüfen.'
      )
    ]
  },
  {
    id: 'format',
    aus: ['export'],
    nach: 2,
    titel: 'Welches Format öffnet Excel sauber?',
    status: 'free',
    alter: '12 Min.',
    eigene: [
      ich('Welches Format öffnet Excel sauber?'),
      sagt('CSV mit Semikolon und Kennung für Umlaute. Excel auf Deutsch öffnet es dann mit einem Doppelklick.')
    ]
  },
  {
    id: 'grosse',
    aus: ['format'],
    nach: 4,
    titel: 'Was passiert bei 100.000 Zeilen?',
    status: 'running',
    alter: 'jetzt',
    eigene: [ich('Was passiert bei 100.000 Zeilen?')]
  },
  {
    id: 'datev',
    aus: ['export'],
    nach: 4,
    titel: 'DATEV direkt anbieten',
    status: 'needs-you',
    alter: '4 Min.',
    eigene: [
      ich('Lass uns DATEV direkt anbieten, statt erst die Tabelle zu bauen.'),
      sagt('Das geht, braucht aber die Kontonummern der Kunden. Die kennt die App heute nicht.')
    ],
    frage: {
      text: 'Woher kommen die Kontonummern?',
      wahl: ['Kunde trägt sie einmal ein', 'Datei vom Steuerbüro einlesen', 'Vorerst ohne DATEV']
    }
  },
  {
    id: 'monatlich',
    aus: ['export'],
    nach: 4,
    titel: 'Jeden Monat automatisch per Mail',
    status: 'free',
    alter: '1 Std.',
    eigene: [
      ich('Und wenn die Datei jeden Monat von selbst per Mail käme?'),
      sagt('Das spart den Kunden den Weg in die App. Es lohnt sich erst, wenn der Export selbst genutzt wird.')
    ]
  },
  {
    id: 'offline',
    aus: [],
    titel: 'Offline lesen können',
    status: 'free',
    alter: '2 Tage',
    eigene: [
      ich('Unterwegs ohne Netz ist die App leer. Was müsste man wenigstens sehen?'),
      sagt('Die Buchungen der letzten 30 Tage, nur zum Lesen.')
    ]
  }
]

const themen = ['Rabatte', 'Währungen', 'Storno', 'Rechte im Team', 'Vorschau', 'Dateiname', 'Zeitraum', 'Spalten']
/** Lastdaten: ein breiter und tiefer Baum. */
export const viele = (): Knoten[] => [
  ...beispiel(),
  ...Array.from({ length: 18 }, (_, at): Knoten => {
    const aus = at < 5 ? 'export' : at < 11 ? 'monatlich' : `v${at - 6}`
    const text = `${themen[at % themen.length]}: Was gilt, wenn mehrere Personen gleichzeitig exportieren?`
    return {
      id: `v${at}`,
      aus: [aus],
      nach: at < 5 ? 2 : at < 11 ? 6 : at < 17 ? 8 : 10,
      titel: text,
      status: 'free',
      alter: `${at + 2} Std.`,
      eigene: [ich(text), sagt('Es gilt der Stand beim Tippen auf den Knopf.')]
    }
  })
]

let zahl = 0
/** Der Bestand des Clickdummys; die Antworten sind erfunden. */
export function gespraeche(anfang: Knoten[]) {
  const alle = reactive(anfang)
  const von = (id: string): Knoten => alle.find((item) => item.id === id) ?? alle[0]!
  /** Der ganze Verlauf: was der Vorgänger bis zur Abzweigung enthielt, dann das eigene. */
  function verlauf(id: string): { nachricht: Nachricht; geerbt: boolean }[] {
    const { aus, nach, eigene } = von(id)
    const davor = aus.length === 1 ? verlauf(aus[0]!).slice(0, nach) : []
    return [
      ...davor.map(({ nachricht }) => ({ nachricht, geerbt: true })),
      ...eigene.map((nachricht) => ({ nachricht, geerbt: false }))
    ]
  }
  const wurzel = (id: string): string => {
    const [erster] = von(id).aus
    return erster === undefined ? id : wurzel(erster)
  }
  const baum = (id: string): Knoten[] => alle.filter((item) => wurzel(item.id) === wurzel(id))
  const zweige = (id: string): Knoten[] => alle.filter(({ aus }) => aus.length === 1 && aus[0] === id)
  function antworte(id: string, text: string): void {
    const chat = von(id)
    chat.status = 'running'
    chat.alter = 'jetzt'
    setTimeout(() => {
      chat.eigene.push(sagt(text))
      chat.status = 'free'
    }, 1600)
  }
  const weiter = 'Verstanden. Bevor ich das ausarbeite: Woran würdest du merken, dass es hilft?'
  function sende(id: string, text: string): void {
    von(id).eigene.push(ich(text))
    antworte(id, weiter)
  }
  /** Die Nachricht beginnt einen eigenen Chat, der alles bis `nach` kennt; der Vorgänger bleibt, wie er ist. */
  function zweigeAb(id: string, text: string, nach = verlauf(id).length): string {
    const neu = `neu${++zahl}`
    alle.push({ id: neu, aus: [id], nach, titel: text, status: 'running', alter: 'jetzt', eigene: [ich(text)] })
    antworte(neu, weiter)
    return neu
  }
  function beginne(text: string): string {
    const neu = `neu${++zahl}`
    alle.push({ id: neu, aus: [], titel: text, status: 'running', alter: 'jetzt', eigene: [ich(text)] })
    antworte(neu, weiter)
    return neu
  }
  /** Das Gegenstück zum Abzweigen: ein Chat, der die Ergebnisse mehrerer Zweige kennt und daraus das Konzept macht. */
  function fuehreZusammen(ids: string[], text: string): string {
    const neu = `neu${++zahl}`
    const zweige = ids.map(von)
    // Was in einem Zweig offen blieb, klärt das Konzept; sonst eine eigene Frage.
    const frage = zweige.find((zweig) => zweig.frage)?.frage ?? {
      text: 'Welche Spalten braucht das Steuerbüro mindestens?',
      wahl: ['Datum, Betrag, Text', 'Alle Spalten']
    }
    alle.push({
      id: neu,
      aus: ids,
      titel: text || `Konzept: ${von(wurzel(ids[0]!)).titel}`,
      status: 'needs-you',
      alter: 'jetzt',
      eigene: [
        ...(text ? [ich(text)] : []),
        sagt('Die Zweige passen zusammen. Eine Frage ist noch offen, dann steht das Konzept.')
      ],
      frage: { ...frage },
      entwurf: {
        outcome: 'Kunden geben ihre Buchungen ohne Nacharbeit an ihr Steuerbüro weiter.',
        decisions: zweige
          .filter((zweig) => !zweig.frage && kern(zweig))
          .map((zweig) => ({ topic: zweig.titel, answer: kern(zweig) })),
        open: [frage.text],
        tickets: ['Export-Knopf über der Liste', 'CSV mit Semikolon und Umlauten', 'Zeitraum wählen']
      }
    })
    return neu
  }
  function beantworte(id: string, text: string): void {
    const chat = von(id)
    const { frage } = chat
    delete chat.frage
    if (chat.entwurf && frage) {
      chat.entwurf.open = []
      chat.entwurf.decisions.push({ topic: frage.text, answer: text })
    }
    chat.eigene.push(ich(text))
    antworte(id, chat.entwurf ? 'Das Konzept ist vollständig.' : weiter)
  }
  return { alle, von, verlauf, wurzel, baum, zweige, sende, zweigeAb, beginne, fuehreZusammen, beantworte }
}
export type Gespraeche = ReturnType<typeof gespraeche>

/** Die Kernaussage: der erste Absatz der letzten Antwort, ohne Auszeichnung. */
export function kern({ eigene }: Knoten): string {
  const letzte = eigene.findLast(({ own }) => !own)
  return letzte?.text.split('\n')[0]!.replaceAll('**', '') ?? ''
}
