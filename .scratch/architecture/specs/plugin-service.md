# PluginService je Profil

[ADR 0072](../../../docs/adr/0072-pluginservice-je-profil.md) · [Zielarchitektur](../../../docs/architecture.md#zielarchitektur) · Aufbau auf PR 30, `8e099c6d12`

## Was darf der Host jetzt verwenden?

**A1** Ein Dienst je Profil verbindet den Schalter der Kern-Erweiterungen mit der Aufsicht. Nur ein lebender, angemeldeter Haupt-Teil erfüllt eine Kernabhängigkeit. Ein Stellvertreter genügt dafür. Ein Startfehler entfernt das Angebot und löst den Abgleich auch ohne Änderung der Einstellungen aus. Ein später Fehler des vorigen Bereichs darf den neuen nicht beenden.

**A2** Kern und Nutzer-Hauptteile teilen die drei Zustände. Für den Nutzer-Host gelten die folgenden Übergänge. `key` ist die ID im Profil oder `<id>.<scope>` im Ordner. Der Lader entscheidet weiterhin, welche Instanz für ein Fenster gilt. Die Aufsicht meldet beim Wechsel zuerst eine leere Menge.

| Beobachtung | Anzeige bei zugelassener Instanz | Gegenprobe |
| --- | --- | --- |
| Manifest mit Hauptteil, noch ohne Hostzuordnung | registriert | Liste öffnen lädt kein Bündel |
| Host nimmt die Instanz in seine Menge auf | startbereit | `enter` allein belegt keinen erfolgreichen Start |
| Aktueller Host bestätigt erfolgreiches `activate` | aktiv | Alte Verbindung und fremde Kennung bleiben wirkungslos |
| Instanz entfällt oder Host endet | registriert, sofern weiterhin sichtbar | Neuer Host beginnt wieder bei startbereit |

**A3** Abgeschaltet, fehlende Abhängigkeit, fehlendes Vertrauen, abgesicherter Start und Fehler behalten ihre eigenen Gründe. Sie haben Vorrang vor der Fortschrittsanzeige. Hauptteil und Fensterteil können unabhängig aktiv sein. Die Liste enthält den Anfangsstand, `user-extensions.lifecycle` liefert Änderungen. Während des Lesens empfangene Änderungen haben Vorrang. Beim Wechsel der Instanz endet auch bei gleicher ID der alte Stellvertreter.

**A4** Das Fenster sendet einzelne Aufträge zum Ein-, Ausschalten und Wiederholen an den PluginService. Ausschalten prüft ungesicherte Arbeit, Vertrauen bleibt an den Inhalt gebunden, Neuladen folgt dem Entwicklungsmodus. Der Dienst besitzt die Rückmeldungen `core`, `parts`, `activated` und die Lesesichten `core`, `coreLifecycle`, `coreFailures` und `lifecycle`. Ein allgemeiner Aufruf zum Starten beliebiger Erweiterungen würde diese Prüfungen umgehen.

## Arbeit und Nachweise

| Bestehende Arbeit | Beitrag | Abschluss |
| --- | --- | --- |
| erweiterungen/47 | Beschreiber, feste und optionale Schalter | Vorhandene Belege in der Prüfspalte behalten |
| [erweiterungen/48](../../erweiterungen/issues/48-host-lebenszyklus.md) | A1, A2. Startfehler, Hostwechsel, Abbau | Schalter, PluginService, Host und Zusammenbau testen. Zehn Wechsel und laufende Aktivierung beim Abbruch prüfen |
| [erweiterungen/49](../../erweiterungen/issues/49-renderer-und-anbieter.md) | A2, A3. Liste, Livezustand und Anbieter je Ordner | Zwei Ordner in beiden Reihenfolgen, Deutsch und Englisch, Tastaturfokus und bestehende Arbeit prüfen |
| erweiterungen/96, 97, 98, 100 | A4. Widerruf, Vertrauensfrage, Werkzeuge, ungesicherte Tabs | Eigene Abnahmen und Abhängigkeiten beibehalten |
| prozesse-und-zusammenbau/15, testarchitektur/94 | Begrenzte Übergaben und Importgrenzen | Bestehende Prüfung um die neuen Übergaben ergänzen |
| erweiterungen/57, 95, 93 | Deklarierte Host-Dienste | Erst Canvas, dann Systemmonitor, danach weitere Migrationen vor Entfernung von `core` |

Die Kette 47 → 48 → 49 bleibt bestehen. Ein lokaler Test ersetzt weder die manuelle Abnahme noch CI. Die parallele Migration der Host-Dienste behält ihre eigenen Voraussetzungen. Keine zweite Ticketserie für dieselben Abnahmen.

## Umsetzung in [PR 33](https://github.com/Luis85/Minimap-Fork/pull/33)

- **E415** Mit `minimap plugins list` oder über MCP mit `call-operation` und `plugins.list` lässt sich der Zustand im gewählten Projekt abfragen. Das Tor prüft Leserecht. Die Auflistung ändert die Auswahl des laufenden Hosts nicht. Ein Anbieter im Projekt kann keine Abhängigkeit des Profils erfüllen.
- **E416** Die Kernliste liest `app.pluginLifecycle` und folgt `app.pluginLifecycleChanged`. Die erste erfolgreiche Aktivierung löst eine Meldung aus. Ein Fehler oder der Abbau entfernt den aktiven Stand.
- **E417** `app.switchPlugin` nimmt ID und Aktion an. Die Einstellung gilt profilweit. Der Laufzeitstand gehört zur Instanz. Abbruch, ein geschlossenes Fenster oder ein Instanzwechsel während der Rückfrage lassen die Wahl unverändert.

[Helle Karte](../research/plugin-app-core/PluginService-light.png) · [Dunkle Karte](../research/plugin-app-core/PluginService-dark.png) · [HTML zum Herunterladen](../research/plugin-app-core/PluginService.html)

Der [EnvironmentService](environment-service.md) bestimmt, wie lange eine Umgebung ohne Fenster lebt. Der SessionService behält den Besitz der Sitzungen gemäß ADR 0066.
