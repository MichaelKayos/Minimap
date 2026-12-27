/**
 * Die Symbole der Treffer in der Suche, Namen aus `AppIcon.vue`. In shared, weil auch die Daten einer
 * Kern-Erweiterung ihren Befehlen ein Symbol geben (`icon` in `src/shared/plugins/define.ts`) und reine Module
 * der Oberfläche die Teile der Erweiterungen nicht importieren (Zone `renderer-plugins`, erweiterungen/03).
 * Als Liste zur Laufzeit für die Symbole der Ribbon-Bereiche im Manifest (erweiterungen/29).
 */
const SEARCH_ICONS = [
  'plus',
  'terminalPlus',
  'terminal',
  'folder',
  'file',
  'settings',
  'save',
  'history',
  'panel',
  'cards',
  'board',
  'layers',
  'app',
  'arrow',
  'close',
  'play',
  'stop',
  'code',
  'branch',
  'chat',
  'ticket',
  'list'
] as const
export type SearchIcon = (typeof SEARCH_ICONS)[number]

/**
 * Die Symbole der Ribbon-Bereiche, Namen aus `AppIcon.vue`: die der Suche und die eigenen der Bereiche. In shared,
 * weil auch die Daten einer Kern-Erweiterung ihrem Ribbon-Bereich ein Symbol geben (erweiterungen/18). Als Liste zur
 * Laufzeit (erweiterungen/29): Das Manifest einer Nutzer-Erweiterung nimmt für ihren Bereich nur ein Symbol aus dieser
 * geschlossenen Menge (Entscheidung 4), kein eigenes Bild.
 */
export const RIBBON_ICONS = [...SEARCH_ICONS, 'split', 'inbox', 'workflow', 'studio', 'monitor', 'canvas'] as const
export type RibbonIcon = (typeof RIBBON_ICONS)[number]
