/** Der Baustein `architecture` (agent-driven-interactions/50): C4-Sichten, Navigation, Belege und Textalternative. */
import type { C4ElementKind, C4ViewKind } from '../../interactions/c4/model'

export const interactionArchitecture = {
  views: 'Sicht',
  viewKind: {
    context: 'Systemkontext',
    container: 'Container',
    component: 'Komponenten',
    code: 'Code',
    landscape: 'Systemlandschaft',
    dynamic: 'Ablauf',
    deployment: 'Deployment'
  } satisfies Record<C4ViewKind, string>,
  elementKind: {
    person: 'Person',
    system: 'System',
    container: 'Container',
    component: 'Komponente',
    code: 'Code',
    node: 'Knoten',
    infra: 'Infrastruktur',
    instance: 'Instanz'
  } satisfies Record<C4ElementKind, string>,
  /** Eine Sicht in der Auswahl: Art und Titel. */
  viewOption: (kind: string, title: string) => `${kind} · ${title}`,
  back: (title: string) => `Zurück zu ${title}`,
  up: (title: string) => `Ebene höher: ${title}`,
  down: (title: string) => `Ebene tiefer: ${title}`,
  zoomOut: 'Verkleinern',
  zoomIn: 'Vergrößern',
  zoom: (percent: number) => `${percent} %`,
  zoomLabel: (percent: number) => `Zoom ${percent} %, zurücksetzen`,
  display: 'Darstellung',
  diagram: 'Diagramm',
  text: 'Text',
  diagramOf: (title: string) => `Diagramm: ${title}`,
  textOf: (title: string) => `Text: ${title}`,
  revision: (revision: string) => `Stand ${revision.slice(0, 9)}`,
  environment: (environment: string) => `Umgebung ${environment}`,
  technology: 'Technik',
  responsibility: 'Aufgabe',
  boundary: (label: string) => `In ${label}`,
  runs: (label: string) => `Führt ${label} aus`,
  source: 'Beleg',
  openSource: 'Stelle öffnen',
  notFound: 'Datei nicht in der Umgebung',
  openFailed: 'Stelle nicht geöffnet',
  assumption: 'Annahme',
  outside: 'Ohne Grenze',
  connections: 'Verbindungen',
  selection: 'Auswahl',
  /** Ein Schritt im Ablauf mit seiner Aktion. */
  stepped: (step: number, text: string) => `${step}. ${text}`,
  /** Eine gerichtete Verbindung, gleich in Zeichnung, Auswahl und Text. */
  link: (from: string, to: string, label: string, protocol: string) => `${from} → ${to}: ${label} · ${protocol}`,
  legend: 'Legende',
  legendBoundary: 'Grenze',
  legendLink: 'Verbindung: Aktion · Protokoll',
  legendAssumedLink: 'Verbindung ohne Beleg'
}

export type InteractionArchitectureMessages = typeof interactionArchitecture
