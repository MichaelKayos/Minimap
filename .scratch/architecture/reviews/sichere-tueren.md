# Befunde: Sichere Türen (mcp-server/18, agenten-zugriff/58, kosten/23)

Gegengeprüft am 25. Dezember 2026. Geprüfter Stand: `d88a20d99`. **Behebung:** behoben und gemergt (`59ae3d42c`, `7581b96a2`); offen ist KOPPLUNG-N1 (P2).

## 1. P1 · agenten-zugriff/58

**Stelle:** 0a79d25c8:src/main/adapters/remote-control/identity.ts (exchange, invite, forget, invitation) und pairing-log.ts; Ticket Kriterium 2

**Befund:** Antwort auf die offene Frage: E229 trägt die Auslassung nicht. E229 teilt nur das Gate von Schritt 11 und sagt nichts zum Protokoll; E149 verlangt nur, dass Fehlversuche begrenzt und protokolliert werden. Das Kriterium trägt sie nur in einer Lesart. 'ihr Ende im Protokoll, mit Zeit und Adresse des Absenders' passt auf jedes Ende, das ein Absender auslöst, und diese zwei (falsche Codes, Kopplung) sind gebaut. Nach dem Wortlaut 'ihr Ende' fehlen Ablauf nach 30 Minuten, Ersetzen durch invite() und das Ende durch forget(). Der Sicherheitszweck (Erraten sichtbar machen) ist erfüllt: Ein Versuch nach dem Ablauf erscheint als no-invitation mit Adresse. Dazu eine zweite Abweichung vom Wortlaut 'jeder Fehlversuch': Bei offener Einladung laufen 'no-code' und 'full' über refused(). Sie erscheinen höchstens einmal je Minute und fallen ganz weg, wenn derselbe Absender in derselben Minute schon eine Zeile no-invitation hatte.

**Vorschlag:** Kein Halt. Entweder schreiben invite() und forget() bei noch offener Einladung sowie der erste Zugriff nach dem Ablauf eine Zeile invitation-ended mit cause replaced, forgotten oder expired ohne sender. Oder der Nutzer präzisiert das Kriterium auf 'ihr Ende durch einen Absender' und nennt die gedrosselten Anfragen ohne gültigen Code. Bis dahin das Kriterium nicht still abhaken.

**Gegenprüfung:** Bestätigt. E229 teilt nur das Gate von Schritt 11, E149 verlangt nur begrenzte und protokollierte Fehlversuche; keins davon trägt eine Einschränkung des Kriteriums. Ablauf, Ersetzen und forget() ohne Zeile: Das ist mit dem Zusatz 'mit Adresse des Absenders' vertretbar auslegbar, der Nutzer sollte den Wortlaut bestätigen. Nicht auslegbar ist der zweite Teil: 'Solange eine Einladung offen ist, steht jeder Fehlversuch im Protokoll', die Drossel gilt nach dem Text nur ohne offene Einladung. exchange() schickt aber 'no-code' und 'full' bei offener Einladung durch refused() mit gemeinsamer Drossel je Absender. Nachgestellt: fünf Anfragen ohne Code bei offener Einladung ergeben eine Zeile. Ein als critical geprüftes Kriterium ist damit nach dem Wortlaut verfehlt, daher P1. Die Sicherheitswirkung ist klein, denn falsche sechsstellige Codes stehen alle im Protokoll. Behebung: Drossel je Absender und Grund (aus 6) und den Wortlaut vom Nutzer bestätigen lassen, oder alle Enden protokollieren.

## 2. P1 · agenten-zugriff/58

**Stelle:** src/main/adapters/remote-control/identity.ts, pairing(): `readFile(file)` vor `const pending = unsaved.get(file)`; update(): `unsaved.delete(file)`; Aufrufer src/main/remote-control/shares.ts, change()

**Befund:** Ein erfolgreich gespeicherter Widerruf kann beim Wiedereinschalten verloren gehen. `pairing()` liest erst die Datei und fragt danach die Merkliste `unsaved`. Endet das Speichern des Widerrufs dazwischen, ist der gelesene Stand alt und die Merkliste schon leer: Das entfernte Gerät gilt wieder, mit allen Rechten, und das nächste Speichern der neuen Instanz schreibt es zurück in die Datei. Beleg: Mit dem Code des Commits lebte das Gerät in 1609 von 2000 Läufen wieder auf, wenn `pairing()` 0 bis 4 Ticks nach `forget()` begann; begann das Lesen vor `forget()`, in 185 von 400. In der App ist das Fenster schmal: `shares.change` setzt `slot` schon vor `await old?.forget()` auf leer, ein zweites Fenster kann also währenddessen einschalten. `start()` liest aber vorher noch Seite und Zertifikat, es braucht deshalb eine langsame Platte oder einen Virenscanner. Das Wettrennen gab es schon vor dem Ticket. `unsaved` soll laut Kommentar aber genau dieses Zurückkommen verhindern. Dieselbe Lücke haben zwei Instanzen mit je eigener `tail`: Sie schreiben gleichzeitig in dieselbe Datei.

**Vorschlag:** Die Schlange `tail` je Datei führen statt je Instanz (Map neben `unsaved`) und in `pairing()` erst lesen, wenn sie leer ist. Mindestens: `unsaved.get(file)` vor dem Lesen merken und nach dem Lesen erneut prüfen, bei einer Änderung neu lesen. Dazu ein Test, der `forget()` und `pairing()` ohne `await` dazwischen startet.

**Gegenprüfung:** Bestätigt und mit dem Code des Commits nachgestellt: forget() und pairing() mit 0 bis 4 Ticks Abstand ließen das Gerät in 276 von 400 Läufen wieder gelten, bei Lesen zuerst in 203 von 400. Ursache: readFile liest den alten Stand, unsaved ist beim späteren get schon gelöscht. In shares.change ist slot vor await old.forget() leer, ein zweites Fenster kann also einschalten. Nicht P0: Das Fenster ist in der App sehr schmal, weil start() vorher Seite und Zertifikat liest und die Oberfläche des einen Fensters während der Änderung sperrt; das Rennen gab es zudem schon vor dem Ticket. P1, weil ein Widerruf mit allen Rechten dauerhaft verloren gehen kann und unsaved genau das verhindern soll (Kriterium 1, E149).

## 3. P2 · agenten-zugriff/58

**Stelle:** 0a79d25c8:src/main/adapters/remote-control/identity.ts, exchange(): notes.paired(sender) steht vor await update(...); index.ts, listen(): respond(...).catch(() => res.destroy())

**Befund:** Das Protokoll meldet { reason: 'invitation-ended', cause: 'paired' }, bevor das Gerät gespeichert ist. Scheitert das Schreiben, wirft update, der Server trennt die Verbindung, und das Gerät ist nicht gekoppelt (hardening.test.ts prüft genau das: devices() bleibt bei 2). Im Protokoll steht trotzdem eine gelungene Kopplung mit Adresse, der Schreibfehler erscheint nirgends, und der Code ist verbraucht. Für ein Sicherheitsprotokoll ist das eine falsche Aussage.

**Vorschlag:** notes.paired(sender) erst nach dem gelungenen await update(...) rufen. Beim Scheitern notes.unsaved(error) und invitation-ended mit eigener Ursache (etwa not-saved) schreiben und den Fehler weiterwerfen; dazu ein Test mit disk.broken.

**Gegenprüfung:** Bestätigt und nachgestellt: Bei gelöschtem Ordner wirft exchange ENOENT, die einzige Protokollzeile ist invitation-ended mit cause 'paired'. respond(...).catch(() => res.destroy()) verschluckt den Fehler. Kein Zugang entsteht zu Unrecht, nur das Protokoll sagt Falsches.

## 4. P2 · agenten-zugriff/58

**Stelle:** d88a20d99:src/renderer/src/components/sessions/RemoteControl.vue (change, catch) mit src/shared/i18n/de/remote.ts:69; docs/remote-control.md, neuer Punkt 'Ein Entzug wirkt auch dann ...'

**Befund:** Ein Entzug, der sich nicht speichern lässt, gilt jetzt im Speicher und endet mit dem Neustart der App. Der Nutzer sieht dazu nur 'Remote Control ist nicht verfügbar.', obwohl der Server weiterläuft. Dass das Gerät entfernt ist, aber nach einem Neustart wieder hereinkommt, steht nur in der Doku. Die Doku sagt 'der Dialog meldet den Fehler', die Meldung nennt aber einen anderen Sachverhalt.

**Vorschlag:** Einen eigenen Grund für 'entzogen, aber nicht gespeichert' als Ergebnis zurückgeben und als Text zeigen: Das Gerät ist getrennt, der Entzug gilt bis zum Neustart, bitte erneut versuchen. Alternativ in agenten-zugriff/59 als Kriterium aufnehmen.

**Gegenprüfung:** Bestätigt: manage und forget werfen bei gescheitertem Schreiben, RemoteControl.vue fängt alles mit t.unavailable ('Remote Control ist nicht verfügbar.'). Dass das Gerät getrennt ist und nach einem Neustart wieder gilt, sagt die Oberfläche nicht. Kein Kriterium von 58 verlangt den Text, daher P2.

## 5. P2 · mcp-server/18

**Stelle:** 001901ddd:docs/adr/0024-ein-vertrag-ueber-jede-verbindung-kein-daemon.md:99

**Befund:** Der Nachtrag vom 18. Dezember sagt weiter 'Der Endpunkt bindet nur an 127.0.0.1' und nennt nur zwei erlaubte Host-Werte. Mit diesem Ticket ist beides falsch. docs/architecture.md verlinkt am selben Punkt genau diesen Nachtrag neben der neuen Aussage. Für den Fernzugriff trägt derselbe Nachtrag schon einen Vermerk 'Überholt ...: ADR 0053', für die Bindung fehlt einer.

**Vorschlag:** Am Punkt 'TCP auf 127.0.0.1' ergänzen: '(Überholt: Er bindet auch ::1, Host darf auch [::1]:<port> sein; E196, ADR 0054, mcp-server/18.)'

**Gegenprüfung:** Bestätigt: ADR 0024 sagt im Nachtrag vom 18. Dezember weiter 'bindet nur an 127.0.0.1 (nie 0.0.0.0 oder ::)' und nennt zwei Host-Werte. Das widerspricht dem Code und E196. ADR 0054 erwähnt in seinen Folgen nur TCP und Fernzugriff, nicht diesen Satz; docs/architecture.md verlinkt den Nachtrag direkt. Kein Kriterium betroffen.

## 6. P2 · mcp-server/18

**Stelle:** docs/breaking-changes.md, Zeile 242 (Stand 0a79d25c8)

**Befund:** Die Liste der festen Schnittstellen nennt weiter die Pfade „am Endpunkt auf `127.0.0.1`“. Seit dem Ticket bindet er auch `::1`, nimmt `[::1]:<Port>` als `Host` an und startet nicht, wenn jemand nur `[::1]:<Port>` hält. Die letzte Änderung trifft bestehende Nutzer: Ein bisher laufender Endpunkt meldet dann `port-in-use`. GLOSSARY.md und docs/architecture.md sind nachgezogen, diese Stelle nicht.

**Vorschlag:** Die Zeile auf `127.0.0.1` und `::1` ergänzen und die neue Startbedingung mit Verweis auf mcp-server/18 und E196 nennen.

**Gegenprüfung:** Bestätigt: docs/breaking-changes.md Zeile 242 nennt den Endpunkt nur auf 127.0.0.1; im ganzen Dokument steht weder ::1 noch mcp-server/18. Nicht doppelt zu 3, es ist eine andere Datei. Die neue Startbedingung (fremder Listener auf [::1]:Port führt zu port-in-use) ist eine Änderung an einer als stabil genannten Schnittstelle. Kein Kriterium betroffen.
