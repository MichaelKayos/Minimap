/**
 * Eingriffe aus dem Haupt-Teil einer Kern-Erweiterung (architecture/136): `scope.workflows.intercept` meldet nur Ebenen
 * an, die die Daten unter `intercepts` erklären, an ihrem Platz in der Liste; die Anmeldung endet mit dem Bereich.
 */
import { describe, expect, expectTypeOf, it, vi } from 'vitest'
import { defineMainPlugin, mainPluginStarter, type PluginScope } from '@src/main/ipc/plugins/define'
import { createInterceptors } from '@src/main/workflows'
import type { TaskStep } from '@src/shared/extension-api/intercept'
import { definePlugin } from '@src/shared/plugins/define'
import type { AppRouter } from '@src/main/ipc/sender'

const log = { error: vi.fn() }
const router = {} as AppRouter

const plain = { contract: {}, messages: { de: {}, en: {} }, settings: {}, menuCommands: {}, pages: {} }
const guard = definePlugin({ ...plain, id: 'guard', intercepts: { task: { reasons: ['locked', 'late'] } } })
const _quiet = definePlugin({ ...plain, id: 'quiet' })

const step: TaskStep = {
  level: 'task',
  environment: '/a',
  workflow: 'w',
  version: '1',
  run: 'r',
  task: 't',
  kind: 'prompt',
  fields: {}
}

describe('scope.workflows.intercept', () => {
  it('meldet eine erklärte Ebene an; abgeschaltet ist der Eingreifer weg', async () => {
    const interceptors = createInterceptors()
    const part = defineMainPlugin(guard, {
      provides: (scope) => {
        scope.workflows.intercept('task', (seen) => (seen.task === 't' ? { reject: 'locked' } : { allow: true }))
      },
      routes: () => ({})
    })
    const starter = mainPluginStarter([part], router, {}, log, { interceptors })
    const started = starter.start('guard')
    const [entry] = interceptors.list('task')
    expect(entry).toMatchObject({ id: 'guard', level: 'task', reasons: ['locked', 'late'] })
    await expect(entry?.handle(step)).resolves.toEqual({ answer: { reject: 'locked' } })
    if (started?.ok) started.scope.dispose()
    expect(interceptors.list('task')).toEqual([])
  })

  it('nur erklärte Ebenen und Gründe: alles andere scheitert beim Übersetzen', () => {
    expectTypeOf<Parameters<PluginScope<typeof guard>['workflows']['intercept']>[0]>().toEqualTypeOf<'task'>()
    expectTypeOf<Parameters<PluginScope<typeof _quiet>['workflows']['intercept']>[0]>().toEqualTypeOf<never>()
    const part = defineMainPlugin(guard, {
      provides: (scope) => {
        // @ts-expect-error: `run` ist nicht unter `intercepts` erklärt.
        scope.workflows.intercept('run', () => ({ allow: true }))
        // @ts-expect-error: `other` ist kein erklärter Grund.
        scope.workflows.intercept('task', () => ({ reject: 'other' }))
      },
      routes: () => ({})
    })
    const interceptors = createInterceptors()
    mainPluginStarter([part], router, {}, log, { interceptors }).start('guard')
    // Zur Laufzeit meldet eine nicht erklärte Ebene nichts an.
    expect(interceptors.list('run')).toEqual([])
  })

  it('ein Wurf des Handlers ist ein Absturz, keine Ausnahme im Kern', async () => {
    const interceptors = createInterceptors()
    const part = defineMainPlugin(guard, {
      provides: (scope) => {
        scope.workflows.intercept('task', () => {
          throw new Error('kaputt')
        })
      },
      routes: () => ({})
    })
    mainPluginStarter([part], router, {}, log, { interceptors }).start('guard')
    await expect(interceptors.list('task')[0]?.handle(step)).resolves.toEqual({ failure: 'crash' })
  })

  it('in der Folge der Liste, nicht der Anmeldung', () => {
    const interceptors = createInterceptors()
    const second = definePlugin({ ...plain, id: 'second', intercepts: { task: { reasons: [] } } })
    const parts = [guard, second].map((plugin) =>
      defineMainPlugin(plugin, {
        provides: (scope) => void scope.workflows.intercept('task', () => ({ allow: true })),
        routes: () => ({})
      })
    )
    const starter = mainPluginStarter(parts, router, {}, log, { interceptors })
    starter.start('second')
    starter.start('guard')
    expect(interceptors.list('task').map((entry) => entry.id)).toEqual(['guard', 'second'])
  })
})
