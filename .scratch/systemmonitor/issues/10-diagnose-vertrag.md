# 10: Diagnosegrenzen unter Last und bei Hostwechsel prüfen

**What to build:** Den Referenzfall der Diagnostik mit zwei Umgebungen und einem verzögerten Anbieter als wiederholbare Integration absichern.

**Type:** task

**Plan:** [Diagnostik, Entscheidungen 1–7](../specs/diagnostik.md) · [Schichten](../../../docs/howto/architektur-einstieg.md)

**Blocked by:** 07, 08, 09

**Status:** needs-triage

## Abnahmekriterien

- [ ] Alle freigegebenen Quellen haben eine belegbare Herkunft. Ein Zugriff aus der anderen Umgebung liefert keine Projektdetails.
  - Prüfung: review · Der Test wechselt die Reihenfolge der beiden Fenster und prüft beide Leserichtungen. · manual
- [ ] Hostfehler, Widerruf und Neustart verfälschen weder das fachliche Ergebnis noch den Zustand im Monitor.
  - Prüfung: critical · Ein unterbrochener Aufruf zeigt unbekannten Ausgang. Eine Wiederverbindung verdoppelt keine Zustellung. · manual
- [ ] Der zusätzliche Speicher ist begrenzt und die Abmeldung hinterlässt keine Timer oder Beobachter.
  - Prüfung: review · Lastprobe über zehn Öffnungszyklen mit gleichem Ressourcenstand am Ende. · manual

## Comments

21.12.2026 · Folgeauftrag. Kein Netzwerkexport und kein Zugriff auf echte Nutzerdaten für die Prüfung.
