# Gemeinsam am Clickdummy arbeiten

[Dev-Browser ausprobieren](../prototype/auswahlseiten/dev.html#stil) · [Lokaler MCP-Prototyp](mcp/dev-browser.mjs) · [Browserprüfung](mcp/dev-browser-check.mjs)

## Einstieg

Der Agent fordert für einen bekannten Prototyp eine Vorschau mit open_dev_browser an. Die App öffnet den zugeordneten Clickdummy oder bringt eine bestehende Ansicht zurück. In einer nativen Session bleibt das Gespräch erhalten. Das Plus-Menü bietet „Dev-Browser öffnen“. Im Terminal bietet der App-Rahmen die gleiche Aktion. In der Einzelansicht steht sie unter „Weitere Aktionen“.

Der Nutzer kann die Seite bedienen, Breiten wechseln und bei „Stelle markieren“ einen Punkt mit Kommentar zurückgeben. Eine Rückmeldung enthält die Ansicht, den Stand, die Position im sichtbaren Ausschnitt in Prozent, dessen Abmessungen und den Text. Die Entwurfseingaben selbst gehören nicht zur Rückmeldung.

## Zwei getrennte Arbeitsflächen

- **Mein Entwurf** gehört dem Nutzer. Der Agent liest weder Formularentwürfe noch Cookies oder den DOM dieser Ansicht. Keine neue Fassung verdrängt automatisch Nutzereingaben.
- **Prüftab** zeigt im MCP-Prototyp die letzte Aufnahme einer separaten Browserinstanz. Die Aufnahme aktualisiert sich nach einer Agentenaktion. Sie ist kein Live-Stream. Nur die aktive Freigabe erlaubt Prüfungen. „Nur beobachten“ erlaubt Snapshot, Sichtprüfung und Aufnahme. „Lesen und testen“ erlaubt zusätzlich Klick, Texteingabe, Auswahl, Scrollen, Größenwechsel und Aktualisierung. Widerruf, Ablauf nach höchstens 15 Minuten, Schließen oder Ende der Verbindung entziehen den Zugriff.
- Änderungen an den Quelldateien erfolgen über den normalen, bereits berechtigten Entwicklungsweg. dev_refresh liest die konfigurierte Quelle für den Prüftab neu ein. Der Nutzer sieht den neuen Stand über „Prüftab“. „Neu laden“ in der eigenen Ansicht übernimmt ihn nach Rückfrage. Frühere Rückmeldungen behalten ihren Stand. Keine Testeingabe ist eine echte Nutzerantwort oder Freigabe.

## Ausführbarer Prototyp

Voraussetzungen sind Node.js, die installierten Projektabhängigkeiten und ein zu Playwright passendes Chromium. Mit installiertem Edge kann alternativ das Startargument `--channel=msedge` verwendet werden. Die beiden Skripte laden @playwright/test und Valibot aus den Projektabhängigkeiten. Die folgenden Befehle gelten ab dem Repository-Ordner.

```sh
node .scratch/agent-driven-interactions/specs/mcp/dev-browser-check.mjs --view=stil
```

Dieser Test startet lokale Browser ohne sichtbare Oberfläche, simuliert die Nutzerfreigabe ausschließlich im Test und schließt die Browser danach. Der Server selbst startet über stdio und öffnet erst auf tools/call ein sichtbares Fenster. Beispiel für eine sitzungsgebundene MCP-Konfiguration:

```json
{
  "mcpServers": {
    "minimap-dev-preview": {
      "command": "node",
      "args": [".scratch/agent-driven-interactions/specs/mcp/dev-browser.mjs", "--view=stil"]
    }
  }
}
```

Kein Eintrag wird automatisch installiert. Ohne entry startet der Clickdummy dieses Features. Mit `--entry=.scratch/agent-driven-interactions/prototype/auswahlseiten/clickdummy.html` kann der Host den kleinen Diff-Clickdummy vorab festlegen. Andere eigene HTML-Prototypen im Projekt unter einem Ordner prototype werden über denselben Startparameter ausgewählt. Der Agent erhält kein Werkzeug für beliebige Dateipfade oder externe URLs.

### Beispielablauf für den Agenten

1. open_dev_browser mit leeren Argumenten aufrufen. Bei scope none die Freigabe im Fenster abwarten. dev_status zeigt Umfang, Frist, Revision und Anzahl der eingereichten Rückmeldungen.
2. check_snapshot liefert benannte Bedienelemente mit kurzlebigen Verweisen. check_expect prüft einen sichtbaren Text. check_capture liefert ein PNG. Alle Prüfungen beziehen sich auf den isolierten Tab.
3. Bei test mit check_click einen angezeigten Verweis verwenden. Nach jedem Wechsel erneut check_snapshot aufrufen. check_fill nimmt ref und text für einfache Textfelder, check_select nimmt ref und label, check_scroll nimmt ref und pixels. dev_resize akzeptiert width zwischen 320 und 1920 Pixeln.
4. dev_feedback mit after gleich der zuletzt verarbeiteten Rückmeldungs-ID aufrufen. Der Cursor ist an dieses Fenster gebunden. Der Abruf liefert bis zu 20 explizit abgesendete Hinweise. Für weitere Hinweise den Cursor fortsetzen.
5. Quelldateien bearbeiten, dev_refresh aufrufen, bei Bedarf die gewünschte Variante erneut wählen und durch check_expect oder check_capture belegen. Den Nutzer im Gespräch auf die neue Fassung hinweisen. dev_close beendet ausschließlich die zugehörigen Browser.

## Grenzen und Übernahme in die App

Der direkt geöffnete HTML-Clickdummy veranschaulicht Freigabe und Rückmeldung ohne Server. Die lokale Dateidemo lädt ausschließlich die mitgelieferte Seite aus demselben Verzeichnis. Sie ist keine Sicherheitsgrenze für fremden Code.

Der stdio-Prototyp ist ein Entwicklungswerkzeug für eigene, vertrauenswürdige statische Projekte. Er stellt lokale HTML-, Skript-, CSS-, Bild- und Schriftdateien aus dem gewählten Ordner über Playwright-Routen bereit. Versteckte Dateien, Symlinks und node_modules bleiben außen vor. Die Grenzwerte sind 500 Dateien und 24 MiB. Es wird kein Port geöffnet. Der Prototyp steuert keine bestehende Browserinstanz. Er ersetzt weder die produktive Gastisolation noch eine Freigabe für fremde Webanwendungen. Aktive Dev-Server, HMR, externe Seiten und echtes Schreiben in Nutzersessions sind nicht Bestandteil dieses Versuchs.

Die App übernimmt die vorhandenen Regeln aus [Design Studio](../../design-studio/spec.md), [check-tab.ts](../../../src/shared/studio/check-tab.ts) und [tool-gateway.ts](../../../src/main/studio/tool-gateway.ts). Der registrierte Prototyp, die authentisierte Session und die Berechtigung je Werkzeug sind getrennte Größen. Der Produktadapter nutzt das Studio-Gateway und den bestehenden BrowserHost. Eine unterstützte lokale Dev-URL bleibt an die registrierte Herkunft gebunden. Keine zusätzliche globale Agentenkonfiguration. Die neuen Prüfaktionen erhalten eigene Valibot-Schemas, geschlossene Fehlergründe und Fähigkeiten je Provider. Die bestehenden Werkzeuge check_open und report_result bleiben beim Studio.

## Werkzeugmatrix

Die drei Aufträge erweitern das vorhandene Studio. Die Beispieldateien unter .scratch sind eine Bedienprobe. Die App startet dafür weder einen zusätzlichen Playwright-Prozess noch einen zweiten MCP-Server. Maßgeblich sind [Studio Q19, S9 und S10](../../design-studio/spec.md), die [Schutzgrenzen](sicherheit.md) und die [Versionierung](vertrag.md). Der Hauptprozess prüft den Absender und ermittelt das Ziel aus dem registrierten Prototyp der Umgebung und dem authentisierten Lauf.

| Auftrag | Aktion | Voraussetzung und Ergebnis |
| --- | --- | --- |
| 61 | open_dev_browser | Ohne freie Zieladresse. Bei genau einer zugeordneten Quelle diese öffnen. Bei mehreren nur den explizit ausgewählten registrierten Prototyp zulassen. Fehlendes oder mehrdeutiges Ziel ablehnen. Wiederholungen derselben Bindung liefern dieselbe Ansicht. |
| 61 | dev_status, dev_close | Nur die eigene Bindung. Status enthält Kennung, Fassung, Rechteumfang und Frist. Schließen entzieht den Zugriff und beendet den Prüftab. Die Nutzeransicht bleibt unter Kontrolle des Nutzers. |
| 62 | check_snapshot, check_expect, check_capture | observe oder test. Es gelten die vorhandenen Studio-Verträge einschließlich der Varianten für sichtbares Element und Route sowie der App-Beleg-ID. Die vereinfachte Textprüfung und direkte PNG-Rückgabe im Prototyp ändern den Produktvertrag nicht. |
| 62 | check_open, check_click | Nur test. Die bisherige Beschränkung auf dieselbe registrierte Herkunft bzw. eine gültige Referenz bleibt bestehen. |
| 62 | check_fill, check_select | Nur test. ref plus maximal 2.000 Zeichen Text für einfache Eingaben bzw. ein eindeutiger sichtbarer Optionsname mit höchstens 200 Zeichen. Unzulässiger Feldtyp, mehrdeutige Option und alte Referenz scheitern ohne Eingabe. |
| 62 | check_scroll, dev_resize | Nur test. ref plus ganzzahlige Verschiebung von −2.000 bis 2.000 Pixeln bzw. Breite von 320 bis 1.920 Pixeln. Ein Größenwechsel verändert ausschließlich den Prüftab. |
| 63 | dev_feedback | Authentisierte Bindung und explizit gesendeter Hinweis. Abruf ist von der Bedienfreigabe getrennt. after bezeichnet die zuletzt verarbeitete ID innerhalb dieser Bindung. Höchstens 20 Einträge in aufsteigender Reihenfolge. Empfänger dedupliziert über Bindung und ID. |
| 63 | dev_refresh | Nur test. Prüfe den erwarteten Ausgangsstand vor der Veröffentlichung erneut. Ein neuer Stand entwertet die bisherigen Elementverweise. report_result bindet nur tatsächlich erzeugte Belege an die passende Fassung. |

### Ablauf und Fehler

- Beim Öffnen besteht keine Prüffreigabe. Der Nutzer wählt den Umfang. Die Frist folgt der Studio-Konstante APPROVAL_MAX_MS. Bei Ablauf, Widerruf, neuem Grant oder Tabverlust prüft der Host unmittelbar vor Eingabe und Rückgabe erneut. Kein Übertragen alter Verweise oder Belege auf eine neue Bindung.
- Die App verwendet [geschlossene Studio-Fehlergründe](../../../src/shared/studio/studio-refusal.ts). Ungültige Nutzdaten, fremde Session, fehlende Freigabe, falscher Umfang und widerrufene Freigabe sind unterscheidbar. Ein fehlgeschlagener Test bleibt ein Prüfergebnis. Weder Fehler noch ein sichtbarer Button beweisen einen erfolgreichen Test.
- Der Nutzer erhält eine Vorschau der geprüften Fassung mit ihrem Stand. Bei Konflikt, Ablehnung oder Ladefehler bleibt der Nutzerentwurf erhalten. Bei einer frei laufenden lokalen Dev-URL ohne festhaltbaren Stand muss die App auf die fehlende Versionsbindung hinweisen. Sie darf dafür keinen reproduzierbaren Versionsnachweis behaupten.

### Referenzprüfung und Produktabnahme

Ab Projektwurzel führt `node .scratch/agent-driven-interactions/specs/mcp/dev-browser-check.mjs --view=stil` den lokalen Browserdurchstich aus. Er belegt nur den Referenzprototyp. Die drei Tickets benötigen jeweils eigene automatisierte Tests gegen die App. Den gemeinsamen E2E-Fall aus 63 mit zwei isolierten Fassungen und einer synthetischen Eingabe ausführen. Für native und Terminal-Sessions die getrennten Einstiegspfade aus 61 berücksichtigen. Keine echten Konten, Nutzerordner oder laufenden Sessions einbeziehen.

Für jedes Ticket gelten die [gemeinsamen Abnahmeregeln](umsetzung.md#gemeinsame-abnahme). Abweichungen und nicht durchgeführte Prüfungen unter Comments festhalten. Ein grüner Referenzlauf setzt kein Kriterium des Produktcodes auf erledigt.
