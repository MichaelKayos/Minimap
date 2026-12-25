# Nachprüfung: Projekt ohne Minimap abfragen (geteilte-domaene/15, 10)

Nachgeprüft am 25. Dezember 2026 durch die Review-Sitzung auf `6de7ca68a` (Behebung `c831562c4`, Vorlage `923ab6c36`). Zu den Befunden in `projekt-kit-erster-stand.md` auf `pr-369/stand`.

**Der P1 (Befund 1) ist weg.** Nachgestellt mit der eingecheckten Vorlage, je mit und ohne `--json`: Unlesbares endet mit Exit 1 und nennt den Grund, auch in Fällen, die der Befund nicht nannte (Verweis als `issues/`, toter Verweis, fehlender Basisordner, Ticket ohne UTF-8). Ein wirklich falscher Aufruf endet weiter mit Exit 2.

| Befund | Stand |
| --- | --- |
| 2, 3, 5, 6 | behoben |
| 4 | **nicht behoben:** Ticket geteilte-domaene/17 hat weiter kein Kriterium für Pull Requests in `stand` und `blocker` |
| 7 | behoben: 990 000 Klammern in 94 ms, 247 500 Zaunzeilen in 679 ms; altes und neues Ergebnis gleich über 3159 Dateien und 300 000 Zufallstexte |

## KIT-N1. P2 · Eine weitere quadratische Stelle in featureInfo

**Stelle:** src/shared/workflow/markdown.ts, `featureInfo`: `rawAutopilot.replace(/[ \t]+#.*$/, '')`

**Befund:** Älter als das Paket (always-on-agents/20), gleiche Folge wie Befund 7: `autopilot: a`, viele Leerzeichen und `x` im Kopf einer spec.md. `stand` braucht bei 50 000 Leerzeichen 1,3 s, bei 100 000 5,0 s, bei 200 000 21,3 s.

**Vorschlag:** Die erste Stelle mit `/[ \t]#/` suchen, dort abschneiden, `trimEnd`. Den Zeittest um eine spec.md erweitern.

**Nicht geprüft:** Ordner ohne Leserechte (der Container läuft als root), Windows und macOS.
