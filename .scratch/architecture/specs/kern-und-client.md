# Kern und Client

Plan zu [ADR 0024](../../../docs/adr/0024-ein-vertrag-ueber-jede-verbindung-kein-daemon.md), entschieden im Grilling vom 15. Dezember 2026 (Q1–Q23 im ADR). Schließen in den Tray: [ADR 0025](../../../docs/adr/0025-schliessen-legt-das-fenster-in-den-tray.md), Tickets app-rahmen/78–81. Research: [Zusammenfassung](../research/kern-und-client/zusammenfassung.md) (PR #49, Rex, herdr).

**Ziel.** Der Vertrag geht über jede Verbindung, nicht nur über ein Fenster: zuerst für den Erweiterungs-Host aus PR #49 (Bereich `erweiterungen`, Ticket 12), später vielleicht für einen lokalen Client wie die CLI. Der Kern bleibt im Hauptprozess von Electron; kein eigener Kern-Prozess, kein Daemon.

**Wie weit:** Schritt 1 (Verbindung statt Fenster) und Schritt 2 nur mit MessagePort sind geplant. Der Socket für lokale Clients wartet auf das Grilling 241. Schritt 3 (Kern als eigener Prozess) und Schritt 4 (Daemon) sind verworfen, mit Wiedervorlage (ADR 0024, „Verworfen“).

## Tickets

| Nr. | Ticket | Blockiert von | Für PR #49 nötig |
|---|---|---|---|
| 237 | [Verbindung statt Seite](../issues/237-verbindung-statt-seite.md) | terminal/77 | ja |
| 238 | [Arten von Clients im Vertrag, geprüft im Router](../issues/238-clients-im-vertrag.md) | 237 | ja |
| 239 | [Router über Rahmen, mit Konformitätssuite der Serverseite](../issues/239-router-ueber-rahmen.md) | 238 | ja |
| 240 | [MessagePort-Transport für den Erweiterungs-Host](../issues/240-messageport-transport.md) | 239 | ja (vor erweiterungen/12) |
| 241 | [Grilling: Live-Zugriff von außen auf die laufende App](../issues/241-grilling-live-zugriff.md) | – | nein |
| 242 | [Spike: `dev:web` gegen das echte Backend](../issues/242-spike-dev-web-echtes-backend.md) | 239 | nein |
| 243 | [Lokaler Socket mit Token](../issues/243-lokaler-socket-mit-token.md) | 239, 241 | nein |

**Reihenfolge (Q22, ergänzt durch Q44):** erweiterungen/02 (Spike aus PR #49) und das Terminal-Modell bis terminal/77 ([ADR 0026](../../../docs/adr/0026-ein-terminal-modell.md)) → 237 → 238 → erweiterungen/03–05 → 239 → 240 → erweiterungen/12. Der Tray (app-rahmen/78–81) läuft daneben. 241 hat keine Eile; 242 ruht, 243 wartet auf 241 (Q16).

**Für PR #49 (Bereich `erweiterungen`, noch nicht in `main`):** Q20 dort sagt „per MessagePort zum Erweiterungs-Host“; entschieden ist der Weg über den Hauptprozess (ADR 0024, Q14). Jeder Aufruf der API v1 nennt seinen Ordner statt „aktiver Ordner“ (Q15). erweiterungen/12 bekommt `**Blocked by:** architecture/115`, erweiterungen/03 `architecture/113`, sobald der PR gemergt ist.

237 bis 240 lassen sich einzeln mergen und ändern kein Verhalten der App, bis erweiterungen/12 den Host startet.

## Bewusst nicht jetzt

- **Kern als eigener Prozess** (`utilityProcess` oder Node, Electron als Hülle). Wiedervorlage, wenn ein Absturz im Kern messbar die Fenster mitnimmt oder ein Grilling „Kern ohne Electron“ beschließt.
- **Daemon** (Shells über das Beenden der App hinaus, mehrere Clients je Session, Fernzugriff). Wiedervorlage nur auf ausdrücklichen Wunsch; dann zuerst ein Emulator im Kern (`@xterm/headless` und Serialisieren) statt `shell-replay.ts`, ein schreibender Besitzer je Terminal mit Beobachtern (Muster herdr), entschieden in `nextAccess`.
- **Direkter MessagePort zwischen Fenster und Erweiterungs-Host**: erst nach einer Messung, siehe offene Frage im ADR.
