---
stage: verify
---

# 37: Quellen je Persona-Version bewerten und lokal nachvollziehen

**What to build:** Die Person ordnet Forschungsnotizen der Annahme einer Persona-Fassung zu und bewertet ihren Bezug. Beim Vergleich bleiben frühere Einschätzungen erhalten.

**Type:** task

**Blocked by:** 36

**Status:** ready-for-agent

Plan: [A6, A10 und A11](../spec.md) · [R2 und R6](../specs/research-im-studio.md) · [Quellenbeispiel](../specs/akteure.md) · [Entwurf](../../design-studio/prototype/produktstudio-gesamt/clickdummy.html#entwurf)

Die Beziehung verwendet die stabile Persona-ID, den jeweiligen Versionsstand und die lokale Notiz-ID. Zuordnungen, lokale Einschätzung und Testidee bleiben in der App-Ablage der Umgebung. Automatisches Erkennen von Widersprüchen und KI-Vorschläge sind ausgeklammert.

**Früher:** `design-studio/37`

## Abnahmekriterien

- [x] Die Person kann eine zugeordnete Notiz öffnen und für die Annahme im Entwurf als „Stützt“, „Widerspricht“ oder „Kontext“ einordnen oder die Beziehung lösen. Die Originalnotiz bleibt unverändert.
- [x] Im Beispiel widerspricht B-05 zunächst der bestehenden Annahme. Nach deren Präzisierung lässt sich B-05 als Kontext einordnen. Der Vergleich zeigt die unterschiedlichen Beziehungen je Stand und denselben Wortlaut der Quelle.
- [x] Die gleiche Notiz zählt je Aussage nur einmal. Eine simulierte Antwort zählt nie als Forschungsquelle. Es gibt keine automatische Hochstufung durch die Anzahl der Verweise.
- [x] Verwerfen verwirft nur die neuen Zuordnungen. Nach erfolgreicher Freigabe und erneutem Öffnen zeigt jede Fassung ihre eigenen lokalen Bezüge. Eine gescheiterte Freigabe bindet keinen lokalen Entwurf an eine fremde Version.
- [x] Ohne lokale Quellen bleibt der im Projekt bestätigte Vertrauensgrad erhalten. Eine fehlende Quelle wird erkennbar, ohne einen Befund oder eine neue Bewertung zu erfinden.
- [x] Ein Test mit zwei App-Profilen belegt, dass Notiztext, Fallkürzel, Beziehungen, lokale Einschätzung und Testidee nicht in Projektdateien, KI-Anfragen oder dem zweiten Profil erscheinen.

## Comments

15.12.2026 · Übergabe an den Autopilot. Die erste Umsetzung bewertet eine zentrale Annahme je Persona. Ein Vergleich konkurrierender Erklärungen bleibt im Prototyp-Ticket 34.

15.12.2026 · `ef18d5382`, `3621f0ed4`. 24 gezielte Tests bestanden. · gebaut in Welle 4, Prüfung am Ende.

15.12.2026 · `73ed11381` prüft die Trennung lokaler Marker von Modellanfragen. `bdd556db7` bündelt die lokale Archivprüfung. 12 gezielte Tests und Electron 79 bestanden.

Gesamtprüfung nach der Integration von PR #65. `npm run quality:change -- --base 6c1711875` bestand mit geschätzten CRAP-Werten. `npm run check` scheiterte lokal im Testschritt.

```text
MainPages.test.ts:44:3 TestTimeoutError: Test timed out in 5000ms.
SidePanel.heading.test.ts:84 AssertionError: expected [ DOMWrapper… ] to have a length of 1 but got 2
Tests  2 failed | 13800 passed | 40 skipped
```

`621f3e2b6` korrigiert die Überschriftenhierarchie. Beide Panel-Suiten bestanden mit 37 Tests. Die [Windows-CI](https://github.com/MichaelKayos/Minimap/actions/runs/49490372920/job/152355531844) bestand mit 13 825 Tests und scheiterte bei `npm run quality` an `studioDecision` (anschließend vereinfacht) und der bestehenden Duplizierung `dup:83adb8af` in GitDiffPane.vue:35–39 und GitRemoteBranchesPane.vue:36–41. Die Git-Ansichten bleiben unverändert. Ohne grünen Gesamtcheck bleiben die Kriterien offen und das Ticket in Umsetzung.

15.12.2026 · Nachprüfung auf `c680dfdef` bestanden. `npm run check` mit 13 802 bestandenen und 40 übersprungenen Tests, Build, Einstiegslimit und Qualität grün. `npm run quality:change -- --base 6c1711875` mit gemessener Abdeckung ohne blockierenden Befund. Die bekannte Duplizierung der Git-Ansichten ist ein Hinweis. Der frühere Timeout in MainPages.test.ts:44 war auch auf der Basis reproduzierbar und blieb im letzten Gesamtcheck aus.

Alle zehn Studio-Fälle 71–79 mit Ersatzanbieter bestanden. Die lokale Electron-Gesamtstufe hatte 256 bestandene Fälle, einen übersprungenen und zwei Fehler außerhalb des Studios. 32b und 40 fanden „Projektübergabe“ nach vorherigen Suchtests nicht. Beide Fehler traten auch auf unverändertem `main` bei `6c1711875` auf. Im gezielten Durchlauf bestanden alle 14 Fälle einschließlich Suche und Inbox. Prüfweg 79. Dieselbe Notiz erscheint in v2 als Gegenbeleg und in v3 als Kontext. Auch die Prüfung der privaten Marker mit dem Ersatzanbieter bestand.
