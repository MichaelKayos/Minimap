# 06: Fensterübergreifenden Todo-Zugriff anbinden

**What to build:** Verbinde Lese- und Änderungsoperationen sowie die Änderungsmeldung mit einem Renderer-Store.

**Type:** task

**Blocked by:** 05

**Status:** ready-for-agent

Plan: [Persönliche Todos](../specs/umsetzung.md), Q01, Q02, Q03, Q04, Q10, Q18, Q24.

Einstieg über docs/howto/anfrage-oder-ereignis.md, docs/howto/beobachtetes-ding.md, src/shared/contract.

## Abnahmekriterien

- [ ] Der Hauptprozess leitet die Umgebung aus dem Fenster ab und prüft Eingaben. Fremde Ordner und ungültige Befehle werden ohne Schreibzugriff abgewiesen.
- [ ] Erfolg aktualisiert nur betroffene Fenster. Verspätete Antworten nach Umgebungswechsel, doppelte Ereignisse und alte Revisionen überschreiben keinen neueren Stand.
- [ ] Tests für zwei Fenster prüfen Laden, leere Daten, Fehleranzeige, erneutes Laden, Konflikte und Abmeldung der Listener.
- [ ] Die Schnittstelle kann Einzel- und Stapeländerungen einschließlich Rücknahme mit erwarteter Revision speichern. Bei zwei konkurrierenden Fenstern bleibt ein abgewiesener Entwurf zur Korrektur verfügbar. Kein zweiter Schreibversuch auf einen veralteten Stand.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Freigabe durch den Nutzer.
