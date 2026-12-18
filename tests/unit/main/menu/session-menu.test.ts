/** Das Rechtsklick-Menü einer Kachel als Daten, ohne Electron (architecture/93). */
import { describe, expect, it, vi } from 'vitest'
import { sessions } from '@src/shared/contract/sessions'
import type { SessionMenuEntry } from '@src/shared/session'
import { sessionMenuEntries, showSessionMenu } from '@src/main/menu/session-menu'
import type { MenuHost } from '@src/main/ports/menu-host'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { sid } from '@tests/fakes/session-id'
import { fakePage } from '@tests/fakes/connection'

const entries: SessionMenuEntry[] = [
  { action: 'session-rename', label: 'Umbenennen', enabled: true },
  { action: 'session-stop', label: 'Beenden', enabled: false }
]

/** Eine Seite, die mitschreibt, was sie bekommt. */
function page(destroyed = false) {
  return { ...fakePage(3), send: vi.fn(), isClosed: () => destroyed, isCrashed: () => false, isLoading: () => false }
}

/** Ein Menü, das die Wahl `choice` meldet und sich die Einträge merkt. */
function menus(choice: string | undefined) {
  const popup = vi.fn(async () => choice)
  return { popup: popup as unknown as MenuHost['popup'], shown: popup }
}

describe('Menü einer Kachel', () => {
  it('sind Daten: die Aktion als Kennung, Titel und ob wählbar', () => {
    expect(sessionMenuEntries(entries)).toEqual([
      { id: 'session-rename', label: 'Umbenennen', enabled: true },
      { id: 'session-stop', label: 'Beenden', enabled: false }
    ])
  })

  it('zeigt die Einträge an der Seite und schickt die Wahl mit der Session zurück', async () => {
    const shown = page()
    const host = menus('session-rename')
    await showSessionMenu(host, sid('s1'), entries, shown as Page, { alive: true })
    expect(host.shown).toHaveBeenCalledWith(shown, sessionMenuEntries(entries))
    expect(shown.send).toHaveBeenCalledExactlyOnceWith(sessions.menuChosen.channel, {
      sessionId: 's1',
      action: 'session-rename'
    })
  })

  it('schickt nichts ohne Wahl, und nichts an eine Seite, die inzwischen zu ist', async () => {
    const quiet = page()
    await showSessionMenu(menus(undefined), sid('s1'), entries, quiet as Page, { alive: true })
    expect(quiet.send).not.toHaveBeenCalled()

    const gone = page(true)
    const host = menus('session-rename')
    await showSessionMenu(host, sid('s1'), entries, gone as Page, { alive: true })
    expect(host.shown).not.toHaveBeenCalled()
    expect(gone.send).not.toHaveBeenCalled()
  })
})
