# EnvironmentService je Profil

Umsetzung in [PR #34](https://github.com/Luis85/Minimap-Fork/pull/34) auf [PR #33](https://github.com/Luis85/Minimap-Fork/pull/33) · [Zielarchitektur](../../../docs/architecture.md#zielarchitektur) · Ausgangsstand `456b312106`

## Welches Problem lösen wir?

Ein Fenster öffnet Ordner A. Ein zweites Terminal startet Arbeit in A. Das Fenster schließt. Die Arbeit kann weiterlaufen, während die Quellen ihrer Umgebung bereits enden. Umgekehrt darf ein einmaliger Lesezugriff weder Beobachter am Leben halten noch A in der Projektliste eines gekoppelten Geräts sichtbar machen.

Die Zielarchitektur braucht eine eindeutige Antwort auf drei verschiedene Fragen. Ist der Ordner offen? Darf dieser Aufrufer ihn sehen? Welche Dienste stehen für diesen Aufruf bereit?

## Bestand und Grenze

| Verantwortung | Vor #34 | Bleibt erhalten |
| --- | --- | --- |
| Ordner und Fenster | [Öffner](../../../src/main/environment/open-environment.ts) prüft den realen Pfad, führt Öffnungen ohne Fenster und ergänzt die Fenster aus dem Register. | Pfadprüfung, Rückfragen, Fensterwechsel und Verlauf |
| Dienste | [Auflöser](../../../src/main/environment/environment-services.ts) teilt Instanzen, startet `fromOpening`, hält temporäre Aufrufe und beendet Dienste mit dem Signal der Öffnung. | [Port EnvironmentServices](../../../src/main/ports/environment-services.ts) und seine fachlichen Fabriken |
| Übergänge | [Zusammenbau](../../../src/main/app/phases/windows.ts) meldet Öffnen und Schließen. Der Auflöser liest die gesamte Liste erneut. | Zusammenbau verbindet Quellen und Verbraucher. |
| Zugriff | [Tor](../../../src/main/app/agent-api-wiring.ts) prüft den Aufrufer. Im Serverbetrieb öffnet ein gültiger Client-Aufruf bei Bedarf die Umgebung. | E80, E199, E217 und E320 im [Entscheidungsprotokoll](zielarchitektur.md). Ein Session-Token bleibt an die eigene Umgebung gebunden. |
| Fachzustand | Der SessionService schreibt das Session-Register. Der [PluginService](plugin-service.md) führt den Zustand der Erweiterungsinstanzen. | Beide behalten ihre Zuständigkeit. Der EnvironmentService startet weder Sitzungen noch Plugins. |

## Bestätigte Verantwortung im Kern

[ADR 0073](../../../docs/adr/0073-environmentservice-je-profil.md) hält E418 bis E420 fest. Die Zuständigkeiten und die Lebensdauer sind entschieden.

```mermaid
flowchart LR
  W["Fensterregister"] -->|Anmelden und abmelden| E["EnvironmentService je Profil"]
  T["Tor und Serverstart"] -->|Geprüfte Öffnung| E
  E -->|Prüft laufende Arbeit| A["Sessions, Terminals, Erweiterungen und Workflow-Aufträge"]
  E -->|Erste Öffnung und letztes Ende| R["EnvironmentServices"]
  R --> D["Fachdienste und Quellen"]
  E -->|Offene Ordner| P["PluginService und Aufsicht"]
  E -->|Vom Menschen gewählt| G["Geräte und Wiederherstellung"]
```

Der [Öffner](../../../src/main/environment/open-environment.ts) erzeugt im Zusammenbau je Profil einen [EnvironmentService](../../../src/main/environment/environment-service.ts). Er reicht die Ordnerprüfung hinein und die Methoden des Dienstes weiter. Das Fensterregister verwaltet die Fenster. Der Dienst allein führt die Öffnungsgründe.

### Interner Vertrag

| Aufruf | Wirkung |
| --- | --- |
| `windowOpened(root)` | Liefert je Fenster eine einmalig wirksame Freigabe über `dispose()`. |
| `openWithoutWindow(path, stillWanted, by)` | Prüft den Ordner und vor der Übernahme nochmals die Gültigkeit. Ein expliziter Start und jede Client-Kennung zählen je Ordner einmal. |
| `clientRevoked(clientId)` | Entfernt die Zuordnung auch dann, wenn das Speichern des Widerrufs scheitert. |
| `openEnvironments()` | Alle offenen Ordner, je Ordner einmal, Fenster zuerst. Das Lesen löst keine Prüfung aus. |
| `chosenEnvironments()` | Nur Ordner mit einem Fenster oder einer ausdrücklichen menschlichen Wahl ohne Fenster. Gerätezugriff bleibt zusätzlich an die Rechte des Geräts gebunden. |
| `opened`, `closed`, `visibilityChanged` | Der Zusammenbau verbindet die ersten beiden Meldungen mit dem Auflöser. Die dritte aktualisiert die Wiederherstellung unabhängig von den Fachdiensten. |

**Laufende Arbeit.** Für alle Anbieter zusammen gibt es kein gemeinsames Endereignis. Nach dem letzten Halter fragt der Dienst deshalb [die vorhandenen Zähler und Sessions](../../../src/main/quit/folder-work.ts) für diesen Ordner ab. Bei laufender Arbeit oder unklarem Status folgt [zwei Sekunden nach der Antwort](../../../src/main/environment/retained-work.ts) eine neue Prüfung. Bleibt die Antwort unklar, bleiben die Dienste erhalten. Bei einer erneuten Übernahme endet die Prüfung. Wer neue Arten von Arbeit hinzufügt, muss sie ab der Annahme bis zum Ende in der Abfrage berücksichtigen.

**Identität.** Innerhalb eines Profils gilt der geprüfte reale Ordner mit dem Plattformvergleich des Datei-Ports. Zwei Namen für denselben Ordner ergeben eine Umgebung. Ein eigener Worktree mit eigenem realen Pfad bleibt getrennt. Jede erneute Öffnung nach dem letzten Ende erhält eine neue interne Kennung. Eine späte Freigabe, ein verspätetes Prüfergebnis und ein altes Signal betreffen nie die neue Öffnung. Es gibt keine persistente zweite Projekt-ID.

**Schließen.** Vor dem letzten Freigeben gelten die bestehenden Rückfragen und die Regeln aus [ADR 0025](../../../docs/adr/0025-schliessen-legt-das-fenster-in-den-tray.md). Ein verborgenes Tray-Fenster bleibt angemeldet. Kurzlebige Aufrufe und Abos folgen dem bisherigen Auflöser. Sie können eine temporäre Dienstinstanz nutzen, ohne aus einem geschlossenen Ordner eine offene Umgebung zu machen. Ein Wächter, ein Abonnement oder ein von der Öffnung gestarteter Monitor hält seine eigene Quelle nie selbst offen. Beim Beenden des Kerns entscheidet weiterhin `quit` nach [ADR 0059](../../../docs/adr/0059-kern-ohne-fenster-mit-lokaler-tuer.md) und [ADR 0071](../../../docs/adr/0071-der-server-ist-die-engine.md).

**Widerruf.** Das Tor sperrt den Zugriff sofort und meldet das Ende der Client-Zuordnung. Der Dienst entfernt genau den zugehörigen Öffnungsgrund. Ein anderer Client und bereits angenommene Arbeit behalten ihre eigenen Gründe. Ein Widerruf während der Ordnerprüfung verhindert, dass deren Ergebnis nachträglich eine Öffnung anlegt.

**Sichtbarkeit.** Der Besitz einer Öffnung verleiht keine Rechte. Für den Client zählt seine geprüfte Zuordnung, kein vom Aufrufer frei gewählter Pfad. Der Dienst benötigt weder ein Token im Klartext noch eine Liste der Rechte. Die Geräteansicht und die Wiederherstellung verwenden nur die menschliche Auswahl. Die Liste der zuletzt geöffneten Ordner bleibt ein eigener Verlauf. Ein Wechsel von „nur Client“ zu „vom Menschen gewählt“ löst keinen zweiten Start aus.

## Bestätigte Entscheidungen und Alternativen

| Frage | Entscheidung und Grund | Alternative und Folge |
| --- | --- | --- |
| Wer führt den Bestand? | Ein EnvironmentService je Profil entscheidet über Öffnung und Sichtbarkeit. Der vorhandene Auflöser behält die Dienste. So kann er weiter temporäre Aufrufe bedienen. | Getrennte Listen beibehalten und Meldungen schärfen. Das spart Umbau, lässt aber die Verantwortung für das letzte Ende verteilt. Ein gemeinsamer Gesamtdienst würde auch alle Fabriken und Fachdaten koppeln. |
| Was überlebt das letzte Fenster? | Eine ausdrückliche Öffnung ohne Fenster und laufende gebundene Arbeit halten die Umgebung. Ein Job hält nur die Laufzeit, keine Sichtbarkeit. | Nur die bisherigen fensterlosen Öffnungen erhalten. Ein laufender Auftrag kann dann beim Schließen des letzten Fensters seine Quellen verlieren. |
| Was beendet Widerruf? | Das Tor entzieht sofort den Zugriff. Der Dienst entfernt den zugehörigen Öffnungsgrund. Andere Clients und angenommene Arbeit bleiben unabhängig. | Die Öffnung wie bisher bis zum Kernende oder festgestellten Wegfall des Ordners behalten. Einfacher, aber verwaiste Dienste können weiterlaufen. |

## Umsetzung mit vorhandenen Tickets

1. **Bestehende Garantien sichern.** [agenten-zugriff/47](../../agenten-zugriff/issues/47-umgebungen-ohne-fenster-serve-folder-und-ordner-aus-tokens.md) und [54](../../agenten-zugriff/issues/54-ein-aufloeser-vom-aufrufer-zu-den-diensten-seiner-umgebung-m.md) stehen bereits in der Prüfspalte. Ihre Tests für Serverstart, Aufrufer, gemeinsame Dienste und Abbau sind die Ausgangsbasis. [workflow-board/68](../../workflow-board/issues/68-e2e-die-folge-der-hypothese-gegen-einen-kern-ohne-fenster.md) bleibt die durchgehende Probe.
2. **Bestand umstellen.** [architecture/168](../issues/168-environment-service.md) deckt nur die bisher fehlende Verantwortung für Öffnungsgründe, Sichtbarkeit und das letzte Ende ab. [Diensttests](../../../tests/unit/main/environment/environment-service.test.ts) prüfen beide Öffnungsreihenfolgen, getrennte Profile, doppelte Freigaben und zehn Wiederöffnungen. Die [CLI-Probe](../../../tests/unit/main/app/serve-core.tokens.test.ts) zählt die tatsächlich verbliebenen Wächter bei zwei Clients.
3. **Fachdienste anbinden.** [dateien/95](../../dateien/issues/95-dateien-ohne-fenster-ordnerwaechter-und-vorschau-haengen-an.md) und [96](../../dateien/issues/96-dateien-ohne-fenster-dateiliste-textsuche-und-markdown-index.md) sind in [PR #47](https://github.com/Luis85/Minimap-Fork/pull/47) zusammengeführt. Der Auflöser beendet Wächter, Vorschau, Dateiliste, Textsuche und Markdown-Index mit der Umgebung. Keiner dieser Dienste ist ein Öffnungsgrund. [workflow-board/75](../../workflow-board/issues/75-die-ruecknahme-der-schnellen-abnahme-haengt-an-der-umgebung.md) und [77](../../workflow-board/issues/77-der-monitor-der-workflow-laeufe-lebt-mit-der-umgebung-nicht.md) liefern Gegenproben für Rücknahme und Monitor. Die beiden schon zur Prüfung stehenden Tickets werden nicht erneut implementiert.
4. **Übergänge prüfen.** [sessions/105](../../sessions/issues/105-nur-der-session-dienst-schreibt-ins-register.md) bleibt für den einzigen Schreiber zuständig. [erweiterungen/48](../../erweiterungen/issues/48-host-lebenszyklus.md) und [49](../../erweiterungen/issues/49-renderer-und-anbieter.md) prüfen Instanzwechsel. [remote-control/369](../../remote-control/issues/369-ein-weg-fuer-app-und-server.md) prüft die Geräteansicht. [prozesse-und-zusammenbau/22](../../prozesse-und-zusammenbau/issues/22-beenden-und-schliessen.md) behält die Regeln zum Beenden.

Kein bestehendes Ticket erhält durch die Umstellung einen neuen Blocker, Status oder Haken. Ein zusätzlicher öffentlicher CLI-, MCP- oder IPC-Befehl ist für diese Umstellung nicht erforderlich.
