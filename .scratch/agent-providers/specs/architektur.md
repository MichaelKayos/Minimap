# Architektur und Vertrag

[ADR 0020](../../../docs/adr/0020-agent-provider.md) legt die Richtung fest. Der Ausgangspunkt sind [AgentProvider](../../../src/main/ports/agent-provider.ts), [NativeAgentProvider](../../../src/main/ports/native-agent-provider.ts) und [nextAccess](../../../src/shared/sessions/session-access.ts).

```text
Oberfläche → geprüfter IPC-Vertrag → Session-Manager
                                      ├─ Register und lokale Speicherung
                                      ├─ Zugriff und laufende Prozesse
                                      └─ Anbieterregister je App
                                          ├─ Claude Code → Hintergrundjob, Attach, Turns
                                          └─ Codex → direktes PTY, nativer App Server
```

Vertragsskizze für den Hauptprozess. Die Implementierung erhält Marken und Valibot-Schemas an den Rändern.

```ts
interface AgentProvider {
  descriptor: ProviderDescriptor
  availability: AvailabilityProvider
  accounts?: AccountProvider
  discovery?: SessionDiscovery
  history?: HistoryProvider
  configuration?: ConfigurationProvider
  usage?: UsageProvider
  terminal?: TerminalProvider
  native?: NativeAgentProvider
  turns?: AgentTurns
}

type TerminalProvider =
  | { strategy: 'background', jobs: BackgroundSessions }
  | { strategy: 'direct', launch: DirectTerminal }

type Target = { instanceId: InstanceId, kind: 'terminal' | 'native' }
type Capability = 'confirmed' | 'unconfirmed' | 'unsupported'
```

Ein Angebot enthält Ziel, Zustand, wirksame Optionen, erlaubte Aktionen und typisierte Gründe. Für einen Start prüft der Hauptprozess Fenster, Umgebung, Ziel, Ordner, Optionen und Rechte erneut. Für eine vorhandene Session genügt die Minimap-ID. Der Renderer kann keine Programmdatei, Kommandozeile, fremde Thread-ID oder Zugangsdaten vorgeben. Die vorhandenen Datenwege für Terminalbytes und Chat-Ereignisse bleiben getrennt.

## Was ein Adapter liefert

**Q20 · Module** — Beschreibung und Verfügbarkeit sind Pflicht. Anmeldung, Erkennung, Verlauf, Steuerung, Konfiguration, Terminal, Chat, Verbrauch und Turns sind kombinierbar.

**Q21 · Register** — In compose je App erzeugen. Doppelte Instanz-IDs ablehnen. Beim Auflösen von Zielen keine Fallunterscheidung nach Anbieternamen in der Oberfläche.

**Q22 · Nachweis** — Deklarierte Fähigkeiten mit Version, System und Laufzeitprüfung abgleichen. Nur bestätigte Aktionen ausführen. Ungeprüft und nicht unterstützt unterscheiden.

**Q23 · Wirksamkeit** — Anbieter → Instanz, Konto und Umgebung → Session. Jede Ebene darf einschränken. Den Grund bis zur Oberfläche reichen.

**Q24 · Konfiguration** — Standardisierte Auswahlfelder, Schalter, Textfelder, Bedingungen, Grenzen und Vorgaben. Minimap übersetzt und rendert. Adapter validieren auch abhängige Werte.

**Q25 · Rechte** — Lesen, beaufsichtigt, Arbeitsordner und benutzerdefiniert beschreiben Absichten. Kann der Adapter eine Grenze nicht einhalten, lehnt er ab. Native Optionen und abweichende bestehende Turn-Profile nicht gleichsetzen.

**Q26 · Modelle** — Reihenfolge der Quellen ist aktuelle Liste, geprüfter Cache, versionspassender Katalog, Anbietervorgabe. Aufwand je Modell prüfen. Ein veralteter Katalog sperrt den Standardstart nicht.

**Q27 · Erkennung** — Installationen einzeln ohne Modellaufruf, Login-Dialog oder Konfigurationsänderung prüfen.

**Q28 · Installation** — Offizielle Hilfe, kopierbare Befehle, Version, Updatehinweis und erneute Prüfung anbieten. Installation und Update bleiben beim Nutzer.

**Q29 · Programm** — Automatische Auflösung oder lokal gewählter und geprüfter Pfad. Testen und Zurücksetzen ermöglichen. Das Projekt kann kein Programm festlegen.

**Q30 · Anmeldung** — Vorhandene autorisierte Verbindung, offizieller Login oder unterstützter integrierter Ablauf. Zugangsdaten bleiben im geschützten Hauptprozess oder beim Anbieter.

**Q31 · Deaktivieren** — Neue Starts und Hintergrundabfragen abschalten, Metadaten behalten. Laufende Arbeit vorab anzeigen und ausdrücklich behandeln.

**Q32 · Instanzen** — Anbietertyp, konfigurierte Installation bzw. Profil und angemeldete Identität trennen. Zuerst eine Standardinstanz je erkannter Installation.

**Q33 · Konformität** — Pflichttests für Identität, Verfügbarkeit und Fehler. Je Fähigkeit Start, Abbruch, Besitz, Wiederherstellung, Erkennung, Freigaben, Authentifizierung und Verlauf mit echten Adaptern und Fakes prüfen.

## Schrittweise Integration

**Q101 · Basis** — Integrationsstand feature/native-agent-sessions bei 92ec2dfb. Vor Implementierung spätere Änderungen prüfen. Die native Linie führt Tickets 03–16 weiter.

**Q102 · Umbau** — Bestehendes Verhalten mit Tests erfassen, Verträge einführen, Implementierungen registrieren, Verbraucher umstellen, Codex-Terminal ergänzen und Übergangscode entfernen. Jeder Stand bleibt lauffähig.

**Q103 · Ports** — AgentSessions zunächst als Claude-Hintergrundweg kapseln. Direktstart liefert einen geprüften PTY-Befehl ohne Attach-ID. NativeAgentProvider und AgentTurns behalten ihre eigenen Anfragen und Ergebnisse.

**Q104 · Session-Manager** — Gemeinsamer Einstieg für Liste, Start, Öffnen, Beobachten, Unterbrechen, Stoppen, Fortsetzen, Wechsel, Verzweigen, Übergabe und Archiv. Register, Lebenszyklus, Verlauf und Wiederherstellung bleiben getrennt testbar.

**Q105 · Besitz** — Gemeinsame Reservierung vor dem ersten Warten, dann bestehende Terminal- bzw. Chat-Regeln. Pro Vorgang eine ID und Generation. Späte Ereignisse dürfen keinen Nachfolger freigeben.

**Q106 · Schichten** — Reine Typen und Entscheidungen in shared, Ports in main/ports, Protokolle in main/adapters, Zusammensetzung in app, Steuerung in main/sessions und main/providers. Neue Zonen in fallow ergänzen. Unnötige Umzüge vermeiden.

**Q107 · Grenzen** — ESLint, fallow und negative Testfälle verbieten Adapterimporte im gemeinsamen Ablauf, SDKs außerhalb des Adapters, Protokolltypen im IPC und anbieterspezifische Zugriffsschalter.

**Q108 · Rezept** — Das [Entwicklerrezept](../../../docs/howto/agent-provider.md) führt vom minimalen Fake bis zur Paketprüfung.

**Q109 · Dritter Anbieter** — Ein Fake ohne Konto, Historie, Hintergrundjob und Resume prüft den Direktstart. Danach einen echten dritten Anbieter mit native-agent-sessions/14 qualifizieren.

**Q110 · ACP** — ACP ist eine Adapterstrategie. Jede Laufzeit einzeln prüfen. Das interne Modell bleibt unabhängig vom Protokoll.

**Q111 · SQLite** — Vor Produktion eingebautes SQLite im gepackten Electron auf allen Zielsystemen prüfen. Sperren, Antwortfähigkeit, Migration, Backups, Volltext, Wachstum und Ausfall messen. Den Speicherport unabhängig halten.


## Beispiel für eine Übergabe der Steuerung

1. A steuert den Thread. B beantragt den Wechsel und reserviert den Übergang. Weitere Starts scheitern mit einem Belegt-Grund.
2. Aktiven Auftrag zunächst abschließen oder ausdrücklich unterbrechen. Offene Anfragen gehören zur alten Generation. Den bisherigen Schreiber lösen und die Freigabe beim Anbieter belegen.
3. Identität und Rechte erneut prüfen. Erst dann darf B denselben Thread übernehmen. Scheitert B nach bestätigter Freigabe, bleibt die Session gestoppt. Bei fehlender Bestätigung bleibt sie gesperrt und beobachtbar.
4. Eine verspätete Exit-Meldung von A ändert B nicht. Eine lokale Reservierung beweist keine Exklusivität gegenüber einem externen CLI-Prozess.
