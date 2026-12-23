// Der Kern-Workflow kennt die Inbox nicht (erweiterungen/27, Kriterium 1): Unter src/main/workflow/,
// src/shared/workflow/, src/renderer/src/components/workflow/ und im Store review-chat importiert keine Datei aus
// der Inbox (`agent-inbox`, `stores/inbox`, `plugins/inbox`) und keine liest ihre Kanäle (`api.inbox`) oder ihren
// Katalog (`t.inbox`, `t.value.inbox`, `m().inbox`, `messages().inbox`). Die Gespräche der Prüfung kommen über die
// Fähigkeit `review-threads`. Jeder Import (statisch, Seiteneffekt, dynamisch) wird relativ zur Datei zum Pfad
// aufgelöst, damit auch `from './inbox'` neben dem Store der Inbox anschlägt.
import { posix } from 'node:path'
import { describe, expect, it } from 'vitest'
import { sources } from './quellen'

const scope = [
  /^src\/main\/workflow\//,
  /^src\/shared\/workflow\//,
  /^src\/renderer\/src\/components\/workflow\//,
  /^src\/renderer\/src\/stores\/review-chat\.ts$/
]

/** Pfade, die eine Datei des Workflows nicht importiert, nach dem Auflösen. */
const paths: readonly { readonly name: string; readonly pattern: RegExp }[] = [
  { name: 'Import aus agent-inbox', pattern: /(?:^|\/)agent-inbox(?:\/|$)/ },
  { name: 'Import des Stores der Inbox', pattern: /(?:^|\/)stores\/inbox(?:-[\w-]+)?(?:\.ts)?$/ },
  { name: 'Import des Teils der Inbox', pattern: /(?:^|\/)plugins\/inbox(?:\/|\.ts$|$)/ }
]

/** Texte, die eine Datei des Workflows nicht enthält. */
const texts: readonly { readonly name: string; readonly pattern: RegExp }[] = [
  { name: 'Kanal der Inbox', pattern: /\bapi\.inbox\b/ },
  { name: 'Katalog der Inbox', pattern: /(?:\bt|\bm\(\)|\bmessages\(\))(?:\.value)?\.inbox\w*\b/ }
]

const specifiers = /(?:\bfrom\s+|\bimport\s*\(\s*|\bimport\s+)['"]([^'"]+)['"]/g

/** Die Ziele aller Importe der Datei, relative Angaben zum Pfad ab der Wurzel aufgelöst. */
function targets(file: string, text: string): string[] {
  return [...text.matchAll(specifiers)].map(([, spec = '']) =>
    spec.startsWith('.') ? posix.join(posix.dirname(file), spec) : spec
  )
}

/** Je Regel, die der Text bricht, ihr Name. */
function broken(file: string, text: string): string[] {
  const found = targets(file, text)
  return [
    ...paths.filter(({ pattern }) => found.some((path) => pattern.test(path))),
    ...texts.filter(({ pattern }) => pattern.test(text))
  ].map(({ name }) => name)
}

const store = 'src/renderer/src/stores/review-chat.ts'
const component = 'src/renderer/src/components/workflow/ReviewChat.vue'
const main = 'src/main/workflow/return-sources.ts'

describe('Workflow ohne Inbox (erweiterungen/27)', () => {
  it('keine Datei des Workflows nennt die Inbox', () => {
    const files = sources.filter(({ file }) => scope.some((path) => path.test(file)))
    expect(files.length).toBeGreaterThan(50)
    const found = files.flatMap(({ file, text }) => broken(file, text).map((rule) => `${file}: ${rule}`))
    expect(found).toEqual([])
  })

  it.each([
    [main, "import { openQuestions } from '../../shared/agent-inbox/questions'", 'Import aus agent-inbox'],
    [main, "import type { InboxMessage } from '../agent-inbox/model'", 'Import aus agent-inbox'],
    [component, "import { useInboxStore } from '../../stores/inbox'", 'Import des Stores der Inbox'],
    [component, "import { useInboxDelivery } from '../../stores/inbox-delivery'", 'Import des Stores der Inbox'],
    [store, "import { useInboxStore } from './inbox'", 'Import des Stores der Inbox'],
    [store, "import { useInboxView } from './inbox-view.ts'", 'Import des Stores der Inbox'],
    [component, "import { inboxRenderer } from '../../plugins/inbox'", 'Import des Teils der Inbox'],
    [main, "import { inboxMain } from '../ipc/plugins/inbox/index'", 'Import des Teils der Inbox'],
    [main, "const model = await import('../agent-inbox/model')", 'Import aus agent-inbox'],
    [
      component,
      "const Marks = defineAsyncComponent(() => import('../agent-inbox/InboxAgentMark.vue'))",
      'Import aus agent-inbox'
    ],
    [main, "import '../agent-inbox/setup'", 'Import aus agent-inbox'],
    [main, 'const reply = await api.inbox.askReview(question)', 'Kanal der Inbox'],
    [component, '{{ t.inbox.owner }}', 'Katalog der Inbox'],
    [component, 'const words = computed(() => t.value.inboxAlerts)', 'Katalog der Inbox'],
    [store, 'const owner = m().inbox.owner', 'Katalog der Inbox'],
    [main, 'const words = messages().inbox.reviewChat', 'Katalog der Inbox']
  ])('Probe schlägt an in %s: %s', (file, text, rule) => {
    expect(broken(file, text)).toEqual([rule])
  })

  it('lässt das Modell und die Fähigkeit des Workflows durch', () => {
    expect(broken(main, "import { openQuestions } from '../../shared/workflow/review-thread'")).toEqual([])
    expect(broken(store, "import { useCapabilitiesStore } from './capabilities'")).toEqual([])
    expect(broken(store, "capabilities.get('review-threads')?.recipients({})")).toEqual([])
    expect(broken(component, '{{ t.workflow.reviewChat.recipient }}')).toEqual([])
    expect(broken(component, "import ReviewChatMessage from './ReviewChatMessage.vue'")).toEqual([])
  })
})
