// ESLint mit den Grenzen aus docs/review/spec.md, Abschnitt 2.1.
//
// oxlint läuft vorher (`npm run lint`) und prüft die Regeln aus .oxlintrc.json;
// eslint-plugin-oxlint schaltet genau diese Regeln hier ab (letzter Block).
// ESLint behält die Grenzen, die Regeln mit Ausnahmen je Ordner, Vue-Templates
// und die Regeln, die oxlint nicht kennt.
//
// Heutige Verstöße stehen in eslint-suppressions.json. Die Liste darf nur
// kürzer werden: ESLint bricht ab, wenn ein Eintrag nicht mehr gebraucht wird.
// Danach `npm run lint -- --prune-suppressions` ausführen. Neue Einträge nur
// mit Begründung im Pull Request.
//
// Erzeugt, nicht von Hand geschrieben: Die Liste hält die Dateien, die
// `electron` außerhalb von src/main/app und src/main/adapters/electron
// importieren (technik/65). Neu erzeugen (nimmt Neues auf, dann streicht es,
// was nicht mehr vorkommt; die beiden Optionen gehen nicht in einem Aufruf):
//   npx eslint . --suppress-rule no-restricted-imports --pass-on-unpruned-suppressions
//   npx eslint . --prune-suppressions
// Nur, wenn ESLint sonst nichts unter `no-restricted-imports` meldet: Der erste
// Befehl nimmt jeden Verstoß gegen die Regel auf.
//
// Die Regeln für src/main/features/* gelten ab Phase 3: Den Ordner gibt es
// noch nicht, sie greifen, sobald Dateien dorthin ziehen. Alle anderen Regeln
// prüfen Ordner, die es heute gibt (tests/lint/grenzen.test.ts).
import { resolve } from 'node:path'
import js from '@eslint/js'
import boundaries from 'eslint-plugin-boundaries'
import vue from 'eslint-plugin-vue'
import globals from 'globals'
import oxlint from 'eslint-plugin-oxlint'
import tseslint from 'typescript-eslint'

const tests = ['**/*.test.ts', 'tests/**']

/**
 * Die Unit-Tests liegen unter tests/unit/ in der Struktur von src/ (technik/92).
 * Regeln, die schon für Tests unter src/ galten, gelten über diese Spiegelung
 * weiter für sie: Ein Test unter tests/unit/shared ist für die Grenzen ein Teil
 * von shared. Testhilfen direkt unter tests/unit/ gehören zu keinem Element.
 */
const mirrored = (globs) => [
  ...globs,
  ...globs
    .filter((glob) => glob.startsWith('src/'))
    .map((glob) =>
      glob.startsWith('src/**')
        ? `tests/unit/{main,preload,shared,renderer}/${glob.slice(4)}`
        : `tests/unit/${glob.slice(4)}`
    )
]

/** Elemente der Zielarchitektur. Die genaueren Muster stehen vorn. */
const elements = [
  { type: 'shared', pattern: 'src/shared', partialMatch: false },
  { type: 'main-app', pattern: 'src/main/app', partialMatch: false },
  { type: 'main-ipc', pattern: 'src/main/ipc', partialMatch: false },
  { type: 'ports', pattern: 'src/main/ports', partialMatch: false },
  { type: 'adapters', pattern: 'src/main/adapters', partialMatch: false },
  { type: 'feature', pattern: 'src/main/features/*', partialMatch: false, capture: ['name'] },
  // Was noch nicht umgezogen ist.
  { type: 'main', pattern: 'src/main', partialMatch: false },
  { type: 'preload', pattern: 'src/preload', partialMatch: false },
  { type: 'renderer', pattern: 'src/renderer', partialMatch: false }
].flatMap((element) => [element, { ...element, pattern: element.pattern.replace(/^src\//, 'tests/unit/') }])

/**
 * Die Schichten der Oberfläche (technik/143): Stores, Composables und Komponenten
 * haben je einen Ordner; alles andere unter src/renderer/src sind reine Module.
 * Nur der Quelltext, nicht die gespiegelten Tests; die genaueren Muster stehen vorn.
 */
const rendererLayers = [
  // Der Einstieg (technik/158): genau diese Datei, vor den reinen Modulen, damit sie nicht als rein gilt.
  { type: 'renderer-entry', pattern: 'src/renderer/src/main.ts', mode: 'full' },
  { type: 'renderer-store', pattern: 'src/renderer/src/stores', partialMatch: false },
  { type: 'renderer-composable', pattern: 'src/renderer/src/composables', partialMatch: false },
  { type: 'renderer-component', pattern: 'src/renderer/src/components', partialMatch: false },
  { type: 'renderer-pure', pattern: 'src/renderer/src', partialMatch: false }
]
elements.unshift(...rendererLayers)
const rendererTypes = ['renderer', ...rendererLayers.map(({ type }) => type)]

const mainTypes = ['main-app', 'main-ipc', 'ports', 'adapters', 'feature', 'main']

/** Spätere Regeln gewinnen (siehe Doku von boundaries/dependencies). */
const policies = [
  {
    from: { element: { type: 'shared' } },
    disallow: { to: { element: { type: [...mainTypes, 'preload', ...rendererTypes] } } },
    message: 'shared importiert nichts aus main, preload oder renderer.'
  },
  {
    from: { element: { type: [...rendererTypes, 'preload'] } },
    disallow: { to: { element: { type: mainTypes } } },
    message: 'Oberfläche und Preload importieren nichts aus src/main. Gemeinsames steht in src/shared.'
  },
  {
    from: { element: { type: ['shared', 'ports'] } },
    disallow: { to: { module: { origin: 'external', source: ['electron', 'node-pty'] } } },
    message: 'shared und ports importieren {{ to.module.source }} nicht: Sie gelten ohne Electron und ohne Terminal.'
  },
  {
    from: { element: { type: ['shared', 'ports'] } },
    disallow: { to: { module: { origin: 'core' } } },
    message:
      'shared und ports importieren keine Node-Module ({{ to.module.source }}): shared läuft auch in der Oberfläche.'
  },
  // Die nächsten fünf Regeln betreffen src/main/features/* und gelten ab Phase 3.
  {
    from: { element: { type: 'feature' } },
    disallow: { to: { element: { type: ['adapters', 'main-app', 'main-ipc', 'main'] } } },
    message: 'Funktionen importieren nur ports und shared.'
  },
  {
    from: { element: { type: 'feature' } },
    disallow: { to: { module: { origin: 'external', source: ['electron', 'node-pty'] } } },
    message: 'Funktionen importieren {{ to.module.source }} nicht. Der Zugang läuft über einen Port.'
  },
  {
    from: { element: { type: 'feature' } },
    disallow: {
      to: { element: { type: 'feature', captured: { name: '!{{ from.element.captured.name }}' } } }
    },
    message: 'Eine Funktion importiert von einer anderen nur deren index.ts.'
  },
  {
    from: { element: { type: 'feature' } },
    allow: { to: { element: { type: 'feature', fileInternalPath: 'index.ts' } } }
  },
  // Schichten der Oberfläche (technik/143): reine Module kennen weder vue noch pinia noch einen Store.
  // Der Einstieg (technik/158) baut die App auf und darf beides; ihn importiert niemand.
  {
    from: { element: { type: 'renderer-pure', fileInternalPath: '**/*.ts' } },
    disallow: { to: { module: { origin: 'external', source: ['vue', 'pinia'] } } },
    message:
      'Reine Module der Oberfläche importieren weder vue noch pinia: Was reaktiv ist, gehört in einen Store (stores/) oder ein Composable (composables/).'
  },
  {
    from: { element: { type: 'renderer-pure', fileInternalPath: '**/*.ts' } },
    disallow: { to: { element: { type: 'renderer-store' } } },
    message:
      'Reine Module der Oberfläche importieren keinen Store: Eine reine Funktion, die ein Store braucht, zieht in ein reines Modul.'
  },
  {
    disallow: { to: { element: { type: 'renderer-entry' } } },
    message:
      'Niemand importiert den Einstieg der Oberfläche (main.ts): Er baut die App auf und ist die Wurzel der Importe.'
  },
  {
    from: { element: { type: 'renderer-store' } },
    disallow: { to: { element: { type: 'renderer-component' } } },
    message: 'Ein Store importiert keine Komponente: Die Schichten gehen von der Komponente zum Store, nicht zurück.'
  },
  // Der Quelltext kennt keine Tests (technik/143); Testhilfen stehen unter tests/.
  {
    from: { file: { categories: 'source' } },
    disallow: { to: { file: { categories: 'tests' } } },
    message: 'Der Quelltext unter src/ importiert nichts aus tests/. Testhilfen stehen unter tests/.'
  },
  // Was der Hauptprozess von einer Seite weiß, steht in src/main/page, nicht in ipc/ (technik/133).
  {
    from: { element: { type: 'main' } },
    disallow: { to: { element: { type: 'main-ipc' } } },
    message:
      'Nur src/main/app und src/main/ipc importieren aus src/main/ipc. Was eine Seite betrifft (publish, window-scope), steht in src/main/page.'
  },
  {
    from: { element: { type: 'adapters' } },
    disallow: { to: { element: { type: ['feature', 'main-app', 'main-ipc', 'main'] } } },
    message: 'Adapter importieren nur ports und shared.'
  },
  {
    from: { element: { type: 'ports' } },
    disallow: { to: { element: { type: ['feature', 'adapters', 'main-app', 'main-ipc', 'main'] } } },
    message: 'Ports importieren nur shared.'
  },
  // node-pty nur im PTY-Adapter (technik/69); Tests dürfen es für echte Terminals.
  // Für shared, ports und Funktionen gelten die Regeln oben mit eigener Meldung.
  {
    from: { element: { type: ['main-app', 'main-ipc', 'adapters', 'main', 'preload', ...rendererTypes] } },
    disallow: { to: { module: { origin: 'external', source: 'node-pty' } } },
    message: 'node-pty steht nur in src/main/adapters/node-pty. Sonst gilt der Port ports/pty.ts.'
  },
  {
    from: { element: [{ type: 'adapters', fileInternalPath: 'node-pty/**' }, { fileInternalPath: '**/*.test.ts' }] },
    allow: { to: { module: { origin: 'external', source: 'node-pty' } } }
  },
  // chokidar nur im Adapter des Ports FileWatcher (technik/80), auch in Tests.
  {
    from: {
      element: {
        type: ['shared', 'ports', 'feature', 'main-app', 'main-ipc', 'adapters', 'main', 'preload', ...rendererTypes]
      }
    },
    disallow: { to: { module: { origin: 'external', source: 'chokidar' } } },
    message: 'chokidar steht nur in src/main/adapters/chokidar. Sonst gilt der Port ports/file-watcher.ts.'
  },
  {
    from: { element: { type: 'adapters', fileInternalPath: 'chokidar/**' } },
    allow: { to: { module: { origin: 'external', source: 'chokidar' } } }
  }
]

/** Agent SDK und Dateien von Claude Code nur über ClaudeData. */
const claudeDataRestrictions = {
  sdk: {
    name: '@anthropic-ai/claude-agent-sdk',
    message: 'Das Agent SDK ist nur über ClaudeData erreichbar (src/main/adapters/claude-data).'
  },
  files: {
    group: ['**/adapters/claude-data/*'],
    message: 'Die Dateien von Claude Code sind nur über ClaudeData erreichbar: Import aus adapters/claude-data.'
  }
}

/** Das fertige Plattform-Objekt holt sich nur der Zusammenbau; Typen dürfen alle. */
const platformObjectRestriction = {
  group: ['**/adapters/platform'],
  importNames: ['platform'],
  allowTypeImports: true,
  message: 'Das Plattform-Objekt kommt aus dem Zusammenbau (src/main/app/compose.ts), nicht per Import.'
}

/**
 * `electron` im Hauptprozess nur im Zusammenbau und in seinem Adapter, auch als
 * Typ (technik/65). Tests dürfen. Heutige Dateien stehen in eslint-suppressions.json.
 */
const electronMessage =
  'electron steht im Hauptprozess nur in src/main/app und src/main/adapters/electron. Sonst gilt ein Port aus src/main/ports, etwa Page statt WebContents.'
const electronRestriction = { name: 'electron', message: electronMessage }
const electronPattern = { group: ['electron/*'], message: electronMessage }
const electronAllowed = ['src/main/app/**', 'src/main/adapters/electron/**', ...tests]

/**
 * `node:fs` ganz: Board und Einrichtung lösen auf, lesen und schreiben Dateien
 * der Umgebung nur über den Port `ports/environment-files.ts` (technik/57, technik/71).
 */
const environmentFileRestrictions = ['node:fs', 'node:fs/promises', 'fs', 'fs/promises'].map((name) => ({
  name,
  message:
    'Dateien der Umgebung lösen auf, lesen und schreiben Board und Einrichtung nur über den Port environmentFiles (src/main/adapters/node-files).'
}))

/**
 * Der Hauptprozess außerhalb von adapters/, app/ und ipc/ kennt Adapter nur als Typ
 * und benutzt `node:fs` und `node:child_process` nicht selbst: Dateien und Prozesse
 * gehen über einen Port (codebase-quality/67). Heutige Verstöße stehen in
 * eslint-suppressions.json; die Liste räumen Welle 2 (Datei-Port) und Welle 3
 * (Zusammenbau) ab. Die Richtungen zwischen den Zonen prüft fallow (.fallowrc.jsonc).
 */
const adapterRestriction = {
  group: ['**/adapters', '**/adapters/**'],
  allowTypeImports: true,
  message:
    'Der Hauptprozess importiert aus adapters/ nur Typen. Sonst gilt der Port aus src/main/ports; der Zusammenbau (src/main/app) reicht den Adapter weiter.'
}
const nodeSystemMessage =
  'node:fs und node:child_process stehen nur in src/main/adapters und src/main/app. Sonst gilt ein Port aus src/main/ports.'
const nodeSystemRestrictions = [
  'node:fs',
  'node:fs/promises',
  'fs',
  'fs/promises',
  'node:child_process',
  'child_process'
].map((name) => ({
  name,
  message: nodeSystemMessage
}))

/** Board und Einrichtung greifen nicht in den Explorer (technik/71). */
const explorerRestriction = {
  group: ['**/explorer/*', '**/explorer'],
  message:
    'Board und Einrichtung importieren nichts aus src/main/explorer. Auflösen und Lesen gehen über den Port environmentFiles.'
}

/** `process.platform` steht nur in der Auswahl der Plattform. Eigener Wert, weil ihn auch der Renderer-Block wiederholen muss. */
const platformProperty = {
  object: 'process',
  property: 'platform',
  message: 'process.platform steht nur in src/main/adapters/platform/index.ts. Sonst gilt platform.id bzw. api.host.'
}

/** Der Adapter des Ports `AppShell`: Er allein fragt Electron nach ipcMain und den Angaben der App. */
const appShellAdapter = 'src/main/adapters/electron/app-shell.ts'

/** `ipcMain` steht nur im Zusammenbau, in der IPC-Schicht und in der Hülle der App. */
const ipcMainRestrictions = [
  {
    selector: "ImportDeclaration[source.value='electron'] ImportSpecifier[imported.name='ipcMain']",
    message: 'ipcMain steht nur in src/main/app, src/main/ipc und src/main/adapters/electron/app-shell.ts.'
  },
  {
    selector: "MemberExpression[property.name='ipcMain']",
    message: 'ipcMain steht nur in src/main/app, src/main/ipc und src/main/adapters/electron/app-shell.ts.'
  }
]

/**
 * Pfade, Version und Paketstatus der App fragt nur der Zusammenbau bei Electron (`initAppFiles`).
 * Der Selektor prüft den Namen des Mitglieds, nicht den Namen des Objekts: So gehen auch
 * `electron.app.getPath`, ein Alias (`const a = app`) und `getAppPath` nicht durch.
 */
const appInfoMembers = '/^(getPath|getAppPath|getVersion|isPackaged)$/'
const appInfoMessage =
  'app.getPath, app.getAppPath, app.getVersion und app.isPackaged stehen nur in src/main/app und src/main/adapters/electron/app-shell.ts. Sonst gilt appFile(), logFolder() und appInfo() aus src/main/host/app-files.ts.'
const appInfoRestrictions = [
  { selector: `MemberExpression[property.name=${appInfoMembers}]`, message: appInfoMessage },
  { selector: `MemberExpression[computed=true][property.value=${appInfoMembers}]`, message: appInfoMessage },
  {
    selector: `VariableDeclarator[init.name='app'] > ObjectPattern > Property[key.name=${appInfoMembers}]`,
    message: appInfoMessage
  }
]

/**
 * Dynamische Importe (`import('…')`) und Typimporte (`type X = import('…').Y`) besucht
 * `no-restricted-imports` nicht.
 * Diese Selektoren melden dieselben Quellen wie die Einschränkungen für statische Importe.
 * Eine Quelle ist ein regulärer Ausdruck ohne Schrägstrich (esquery kennt dort keinen);
 * `[^\w-]` steht darum für den Schrägstrich hinter dem Paketnamen.
 */
const importSources = {
  electron: {
    pattern: '^electron([^\\w-].*)?$',
    message: electronMessage
  },
  node: {
    pattern: '^(node:|(fs|path|child_process)([^\\w-]|$))',
    message:
      'Node-Module (node:*, fs, path, child_process) kennen nur der Hauptprozess und die Skripte; shared, ports und die Oberfläche laufen ohne Node.'
  },
  pty: {
    pattern: '^node-pty$',
    message: 'node-pty steht nur in src/main/adapters/node-pty. Sonst gilt der Port ports/pty.ts.'
  },
  chokidar: {
    pattern: '^chokidar$',
    message: 'chokidar steht nur in src/main/adapters/chokidar. Sonst gilt der Port ports/file-watcher.ts.'
  },
  sdk: {
    pattern: '^@anthropic-ai.claude-agent-sdk$',
    message: claudeDataRestrictions.sdk.message
  }
}
const importSyntax = (names) =>
  names.flatMap((name) => {
    const { pattern, message } = importSources[name]
    return [
      { selector: `ImportExpression[source.value=/${pattern}/]`, message },
      { selector: `TSImportType[source.value=/${pattern}/]`, message }
    ]
  })

/** Die Zwischenablage über `navigator` ohne `window.`; `navigator.clipboard` trifft `no-restricted-properties`. */
const clipboardSyntax = [
  {
    selector:
      "MemberExpression[property.name='clipboard'][object.type='MemberExpression'][object.property.name='navigator']",
    message: 'Die Zwischenablage geht über api.clipboard.'
  }
]

/**
 * Komponenten ändern nichts am Backend: Was Daten ändert, geht über einen Store
 * (technik/138). Verboten ist jeder `api.<Bereich>.<Name>` in einer Komponente,
 * außer den einzelnen Einträgen der Erlaubnisliste. Ein neuer Eintrag des Vertrags
 * ist darum in einer Komponente zunächst verboten, auch in einem Bereich, aus dem
 * schon etwas erlaubt ist (ein neues `preview.delete` wird gemeldet). Immer erlaubt
 * sind Ereignisse (`on…`: Anmelden ändert nichts) und `api.host` (Lesen).
 * Erlaubt je Eintrag: Lesen für sich selbst, Fenster und die eigene Fläche der Komponente.
 */
const componentApiAllowed = {
  app: ['openExternal', 'showMenu', 'showStartPage'],
  environments: ['recent', 'choose', 'open', 'openBeside', 'chooseBeside'],
  newSession: ['form', 'choices', 'folders', 'claudeDefaults', 'writeTerminal', 'resizeTerminal', 'closeTerminal'],
  clipboard: ['readText', 'readPaste', 'writeText'],
  terminal: ['attach', 'write', 'resize', 'sendScreen'],
  preview: ['show', 'openFile'],
  canvas: ['show', 'watchFiles'],
  search: ['start', 'stop'],
  setup: ['status', 'plan'],
  sessions: ['overviews', 'history'],
  workflow: ['checkRoot', 'existing']
}
/**
 * Vorläufige Ausnahmen: Diese Einträge ändern Daten und stehen noch in Komponenten.
 * Das Folgeticket technik/146 legt sie hinter Stores und streicht sie hier; neue
 * kommen nicht dazu.
 */
const componentApiTemporary = {
  preview: ['save'],
  canvas: ['save'],
  setup: ['run', 'markOffered', 'dismissHint'],
  environments: ['forget', 'restore'],
  newSession: ['resetChoices']
}
const componentApiEntries = Object.fromEntries(
  Object.keys({ ...componentApiAllowed, ...componentApiTemporary }).map((area) => [
    area,
    [...(componentApiAllowed[area] ?? []), ...(componentApiTemporary[area] ?? [])]
  ])
)
const componentApiSelector =
  "MemberExpression[object.type='MemberExpression'][object.object.name='api']" +
  ':not([property.name=/^on[A-Z]/])' +
  ":not([object.property.name='host'])" +
  Object.entries(componentApiEntries)
    .map(([area, names]) => `:not([object.property.name='${area}'][property.name=/^(${names.join('|')})$/])`)
    .join('')
const componentApiSyntax = [
  {
    selector: componentApiSelector,
    message:
      'Eine Komponente ändert nichts am Backend: Was Daten ändert, geht über einen Store (technik/138). Erlaubt sind Lesen für sich selbst und Fensterdinge.'
  }
]

/**
 * Tasten am Fenster nur über `useWindowKey` (technik/137): Es fragt den Stapel der Overlays,
 * damit Esc nur das oberste schließt. Gilt für `keydown`, `keyup` und `keypress` an
 * `window`, `document`, `globalThis` und `self`, auch ohne Objekt davor.
 */
const windowKeyFile = 'src/renderer/src/composables/use-window-key.ts'
const windowKeyMessage =
  'Tasten am Fenster nur über useWindowKey (composables/use-window-key.ts): Es fragt den Stapel der Overlays (technik/137).'
const windowKeyEvent = '[arguments.0.value=/^key(down|up|press)$/]'
const windowKeySyntax = [
  {
    selector: `CallExpression[callee.type='MemberExpression'][callee.property.name='addEventListener'][callee.object.name=/^(window|document|globalThis|self)$/]${windowKeyEvent}`,
    message: windowKeyMessage
  },
  {
    selector: `CallExpression[callee.type='Identifier'][callee.name='addEventListener']${windowKeyEvent}`,
    message: windowKeyMessage
  }
]

/** Node-Globals, die die Oberfläche nicht kennt; `globals.browser` kennt dieselben Namen nur teils. */
const nodeOnlyGlobals = Object.fromEntries(
  Object.keys(globals.node)
    .filter((name) => !(name in globals.browser))
    .map((name) => [name, 'off'])
)

/**
 * Was die Oberfläche am Host vorbei nicht benutzen darf: Alles geht über den
 * Vertrag (`api.*`), damit die Hülle austauschbar bleibt. Je Datei gilt nur ein
 * Eintrag je Regel (Flat Config ersetzt, statt zu mischen): Dieser Block wiederholt
 * darum `process.platform` und die Einschränkungen für `no-restricted-imports`.
 */
const rendererProperties = [
  platformProperty,
  { object: 'navigator', property: 'clipboard', message: 'Die Zwischenablage geht über api.clipboard.' }
]
const nodeGlobalNames = [
  'process',
  'Buffer',
  'require',
  'module',
  '__dirname',
  '__filename',
  'global',
  'setImmediate',
  'clearImmediate'
]
const nodeGlobals = nodeGlobalNames.map((name) => ({
  name,
  message: `${name} ist ein Node-Global: Die Oberfläche und shared laufen ohne Node (Zugang über api.*).`
}))
/** Der Speicher des Webview hängt am Ursprung der Seite und unterscheidet sich je Engine: Der Zustand liegt in den App-Daten (technik/144). `window.localStorage` trifft `checkGlobalObject`. */
const webviewStorage = ['localStorage', 'sessionStorage', 'indexedDB'].map((name) => ({
  name,
  message: `${name} ist der Speicher des Webview: Er hängt am Ursprung der Seite und unterscheidet sich je Engine. Gemerkt wird über api.* (App-Daten im Hauptprozess).`
}))
/** Mit `checkGlobalObject` auch als `window.open`, `globalThis.open`, `self.open`. */
const rendererGlobals = {
  checkGlobalObject: true,
  globals: [
    ...['open', 'confirm'].map((name) => ({
      name,
      message: `${name}() ist window.${name}: Links öffnet api.app.openExternal, Rückfragen zeigt die App selbst (editing.ask).`
    })),
    ...['alert', 'prompt', 'print', 'close'].map((name) => ({
      name,
      message: `${name}() ist window.${name}: Die Oberfläche öffnet und schließt kein Fenster und zeigt keine Systemdialoge; Rückfragen zeigt die App selbst, den Rest übernimmt api.*.`
    })),
    ...webviewStorage,
    ...nodeGlobals
  ]
}
const minimapGlobal = {
  name: 'minimap',
  message: 'Nur der API-Zugang in src/renderer/src/app greift auf window.minimap zu.'
}
const rendererImports = {
  paths: [
    claudeDataRestrictions.sdk,
    {
      name: 'electron',
      message: 'Die Oberfläche importiert electron nicht: Zugang über api.* (Vertrag in src/shared/contract).'
    },
    ...['fs', 'fs/promises', 'path', 'path/posix', 'path/win32', 'child_process'].map((name) => ({
      name,
      message: 'Die Oberfläche importiert keine Node-Module: Zugang über api.*.'
    }))
  ],
  patterns: [
    claudeDataRestrictions.files,
    platformObjectRestriction,
    { group: ['electron/*'], message: 'Die Oberfläche importiert electron nicht: Zugang über api.*.' },
    { group: ['node:*'], message: 'Die Oberfläche importiert keine Node-Module: Zugang über api.*.' }
  ]
}

// Die Listen, an denen tests/lint die Regeln prüft; sie stehen nur hier (codebase-quality/74).
export {
  appShellAdapter,
  componentApiAllowed,
  componentApiTemporary,
  nodeGlobalNames,
  rendererImports,
  rendererLayers,
  windowKeyFile
}

export default tseslint.config(
  {
    ignores: [
      'out/**',
      'out-e2e/**',
      'out-e2e-real/**',
      'dist/**',
      'release/**',
      'artifacts/**',
      'coverage/**',
      '.scratch/**',
      '.claude/worktrees/**'
    ]
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...vue.configs['flat/essential'],
  {
    files: ['**/*.vue'],
    languageOptions: { parserOptions: { parser: tseslint.parser } }
  },
  {
    // Typbasierte Regeln für den Quelltext (codebase-quality/65): vergessene Promises,
    // Promises an Stellen, die keins erwarten, und `switch` ohne alle Fälle einer Vereinigung.
    // oxlint kann sie nur mit dem Zusatzpaket oxlint-tsgolint; darum laufen sie hier.
    // Das Projekt jeder Datei findet projectService über tsconfig.json, das auf
    // tsconfig.node.json und tsconfig.web.json verweist. Eine Datei, die keins kennt,
    // meldet ESLint als Fehler beim Lesen (Tests: tests/lint/ohne-typen.ts).
    files: ['src/**/*.{ts,vue}'],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname, extraFileExtensions: ['.vue'] }
    },
    rules: {
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-misused-promises': 'error',
      '@typescript-eslint/switch-exhaustiveness-check': 'error'
    }
  },
  {
    languageOptions: { globals: { ...globals.node } },
    rules: {
      // Ein führender Unterstrich markiert absichtlich ungenutzte Namen.
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', destructuredArrayIgnorePattern: '^_' }
      ]
    }
  },
  {
    files: ['**/*.cjs'],
    languageOptions: { sourceType: 'commonjs' },
    rules: { '@typescript-eslint/no-require-imports': 'off' }
  },
  {
    // Playwright-Tests; die Rückrufe von inPage laufen in der Seite.
    files: ['tests/e2e/**/*.mjs'],
    languageOptions: { globals: globals.browser }
  },
  {
    // Die E2E-Fälle greifen nicht selbst in den Hauptprozess, sondern rufen den Treiber
    // tests/e2e/support/driver.mjs (`host.*`, technik/83, 106). Die Namen des Geschirrs, die nur er braucht,
    // und ein Namespace-Import des Geschirrs (der sie mitbrächte) sind in den Fällen verboten.
    files: ['tests/e2e/**/*.e2e.mjs'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/harness.mjs'],
              importNames: ['evaluateMain', 'nextWindow', 'windowIdOf', 'cdp'],
              message:
                'Ein E2E-Fall greift nicht in den Hauptprozess: Das tut der Treiber (tests/e2e/support/driver.mjs, technik/83, 106).'
            }
          ]
        }
      ]
    }
  },
  {
    files: mirrored(['src/renderer/**']),
    languageOptions: { globals: { ...globals.browser, __MINIMAP_E2E__: 'readonly' } }
  },
  {
    files: mirrored(['src/**/*.{ts,vue}']),
    plugins: { boundaries },
    settings: {
      'boundaries/root-path': resolve(import.meta.dirname),
      'boundaries/elements': elements,
      'boundaries/files': [
        { pattern: 'src/**', category: 'source' },
        { pattern: 'tests/**', category: 'tests' }
      ],
      'boundaries/legacy-templates': false,
      'import/resolver': {
        typescript: { project: ['tsconfig.node.json', 'tsconfig.web.json'], noWarnOnMultipleProjects: true }
      }
    },
    rules: {
      'boundaries/dependencies': ['error', { default: 'allow', checkAllOrigins: true, policies }]
    }
  },
  {
    files: ['src/**/*.{ts,vue}'],
    // Das Preload-Skript braucht das System sofort, ohne auf den Hauptprozess zu warten.
    ignores: ['src/main/adapters/platform/index.ts', 'src/preload/index.ts', ...tests],
    rules: {
      'no-restricted-properties': ['error', platformProperty]
    }
  },
  // Je Datei gilt nur ein Eintrag für no-restricted-imports; darum mehrere Blöcke,
  // jeder mit allen Einschränkungen, die für seine Dateien gelten.
  {
    files: mirrored(['src/**/*.{ts,vue}']),
    ignores: mirrored(['src/main/adapters/claude-data/**', 'src/main/adapters/platform/**', 'src/main/app/**']),
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [claudeDataRestrictions.sdk],
          patterns: [claudeDataRestrictions.files, platformObjectRestriction]
        }
      ]
    }
  },
  {
    files: mirrored(['src/main/app/**/*.ts', 'src/main/adapters/platform/**/*.ts']),
    rules: {
      'no-restricted-imports': [
        'error',
        { paths: [claudeDataRestrictions.sdk], patterns: [claudeDataRestrictions.files] }
      ]
    }
  },
  {
    files: mirrored(['src/main/adapters/claude-data/**/*.ts']),
    rules: {
      'no-restricted-imports': ['error', { patterns: [platformObjectRestriction] }]
    }
  },
  // Dieselben drei Gruppen im Hauptprozess ohne Tests, dazu electron (technik/65).
  {
    files: ['src/main/**/*.ts'],
    ignores: ['src/main/adapters/claude-data/**', 'src/main/adapters/platform/**', ...electronAllowed],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [claudeDataRestrictions.sdk, electronRestriction],
          patterns: [claudeDataRestrictions.files, platformObjectRestriction, electronPattern]
        }
      ]
    }
  },
  {
    files: ['src/main/adapters/platform/**/*.ts'],
    ignores: tests,
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [claudeDataRestrictions.sdk, electronRestriction],
          patterns: [claudeDataRestrictions.files, electronPattern]
        }
      ]
    }
  },
  {
    files: ['src/main/adapters/claude-data/**/*.ts'],
    ignores: tests,
    rules: {
      'no-restricted-imports': [
        'error',
        { paths: [electronRestriction], patterns: [platformObjectRestriction, electronPattern] }
      ]
    }
  },
  {
    // Der Rest des Hauptprozesses: Adapter nur als Typ, kein node:fs, kein node:child_process.
    // Board und Einrichtung stehen im nächsten Block; er wiederholt diese Einschränkungen.
    files: ['src/main/**/*.ts'],
    ignores: [
      'src/main/adapters/**',
      'src/main/app/**',
      'src/main/ipc/**',
      'src/main/ports/**',
      'src/main/workflow/**',
      'src/main/setup/**',
      ...tests
    ],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [claudeDataRestrictions.sdk, electronRestriction, ...nodeSystemRestrictions],
          patterns: [claudeDataRestrictions.files, platformObjectRestriction, electronPattern, adapterRestriction]
        }
      ]
    }
  },
  {
    // Die IPC-Schicht: wie der Rest des Hauptprozesses, aber ohne die Adapter-Regel
    // (ipc → adapters verbietet fallow, .fallowrc.jsonc). Wiederholt die Einschränkungen.
    files: ['src/main/ipc/**/*.ts'],
    ignores: tests,
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [claudeDataRestrictions.sdk, electronRestriction, ...nodeSystemRestrictions],
          patterns: [claudeDataRestrictions.files, platformObjectRestriction, electronPattern]
        }
      ]
    }
  },
  {
    // Board und Einrichtung: Dateien der Umgebung nur über den Port (technik/57, technik/71).
    files: ['src/main/workflow/**/*.ts', 'src/main/setup/**/*.ts'],
    ignores: tests,
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            claudeDataRestrictions.sdk,
            ...environmentFileRestrictions,
            ...nodeSystemRestrictions.slice(4),
            electronRestriction
          ],
          patterns: [
            claudeDataRestrictions.files,
            platformObjectRestriction,
            electronPattern,
            explorerRestriction,
            adapterRestriction
          ]
        }
      ]
    }
  },
  // `no-restricted-syntax`: ein Eintrag je Datei, darum je Ordner ein eigener Block mit allen
  // Selektoren, die dort gelten. Die Ordner überlappen nicht. `import('…')` und Typimporte
  // gelten überall, wo der statische Import der Quelle verboten ist (siehe `importSources`).
  ...[
    {
      // Nur der Zusammenbau und die IPC-Schicht nehmen Anfragen der Oberfläche an.
      files: ['src/main/**/*.ts'],
      ignores: ['src/main/app/**', 'src/main/ipc/**', 'src/main/ports/**', 'src/main/adapters/**', ...tests],
      rules: [...ipcMainRestrictions, ...appInfoRestrictions, ...importSyntax(['electron', 'pty', 'chokidar', 'sdk'])]
    },
    {
      // Ordner und Angaben der App kommen aus app-files.ts; gefragt wird nur im Zusammenbau.
      files: ['src/main/ipc/**/*.ts'],
      ignores: tests,
      rules: [...appInfoRestrictions, ...importSyntax(['electron', 'pty', 'chokidar', 'sdk'])]
    },
    {
      files: ['src/main/app/**/*.ts'],
      ignores: tests,
      rules: importSyntax(['pty', 'chokidar', 'sdk'])
    },
    ...[
      ['electron', ['pty', 'chokidar', 'sdk']],
      ['node-pty', ['electron', 'chokidar', 'sdk']],
      ['chokidar', ['electron', 'pty', 'sdk']],
      ['claude-data', ['electron', 'pty', 'chokidar']],
      ['platform', ['electron', 'pty', 'chokidar', 'sdk']]
    ].map(([adapter, names]) => ({
      files: [`src/main/adapters/${adapter}/**/*.ts`],
      ignores: [appShellAdapter, ...tests],
      rules: [...ipcMainRestrictions, ...appInfoRestrictions, ...importSyntax(names)]
    })),
    {
      // Die Hülle der App (technik/123) reicht ipcMain und die Angaben der App an den Zusammenbau.
      files: [appShellAdapter],
      rules: importSyntax(['pty', 'chokidar', 'sdk'])
    },
    {
      // Die übrigen Adapter (node-files, …) haben keine Ausnahme.
      files: ['src/main/adapters/**/*.ts'],
      ignores: [
        ...['electron', 'node-pty', 'chokidar', 'claude-data', 'platform'].map(
          (adapter) => `src/main/adapters/${adapter}/**`
        ),
        ...tests
      ],
      rules: [...ipcMainRestrictions, ...appInfoRestrictions, ...importSyntax(['electron', 'pty', 'chokidar', 'sdk'])]
    },
    {
      files: ['src/main/ports/**/*.ts', 'src/shared/**/*.ts'],
      ignores: tests,
      rules: [
        ...ipcMainRestrictions,
        ...appInfoRestrictions,
        ...importSyntax(['electron', 'node', 'pty', 'chokidar', 'sdk'])
      ]
    },
    {
      // Das Preload-Skript braucht electron.
      files: ['src/preload/**/*.ts'],
      ignores: tests,
      rules: [...ipcMainRestrictions, ...appInfoRestrictions, ...importSyntax(['pty', 'chokidar', 'sdk'])]
    },
    {
      files: ['src/renderer/**/*.{ts,vue}'],
      ignores: ['src/renderer/src/components/**', windowKeyFile, ...tests],
      rules: [
        ...ipcMainRestrictions,
        ...appInfoRestrictions,
        ...clipboardSyntax,
        ...importSyntax(['electron', 'node', 'pty', 'chokidar', 'sdk']),
        ...windowKeySyntax
      ]
    },
    {
      // useWindowKey selbst meldet am Fenster an (technik/137).
      files: [windowKeyFile],
      rules: [
        ...ipcMainRestrictions,
        ...appInfoRestrictions,
        ...clipboardSyntax,
        ...importSyntax(['electron', 'node', 'pty', 'chokidar', 'sdk'])
      ]
    },
    {
      // Komponenten: dazu keine ändernden Aufrufe von `api` (technik/138).
      files: ['src/renderer/src/components/**/*.{ts,vue}'],
      ignores: tests,
      rules: [
        ...ipcMainRestrictions,
        ...appInfoRestrictions,
        ...clipboardSyntax,
        ...importSyntax(['electron', 'node', 'pty', 'chokidar', 'sdk']),
        ...componentApiSyntax,
        ...windowKeySyntax
      ]
    }
  ].map(({ rules, ...block }) => ({ ...block, rules: { 'no-restricted-syntax': ['error', ...rules] } })),
  {
    // shared läuft auch in der Oberfläche: Dieselben Node-Globals wie dort.
    files: ['src/shared/**/*.ts'],
    ignores: tests,
    rules: { 'no-restricted-globals': ['error', { checkGlobalObject: true, globals: nodeGlobals }] }
  },
  // Die Oberfläche (ohne Tests): keine Host-APIs. Ersetzt die Blöcke oben für diese Dateien, darum vollständig.
  {
    files: ['src/renderer/**/*.{ts,vue}'],
    ignores: tests,
    languageOptions: { globals: nodeOnlyGlobals },
    rules: {
      'no-restricted-globals': ['error', rendererGlobals],
      'no-restricted-properties': ['error', ...rendererProperties],
      'no-restricted-imports': ['error', rendererImports]
    }
  },
  {
    files: ['src/renderer/**/*.{ts,vue}'],
    ignores: ['src/renderer/src/app/**', ...tests],
    rules: {
      'no-restricted-globals': ['error', { ...rendererGlobals, globals: [...rendererGlobals.globals, minimapGlobal] }]
    }
  },
  // Links in Vorlagen öffnen über api.app.openExternal: Der Hauptprozess erlaubt kein Fenster der App (app-rahmen/33).
  {
    files: ['src/renderer/**/*.vue'],
    rules: {
      'vue/no-restricted-static-attribute': [
        'error',
        {
          key: 'target',
          value: '_blank',
          message: 'Links öffnen über api.app.openExternal({ url }), nicht über target="_blank" (app-rahmen/33).'
        }
      ]
    }
  },
  // Muss zuletzt stehen: Schaltet ab, was oxlint schon prüft. withNursery, weil oxlint
  // no-useless-assignment als „nursery“ führt; ohne die Option liefe die Regel in beiden.
  ...oxlint.buildFromOxlintConfigFile(resolve(import.meta.dirname, '.oxlintrc.json'), { withNursery: true })
)
