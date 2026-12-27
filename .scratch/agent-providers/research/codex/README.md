# Codex im Terminal und fremde Verläufe

[03 · Identität](../../issues/03-codex-identitaet.md) und [04 · Lesezugriff](../../issues/04-codex-lesezugriff.md) · 12. Dezember 2026 · Windows x64, Node 24.20.0, npm-Binärdatei codex-cli 0.175.0. Lokaler Versuch. Keine Paketfreigabe.

**Entscheidungsvorschlag.** Den Erststart eines verwalteten Terminals mit einer Testbindung im CLI-Profil weiter untersuchen. Dazu ein Gespräch über einen eigenen App Server anlegen, den ausdrücklich gewählten Titel setzen, die ID sichern, den Server beenden und die interaktive CLI mit genau dieser ID starten. Das ist der aussichtsreichste der untersuchten Wege für eine verlässliche ID vor der ersten Nachricht. Einem leeren Gespräch ohne expliziten Namen fehlt in diesem Versuch die nötige Persistenz. Den echten Moduswechsel zum nativen Chat weiterhin sperren, bis Identität, Speicher, Konto und Freigabe über beide Arten belegt sind.

## Beobachtungen zu 03

| Fall | Gemessen | Konsequenz |
| --- | --- | --- |
| Mehrere Starts | Drei Anfragen nacheinander im selben Ordner bei Server A ergaben drei verschiedene IDs. Der Pfad war sofort gesetzt. B konnte das frische Gespräch ohne Namen weder lesen noch auflisten. | ID aus der konkreten Startantwort sichern. Ein Pfad belegt keine Persistenz. |
| Neustart ohne Turn | Nach dem Beenden von A scheiterten Lesen und Fortsetzen des unveränderten leeren Gesprächs bei einem neuen Prozess mit `-32600`. Ein Gespräch mit `thread/name/set` ließ sich unter derselben ID fortsetzen, ebenso ein benanntes Gespräch mit einem synthetischen Testeintrag. | Separate Fälle. Den Titel niemals als Suchschlüssel verwenden. Ein regulärer Turn wurde nicht ausgeführt. |
| Zwei App Server im selben Testprofil | Beim benannten Testgespräch meldete B für `thread/read` den Zustand `notLoaded`, obwohl A es geladen hatte. B lehnte ein paralleles `thread/resume` mit `-32600` und dem Hinweis auf einen aktiven Schreiber ab. Nur A listete die ID in `thread/loaded/list`. | Die Sicht eines einzelnen Servers beweist keinen freien Zugriff. Der Fehlercode allein ist mehrdeutig. |
| Echte Windows-PTY | Nach dem Beenden des erzeugenden Servers startete die CLI mit `--no-daemon resume <id>` für den nur benannten Thread. Nach 20 Sekunden waren der Prozess aktiv und die Modellanzeige vorhanden. Ein eigener Server verweigerte das gleichzeitige Fortsetzen dieser ID wegen eines aktiven Schreibers. | Starker Hinweis auf die richtige Bindung im Testprofil. Kein Beweis für alle Versionen oder für Zugriff unter verschiedenen Profilen. |
| Gegenprobe beim Hochfahren | Im ersten Versuch mit normalem `resume <id>` stand nach 9 Sekunden noch die Ladeanzeige im Terminal. Ein unabhängiger Server konnte die ID fortsetzen. | Weder verstrichene Zeit noch lebende PTY beweisen Besitz. Zwei gleichzeitige Schreibvorgänge sind damit nicht nachgewiesen. Wartezeit und Startmodus unterschieden sich. |
| Anderes Testprofil | Ein getrenntes CODEX_HOME fand die ID aus A nicht. | Identische Binärdatei genügt nicht für einen gemeinsamen Verlauf. |

Die CLI-Hilfe bestätigt ID-basiertes Resume und Fernverbindung. Für einen gewöhnlichen interaktiven Direktstart ist hier kein maschinenlesbarer Rückkanal zur sicheren Zuordnung belegt. Bei einem gemeinsamen Server müssen Besitzer und Beobachter pro Verbindung unterscheidbar bleiben. Diese Variante ist weiter offen. Die [CLI-Referenz](https://developers.openai.com/codex/cli/reference/) beschreibt `--remote` und `--no-daemon` als getrennte Wege.

## Beobachtungen zu 04

Vier **synthetische** lokale Altverläufe in einem dritten Testprofil. Die Quelle im Test ist vorgegeben. Es wurden keine echten CLI-, Desktop- oder IDE-Daten gelesen.

| Abfrage | Ergebnis |
| --- | --- |
| Standardliste, Seitengröße eins | Drei Einträge auf drei Seiten. CLI im Stamm, IDE im Stamm und CLI im Unterordner. Die Quelle exec erschien erst mit explizitem Filter. |
| Arbeitsordner | Stamm allein lieferte zwei Einträge. Die Liste aus Stamm und Unterordner lieferte alle drei. Exakter Abgleich, kein rekursiver Einschluss. Für große Projekte nicht nur die Stammverzeichnisse abfragen. |
| Archiv | Leere Archivseite bei ausschließlich aktiven Testeinträgen. Positiver synthetischer Fall in der Gegenprobe unten. |
| Lesen | Ein Turn über `thread/turns/list`. `thread/items/list` fehlt in dieser Version (`-32601`). Kein geladenes Gespräch und kein Start-Ereignis nach den Leseabfragen. |
| Herkunft | Für unseren eigenen stdio-Client meldete der Server `vscode`. Das Quellenfeld allein identifiziert die Ursprungsanwendung nicht zuverlässig. |

Das [aktuelle Protokoll](https://developers.openai.com/codex/app-server/) beschreibt beide Seitenabfragen. Die Versionsabweichung verlangt eine eigene Fähigkeitsprüfung. Für unbeaufsichtigte Abfragen zunächst `useStateDbOnly` qualifizieren. Die Standardliste kann Metadaten reparieren. Selbst ohne Gesprächsstart ist der App Server kein garantierter schreibfreier Dateileser. Der Versuch weist keine unveränderte Datenbank nach. Keine regulären Nutzerprofile ohne diese Abklärung testen.

## Gegenprobe mit drei Terminals und sechs Testverläufen

12. Dezember 2026, Windows x64, Node 24.20.0, codex-cli 0.175.0. Je ein Lauf mit frischem Profil. Alle drei PTYs laufen über node-pty im selben Arbeitsordner und mit demselben temporären CODEX_HOME. Die dritte CLI simuliert einen unabhängigen externen Start ohne Beteiligung des erzeugenden Servers. Alle nutzen `--no-daemon`. Die Probe antwortet nur auf Terminalabfragen. Sie übermittelt weder Prompt noch Eingabetaste.

| Versuch | Während der Laufzeit | Nach Ende |
| --- | --- | --- |
| `--direct` | Drei Direktstarts. Nach 20 s drei lebende PTYs, noch keine Modellanzeige. Ein weiterer Server fand mit `thread/list` für den Ordner und `thread/loaded/list` jeweils null Einträge. Keine bekannte ID zum Prüfen. | Drei Exit-Ereignisse. Ein neuer Server fand mit beiden Abfragen wieder jeweils null Einträge. |
| `--overlap` | Zwei vorab benannte und vom Erzeuger freigegebene Threads per explizitem Resume, dazu ein Direktstart. Nach 20 s alle drei PTYs aktiv, Modellanzeige in der ersten und dritten. Keine der beiden IDs im beobachteten Terminaltext. Beide Listen des Beobachters leer. Sein anschließendes Resume meldete für ID 1 einen aktiven Schreiber und öffnete ID 2 erfolgreich. | Nach drei Exit-Ereignissen waren beide Listen bei einem frischen Server leer. Dieser konnte beide IDs explizit wieder öffnen. |

Die 20 s markieren den Zeitpunkt der PTY-Stichprobe. Serverstart und Abfragen folgen danach. Ein erfolgreiches Resume des Beobachters verändert den Besitz im Testprofil. Ob die zweite CLI zu diesem Zeitpunkt schon bereit war, ist ungeklärt. Der Versuch belegt weder paralleles Schreiben noch eine Freigabegarantie nach Prozessende. Der Beobachter-Neustart ist kein Renderer-Reload. Direkte Starts liefern hier vor dem ersten Turn keine belastbare Bindung. Einen internen Threadwechsel haben wir nicht ausgelöst, da die Eingabe eines TUI-Befehls ohne gesicherten Eingabemodus als Prompt ankommen könnte. Gemeinsamer Server, tatsächlicher Reload, Wechsel, Konto und Verhalten nach einem echten Turn bleiben offen.

### Leseversuch mit Archiv und Git-Worktree

`--discovery` legt zusätzlich zu den vier synthetischen Verläufen einen CLI-Verlauf in einem zweiten, per Git angelegten Worktree und einen archivierten CLI-Verlauf im Stamm an. Der Leseversuch nutzt ein eigenes Profil ohne Resume. Sowohl `useStateDbOnly: true` als auch die Standardliste lieferten vier Seiten mit je einem Treffer (Worktree, Unterordner, IDE und CLI im Stamm). Der Stammfilter lieferte zwei, Stamm plus Unterordner drei, der Worktree-Filter genau den vierten. `archived: true` fand nur den Archiveintrag. Der explizite exec-Filter fand einen Eintrag. Ein Turn war lesbar, `thread/items/list` meldete wieder `-32601`. Kein geladenes oder gestartetes Gespräch. Die Herkunft echter Desktop- und IDE-Verläufe und die gemeinsame Anmeldung mit dem nativen Profil bleiben ungeprüft.

Verglichen wurden relative Dateibestände anhand der Dateipfade im temporären Profil und SHA-256 der lesbaren Inhalte. Beim Serverstart entstanden fünf SQLite-Datenbanken (goals, logs, memories, queue und state) mit WAL und SHM sowie 58 weitere Dateien. Während 800 ms Leerlauf sowie unmittelbar vor und nach den beiden Listen zeigte sich jeweils keine weitere Inhalts- oder Bestandsänderung. Nach allen Abfragen und dem Schließen blieben die Datenbankdateien samt Begleitdateien und 55 weitere Änderungen gegenüber dem Ausgangszustand. Kein geänderter Testverlauf. Die Stichproben erfassen keine flüchtigen Zwischenstände, reinen Zeitstempeländerungen oder Unterschiede zwischen zwei unlesbaren Inhalten. Ob diese Version den Parameter tatsächlich auswertet, lässt sich an zwei identischen Trefferlisten nicht erkennen. Schon der Serverstart verändert das Profil.

## Wiederholen

[probe.mjs](probe.mjs) nimmt absolute lokale Pfade. Aus der Projektwurzel in PowerShell mit installierter CLI und optional mit kompatiblem node-pty:

```powershell
$bin = "$env:APPDATA/npm/node_modules/@openai/codex/node_modules/@openai/codex-win32-x64/vendor/x86_64-pc-windows-msvc/bin/codex.exe"
$probe = '.scratch/agent-providers/research/codex/probe.mjs'
node $probe $bin
node $probe $bin (Resolve-Path node_modules/node-pty).Path
node $probe $bin (Resolve-Path node_modules/node-pty).Path --direct
node $probe $bin (Resolve-Path node_modules/node-pty).Path --overlap
node $probe $bin --discovery
```

Der zweite Aufruf ergänzt die PTY-Probe. Ein abschließendes `--terminal` führt nur den benannten PTY-Fall aus. Diese Forschungsprobe erzeugt frische temporäre Profile und entfernt sie nach dem Versuch. Eigene Programmumgebung, lokaler Platzhalter für die Modellschnittstelle, kein Zugriff auf Benutzeranmeldung, kein `turn/start`, keine an den Chat gesendete Nachricht. Nur der künstliche Thread bekommt über `thread/inject_items` einen lokalen Testeintrag. Die Ausgabe enthält nur klassifizierte Fehler und Testbefunde. Der Exitcode beschreibt die Durchführung. Abweichende Ergebnisse pro Version einzeln prüfen.

## Offene Nachweise vor Freigabe

- Die Überlagerung mit einem separaten externen Client, identischem Zeitplan und gemeinsamem Server wiederholen. Auf Reload, internen Threadwechsel, Abbruch, Prozessbaumende und verlorene Verbindung prüfen. Nur bestätigte Freigabe darf die Reservierung lösen.
- Positive Beispiele aus echten Clients, Worktree, Archiv und isoliertem Konto prüfen. Vorher und nachher den Speicher auf unerwartete Änderungen vergleichen. Die gemeinsame Authentifizierung zwischen CLI und Minimap ist nicht nachgewiesen. Keine Schlüssel oder Tokens übernehmen.
- Den [nativen Abo-Versuch](../../../native-agent-sessions/research/codex-subscription/README.md) getrennt bewerten. Weder neues Login noch Modellaufrufe, bezahlte Turns, macOS, Linux oder gepacktes Minimap waren Teil dieser Probe.
