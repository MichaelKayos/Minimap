---
stage: verify
---

# 31: Eine Notiz mehreren Personas zuordnen

**What to build:** Notizen an einer Persona oder im Pool anlegen, später zuordnen und ohne Verlust der Quelle wieder lösen.

**Type:** task

**Blocked by:** 30

**Status:** ready-for-agent

Plan: [Research im Studio](../specs/research-im-studio.md) · [Entscheidungen](../spec.md) A6, A8 · R2, R3, R6 · [Klickweg](../prototype/akteure/clickdummy.html#pool)

Für Testdaten Mira und Jan sowie B-02 aus dem Abnahmebeispiel verwenden. Verknüpfungen ausschließlich über stabile IDs.

**Früher:** `design-studio/31`

## Abnahmekriterien

- [x] Eine direkt bei Mira erfasste Notiz ist unmittelbar im Pool und bei Mira unter derselben ID sichtbar. Der Einstieg im Pool funktioniert weiterhin ohne Persona.
- [x] B-02 lässt sich Mira und Jan zuordnen. Wiederholtes Zuordnen vervielfacht weder die Quelle noch den Zähler. Die Filter „Alle“, „Ohne Persona“ und je Persona liefern die passenden Ergebnisse.
- [x] Wird Mira entfernt, behält Jan B-02. Nach dem Lösen der letzten Zuordnung liegt B-02 weiterhin mit unverändertem Wortlaut unter „Ohne Persona“.
- [x] Nach Umbenennen der Persona bleibt die Verbindung erhalten. Bei fehlender Projektdatei bleibt der lokale Verweis als fehlend erkennbar, kann gelöst werden und verbindet sich bei Rückkehr derselben ID erneut.
- [x] Ein fehlgeschlagener Speichervorgang zeigt die bisher gültige Zuordnung. Nach erneutem Öffnen bleiben erfolgreiche Änderungen erhalten.
- [x] Ein Test mit zwei App-Profilen und identischen Projektdateien zeigt nur im erfassenden Profil die Rohnotiz und ihre Verknüpfungen. Die Persona-Dateien bleiben bytegleich.

## Comments

15.12.2026 · Übergabe an den Autopilot nach Prüfung von Umfang, Abhängigkeiten und Abnahmekriterien. Referenz für den Entwurf ist der Clickdummy bei `a092c22d9`.

15.12.2026 · `c0e67fe4b`, `ea960a4cc`, `1fa25789d`, `10bb5c491`. Der Zweig enthielt noch den Testfehler aus 38 (`StudioInterview.test.ts:78 TS2550 Promise.withResolvers`). Im Integrationszweig bestand `npm run check:fast`, ergänzt um 24 gezielte Tests und 7 Vertragstests. · gebaut in Welle 2, Prüfung am Ende.

15.12.2026 · Die direkt an Mira angelegte Notiz erschien im Pool mit derselben Zuordnung. Electron 75 bestand mit zwei Personas.

Gesamtprüfung nach der Integration von PR #65. `npm run quality:change -- --base 6c1711875` bestand mit geschätzten CRAP-Werten. `npm run check` scheiterte lokal im Testschritt.

```text
MainPages.test.ts:44:3 TestTimeoutError: Test timed out in 5000ms.
SidePanel.heading.test.ts:84 AssertionError: expected [ DOMWrapper… ] to have a length of 1 but got 2
Tests  2 failed | 13800 passed | 40 skipped
```

`621f3e2b6` korrigiert die Überschriftenhierarchie. Beide Panel-Suiten bestanden mit 37 Tests. Die [Windows-CI](https://github.com/MichaelKayos/Minimap/actions/runs/49490372920/job/152355531844) bestand mit 13 825 Tests und scheiterte bei `npm run quality` an `studioDecision` (anschließend vereinfacht) und der bestehenden Duplizierung `dup:83adb8af` in GitDiffPane.vue:35–39 und GitRemoteBranchesPane.vue:36–41. Die Git-Ansichten bleiben unverändert. Ohne grünen Gesamtcheck bleiben die Kriterien offen und das Ticket in Umsetzung.

15.12.2026 · Nachprüfung auf `c680dfdef` bestanden. `npm run check` mit 13 802 bestandenen und 40 übersprungenen Tests, Build, Einstiegslimit und Qualität grün. `npm run quality:change -- --base 6c1711875` mit gemessener Abdeckung ohne blockierenden Befund. Die bekannte Duplizierung der Git-Ansichten ist ein Hinweis. Der frühere Timeout in MainPages.test.ts:44 war auch auf der Basis reproduzierbar und blieb im letzten Gesamtcheck aus.

Alle zehn Studio-Fälle 71–79 mit Ersatzanbieter bestanden. Die lokale Electron-Gesamtstufe hatte 256 bestandene Fälle, einen übersprungenen und zwei Fehler außerhalb des Studios. 32b und 40 fanden „Projektübergabe“ nach vorherigen Suchtests nicht. Beide Fehler traten auch auf unverändertem `main` bei `6c1711875` auf. Im gezielten Durchlauf bestanden alle 14 Fälle einschließlich Suche und Inbox. Prüfweg 75. Beim Entfernen der letzten Verknüpfung bleibt der Wortlaut im Pool erhalten.
