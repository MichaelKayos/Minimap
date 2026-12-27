/** Die Kern-Erweiterung „Erweiterungs-Entwicklung“ (erweiterungen/32): ihr Name, ihr Befehl und ihr Abschnitt. */
export const extensionDevelopment = {
  title: 'Erweiterungs-Entwicklung',
  /** Befehl in der Suche und der Übersicht der Kürzel (aus erweiterungen/21). */
  newExtension: 'Neue Erweiterung…',
  /** Der Abschnitt in Einstellungen › Erweiterungen (vorher `extensions.developer`, erweiterungen/13). */
  section: {
    folder: 'Entwicklungsordner',
    choose: 'Wählen…',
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
    sessionName: (id: string) => `Erweiterung ${id}`,
    /** Die erste Nachricht der Session aus der Vorlage „Neue Erweiterung“. */
    prompt: (id: string) =>
      [
        `Baue mit mir die Minimap-Erweiterung „${id}“ im Ordner .minimap/extensions/${id}/. Arbeite nur in diesem Ordner; dafür hast du den MCP-Server „extensions“.`,
        '',
        '1. Lies die API mit describe_api und die Ereignisse mit list_events.',
        '2. Frag mich, was die Erweiterung tun soll.',
        '3. Lege das Gerüst mit scaffold_extension an. Es bringt ein Beispiel mit Befehl, Seite, Einstellung und Haupt-Teil.',
        `4. Bitte mich dann, den Ordner .minimap/extensions/${id}/ unter Einstellungen › Erweiterungen › Erweiterungs-Entwicklung als Entwicklungsordner zu wählen. Erst dann lädt sie ohne Vertrauensfrage, und reload_extension wirkt.`,
        '5. Installiere die Abhängigkeiten im Ordner der Erweiterung mit npm install; das Typenpaket @minimap/extension-api liegt dort unter vendor/.',
        '6. Prüfe das Manifest mit validate_manifest und baue mit build_extension.',
        '7. Lade sie mit reload_extension neu und lies Zustand und Ladefehler mit extension_status.',
        '',
        'Ändere nichts an der Konfiguration von Claude Code.'
      ].join('\n')
  }
}
