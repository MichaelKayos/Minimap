// Beschreibung von `host` aus `driver.mjs` (testing/23): Das ist die Schnittstelle,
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
    /** Ob der Eintrag mit dieser ID einen Haken trägt; `undefined`, wenn es ihn nicht gibt. */
    checked(id: string): Promise<boolean | undefined>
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

  /**
   * Der Start ohne Klick (always-on-agents/03): startet das Ticket (Pfad relativ
   * zur Umgebung) mit den Einstellungen des Autopiloten; das Ergebnis wie
   * `UnattendedStartOutcome` (`src/shared/autopilot/unattended-start.ts`).
   */
  autopilot: {
    start(
      environmentPath: string,
      ticket: string,
      settings?: Record<string, unknown>
    ): Promise<
      { sessionId: string; worktree: string; linked: boolean } | { reason: string; worktree?: string; output?: string }
    >
  }

  /**
   * Die Client-Tokens fremder Clients (agenten-zugriff/15): anlegen mit Name und Umgebung (der Klartext kommt nur
   * hier), widerrufen über die Kennung. Bis die Oberfläche sie anlegt (15b), nur über den E2E-Einstieg.
   */
  clientTokens: {
    create(
      name: string,
      environment: string
    ): Promise<{ token: string; entry: { clientId: string; name: string } } | { reason: string }>
    revoke(clientId: string): Promise<{ ok: true } | { reason: string }>
  }

  /** Der Tray der App, nur nach einem Neustart mit `MINIMAP_E2E_TRAY=1` (app-rahmen/79). */
  tray: {
    /** Der zuletzt gemeldete Zustand: je offenem Ordner `{ page, name }`, der Autopilot als Wort. */
    state(): Promise<{ folders: { page: number; name: string }[]; autopilot: string } | undefined>
    /** „Zeigen“ des Ordners mit diesem Namen. */
    show(folder: string): Promise<void>
    /** Linksklick bzw. „Minimap öffnen“: das zuletzt benutzte Fenster. */
    showLast(): Promise<void>
    /** „Beenden“: derselbe Weg wie App-Menü und Cmd+Q, mit den Fragen von heute. */
    quit(): Promise<void>
  }

  /** Ersetzt eine Methode des Ports `DialogHost` (`message`, `chooseFolder`, `chooseFile`, `chooseSaveFile`, `fatal`). */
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
    /** Ob `window` zu sehen ist; ein verborgenes nicht. */
    visible(window: WindowSelector): Promise<boolean>
    /** Ob ein Fenster der App im Vollbild ist. */
    anyFullScreen(): Promise<boolean>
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
    /** Zählt, wie oft die App `window` nach vorn holt; den Stand liest `focusCalls`. */
    countFocus(window: WindowSelector): Promise<void>
    focusCalls(): Promise<number>
    /** Ein Tastendruck wie von der Tastatur: erst an die Seite, dann ans Menü. */
    pressKey(window: WindowSelector, keyCode: string, modifiers: string[]): Promise<void>
    /** Lässt die Oberfläche von `window` abstürzen; mit `kill` (Vorgabe: unter Linux) endet der Prozess des Renderers hart. */
    crash(window: WindowSelector, options?: { kill?: boolean }): Promise<void>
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
    /** Setzt Merkmale wie `prefers-reduced-motion` oder `forced-colors`; `null` hebt sie auf, fehlende bleiben. */
    emulate(options: {
      reducedMotion?: 'no-preference' | 'reduce' | null
      forcedColors?: 'active' | 'none' | null
    }): Promise<void>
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

  /** Die Gäste des Studios (design-studio/10); ein Gast wird über den Anfang seiner Adresse gefunden. */
  browser: {
    guests(): Promise<{ id: number; url: string; attached: boolean; focused: boolean }[]>
    /** Die IDs aller WebContents und die Zahl der Renderer. */
    census(): Promise<{ ids: number[]; renderers: number }>
    /** Führt `script` im Gast aus; `undefined` ohne Gast. */
    run(url: string | number, script: string): Promise<unknown>
    /** Die backendNodeIds der Elemente, die `expression` im Gast als Liste liefert; `null` ohne Treffer. */
    nodeIds(url: string, expression: string): Promise<(number | null)[]>
    /** Eine Handlung am Gast; liefert einen Fehlertext, `''` oder bei `bounds` das Rechteck als JSON. */
    act(url: string | number, action: 'crash' | 'detach' | 'attach' | 'escape' | 'click' | 'bounds'): Promise<string>
    /** Eine `NodeRef` oder `{ reason }`. */
    hitTest(
      document: { tabId: string; documentEpoch: number },
      point: { x: number; y: number }
    ): Promise<{ reason?: string; [key: string]: unknown }>
    /** Die Fakten des Elements oder `{ reason }`. */
    describe(node: object): Promise<{ reason?: string; [key: string]: unknown }>
    zoom(page: Page, factor: number): Promise<void>
    appFocused(page: Page): Promise<boolean>
    /** Magentafarbene Pixel im zusammengesetzten Bild des Fensters; `-1` ohne Bild. */
    magentaPixels(page: Page): Promise<number>
    scaleFactor(page: Page): Promise<number>
    /** Setzt den Proxy der Session des Gastes (Modus `dead`, design-studio/11); `false` ohne Gast. */
    proxy(url: string, proxyRules: string, proxyBypassRules: string): Promise<boolean>
    /**
     * Die gespeicherte Aufnahme `captureId` in den App-Daten (design-studio/14): Größe in
     * Pixeln und der Anteil der Pixel nahe `rgb` (Rot gleich Blau, unabhängig von BGRA/RGBA); `null`, wenn es die Datei nicht gibt.
     */
    capturedPixels(
      captureId: string,
      rgb: [number, number, number]
    ): Promise<{ width: number; height: number; share: number } | null>
    /** Führt `script` mit Nutzergeste aus; ob der Debugger die Dateiauswahl abfing. */
    fileChooser(url: string, script: string): Promise<boolean>
  }

  /** Die Gäste der Interaktionsseiten (agent-driven-interactions/03); ein Gast wird über seine Instanz gefunden. */
  interactions: {
    /** Öffnet das Paket unter `root` (Datei `index.html`) als Instanz im ersten Fenster; die Antwort von `open`. */
    open(instance: string, root: string): Promise<{ reason?: string; [key: string]: unknown }>
    /** Führt `script` mit Nutzergeste im Gast der Instanz aus; `undefined` ohne Gast. */
    run(instance: string, script: string): Promise<unknown>
    /** Führt `script` im ersten Unterrahmen des Gastes aus (über den Hauptprozess, nicht über die Seite); `'kein Unterrahmen'` ohne ihn. */
    runInSubframe(instance: string, script: string): Promise<unknown>
    /** Die Adresse des Gastes der Instanz; `undefined` ohne Gast. */
    url(instance: string): Promise<string | undefined>
    /** Die Sessions zweier Instanzen: Gäste darin, gleich, Standard-Session, dauerhaft, Cookies nach einem Cookie in der ersten. */
    partitions(
      first: string,
      second: string
    ): Promise<{
      guests: boolean[]
      same: boolean
      defaultSession: boolean
      persistent: boolean[]
      cookies: { a: string[]; b: string[] }
    }>
    /**
     * Die Partition der Instanz (aus dem Vorrat) und die Cookies darin; mit `cookie` setzt es vorher einen.
     * `undefined`, wenn die Instanz nie eine Partition bekam.
     */
    storage(instance: string, cookie?: string): Promise<{ partition: string; cookies: string[] } | undefined>
    /** Schaltet die CSP des Gastes über den Debugger ab und lädt neu (nur Netz-Haken und Proxy bleiben); `false` ohne Gast. */
    withoutCsp(instance: string): Promise<boolean>
    /** Was die Gäste bisher gemeldet haben, mit ihrer Instanz. */
    proposals(): Promise<{ instance: string; proposal: { kind: string; [key: string]: unknown } }[]>
    /** Setzt den Checkpoint, den das SDK der Instanz beim nächsten Laden zurückgibt (Ticket 09). */
    restore(instance: string, state: unknown): Promise<void>
    /** Speicher des Renderer-Prozesses der Instanz in KB (`app.getAppMetrics`); `undefined` ohne Gast. */
    memory(instance: string): Promise<{ pid: number; workingSetKb: number; privateKb?: number } | undefined>
    /** Schließt den Gast der Instanz und gibt die Dauer in ms zurück. */
    timedClose(instance: string): Promise<number>
    close(instance: string): Promise<void>
  }

  /** Hilfsprozesse der App. */
  process: {
    /** Beendet den Hilfsprozess mit diesem Namen; liefert, ob es ihn gab. */
    kill(name: string): Promise<boolean>
    /** Lässt den Hauptprozess abstürzen; kehrt vor dem Absturz zurück. */
    crashMain(): Promise<void>
  }

  /** Messungen im Hauptprozess. */
  measure: {
    cpuPercent(): Promise<number>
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
