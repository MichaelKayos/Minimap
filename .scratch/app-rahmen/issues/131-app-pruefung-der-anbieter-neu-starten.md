# 131: App: Prüfung der Anbieter neu starten

**What to build:** `app.recheckProviders` und `app.recheckClaude` werden eine Operation des Katalogs mit `control`, die die Prüfung der Anbieter neu startet (E174).

**Type:** task

**Blocked by:** 126, agenten-zugriff/54, workflow-board/68

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 97, 107, 119, 174

**Anforderungen:** A2, A4, A11

Einträge (2): `app.recheckClaude`, `app.recheckProviders`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/c-app-fenster-layout.md), Frage A1, entschieden mit E174: schreibend mit `control`, weil die Prüfung die CLIs der Anbieter startet. Die Operation gehört fachlich zum Bereich Anbieter. Sie gilt für das ganze Profil wie die lesenden Operationen aus 126; dass dafür `control` in einem Ordner genügt, folgt deren Regel und ist nicht eigens entschieden.

## Abnahmekriterien

- [ ] Eine Operation startet die Prüfung aller Anbieter neu, und `app.recheckClaude` fällt darauf. Die Routen des Fensters rufen denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Die Operation ändert keine gespeicherten Daten; das Ergebnis der Prüfung kommt über die Ströme des Status aus 126.
  - Prüfung: standard · Test: Profil vor und nach dem Aufruf gleich; Element im Strom · manual
- [ ] Ein Aufrufer ohne `control` in mindestens einem Ordner wird mit einem geschlossenen Grund abgewiesen (E174); die Prüfung startet dann nicht.
  - Prüfung: critical · Test je Art von Aufrufer und Stufe: Die Prüfung der Anbieter läuft nur nach einem erlaubten Aufruf · manual

## Comments
