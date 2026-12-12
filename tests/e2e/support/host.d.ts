// Beschreibung von `host` aus `driver.mjs` (technik/106): Das ist die Schnittstelle,
// die ein Treiber für ein anderes Backend erfüllen muss. `driver.mjs` ist mit
// `@type` daran gebunden; `npm run typecheck` prüft Treiber und Fälle dagegen.
import type { Page } from '@playwright/test'

/**
 * Wie ein Fall ein Fenster nennt: ein Text ist der Titel ohne „(2) “ davor und
 * „ – Minimap“ dahinter; `containing` ein Teil des rohen Titels; `except` jedes
 * Fenster, dessen roher Titel anders lautet.
 */
export type WindowSelector = string | { containing: string } | { except: string }

/** Ersatz einer Methode eines Ports des Hauptprozesses (`host.mockDialog`, `host.mockShell`). */
export interface HostMock {
  /** Jeder Aufruf löst mit `value` auf. */
  resolveWith(value: unknown): Promise<void>
  /** Jeder Aufruf scheitert mit einem Fehler mit `message`. */
  rejectWith(message: string): Promise<void>
  /** Setzt die Umsetzung; `fn` läuft im Hauptprozess und darf keine Variablen von außen verwenden. */
  implement(fn: (...args: never[]) => unknown): Promise<void>
  /** Die bisherigen Aufrufe, je Aufruf die Argumente. */
  calls(): Promise<unknown[][]>
  /** Stellt die echte Methode wieder her. */
  restore(): Promise<void>
}

/** Messwerte von `host.measure.eventLoopDelay.stop`. */
export interface EventLoopDelay {
  mainMaxDelayMs: number
  mainP99Ms: number
}

/** Messwerte von `host.measure.terminalTraffic.stop`. */
export interface TerminalTraffic extends EventLoopDelay {
  dataMessages: number
  seconds: number
}

/** Zeitmarken von `host.measure.inputLatency.read` (terminal/62), in ms seit 1970. */
export interface InputLatency {
  ipcIn: [data: string, time: number][]
  sendOut: [data: string, time: number][]
  stalls: [time: number, gap: number][]
  bulkChars: number
  bulkSends: number
  /** Messpunkte eines veränderten Baus, sonst leer. */
  helper: unknown[][]
}

export interface Host {
  /** Das Menü der App. */
  menu: {
    /** Die Beschriftungen der obersten Ebene. */
    labels(): Promise<string[]>
    /** Klickt den Eintrag unter `path`; liefert Kürzel und Haken. */
    click(
      path: string[],
      options?: { window?: WindowSelector }
    ): Promise<{ accelerator: string | undefined; checked: boolean }>
    /** Klickt den Eintrag mit dieser ID. */
    clickId(id: string, options?: { window?: WindowSelector }): Promise<void>
    /** Klickt den Eintrag mit dieser ID im Fenster, das `page` zeigt. */
    clickIdOnPage(id: string, page: Page): Promise<void>
    /** Klickt nur, wenn es das Fenster gibt und der Eintrag wählbar ist; liefert, ob geklickt wurde. */
    clickIdIfEnabled(id: string, window: WindowSelector): Promise<boolean>
    /** Ob der Eintrag mit dieser ID wählbar ist. */
    enabled(id: string): Promise<boolean>
    /** Wählt den Auswahl-Eintrag mit dieser Beschriftung. */
    chooseRadio(label: string): Promise<void>
    /** Ob der Auswahl-Eintrag mit dieser Beschriftung gewählt ist. */
    radioChecked(label: string): Promise<boolean | undefined>
  }

  /** Rechtsklick-Menüs: `capture` fängt das nächste ab, danach `restore`. */
  contextMenu: {
    capture(): Promise<void>
    forget(): Promise<void>
    captured(): Promise<boolean>
    /** Die Einträge des abgefangenen Menüs als `[Beschriftung, wählbar]`. */
    items(): Promise<Array<[string, boolean]>>
    choose(label: string): Promise<void>
    restore(): Promise<void>
  }

  /** Die Zwischenablage des Systems (Text), über den Port `ClipboardHost`. */
  clipboard: {
    read(): Promise<string>
    write(text: string): Promise<void>
    /** Leert die Zwischenablage. */
    clear(): Promise<void>
  }

  /** Ersetzt eine Methode des Ports `DialogHost` (`message`, `chooseFolder`, `fatal`). */
  mockDialog(method: string): Promise<HostMock>
  /** Ersetzt eine Methode des Ports `ShellHost` (`openUrl`, `openPath`, `openFolder`, `reveal`, `trash`). */
  mockShell(method: string): Promise<HostMock>
  /** Hält das nächste Ergebnis der Typprüfung dieses Eintrags bis zur ausdrücklichen Freigabe zurück. */
  holdFolderKind(folder: string): Promise<{ started(): Promise<boolean>; release(): Promise<void> }>

  /** Die Fenster der App. */
  window: {
    /** Die Titel aller Fenster ohne „(2) “ davor und „ – Minimap“ dahinter, sortiert. */
    titles(): Promise<string[]>
    count(): Promise<number>
    /** Das nächste neue Fenster, auf das `predicate` passt (ohne `async`, damit keins verpasst wird). */
    next(options: { predicate?: (page: Page) => boolean; timeout?: number }): Promise<Page>
    /** Größe `[Breite, Höhe]`; `undefined` ohne passendes Fenster. */
    size(window: WindowSelector): Promise<[number, number] | undefined>
    resize(window: WindowSelector, width: number, height: number): Promise<void>
    resizeContent(window: WindowSelector, width: number, height: number): Promise<void>
    /** Wie Ziehen am Fensterrand: `steps` Schritte zu je `every` ms, je `by` px schmaler. */
    narrowStepwise(window: WindowSelector, options: { steps: number; by: number; every: number }): Promise<void>
    close(window: WindowSelector): Promise<void>
    /** Schließt jedes Fenster, dessen roher Titel nicht `title` ist. */
    closeAllExcept(title: string): Promise<void>
    /** Ob `window` das einzige Fenster ist und sich weiterverwenden lässt. */
    isOnlyAndUsable(window: WindowSelector): Promise<boolean>
    webPreferences(): Promise<{ sandbox: boolean | undefined; contextIsolation: boolean; nodeIntegration: boolean }>
    /** Zählt, wie oft die App `window` nach vorn holt; den Stand liest `focusCalls`. */
    countFocus(window: WindowSelector): Promise<void>
    focusCalls(): Promise<number>
    /** Ein Tastendruck wie von der Tastatur: erst an die Seite, dann ans Menü. */
    pressKey(window: WindowSelector, keyCode: string, modifiers: string[]): Promise<void>
    /** Lässt die Oberfläche von `window` abstürzen; mit `kill` endet der Prozess des Renderers hart. */
    crash(window: WindowSelector, options: { kill: boolean }): Promise<void>
    /** Führt `script` in der Seite aus, die `crash` traf; `''`, solange sie zerstört, abgestürzt oder am Laden ist. */
    evaluateCrashed(script: string): Promise<string>
  }

  /** Größe der Seite, ohne das Fenster zu ändern (die Bildschirme der CI-Runner sind klein). */
  viewport: {
    /** Gibt der Seite diese Größe in CSS-Pixeln, bei Skalierung 1. */
    set(width: number, height: number): Promise<void>
    /** Hebt die Größe wieder auf: Die Seite folgt dem Fenster. */
    clear(): Promise<void>
  }

  /** Medienmerkmale der Seite. */
  media: {
    /** Setzt Merkmale wie `prefers-reduced-motion`; `null` hebt sie auf. */
    emulate(options: { reducedMotion: 'no-preference' | 'reduce' | null }): Promise<void>
  }

  /** `MINIMAP_LANGUAGE` im Hauptprozess, die feste Sprache der Suite. */
  language: {
    get(): Promise<string | undefined>
    unset(): Promise<void>
    set(value: string | undefined): Promise<void>
  }

  /** Ordner der App. */
  paths: {
    userData(): Promise<string>
    logs(): Promise<string>
  }

  /** Beendet die App wie Cmd+Q. */
  quit(): Promise<void>

  /** Hilfsprozesse der App. */
  process: {
    /** Beendet den Hilfsprozess mit diesem Namen; liefert, ob es ihn gab. */
    kill(name: string): Promise<boolean>
    /** Lässt den Hauptprozess abstürzen; kehrt vor dem Absturz zurück. */
    crashMain(): Promise<void>
  }

  /** Messungen im Hauptprozess. */
  measure: {
    memory(): Promise<{ mainRssMb: number; mainHeapMb: number; byType: Record<string, number> }>
    eventLoopDelay: {
      start(): Promise<void>
      stop(): Promise<EventLoopDelay>
    }
    terminalTraffic: {
      start(window: WindowSelector): Promise<void>
      stop(): Promise<TerminalTraffic>
    }
    inputLatency: {
      start(): Promise<void>
      read(): Promise<InputLatency>
    }
  }
}
