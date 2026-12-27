/**
 * Der Tray der App mit `Tray` von Electron (Port `AppTray`, ADR 0025,
 * app-rahmen/78). Unter Windows und macOS zeigt der Linksklick das letzte
 * Fenster und der Rechtsklick das Menü. Unter Linux kommen Klicks nicht überall
 * an (AppIndicator); dort hängt das Menü fest am Symbol.
 */
import { dialog, Menu, nativeImage, Tray, type MenuItemConstructorOptions } from 'electron'
import { messages } from '../../../shared/i18n/current'
import type { AppTray, AppTrayActions, AppTraySection, AppTraySymbol, AppTrayState } from '../../ports/app-tray'
import type { PlatformId } from '../../ports/host-platform'

/**
 * Ein Rahmen mit einer kleinen Karte unten rechts, in BGRA und nur in Grau. Das
 * Symbol bleibt auch im Paket unabhängig von Entwicklungspfaden. Unter macOS
 * schwarz als Vorlage, die Menüleiste färbt sie selbst.
 */
function symbol(system: PlatformId) {
  const template = system === 'darwin'
  const [edge, fill] = template ? [0xff000000, 0] : [0xff303030, 0xffdedede]
  const pixels = Buffer.alloc(32 * 32 * 4)
  for (let y = 5; y < 27; y++) {
    for (let x = 2; x < 30; x++) {
      const frame = x < 5 || x > 26 || y < 8 || y > 23
      const map = x > 15 && x < 24 && y > 14 && y < 21
      pixels.writeUInt32LE(frame || map ? edge : fill, (y * 32 + x) * 4)
    }
  }
  const image = nativeImage.createFromBitmap(pixels, { width: 32, height: 32 }).resize({ width: 16, height: 16 })
  if (template) image.setTemplateImage(true)
  return image
}

async function confirmAction(action: NonNullable<AppTraySection['action']>) {
  const answer = await dialog.showMessageBox({
    type: 'warning',
    message: action.confirm.message,
    buttons: [action.confirm.cancel, action.confirm.confirm],
    defaultId: 0,
    cancelId: 0
  })
  if (answer.response === 1 && !(await action.run())) dialog.showErrorBox(action.failure.title, action.failure.message)
}

/** Der Abschnitt einer Erweiterung (erweiterungen/05; die Inbox im Hintergrund): Zustand und Eintrag mit Rückfrage. */
function sectionItems({ status, action }: AppTraySection): MenuItemConstructorOptions[] {
  const fail = () => action && dialog.showErrorBox(action.failure.title, action.failure.message)
  return [
    { label: status, enabled: false },
    ...(action ? [{ label: action.label, click: () => void confirmAction(action).catch(fail) }] : []),
    { type: 'separator' }
  ]
}

/**
 * Das Menü nach ADR 0025: je offenem Ordner „Zeigen“, der Autopilot als Wort, die Abschnitte der Erweiterungen
 * (die Inbox), „Beenden“.
 * Ohne Ordner „Minimap öffnen“ (zeigt das zuletzt benutzte Fenster): Unter Linux kommt der
 * Linksklick nicht überall an, ein verborgenes Fenster bliebe sonst unerreichbar (app-rahmen/79).
 */
function items(state: AppTrayState, actions: AppTrayActions): MenuItemConstructorOptions[] {
  const t = messages().menu.tray
  const folders = state.folders.map(({ page, name }) => ({ label: t.show(name), click: () => actions.show(page) }))
  return [
    ...(folders.length ? folders : [{ label: t.open, click: actions.showLast }]),
    { type: 'separator' },
    { label: t.autopilot(messages().autopilot[state.autopilot]), enabled: false },
    { type: 'separator' },
    ...state.sections.flatMap(sectionItems),
    { label: t.quit, click: actions.quit }
  ]
}

/**
 * `statusArea`: unter Linux die Frage, ob ein StatusNotifierWatcher am
 * Session-DBus hängt (`adapters/platform/status-notifier.ts`, app-rahmen/81),
 * gestellt beim Anlegen, also einmal nach dem Start. Ohne ihn wirft `new Tray`
 * etwa unter GNOME ohne AppIndicator nicht, das Symbol bliebe aber unsichtbar;
 * ein verborgenes Fenster wäre nicht mehr erreichbar.
 */
export function appTray(system: PlatformId): (actions: AppTrayActions) => AppTraySymbol | undefined
export function appTray(system: PlatformId, statusArea?: () => Promise<boolean>): AppTray
export function appTray(system: PlatformId, statusArea?: () => Promise<boolean>): AppTray {
  if (!statusArea) return create(system)
  return async (actions) => ((await statusArea()) ? create(system)(actions) : undefined)
}

function create(system: PlatformId) {
  return (actions: AppTrayActions): AppTraySymbol | undefined => {
    let tray: Tray
    try {
      tray = new Tray(symbol(system))
    } catch {
      return undefined
    }
    let menu: Menu | undefined
    let previous = ''
    tray.on('click', () => actions.showLast())
    if (system !== 'linux') tray.on('right-click', () => menu && tray.popUpContextMenu(menu))
    function update(state: AppTrayState) {
      const template = items(state, actions)
      const tooltip = messages().menu.tray.tooltip(messages().autopilot[state.autopilot])
      // Die Seiten gehören dazu: Zwei Ordner gleichen Namens zeigen verschiedene Fenster.
      const key = JSON.stringify([tooltip, state.folders, template.map((item) => item.label ?? item.type)])
      if (key === previous) return
      menu = Menu.buildFromTemplate(template)
      tray.setToolTip(tooltip)
      if (system === 'linux') tray.setContextMenu(menu)
      previous = key
    }
    return { update, dispose: () => tray.destroy() }
  }
}
