# Umsetzungsplan zur Freigabe nach PR #34 und #56

**Plan zur Prüfung · keine Umsetzung beauftragt · NO-GO bleibt bestehen.** M15–M17 bleiben ausgesetzt. Die Zustimmung zu den zwölf Grundsätzen und D1–D17 liegt vor. Die folgenden Arbeitspakete, Prüfpunkte und Zuständigkeiten sind ein Vorschlag. Ihre Kennungen sind keine neuen Tracker-Tickets.

## Ausgangspunkt und Grenzen

- [Geprüfter Merge](https://github.com/MichaelKayos/Minimap/commit/a59cd3420e661c8e3fd17af13a6904a09517fb42) auf main nach #34 und #56. Der lokale Folgecommit dc5d0255e enthält nur die Abnahmen IR-06 und IR-10. Die beiden bleiben abgeschlossen und werden als Regressionen geprüft. Vor der ersten Umsetzung beide Historien abgleichen und die Abnahmen erhalten.
- Maßgeblich sind der unabhängige Bericht Freigabepruefung-a59cd3420.md und die Dateien stabilisierung-plan.md, stabilisierung-review.md, integration.md und release-readiness.md unter .scratch/integrationsreview/specs/. IR-04 bleibt offen. Der Git-Befund P1-A erweitert die Abdeckung um die Git-Leiste. Studio 23 behält die vollständige native Rückmeldung.
- Vor dem Start den aktuellen Remote-Stand und die tatsächliche Basis der Korrekturen festhalten. Bei Änderungen seit a59cd3420 den Diff und die sieben Nachstellfolgen neu bewerten. Eine bereits gelöste Ursache durch eine Gegenprobe bestätigen und keine zweite Lösung darüberlegen.
- Produktänderungen, technische CI-Korrekturen und abschließende Prüfung getrennt halten. Für jede Änderung Ursprung, beabsichtigte Wirkung, betroffene Schnittstellen, Rückfallweg und Nachweis festhalten. Keine produktiven Repositories, Konten oder Sitzungen für Fehlerproben verwenden.

## Reihenfolge und Abhängigkeiten

| Abschnitt | Arbeit | Voraussetzung | Unabhängiger Prüfpunkt |
|---|---|---|---|
| 0 | Kandidat, Nachstellfälle und Wirkungszähler sichern | Auftrag zur späteren Umsetzung | G0 bestätigt die sieben Ausgangsbefunde oder dokumentiert Abweichungen |
| 1 | P0-A Studio und P0-B Sofortschutz parallel. Machbarkeit für Stash, Commit und Remote untersuchen | G0 | G1 prüft die beiden Verlustfälle. Entscheidung über nachweisbar sichere Git-Funktionen |
| 2 | P1-E Anfragen vor der ersten Wartephase registrieren. P1-D Identitäten und Reservierungen daran anschließen. P1-E bis zum bestätigten Ende vervollständigen | G1 für Integration. Entwurf und Testvorbereitung bereits in Abschnitt 1 möglich | G2 prüft Abbruch und Ausschluss gemeinsam |
| 3 | P1-A gemeinsame Belegungsentscheidung für beide Startrichtungen | G2 | G3 prüft Freigaben, unbekannte Zustände und Automatik |
| 4 | P0-B endgültiger Umfang, P1-B Commit und P1-C Remote | G1 je Machbarkeit und G2. Stash-Schreibpfade mit Arbeitsordneränderung zusätzlich G3 | G4 prüft jede Operation einzeln und alle zusammen |
| Q | Qualitätsbefunde und WebKit getrennt bearbeiten | Ab G0 parallel. Gemeinsame Oberflächendateien mit Abschnitt 4 abstimmen | GQ fordert vollständige reguläre Läufe auf dem zusammengeführten Stand |
| 5 | Neue unabhängige Freigabeprüfung | G1–G4 und GQ, benannter Kandidat | G5 trennt technische Integration und öffentliche Freigabe |

**Reihenfolge der Integration.** Erst die beiden Verlustwege absichern. Eine Person verantwortet die gemeinsamen Git-Verträge, IPC und git-actions.ts über Abschnitte 2–4. Die Facharbeiten für Stashes, Commit und Remote können nach Festlegung der Verträge parallel vorbereitet werden. In dieser Reihenfolge einzeln integrieren und vor jeder Integration die vorigen Prüfungen wiederholen. Keine parallelen Änderungen mehrerer Verantwortlicher am selben Dispatcher. Bei knappen Ressourcen zuerst P0-B sperren und P0-A abschließen.

**Abnahme und Rückfall.** Jeder Prüfpunkt braucht eine unabhängige Entscheidung zum geprüften Commit. Bei einem Fehler nur die abhängige Integration stoppen und die Gegenprobe erhalten. Eine sichere Sperre bleibt aktiv, bis der Ersatz bewiesen ist. Keine Rückkehr zur unsicheren Löschung. Eine wirksame Sperre kann den Gefahrenpfad schließen. Die zurückgestellte Funktion bleibt als Einschränkung ausgewiesen. Über den reduzierten Lieferumfang gesondert entscheiden.

## G0 · Ausgangsnachweise

Vor einer Produktänderung je Fall den Erstlauf festhalten. Die frühere Prüfung verwendete teils flüchtige Proben. Dauerhafte Regressionstests mit kontrollierter Reihenfolge und isolierten Daten ergänzen. Verzögerte Antworten gezielt freigeben, keine zufälligen Wartezeiten als Beweis verwenden.

| Fall | Nachstellung auf a59cd3420 | Messgröße nach Korrektur |
|---|---|---|
| P0-A | „Gesichert“ speichern, „Nicht verlieren“ ablehnen, Verwerfen beim Tab-Schließen ablehnen, app.leaveRequested senden, Store abbauen und neu öffnen. Alter Text kehrte zurück | Kein erlaubter Verlust. Neuester Text und Aufnahme erhalten oder nach bewusster Entscheidung entfernt |
| P0-B | A an Position 0 bestätigen, B vor der Wirkung einfügen. Echtes Git entfernte B und behielt A | Keine fremde Entfernung. Vorher und nachher alle Einträge und Inhalte vergleichen |
| P1-A | Nativer Schreiber hält Checkout, Workflow meldet busy, Git wechselt dennoch. Bei abgewiesener IPC-Abfrage ein switch ohne Warnung | Null unautorisierte Wechsel. Genau eine Wirkung nach gültiger Ausnahme |
| P1-B | A vormerken, Anforderung erzeugen, B zusätzlich vormerken. Tatsächlicher Commit enthält A und B | Exakt bestätigter Baum auf bestätigter Referenz oder keine Aktualisierung |
| P1-C | origin/HEAD fehlt, defaultRemote ist null, Löschdialog bestätigen. Auftrag für origin/main am Testanschluss | Null unzulässige Löschaufträge, auch bei direktem IPC |
| P1-D | /repo und /repo/sub auf dieselbe Wurzel auflösen, zwei verzögerte Stage-Aufrufe | Höchstens eine gleichzeitig aktive konfliktbehaftete Wirkung |
| P1-E | Während der Upstream-Prüfung cancel bzw. cancelPage senden, Antwort freigeben. Je ein PTY-Startversuch | Je null Starts vor Ausführung. Nach Start tatsächliches Ende und Ergebnis belegen |

P0-A war eine Renderer-Nachstellung mit simuliertem Abbau. P0-B und P1-B veränderten echte temporäre Git-Repositories. P1-C und P1-E belegen Auftrag bzw. Startversuch, keine Remote-Wirkung. P1-D nutzte einen kontrollierten Ausführungsanschluss. Diese Unterschiede in der späteren Prüfung sichtbar halten.

## Abschnitt 1 · Verlustwege schließen

### P0-A · IR-04 · Studio, Renderer und Fensterverwaltung · D1–D3

1. Alle Übergänge von browser-tabs.ts und use-studio-draft.ts bis editing.ts und src/main/windows/leave.ts erfassen. Tabwechsel, Tabende, Studio-Ende, Umgebungstausch, Fensterende und App-Ende an dieselbe Schutzentscheidung anschließen. Wächter an die Lebensdauer des Entwurfs binden, auch wenn seine Ansicht gerade verborgen ist.
2. Studio bleibt Eigentümer von Text, Aufnahme, Element, Prototyp, Route, Viewport und Revision. Ausstehende Speicherung abwarten. Eine alte Antwort darf neuere Änderungen weder als gesichert kennzeichnen noch überschreiben. Bei Fehler erneut speichern, weiterbearbeiten als sichere Vorgabe oder die identifizierte Fassung ausdrücklich verwerfen.
3. Eine Verwerfentscheidung an Umgebung, Entwurf, Revision und konkreten Übergang binden. Bis zur letzten Zustimmung aller Beteiligten nichts entfernen. Ändert sich die Fassung oder widerspricht ein anderes Fenster, alle betroffenen vorläufigen Freigaben widerrufen. Den Abschluss vor dem Verlust des letzten Speicherorts sicherstellen. Bei fehlgeschlagener Entfernung Text und Aufnahme rettbar halten. Keine vorzeitige Bereinigung beim reset.
4. Normales Verlassen getrennt von Absturz, zerstörtem Renderer und vollständigem Speicherausfall prüfen. Die Grenze der letzten wirklich gesicherten Fassung kenntlich machen. Keine allgemeine Wiederherstellungsplattform einführen.

**G1-A.** Bestehende IR-04-Fälle für letzten, linken, eigenen und rechten Tab behalten. Sofortige und späte Fehler, Eingabe während Speichern und Dialog, erneutes Verlassen nach Ablehnung, erfolgreiche Wiederholung, fehlgeschlagene Aufnahmeentfernung und zwei Umgebungen prüfen. In Electron Studio-Verwerfen erlauben und anschließend die Terminalfrage ablehnen. Text und Aufnahme müssen erhalten sein. Danach tatsächlich schließen und neu öffnen. Bei bestätigter Sicherung stimmen Text, Aufnahme und Kontext. Bei endgültigem Verwerfen fehlt nur die freigegebene Fassung.

### P0-B · Git-Leiste und Git-Adapter · D4–D6

**Sofortschutz.** Solange nur die Position übertragen wird, Drop und Pop im Hauptprozess verweigern. Auch Apply und Vorschau dürfen nicht auf einen fremden Eintrag ausweichen. Sichere Lesewege erhalten. Gesperrte Aktionen in beiden UI-Sprachen begründen. Alte oder direkt gesendete IPC-Aufträge dürfen keine Wirkung auslösen. Nach Änderungen Auswahl entwerten, Liste aktualisieren und eine neue Entscheidung abwarten.

**Machbarkeitsprüfung vor jeder Freischaltung.** In temporären Repositories die bestehende volle Objekt-ID, den bestätigten Listenplatz, die gemeinsame Repository-Identität und mögliche doppelte Einträge untersuchen. Nachweis verlangen, dass ein fremder Schreiber zwischen letzter Kontrolle und tatsächlicher Entfernung keinen anderen Eintrag zum Ziel machen kann. Ein erneuter Listenabruf oder eine interne Sperre allein genügt nicht. Keine eigenen Eingriffe in Reflog-Dateien. Fehlt ein unterstütztes Verfahren, bleibt die Entfernung gesperrt.

**G1-B.** Die ursprüngliche Folge A → B mit echten Testdaten und einem zweiten Git-Prozess wiederholen. B bleibt in jedem Fall erhalten. Im gesperrten Zustand bleiben A und B unverändert. Auch alte Anfragen, direkter IPC und Aktionen aus einem zweiten Fenster scheitern sicher. Ergebnis je Funktion als sicher unterstützt, gesperrt oder ungeklärt ausweisen. Ungeklärt bleibt gesperrt.

## Abschnitt 2 · Lebensdauer und Ressourcen · P1-E und P1-D · D13–D16

**Verantwortung.** Main-Prozess und Prozessverwaltung. Gemeinsame Grenzen in src/main/git/git-actions.ts, visible-git.ts, ipc/routes/git-actions.ts und den eng typisierten Ports. Sichtbare und stille Aktionen einbeziehen.

1. Anfrage vor der ersten asynchronen Arbeit anhand von Seite, deren Lebensdauer und Request-ID registrieren. Doppelte aktive IDs zurückweisen. Abbruch, Reload, Umgebungstausch, Fensterende, Routenschluss und Shutdown entwerten auch vorbereitete Anfragen. Alte Ausgaben und Eingaben dürfen eine neue Seite nicht erreichen.
2. Git-Wurzel vor der Ressourcenzuteilung ermitteln. Physische Checkout-Identität und gemeinsame Repository-Identität getrennt bestimmen. Unklare, ausgetauschte oder unzulässige Ziele ablehnen. Die bestehende Begrenzung der Leiste auf unterstützte Haupt-Checkouts bleibt bestehen.
3. Für jede Aktion die betroffenen Ressourcen festlegen. Vormerken betrifft den Checkout-Index, Verwerfen die Arbeitsdateien, Switch und Commit zusätzlich Referenzen, Stashes die gemeinsame Sammlung, Fetch gemeinsame Remote-Referenzen und Pull beide Ebenen. Bis zur belegten Unabhängigkeit konservativ koordinieren. Konflikte innerhalb des Main-Prozesses atomar und in fester Reihenfolge reservieren. Bei Konflikt sofort busy zurückgeben. Keine verdeckte Warteschlange.
4. Keine lange Sperre während einer offenen Nutzerentscheidung halten. Nach Rückkehr Ressourcen und Freigabe erneut prüfen. Nach jeder Wartephase Abbruch beachten. Den Übergang von der letzten Prüfung zur ersten Wirkung ohne unbeobachtete Lücke gestalten.
5. Vor Ausführung bedeutet Abbruch null Wirkungen. Danach Beendigung anfordern, sichere stille Teilschritte auslaufen lassen und das tatsächliche Ergebnis feststellen. Bei mehrteiligen Aktionen jede weitere Wirkung separat prüfen. Bereits eingetretenen Teilerfolg anzeigen. Ein bestätigter Erfolg bleibt Erfolg.
6. Reservierungen genau einmal nach sicherem Ende freigeben. Bei ungeklärtem Prozessende betroffene Schreiber weiterhin schützen. Bei beendetem Prozess mit unbekanntem Remote-Ergebnis die offene Wirkung gezielt abgleichen, keine automatische Wiederholung. Andere Repositories bleiben nutzbar.

**G2.** Abbruch während Wurzelsuche, Status, Dialog, Ressourcenprüfung und Programmsuche. Zusätzlich verspäteter Exit, wiederholte Bereinigung, Prozessfehler, Erfolg gleichzeitig mit Abbruch, verlorene Antwort und wiederverwendete Seiten-ID. Für denselben Ordner, Unterordner, Alias und Windows-Schreibvarianten höchstens eine konfliktbehaftete Wirkung. Nach sicherem Ende genau ein neuer Start. Zwei unabhängige Repositories bleiben parallel nutzbar. Gemeinsame Referenzen und Stashes über mehrere Worktrees separat prüfen. Externe Git-Prozesse bleiben außerhalb der internen Sperre.

## Abschnitt 3 · P1-A · Belegung · D8–D9

**Verantwortung.** Sitzungsverwaltung und Git-Integration. Die bestehende Entscheidung in src/main/git/native-folders.ts und die Belegungsquellen von IR-06 verwenden. Keine zweite Liste nur für die Git-Leiste führen.

- Die Unterscheidung frei, bekannte teilbare Belegung und unbekannt oder unteilbar durch den gesamten IPC-Vertrag tragen. Ein Fehler ist keine leere Liste. Main prüft vor der Wirkung selbst. Renderer zeigt betroffene Schreiber und verständliche Folgen.
- Für Switch, Track, Pull, Verwerfen, Stash Push/Apply/Pop sowie Merge- oder Rebase-Abbruch und Fortsetzung die I4-Rückfrage beibehalten. Stage, Unstage, Commit, Amend, Fetch und Push erhalten keine pauschale Zusatzwarnung. Die übrigen Aktionen gemäß bestehender Entscheidungstabelle einzeln abgleichen. Writer-Warnung, Ressourcenausschluss und Zielprüfung unabhängig testen.
- Manuelle Ausnahme nur für bekannte teilbare Arbeit. Freigabe einmalig an Anfrage, Ziel, Aktion und konkrete Belegung binden. Bei Änderung neu entscheiden. Sie hebt weder eine aktive Git-Sperre noch Integritätsschutz auf. Unklare Vorgänger, unteilbare Arbeit und dieselbe Session bleiben geschützt. Keine Vererbung an Autopilot oder Folgeaufträge.
- Auch die Gegenrichtung abdecken. Während einer konfliktbehafteten Git-Wirkung müssen Agenten, Workflows und unbeaufsichtigte Starts die Belegung sehen.

**G3.** Native Session, direkter Agent, Terminal und Workflow in beiden Reihenfolgen mit zweitem Fenster, Alias und getrenntem Worktree prüfen. Fehler beim Lesen, abgelehnte Ausnahme, neu auftauchender Schreiber, verspätetes Ende und Abbruch im Dialog ergeben keine unzulässige Wirkung. Eine gültige Ausnahme ergibt genau eine Wirkung. Danach dieselbe automatische Anfrage erneut verweigern, solange der Konflikt besteht.

## Abschnitt 4 · Fachliche Ausführung

### P0-B · Stash-Funktionen endgültig prüfen · D4–D6

Vorschau und Apply an das bestätigte unveränderliche Objekt binden und veraltete Auswahl zurückweisen. Drop nur bei bewiesener Identität des konkreten Eintrags bis zur Mutation. Pop braucht eine sichere Anwendung und sichere bedingte Entfernung. Ist die Entfernung von Anfang an nicht sicher, Pop sperren und gegebenenfalls Apply getrennt anbieten. Bei Konflikt oder später unsicherer Entfernung Stash behalten, erfolgte Anwendung erklären und nicht automatisch erneut anwenden. Nach Erstellung oder Fremdänderung alle betroffenen Ansichten aktualisieren.

**G4-Stash.** Vor und während der Aktion Einträge einfügen, entfernen, umordnen und mit gleichem Betreff oder gleicher Objekt-ID wiederholen. Zweites Fenster, zweiter Worktree und unabhängiger Git-Prozess. Vorher und nachher Liste, Objekt-IDs, Arbeitsdateien und Index prüfen. Normale Löschung entfernt genau den bestätigten Eintrag, andernfalls null. Pop mit Konflikt erhält den Eintrag. Keine stille Umleitung.

### P1-B · Commit, Amend sowie Commit und Push · D10–D11, D16

**Verantwortung.** Git-Adapter und Commit-Oberfläche. Die beiden ADRs 0022 über ihren Dateinamen unterscheiden, Geltungsbereich und Querverweise beim späteren Architekturentscheid klären. src/main/adapters/git-cli/confirmed-commit.ts und R-02 als Grundlage bewerten. Kein zweiter unabhängiger Commit-Mechanismus.

- Beim angezeigten Stand Repository, Checkout, Branch, erwarteten Elternstand, überprüften Baum bzw. belastbaren Vergleich, Nachricht und Operationsart festhalten. Der vorhandene Commit-Klick kann diese Fassung freigeben. Neuere Änderungen dürfen nicht unbemerkt Teil der Auswahl werden. Bei Ablehnung Nachricht behalten und Stand aktualisieren.
- Nur den autorisierten Baum erstellen und die Zielreferenz bedingt auf dem erwarteten Stand aktualisieren. Geänderte Branches, neue Eltern, nicht lesbare Daten und nicht unterstützte Anfangs- oder Integrationszustände separat behandeln. Nachträgliche Vormerkungen erhalten.
- Vor der Nutzung des verwalteten Pfads die Anforderungen an Hooks, Signierung und Projektregeln prüfen. Nie unbemerkt umgehen. Bei fehlender Unterstützung den verwalteten Weg sperren und den gewöhnlichen Terminalweg erläutern. Keine Konfigurationsänderung.
- Amend separat qualifizieren. Ersetztes Objekt, Eltern, Autor, Nachricht, Veröffentlichungszustand und Warnung für publizierte Historie prüfen. Bei unbewiesener Semantik Amend zurückhalten. Commit und Push als zwei Ergebnisse führen. Erst nach bewiesenem Commit und unverändertem Ziel pushen. Bei ungewissem Ergebnis zuerst abgleichen.

**G4-Commit.** Mit echtem Git A vormerken und B vor sowie nach der letzten Prüfung hinzufügen. Baum, Eltern, Branch, verbleibenden Index und Anzahl neuer Referenzänderungen kontrollieren. Entfernte Datei, Branchwechsel, neuer Elternstand, Erstcommit, Hooks, Signaturpflicht, geändertes Amend-Ziel und verlorene Antwort abdecken. Bei fehlgeschlagenem Push bleibt genau ein bestätigter Commit. Chat und Workflow behalten den R-02-Schutz.

### P1-C · Remote-Branch löschen · D12, D16

**Verantwortung.** Remote-Operationen und Branch-Oberfläche. In src/shared/git/branches.ts, git-branches.ts und dem Main-Pfad unbekannte, veraltete und verifizierte Informationen unterscheiden. Bei fehlender Gewissheit früh sperren und eine verständliche Begründung anzeigen. Keine Annahme aus Namen wie main oder master.

- Vor der Ausführung die Identität des tatsächlichen Push-Ziels, vollständige Zielreferenz, bestätigte Spitzen-ID und den aktuellen Standardbranch unabhängig prüfen. Geänderte Konfiguration, abweichendes Ziel oder neue Commits entwerten die Freigabe.
- Eine bedingte Löschung auf Basis der Spitzen-ID allein schützt nicht vor einem gleichzeitigen Wechsel des Standardbranches. Vor Freischaltung belegen, wie auch diese Regel bis zur Wirkung durchgesetzt wird. Andernfalls bleibt die Löschung in Minimap gesperrt. Auf die Verwaltung des Remotes verweisen. Keine neue Anbieterintegration voraussetzen.

**G4-Remote.** Ausschließlich mit lokalen Test-Remotes oder kontrollierten Ports prüfen. Fehlender, veralteter, ungewohnter oder während der Ausführung wechselnder Standardbranch, unerreichbares Ziel, geänderte Push-Adresse, neuer Branch-Tipp und direkter IPC-Aufruf. Keine geschützte Referenz verschwindet. Im unterstützten Positivfall genau eine bestätigte Nebenreferenz entfernen. Ist kein sicherer Positivfall möglich, die Sperre durch alle Zugänge nachweisen.

## Abschnitt Q · Technische Abnahme

**Verantwortung.** Oberfläche und CI getrennt von den fachlichen Korrekturen. Der Ausgangsstand hat [rote main-Prüfungen](https://github.com/MichaelKayos/Minimap/actions/runs/49396980612). Keine stillschweigende Übernahme der grünen Teilprüfungen früherer PRs.

1. Komplexität von EnvironmentView.vue:224 und Duplikat in GitDiffPane.vue sowie GitRemoteBranchesPane.vue separat beheben. Sidebar, Files-Kopf, Fokus, Such- und Markdown-Kürzel, DE/EN, Layout der Git-Leiste und resolved-Vorrang als Regression prüfen. Keine gelockerten Grenzen, Ausnahmen oder reduzierten Tests.
2. WebKit-Fehler im nativen Chat in tests/web/native-git.web.mjs bei 1100 × 740 getrennt untersuchen. Ausgangsbefund 167/168 gehostet, 168/168 lokal und sechs erfolgreiche isolierte Wiederholungen. Unter CI-Bedingungen Trace, Sichtbarkeit, Aktivierung und Stabilität des Knopfs „Stage · Entire file“ prüfen. Fehler und Wiederholungen getrennt ausweisen. Keine pauschale Timeout-Erhöhung. Beide Breiten und beide Browser vollständig prüfen.
3. Pro Paket gezielte Tests, dann npm run format vor Commit, npm run check und npm run quality:change -- --base <tatsächliche Basis> vor der Prüfspalte. Vor dem Ankreuzen muss check bestehen. Fehler mit Ausgabe unter Comments dokumentieren. Solange die bekannte Qualitätsstörung blockiert, Teilnachweise erhalten und die formale Abnahme offenlassen. Bei vollständigen Kriterien stage verify setzen. Abschluss nur durch Prüfung oder Nutzer.
4. Vor parallelen schweren Läufen freie Ressourcen und konkurrierende Arbeit messen. Gemäß AGENTS.md mindestens ein Viertel Speicher frei halten. Für UI-Änderungen die echte App mit isoliertem Profil und Ersatzdaten prüfen. npm run check:full nur auf gesonderten Auftrag.

**GQ.** Auf derselben endgültigen SHA vollständige Prüfungen einschließlich Format, Typen, Lint, Unit-Tests, Build, Einstiegsbudget und Qualität. Änderungsprüfung gegen die tatsächliche Korrekturbasis und den ursprünglichen Gesamtvergleich e6ab7522e1221abfadb34924ab2b22e60a8cb638 ausweisen. Den historischen Vergleich f38244994 für die Zuordnung zu #56 ergänzen, soweit die Basis noch passt. Keine Selbstvergleiche. Chromium und WebKit, Electron fake, real, sprache und englisch sowie alle erforderlichen CI-Jobs abschließen. Fehlende Paket- und Electron-Läufe separat belegen. Abweichende Testzahlen und übersprungene Fälle je Plattform erklären.

## Abschnitt 5 · Unabhängige Prüfung und Entscheidung

**Prüfrollen.** Die jeweilige Umsetzung liefert SHA, Eltern, Basis, betroffene Dateien, Testbefehle und Rohbelege ohne private Daten. Eine unbeteiligte Prüfleitung legt vor Einsicht in die Lösung Sollverhalten und Gegenfälle fest. Getrennte Fachprüfungen für Studio und Datenerhalt, Prozesslebensdauer und Belegung, Git-Integrität sowie CI und Plattformen. Bei kleiner Besetzung nacheinander durchführen. Niemand entscheidet abschließend über die eigene Änderung. Prüfer bearbeiten den Kandidaten nicht.

**Protokoll je Fall.** Kennung, Build und Plattform, Vorbedingungen, erwartete und tatsächliche Wirkungen mit Anzahl, Erstlauf, Wiederholung, Gegenprobe, Beleg, Urteil, Einschränkung, Zuständigkeit und Nachprüfung. Bestanden, fehlgeschlagen, blockiert oder begründet nicht anwendbar verwenden. Die sichere Sperre und die Funktionsfähigkeit separat ausweisen. Für Korrekturen neue SHA bilden, betroffene Übergänge und den gesamten Abschlusslauf wiederholen.

**Pflichtproben über Paketgrenzen**

1. Studio-Verwerfen vorbereiten, in einem zweiten Fenster den Abschluss verweigern, währenddessen eine neue Revision speichern lassen. Kein Verlust, keine veraltete Freigabe.
2. Manuellen Konflikt erlauben, während der Vorbereitung Ticketfassung und native Verknüpfung ändern. Nach Auflösen nur eines Hindernisses null automatische Starts. Nach vollständiger Klärung genau einer.
3. Während der Writer-Warnung abbrechen, Fenster neu laden und dieselbe numerische ID erneut benutzen. Keine alte Wirkung. Während bestätigter Beendigung konkurrierenden Start verweigern.
4. Nach Stash-Auswahl in einem anderen Worktree die Liste ändern. Gleichzeitig über einen Unterordner anfragen. Keine fremde Veränderung, keine automatische Wiederholung.
5. Zwischen Commit und Push Branch oder Ziel ändern und die erste Antwort verlieren. Tatsächlichen Stand abgleichen. Kein doppelter Commit oder unbeabsichtigter Push.
6. Übergabe nach Vorschau widerrufen und aus dem zweiten Fenster wiederholen. Nach Wiederverbindung genau eine Übernahme. Studio-Zuordnung nach Teilerfolg zweimal anfordern, einen Start und keine automatische Zustellung nachweisen. Ungesendete Studio- und Markdown-Texte erhalten.

**G5 · Zwei getrennte Urteile**

| Freigabekriterium | Erforderlicher Beleg |
|---|---|
| Datenerhalt | P0-A und P0-B, IR-02/04/05, verzögerte Speicherung, ungewisser Versand nach Neustart, Migration und Rücksicherung auf Kopien |
| Eigentum und Ausführung | P1-A–E, IR-01/03/06/07/10 und R-01–03. IR-10 mit gleicher und frischer ID je zehn Durchgänge unter Windows und macOS einschließlich Herkunft und genau einer Kachel |
| Produktwege | Acht Wege aus integration.md mit Ersatzdaten, IR-08/09/16, Eingabe, Fokus, Sprache, Zuordnung und vollständige native Rückmeldung in Studio 23 |
| Engineering | GQ, IR-15, Windows-Migration, Erstfehler, Laufzeiten, keine geschwächten Prüfungen |
| Plattformen | Paketstart und Upgrade auf Windows x64 einschließlich PTY-Helfer, macOS arm64 einschließlich Retina, Cmd und Gastfokus, experimentelles Linux x64. Projekt öffnen, Auftrag und Rückkehr. Zugänglichkeit, Studio-Plattformgrenzen und Konten gemäß release-readiness.md. Live-Konten nur separat autorisiert |

Zuerst technische Integration der Korrekturen entscheiden, danach öffentliche Veröffentlichung auf dem tatsächlichen Lieferstand. Bei neuem Merge die abweichenden Dateien und Belege neu prüfen. NO-GO bei offenem Verlustweg, ungeklärter Integrität, unwirksamer Sperre oder fehlendem Pflichtnachweis. Ein bedingtes Urteil nur für abgrenzbare Restpunkte mit Verantwortung, Frist und Beleg ohne Verzicht auf Schutzkriterien. GO nur für den nachgewiesenen Umfang. Keine automatische Veröffentlichung, kein automatisches Wiederanlaufen von M15–M17.

## Abgleich mit den Vereinbarungen

| Grundsatz | Entscheidung | Entscheidender Nachweis |
|---|---|---|
| 1 · Autorisierung gilt einer identifizierten Fassung | D1, D4, D10 | G1-A, G4-Stash, G4-Commit |
| 2 · Veränderung entwertet die Freigabe | D3, D4, D12 | Revisions-, Listen- und Referenzwechsel |
| 3 · Destruktive Wirkung erst nach endgültiger Zustimmung | D2, D3 | Abbruch durch anderen Beteiligten |
| 4 · Ungewissheit erhält Arbeit | D2, D6, D16 | Sperre oder Abgleich ohne Wiederholung |
| 5 · Main bzw. ausführende Schicht erzwingt Sicherheit | D5, D7, D17 | Direkte IPC-Gegenproben, getrennte Fachlogik |
| 6 · Eine verbindliche Belegungsentscheidung | D8 | G3 in beiden Richtungen |
| 7 · Eng begrenzte manuelle Ausnahme | D9 | Genau eine erlaubte Wirkung, keine Vererbung |
| 8 · Verwalteter Commit bewahrt geprüften Inhalt | D10 | Tatsächlicher Baum und Zielreferenz |
| 9 · Projektregeln bleiben wirksam | D11 | Hook- und Signaturfälle |
| 10 · Unbekanntes destruktives Ziel bleibt gesperrt | D6, D12 | G1-B und G4-Remote |
| 11 · Physische Ressourcen koordinieren | D13, D14 | G2 mit Alias und gemeinsamer Ressource |
| 12 · Abbruch über die gesamte Lebensdauer | D15, D16 | Null Starts oder gesichertes Ergebnis |

D7 und D17 gelten für alle Abschnitte. Gemeinsame fachliche Garantien, geschlossene Ergebnisgründe und eng begrenzte Ports verwenden. Keine universelle Transaktionsplattform, keine doppelte Git-Ausführung und keine Ausweitung auf M15–M17.
