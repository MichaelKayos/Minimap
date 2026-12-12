// ESLint mit den Grenzen aus docs/review/spec.md, Abschnitt 2.1. oxlint läuft vorher (`npm run lint`) mit den
// Regeln aus .oxlintrc.json; eslint-plugin-oxlint schaltet genau diese hier ab (letzter Block). ESLint behält die
// Listen erlaubter Module und Aufrufe (exportiert für tests/lint), Vue-Templates und die Regeln, die oxlint nicht
// kennt. Die Richtungen zwischen den Zonen (wer wen importiert) prüft allein fallow (.fallowrc.jsonc, für die Ordner
// des Hauptprozesses .fallowrc.main.jsonc; Zuständigkeit je Richtung in docs/architecture.md).
//
// Heutige Verstöße stehen in eslint-suppressions.json. Die Liste darf nur kürzer werden: ESLint bricht ab, wenn ein
// Eintrag nicht mehr gebraucht wird; danach `npm run lint -- --prune-suppressions`. Neue Einträge nur mit Begründung
// im Pull Request. Neu erzeugen (die beiden Optionen gehen nicht in einem Aufruf), nur wenn ESLint sonst nichts
// unter `no-restricted-imports` meldet, denn der erste Befehl nimmt jeden Verstoß gegen die Regel auf:
//   npx eslint . --suppress-rule no-restricted-imports --pass-on-unpruned-suppressions
//   npx eslint . --prune-suppressions
import { builtinModules } from 'node:module'
import { matchesGlob, resolve } from 'node:path'
import js from '@eslint/js'
import vue from 'eslint-plugin-vue'
import globals from 'globals'
import oxlint from 'eslint-plugin-oxlint'
import tseslint from 'typescript-eslint'
import { runnerImport } from 'vite'

const tests = ['**/*.test.ts', 'tests/**']
/** Die Unit-Tests liegen unter tests/unit/ in der Struktur von src/ (technik/92). */
const mirror = (glob) =>
  glob.startsWith('src/**')
    ? `tests/unit/{main,preload,shared,renderer}/${glob.slice(4)}`
    : `tests/unit/${glob.slice(4)}`

/** Der Adapter des Ports `AppShell`: Er allein fragt Electron nach ipcMain und den Angaben der App. */
export const appShellAdapter = 'src/main/adapters/electron/app-shell.ts'
/** Die Auswahl der Plattform: die einzige Datei, die `process.platform` liest. */
export const platformChoice = 'src/main/adapters/platform/index.ts'
/** Tasten am Fenster nur über `useWindowKey` (technik/137): Es fragt den Stapel der Overlays, Esc schließt das oberste. */
export const windowKeyFile = 'src/renderer/src/composables/use-window-key.ts'
/** Andere Zuhörer an `window` und `document` und `setInterval` nur über `useDomEvent`/`useInterval` (technik/179). */
export const domEventFile = 'src/renderer/src/composables/use-dom-event.ts'
/**
 * Kürzel von Befehlen nur über `useKeys` (app-rahmen/49): Die Taste steht im Register. Eigene Tasten am Fenster
 * behalten nur diese Eingabefelder und Ansichten: Canvas, Session-Auswahl, Esc in Vorschau, Leseansicht und
 * Schublade, Alt allein für das Menü der App.
 */
export const commandKeysFile = 'src/renderer/src/composables/use-keys.ts'
export const ownWindowKeys = [
  'src/renderer/src/components/canvas/CanvasView.vue',
  'src/renderer/src/components/sessions/SessionPicker.vue',
  'src/renderer/src/components/preview/FilePreview.vue',
  'src/renderer/src/components/preview/TicketCopyPreview.vue',
  'src/renderer/src/components/sessions/ReadingView.vue',
  'src/renderer/src/composables/use-sidebar-drawer.ts',
  'src/renderer/src/composables/use-new-terminal-key.ts',
  'src/renderer/src/components/frame/TitleBar.vue'
]
const board = ['src/main/workflow/**', 'src/main/setup/**']
const environmentFilesMessage =
  'Dateien der Umgebung lösen auf, lesen und schreiben Board und Einrichtung nur über den Port environmentFiles (src/main/adapters/node-files).'
/** Was `fs` und `childProcess` teilen: Dateien und Prozesse nur in Adaptern und im Zusammenbau. */
const nodeSystem = {
  in: ['src/main/**'],
  allowed: ['src/main/adapters/**', 'src/main/app/**'],
  message:
    'node:fs und node:child_process stehen nur in src/main/adapters und src/main/app. Sonst gilt ein Port aus src/main/ports.'
}

/**
 * Die Liste erlaubter Module: je Modul die Globs, in denen es stehen darf (`allowed`, sonst nirgends). `in` begrenzt
 * die Zeile (sonst gilt sie für src/**), `messageIn` ändert die Meldung für einen Glob. Tests sind frei, außer bei
 * `tests: true` (auch Tests) und `tests: 'only'` (nur Tests, mit `patterns` auch Testhilfen, tests/lint und E2E).
 * `paths` und `patterns` gehen an `no-restricted-imports`, die obere Zeile gewinnt bei gleichem Namen.
 * `source` meldet dieselbe Quelle in `import('…')` und `type X = import('…').Y`, die `no-restricted-imports` nicht
 * besucht: ein regulärer Ausdruck ohne Schrägstrich (esquery kennt dort keinen), `[^\w-]` steht für ihn.
 */
export const allowedModules = {
  sdk: {
    paths: ['@anthropic-ai/claude-agent-sdk'],
    source: '^@anthropic-ai.claude-agent-sdk$',
    allowed: ['src/main/adapters/claude-data/**'],
    tests: true,
    message: 'Das Agent SDK ist nur über ClaudeData erreichbar (src/main/adapters/claude-data).'
  },
  tanstackProvider: {
    patterns: { regex: '^@tanstack/ai(?:-(?!vue$)|/)' },
    source: '^@tanstack\\x2fai(?:-(?!vue$)|\\x2f)',
    allowed: ['src/main/adapters/tanstack-ai/**'],
    tests: true,
    message: 'TanStack AI für Anbieter bleibt hinter seinem Adapter.'
  },
  tanstackAi: {
    patterns: { regex: '^@tanstack/ai(?:-vue)?$' },
    source: '^@tanstack\\x2fai(?:-vue)?$',
    allowed: ['src/main/adapters/tanstack-ai/**', 'src/renderer/src/composables/use-native-stream.ts'],
    tests: true,
    message: 'TanStack AI ist nur im Anbieter-Adapter und im Anzeigeadapter für native Sessions erreichbar.'
  },
  claudeFiles: {
    patterns: ['**/adapters/claude-data/*'],
    allowed: ['src/main/adapters/claude-data/**'],
    tests: true,
    message: 'Die Dateien von Claude Code sind nur über ClaudeData erreichbar: Import aus adapters/claude-data.'
  },
  // Das fertige Plattform-Objekt holt sich nur der Zusammenbau; Typen dürfen alle.
  platform: {
    patterns: { group: ['**/adapters/platform'], importNames: ['platform'], allowTypeImports: true },
    allowed: ['src/main/app/**', 'src/main/adapters/platform/**'],
    tests: true,
    message: 'Das Plattform-Objekt kommt aus dem Zusammenbau (src/main/app/compose.ts), nicht per Import.'
  },
  // Auch als Typ (technik/65). Fenster, Menüs und Aufzeichnung sind Ports (technik/169); die einzige Ausnahme, der
  // PTY-Helfer unter Windows (`utilityProcess`), steht in eslint-suppressions.json.
  electron: {
    paths: ['electron'],
    patterns: ['electron/*'],
    source: '^electron([^\\w-].*)?$',
    allowed: ['src/main/app/**', 'src/main/adapters/electron/**', 'src/preload/**'],
    message:
      'electron steht im Hauptprozess nur in src/main/app und src/main/adapters/electron. Sonst gilt ein Port aus src/main/ports, etwa Page statt WebContents.',
    messageIn: {
      'src/renderer/**': 'Die Oberfläche importiert electron nicht: Zugang über api.* (Vertrag in src/shared/contract).'
    }
  },
  // technik/69; Tests dürfen es für echte Terminals.
  nodePty: {
    paths: ['node-pty'],
    source: '^node-pty$',
    allowed: ['src/main/adapters/node-pty/**'],
    message: 'node-pty steht nur in src/main/adapters/node-pty. Sonst gilt der Port ports/pty.ts.'
  },
  // technik/80, auch in Tests.
  chokidar: {
    paths: ['chokidar'],
    source: '^chokidar$',
    allowed: ['src/main/adapters/chokidar/**'],
    tests: true,
    message: 'chokidar steht nur in src/main/adapters/chokidar. Sonst gilt der Port ports/file-watcher.ts.'
  },
  // Den Wächter wählt nur der Zusammenbau und reicht ihn weiter (technik/167); Typen dürfen alle.
  fileWatcher: {
    // `../chokidar/…`: aus einem anderen Adapter.
    patterns: {
      group: ['**/adapters/chokidar', '**/adapters/chokidar/**', '../chokidar', '../chokidar/**'],
      allowTypeImports: true
    },
    allowed: ['src/main/app/**', 'src/main/adapters/chokidar/**'],
    message:
      'Den Wächter (Port FileWatcher) wählt der Zusammenbau (src/main/app/host-parts.ts) und reicht ihn weiter; sonst importiert niemand den chokidar-Adapter.'
  },
  node: {
    paths: builtinModules
      .filter((name) => !name.startsWith('_'))
      .flatMap((name) => (name.startsWith('node:') ? [name] : [name, `node:${name}`])),
    source: '^(node:|(fs|path|child_process)([^\\w-]|$))',
    in: ['src/shared/**', 'src/main/ports/**', 'src/renderer/**'],
    message:
      'Node-Module (node:*, fs, path, child_process) kennen nur der Hauptprozess und die Skripte; shared, ports und die Oberfläche laufen ohne Node.'
  },
  // Dateien und Prozesse gehen über einen Port (codebase-quality/67); Board und Einrichtung lösen Dateien der
  // Umgebung nur über den Port `ports/environment-files.ts` auf (technik/57, technik/71).
  fs: {
    ...nodeSystem,
    paths: ['node:fs', 'node:fs/promises', 'fs', 'fs/promises'],
    messageIn: { [board[0]]: environmentFilesMessage, [board[1]]: environmentFilesMessage }
  },
  childProcess: { ...nodeSystem, paths: ['node:child_process', 'child_process'] },
  // Adapter nur als Typ (codebase-quality/67); die Ratsche in eslint-suppressions.json zählt je Datei.
  adapters: {
    patterns: { group: ['**/adapters', '**/adapters/**'], allowTypeImports: true },
    in: ['src/main/**'],
    allowed: ['src/main/adapters/**', 'src/main/app/**', 'src/main/ipc/**', 'src/main/ports/**'],
    message:
      'Der Hauptprozess importiert aus adapters/ nur Typen. Sonst gilt der Port aus src/main/ports; der Zusammenbau (src/main/app) reicht den Adapter weiter.'
  },
  // Schichten der Oberfläche (technik/143). Den Einstieg main.ts importiert niemand (fallow). Komponenten sind nur
  // .vue-Dateien: Ein .ts unter components/ gilt als reines Modul, wie in .fallowrc.jsonc (codebase-quality/80).
  vue: {
    paths: ['vue', 'pinia'],
    in: ['src/renderer/src/**/*.ts'],
    allowed: ['stores/**', 'composables/**', 'components/**/*.vue', 'main.ts'].map(
      (glob) => `src/renderer/src/${glob}`
    ),
    message:
      'Reine Module der Oberfläche importieren weder vue noch pinia: Was reaktiv ist, gehört in einen Store (stores/) oder ein Composable (composables/). Unter components/ liegen nur .vue-Dateien.'
  },
  // Tests importieren über @src, @tests und @fixtures (tsconfig.base.json), nicht über vier oder mehr ../ (codebase-quality/81).
  deepRelative: {
    patterns: { regex: String.raw`^(\.\./){4}` },
    tests: 'only',
    message: 'Kein Import mit vier oder mehr ../ in Tests: @src/…, @tests/… oder @fixtures/…'
  },
  // Die Aliase kennen nur Vitest und die Test-tsconfigs; electron-vite baut src/ ohne sie (codebase-quality/81).
  testAliases: {
    patterns: { regex: '^@(src|tests|fixtures)/' },
    source: '^@(src|tests|fixtures)[^\\w-]',
    message: 'Die Aliase @src, @tests und @fixtures gelten nur in Tests: Der Quelltext importiert relativ.'
  }
}

/**
 * Komponenten ändern nichts am Backend: Was Daten ändert, geht über einen Store (technik/138). Verboten ist jeder
 * `api.<Bereich>.<Name>` in einer Komponente außer den Einträgen, die der Vertrag als lesend markiert
 * (`reads: true` in `src/shared/contract/`, technik/172), und der vorläufigen Liste darunter; ein neuer Eintrag ohne
 * Marke ist darum zunächst verboten. Immer erlaubt sind Ereignisse (`on…`) und `api.host` (Lesen). Der Vertrag ist
 * TypeScript; Vite lädt ihn (`runnerImport`, ohne Konfiguration, etwa 0,2 s).
 */
const contractFile = resolve(import.meta.dirname, 'src/shared/contract/index.ts')
const { contract } = (await runnerImport(contractFile, { configFile: false, logLevel: 'silent' })).module
/** Je Bereich die Namen der Einträge, die der Vertrag als lesend markiert. */
const componentApiNames = (area) =>
  Object.keys(contract[area]).filter((name) => contract[area][name].kind !== 'event' && contract[area][name].reads)
const appInfoMembers = '/^(getPath|getAppPath|getVersion|isPackaged)$/'
const collections = '/^(Map|Set|WeakMap|WeakSet|WindowPart)$/'
const setterNames = '/^(provide|init)[A-Z]/'
const windowKeyEvent = '[arguments.0.value=/^key(down|up|press)$/]'

/** Node-Globals, die die Oberfläche und shared nicht kennen (`allowedCalls.nodeGlobals`). */
export const nodeGlobalNames =
  'process Buffer require module __dirname __filename global setImmediate clearImmediate'.split(' ')

/**
 * Die Liste erlaubter Aufrufe, wie `allowedModules`: `selectors` für `no-restricted-syntax`, `properties` für
 * `no-restricted-properties`, `globals` für `no-restricted-globals`. `message` ist dort ein Text oder ein Text je Name.
 * `rules` schaltet ganze Regeln ohne eigene Meldung ein, etwa `vue/no-v-html`.
 */
const allowedCalls = {
  // Nur der Zusammenbau, die IPC-Schicht und die Hülle der App nehmen Anfragen der Oberfläche an.
  ipcMain: {
    selectors: [
      "ImportDeclaration[source.value='electron'] ImportSpecifier[imported.name='ipcMain']",
      "MemberExpression[property.name='ipcMain']"
    ],
    allowed: ['src/main/app/**', 'src/main/ipc/**', appShellAdapter],
    message: 'ipcMain steht nur in src/main/app, src/main/ipc und src/main/adapters/electron/app-shell.ts.'
  },
  // Pfade, Version und Paketstatus der App fragt nur der Zusammenbau (`initAppFiles`). Der Selektor prüft den Namen
  // des Mitglieds, nicht den des Objekts: So gehen auch `electron.app.getPath`, ein Alias und `getAppPath` nicht durch.
  appInfo: {
    selectors: [
      `MemberExpression[property.name=${appInfoMembers}]`,
      `MemberExpression[computed=true][property.value=${appInfoMembers}]`,
      `VariableDeclarator[init.name='app'] > ObjectPattern > Property[key.name=${appInfoMembers}]`
    ],
    allowed: ['src/main/app/**', appShellAdapter],
    message:
      'app.getPath, app.getAppPath, app.getVersion und app.isPackaged stehen nur in src/main/app und src/main/adapters/electron/app-shell.ts. Sonst gilt appFile(), logFolder() und appInfo() aus src/main/host/app-files.ts.'
  },
  // Kein Zustand auf Modulebene im Hauptprozess (technik/124, 170, 177): Was sich ein Teil merkt, gehört zu einem Objekt,
  // das der Zusammenbau (`app/compose.ts`) einmal baut und weiterreicht; so teilen zwei Zusammenbauten nichts.
  // Der Selektor trifft `let` und `new Map/Set/WeakMap/WeakSet/WindowPart` unmittelbar auf Modulebene, auch exportiert und mit
  // Typangabe oder `as`. Konstanten, die nur gelesen werden, stehen als Liste oder Objekt, nicht als Map oder Set.
  moduleState: {
    selectors: [
      "Program > VariableDeclaration[kind='let']",
      "Program > ExportNamedDeclaration > VariableDeclaration[kind='let']",
      `Program > VariableDeclaration > VariableDeclarator[init.type='NewExpression'][init.callee.name=${collections}]`,
      `Program > VariableDeclaration > VariableDeclarator[init.expression.type='NewExpression'][init.expression.callee.name=${collections}]`,
      `Program > ExportNamedDeclaration > VariableDeclaration > VariableDeclarator[init.type='NewExpression'][init.callee.name=${collections}]`
    ],
    in: ['src/main/**'],
    allowed: ['src/main/adapters/**'],
    message:
      'Kein Zustand auf Modulebene im Hauptprozess (let, new Map, new Set, new WindowPart): Er gehört in eine Fabrikfunktion (createX), die der Zusammenbau (src/main/app/compose.ts) einmal baut und weiterreicht. Adapter sind ausgenommen.'
  },
  // Die Teile kommen vom Zusammenbau, nicht über einen Setter auf Modulebene (technik/124).
  moduleSetter: {
    selectors: [
      `ExportNamedDeclaration > FunctionDeclaration[id.name=${setterNames}]`,
      `ExportNamedDeclaration > VariableDeclaration > VariableDeclarator[id.name=${setterNames}]`
    ],
    in: ['src/main/**'],
    message:
      'Kein exportiertes provide… oder init… im Hauptprozess: Die Teile kommen vom Zusammenbau (src/main/app/compose.ts) als Parameter oder aus einer Fabrikfunktion (createX).'
  },
  // `navigator.clipboard` trifft `properties`, `window.navigator.clipboard` der Selektor.
  clipboard: {
    properties: [{ object: 'navigator', property: 'clipboard' }],
    selectors: [
      "MemberExpression[property.name='clipboard'][object.type='MemberExpression'][object.property.name='navigator']"
    ],
    in: ['src/renderer/**'],
    message: 'Die Zwischenablage geht über api.clipboard.'
  },
  componentApi: {
    selectors: [
      "MemberExpression[object.type='MemberExpression'][object.object.name='api']:not([property.name=/^on[A-Z]/]):not([object.property.name='host'])" +
        Object.keys(contract)
          .filter((area) => componentApiNames(area).length > 0)
          .map(
            (area) => `:not([object.property.name='${area}'][property.name=/^(${componentApiNames(area).join('|')})$/])`
          )
          .join('')
    ],
    in: ['src/renderer/src/components/**', 'src/renderer/src/composables/**'],
    message:
      'Eine Komponente und ein Composable ändern nichts am Backend: Was Daten ändert, geht über einen Store (technik/138). Erlaubt sind Einträge, die der Vertrag als lesend markiert (reads: true in src/shared/contract).'
  },
  // Tests der Oberfläche ersetzen `app/api` nicht selbst: Die Vitest-Konfiguration tauscht es gegen die Fake-API, deren
  // Antworten (`answer`) gegen den Vertrag geprüft werden (technik/171).
  fakeApiMock: {
    selectors: [
      "CallExpression[callee.object.name='vi'][callee.property.name=/^(mock|doMock)$/][arguments.0.value=/app.api(\\.ts)?$/]"
    ],
    in: ['src/renderer/**'],
    tests: true,
    message:
      'app/api nicht mit vi.mock ersetzen: Im Test gilt schon die Fake-API (tests/unit/api-module.ts). Antworten mit fakeApi().answer(eintrag, fn), das System mit createFakeApi({ host }).'
  },
  // Feste Inline-Stile setzt kein Skript (codebase-quality/87): Feste Werte gehören in eine Klasse unter styles/. Berechnete
  // Werte, das Leeren (`''`, `null`) und Custom Properties (`--name`) bleiben erlaubt.
  staticStyle: {
    selectors: [
      "AssignmentExpression[left.object.property.name='style'][right.type='Literal'][right.value!='']:not([right.raw='null'])",
      "AssignmentExpression[left.object.property.name='style'][right.type='TemplateLiteral'][right.expressions.length=0]",
      "CallExpression[callee.property.name='setProperty'][arguments.0.value=/^[^-]|^-[^-]/][arguments.1.type=/^(Literal|TemplateLiteral)$/][arguments.1.value!='']:not([arguments.1.expressions.length>0])",
      "CallExpression[callee.property.name='setAttribute'][arguments.0.value='style']"
    ],
    in: ['src/renderer/**'],
    message:
      'Kein fester Inline-Stil aus Skript: Feste Werte gehören in eine Klasse unter src/renderer/src/styles/. Berechnete Werte, das Leeren und Custom Properties sind erlaubt.'
  },
  // Zuhörer an `window`, `document`, `globalThis`, `self` (Tasten auch ohne Objekt) und `setInterval` enden mit dem Besitzer
  // (technik/137, 179); `once: true` gibt sich selbst frei.
  windowEvents: {
    selectors: [
      `CallExpression[callee.type='MemberExpression'][callee.property.name='addEventListener'][callee.object.name=/^(window|document|globalThis|self)$/]:not(:has(Property[key.name='once'][value.value=true]))`,
      `CallExpression[callee.type='Identifier'][callee.name='addEventListener']${windowKeyEvent}`,
      "CallExpression[callee.name='setInterval']",
      "CallExpression[callee.property.name='setInterval']"
    ],
    in: ['src/renderer/**'],
    allowed: [windowKeyFile, domEventFile],
    message:
      'Am Fenster nur über useWindowKey (Tasten: fragt den Stapel der Overlays, technik/137) oder useDomEvent/useInterval (composables/use-dom-event.ts): Sie melden sich mit dem Besitzer ab (technik/179).'
  },
  // Ob ein Dialog offen ist, weiß der Stapel der Overlays, auch solange er nachlädt; das DOM weiß es erst danach (app-rahmen/52).
  dialogQuery: {
    selectors: ['Literal[raw', 'TemplateElement[value.raw'].map((node) => `${node}=/dialog(\\[open\\]|:modal)/]`),
    in: ['src/renderer/**'],
    message: "Offene Dialoge fragt die Oberfläche beim Stapel der Overlays (overlays.has('dialog')), nicht im DOM."
  },
  // Kürzel von Befehlen gehen über useKeys aus dem Register; useWindowKey bleibt den genannten Eingabefeldern.
  ownWindowKeys: {
    selectors: ["CallExpression[callee.name='useWindowKey']"],
    in: ['src/renderer/**'],
    allowed: [commandKeysFile, ...ownWindowKeys],
    message:
      'Kürzel eines Befehls über useKeys (composables/use-keys.ts): Die Taste steht im Register (src/shared/commands.ts). useWindowKey nur in den Eingabefeldern aus ownWindowKeys (eslint.config.js).'
  },
  // Ein Handler in useKeys bekommt nur den Ort der Taste; welche es war, sagt das Register.
  commandKeyRead: {
    selectors: ["CallExpression[callee.name='useKeys'] MemberExpression[property.name=/^(key|code|keyCode)$/]"],
    in: ['src/renderer/**'],
    message:
      'Ein Handler in useKeys prüft die Taste nicht selbst: Sie steht im Register (src/shared/commands.ts), useKeys vergleicht sie mit matchesKeys.'
  },
  // Marken für Pfade aus einem `string` nur an den Rändern (technik/187): in den Adaptern, beim Öffnen der Umgebung
  // (`realpath`) und bei den Ordnern der App, die die Hülle liefert. Gespeicherte und fremde Daten markiert ein Schema
  // (`v.brand`), einen markierten Eintrag verlängert `childEntry`.
  brandFromString: {
    selectors: [
      'CallExpression[callee.name=/^(entryPath|absolutePath)$/]',
      'CallExpression[callee.property.name=/^(entryPath|absolutePath)$/]'
    ],
    allowed: [
      'src/shared/brands.ts',
      'src/main/adapters/**',
      'src/main/environment/open-environment.ts',
      'src/main/host/app-files.ts'
    ],
    message:
      'entryPath() und absolutePath() nur an den Rändern (Adapter, Öffnen der Umgebung, Ordner der App): Gespeicherte und fremde Daten markiert ein Schema mit v.brand, einen markierten Eintrag verlängert childEntry (shared/brands.ts).'
  },
  // Die einzige Datei, die das System liest; das Preload-Skript braucht es sofort, ohne auf den Hauptprozess zu warten.
  platform: {
    properties: [{ object: 'process', property: 'platform' }],
    allowed: [platformChoice, 'src/preload/index.ts'],
    message: 'process.platform steht nur in src/main/adapters/platform/index.ts. Sonst gilt platform.id bzw. api.host.'
  },
  // Die Oberfläche geht nicht am Host vorbei: Alles geht über `api.*`, damit die Hülle austauschbar bleibt. shared
  // läuft auch in der Oberfläche. Globals gelten mit `checkGlobalObject` auch als `window.x`, `globalThis.x`, `self.x`.
  nodeGlobals: {
    globals: nodeGlobalNames,
    in: ['src/shared/**', 'src/renderer/**'],
    message: (name) => `${name} ist ein Node-Global: Die Oberfläche und shared laufen ohne Node (Zugang über api.*).`
  },
  windowLinks: {
    globals: ['open', 'confirm'],
    in: ['src/renderer/**'],
    message: (name) =>
      `${name}() ist window.${name}: Links öffnet api.app.openExternal, Rückfragen zeigt die App selbst (editing.ask).`
  },
  windowDialogs: {
    globals: ['alert', 'prompt', 'print', 'close'],
    in: ['src/renderer/**'],
    message: (name) =>
      `${name}() ist window.${name}: Die Oberfläche öffnet und schließt kein Fenster und zeigt keine Systemdialoge; Rückfragen zeigt die App selbst, den Rest übernimmt api.*.`
  },
  // Der Speicher hängt am Ursprung der Seite und unterscheidet sich je Engine: Der Zustand liegt in den App-Daten (technik/144).
  webviewStorage: {
    globals: ['localStorage', 'sessionStorage', 'indexedDB'],
    in: ['src/renderer/**'],
    message: (name) =>
      `${name} ist der Speicher des Webview: Er hängt am Ursprung der Seite und unterscheidet sich je Engine. Gemerkt wird über api.* (App-Daten im Hauptprozess).`
  },
  minimap: {
    globals: ['minimap'],
    in: ['src/renderer/**'],
    allowed: ['src/renderer/src/app/**'],
    message: 'Nur der API-Zugang in src/renderer/src/app greift auf window.minimap zu.'
  },
  // `v-html` nur für HTML, das maskiert ist, bevor es ins DOM geht (codebase-quality/88, geprüft in
  // tests/unit/renderer/src/preview/untrusted-html.test.ts): Code aus `preview/highlight.ts` (Shiki maskiert den Text),
  // Markdown aus `preview/markdown.ts` (markdown-it mit `html: false`, Links nur ins Netz, keine Bilder, Diagramme von Pele).
  vHtml: {
    rules: { 'vue/no-v-html': 'error' },
    // Wie die übrigen Zeilen der Oberfläche; .vue-Dateien gibt es nur unter src/renderer/src. Die Ausnahme gilt je Datei;
    // wie viele Stellen je Datei, zählt tests/lint/v-html-abgesichert.test.ts.
    in: ['src/renderer/**'],
    allowed: [
      'src/renderer/src/components/preview/FilePreviewCode.vue',
      'src/renderer/src/components/preview/MarkdownView.vue'
    ]
  }
}

/**
 * Aus den Tabellen entstehen Blöcke je Ort, denn Flat Config hält je Datei einen Eintrag einer Regel (der letzte
 * ersetzt, statt zu mischen). Orte sind alle Globs der Tabellen, die genaueren (längerer fester Anfang) zuerst; eine
 * Datei gehört zum ersten passenden, wie bei den Zonen von fallow. Ein Glob umfasst einen Ort, wenn eine Probe passt.
 */
const rows = [...Object.values(allowedModules), ...Object.values(allowedCalls)].map((row) => ({
  ...{ in: ['src/**'], allowed: [], messageIn: {}, paths: [], selectors: [], properties: [], globals: [], rules: {} },
  ...row
}))
const fixed = (glob) => glob.split('*')[0].length
const places = [
  ...new Set(['src/**', ...rows.flatMap((row) => [...row.in, ...row.allowed, ...Object.keys(row.messageIn)])])
]
places.sort((a, b) => fixed(b) - fixed(a) || a.includes('*') - b.includes('*') || b.length - a.length)
const sample = (place) => place.replace(/\*\*$/, 'x/x.ts').replaceAll('*', 'x')
const covers = (globs, place) => globs.some((glob) => matchesGlob(sample(place), glob))
const forbiddenAt = (place, forTests) =>
  rows.filter(
    (row) => (forTests ? row.tests : row.tests !== 'only') && covers(row.in, place) && !covers(row.allowed, place)
  )
const messageAt = (row, place) =>
  Object.entries(row.messageIn).find(([glob]) => covers([glob], place))?.[1] ?? row.message
const patternOf = ({ patterns }) => (Array.isArray(patterns) ? { group: patterns } : patterns)
const sourcesOf = ({ source }) =>
  source ? [`ImportExpression[source.value=/${source}/]`, `TSImportType[source.value=/${source}/]`] : []
function rulesAt(place, forTests) {
  const here = forbiddenAt(place, forTests).map((row) => ({ row, message: messageAt(row, place) }))
  const paths = here
    .flatMap(({ row, message }) => row.paths.map((name) => ({ name, message })))
    .filter((path, index, all) => all.findIndex(({ name }) => name === path.name) === index)
  const patterns = here.filter(({ row }) => row.patterns).map(({ row, message }) => ({ ...patternOf(row), message }))
  const syntax = here.flatMap(({ row, message }) =>
    [...sourcesOf(row), ...row.selectors].map((selector) => ({ selector, message }))
  )
  const properties = here.flatMap(({ row, message }) => row.properties.map((entry) => ({ ...entry, message })))
  const names = here.flatMap(({ row, message }) =>
    row.globals.map((name) => ({ name, message: typeof message === 'function' ? message(name) : message }))
  )
  return {
    ...Object.assign({}, ...here.map(({ row }) => row.rules)),
    ...(paths.length + patterns.length > 0 && { 'no-restricted-imports': ['error', { paths, patterns }] }),
    ...(syntax.length > 0 && { 'no-restricted-syntax': ['error', ...syntax] }),
    ...(properties.length > 0 && { 'no-restricted-properties': ['error', ...properties] }),
    ...(names.length > 0 && { 'no-restricted-globals': ['error', { checkGlobalObject: true, globals: names }] })
  }
}
const sourceFiles = (glob) => (glob.endsWith('/**') ? `${glob}/*.{ts,vue}` : glob)
/** Je Ort ein Block für den Quelltext und einer für seine Tests (gespiegelt oder `*.test.ts` am Ort). */
const placeBlocks = places.flatMap((place, index) => {
  const earlier = places.slice(0, index)
  return [
    { files: [sourceFiles(place)], ignores: [...earlier, ...tests], rules: rulesAt(place, false) },
    {
      files: [mirror(sourceFiles(place)), [sourceFiles(place), '**/*.test.ts']],
      ignores: [...earlier, ...earlier.map(mirror)],
      rules: rulesAt(place, true)
    }
  ]
})

/** Node-Globals, die die Oberfläche nicht kennt; `globals.browser` kennt dieselben Namen nur teils. */
const nodeOnlyGlobals = Object.fromEntries(
  Object.keys(globals.node)
    .filter((name) => !(name in globals.browser))
    .map((name) => [name, 'off'])
)

const testPatterns = rows
  .filter((row) => row.tests === 'only')
  .map((row) => ({ ...patternOf(row), message: row.message }))
const harnessRestriction = {
  group: ['**/harness.mjs'],
  importNames: ['evaluateMain', 'nextWindow', 'windowIdOf', 'cdp'],
  message:
    'Ein E2E-Fall greift nicht in den Hauptprozess: Das tut der Treiber (tests/e2e/support/driver.mjs, technik/83, 106).'
}
const blankMessage = 'Links öffnen über api.app.openExternal({ url }), nicht über target="_blank" (app-rahmen/33).'
const blankTarget = { key: 'target', value: '_blank', message: blankMessage }
/** Ein führender Unterstrich markiert absichtlich ungenutzte Namen. */
const underscore = { argsIgnorePattern: '^_', varsIgnorePattern: '^_', destructuredArrayIgnorePattern: '^_' }

export default tseslint.config(
  {
    ignores: 'out out-e2e out-e2e-real dist release artifacts coverage .scratch .claude/worktrees'
      .split(' ')
      .map((folder) => `${folder}/**`)
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...vue.configs['flat/essential'],
  { files: ['**/*.vue'], languageOptions: { parserOptions: { parser: tseslint.parser } } },
  {
    // Typbasierte Regeln für Quelltext und Tests (codebase-quality/65, 76): vergessene Promises, Promises, wo keins erwartet
    // wird, `switch` ohne alle Fälle. oxlint kann sie nur mit oxlint-tsgolint. projectService findet das Projekt jeder
    // Datei über tsconfig.json; eine Datei, die keins kennt, ist ein Fehler beim Lesen (tests/lint/ohne-typen.ts).
    files: ['src/**/*.{ts,vue}', 'tests/**/*.ts'],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname, extraFileExtensions: ['.vue'] }
    },
    rules: {
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-misused-promises': 'error',
      '@typescript-eslint/switch-exhaustiveness-check': 'error'
    }
  },
  // Zeilen je Datei ohne Leer- und Kommentarzeilen (codebase-quality/85): ein Fehler, seit keine Datei mehr darüber liegt.
  ...[
    ['src/**/*.{ts,vue}', 400],
    ['tests/**/*.{ts,mjs,cjs}', 450]
  ].map(([files, max]) => ({
    files: [files],
    rules: { 'max-lines': ['error', { max, skipBlankLines: true, skipComments: true }] }
  })),
  { languageOptions: { globals: globals.node }, rules: { '@typescript-eslint/no-unused-vars': ['error', underscore] } },
  {
    files: ['**/*.cjs'],
    languageOptions: { sourceType: 'commonjs' },
    rules: { '@typescript-eslint/no-require-imports': 'off' }
  },
  // Playwright-Tests; die Rückrufe von inPage laufen in der Seite.
  { files: ['tests/e2e/**/*.mjs'], languageOptions: { globals: globals.browser } },
  // Zeilen mit `tests: 'only'` für Testhilfen, tests/lint und E2E; die Spiegel unter tests/unit: Blöcke je Ort.
  { files: ['tests/**/*.{ts,mjs,cjs}'], rules: { 'no-restricted-imports': ['error', { patterns: testPatterns }] } },
  {
    // Die E2E-Fälle greifen nicht selbst in den Hauptprozess, sondern rufen den Treiber (`host.*`, technik/83, 106).
    // Die Namen des Geschirrs, die nur er braucht, und ein Namespace-Import des Geschirrs sind dort verboten.
    files: ['tests/e2e/**/*.e2e.mjs'],
    rules: { 'no-restricted-imports': ['error', { patterns: [harnessRestriction, ...testPatterns] }] }
  },
  {
    files: ['src/renderer/**', mirror('src/renderer/**')],
    languageOptions: { globals: { ...globals.browser, __MINIMAP_E2E__: 'readonly' } }
  },
  // Die Oberfläche (ohne Tests) kennt die Node-Globals nicht.
  { files: ['src/renderer/**/*.{ts,vue}'], ignores: tests, languageOptions: { globals: nodeOnlyGlobals } },
  // `no-restricted-imports`, `-syntax`, `-properties` und `-globals` aus allowedModules und allowedCalls, je Ort ein Block.
  ...placeBlocks,
  // Links in Vorlagen öffnen über api.app.openExternal: Der Hauptprozess erlaubt kein Fenster der App (app-rahmen/33).
  { files: ['src/renderer/**/*.vue'], rules: { 'vue/no-restricted-static-attribute': ['error', blankTarget] } },
  // Muss zuletzt stehen: Schaltet ab, was oxlint schon prüft. withNursery, weil oxlint
  // no-useless-assignment als „nursery“ führt; ohne die Option liefe die Regel in beiden.
  ...oxlint.buildFromOxlintConfigFile(resolve(import.meta.dirname, '.oxlintrc.json'), { withNursery: true })
)
