// Treiber der E2E-Suite (testing/15): alles, was ein Fall im Hauptprozess braucht,
// hinter benannten Aufrufen. Die Fälle rufen `host.*` und nie den Hauptprozess
// selbst; bei einem anderen Backend wird nur diese Datei neu geschrieben.
// `tests/lint/harnessRestriction in eslint.config.js` hält die Fälle davon frei.
// Die Form von `host` steht in `host.d.ts`; `npm run typecheck` prüft beides gegeneinander.
import { browserDriver } from './browser-driver.mjs'
import { interactionDriver } from './interaction-driver.mjs'
import { trayDriver } from './tray-driver.mjs'
import { clientTokensDriver } from './client-tokens-driver.mjs'
import { cdp, evaluateMain, nextWindow, page, windowIdOf } from './harness.mjs'
import { holdFolderKind } from './folder-kind-gate.mjs'

/**
 * Führt `fn` im Hauptprozess aus. `fn` bekommt das Modul `electron` und genau ein
 * weiteres Argument; mehrere Werte als Array oder Objekt übergeben.
 */
function main(fn, arg) {
  return evaluateMain(fn, arg)
}

/**
 * Ersetzt eine Methode eines Ports des Hauptprozesses (`dialog`, `shell`), die der
 * E2E-Einstieg unter `globalThis.__minimapHost` ablegt (`tests/fakes/system-host.ts`,
 * architecture/47). Der Ersatz liefert `undefined`, bis `resolveWith` oder `implement`
 * etwas anderes festlegt, und zeichnet jeden Aufruf auf. Seiten und andere Objekte
 * aus Electron erscheinen in den Aufrufen als `{ type, id }`.
 */
async function mockMain(api, method) {
  const key = `${api}.${method}`
  await main(
    (_electron, [api, method, key]) => {
      const port = globalThis.__minimapHost[api]
      const mocks = (globalThis.__minimapMocks ??= {})
      if (mocks[key]) port[method] = mocks[key].original
      const original = port[method]
      /** @type {{ original: unknown, calls: unknown[][], implementation: (...args: unknown[]) => unknown }} */
      const mock = { original, calls: [], implementation: () => undefined }
      const plain = (value) =>
        JSON.parse(
          JSON.stringify(value, (_name, item) => {
            if (item === null || typeof item !== 'object' || Array.isArray(item)) return item
            const prototype = Object.getPrototypeOf(item)
            if (prototype === Object.prototype || prototype === null) return item
            return { type: item.constructor?.name ?? 'Object', id: item.id }
          }) ?? 'null'
        )
      mocks[key] = mock
      port[method] = function (...args) {
        mock.calls.push(args.map((arg) => (arg === undefined ? undefined : plain(arg))))
        return mock.implementation.apply(this, args)
      }
    },
    [api, method, key]
  )
  return {
    /** Jeder Aufruf löst mit `value` auf (wie `mockResolvedValue`). */
    resolveWith: (value) =>
      main(
        (_electron, [key, value]) => {
          globalThis.__minimapMocks[key].implementation = () => Promise.resolve(value)
        },
        [key, value]
      ),
    /** Jeder Aufruf scheitert mit einem Fehler mit `message` (wie `mockRejectedValue`). */
    rejectWith: (message) =>
      main(
        (_electron, [key, message]) => {
          globalThis.__minimapMocks[key].implementation = () => Promise.reject(new Error(message))
        },
        [key, message]
      ),
    /**
     * Setzt die Umsetzung. `fn` läuft im Hauptprozess und wird als Quelltext
     * übertragen: Sie darf keine Variablen von außen verwenden.
     */
    implement: (fn) =>
      main(
        (_electron, [key, source]) => {
          globalThis.__minimapMocks[key].implementation = new Function(`return (${source})`)()
        },
        [key, fn.toString()]
      ),
    /** Die bisherigen Aufrufe, je Aufruf die Argumente. */
    calls: () => main((_electron, key) => globalThis.__minimapMocks[key]?.calls ?? [], key),
    /** Stellt die echte Funktion wieder her. */
    restore: () =>
      main(
        (_electron, [api, method, key]) => {
          const mock = globalThis.__minimapMocks?.[key]
          if (!mock) return
          globalThis.__minimapHost[api][method] = mock.original
          delete globalThis.__minimapMocks[key]
        },
        [api, method, key]
      ).catch(() => {})
  }
}

/**
 * Wie ein Fall ein Fenster nennt: ein Text ist der Titel ohne „(2) “ davor und
 * „ – Minimap“ dahinter; `{ containing }` ein Teil des rohen Titels; `{ except }`
 * jedes Fenster, dessen roher Titel anders lautet. Läuft im Hauptprozess, darum
 * als Daten und nicht als Funktion.
 */
const which = (window) => (typeof window === 'string' ? { title: window } : window)

/** Prüft im Hauptprozess, ob ein Fenster zu `which(...)` passt. Als Quelltext für `new Function`. */
const matcherSource = `(window, wanted) => {
  const title = window.getTitle()
  if (wanted.title !== undefined) return title.replace(/^\\(\\d+\\) /, '').replace(/ – Minimap$/, '') === wanted.title
  if (wanted.containing !== undefined) return title.includes(wanted.containing)
  return title !== wanted.except
}`

/**
 * Führt `fn` im Hauptprozess mit dem ersten Fenster aus, das zu `window` passt
 * (sonst `undefined`), und mit `arg`. `fn` wird als Quelltext übertragen: Sie darf
 * keine Variablen von außen verwenden.
 */
const onWindow = (window, fn, arg) =>
  main(
    (electron, [wanted, matcher, source, arg]) => {
      const matches = new Function(`return (${matcher})`)()
      const target = electron.BrowserWindow.getAllWindows().find((one) => matches(one, wanted))
      return new Function(`return (${source})`)()(target, arg, electron)
    },
    [which(window), matcherSource, fn.toString(), arg]
  )

/** Ein Eintrag des Menüs der App über seinen Pfad aus Beschriftungen, etwa `['Datei', 'Startseite']`. */
const findByPath = `(menu, path) => path.reduce((items, label, index) => {
  const item = items.find((entry) => entry.label === label)
  return index === path.length - 1 ? item : item.submenu.items
}, menu.items)`

/** @type {import('./host.d.ts').Host} */
export const host = {
  /** Das Menü der App. */
  menu: {
    /**
     * Klickt den Eintrag unter `path` (Beschriftungen, etwa `['Datei', 'Speichern']`),
     * mit `window` als Fenster, so wie ein Kürzel ihn auslöst. Liefert Kürzel und Haken.
     */
    click: (path, { window } = {}) =>
      main(
        (electron, [path, source, wanted, matcher]) => {
          const item = new Function(`return (${source})`)()(electron.Menu.getApplicationMenu(), path)
          const matches = new Function(`return (${matcher})`)()
          const target = wanted && electron.BrowserWindow.getAllWindows().find((one) => matches(one, wanted))
          if (wanted) item.click(undefined, target)
          else item.click()
          return { accelerator: item.accelerator, checked: item.checked }
        },
        [path, findByPath, window && which(window), matcherSource]
      ),

    /** Klickt den Eintrag mit dieser ID, mit `window` als Fenster, wenn angegeben. */
    clickId: (id, { window } = {}) =>
      main(
        (electron, [id, wanted, matcher]) => {
          const item = electron.Menu.getApplicationMenu().getMenuItemById(id)
          if (!wanted) return item.click()
          const matches = new Function(`return (${matcher})`)()
          item.click(
            undefined,
            electron.BrowserWindow.getAllWindows().find((one) => matches(one, wanted))
          )
        },
        [id, window && which(window), matcherSource]
      ),

    /**
     * Klickt den Eintrag mit dieser ID im Fenster, das die Seite `page` des Falls
     * zeigt, so wie sein Kürzel ihn dort auslöst.
     */
    clickIdOnPage: async (id, page) => {
      const windowId = await windowIdOf(page)
      await main(
        (electron, [id, windowId]) =>
          electron.Menu.getApplicationMenu()
            .getMenuItemById(id)
            .click(undefined, electron.BrowserWindow.fromId(windowId)),
        [id, windowId]
      )
    },

    /**
     * Klickt den Eintrag mit dieser ID im Fenster `window`, aber nur, wenn es das
     * Fenster gibt und der Eintrag da und wählbar ist. Liefert, ob geklickt wurde.
     */
    clickIdIfEnabled: (id, window) =>
      main(
        (electron, [id, wanted, matcher]) => {
          const matches = new Function(`return (${matcher})`)()
          const target = electron.BrowserWindow.getAllWindows().find((one) => matches(one, wanted))
          const item = electron.Menu.getApplicationMenu()?.getMenuItemById(id)
          if (!target || !item?.enabled) return false
          item.click(undefined, target)
          return true
        },
        [id, which(window), matcherSource]
      ),

    /** Ob der Eintrag mit dieser ID wählbar ist. */
    enabled: (id) => main((electron, id) => electron.Menu.getApplicationMenu().getMenuItemById(id).enabled, id),

    /** Ob der Eintrag mit dieser ID einen Haken trägt; `undefined`, wenn es ihn nicht gibt. */
    checked: (id) => main((electron, id) => electron.Menu.getApplicationMenu()?.getMenuItemById(id)?.checked, id),

    /** Wählt den Auswahl-Eintrag (`radio`) mit dieser Beschriftung, etwa unter „Ansicht → Sprache“. */
    chooseRadio: (label) =>
      main((electron, wanted) => {
        const all = (items) => items.flatMap((item) => [item, ...(item.submenu ? all(item.submenu.items) : [])])
        all(electron.Menu.getApplicationMenu().items)
          .find((item) => item.type === 'radio' && item.label === wanted)
          .click()
      }, label),

    /** Ob der Auswahl-Eintrag mit dieser Beschriftung gewählt ist. */
    radioChecked: (label) =>
      main((electron, wanted) => {
        const all = (items) => items.flatMap((item) => [item, ...(item.submenu ? all(item.submenu.items) : [])])
        return all(electron.Menu.getApplicationMenu().items).find(
          (item) => item.type === 'radio' && item.label === wanted
        )?.checked
      }, label)
  },

  /**
   * Rechtsklick-Menüs. Ein natives Menü lässt sich nicht anklicken: `capture` fängt
   * das nächste ab, statt es zu zeigen. Danach `restore` aufrufen.
   */
  contextMenu: {
    /** Fängt Menüs ab und vergisst das zuletzt abgefangene. */
    capture: () =>
      main((electron) => {
        globalThis.minimapPopup ??= electron.Menu.prototype.popup
        electron.Menu.prototype.popup = function () {
          globalThis.minimapMenu = this
        }
        globalThis.minimapMenu = undefined
      }),
    /** Vergisst das zuletzt abgefangene Menü. */
    forget: () =>
      main(() => {
        globalThis.minimapMenu = undefined
      }),
    /** Ob seit `capture` oder `forget` ein Menü abgefangen wurde. */
    captured: () => main(() => !!globalThis.minimapMenu),
    /** Die Einträge des abgefangenen Menüs als `[Beschriftung, wählbar]`. */
    items: () => main(() => globalThis.minimapMenu.items.map(({ label, enabled }) => [label, enabled])),
    /** Wählt im abgefangenen Menü einen Eintrag. */
    choose: (label) =>
      main((_electron, wanted) => globalThis.minimapMenu.items.find((item) => item.label === wanted).click(), label),
    /** Zeigt Menüs wieder. */
    restore: () =>
      main((electron) => {
        if (globalThis.minimapPopup) electron.Menu.prototype.popup = globalThis.minimapPopup
      })
  },

  /**
   * Die Zwischenablage des Systems (Text), über den Port `ClipboardHost` des
   * E2E-Einstiegs (`globalThis.__minimapHost`, architecture/47). `clear` schreibt einen
   * leeren Text: Das ersetzt auch ein Bild oder kopierte Dateien.
   */
  clipboard: {
    read: () => main(() => globalThis.__minimapHost.clipboard.readText()),
    write: (text) => main((_electron, text) => globalThis.__minimapHost.clipboard.writeText(text), text),
    clear: () => main(() => globalThis.__minimapHost.clipboard.writeText(''))
  },

  /**
   * Der Start ohne Klick (always-on-agents/03), den der E2E-Einstieg unter
   * `globalThis.__minimapUnattendedStart` ablegt (`AppParts.exposeUnattendedStart`),
   * bis der Wächter (always-on-agents/04) ihn auslöst. Liefert das Ergebnis des Starts.
   */
  autopilot: {
    start: (environmentPath, ticket, settings = {}) =>
      main(
        (_electron, { environmentPath, ticket, settings }) =>
          globalThis.__minimapUnattendedStart.start(environmentPath, ticket, settings),
        { environmentPath, ticket, settings }
      )
  },

  /**
   * Die Client-Tokens fremder Clients (agenten-zugriff/15), die der E2E-Einstieg unter
   * `globalThis.__minimapClientTokens` ablegt (`AppParts.exposeClientTokens`).
   */
  clientTokens: clientTokensDriver(main),

  /** Der Tray der App, nur nach einem Neustart mit `MINIMAP_E2E_TRAY=1` (app-rahmen/79). */
  tray: trayDriver(main),

  /**
   * Ersetzt eine Methode des Ports `DialogHost` (`message`, `chooseFolder`, `chooseFile`, `chooseSaveFile`,
   * `fatal`). `message` löst mit der Nummer des Knopfs auf, `chooseFolder`, `chooseFile` und
   * `chooseSaveFile` mit einem Pfad oder `null`; `writeChosenFile` bleibt echt und schreibt an den
   * Pfad (kosten/06). Liefert `resolveWith`, `rejectWith`, `implement`, `calls` und `restore`.
   */
  mockDialog: (method) => mockMain('dialog', method),

  /** Ersetzt eine Methode des Ports `ShellHost` (`openUrl`, `openPath`, `openFolder`, `reveal`, `trash`), wie `mockDialog`. */
  mockShell: (method) => mockMain('shell', method),

  holdFolderKind: (folder) => holdFolderKind(main, folder),

  /** Die Fenster der App. `window` wie bei `which`: Titel, `{ containing }` oder `{ except }`. */
  window: {
    /** Die Titel aller Fenster ohne „(2) “ davor und „ – Minimap“ dahinter, sortiert. */
    titles: () =>
      main((electron) =>
        electron.BrowserWindow.getAllWindows()
          .map((window) =>
            window
              .getTitle()
              .replace(/^\(\d+\) /, '')
              .replace(/ – Minimap$/, '')
          )
          .sort()
      ),

    /** Wie viele Fenster offen sind, verborgene mitgezählt. */
    count: () => main((electron) => electron.BrowserWindow.getAllWindows().length),

    /** Ob `window` zu sehen ist; ein verborgenes nicht (app-rahmen/79). */
    visible: (window) => onWindow(window, (target) => target?.isVisible() ?? false),

    /** Ob ein Fenster der App im Vollbild ist. */
    anyFullScreen: () =>
      main((electron) => electron.BrowserWindow.getAllWindows().some((window) => window.isFullScreen())),

    /**
     * Das nächste neue Fenster, auf das `predicate` passt. Ohne `async`: Wer davor
     * `windows()` liest, verpasst kein Fenster, das dazwischen entsteht.
     */
    next: ({ predicate, timeout }) => nextWindow({ predicate, timeout }),

    /** Größe `[Breite, Höhe]`; `undefined` ohne passendes Fenster. */
    size: (window) => onWindow(window, (target) => target?.getSize()),

    /** Setzt die Größe; ohne passendes Fenster geschieht nichts. */
    resize: (window, width, height) =>
      onWindow(
        window,
        (target, [w, h]) => {
          target?.setSize(w, h)
        },
        [width, height]
      ),

    /** Setzt die Größe des Inhalts; ohne passendes Fenster geschieht nichts. */
    resizeContent: (window, width, height) =>
      onWindow(
        window,
        (target, [w, h]) => {
          target?.setContentSize(w, h)
        },
        [width, height]
      ),

    /** Wie Ziehen am Fensterrand: `steps` Schritte zu je `every` ms, je `by` px schmaler. */
    narrowStepwise: (window, { steps, by, every }) =>
      onWindow(
        window,
        async (target, { steps, by, every }) => {
          const bounds = target.getBounds()
          for (let step = 1; step <= steps; step++) {
            target.setBounds({ ...bounds, width: bounds.width - step * by })
            await new Promise((done) => setTimeout(done, every))
          }
        },
        { steps, by, every }
      ),

    /** Schließt das erste passende Fenster. */
    close: (window) =>
      onWindow(window, (target) => {
        target.close()
      }),

    /** Schließt jedes Fenster, dessen roher Titel nicht `title` ist. */
    closeAllExcept: (title) =>
      main(
        (electron, start) =>
          electron.BrowserWindow.getAllWindows()
            .filter((window) => window.getTitle() !== start)
            .forEach((window) => window.close()),
        title
      ),

    /**
     * Ob `window` das einzige Fenster ist und sich weiterverwenden lässt: sichtbar,
     * nicht minimiert, nicht im Vollbild des Systems, Oberfläche nicht abgestürzt.
     */
    isOnlyAndUsable: (window) =>
      main(
        (electron, [wanted, matcher]) => {
          const all = electron.BrowserWindow.getAllWindows()
          if (all.length !== 1) return false
          const [target] = all
          return (
            new Function(`return (${matcher})`)()(target, wanted) &&
            target.isVisible() &&
            !target.isMinimized() &&
            !target.isFullScreen() &&
            !target.webContents.isCrashed()
          )
        },
        [which(window), matcherSource]
      ),

    /**
     * Zählt, wie oft die App `window` nach vorn holt (`focus`). Den Stand liest
     * `focusCalls`.
     */
    countFocus: (window) =>
      onWindow(window, (target) => {
        const focus = target.focus.bind(target)
        const showInactive = target.showInactive.bind(target)
        globalThis.minimapFocusCalls = 0
        target.focus = () => {
          globalThis.minimapFocusCalls += 1
          focus()
        }
        if (process.env.MINIMAP_E2E_BACKGROUND === '1') {
          target.showInactive = () => {
            globalThis.minimapFocusCalls += 1
            showInactive()
          }
        }
      }),
    focusCalls: () => main(() => globalThis.minimapFocusCalls),

    /** Ein Tastendruck wie von der Tastatur: erst an die Seite, dann ans Menü. */
    pressKey: (window, keyCode, modifiers) =>
      onWindow(
        window,
        (target, [keyCode, modifiers]) => {
          if (process.env.MINIMAP_E2E_BACKGROUND !== '1') target.focus()
          target.webContents.sendInputEvent({ type: 'keyDown', keyCode, modifiers })
          target.webContents.sendInputEvent({ type: 'keyUp', keyCode, modifiers })
        },
        [keyCode, modifiers]
      ),

    /**
     * Lässt die Oberfläche von `window` nach 100 ms abstürzen; mit `kill` endet der
     * Prozess des Renderers hart. Die Seite bleibt für `evaluateCrashed` gemerkt.
     * Ohne Angabe endet er unter Linux hart: Dort schreibt ein Absturz erst einen
     * Core-Dump, das dauert. Ein beendeter Renderer meldet sich sofort („killed“),
     * und die App behandelt jedes Ende außer „clean-exit“ gleich.
     */
    crash: (window, { kill = process.platform === 'linux' } = {}) =>
      onWindow(
        window,
        (target, kill) => {
          const page = target.webContents
          globalThis.minimapCrashed = page
          setTimeout(
            () => (kill ? process.kill(page.getOSProcessId(), 'SIGKILL') : page.forcefullyCrashRenderer()),
            100
          )
        },
        kill
      ),

    /**
     * Führt `script` (Quelltext) in der Seite aus, die `crash` traf. Solange sie
     * zerstört, abgestürzt oder am Laden ist, liefert es `''`.
     */
    evaluateCrashed: (script) =>
      main((_electron, script) => {
        const page = globalThis.minimapCrashed
        if (page.isDestroyed() || page.isCrashed() || page.isLoading()) return ''
        return page.executeJavaScript(script)
      }, script)
  },

  /**
   * Größe der Seite des aktuellen Fensters, ohne das Fenster zu ändern. Playwright
   * kann die Größe zwar setzen (`setViewportSize`), aber nicht aufheben; darum geht
   * beides über CDP, damit Playwright keinen Stand hält, der dem Aufheben widerspricht.
   */
  viewport: {
    set: async (width, height) => {
      await cdp('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
    },
    clear: async () => {
      await cdp('Emulation.clearDeviceMetricsOverride', {})
    }
  },

  /** Medienmerkmale der Seite des aktuellen Fensters (Playwright `emulateMedia`); fehlende bleiben, wie sie sind. */
  media: {
    emulate: (options) => page().emulateMedia(options)
  },

  /** `MINIMAP_LANGUAGE` im Hauptprozess, die feste Sprache der Suite. */
  language: {
    get: () => main(() => process.env.MINIMAP_LANGUAGE),
    unset: () =>
      main(() => {
        delete process.env.MINIMAP_LANGUAGE
      }),
    /** Setzt den Wert wie eine Zuweisung an `process.env` (`undefined` wird zu „undefined“). */
    set: (value) =>
      main((_electron, value) => {
        process.env.MINIMAP_LANGUAGE = value
      }, value)
  },

  /** Ordner der App (`app.getPath`). */
  paths: {
    userData: () => main((electron) => electron.app.getPath('userData')),
    logs: () => main((electron) => electron.app.getPath('logs'))
  },

  /** Beendet die App wie Cmd+Q; Rückfragen der App kommen wie sonst. */
  quit: () => main((electron) => electron.app.quit()),

  /** Hilfsprozesse der App. */
  /** Die Gäste des Studios (design-studio/10), siehe `browser-driver.mjs`. */
  browser: browserDriver(main, windowIdOf),

  /** Die Gäste der Interaktionsseiten (agent-driven-interactions/03), siehe `interaction-driver.mjs`. */
  interactions: interactionDriver(main),

  process: {
    /** Beendet den Hilfsprozess mit diesem Namen (`app.getAppMetrics`). Liefert, ob es ihn gab. */
    kill: (name) =>
      main((electron, name) => {
        const helper = electron.app.getAppMetrics().find((metric) => metric.name === name)
        if (helper) process.kill(helper.pid)
        return !!helper
      }, name),

    /**
     * Lässt den Hauptprozess selbst abstürzen (`process.crash()` von Electron, auf allen
     * Systemen gleich; ein Signal gäbe es unter Windows nicht). Kehrt vorher zurück.
     */
    crashMain: () => main(() => void setTimeout(() => process.crash(), 50))
  },

  /** Messungen im Hauptprozess. */
  measure: {
    /** Summiert alle Electron-Prozesse. Der erste Aufruf startet das Messintervall. */
    cpuPercent: () => main(({ app }) => app.getAppMetrics().reduce((sum, entry) => sum + entry.cpu.percentCPUUsage, 0)),
    /**
     * Speicher jetzt (terminal/42): Hauptprozess (RSS und Heap in MB) und je Art der
     * Prozesse der App (`app.getAppMetrics`, Working Set in MB, etwa `Tab` für die Fenster).
     */
    memory: () =>
      main((electron) => {
        const mb = (bytes) => Math.round((bytes / 1024 / 1024) * 10) / 10
        const usage = process.memoryUsage()
        const byType = {}
        for (const metric of electron.app.getAppMetrics()) {
          byType[metric.type] = mb((byType[metric.type] ?? 0) * 1024 * 1024 + metric.memory.workingSetSize * 1024)
        }
        return { mainRssMb: mb(usage.rss), mainHeapMb: mb(usage.heapUsed), byType }
      }),
    /** Verzögerung der Ereignisschleife: `start`, dann `stop` mit Höchstwert und 99. Perzentil in ms. */
    eventLoopDelay: {
      start: () =>
        main(() => {
          const { monitorEventLoopDelay } = process.getBuiltinModule('node:perf_hooks')
          const delay = monitorEventLoopDelay({ resolution: 10 })
          delay.enable()
          globalThis.m12 = delay
        }),
      stop: () =>
        main(() => {
          const delay = globalThis.m12
          delay.disable()
          return { mainMaxDelayMs: Math.round(delay.max / 1e6), mainP99Ms: Math.round(delay.percentile(99) / 1e6) }
        })
    },

    /**
     * Ereignisschleife und Nachrichten `terminal.data` (jede Art, terminal/77) an `window`: `start`, dann
     * `stop` mit Verzögerung, Zahl der Nachrichten und Dauer in s.
     */
    terminalTraffic: {
      start: (window) =>
        onWindow(window, (target) => {
          const { monitorEventLoopDelay } = process.getBuiltinModule('node:perf_hooks')
          const delay = monitorEventLoopDelay({ resolution: 10 })
          delay.enable()
          const send = target.webContents.send.bind(target.webContents)
          globalThis.m08 = {
            delay,
            data: 0,
            startedAt: Date.now(),
            restore: () => {
              target.webContents.send = send
            }
          }
          target.webContents.send = (channel, ...args) => {
            if (channel === 'terminal.data') globalThis.m08.data += 1
            send(channel, ...args)
          }
        }),
      stop: () =>
        main(() => {
          const { delay, data, startedAt, restore } = globalThis.m08
          restore()
          delay.disable()
          return {
            mainMaxDelayMs: Math.round(delay.max / 1e6),
            mainP99Ms: Math.round(delay.percentile(99) / 1e6),
            dataMessages: data,
            seconds: (Date.now() - startedAt) / 1000
          }
        })
    },

    /**
     * Zeitmarken für die Messung der Eingabe-Latenz (terminal/62, `tests/e2e/messen/`): Eingang
     * von `terminal.write`, Senden von `terminal.data` (jede Art, terminal/77)
     * (über 2000 Zeichen nur gezählt), Lücken der Ereignisschleife über 40 ms; Zeiten in ms
     * seit 1970. `start` beginnt von vorn, `read` liefert alles samt den Messpunkten eines
     * veränderten Baus (`scripts/measure/latenz-messpunkte.mjs`).
     */
    inputLatency: {
      start: () =>
        main(({ ipcMain, webContents }) => {
          const now = () => performance.timeOrigin + performance.now()
          globalThis.__latMain = { ipcIn: [], sendOut: [], stalls: [], bulkChars: 0, bulkSends: 0 }
          if (globalThis.__latHelper) globalThis.__latHelper.length = 0
          if (globalThis.__latMainInstalled) return
          globalThis.__latMainInstalled = true
          let last = now()
          setInterval(() => {
            const t = now()
            if (t - last > 40) globalThis.__latMain.stalls.push([t, t - last])
            last = t
          }, 10)
          ipcMain.prependListener('terminal.write', (_event, input) =>
            globalThis.__latMain.ipcIn.push([input?.data ?? '', now()])
          )
          for (const contents of webContents.getAllWebContents()) {
            const send = contents.send.bind(contents)
            contents.send = (channel, value, ...rest) => {
              if (channel === 'terminal.data') {
                const data = value?.data ?? ''
                if (data.length > 2000) {
                  globalThis.__latMain.bulkChars += data.length
                  globalThis.__latMain.bulkSends++
                } else globalThis.__latMain.sendOut.push([data, now()])
              }
              return send(channel, value, ...rest)
            }
          }
        }),
      read: () => main(() => ({ ...globalThis.__latMain, helper: globalThis.__latHelper ?? [] }))
    }
  }
}
