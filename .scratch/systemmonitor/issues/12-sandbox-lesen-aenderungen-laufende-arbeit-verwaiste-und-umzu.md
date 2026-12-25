# 12: Sandbox lesen: Änderungen, laufende Arbeit, Verwaiste und Umzug

**What to build:** Die Änderungen und die laufende Arbeit einer Sandbox, die verwaisten Sandboxes und die Sandboxes, die gerade gelöscht werden oder umziehen, sind über Fenster, CLI und MCP lesbar.

**Type:** task

**Blocked by:** agenten-zugriff/54, agenten-zugriff/38, workflow-board/68

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 130, 97, 107

**Anforderungen:** A2, A4, A5

Einträge (6): `sandbox.changes`, `sandbox.work`, `sandbox.removing`, `sandbox.orphans`, `sandbox.foreignWriters`, `sandbox.moving`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/c-uebrige.md), Gruppe UE-1.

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
- [ ] Welche Sandbox ein Aufrufer nennen darf, hängt nicht mehr daran, was ein Fenster zeigt (`named(path, sender)`): Der Besitzer nennt jede bekannte Sandbox, ein anderer Aufrufer nur eine, die sein Ordner ist. Ein unbekannter Pfad antwortet mit `unknown` und startet kein Git.
  - Prüfung: critical · Test je Art von Aufrufer; Test mit einem fremden Pfad: kein Git-Prozess · manual
- [ ] `sandbox.removing`, `orphans`, `foreignWriters` und `moving` gelten für das ganze Profil: Ein anderer Aufrufer als der Besitzer bekommt nur die Sandboxes seiner Ordner.
  - Prüfung: critical · Test mit zwei Sandboxes und einem Aufrufer für eine davon · manual

## Comments
