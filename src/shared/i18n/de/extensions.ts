/**
 * Die Liste der Erweiterungen auf der Seite Einstellungen (erweiterungen/06, 07): Orte, Status als Wort, Gründe eines
 * Fehlschlags, abgesicherter Start, Entwicklermodus und die Vertrauensfrage (Ticket 11). Der Name der Gruppe ist
 * `settingsPage.groups.extensions`.
 */
import type { FailureReason } from '../../plugins/failure'

export const extensions = {
  origins: { core: 'Eingebaut', user: 'Für alle Ordner', folder: 'Aus diesem Ordner' },
  /** Die festen Kernteile in einer Zeile (Q11): nicht schaltbar. */
  fixed: 'Immer an',
  fixedParts: ['Sessions', 'Terminal', 'Dateien', 'Feature Backlog', 'Fenster', 'Einrichtung'],
  none: 'Keine Erweiterungen',
  /** Die ruhige Summenzeile über der Liste, wenn welche fehlgeschlagen sind (Abnahme 06). */
  failedCount: (count: number) => `${count} fehlgeschlagen`,
  /** Status als Wort (Q11, Q22, Q23, Q7). */
  state: {
    on: 'an',
    off: 'aus',
    needs: (name: string) => `braucht „${name}“`,
    failed: 'fehlgeschlagen',
    untrusted: 'nicht vertraut',
    safeMode: 'aus'
  },
  reasons: {
    crashed: 'abgestürzt',
    'load-failed': 'lädt nicht',
    'incompatible-version': 'zu neu für diese Version',
    'invalid-manifest': 'Manifest ungültig',
    'reserved-id': 'Kennung vergeben',
    'too-slow': 'kommt nicht nach'
  } satisfies Record<FailureReason, string>,
  /** Der Schalter, für Screenreader mit dem Namen. */
  enable: (name: string) => `${name} einschalten`,
  settings: 'Einstellungen',
  settingsOf: (name: string) => `Einstellungen von ${name}`,
  trust: 'Vertrauen…',
  revokeTrust: 'Vertrauen zurücknehmen',
  /** Leiser Hinweis, wenn sich das Vertrauen nicht speichern ließ (erweiterungen/11). */
  trustFailed: 'Vertrauen ließ sich nicht speichern',
  safeMode: {
    title: 'Abgesicherter Start',
    restart: 'Normal neu starten',
    /** Der Eintrag im Menü Hilfe (Q23); im Browser ohne natives Menü nur hier. */
    menu: 'Ohne Erweiterungen neu starten',
    notice: 'Gestartet ohne Erweiterungen von Nutzern',
    /** Das leise Wort in der Statusleiste, solange der abgesicherte Start gilt (Abnahme 06, erweiterungen/12). */
    word: 'ohne Erweiterungen'
  },
  /** Die leise Meldung im Fenster nach dem Abschalten (Q23). */
  crashNotice: (name: string) => `„${name}“ ist abgestürzt und wurde abgeschaltet`,
  /** Felder mit Dateien einer Inhaltsart der Erweiterung schlossen beim Abschalten (erweiterungen/08). */
  panesClosed: (name: string) => `${name} ist aus: Felder geschlossen`,
  developer: {
    title: 'Entwicklung',
    mode: 'Entwicklermodus',
    folder: 'Entwicklungsordner',
    choose: 'Wählen…',
    reload: 'Neu laden',
    reloadOf: (name: string) => `${name} neu laden`,
    /** Ohne gewählten Ordner (erweiterungen/13). */
    noFolder: 'Kein Ordner gewählt',
    /** Unter dem Ordner: Die Ausnahme gilt nur für genau diese eine Erweiterung (Q36). */
    folderHint: 'Nur die Erweiterung in diesem Ordner lädt ohne Vertrauensfrage.',
    /** Leiser Hinweis: kein Ordner einer Erweiterung, etwa einer mit mehreren Repos (Q36). */
    notExtensionFolder:
      'Das ist kein Ordner einer Erweiterung. Wähle einen Ordner mit extension.json, etwa .minimap/extensions/<kennung>.',
    failed: 'Der Entwicklermodus ließ sich nicht speichern',
    /** Das Fenster zeigt keinen Ordner: keine neue Erweiterung von hier. */
    notHere: 'Neue Erweiterungen entstehen im Fenster eines Ordners.',
    /** Die Vorlage „Neue Erweiterung“ (Q25). */
    id: 'Kennung',
    idHint: 'Kleinbuchstaben, Ziffern und Bindestriche, mit einem Buchstaben vorn',
    newExtension: 'Neue Erweiterung…',
    sessionName: (id: string) => `Erweiterung ${id}`,
    /** Die erste Nachricht der Session aus der Vorlage „Neue Erweiterung“. */
    prompt: (id: string) =>
      [
        `Baue mit mir die Minimap-Erweiterung „${id}“ im Ordner .minimap/extensions/${id}/. Arbeite nur in diesem Ordner; dafür hast du den MCP-Server „extensions“.`,
        '',
        '1. Lies die API mit describe_api und die Ereignisse mit list_events.',
        '2. Frag mich, was die Erweiterung tun soll.',
        '3. Lege das Gerüst mit scaffold_extension an. Es bringt ein Beispiel mit Befehl, Seite, Einstellung und Haupt-Teil.',
        `4. Bitte mich dann, den Ordner .minimap/extensions/${id}/ unter Einstellungen › Erweiterungen › Entwicklung als Entwicklungsordner zu wählen. Erst dann lädt sie ohne Vertrauensfrage, und reload_extension wirkt.`,
        '5. Installiere die Abhängigkeiten im Ordner der Erweiterung mit npm install; das Typenpaket @minimap/extension-api liegt dort unter vendor/.',
        '6. Prüfe das Manifest mit validate_manifest und baue mit build_extension.',
        '7. Lade sie mit reload_extension neu und lies Zustand und Ladefehler mit extension_status.',
        '',
        'Ändere nichts an der Konfiguration von Claude Code.'
      ].join('\n')
  },
  trustDialog: {
    title: (folder: string) => `Erweiterungen aus „${folder}“ vertrauen?`,
    retitle: 'Geänderte Erweiterungen vertrauen?',
    change: { new: 'neu', changed: 'geändert' },
    parts: { files: 'nur Dateien', renderer: 'Oberfläche', main: 'Oberfläche und Node' },
    /** Nur, wenn eine Erweiterung einen Node-Teil hat (Abnahme 06, erweiterungen/11). */
    risk: 'Erweiterungen mit Node laufen mit deinen Rechten.',
    reject: 'Nicht starten',
    accept: 'Vertrauen und starten'
  }
}

export type ExtensionMessages = typeof extensions
