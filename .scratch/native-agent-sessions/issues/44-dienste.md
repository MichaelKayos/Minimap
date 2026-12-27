# 44: M17 · Mehrere Entwicklungsprozesse parallel betreiben

**What to build:** Server, Testläufe und weitere Dienste über die vorhandene Terminalverwaltung starten und in der Begleitfläche verfolgen.

**Type:** task

**Blocked by:** 43

**Status:** needs-triage

## Abnahmekriterien

- [ ] Mehrere benannte Prozesse können parallel laufen. Statuswort, Laufzeit, Arbeitskopie, erkannte Ports, Erreichbarkeit und Exit-Code sind je Dienst sichtbar, soweit verfügbar.
- [ ] Ein Chatwechsel lässt die Prozesse weiterlaufen. Die Rückkehr verbindet die Ansicht mit dem vorhandenen Prozess. Beim Neustart werden keine Dienste doppelt gestartet.
- [ ] Stoppen und Neustarten betreffen nur eigene Prozesse. Portkonflikte, Absturz und Fensterschluss sind mit lokalen Testdiensten abgedeckt.

## Comments
