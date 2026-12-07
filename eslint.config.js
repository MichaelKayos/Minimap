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
]

const mainTypes = ['main-app', 'main-ipc', 'ports', 'adapters', 'feature', 'main']

/** Spätere Regeln gewinnen (siehe Doku von boundaries/dependencies). */
const policies = [
  {
    from: { element: { type: 'shared' } },
    disallow: { to: { element: { type: [...mainTypes, 'preload', 'renderer'] } } },
    message: 'shared importiert nichts aus main, preload oder renderer.'
  },
  {
    from: { element: { type: ['renderer', 'preload'] } },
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
    message: 'shared und ports importieren keine Node-Module ({{ to.module.source }}): shared läuft auch in der Oberfläche.'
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
  {
    from: { element: { type: 'adapters' } },
    disallow: { to: { element: { type: ['feature', 'main-app', 'main-ipc', 'main'] } } },
    message: 'Adapter importieren nur ports und shared.'
  },
  {
    from: { element: { type: 'ports' } },
    disallow: { to: { element: { type: ['feature', 'adapters', 'main-app', 'main-ipc', 'main'] } } },
    message: 'Ports importieren nur shared.'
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

export default tseslint.config(
  {
    ignores: ['out/**', 'out-e2e/**', 'out-e2e-real/**', 'dist/**', 'release/**', 'artifacts/**', 'coverage/**', '.scratch/**', '.claude/worktrees/**']
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...vue.configs['flat/essential'],
  {
    files: ['**/*.vue'],
    languageOptions: { parserOptions: { parser: tseslint.parser } }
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
    // Mocha-Tests; die Rückrufe von browser.execute laufen in der Seite.
    files: ['tests/e2e/**/*.mjs'],
    languageOptions: { globals: { ...globals.mocha, ...globals.browser } }
  },
  {
    files: ['src/renderer/**'],
    languageOptions: { globals: { ...globals.browser, __MINIMAP_E2E__: 'readonly' } }
  },
  {
    files: ['src/**/*.{ts,vue}'],
    plugins: { boundaries },
    settings: {
      'boundaries/root-path': resolve(import.meta.dirname),
      'boundaries/elements': elements,
      'boundaries/legacy-templates': false,
      'import/resolver': { typescript: { project: ['tsconfig.node.json', 'tsconfig.web.json'], noWarnOnMultipleProjects: true } }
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
      'no-restricted-properties': [
        'error',
        {
          object: 'process',
          property: 'platform',
          message: 'process.platform steht nur in src/main/adapters/platform/index.ts. Sonst gilt platform.id bzw. api.host.'
        }
      ]
    }
  },
  // Je Datei gilt nur ein Eintrag für no-restricted-imports; darum drei Blöcke.
  {
    files: ['src/**/*.{ts,vue}'],
    ignores: ['src/main/adapters/claude-data/**', 'src/main/adapters/platform/**', 'src/main/app/**'],
    rules: {
      'no-restricted-imports': ['error', {
        paths: [claudeDataRestrictions.sdk],
        patterns: [claudeDataRestrictions.files, platformObjectRestriction]
      }]
    }
  },
  {
    files: ['src/main/app/**/*.ts', 'src/main/adapters/platform/**/*.ts'],
    rules: {
      'no-restricted-imports': ['error', { paths: [claudeDataRestrictions.sdk], patterns: [claudeDataRestrictions.files] }]
    }
  },
  {
    files: ['src/main/adapters/claude-data/**/*.ts'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [platformObjectRestriction] }]
    }
  },
  {
    // Nur der Zusammenbau und die IPC-Schicht nehmen Anfragen der Oberfläche an.
    files: ['src/**/*.{ts,vue}'],
    ignores: ['src/main/app/**', 'src/main/ipc/**', ...tests],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: "ImportDeclaration[source.value='electron'] ImportSpecifier[imported.name='ipcMain']",
          message: 'ipcMain steht nur in src/main/app und src/main/ipc.'
        },
        {
          selector: "MemberExpression[property.name='ipcMain']",
          message: 'ipcMain steht nur in src/main/app und src/main/ipc.'
        }
      ]
    }
  },
  {
    files: ['src/renderer/**/*.{ts,vue}'],
    ignores: ['src/renderer/src/app/**', ...tests],
    rules: {
      'no-restricted-properties': [
        'error',
        { object: 'window', property: 'minimap', message: 'Nur der API-Zugang in src/renderer/src/app greift auf window.minimap zu.' }
      ]
    }
  },
  // Muss zuletzt stehen: Schaltet ab, was oxlint schon prüft. withNursery, weil oxlint
  // no-useless-assignment als „nursery“ führt; ohne die Option liefe die Regel in beiden.
  ...oxlint.buildFromOxlintConfigFile(resolve(import.meta.dirname, '.oxlintrc.json'), { withNursery: true })
)
