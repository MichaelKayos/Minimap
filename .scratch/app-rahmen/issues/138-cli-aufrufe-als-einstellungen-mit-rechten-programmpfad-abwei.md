# 138: CLI-Aufrufe als Einstellungen mit Rechten: Programmpfad, Abweichungen und Variablen

**What to build:** Der gewählte Programmpfad je Anbieter, die Abweichungen der Aufrufe und die Zusatzvariablen aus `cli-calls.json` werden Definitionen mit Geltung `app`, die Rechte tragen; die Werte der Variablen liegen im Schlüsselbund.

**Type:** task

**Blocked by:** 120, 119, 123

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 7 · Entscheidungen 130, 132, 133, 134

**Anforderungen:** A14, A23, A28

Zeilen der Einordnung (3 von 67): `cli-calls.json · programs`, `cli-calls.json · paths.<weg>.entries, extra, profiles`, `cli-calls.json · paths.<weg>.env`. Tabelle: [Einordnung der Profildateien](../../architecture/research/einordnung/d-profildateien.md).

## Abnahmekriterien

- [ ] Die drei Zeilen haben Definitionen mit Geltung `app` und dem Merkmal „trägt Rechte“; der strengste Wert ist kein Pfad (automatische Suche), keine Abweichung (der eingebaute Aufruf) und keine Variable.
  - Prüfung: critical · Regeltest aus 119; Test je Zeile mit beschädigtem Wert · manual
- [ ] Die Werte der Zusatzvariablen (`paths.<weg>.env`) sind von der Art `secret`; derselbe Schritt bringt sie mit dem Baustein aus 123 in den Schlüsselbund.
  - Prüfung: critical · Test mit einem Profil alter Form: kein Klartext nach dem Umzug · manual
- [ ] Kein Aufrufer außer dem Besitzer bekommt einen dieser Werte, auch nicht über CLI oder MCP (E130).
  - Prüfung: critical · Test je Art von Aufrufer · manual
- [ ] Der Umzug ist ein Schritt des Mechanismus aus 120, mit Sicherung der alten Datei; kein Wert geht verloren, und ein zweiter Lauf ändert nichts (A28).
  - Prüfung: critical · Test mit einem Profil alter Form unter `fixtures/`: Werte vor und nach dem Umzug gleich, zweiter Lauf ohne Änderung · manual

## Comments
