---
stage: verify
---

# 32: Eigene Erkenntnis ins Feedback eines Entwurfs übernehmen

**What to build:** Aus ausgewählten Notizen eine eigene Erkenntnis formulieren und nur diesen Text an den aktiven Clickdummy-Stand übergeben.

**Type:** task

**Blocked by:** 31

**Status:** ready-for-agent

Plan: [Research im Studio](../specs/research-im-studio.md) · [Entscheidungen](../spec.md) A7, A8 · R1, R2, R4, R6 · [Klickweg](../prototype/akteure/clickdummy.html#journey)

Technischer Einstieg ist `src/renderer/src/stores/studio-ideas.ts` im Stand von Ticket 28. Keine automatische Ableitung aus Rohtext. Keine Abhängigkeit von einer Clusteransicht.

**Früher:** `design-studio/32`

## Abnahmekriterien

- [x] Eine oder mehrere Notizen aus dem Pool auswählen und dazu einen eigenen, nicht leeren Text festhalten. Erkenntnis und Kennungen der Quellen bleiben lokal und sind nach Neustart wieder auffindbar.
- [x] Der Wortlaut der Quellen bleibt unverändert. Im Detail sind Erkenntnis und Originale getrennt gekennzeichnet. Dieselbe über mehrere Personas verknüpfte Quelle erscheint einmal.
- [x] Die Übergabe zeigt den Namen der Idee, Version und den exakten Text. Bei einer offenen v1 mit bestehendem Feedback ergänzt die Bestätigung nur die Erkenntnis nach einem Zeilenumbruch und führt zum editierbaren Entwurf zurück.
- [x] Abbruch, Wechsel der Zielversion, fehlende Zielversion, laufende Generierung oder Überschreitung der 4.000 Zeichen verändern kein Feedback. Bei exakt 4.000 Zeichen einschließlich Trennzeichen gelingt die Übernahme.
- [x] Die Übernahme startet keine Generierung. Nach der regulären Freigabe aus Ticket 28 erhält der Anbieter nur das bearbeitete Feedback im üblichen Versionsauftrag. Ein eindeutiger Marker ausschließlich in der Quelle fehlt in Anfrage und Versionsdatei.
- [x] Ein Electron-Test mit Ersatzanbieter führt von B-02 über v1 zu v2. Bei verweigerter Freigabe bleibt v1 spielbar und das ergänzte Feedback erhalten.

## Comments

15.12.2026 · Übergabe an den Autopilot nach Prüfung von Umfang, Abhängigkeiten und Abnahmekriterien. Referenz für den Entwurf ist der Clickdummy bei `a092c22d9`.

15.12.2026 · `abd059216`, `7e3b5af0b`, `591a98b2e`. 37 gezielte Tests bestanden. · gebaut in Welle 3, Prüfung am Ende.

15.12.2026 · Electron 76 erwartete anfangs eine leere Versionsliste, fand aber vier Versionen. Seit `babe7e3a7` prüft der Test die eigene Idee und ihre Kennungen. Die Übernahme und die anschließende Modellfreigabe sind getrennt. Der Fall bestand in der vollständigen Electron-Stufe.

Gesamtprüfung nach der Integration von PR #65. `npm run quality:change -- --base 6c1711875` bestand mit geschätzten CRAP-Werten. `npm run check` scheiterte lokal im Testschritt.

```text
MainPages.test.ts:44:3 TestTimeoutError: Test timed out in 5000ms.
SidePanel.heading.test.ts:84 AssertionError: expected [ DOMWrapper… ] to have a length of 1 but got 2
Tests  2 failed | 13800 passed | 40 skipped
```

`621f3e2b6` korrigiert die Überschriftenhierarchie. Beide Panel-Suiten bestanden mit 37 Tests. Die [Windows-CI](https://github.com/MichaelKayos/Minimap/actions/runs/49490372920/job/152355531844) bestand mit 13 825 Tests und scheiterte bei `npm run quality` an `studioDecision` (anschließend vereinfacht) und der bestehenden Duplizierung `dup:83adb8af` in GitDiffPane.vue:35–39 und GitRemoteBranchesPane.vue:36–41. Die Git-Ansichten bleiben unverändert. Ohne grünen Gesamtcheck bleiben die Kriterien offen und das Ticket in Umsetzung.

15.12.2026 · Nachprüfung auf `c680dfdef` bestanden. `npm run check` mit 13 802 bestandenen und 40 übersprungenen Tests, Build, Einstiegslimit und Qualität grün. `npm run quality:change -- --base 6c1711875` mit gemessener Abdeckung ohne blockierenden Befund. Die bekannte Duplizierung der Git-Ansichten ist ein Hinweis. Der frühere Timeout in MainPages.test.ts:44 war auch auf der Basis reproduzierbar und blieb im letzten Gesamtcheck aus.

Alle zehn Studio-Fälle 71–79 mit Ersatzanbieter bestanden. Die lokale Electron-Gesamtstufe hatte 256 bestandene Fälle, einen übersprungenen und zwei Fehler außerhalb des Studios. 32b und 40 fanden „Projektübergabe“ nach vorherigen Suchtests nicht. Beide Fehler traten auch auf unverändertem `main` bei `6c1711875` auf. Im gezielten Durchlauf bestanden alle 14 Fälle einschließlich Suche und Inbox. Prüfweg 76 mit eigener Erkenntnis, verweigerter Freigabe und anschließender v2. Rohquellen bleiben lokal.
