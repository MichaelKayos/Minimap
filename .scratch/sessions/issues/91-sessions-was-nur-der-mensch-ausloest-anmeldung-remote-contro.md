# 91: Sessions: was nur der Mensch auslöst (Anmeldung, Remote Control, Freigaben, Läufe ohne Aufsicht)

**What to build:** Was im Bereich Sessions Rechte erteilt, anmeldet, Geräte koppelt oder Läufe ohne Aufsicht einrichtet, steht mit dem Merkmal im Katalog, und das Fenster ruft es durch das Tor.

**Type:** task

**Blocked by:** agenten-zugriff/54, agenten-zugriff/44, workflow-board/68, 90

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 114, 116, 119, 146, 97, 107

**Anforderungen:** A2, A4, A23

Einträge (6): `native.remote`, `native.signIn`, `native.cancelSignIn`, `native.signOut`, `native.acceptLogin`, `outsideImport.select`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/b-sessions.md), Gruppe keine (dort „nur Mensch“). Die sechs Einträge gehen heute schon nur aus dem Fenster; neu sind das Merkmal am Katalogeintrag und der Weg durch das Tor. `native.remote` gehört fachlich zu Remote Control und gilt für die App, nicht für einen Ordner; die vier Einträge zur Anmeldung gehören zu den Anbietern (E119), `outsideImport.select` zu Dateien (Hinweis H3 der Erhebung). Die Einträge mit geteilten Teilen stehen in 86, 87 und 89.

**Baut auf:** Pull Request #358 (Remote Control), seit dem 24. Dezember in `main`; `native.remote` nimmt dort auch `start` und den Grund `unbuilt`.

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Jede Operation trägt das Merkmal „nur der Mensch“: Das Tor nimmt sie nur von `owner` an und weist jeden anderen Aufrufer ab, auch mit `control`.
  - Prüfung: critical · Test je Operation und je Art von Aufrufer · manual
- [ ] Die Teile geteilter Einträge, die Rechte erteilen oder Läufe ohne Aufsicht einrichten, sind eigene Operationen mit dem Merkmal (E116): `grant` und `revoke` von `native.mailCommand`; `grant`, `revoke` und `allow` von `native.preview`; `save` und `run` von `native.automation`, beide mit `confirmed: true`; `resume` von `outsideImport.control`.
  - Prüfung: critical · Test je Operation und je Art von Aufrufer · manual
- [ ] `native.remote` wird je Befehl eine Operation (`enabled`, `forget`, `invite`, `device`, `inspect`). Auch `inspect` bleibt beim Besitzer, weil die Antwort Adresse, Einmalcode der Kopplung und Fingerabdruck des Zertifikats trägt; keine dieser Angaben erreicht einen anderen Aufrufer.
  - Prüfung: critical · Test je Befehl mit `external` und `control` · manual
- [ ] Es läuft höchstens eine Anmeldung zugleich, gebunden an den Bereich des Fensters, das den Klick trägt; `native.cancelSignIn` bricht nur die Anmeldung desselben Fensters ab. `native.signOut` antwortet mit `busy`, solange Sessions des Anbieters laufen. Die Erteilung aus `outsideImport.select` (`token`) gilt nur im Bereich des Fensters, das gewählt hat.
  - Prüfung: critical · Test mit zwei Fenstern; Test: Abmelden bei laufender Session; Test: Erteilung in einem anderen Bereich wird abgewiesen · manual

## Comments
