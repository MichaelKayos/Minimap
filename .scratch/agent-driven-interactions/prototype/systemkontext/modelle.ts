/** Die Modelle des Clickdummys: Minimap selbst und ein erfundener Webshop. Jedes besteht die echte Prüfung (`readC4Model`). */
import type { C4Model } from '@src/shared/interactions/c4/model'

type Neighbour = [id: string, kind: 'person' | 'system', label: string, description: string, source?: string]
type Link = [from: string, to: string, label: string, protocol: string]

function contextModel(title: string, revision: string, scope: string, items: Neighbour[], links: Link[]): C4Model {
  const relations = links.map(([from, to, label, protocol], index) => ({ id: `r${index}`, from, to, label, protocol }))
  return {
    title,
    revision,
    elements: items.map(([id, kind, label, description, source]) => ({
      id,
      kind,
      label,
      description,
      ...(source && { source })
    })),
    relations,
    views: [
      {
        id: 'kontext',
        kind: 'context',
        title,
        scope,
        members: items.map(([id]) => id),
        links: relations.map(({ id }) => id)
      }
    ]
  }
}

const adapters = 'src/main/adapters'

export const minimap = contextModel(
  'Minimap',
  '3ccd377fe',
  'minimap',
  [
    ['entwickler', 'person', 'Entwickler', 'Entwickelt ein Produkt zusammen mit Agenten'],
    ['minimap', 'system', 'Minimap', 'Desktop-App: Sessions, Dateien und Tickets eines Projekts', 'src/main/index.ts:2'],
    ['claude', 'system', 'Claude Code', 'Coding-Agent von Anthropic', `${adapters}/claude-cli/index.ts:2`],
    ['codex', 'system', 'Codex', 'Coding-Agent von OpenAI', `${adapters}/codex/process.ts:164`],
    ['gemini', 'system', 'Antigravity', 'Coding-Agent von Google', `${adapters}/gemini-provider/cli.ts:123`],
    ['ollama', 'system', 'Ollama', 'Führt Modelle auf dem eigenen Rechner aus', `${adapters}/ollama/chat-stream.ts:19`],
    ['git', 'system', 'Git', 'Versionsverwaltung des Projekts', `${adapters}/git-cli/git-cli.ts:4`],
    ['github', 'system', 'GitHub', 'Pull Requests und CI', `${adapters}/github-cli/command.ts:21`]
  ],
  [
    ['entwickler', 'minimap', 'steuert Agenten, liest und bearbeitet', 'Desktop-App'],
    ['minimap', 'claude', 'startet und liest Sessions', 'CLI · Agent SDK'],
    ['minimap', 'codex', 'startet und liest Sessions', 'App Server'],
    ['minimap', 'gemini', 'startet Sessions', 'CLI agy'],
    ['minimap', 'ollama', 'chattet mit Modellen', 'HTTP lokal'],
    ['minimap', 'git', 'liest Stand, schreibt Commits', 'CLI git'],
    ['minimap', 'github', 'liest und schreibt Pull Requests', 'CLI gh']
  ]
)

const system = (id: string, label: string, description: string): Neighbour => [id, 'system', label, description, 'src/a.ts:1']
const person = (id: string, label: string, description: string): Neighbour => [id, 'person', label, description]

const shop = system('shop', 'Webshop', 'Verkauft Waren an Privatkunden')

/** Viele Nachbarn: vier Personen, 14 Systeme, beide Richtungen. */
export const load = contextModel(
  'Webshop',
  'a1b2c3d4e',
  'shop',
  [
    person('kunde', 'Kunde', 'Bestellt Waren'),
    person('support', 'Support', 'Hilft bei Fragen zu Bestellungen'),
    person('redaktion', 'Redaktion', 'Pflegt Texte und Bilder'),
    person('einkauf', 'Einkauf', 'Pflegt Sortiment und Preise'),
    shop,
    ...['Zahlung', 'Versand', 'Lager', 'Buchhaltung', 'Suche', 'E-Mail', 'SMS', 'Anmeldung', 'Bewertungen', 'Statistik'].map(
      (label, index) => system(`s${index}`, label, `Externer Dienst für ${label}`)
    ),
    system('erp', 'ERP', 'Führt Artikel und Bestände'),
    system('markt', 'Marktplatz', 'Bringt Bestellungen'),
    system('kasse', 'Filialkasse', 'Meldet Verkäufe'),
    system('kampagne', 'Kampagnen', 'Löst Aktionen aus')
  ],
  [
    ['kunde', 'shop', 'bestellt', 'Browser'],
    ['support', 'shop', 'sucht Bestellungen', 'Browser'],
    ['redaktion', 'shop', 'bearbeitet Seiten', 'Browser'],
    ['einkauf', 'shop', 'bearbeitet Artikel', 'Browser'],
    ...Array.from({ length: 10 }, (_, index): Link => ['shop', `s${index}`, 'fragt ab und übergibt', 'HTTPS · JSON']),
    ['erp', 'shop', 'liefert Artikel', 'SFTP'],
    ['markt', 'shop', 'übergibt Bestellungen', 'Webhook'],
    ['kasse', 'shop', 'meldet Verkäufe', 'Kafka'],
    ['kampagne', 'shop', 'startet Aktionen', 'HTTPS']
  ]
)

export const longNames = contextModel(
  'Vertragsverwaltung für Bestandskunden der Konzerngesellschaften',
  'a1b2c3d4e',
  'shop',
  [
    person('p', 'Sachbearbeitung Vertragsverlängerung und Kündigung', 'Prüft Verlängerungen, Kündigungen und Sonderfälle aller Gesellschaften und dokumentiert jede Entscheidung revisionssicher'),
    system('shop', 'Vertragsverwaltung für Bestandskunden', 'Verwaltet Laufzeiten, Kündigungsfristen und Dokumente aller Verträge'),
    system('a', 'Donaudampfschifffahrtsgesellschaftsregister', 'Liefert Stammdaten der angeschlossenen Gesellschaften einschließlich historischer Bezeichnungen und Rechtsnachfolgen'),
    system('b', 'Dokumentenarchiv & Langzeitablage <Bestand>', 'Bewahrt unterschriebene Verträge auf')
  ],
  [
    ['p', 'shop', 'prüft und verlängert Verträge nach Vorgabe der Fachabteilung', 'Browser über das interne Portal'],
    ['shop', 'a', 'gleicht Stammdaten der Gesellschaften jede Nacht vollständig ab', 'HTTPS mit Client-Zertifikat und JSON'],
    ['shop', 'b', 'legt ab', 'S3']
  ]
)

export const few = contextModel(
  'Kommandozeile',
  'a1b2c3d4e',
  'shop',
  [person('p', 'Entwickler', 'Ruft das Programm auf'), system('shop', 'Kommandozeile', 'Wandelt Dateien um')],
  [['p', 'shop', 'ruft auf', 'Terminal']]
)

/** Beide Richtungen zum selben Nachbarn und Verbindungen der Nachbarn untereinander. */
export const crossed = contextModel(
  'Webshop',
  'a1b2c3d4e',
  'shop',
  [
    person('kunde', 'Kunde', 'Bestellt Waren'),
    shop,
    system('zahlung', 'Zahlung', 'Zieht Beträge ein'),
    system('versand', 'Versand', 'Bringt Pakete'),
    system('buch', 'Buchhaltung', 'Bucht Rechnungen'),
    system('lager', 'Lager', 'Führt Bestände')
  ],
  [
    ['kunde', 'shop', 'bestellt', 'Browser'],
    ['shop', 'kunde', 'bestätigt', 'E-Mail'],
    ['shop', 'zahlung', 'fordert Zahlung an', 'HTTPS'],
    ['zahlung', 'shop', 'meldet Ergebnis', 'Webhook'],
    ['shop', 'versand', 'meldet Pakete an', 'HTTPS'],
    ['shop', 'buch', 'übergibt Rechnungen', 'SFTP'],
    ['shop', 'lager', 'reserviert Ware', 'HTTPS'],
    ['kunde', 'zahlung', 'gibt Zahlung frei', 'App'],
    ['zahlung', 'versand', 'gibt Versand frei', 'Webhook'],
    ['zahlung', 'buch', 'meldet Umsätze', 'SFTP']
  ]
)
