# 24: Kosten lesen: Stand, Preise und Rechnerbezeichnung

**What to build:** Fenster, CLI und Agenten lesen den Stand der Kosten eines Ordners als Ergebnis und als Strom, dazu die Preise und die Bezeichnung des Rechners.

**Type:** task

**Blocked by:** agenten-zugriff/54, agenten-zugriff/38, workflow-board/68, 21

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 119, 97, 107

**Anforderungen:** A2, A4, A5

Einträge (5): `costs.watch`, `costs.unwatch`, `costs.snapshot`, `costs.prices`, `costs.machineLabel`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/b-anbieter-kosten.md), Gruppe PL2. `costs.exportCsv` bleibt beim Fenster (E119): Den Text baut die Oberfläche, der Hauptprozess fragt nur nach dem Ort. Andere Gesichter lesen den Stand über die Operation zu `costs.snapshot`.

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
- [ ] `costs.watch`, `costs.unwatch` und `costs.snapshot` werden eine Operation mit Ergebnis und Strom (`costs.changed`); das Abbestellen ist das Abmelden vom Strom und kein eigener Eintrag.
  - Prüfung: standard · Test: Momentaufnahme, Änderung, Abmelden; kein Eintrag `costs.unwatch` im Katalog · manual
- [ ] `costs.prices` und `costs.machineLabel` gelten für das Profil und antworten auch ohne offene Umgebung (E80).
  - Prüfung: standard · Test gegen einen Kern ohne offene Umgebung · manual

## Comments
