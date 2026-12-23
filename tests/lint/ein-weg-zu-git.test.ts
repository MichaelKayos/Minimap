// Ein Weg zu Git in der Oberfläche (architecture/134, Plan E6): Die Komponenten der Git-Leiste
// (`components/git-bar/`) kennen nur der Renderer-Teil der Erweiterung Git (`plugins/git/`), die Leiste selbst und
// ihre Stores (`stores/git-*`). Alle anderen lesen Git über `api.git*` und diese Stores; was sie aus Git zeigen
// (Felder, Änderungen eines Tickets), meldet die Erweiterung als `panes` an.
import { describe, expect, it } from 'vitest'
import { posix } from 'node:path'
import { rendererSources, sources } from './quellen'

// Nur die zwei Einstiege binden Git. Die Liste nennt ausschließlich den Typ des gebundenen Teils.
const plugins = 'src/main/ipc/plugins/'
const entries = new Map([
  [plugins + 'git-assembly.ts', ['git', 'git/service']],
  [plugins + 'git-inbox.ts', ['git/standalone-inbox']],
  [plugins + 'index.ts', ['git']]
])

function privateGitImports(file: string, text: string) {
  if (file.startsWith(plugins + 'git/')) return []
  return importsOf(text).filter((source) => {
    const path = source.startsWith('.') ? posix.join(posix.dirname(file), source) : source.replace(/^@src\//, 'src/')
    const target = path.replace(/\.ts$/, '')
    if (target !== plugins + 'git' && !target.startsWith(plugins + 'git/')) return false
    return !entries.get(file)?.includes(target.slice(plugins.length))
  })
}

it('nur die Git-Einstiege und die Liste kennen das Innere der Erweiterung', () => {
  const found = sources
    .filter(({ file }) => file.startsWith('src/main/'))
    .flatMap(({ file, text }) => privateGitImports(file, text).map((path) => file + ' → ' + path))
  expect(found).toEqual([])
})

it('erkennt den Umweg über ein Sammelmodul und den Typimport', () => {
  expect(
    privateGitImports(
      'src/main/app/probe.ts',
      "import { createGit as connect } from '@src/main/ipc/plugins/git/service'"
    )
  ).toEqual(['@src/main/ipc/plugins/git/service'])
  expect(privateGitImports('src/main/app/probe.ts', "import {assembleGit} from '../ipc/plugins/git-assembly'")).toEqual(
    []
  )
  expect(privateGitImports(plugins + 'probe.ts', "export * from './git/service'")).toEqual(['./git/service'])
  expect(privateGitImports('src/main/app/probe.ts', "import type {X} from '../ipc/plugins/git/service'")).toEqual([
    '../ipc/plugins/git/service'
  ])
})

const RENDERER = 'src/renderer/src/'
/** Wo die Komponenten der Git-Leiste importiert werden dürfen. */
const owners = ['plugins/git/', 'components/git-bar/', 'stores/git-']

/** Die Importe eines Quelltexts, statisch und dynamisch. */
function importsOf(text: string): string[] {
  return [...text.matchAll(/(?:from\s+|import\s*\(\s*|import\s+)['"]([^'"]+)['"]/g)].map((match) => match[1]!)
}

/** Der Pfad unter `src/renderer/src/`, den ein relativer Import von `file` aus nennt; sonst `undefined`. */
function targetOf(file: string, specifier: string): string | undefined {
  if (!specifier.startsWith('.')) return undefined
  const parts = file.slice(RENDERER.length).split('/').slice(0, -1)
  for (const step of specifier.split('/')) {
    if (step === '..') parts.pop()
    else if (step !== '.') parts.push(step)
  }
  return parts.join('/')
}

/** Die Importe von `file`, die eine Komponente der Git-Leiste von außerhalb der Erweiterung Git holen. */
function gitBarImports(file: string, text: string): string[] {
  const local = file.slice(RENDERER.length)
  if (owners.some((owner) => local.startsWith(owner))) return []
  return importsOf(text).filter((specifier) => targetOf(file, specifier)?.startsWith('components/git-bar/'))
}

describe('Ein Weg zu Git in der Oberfläche (architecture/134)', () => {
  it.each([
    [
      'ein Feld des Rahmens',
      'src/renderer/src/components/frame/LayoutPane.vue',
      "import X from '../git-bar/GitDiffPane.vue'"
    ],
    [
      'die Prüfung eines Tickets',
      'src/renderer/src/components/workflow/TicketReview.vue',
      "import TicketChanges from '../git-bar/TicketChanges.vue'"
    ],
    [
      'ein dynamischer Import',
      'src/renderer/src/components/frame/LayoutPane.vue',
      "const A = defineAsyncComponent(() => import('../git-bar/WorktreeReview.vue'))"
    ],
    ['ein Composable', 'src/renderer/src/composables/probe.ts', "import { x } from '../components/git-bar/probe'"],
    [
      'ein anderer Renderer-Teil',
      'src/renderer/src/plugins/inbox/index.ts',
      "import X from '../../components/git-bar/GitBar.vue'"
    ]
  ])('meldet %s, das eine Komponente der Git-Leiste importiert', (_, file, text) => {
    expect(gitBarImports(file, text)).toHaveLength(1)
  })

  it.each([
    [
      'der Renderer-Teil von Git',
      'src/renderer/src/plugins/git/index.ts',
      "import X from '../../components/git-bar/GitBar.vue'"
    ],
    [
      'die Leiste selbst',
      'src/renderer/src/components/git-bar/TicketChanges.vue',
      "import X from './WorktreeReview.vue'"
    ],
    ['ein Store von Git', 'src/renderer/src/stores/git-bar.ts', "import { x } from '../components/git-bar/probe'"],
    [
      'ein Store von Git von außen',
      'src/renderer/src/components/frame/Probe.vue',
      "import { useGitBarStore } from '../../stores/git-bar'"
    ],
    [
      'die Logik der Prüfung',
      'src/renderer/src/components/workflow/Probe.vue',
      "import { reviewFiles } from '../../git-bar/review-files'"
    ]
  ])('lässt %s durch', (_, file, text) => {
    expect(gitBarImports(file, text)).toEqual([])
  })

  it('findet keinen solchen Import in src/renderer', () => {
    const found = rendererSources.flatMap(({ file, text }) =>
      gitBarImports(file, text).map((specifier) => `${file}: ${specifier}`)
    )
    expect(found).toEqual([])
  })
})
