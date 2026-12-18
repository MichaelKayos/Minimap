---
stage: build
---

# 05: Startzeit seit 74df3844 suchen

**Früher:** `technik/192`

**What to build:** Herausfinden, welcher Commit auf feature/fundament seit `74df3844` den Start um rund 50 ms verlangsamt hat, und ihn beheben oder begründen.

**Type:** task

**Blocked by:** –

**Status:** ready-for-human

## Entwurf

Bezug: 04, Paket 6.18 der Politur (Comments vom 10. Dezember 2026). Gemessen unter Linux mit xvfb, je 7 abwechselnde Starts, Median `usable`: vor 04 (`74df3844`) 377 ms, feature/fundament 431 ms, mit der Startseite wieder im Einstieg 424 ms, ganz ohne Nachladen 442 ms. Das Nachladen aus 04 ist damit nicht die Ursache; der Verlust kommt aus anderen Commits zwischen `74df3844` und dem Stand nach Welle 6.

**Was:** `git bisect` über `74df3844..HEAD` auf `usable` (je Schritt ein Build und rund 5 Starts, Skripte wie in 04), auf ruhiger Maschine. Den gefundenen Commit beheben oder den Preis im Ticket begründen.

## Abnahmekriterien

- [ ] Der Commit (oder die Commits), die den Start verlangsamen, sind mit Messung benannt.
- [ ] `usable` liegt wieder höchstens auf dem Stand von `74df3844`, oder der Preis ist im Ticket begründet und vom Menschen angenommen.

## Comments

- 2026-12-12, Windows-x64-Gegenprobe auf diesem Rechner mit derselben lokalen Electron-Laufzeit und je fünf wechselnden Starts der Fake-Builds in frischen Profilen. Median `usable` bei `74df3844` 7.811 ms, `a0e3dbe7` 10.871 ms und `589b7634` 10.213 ms. Der Vergleich am Merge der lokalen Absturzberichte (`19bccfa5` → `2caef214`, Änderung `986a2ac3`) ergab Median `ready` 1.327 → 3.083 ms und `usable` 7.624 → 9.832 ms. Ein großer Teil der Differenz lag bereits vor `ready`. Die Maschine war durch andere Arbeitskopien belastet, die Laufzeiten streuten deutlich. Der Windows-Vergleich kann den ursprünglichen Linux/Xvfb-Unterschied von rund 50 ms nicht belegen. Die lokalen Absturzberichte müssen laut reliability/11 vor `ready` starten. Ein Vergleich bei ruhiger Last und die Abnahme dieses Aufwands stehen aus. Messhülle und Daten lokal unter `artifacts/next/compare.mjs`, `start.log` und `crash-reports.log`.

- 2026-12-12, Direktmessung in einer instrumentierten Kopie des gebauten Hauptprozesses von `2caef214`. Die synchrone Laufzeit von `crashReporter.start({ uploadToServer: false })` lag in fünf frischen Profilen bei 1.985, 1.885, 2.011, 1.997 und 1.896 ms (Median 1.985 ms). `performance.now()` umschloss nur den Aufruf, die Datei wurde erst danach geschrieben. `artifacts/next/direct.txt` und `direct.log`. Das erklärt einen erheblichen Anteil der Windows-Startzeit unter Last. Die App startet die lokale Erfassung unverändert vor `ready`.

- 2026-12-13, Windows x64, je fünf abwechselnde Starts des Electron-Testbaus mit neuem Profil unter Nebenlast. [Gemessene Paare](../../quality/assets/feinschliff/start-vergleich-win-2026-12-13.jsonl). Median `ready` 2.627 → 2.568 ms, `first-paint` 9.648 → 9.174 ms, `usable` 9.771 → 9.263 ms von `47ca5910c` zu `46a3b850a`. Ein erster Versuch wurde nach einem Timeout bei firstWindow verworfen. Die Wiederholung mit längerer Frist allein im Messwerkzeug war vollständig. Die Streuung erlaubt keine kausale Zuordnung zum Umbau und keinen Vergleich mit dem ursprünglichen Linux/Xvfb-Lauf von `74df3844`. Die lokale Absturzerfassung bleibt vor ready aktiv.
