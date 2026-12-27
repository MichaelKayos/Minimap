# 35: Discovery 3B – Von der Journey zum wiederholbaren Test

**What to build:** Parallel zu Ticket 29 im gemeinsamen Clickdummy prüfen, welche Informationen eine zweite Person für denselben Usability-Test braucht.

**Type:** prototype

**Status:** needs-info

Plan: [Research im Studio](../specs/research-im-studio.md) · [Entscheidungen](../spec.md) A4, A5, A13 · Discovery 3 · [Klickweg](../../design-studio/prototype/produktstudio-gesamt/clickdummy.html#testplan)

Leitfrage für die gemeinsame Sitzung: Welche Angaben muss ich beim Start übernehmen können, ohne einen neuen Test von Hand einzurichten? Keine echte Maschine anbinden.

**Früher:** `design-studio/35`

## Abnahmekriterien

- [ ] Das Beispiel trennt doppelte Zustellung derselben Scan-ID von zwei ausgelösten Scans mit verschiedenen IDs. Für beide Fälle sind Ausgangslage und erwartete Menge sichtbar.
- [ ] Je Versuch nur eine Maßnahme ändern. Erst doppelte Zustellung abfangen, danach die Wirkung einer sichtbaren Warteanzeige bei weiterhin möglichem zweiten Scan prüfen.
- [ ] Eine zweite Person kann Aufgabe, Antwortzeit und Variante am Schritt wiederfinden und den Ablauf wiederholen. Fehlende Angaben im Protokoll festhalten.
- [ ] Beobachtung aus dem Test, maschinelles Ereignis und simulierte Persona-Antwort bleiben getrennt. Nur eine ausdrücklich aufgenommene Beobachtung wird Forschungsnotiz.
- [ ] Entscheidungen und verworfene Alternativen dokumentieren. Getrennt prüfen, ob ein Ticket für Journey-Schritte und eines für wiederverwendbare Tests vollständig spezifiziert sind.

## Comments

15.12.2026 · Gemeinsame Discovery. Das Ergebnis des Vergleichs ist offen. Die Bauarbeiten der laufenden Iteration warten nicht auf diesen Versuch.

15.12.2026 · Der [gemeinsame Clickdummy](../../design-studio/prototype/produktstudio-gesamt/clickdummy.html#test) bietet neben A und B die getrennten Versuche C (nur Scan-ID prüfen) und D (nur Wartestatus anzeigen). Der Wiederholungsversuch durch eine zweite Person ist offen.

15.12.2026 · Runde 3B vorgezogen. A13 legt die blinde Wiederholung fest. Die alternative Anzeige früherer Ergebnisse neben der Aufgabe wurde verworfen, weil sie das Verhalten beim zweiten Versuch vorwegnehmen kann. Ausgangsmenge null, ein physischer Artikel, Sollmenge eins. A gegen C variiert nur den Umgang mit identischer Scan-ID. A gegen D variiert nur die sichtbare Bestätigung beim erneuten Tastendruck.

Der Browser-Test prüfte Planexport ohne Ergebnisse, ungültigen Import, erneutes Öffnen, verzögerte Antworten, getrennte IDs und den Ergebnisvergleich nach Abschluss. Die zweite Person soll noch selbstständig einen Plan öffnen und Lücken festhalten. Der Versuch mit ihr wurde nicht durch automatisierte Klicks ersetzt.

**Zuschnitt:** Für Journey-Schritte ist noch offen, welche Felder außerhalb des festen Wareneingangs bearbeitet werden. Für wiederverwendbare Tests ist die Ergebnisgrenze entschieden. Ob die übertragenen Informationen ohne mündliche Erklärung reichen, prüft der nächste Durchlauf. Beide Bauaufträge bleiben deshalb vorerst in der Discovery.
