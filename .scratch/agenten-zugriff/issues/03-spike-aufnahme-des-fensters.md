# 03: Spike: Aufnahme des App-Fensters

**What to build:** Messen, was `webContents.capturePage()` des App-Fensters unter Windows, macOS und Linux liefert, und festhalten, wie ein Blick gebaut werden kann.

**Type:** research

**Status:** ready-for-human — braucht Rechner mit Windows, macOS und Linux

## Abnahmekriterien

- [ ] Gemessen und im Ticket festgehalten: Ob Gäste des Studios (`WebContentsView`) und Terminals (xterm) im Bild stehen, und falls nicht, wie sie dazugesetzt werden.
  - Prüfung: standard · Je System ein Bild mit Studio-Gast und Terminal · manual
- [ ] Gemessen: Verhalten bei minimiertem Fenster, Fenster im Tray (ADR 0025), verdecktem Fenster und HiDPI (Skalierung 150 %, Retina).
  - Prüfung: standard · Tabelle je Zustand und System · manual
- [ ] Gemessen: Dauer der Aufnahme mit Verkleinerung auf 1568 px und Kodierung als PNG und WebP, und die Größe in Byte und als Bild-Token für Claude und Codex.
  - Prüfung: standard · Median aus zehn Läufen unter 3 s · manual
- [ ] Empfehlung für E7 (Studio-Gäste im Blick) mit Begründung.
  - Prüfung: review · Empfehlung folgt aus den Messungen · manual

## Comments

### 2026-12-20 · Messung unter Windows (nur Windows gemessen)

**Aufbau.** Windows 11 Pro 10.0.26300, Electron 45.7.0 (Chrome 156), Bau aus `out/` (`npx electron-vite build`), gestartet mit Playwright `_electron` und frischem Profil, ein leerer Ordner unter Temp, keine Sessions. Skript: `.scratch/agenten-zugriff/research/aufnahme/messung.mjs` (Code im Hauptprozess über `app.evaluate`, nichts in `src/`). Studio-Gast: eine Wegwerf-`WebContentsView` (400 × 300 DIP, magenta) über `contentView.addChildView`, derselbe Aufruf wie `browser-guest.ts`; kein echter Prototyp. Terminal: „Neues Terminal“ mit echter PowerShell, `echo TERMINAL-IM-BILD`. Das Terminal zeichnet im DOM (xterm 6.0.0 ohne WebGL- oder Canvas-Addon, 0 `<canvas>`), das Ergebnis gilt nur dafür.

**Frisch oder alt.** Vor jeder Aufnahme bekommt eine Marke in der Seite (und eine im Gast) eine neue Farbe, ohne auf einen Rahmen zu warten; danach wird das Pixel im Bild gelesen. „frisch“ = neue Farbe im Bild; „hängt“ = `capturePage()` kam nach 5 s nicht zurück. Fenster auf 85 % der Arbeitsfläche.

**Bildschirme.** Drei Monitore: Hauptbildschirm 1920 × 1200 DIP mit Skalierung 200 %, zwei Bildschirme 1920 × 1080 mit 100 %. 150 % gibt es hier nicht; ersatzweise `--force-device-scale-factor=1.5` auf dem Hauptbildschirm.

| Zustand (je mit und ohne `stayHidden: true`, gleiches Ergebnis) | 100 % (2. Bildschirm) | 200 % (Hauptbildschirm) | 150 % (erzwungen) |
| --- | --- | --- | --- |
| sichtbar, vorn | frisch, 23–31 ms | frisch, 63–66 ms | frisch, 60–73 ms |
| verdeckt (eigenes Fenster `alwaysOnTop` darüber, 3 s) | frisch | frisch | frisch |
| minimiert (3 s) | frisch | frisch | frisch |
| minimiert, `setBackgroundThrottling(false)` | frisch | frisch | frisch |
| im Tray (`win.hide()`, Weg aus ADR 0025, 3 s) | **hängt** (> 5 s) | **hängt** | **hängt** |
| im Tray, vorher `setBackgroundThrottling(false)` | frisch, auch nach 13 s | frisch | frisch |
| wieder sichtbar | frisch | frisch | frisch |
| Studio-Gast im Bild (alle Zustände) | **fehlt** | **fehlt** | **fehlt** |
| Terminal (DOM) im Bild | ja | ja | ja |
| Gast eigens aufgenommen (`view.webContents.capturePage()`): sichtbar, verdeckt, minimiert | frisch | frisch | – |
| Gast eigens aufgenommen, im Tray | **hängt** | **hängt** | – |
| Gast eigens aufgenommen, im Tray, Drosselung nur am Fenster aus | frisch | frisch | – |
| `document.visibilityState` der Seite | in allen Zuständen `visible`, auch verdeckt, minimiert und im Tray | gleich | – |

Bildgröße: `capturePage()` liefert physische Pixel (200 %: 3262 × 1958 bei 1631 × 979 DIP); `nativeImage.getSize()` meldet hier ebenfalls physische Pixel, und `resize()` rechnet in ihnen. Minimiert meldet `getContentSize()` eine winzige Größe; das Bild hat trotzdem die volle Größe.

**Gast dazusetzen.** Fenster und Gast parallel aufnehmen (`win.webContents.capturePage()` und `view.webContents.capturePage()`), dann die Bitmap des Gastes an `view.getBounds()` × Skalierung in die Bitmap des Fensters kopieren und `nativeImage.createFromBitmap` bauen. Ergebnis geprüft: Gast an der richtigen Stelle, Terminal und Marke unverändert. Median aus zehn Läufen: Aufnahme beider 23 ms (100 %) / 83 ms (200 %), danach 69 ms / 256 ms für den Rest. Dieser Rest enthält zwei `toPNG()` in voller Größe, die nur die Maße lesen, zwei volle `toBitmap()` und `createFromBitmap`; das zeilenweise Kopieren ist nur ein Teil davon, ungetunt. Für den Gast bei verborgenem Fenster siehe die Tabelle: Er hängt wie das Fenster, solange das Fenster gedrosselt ist. Ist die Drosselung am Fenster aus, ist auch der Gast frisch, ohne eigene Änderung.

Beispielbilder (nicht eingecheckt, zeigen den lokalen Benutzerpfad): „sichtbar“ zeigt Seitenleiste, Terminal mit lesbarer Ausgabe und die Marke, an der Stelle des Gastes nur den Hintergrund; „zusammengesetzt“ zeigt zusätzlich den Gast an seiner Stelle.

**Zeiten und Größen** (Median aus zehn Läufen im sichtbaren Zustand, in Klammern das Maximum; Verkleinerung auf längste Kante 1568 px mit `quality: 'best'`):

| | 100 % (1632 × 877 → 1568 × 843) | 200 % (3262 × 1958 → 1568 × 941) | 150 % erzw. (3264 × 1959 → 1568 × 941) |
| --- | --- | --- | --- |
| `capturePage()` | 22 ms (30) | 71 ms (111) | 79 ms (98) |
| `resize()` auf 1568 | 23 ms (25) | 57 ms (82) | 61 ms (74) |
| `toPNG()` | 47 ms (77) | 49 ms (85) | 46 ms (56) |
| **Summe Aufnahme + Verkleinern + PNG** | **90 ms (126)** | **184 ms (217)** | **188 ms (207)** |
| `toJPEG(85)` statt PNG | 11 ms | 11 ms | 14 ms |
| WebP über `OffscreenCanvas.convertToBlob` im Renderer (q 0,8, inkl. Hin- und Rückweg als Base64), **zusätzlich** zur Summe, denn es nimmt das PNG | +267 ms (≈ 360 ms gesamt) | +335 ms (≈ 520 ms gesamt) | +298 ms (≈ 490 ms gesamt) |
| WebP über CDP `Page.captureScreenshot` (q 80, ohne Gast), eigener Weg mit Aufnahme und Verkleinerung, also gesamt | 216 ms | 232 ms | 224 ms |
| PNG | 125 579 B | 126 538 B | 89 438 B |
| JPEG 85 | 54 249 B | 53 689 B | 40 797 B |
| WebP (Canvas / CDP) | 26 493 / 25 534 B | 24 695 / 24 954 B | 18 526 / 18 648 B |
| Bild-Token Claude, (w·h)/750 | 1 762 | 1 967 | 1 967 |
| Bild-Token Codex (Schätzung, nicht geprüft) | ≈ 1 105 nach der Kachelformel von GPT-4o (85 + 170 je 512er-Kachel), ≈ 1 323–1 470 nach der 32-px-Patch-Formel | | |

WebP ohne neue Abhängigkeit: `nativeImage` kann nur PNG, JPEG und Bitmap. Es bleiben zwei Wege: der Canvas im Renderer, der das zusammengesetzte Bild bekommt, aber einen sichtbaren Renderer braucht und im Tray gedrosselt ist, oder CDP am eigenen Fenster. CDP nimmt nur die Seite auf, also ohne Gast, und braucht `webContents.debugger.attach`. Hinweis zu Claude: 1568 × 941 sind 1,48 MP. Die API verkleinert Bilder über etwa 1,15 MP nach unserem Stand noch einmal, dann sind es eher um 1 600 Token. Das ist hier nicht geprüft.

**Empfehlung Q12/E7 (nur Windows gemessen).** Studio-Gäste gehören in den Blick, und zwar zusammengesetzt. `capturePage()` des Fensters zeigt sie unter Windows in keinem Zustand, eine Aufnahme ohne sie zeigt dem Agenten an ihrer Stelle eine leere Fläche. Dazusetzen kostet hier 23–83 ms Aufnahme (parallel) und 69–256 ms Kopieren. Mit Verkleinerung und PNG bleibt der ganze Blick unter 0,5 s, weit unter 3 s. Für den Bau:

1. Jeden sichtbaren Gast des Fensters parallel aufnehmen und in Reihenfolge der Kinder von `contentView` über das Fensterbild legen. Dafür den Weg des Studios nehmen, nicht `getBounds()` × Skalierung: Mit Geräte-Emulation ist das Bild des Gastes nicht 1:1 die View, `shownPart` in `guest-geometry.ts` schneidet den gezeigten Teil aus, wie `freeze()` in `browser-guest.ts` es tut. Gemessen ist hier nur ein Gast ohne Emulation. Ein eingefrorener Gast steht als Bild im Renderer schon im Fensterbild.
2. Vor jeder Aufnahme eines verborgenen Fensters (Tray) `setBackgroundThrottling(false)` am Fenster setzen, danach zurück. Sonst hängen Fenster und Gäste. Am Gast selbst braucht es das nicht. Jede Aufnahme mit Zeitgrenze (wie `CAPTURE_LIMIT_MS`, 3 s) und eigenem Grund statt Hängen. `document.visibilityState` taugt unter Windows nicht als Zeichen für verborgen, die Seite meldet immer `visible`.
3. Minimiert und verdeckt braucht unter Windows nichts Besonderes. Die Größe nicht aus `getContentSize()` nehmen, sondern aus dem Bild.
4. Format: PNG aus `nativeImage` (≈ 125 KB) oder JPEG 85 (≈ 54 KB, 11 ms). WebP spart weitere 50 %, kostet ohne neue Abhängigkeit aber 200–350 ms und einen Umweg; das lohnt erst, wenn Bytes zählen.

**Offen für macOS und Linux:** dieselbe Messung mit `messung.mjs` (Retina 200 %, Linux X11 und Wayland), vor allem Tray bzw. `hide()`, minimiert und verdeckt (macOS kann verdeckte Fenster anders behandeln). Gast im Bild ja oder nein, und ob die Bitmap dort BGRA ist (das Skript liest BGRA). Unter Windows zusätzlich offen: echte 150 % statt erzwungen, ein echter Studio-Prototyp mit Emulation statt der Wegwerf-View, je System ein eingechecktes Beispielbild mit Gast und Terminal (Kriterium 1; hier keines eingecheckt, weil die Bilder den lokalen Benutzerpfad zeigen, besser mit einem neutralen Ordnernamen aufnehmen), Terminal mit WebGL (falls das je kommt).
