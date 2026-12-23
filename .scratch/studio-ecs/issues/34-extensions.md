# 34: Nutzererweiterungen mit ECS verbinden

**What to build:** Das Erweiterungspaket erhält einen typisierten Adapter zum gemeinsamen Katalog. Registrierung und Datenzugriff sind getrennte Fähigkeiten.

**Type:** task

**Plan:** [Entscheidungen D3, D6, D12](../spec.md#bedienung) · [Arbeitsvertrag und PR-Abgleich](../specs/autopilot.md) · [Prüfwege](../../projektkarte/prototype/projektkarte/README.md) · [App, Kern und Plugins](../../architecture/specs/plugin-app-core.md)

**Blocked by:** 33, erweiterungen/26, erweiterungen/35, testarchitektur/95, erweiterungen/51

**Status:** ready-for-agent

## Umsetzungsschnitt

Den Erweiterungs-Host aus #289 mit einem typisierten Adapter anbinden. Keine neue Plugin-Laufzeit. Der Anbieter erhält nur freigegebene Projektionen. Ein deaktiviertes Modul hinterlässt weder Listener noch aktive Beiträge.

Ein reines Anzeige-Plugin darf keinen Workflow-Eingriff erhalten. Die Anbieterwahl bei A mit z und B mit a,z muss in B unabhängig von der Öffnungsfolge a.B ergeben. Vor dem Abschalten registrierte alte Handler dürfen danach keine Meldung erhalten.

## Abnahmekriterien

- [ ] Eine fremde Erweiterung definiert Prüfbedarf für Schritt und Ticket ohne Sonderfall im Kern. Ein zweiter Anbieter findet den Typ und kann erlaubte Daten lesen.
  - Prüfung: critical · Das zweite Modul erkennt die freigegebene Komponente · manual
- [ ] Abschalten trennt alle Abos und blendet Beiträge aus. Erneutes Laden erhält Daten ohne doppelte Systeme. Ein Hostabsturz bleibt auf den Host begrenzt.
  - Prüfung: critical · Nach erneutem Laden reagiert genau ein Listener · manual
- [ ] Der folgende Prüfweg ist mit Stand, Ergebnis und verbleibenden Grenzen dokumentiert.
  - Prüfung: review · Test mit zwei Erweiterungen, deaktiviertem Eigentümer und unerlaubtem Schreibversuch · manual

## Comments

21.12.2026 · Übergabe an den Autopilot. Fähigkeitsvertrag und Host aus #289 abwarten.
