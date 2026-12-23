import { describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { de } from '@src/shared/i18n/de'
import { buildAnnouncement } from '@src/renderer/src/sessions/build-announcement'
import { announce, liveText } from '@src/renderer/src/composables/use-announcer'
import { attachBuild, fail, finish, reach, startBuild } from '@src/renderer/src/sessions/start-steps'

describe('Ansagen eines Aufbaus (T17)', () => {
  it('sagt jeden Schritt einmal an, nicht bei jeder Änderung', () => {
    const begun = startBuild(0)
    expect(buildAnnouncement(undefined, begun, de)).toBe('Startordner wird geprüft …')
    expect(buildAnnouncement(begun, { ...begun, typed: 'h' }, de)).toBeUndefined()
    expect(buildAnnouncement(begun, reach(begun, 'started', 1), de)).toBe('Session wird gestartet …')
  })

  it('sagt den Abschluss einmal an', () => {
    const attaching = attachBuild(0)
    const done = finish(attaching, 1)
    expect(buildAnnouncement(attaching, done, de)).toBe('Session bereit')
    expect(buildAnnouncement(done, done, de)).toBeUndefined()
    // Eine Session, die schon lief: nichts.
    expect(buildAnnouncement(undefined, done, de)).toBeUndefined()
  })

  it('sagt einen Fehler mit seinem Schritt genau einmal an', () => {
    const begun = startBuild(0)
    const failed = fail(begun, 'Kein Ordner.', 1)
    expect(buildAnnouncement(begun, failed, de)).toBe('Startordner konnte nicht geprüft werden: Kein Ordner.')
    expect(buildAnnouncement(failed, { ...failed }, de)).toBeUndefined()
  })

  it('liest denselben Text ein zweites Mal vor', async () => {
    announce('Session bereit')
    expect(liveText.value).toBe('Session bereit')
    announce('Session bereit')
    expect(liveText.value).toBe('')
    await nextTick()
    expect(liveText.value).toBe('Session bereit')
    announce(undefined)
    expect(liveText.value).toBe('Session bereit')
  })
})
