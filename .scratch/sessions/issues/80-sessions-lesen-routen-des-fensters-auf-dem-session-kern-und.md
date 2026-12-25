# 80: Sessions lesen: Routen des Fensters auf dem Session-Kern und Übersicht über mehrere Ordner

**What to build:** Das Fenster liest Sessions über dieselben Handler wie jeder andere Aufrufer, und die Übersicht über mehrere Ordner ist eine Operation.

**Type:** task

**Blocked by:** agenten-zugriff/54, agenten-zugriff/38, workflow-board/68, 72, agent-harness/11

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 75, 76, 100, 114, 146, 97, 107

**Anforderungen:** A2, A4, A5

Einträge (8): `sessions.list`, `sessions.history`, `sessions.overviews`, `native.overview`, `native.list`, `native.snapshot`, `native.replay`, `native.unsubscribe`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/b-sessions.md), Gruppe SL1. Die Operationen `sessions.list`, `get`, `watch` und `read` baut 72, `sessions.timeline` baut agent-harness/11. Dieses Ticket baut nur den Rest: die Routen des Fensters auf diesen Handlern (`sessions.history` und der lesende Teil von `native.snapshot` fallen auf `sessions.read`; die Anmeldung in `native.snapshot`, `native.replay` und `native.unsubscribe` fallen auf den Strom `sessions.timeline`, das Abbestellen ist sein Ende) und `sessions.overviews` über mehrere Ordner.

**Baut auf:** Pull Request #358 (Remote Control), seit dem 24. Dezember in `main`; #358 legt mit `sessions-elsewhere.ts` und `status-watchers.ts` eine zweite Liste an, die im Register aufgeht.

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Ein Aufrufer unter der Stufe der Tabelle wird mit einem geschlossenen Grund abgewiesen; keine Antwort enthält ein Geheimnis (Schlüssel, Token).
  - Prüfung: standard · Test je Art von Aufrufer und Stufe · manual
- [ ] Was heute nur als Ereignis antwortet, antwortet als Ergebnis oder als Strom mit Momentaufnahme; ein Paar aus Beobachten und Abbestellen wird ein Strom.
  - Prüfung: standard · Test je betroffener Operation · manual
- [ ] `sessions.overviews` wird `sessions.list` über mehrere Ordner: Der Besitzer bekommt alle zuletzt geöffneten Ordner, jeder andere Aufrufer nur die Ordner, in denen er die Stufe der Tabelle hat. Kein Zähler verrät einen Ordner ohne diese Stufe.
  - Prüfung: critical · Test mit zwei Ordnern und einem Aufrufer mit Stufe in nur einem · manual
- [ ] `sessions.list`, `native.overview` und `native.list` zeigen im Katalog auf einen Eintrag; ihre Ereignisse `sessions.changed`, `sessions.overviews-changed` und `native.overview-changed` ersetzt der Strom `sessions.watch`.
  - Prüfung: standard · Test: Start und Ende einer Session kommen im Fenster über den Strom an · manual
- [ ] Lesen braucht keine Schreibreservierung: `native.snapshot` macht kein Fenster zum Bediener, und ein zweiter Leser bekommt kein `busy`. Bediener wird, wer schreibt (71).
  - Prüfung: standard · Test: zwei Leser und ein Schreiber an einer nativen Session · manual

## Comments
