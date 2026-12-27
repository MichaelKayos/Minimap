<script setup lang="ts">
const paths = {
  folder: 'M2.5 15.5v-10a1 1 0 0 1 1-1h4l2 2h7a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1h-13a1 1 0 0 1-1-1Z',
  history: 'M3 10a7 7 0 1 1 1.1 3.8M3 5.5V10h4.5M10 6v4l2.5 1.5',
  archive: 'M3 4h14v4H3zM4.5 8v7.5a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1V8m-7 3h3',
  plus: 'M10 4v12M4 10h12',
  // Zurücknehmen in der Git-Leiste (git-integration/05).
  minus: 'M4 10h12',
  // Der Diff einer Datei in der Ansicht eines Worktrees (worktree-management/30).
  diff: 'M10 3.5v6M7 6.5h6M7 14h6',
  // Änderungen verwerfen in der Git-Leiste (git-integration/06).
  undo: 'M7.5 4.5 4 8l3.5 3.5M4.5 8h7a4 4 0 0 1 0 8H9',
  // Fetch, Pull und Push im Kopf der Git-Leiste (git-integration/08).
  fetch: 'M15.6 8A6 6 0 0 0 4.7 6.3M4.4 3.2v3.4h3.4M4.4 12a6 6 0 0 0 10.9 1.7m.3 3.1v-3.4h-3.4',
  pull: 'M10 3v10m-4-4 4 4 4-4M4 16.5h12',
  push: 'M10 17V7m-4 4 4-4 4 4M4 3.5h12',
  // Commit-Nachricht vorschlagen in der Git-Leiste (git-integration/07).
  spark:
    'M10 2.5c.6 3.7 1.8 4.9 5.5 5.5-3.7.6-4.9 1.8-5.5 5.5-.6-3.7-1.8-4.9-5.5-5.5 3.7-.6 4.9-1.8 5.5-5.5ZM15 13c.3 1.6.8 2.1 2.4 2.4-1.6.3-2.1.8-2.4 2.4-.3-1.6-.8-2.1-2.4-2.4 1.6-.3 2.1-.8 2.4-2.4Z',
  back: 'M16 10H4m5 5-5-5 5-5',
  forward: 'M4 10h12m-5-5 5 5-5 5',
  reload: 'M15.5 7.5A6 6 0 1 0 16 11m-.5-3.5V3.5m0 4h-4',
  // Titelzeile (app-rahmen/28): ☰ für das App-Menü und „Datei suchen“.
  menu: 'M3.5 5.5h13M3.5 10h13M3.5 14.5h13',
  search: 'M8.5 3.8a4.7 4.7 0 1 0 0 9.4 4.7 4.7 0 0 0 0-9.4ZM12 12l4 4',
  swap: 'M3 7h14l-3.5-3.5M17 13H3l3.5 3.5',
  split: 'M4 3.5h12a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-11a1 1 0 0 1 1-1ZM10 3.5v13',
  expand: 'M4 9V4h5M4 4l5 5m7 2v5h-5m5 0-5-5',
  restore: 'M9 4v5H4m5 0L4 4m7 12v-5h5m-5 0 5 5',
  panel: 'M4.5 3.5h11a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2ZM7 4v12',
  close: 'm6 6 8 8m0-8-8 8',
  right: 'm8 5 5 5-5 5',
  save: 'M4 3.5h10l2.5 2.5v10.5H4zM7 3.5v4.8h6V3.5m-6 13v-5h6v5',
  rename: 'M4 13.5v2.8h2.8l8.4-8.4-2.8-2.8L4 13.5Zm7-7 2.8 2.8m-1.4-4.2 1.5-1.5 2.8 2.8-1.5 1.5',
  play: 'm7 4 8.5 6L7 16z',
  terminal: 'M3 4.5h14v11H3zm3 3 2 2-2 2m4 0h3',
  app: 'M3 4.5h14v11H3zm0 3h14',
  appPlus: 'M10 4.5H3v11h14v-5M3 7.5h7m4-3h6m-3-3v6',
  terminalPlus: 'M10 4.5H3v11h14v-5M6 8l2 2-2 2m4 0h3m1-7.5h6m-3-3v6',
  branch:
    'M6 2.5a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6ZM6 13.9a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6ZM14 5.5a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6ZM6 6.1v7.8M14 9.1v.4a2.5 2.5 0 0 1-2.5 2.5H9a3 3 0 0 0-3 3',
  code: 'm7 6-4 4 4 4m6-8 4 4-4 4',
  layers: 'm10 3 7 4-7 4-7-4 7-4ZM3 10l7 4 7-4',
  // Suche (suche/03): Chat der Agent Inbox und Ticket.
  chat: 'M4 4.5h12a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H9l-4 3v-3H4a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1Z',
  ticket: 'M8 3.5 6.5 16.5m7-13L12 16.5M4 7.5h13M3 12.5h13',
  // „Session beenden“ überall, in der Kopfzeile wie auf der Kachel (U9).
  stop: 'M6.25 5h7.5A1.25 1.25 0 0 1 15 6.25v7.5A1.25 1.25 0 0 1 13.75 15h-7.5A1.25 1.25 0 0 1 5 13.75v-7.5A1.25 1.25 0 0 1 6.25 5Z',
  more: 'M4.6 10a.9.9 0 1 0 1.8 0a.9.9 0 1 0-1.8 0M9.1 10a.9.9 0 1 0 1.8 0a.9.9 0 1 0-1.8 0M13.6 10a.9.9 0 1 0 1.8 0a.9.9 0 1 0-1.8 0',
  // Workflow-Board.
  board: 'M4.5 3h11a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM7.5 3v14m5-14v14',
  file: 'M5 2.5h6.5L15 6v11.5H5zM11 2.5V6h4M7.5 10h5m-5 3h5',
  link: 'M8.5 7H6a3 3 0 1 0 0 6h2.5m3-6H14a3 3 0 1 1 0 6h-2.5M7 10h6',
  lock: 'M7 8.5h6a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2ZM7 8.5V6a3 3 0 0 1 6 0v2.5',
  check: 'm4.5 10 3.7 3.6 7.3-7.3',
  settings: 'M3 5h14M3 10h14M3 15h14M7 3v4m6 1v4m-5 1v4',
  left: 'm12 5-5 5 5 5',
  grip: 'M7 5.5h.01m5.99 0h.01M7 10h.01m5.99 0h.01M7 14.5h.01m5.99 0h.01',
  // „Alle zuklappen“ über Explorer und Session-Baum.
  collapseAll: 'M6 4h9a1 1 0 0 1 1 1v9M4 7h8a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1Zm2 5h4',
  imports: 'M10 2v10m-4-4 4 4 4-4M3 12v5h14v-5',
  arrow: 'M4 10h11m-5-5 5 5-5 5',
  list: 'M7.5 5.5h9m-9 4.5h9m-9 4.5h9M3.5 5.5h.5m-.5 4.5h.5m-.5 4.5h.5',
  cards: 'M3.5 3.5h5v5h-5zm8 0h5v5h-5zm-8 8h5v5h-5zm8 0h5v5h-5z',
  table: 'M3.5 4h13v12h-13zM4 8h12m-12 4h12M9 4v12',
  // Statusbereich unten rechts: Claude Code nicht verfügbar (app-rahmen/32).
  warning: 'M10 3.5 17.5 16.5h-15L10 3.5ZM10 8.5v3.5M10 14.2v.1',
  bug: 'M7.5 6.5a2.5 2.5 0 0 1 5 0M6.5 8.5h7v3.5a3.5 3.5 0 0 1-7 0V8.5ZM10 8.5v7M3.5 9.5h3m7 0h3M4 14.5h2.6m6.8 0H16M6 4l1.5 2.3M14 4l-1.5 2.3',
  // Ribbon (app-rahmen/65): Inbox, Workflows und Studio, gezeichnet im Clickdummy der Seitenleiste.
  inbox: 'M3 11.5 5 4.5h10l2 7v4a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-4Zm0 0h4l1 2h4l1-2h4',
  workflow: 'M3.5 4h5v4h-5zM11.5 12h5v4h-5zM6 8v2.5a1.5 1.5 0 0 0 1.5 1.5h4',
  studio: 'M3 4h14v9.5H3zM7.5 16.5h5M10 13.5v3M7 9.5l2-2 1.5 1.5 2.5-2.5',
  // Whiteboards im Ribbon (whiteboards/02), aus dem Clickdummy der Bibliothek.
  canvas: 'M3 3.5h14v11H3z M10 14.5v3M6 17.5h8 M6 7h3v3H6z M12 7h2',
  monitor: 'M2.5 10.5h3.2l2-4.5 3.4 8.5 2.1-4h4.3',
  // Filtern in Sessions (app-rahmen/72): Trichter aus dem Clickdummy der Seitenleiste.
  filter: 'M3.5 4.5h13l-5 6v4.5l-3 1.5v-6z',
  // Branch-Menü in der Git-Leiste (git-integration/11, I17, I19).
  down: 'm5 8 5 5 5-5',
  trash: 'M4.5 6h11M8 6V4.5a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1V6m-6 0 .7 9.5a1 1 0 0 0 1 .9h4.6a1 1 0 0 0 1-.9L14 6',
  // Werkzeugleiste im Editor eines Whiteboards (whiteboard-canvas/07): Auswahl, Text, Gruppe, Wiederholen.
  pointer: 'M5 3.5 15 9.5l-4.5 1-2 4.5-3.5-11.5Z',
  text: 'M4.5 5V3.5h11V5M10 3.5v13m-2.5 0h5',
  group: 'M3.5 6V3.5H6m8 0h2.5V6m0 8v2.5H14m-8 0H3.5V14M7 7.5h6v5H7z',
  redo: 'M12.5 4.5 16 8l-3.5 3.5M15.5 8h-7a4 4 0 0 0 0 8H11',
  // Anheften auf der Kachel und in der Seitenleiste der Whiteboards (whiteboards/05), aus dem Clickdummy.
  pin: 'M7 3h7l-1 6 3 3v1H5v-1l3-3z M10.5 13v5',
  // Zeichnen im Whiteboard (whiteboard-canvas/03), aus dem Clickdummy der Bibliothek.
  sticky: 'M3 3h14v10l-4 4H3z M12 17v-5h5',
  brush: 'M8 11Q10 5 17 2Q15 9 10 13ZM9 13Q11 18 2 17C5 16 3 12 7 12Z',
  highlighter: 'M8 14l-2-2 8-10 5 4-8 10ZM6 13l-4 4h6l1-2M2 18h15',
  eraser: 'M2 12l9-10 7 6-9 10H7ZM6 8l7 6M9 18h9',
  move: 'M10 3v14M3 10h14M8 5l2-2 2 2M8 15l2 2 2-2M5 8l-2 2 2 2M15 8l2 2-2 2',
  // Whiteboard (app-whiteboards/02): der Umschalter in der Titelzeile und der Pfeil der Leiste.
  drawOver: 'M8.5 15.5h-5v-11h13v3M10 15.5l.6-2.8 5-5 2.2 2.2-5 5z',
  newWhiteboard: 'M3 4h14v9.5H3zM7.5 16.5h5M10 13.5v3M10 6.4v4.7M7.6 8.75h4.8',
  drawArrow: 'M4.5 15.5 15 5M8 5h7v7',
  laser:
    'M10 8.4a1.6 1.6 0 1 0 0 3.2 1.6 1.6 0 0 0 0-3.2ZM10 3v2.3M10 14.7V17M3 10h2.3M14.7 10H17M5 5l1.7 1.7M13.3 13.3 15 15M15 5l-1.7 1.7M6.7 13.3 5 15'
}

defineProps<{ name: keyof typeof paths }>()
</script>

<template>
  <svg
    class="ui-icon"
    viewBox="0 0 20 20"
    fill="none"
    stroke="currentColor"
    stroke-width="1.45"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path :d="paths[name]" />
  </svg>
</template>
