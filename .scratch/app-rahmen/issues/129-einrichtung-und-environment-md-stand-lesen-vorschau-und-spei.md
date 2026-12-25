# 129: Einrichtung und `ENVIRONMENT.md`: Stand lesen, Vorschau und Speichern

**What to build:** Der Einrichtungsstand eines Ordners, der Plan der Einrichtung und `ENVIRONMENT.md` sind über Fenster, CLI und MCP lesbar, und `ENVIRONMENT.md` lässt sich mit Vorschau speichern.

**Type:** task

**Blocked by:** agenten-zugriff/54, agenten-zugriff/38, workflow-board/68, 126

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 122, 130, 97, 107

**Anforderungen:** A2, A4, A11

Einträge (7): `setup.status`, `setup.plan`, `environmentFile.watch`, `environmentFile.unwatch`, `environmentFile.proposal`, `environmentFile.preview`, `environmentFile.save`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/c-einstellungen.md), Gruppe EI-3. Sechs Operationen: `environmentFile.unwatch` ist das Ende des Stroms von `environmentFile.watch`.

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Lesende Operationen verlangen die Stufe der Tabelle, schreibende `control` im Ordner der Wirkung; ein Fehler antwortet mit einem geschlossenen Grund, und nichts bleibt halb geschrieben.
  - Prüfung: critical · Test je Art von Aufrufer und Stufe; Test mit einem Abbruch mitten im Schreiben · manual
- [ ] Was heute nur als Ereignis antwortet, antwortet als Ergebnis oder als Strom mit Momentaufnahme; ein Paar aus Beobachten und Abbestellen wird ein Strom.
  - Prüfung: standard · Test je betroffener Operation · manual
- [ ] `setup.status` liefert als Operation nur den Stand des Ordners (`configured`); `hintDismissed` und `offered` sind Zustand der Oberfläche und bleiben beim Fenster (E122).
  - Prüfung: standard · Test: Antwort der Operation ohne die beiden Felder; bestehende Tests des Hinweises laufen · manual
- [ ] `environmentFile.save` schreibt nur gegen den gelesenen Stand; hat sich `ENVIRONMENT.md` inzwischen geändert, antwortet es mit einem geschlossenen Grund, und die Datei bleibt, wie sie ist.
  - Prüfung: critical · Test mit einer zwischenzeitlich geänderten Datei · manual
- [ ] `setup.plan`, `environmentFile.proposal` und `environmentFile.preview` schreiben nichts; die Einrichtung selbst (`setup.run`) baut 130.
  - Prüfung: standard · Test: Nach jedem der drei Aufrufe ist der Ordner unverändert · manual

## Comments
