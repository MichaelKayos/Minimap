---
stage: verify
---

# 07: Konformität und Architektur automatisiert prüfen

**What to build:** Einen minimalen direkten Anbieter und einen ausfallenden Fake über die gemeinsame Schnittstelle testen.

**Type:** task

**Blocked by:** 06

**Status:** ready-for-agent

[Grundlage](../specs/architektur.md) · [Lieferplan](../specs/lieferplan.md) · Grundlage

## Abnahmekriterien

- [x] Der Fake benötigt weder Authentifizierung noch Attach oder Verlauf. Je gemeldeter Fähigkeit greifen zusätzliche Tests.
- [x] Negative Lint-Tests blockieren SDK- und Adapterimporte außerhalb ihrer Schicht und Anbieternamen in gemeinsamen Zugriffsentscheidungen.

## Comments

12. Dezember 2026 · Im dritten Lauf von `npm run check` scheiterten vier ESLint-Fälle in offene-dialoge, provider-grenzen, speicher-der-oberflaeche und v-html-abgesichert sowie setup.test.ts am Zeitlimit (30.000 bzw. 5.000 ms). Bei einem Worker bestanden alle 47 Fälle der fünf Dateien. Die gemeinsame Suite prüft mit cbe3e2585 auch gemischte Anbieter und den unabhängigen Ausfall beider Arten.

12. Dezember 2026 · Welle 2, dc7144a0 und 549ad2ad. 18 gezielte Tests und 122 Lint-Fälle grün. Gemeinsame Prüfung folgt.

12. Dezember 2026 · Welle 2 im freigegebenen Integrationslauf. Prüfungen auf dem gemeinsamen Stand folgen.

13. Dezember 2026 · Welle 2 mit dc7144a0, 549ad2ad, cbe3e2585. [Gesamtprüfung, Fehlläufe und Nachlauf](../specs/abnahme-2026-12-13.md). `npm run check` und beide Änderungsprüfungen bestanden. Fake-Stufe in vier Gruppen, letzte Gruppe nach Inbox-Fehler wiederholt, danach 216/216. Der minimale Direktanbieter und ein gemischter Adapter nutzen dieselbe Suite. Weitere Anbieter müssen ihre eigenen Fähigkeiten belegen.
