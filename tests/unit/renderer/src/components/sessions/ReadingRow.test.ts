import { afterEach, describe, expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import ReadingRow from '@src/renderer/src/components/sessions/ReadingRow.vue'
import ReadingLine from '@src/renderer/src/components/sessions/ReadingLine.vue'
import source from '@src/renderer/src/components/sessions/ReadingLine.vue?raw'
import { applyScopedStyle } from '../scoped-style.testutil'

const cleanups: (() => void)[] = []
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup()
})

/** Der Stil der Nachricht im Dokument, als Klartext (`html` fehlt) oder als dargestelltes Markdown. */
function bodyStyle(role: 'user' | 'assistant', html?: string) {
  cleanups.push(applyScopedStyle(ReadingLine, source))
  const { wrapper } = mountWithApp(ReadingRow, {
    props: {
      row: { kind: 'message', entry: { kind: 'message', role, text: 'Hallo' }, key: 0 },
      rendered: new Map(html ? [['Hallo', html]] : [])
    },
    attach: true
  })
  cleanups.push(() => wrapper.unmount())
  const body = wrapper.get('.message-body').element
  return { body: getComputedStyle(body), first: body.firstElementChild && getComputedStyle(body.firstElementChild) }
}

describe('ReadingRow', () => {
  it('gibt deinen Nachrichten eine Fläche, als Klartext wie als dargestelltes Markdown', () => {
    for (const html of [undefined, '<p>Hallo</p>']) {
      expect(bodyStyle('user', html).body.padding, html ?? 'Klartext').toBe('8px 12px')
    }
  })

  it('lässt Antworten ohne Fläche', () => {
    expect(bodyStyle('assistant', '<p>Hallo</p>').body.padding).not.toBe('8px 12px')
  })

  it('beginnt dargestelltes Markdown ohne Abstand, auf einer Linie mit dem Autor', () => {
    expect(bodyStyle('assistant', '<p>Hallo</p>').first?.marginTop).toBe('0px')
  })
})
