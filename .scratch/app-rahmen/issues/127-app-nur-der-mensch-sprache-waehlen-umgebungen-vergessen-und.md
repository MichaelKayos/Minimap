# 127: App, nur der Mensch: Sprache wählen, Umgebungen vergessen und zurückholen

**What to build:** Die Sprache der App wählen und eine Umgebung aus „Zuletzt geöffnet“ nehmen oder zurückholen sind Operationen, die das Tor nur vom Fenster annimmt.

**Type:** task

**Blocked by:** agenten-zugriff/54, agenten-zugriff/44, workflow-board/68, 130, 122

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 130, 97, 107

**Anforderungen:** A2, A4, A23

Einträge (3): `app.setLanguage`, `environments.forget`, `environments.restore`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/c-app-fenster-layout.md), Gruppe AP-2. Zwei eigene Operationen. Der Vertragsbereich hat keine rein schreibende Gruppe; dieses Ticket trägt darum die Nummer des früheren Tickets „schreibend im Katalog“.

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Jede Operation trägt das Merkmal „nur der Mensch“: Das Tor nimmt sie nur von `owner` an und weist jeden anderen Aufrufer ab, auch mit `control`.
  - Prüfung: critical · Test je Operation und je Art von Aufrufer · manual
- [ ] `app.setLanguage` fällt auf `settings.set` aus 122 (Schlüssel der Sprache, Geltung `app`); es entsteht keine eigene Operation.
  - Prüfung: standard · Test: Die Route des Fensters ändert denselben Wert wie `settings.set` · manual
- [ ] `environments.forget` nimmt nur den Eintrag aus „Zuletzt geöffnet“; der Ordner und seine Daten im Profil bleiben, und `environments.restore` holt genau den eben entfernten Eintrag zurück.
  - Prüfung: critical · Test: Nach `forget` und `restore` ist die Liste wie davor, und kein Ordner ist geändert · manual

## Comments
