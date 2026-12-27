# 26: Parallele Beiträge und Teamübergaben

**What to build:** Nach Bereitstellung des Teamdienstes lokale Vorschläge mit bestätigter Vorschau zwischen Rechnern übergeben. Persönliche Einstellungen und Sessions bleiben lokal.

**Type:** task

**Plan:** [Entscheidungen D4, D5, D14, D16](../spec.md#bedienung) · [Arbeitsvertrag und PR-Abgleich](../specs/autopilot.md) · [Prüfwege](../../projektkarte/prototype/projektkarte/README.md)

**Blocked by:** 04, 19, 24, 25, workflows/26

**Status:** needs-info

## Umsetzungsschnitt

Den lokalen Vergleich aus [04](04-revisionen.md) und [24](24-ideen.md) übernehmen. Erst nach Freigabe des Koordinationsdienstes in workflows/26 die Übergabe zwischen zwei Rechnern anbinden. Vor dem Senden Vorschau, Empfänger und Rechte am aktuellen Stand prüfen. Keine gemeinsame Steuerung der Ursprungssession.

## Abnahmekriterien

- [ ] Wird ein lokal geprüfter Vorschlag auf einem anderen Rechner vor dem Versand überholt, verlangt die Übergabe einen neuen Vergleich. Die Vorschau zeigt nur die freigegebene Änderung.
  - Prüfung: critical · Ein veralteter Vorschlag muss erneut geprüft werden · manual
- [ ] Eine Übergabe ist auch ohne laufende Ursprungssession lesbar. Fehlende Teamverbindung zeigt den letzten bekannten Stand und verspricht keine exklusive Übernahme.
  - Prüfung: critical · Der Empfänger sieht keine lokale Sessionkennung · manual
- [ ] Der folgende Prüfweg ist mit Stand, Ergebnis und verbleibenden Grenzen dokumentiert.
  - Prüfung: review · Zwei simulierte Clients, konkurrierende Änderung, widerrufener Zugriff und Wiederverbindung · manual

## Comments

21.12.2026 · Zurückgestellt. Lokal über 04 und 24. Fernübergabe wartet auf den Koordinationsdienst aus workflows/26 und #72.
