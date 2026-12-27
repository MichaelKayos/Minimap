# Ein Terminal-Modell

Plan zu [ADR 0026](../../../docs/adr/0026-ein-terminal-modell.md), entschieden im Grilling vom 15./16. Dezember 2026 (Q37–Q42). Bezug: [ADR 0024](../../../docs/adr/0024-ein-vertrag-ueber-jede-verbindung-kein-daemon.md), [Systemmonitor](../../systemmonitor/spec.md) (braucht `tree()`).

**Ziel.** Eine `TerminalId`, ein Vertrag `terminal.*`, ein Weg hinein über `terminals`, ein Interface für Prozesse und eine Kernkomponente in der Oberfläche, für alle vier Arten (`attach`, `start`, `direct`, `shell`).

## Tickets

| Nr. | Ticket | Blockiert von |
|---|---|---|
| 73 | [Bug: Direktes Terminal endet beim Neuladen des Fensters](../issues/73-direktes-terminal-endet-beim-neuladen.md) | – |
| 74 | [`tree()` am PTY-Port](../issues/74-prozessbaum-mit-werten-am-pty-port.md) | – |
| 75 | [Job-Objekt: Rechenzeit und Speicher je Terminal](../issues/75-job-objekt-zaehler.md) | 74 |
| 76 | [Ein Weg hinein](../issues/76-ein-weg-in-die-terminals.md) | – |
| 77 | [Ein Vertrag `terminal.*` mit `TerminalId`](../issues/77-ein-vertrag-fuer-alle-terminals.md) | 76 |
| 78 | [Flusskontrolle für alle, direkte Terminals halten](../issues/78-flusskontrolle-und-halten-fuer-alle.md) | 73, 77 |
| 79 | [`TerminalView` und ein Store](../issues/79-terminalview-und-ein-store.md) | 77, 78 |

**Reihenfolge (Q44):** 73 sofort; 74, dann 76, 77, 78, 79. 75 läuft daneben auf einer Windows-Maschine. Danach architecture/112 (ADR 0024).
