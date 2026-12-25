# 75: Agenten aus `.minimap/agents/` lesen

**What to build:** Die Agent-Runtime liest die Agenten einer Umgebung aus dem Projektordner, in beiden Formen des Profils, und führt sie als untätige Einträge.

**Type:** task

**Blocked by:** 74, 71, workflow-board/68

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 6 · Entscheidungen 35, 36, 48, 97, 154

**Anforderungen:** A16

## Abnahmekriterien

- [ ] Ein Agent als Datei `.minimap/agents/<id>.md` und einer als Ordner mit `profile.md` erscheinen in der Agenten-Verwaltung; ein ungültiges Profil erscheint mit einem Grund als Wort und startet nichts.
  - Prüfung: standard · Test mit Fällen unter `fixtures/agents/` · manual
- [ ] Der Ordner trägt `profile.md`, `tree.json`, `memory/*.md` und `tools/<name>/`; fehlt `tree.json`, gilt der mitgelieferte Baum. Ein Baum mit unbekanntem Knoten ergibt „Verhalten fehlerhaft“ als Wort.
  - Prüfung: standard · Test je Fall · manual
- [ ] Gibt es beide Formen für dieselbe Kennung, zeigt Minimap „doppelt“ als Wort, und der Agent ruht.
  - Prüfung: critical · Test mit beiden Formen · manual
- [ ] Minimap verschiebt bestehende Dateien nie von selbst (E48).
  - Prüfung: critical · Test: Nach dem Lesen ist der Ordner unverändert · manual
- [ ] Legt Minimap den Ordner eines Agenten an, schreibt es eine `.gitignore` hinein, die `journal/` und `work/` ausnimmt.
  - Prüfung: standard · Test: neuer Agent, Datei vorhanden · manual
- [ ] Ein gelesener Agent führt nichts aus, bis er aktiviert ist.
  - Prüfung: critical · Test: geklonter Ordner mit Agent, kein Lauf, kein Takt · manual

## Comments
