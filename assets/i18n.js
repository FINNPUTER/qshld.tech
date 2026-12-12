/* QSHIELD runtime translations. The pages themselves are translated when they are built. This file
   translates the messages the scripts write while the page runs (status lines, errors, scan results).
   {} marks a changing part. A translation may use {1}, {2} to put the parts in a different order. */
(() => {
'use strict';
const L = (document.documentElement.lang || 'en').slice(0, 2);
window.QS_LANG = L;
const E = [
// small words used inside other messages
['transfer', 'Überweisung', 'transferencia'], ['swap', 'Tausch', 'intercambio'], ['approval', 'Freigabe', 'aprobación'], ['app transaction', 'App-Transaktion', 'transacción de la app'], ['message', 'Nachricht', 'mensaje'],
['tokens', 'Token', 'tokens'], ['reason unknown', 'Grund unbekannt', 'motivo desconocido'], ['not possible', 'nicht möglich', 'no es posible'],
['the recipient was not valid', 'der Empfänger ungültig war', 'el destinatario no era válido'], ['the recipient was empty', 'kein Empfänger angegeben war', 'el destinatario estaba vacío'],
['that token address is not a contract', 'diese Token-Adresse kein Vertrag ist', 'esa dirección de token no es un contrato'],
['the wallet did not hold enough', 'die Wallet nicht genug enthielt', 'la wallet no tenía suficiente'], ['the vault did not hold enough', 'der Vault nicht genug enthielt', 'la bóveda no tenía suficiente'],
['the daily limit was reached', 'das Tageslimit erreicht war', 'se alcanzó el límite diario'], ['that token has a daily limit', 'dieser Token ein Tageslimit hat', 'ese token tiene un límite diario'],
['this wallet has a daily limit and approves no messages', 'diese Wallet ein Tageslimit hat und keine Nachrichten bestätigt', 'esta wallet tiene un límite diario y no aprueba mensajes'],
['Message signed', 'Nachricht signiert', 'Mensaje firmado'], ['Transaction sent', 'Transaktion gesendet', 'Transacción enviada'],
// buttons and labels set by scripts
['Copied', 'Kopiert', 'Copiado'], ['Copy', 'Kopieren', 'Copiar'], ['Select and copy', 'Markieren und kopieren', 'Selecciona y copia'], ['Menu', 'Menü', 'Menú'],
['Ready', 'Bereit', 'Listo'], ['Signing', 'Signiert', 'Firmando'], ['Burned', 'Verbrannt', 'Quemado'], ['Waiting', 'Wartet', 'Esperando'],
['Approve', 'Bestätigen', 'Aprobar'], ['Reject', 'Ablehnen', 'Rechazar'], ['Close', 'Schließen', 'Cerrar'], ['Connect', 'Verbinden', 'Conectar'], ['Disconnect', 'Trennen', 'Desconectar'],
['Verified', 'Verifiziert', 'Verificado'], ['Not verified', 'Nicht verifiziert', 'Sin verificar'], ['Known scam site', 'Bekannte Betrugsseite', 'Sitio de estafa conocido'], ['Site does not match', 'Seite stimmt nicht überein', 'El sitio no coincide'],
['Site', 'Seite', 'Sitio'], ['Network', 'Netzwerk', 'Red'], ['To', 'An', 'Para'], ['Sends', 'Sendet', 'Envía'], ['Allows', 'Erlaubt', 'Permite'], ['Transfers', 'Überweist', 'Transfiere'], ['Action', 'Aktion', 'Acción'],
['unlimited', 'unbegrenzt', 'ilimitado'], ['Move tokens', 'Token bewegen', 'Mover tokens'], ['Hand over all items of this collection', 'Alle Objekte dieser Sammlung freigeben', 'Ceder todos los objetos de esta colección'],
['Contract call {}', 'Vertragsaufruf {}', 'Llamada a contrato {}'],
['{} to take {}', '{} darf {} nehmen', '{} puede tomar {}'], ['{} to {}', '{} an {}', '{} a {}'],
['In', 'Ein', 'Entra'], ['Out', 'Aus', 'Sale'], ['Swap', 'Tausch', 'Intercambio'], ['Allow', 'Freigabe', 'Permiso'], ['Call', 'Aufruf', 'Llamada'], ['Signed', 'Signiert', 'Firmado'], ['Skipped', 'Übersprungen', 'Omitido'], ['Failed', 'Fehlgeschlagen', 'Fallido'], ['Refused', 'Abgelehnt', 'Rechazado'],
['Nothing yet.', 'Noch nichts.', 'Nada todavía.'], ['No tokens added yet.', 'Noch keine Token hinzugefügt.', 'Aún no has añadido tokens.'], ['No apps connected.', 'Keine Apps verbunden.', 'No hay apps conectadas.'],
['You pay, in ETH', 'Du zahlst, in ETH', 'Pagas, en ETH'], ['You sell, in {}', 'Du verkaufst, in {}', 'Vendes, en {}'],
['1 one-time key used', '1 Einmal-Schlüssel benutzt', '1 clave de un solo uso usada'], ['{} one-time keys used', '{} Einmal-Schlüssel benutzt', '{} claves de un solo uso usadas'],
['Click again: only do this if you have the backup', 'Nochmal klicken: nur, wenn du das Backup hast', 'Pulsa otra vez: solo si tienes la copia'], ['Remove from this browser', 'Aus diesem Browser entfernen', 'Quitar de este navegador'],
['{}, vault holds {}', '{}, im Vault: {}', '{}, la bóveda tiene {}'], ['not a readable token', 'kein lesbarer Token', 'no es un token legible'],
['New password for this device, at least 10 characters', 'Neues Passwort für dieses Gerät, mindestens 10 Zeichen', 'Contraseña nueva para este dispositivo, al menos 10 caracteres'],
['Use my backup file instead', 'Stattdessen meine Backup-Datei verwenden', 'Usar mi archivo de copia en su lugar'], ['Use my 24 recovery words instead', 'Stattdessen meine 24 Wörter verwenden', 'Usar mis 24 palabras en su lugar'],
['Network fee per action: {} ETH, taken from your wallet.', 'Netzwerkgebühr pro Aktion: {} ETH, wird aus deiner Wallet bezahlt.', 'Comisión de red por acción: {} ETH, se cobra de tu wallet.'],
['Gas is on us while this runs on testnet.', 'Solange das im Testnet läuft, übernehmen wir das Gas.', 'Mientras esto funcione en testnet, nosotros pagamos el gas.'],
// wallet status lines
['Mainnet beta. Not audited. Keep small amounts.', 'Mainnet-Beta. Nicht geprüft. Nur kleine Beträge.', 'Mainnet beta. Sin auditar. Usa solo cantidades pequeñas.'],
['About one minute. This is the mainnet beta with real money. Keep small amounts. Nothing to install.', 'Etwa eine Minute. Das ist die Mainnet-Beta mit echtem Geld. Nur kleine Beträge. Nichts zu installieren.', 'Alrededor de un minuto. Esta es la mainnet beta con dinero real. Usa solo cantidades pequeñas. Nada que instalar.'],
['During the beta one action can move at most {} ETH.', 'Während der Beta kann eine Aktion höchstens {} ETH bewegen.', 'Durante la beta una acción puede mover como máximo {} ETH.'],
['During the beta one swap can use at most {} ETH.', 'Während der Beta kann ein Tausch höchstens {} ETH verwenden.', 'Durante la beta un intercambio puede usar como máximo {} ETH.'],
['Gas is on us for now.', 'Das Gas übernehmen vorerst wir.', 'Por ahora nosotros pagamos el gas.'],
['The server runs on a different network than the one picked here.', 'Der Server läuft in einem anderen Netzwerk als dem hier gewählten.', 'El servidor funciona en otra red distinta de la elegida aquí.'],
['This page has no wallet contract for mainnet yet.', 'Diese Seite hat noch keinen Wallet-Vertrag für das Mainnet.', 'Esta página aún no tiene un contrato de wallet para mainnet.'],
['The swap route looks wrong. Nothing was signed.', 'Der Tauschweg sieht falsch aus. Es wurde nichts signiert.', 'La ruta del intercambio parece incorrecta. No se firmó nada.'],
['The swap route asks for an approval it should not need. Nothing was signed.', 'Der Tauschweg verlangt eine Freigabe, die er nicht brauchen sollte. Es wurde nichts signiert.', 'La ruta del intercambio pide una aprobación que no debería necesitar. No se firmó nada.'],
['The swap route asks to approve more than you sell. Nothing was signed.', 'Der Tauschweg will mehr freigeben, als du verkaufst. Es wurde nichts signiert.', 'La ruta del intercambio quiere aprobar más de lo que vendes. No se firmó nada.'],
['The swap route does not match your amount. Nothing was signed.', 'Der Tauschweg passt nicht zu deinem Betrag. Es wurde nichts signiert.', 'La ruta del intercambio no coincide con tu cantidad. No se firmó nada.'],
['The swap route uses a contract this page does not know. Nothing was signed.', 'Der Tauschweg nutzt einen Vertrag, den diese Seite nicht kennt. Es wurde nichts signiert.', 'La ruta del intercambio usa un contrato que esta página no conoce. No se firmó nada.'],
['You get about {} {}. QSHIELD fee {}% for holding {} $QSHLD, already included.', 'Du bekommst etwa {} {}. QSHIELD-Gebühr {} %, weil du {} $QSHLD hältst, schon eingerechnet.', 'Recibes unos {} {}. Comisión de QSHIELD {} % por tener {} $QSHLD, ya incluida.'],
['You get about {} {}. QSHIELD fee {}%, already included.', 'Du bekommst etwa {} {}. QSHIELD-Gebühr {} %, schon eingerechnet.', 'Recibes unos {} {}. Comisión de QSHIELD {} %, ya incluida.'],
['Step {} of {}. Allowing the swap to take exactly {}...', 'Schritt {} von {}. Der Tausch darf genau {} nehmen...', 'Paso {} de {}. Permitiendo que el intercambio tome exactamente {}...'],
['Step {} of {}. Signing the swap...', 'Schritt {} von {}. Tausch wird signiert...', 'Paso {} de {}. Firmando el intercambio...'],
['Signing the swap...', 'Tausch wird signiert...', 'Firmando el intercambio...'],
['A signed action is still on its way. Wait until it arrived before you switch networks.', 'Eine signierte Aktion ist noch unterwegs. Warte, bis sie angekommen ist, bevor du das Netzwerk wechselst.', 'Una acción firmada aún está en camino. Espera a que llegue antes de cambiar de red.'],
['Swaps through Relay run on mainnet only.', 'Tausch über Relay läuft nur im Mainnet.', 'Los intercambios con Relay solo funcionan en mainnet.'],
['The swap service did not answer. Try again in a moment.', 'Der Tauschdienst hat nicht geantwortet. Versuch es gleich nochmal.', 'El servicio de intercambio no respondió. Inténtalo de nuevo en un momento.'],
['No route found for this swap.', 'Für diesen Tausch wurde kein Weg gefunden.', 'No se encontró ruta para este intercambio.'],
['This swap needs a kind of signature the wallet does not give. Nothing was signed.', 'Dieser Tausch braucht eine Signaturart, die die Wallet nicht gibt. Es wurde nichts signiert.', 'Este intercambio necesita un tipo de firma que la wallet no da. No se firmó nada.'],
['Could not reach the QSHIELD server. Check your connection and try again.', 'Der QSHIELD-Server ist nicht erreichbar. Prüfe deine Verbindung und versuch es nochmal.', 'No se pudo conectar con el servidor de QSHIELD. Revisa tu conexión e inténtalo de nuevo.'],
['The QSHIELD server answered with an error. Try again in a minute.', 'Der QSHIELD-Server hat mit einem Fehler geantwortet. Versuch es in einer Minute nochmal.', 'El servidor de QSHIELD respondió con un error. Inténtalo de nuevo en un minuto.'],
['This is a QSHIELD Vault backup. The wallet needs its own backup file.', 'Das ist ein Backup des QSHIELD Vault. Die Wallet braucht ihre eigene Backup-Datei.', 'Esta es una copia de la QSHIELD Vault. La wallet necesita su propio archivo de copia.'],
['This is not a QSHIELD Wallet backup file.', 'Das ist keine Backup-Datei der QSHIELD Wallet.', 'Este no es un archivo de copia de la QSHIELD Wallet.'],
['This is not a QSHIELD Vault backup file.', 'Das ist keine Backup-Datei des QSHIELD Vault.', 'Este no es un archivo de copia de la QSHIELD Vault.'],
['Wrong password, or the file is damaged.', 'Falsches Passwort, oder die Datei ist beschädigt.', 'Contraseña incorrecta o el archivo está dañado.'],
['Pick your backup file first.', 'Wähle zuerst deine Backup-Datei.', 'Primero elige tu archivo de copia.'], ['That file could not be read.', 'Die Datei konnte nicht gelesen werden.', 'No se pudo leer ese archivo.'],
['Enter your backup password to unlock your keys.', 'Gib dein Backup-Passwort ein, um deine Schlüssel zu entsperren.', 'Escribe la contraseña de tu copia para desbloquear tus claves.'],
['Unlocking your keys...', 'Entsperre deine Schlüssel...', 'Desbloqueando tus claves...'], ['Unlocking...', 'Entsperre...', 'Desbloqueando...'], ['Checking...', 'Prüfe...', 'Comprobando...'],
['The word list did not load. Reload the page.', 'Die Wortliste wurde nicht geladen. Lade die Seite neu.', 'La lista de palabras no se cargó. Recarga la página.'],
['Recovery needs exactly 24 words. You entered {}.', 'Zur Wiederherstellung braucht es genau 24 Wörter. Du hast {} eingegeben.', 'La recuperación necesita exactamente 24 palabras. Escribiste {}.'],
['"{}" is not a recovery word. Check the spelling.', '"{}" ist kein Wiederherstellungswort. Prüfe die Schreibweise.', '"{}" no es una palabra de recuperación. Revisa la ortografía.'],
['These words do not fit together. Check the order and the spelling.', 'Diese Wörter passen nicht zusammen. Prüfe Reihenfolge und Schreibweise.', 'Estas palabras no encajan. Revisa el orden y la ortografía.'],
['Stopped for safety.', 'Zur Sicherheit gestoppt.', 'Detenido por seguridad.'],
['The server names a network this page does not know.', 'Der Server nennt ein Netzwerk, das diese Seite nicht kennt.', 'El servidor indica una red que esta página no conoce.'],
['The server reports a different wallet contract than this page expects.', 'Der Server meldet einen anderen Wallet-Vertrag, als diese Seite erwartet.', 'El servidor indica un contrato de wallet distinto del que espera esta página.'],
['The server asks for a fee above the limit built into this page.', 'Der Server verlangt eine Gebühr über der Grenze, die in diese Seite eingebaut ist.', 'El servidor pide una comisión por encima del límite incluido en esta página.'],
['Use at least 10 characters.', 'Nimm mindestens 10 Zeichen.', 'Usa al menos 10 caracteres.'],
['The two passwords are not the same.', 'Die beiden Passwörter sind nicht gleich.', 'Las dos contraseñas no coinciden.'], ['The passwords do not match.', 'Die Passwörter stimmen nicht überein.', 'Las contraseñas no coinciden.'],
['Making your keys...', 'Erzeuge deine Schlüssel...', 'Creando tus claves...'],
['Backup downloaded. Now prove you have it.', 'Backup heruntergeladen. Zeig jetzt, dass du es hast.', 'Copia descargada. Ahora demuestra que la tienes.'],
['The wallet code did not load. Reload the page.', 'Der Wallet-Code wurde nicht geladen. Lade die Seite neu.', 'El código de la wallet no se cargó. Recarga la página.'],
['The server and this page disagree about your wallet address.', 'Server und Seite sind sich bei deiner Wallet-Adresse nicht einig.', 'El servidor y esta página no coinciden en tu dirección de wallet.'],
['Creating your wallet on chain. This takes a few seconds...', 'Deine Wallet wird auf der Chain erstellt. Das dauert ein paar Sekunden...', 'Creando tu wallet en la cadena. Tarda unos segundos...'],
['The server answered with a different wallet address.', 'Der Server hat mit einer anderen Wallet-Adresse geantwortet.', 'El servidor respondió con otra dirección de wallet.'],
['The wallet is still being created. Try again in a minute.', 'Die Wallet wird noch erstellt. Versuch es in einer Minute nochmal.', 'La wallet aún se está creando. Inténtalo de nuevo en un minuto.'],
['That address is not a QSHIELD wallet.', 'Diese Adresse ist keine QSHIELD Wallet.', 'Esa dirección no es una QSHIELD Wallet.'],
['This is not the backup that was just made. Pick the file that downloaded a moment ago.', 'Das ist nicht das Backup, das gerade erstellt wurde. Wähle die Datei, die eben heruntergeladen wurde.', 'Esta no es la copia que se acaba de crear. Elige el archivo que se descargó hace un momento.'],
['That is a different backup file. Pick the one that just downloaded.', 'Das ist eine andere Backup-Datei. Wähle die, die gerade heruntergeladen wurde.', 'Ese es otro archivo de copia. Elige el que se acaba de descargar.'],
['The backup does not match the keys. Start again.', 'Das Backup passt nicht zu den Schlüsseln. Fang nochmal an.', 'La copia no coincide con las claves. Empieza de nuevo.'],
['Your wallet is live. It comes with a little test ETH, so you can try a transfer right away. You can also write down 24 recovery words, see "Recovery words" below.', 'Deine Wallet ist live. Sie hat schon etwas Test-ETH, du kannst also gleich eine Überweisung ausprobieren. Du kannst dir auch 24 Wiederherstellungswörter aufschreiben, siehe "Wiederherstellungswörter" unten.', 'Tu wallet está activa. Trae un poco de ETH de prueba, así que puedes probar una transferencia ya mismo. También puedes apuntar 24 palabras de recuperación, mira "Palabras de recuperación" abajo.'],
['Your wallet is live on mainnet. Send a small amount of ETH on Robinhood Chain to it. You can also write down 24 recovery words, see "Recovery words" below.', 'Deine Wallet ist live im Mainnet. Schick einen kleinen Betrag ETH auf Robinhood Chain hin. Du kannst dir auch 24 Wiederherstellungswörter aufschreiben, siehe "Wiederherstellungswörter" unten.', 'Tu wallet ya está activa en mainnet. Envíale una cantidad pequeña de ETH en Robinhood Chain. También puedes anotar 24 palabras de recuperación, mira "Palabras de recuperación" abajo.'],
['Your wallet is live. Send some test ETH to it and try a transfer. You can also write down 24 recovery words, see "Recovery words" below.', 'Deine Wallet ist live. Schick etwas Test-ETH hin und probier eine Überweisung aus. Du kannst dir auch 24 Wiederherstellungswörter aufschreiben, siehe "Wiederherstellungswörter" unten.', 'Tu wallet está activa. Envíale algo de ETH de prueba y prueba una transferencia. También puedes apuntar 24 palabras de recuperación, mira "Palabras de recuperación" abajo.'],
['Pick a password with at least 10 characters. It protects the wallet on this device.', 'Wähle ein Passwort mit mindestens 10 Zeichen. Es schützt die Wallet auf diesem Gerät.', 'Elige una contraseña de al menos 10 caracteres. Protege la wallet en este dispositivo.'],
['The backup file is damaged.', 'Die Backup-Datei ist beschädigt.', 'El archivo de copia está dañado.'],
['Looking for your wallet...', 'Suche deine Wallet...', 'Buscando tu wallet...'], ['Looking for your vault...', 'Suche deinen Vault...', 'Buscando tu bóveda...'],
['This backup does not match the wallet on chain.', 'Dieses Backup passt nicht zur Wallet auf der Chain.', 'Esta copia no coincide con la wallet en la cadena.'],
['Wallet restored from your words. A fresh backup file for this password was downloaded.', 'Wallet aus deinen Wörtern wiederhergestellt. Eine neue Backup-Datei für dieses Passwort wurde heruntergeladen.', 'Wallet restaurada con tus palabras. Se descargó un archivo de copia nuevo para esta contraseña.'],
['Wallet restored on this device.', 'Wallet auf diesem Gerät wiederhergestellt.', 'Wallet restaurada en este dispositivo.'],
['A signed {} ({}) has not arrived on chain yet.', 'Eine signierte {} ({}) ist noch nicht auf der Chain angekommen.', 'Una {} firmada ({}) aún no ha llegado a la cadena.'],
['Send the same signed message again.', 'Sende dieselbe signierte Nachricht nochmal.', 'Envía otra vez el mismo mensaje firmado.'],
['A one-time key never signs a second, different message.', 'Ein Einmal-Schlüssel signiert nie eine zweite, andere Nachricht.', 'Una clave de un solo uso nunca firma un segundo mensaje distinto.'],
['That is not a valid token address.', 'Das ist keine gültige Token-Adresse.', 'Esa no es una dirección de token válida.'], ['That token is already in your list.', 'Dieser Token ist schon in deiner Liste.', 'Ese token ya está en tu lista.'],
['The list holds up to 20 tokens.', 'Die Liste fasst bis zu 20 Token.', 'La lista admite hasta 20 tokens.'], ['No token found at that address on this network.', 'Unter dieser Adresse gibt es in diesem Netzwerk keinen Token.', 'No hay ningún token en esa dirección en esta red.'],
['{} added.', '{} hinzugefügt.', '{} añadido.'],
['+ Other token (paste address)', '+ Anderer Token (Adresse einfügen)', '+ Otro token (pegar dirección)'],
['{} picked. Anyone can make a token with any name, so check the address.', '{} ausgewählt. Jeder kann einen Token mit jedem Namen erstellen, prüfe also die Adresse.', '{} elegido. Cualquiera puede crear un token con cualquier nombre, así que comprueba la dirección.'],
['Address copied. Paste it at the faucet and press Send tokens.', 'Adresse kopiert. Füge sie beim Faucet ein und tippe auf Send tokens.', 'Dirección copiada. Pégala en el faucet y pulsa Send tokens.'],
['Copy your address first, the faucet asks for it.', 'Kopiere zuerst deine Adresse, der Faucet fragt danach.', 'Copia primero tu dirección, el faucet te la pedirá.'],
['Token transfer to {}', 'Token-Überweisung an {}', 'Transferencia de token a {}'], ['Bought tokens with {} ETH', 'Token für {} ETH gekauft', 'Tokens comprados con {} ETH'], ['Sold tokens for ETH', 'Token gegen ETH verkauft', 'Tokens vendidos por ETH'],
['{} ETH from {}', '{} ETH von {}', '{} ETH de {}'], ['{} allowed for swaps', '{} fürs Tauschen freigegeben', '{} permitido para intercambios'], ['Contract {}', 'Vertrag {}', 'Contrato {}'],
['Not sent, {}', 'Nicht gesendet, weil {}', 'No enviado, {}'], ['Message approved for an app', 'Nachricht für eine App bestätigt', 'Mensaje aprobado para una app'], ['The other side rejected it ({})', 'Die Gegenseite hat abgelehnt ({})', 'La otra parte lo rechazó ({})'],
['Signing with your next one-time key...', 'Signiere mit deinem nächsten Einmal-Schlüssel...', 'Firmando con tu siguiente clave de un solo uso...'], ['Signing with your one-time key...', 'Signiere mit deinem Einmal-Schlüssel...', 'Firmando con tu clave de un solo uso...'],
['Nothing was signed.', 'Es wurde nichts signiert.', 'No se firmó nada.'],
['The server reports an older state of your wallet than this device has seen.', 'Der Server meldet einen älteren Stand deiner Wallet, als dieses Gerät schon gesehen hat.', 'El servidor indica un estado de tu wallet más antiguo que el que ya vio este dispositivo.'],
['Try again in a minute.', 'Versuch es in einer Minute nochmal.', 'Inténtalo de nuevo en un minuto.'],
['The chain and this browser disagree about the message.', 'Chain und Browser sind sich bei der Nachricht nicht einig.', 'La cadena y este navegador no coinciden en el mensaje.'],
['This one-time key already signed something else on this device.', 'Dieser Einmal-Schlüssel hat auf diesem Gerät schon etwas anderes signiert.', 'Esta clave de un solo uso ya firmó otra cosa en este dispositivo.'],
['Reload the page and try again in a minute.', 'Lade die Seite neu und versuch es in einer Minute nochmal.', 'Recarga la página e inténtalo de nuevo en un minuto.'],
['This browser could not save its key state.', 'Dieser Browser konnte den Stand der Schlüssel nicht speichern.', 'Este navegador no pudo guardar el estado de las claves.'],
['Free up storage or leave private mode.', 'Gib Speicher frei oder verlass den privaten Modus.', 'Libera espacio o sal del modo privado.'],
['This action needs more gas than the gas server delivers.', 'Diese Aktion braucht mehr Gas, als der Gas-Server liefert.', 'Esta acción necesita más gas del que entrega el servidor de gas.'],
['Delivering your signed {}...', 'Deine signierte {} wird ausgeliefert...', 'Entregando tu {} firmada...'],
['Sent to the network. Waiting for it to land...', 'Ans Netzwerk gesendet. Warte auf Bestätigung...', 'Enviado a la red. Esperando confirmación...'],
['It is on its way but not confirmed yet.', 'Es ist unterwegs, aber noch nicht bestätigt.', 'Está en camino pero aún no se ha confirmado.'],
['The page updates on its own.', 'Die Seite aktualisiert sich von selbst.', 'La página se actualiza sola.'],
['Use "Send it again" only if it does not arrive.', 'Nutze "Nochmal senden" nur, wenn es nicht ankommt.', 'Usa "Enviar de nuevo" solo si no llega.'],
['The network rejected the delivery.', 'Das Netzwerk hat die Auslieferung abgelehnt.', 'La red rechazó la entrega.'], ['Your funds did not move.', 'Dein Guthaben hat sich nicht bewegt.', 'Tus fondos no se movieron.'],
['Use "Send it again".', 'Nutze "Nochmal senden".', 'Usa "Enviar de nuevo".'],
['Your funds are still in the wallet.', 'Dein Guthaben ist noch in der Wallet.', 'Tus fondos siguen en la wallet.'],
['That one-time key is used up, the next one is ready.', 'Dieser Einmal-Schlüssel ist verbraucht, der nächste ist bereit.', 'Esa clave de un solo uso está gastada, la siguiente está lista.'],
['It already arrived.', 'Es ist schon angekommen.', 'Ya ha llegado.'],
['Done. Your {} ({}) went through.', 'Fertig. Deine {} ({}) ist durch.', 'Listo. Tu {} ({}) se completó.'],
['It arrived, but nothing moved because {}.', 'Es ist angekommen, aber nichts hat sich bewegt, weil {}.', 'Llegó, pero no se movió nada porque {}.'], ['It arrived, but nothing moved.', 'Es ist angekommen, aber nichts hat sich bewegt.', 'Llegó, pero no se movió nada.'],
['A signed action is still on its way. Use "Send it again" first.', 'Eine signierte Aktion ist noch unterwegs. Nutze zuerst "Nochmal senden".', 'Una acción firmada aún está en camino. Usa primero "Enviar de nuevo".'],
['That is not a valid recipient address.', 'Das ist keine gültige Empfängeradresse.', 'Esa no es una dirección de destinatario válida.'], ['That is your own wallet address.', 'Das ist deine eigene Wallet-Adresse.', 'Esa es tu propia dirección de wallet.'],
['Pick an asset.', 'Wähle ein Asset.', 'Elige un activo.'], ['That amount is not a number.', 'Dieser Betrag ist keine Zahl.', 'Esa cantidad no es un número.'], ['Enter an amount above zero.', 'Gib einen Betrag über null ein.', 'Escribe una cantidad mayor que cero.'],
['The wallet only holds {} {}.', 'Die Wallet enthält nur {} {}.', 'La wallet solo tiene {} {}.'], ['The wallet only holds {} ETH.', 'Die Wallet enthält nur {} ETH.', 'La wallet solo tiene {} ETH.'],
['The wallet needs a little ETH for the network fee.', 'Die Wallet braucht etwas ETH für die Netzwerkgebühr.', 'La wallet necesita un poco de ETH para la comisión de red.'],
['Done. {} sent to {}.', 'Fertig. {} an {} gesendet.', 'Listo. {} enviados a {}.'],
['Nothing was sent because {}.', 'Es wurde nichts gesendet, weil {}.', 'No se envió nada porque {}.'], ['The recipient rejected the transfer.', 'Der Empfänger hat die Überweisung abgelehnt.', 'El destinatario rechazó la transferencia.'],
['No price found for this pair right now.', 'Für dieses Paar gibt es gerade keinen Preis.', 'Ahora mismo no hay precio para este par.'],
['You get about {} {}. QSHIELD fee {} ETH.', 'Du bekommst etwa {} {}. QSHIELD-Gebühr {} ETH.', 'Recibes unos {} {}. Comisión de QSHIELD {} ETH.'],
['Add a token to your list first.', 'Füge zuerst einen Token zu deiner Liste hinzu.', 'Primero añade un token a tu lista.'],
['Enter an amount, or pick a pair that has a price.', 'Gib einen Betrag ein oder wähle ein Paar mit Preis.', 'Escribe una cantidad o elige un par con precio.'],
['Step 1 of 2. Allowing the swap contract to take exactly {}...', 'Schritt 1 von 2. Der Tauschvertrag darf genau {} nehmen...', 'Paso 1 de 2. Permitiendo al contrato de intercambio tomar exactamente {}...'],
['The approval did not go through because {}.', 'Die Freigabe ging nicht durch, weil {}.', 'La aprobación no se completó porque {}.'], ['The approval did not go through.', 'Die Freigabe ging nicht durch.', 'La aprobación no se completó.'],
['Done. Swapped {} for about {}.', 'Fertig. {} gegen etwa {} getauscht.', 'Listo. Intercambiaste {} por unos {}.'],
['Nothing was swapped because {}.', 'Es wurde nichts getauscht, weil {}.', 'No se intercambió nada porque {}.'],
['The swap did not go through, most likely because the price moved.', 'Der Tausch ging nicht durch, wahrscheinlich weil sich der Preis bewegt hat.', 'El intercambio no se completó, probablemente porque el precio cambió.'],
['Keys locked.', 'Schlüssel gesperrt.', 'Claves bloqueadas.'],
['A signed action is still on its way. Wait until it arrived before you remove the wallet from this device.', 'Eine signierte Aktion ist noch unterwegs. Warte, bis sie angekommen ist, bevor du die Wallet von diesem Gerät entfernst.', 'Una acción firmada aún está en camino. Espera a que llegue antes de quitar la wallet de este dispositivo.'],
['Remove this wallet from this device? You can only get back in with your backup file and password.', 'Diese Wallet von diesem Gerät entfernen? Zurück kommst du nur mit deiner Backup-Datei und deinem Passwort.', '¿Quitar esta wallet de este dispositivo? Solo podrás volver a entrar con tu archivo de copia y tu contraseña.'],
// apps
['An app', 'Eine App', 'Una app'], ['Could not load the connect module.', 'Das Verbindungsmodul konnte nicht geladen werden.', 'No se pudo cargar el módulo de conexión.'],
['That is not a WalletConnect link. It starts with wc: and comes from the app.', 'Das ist kein WalletConnect-Link. Er beginnt mit wc: und kommt von der App.', 'Ese no es un enlace de WalletConnect. Empieza por wc: y viene de la app.'],
['Connecting apps is not switched on yet.', 'Das Verbinden von Apps ist noch nicht eingeschaltet.', 'La conexión con apps aún no está activada.'], ['Connecting to the app...', 'Verbinde mit der App...', 'Conectando con la app...'],
['This browser has no camera access. Copy the link from the app instead.', 'Dieser Browser hat keinen Kamerazugriff. Kopiere stattdessen den Link aus der App.', 'Este navegador no tiene acceso a la cámara. Copia el enlace de la app en su lugar.'],
['The camera is blocked. Allow it for qshld.tech, or copy the link from the app instead.', 'Die Kamera ist blockiert. Erlaube sie für qshld.tech oder kopiere stattdessen den Link aus der App.', 'La cámara está bloqueada. Permítela para qshld.tech o copia el enlace de la app.'],
['Blocked', 'Blockiert', 'Bloqueado'], ['{} is on the WalletConnect list of scam sites. The connection was refused.', '{} steht auf der WalletConnect-Liste von Betrugsseiten. Die Verbindung wurde abgelehnt.', '{} está en la lista de sitios de estafa de WalletConnect. Se rechazó la conexión.'],
['Network not supported', 'Netzwerk nicht unterstützt', 'Red no compatible'],
['This app wants a network this wallet does not run on.', 'Diese App will ein Netzwerk, auf dem diese Wallet nicht läuft.', 'Esta app quiere una red en la que esta wallet no funciona.'],
['The wallet only runs on {}.', 'Die Wallet läuft nur auf {}.', 'La wallet solo funciona en {}.'], ['Switch the app to that network and connect again.', 'Stell die App auf dieses Netzwerk um und verbinde dich neu.', 'Cambia la app a esa red y vuelve a conectar.'],
['Connect to this app?', 'Mit dieser App verbinden?', '¿Conectar con esta app?'],
['The app sees your wallet address and can ask you to approve actions. It cannot move anything on its own.', 'Die App sieht deine Wallet-Adresse und kann dich bitten, Aktionen zu bestätigen. Selbst bewegen kann sie nichts.', 'La app ve tu dirección de wallet y puede pedirte que apruebes acciones. No puede mover nada por su cuenta.'],
['This request does not come from the site it names. Only connect if you opened the app yourself.', 'Diese Anfrage kommt nicht von der Seite, die sie nennt. Verbinde dich nur, wenn du die App selbst geöffnet hast.', 'Esta solicitud no viene del sitio que dice. Conéctate solo si abriste la app tú mismo.'],
['Connected to {}.', 'Mit {} verbunden.', 'Conectado a {}.'],
['This lets that address take all of this token from your wallet, now and later. Only approve it for an app you trust.', 'Damit darf diese Adresse den ganzen Bestand dieses Tokens aus deiner Wallet nehmen, jetzt und später. Bestätige das nur für eine App, der du vertraust.', 'Esto permite que esa dirección se lleve todo este token de tu wallet, ahora y después. Apruébalo solo para una app de confianza.'],
['This lets someone else move every item of this collection out of your wallet.', 'Damit kann jemand anderes jedes Objekt dieser Sammlung aus deiner Wallet bewegen.', 'Esto permite que otra persona saque de tu wallet todos los objetos de esta colección.'],
['Signed with your next one-time key. The gas is on us.', 'Signiert mit deinem nächsten Einmal-Schlüssel. Das Gas übernehmen wir.', 'Se firma con tu siguiente clave de un solo uso. Nosotros pagamos el gas.'],
['Approve this transaction?', 'Diese Transaktion bestätigen?', '¿Aprobar esta transacción?'], ['Sign this message?', 'Diese Nachricht signieren?', '¿Firmar este mensaje?'],
['This app checks the signature on chain, so the message is approved with your next one-time key and stays approved. Gas is on us.', 'Diese App prüft die Signatur auf der Chain. Die Nachricht wird deshalb mit deinem nächsten Einmal-Schlüssel bestätigt und bleibt bestätigt. Das Gas übernehmen wir.', 'Esta app comprueba la firma en la cadena, así que el mensaje se aprueba con tu siguiente clave de un solo uso y queda aprobado. Nosotros pagamos el gas.'],
['Nothing happened because {}.', 'Es ist nichts passiert, weil {}.', 'No pasó nada porque {}.'], ["The app's contract rejected it.", 'Der Vertrag der App hat abgelehnt.', 'El contrato de la app lo rechazó.'],
['Done. {} for {}.', 'Fertig. {} für {}.', 'Listo. {} para {}.'],
// vault
['Vault is empty. Reload the page to refill the demo.', 'Der Vault ist leer. Lade die Seite neu, um die Demo aufzufüllen.', 'La bóveda está vacía. Recarga la página para rellenar la demo.'],
['Nothing to steal yet. Make a withdrawal first.', 'Noch nichts zu stehlen. Heb erst etwas ab.', 'Aún no hay nada que robar. Haz primero un retiro.'],
['Rejected. Code #{} is already burned, the vault ignores it. Your funds stay put.', 'Abgelehnt. Code #{} ist schon verbrannt, der Vault ignoriert ihn. Dein Guthaben bleibt, wo es ist.', 'Rechazado. El código #{} ya está quemado, la bóveda lo ignora. Tus fondos no se mueven.'],
['Code #{} signed 0.1 ETH out and is now burned. Code #{} takes over.', 'Code #{} hat 0.1 ETH herausgegeben und ist jetzt verbrannt. Code #{} übernimmt.', 'El código #{} firmó la salida de 0.1 ETH y ya está quemado. El código #{} toma el relevo.'],
['Your vault holds 1 ETH. Code #1 is ready.', 'Dein Vault enthält 1 ETH. Code #1 ist bereit.', 'Tu bóveda tiene 1 ETH. El código #1 está listo.'],
['You cancelled in your wallet. Nothing was sent.', 'Du hast in deiner Wallet abgebrochen. Es wurde nichts gesendet.', 'Cancelaste en tu wallet. No se envió nada.'],
['The vault rejected it: {}', 'Der Vault hat abgelehnt: {}', 'La bóveda lo rechazó: {}'],
['Your wallet does not have enough test ETH for gas.', 'Deine Wallet hat nicht genug Test-ETH fürs Gas.', 'Tu wallet no tiene suficiente ETH de prueba para el gas.'],
['Backup confirmed.', 'Backup bestätigt.', 'Copia confirmada.'], ['Confirm in your wallet...', 'Bestätige in deiner Wallet...', 'Confirma en tu wallet...'], ['Deploying your vault...', 'Dein Vault wird deployt...', 'Desplegando tu bóveda...'],
['The vault was created but its address could not be read. Use restore with your backup.', 'Der Vault wurde erstellt, aber seine Adresse konnte nicht gelesen werden. Nutze Wiederherstellen mit deinem Backup.', 'La bóveda se creó pero no se pudo leer su dirección. Usa restaurar con tu copia.'],
['Your vault is live.', 'Dein Vault ist live.', 'Tu bóveda está activa.'],
['Could not find the vault automatically. Paste its address and try again.', 'Der Vault wurde nicht automatisch gefunden. Füge seine Adresse ein und versuch es nochmal.', 'No se encontró la bóveda automáticamente. Pega su dirección e inténtalo de nuevo.'],
['That vault address is not valid.', 'Diese Vault-Adresse ist ungültig.', 'Esa dirección de bóveda no es válida.'], ['This backup does not control that vault.', 'Dieses Backup steuert diesen Vault nicht.', 'Esta copia no controla esa bóveda.'],
['Vault restored.', 'Vault wiederhergestellt.', 'Bóveda restaurada.'],
['A signed withdrawal of {} to {} is waiting.', 'Eine signierte Abhebung von {} an {} wartet.', 'Un retiro firmado de {} a {} está pendiente.'], ['It may already be on its way.', 'Sie ist vielleicht schon unterwegs.', 'Puede que ya esté en camino.'],
['It goes out with the exact same signature and cannot be changed.', 'Sie geht mit genau derselben Signatur raus und lässt sich nicht ändern.', 'Sale con exactamente la misma firma y no se puede cambiar.'],
['That rule is what keeps one-time keys safe.', 'Diese Regel hält Einmal-Schlüssel sicher.', 'Esa regla es la que mantiene seguras las claves de un solo uso.'],
['Key used, nothing sent: {}', 'Schlüssel benutzt, nichts gesendet: {}', 'Clave usada, no se envió nada: {}'], ['Recipient refused{}, funds stayed in the vault', 'Empfänger hat abgelehnt{}, das Guthaben blieb im Vault', 'El destinatario rechazó{}, los fondos se quedaron en la bóveda'],
['History is not available on this network right now.', 'Der Verlauf ist in diesem Netzwerk gerade nicht verfügbar.', 'El historial no está disponible en esta red ahora mismo.'],
['Enter an amount like 0.01', 'Gib einen Betrag wie 0.01 ein', 'Escribe una cantidad como 0.01'], ['Enter an amount like 0.005', 'Gib einen Betrag wie 0.005 ein', 'Escribe una cantidad como 0.005'],
['Depositing...', 'Zahle ein...', 'Depositando...'], ['Deposit arrived.', 'Einzahlung angekommen.', 'Depósito recibido.'],
['Finish the waiting withdrawal first.', 'Schließ zuerst die wartende Abhebung ab.', 'Termina primero el retiro pendiente.'], ['Enter a valid recipient address.', 'Gib eine gültige Empfängeradresse ein.', 'Escribe una dirección de destinatario válida.'],
['Enter the token contract address.', 'Gib die Vertragsadresse des Tokens ein.', 'Escribe la dirección del contrato del token.'], ['That address is not a readable ERC-20 token.', 'Diese Adresse ist kein lesbarer ERC-20-Token.', 'Esa dirección no es un token ERC-20 legible.'],
['The vault only holds {} {}.', 'Der Vault enthält nur {} {}.', 'La bóveda solo tiene {} {}.'],
['The keys in this browser do not match the vault. Nothing was signed.', 'Die Schlüssel in diesem Browser passen nicht zum Vault. Es wurde nichts signiert.', 'Las claves de este navegador no coinciden con la bóveda. No se firmó nada.'],
['Safety check failed: the message to sign did not match the contract. Nothing was signed.', 'Sicherheitsprüfung fehlgeschlagen: Die zu signierende Nachricht passte nicht zum Vertrag. Es wurde nichts signiert.', 'Falló la comprobación de seguridad: el mensaje a firmar no coincidía con el contrato. No se firmó nada.'],
['Confirm the gas payment in your wallet...', 'Bestätige die Gaszahlung in deiner Wallet...', 'Confirma el pago del gas en tu wallet...'],
['Withdrawal sent. Waiting for the network...', 'Abhebung gesendet. Warte aufs Netzwerk...', 'Retiro enviado. Esperando a la red...'],
['Done. The key is retired and the next one is ready.', 'Fertig. Der Schlüssel ist stillgelegt und der nächste ist bereit.', 'Listo. La clave está retirada y la siguiente está lista.'],
['Key used but nothing was sent: {}. Your funds are still in the vault.', 'Schlüssel benutzt, aber nichts gesendet: {}. Dein Guthaben ist noch im Vault.', 'Clave usada pero no se envió nada: {}. Tus fondos siguen en la bóveda.'],
['The recipient refused the transfer. Your funds are still in the vault and the next key is ready.', 'Der Empfänger hat die Überweisung abgelehnt. Dein Guthaben ist noch im Vault und der nächste Schlüssel ist bereit.', 'El destinatario rechazó la transferencia. Tus fondos siguen en la bóveda y la siguiente clave está lista.'],
['You cancelled in your wallet. The signed withdrawal is kept, send it again when you are ready.', 'Du hast in deiner Wallet abgebrochen. Die signierte Abhebung bleibt gespeichert, sende sie nochmal, wenn du bereit bist.', 'Cancelaste en tu wallet. El retiro firmado se guarda, envíalo de nuevo cuando quieras.'],
// scanner
['Paste a {} address', '{}-Adresse einfügen', 'Pega una dirección de {}'],
['Paste a wallet address to scan.', 'Füge eine Wallet-Adresse zum Scannen ein.', 'Pega una dirección de wallet para escanear.'],
['That does not look like a {} address. Check it, or pick the right chain above.', 'Das sieht nicht nach einer {}-Adresse aus. Prüfe sie oder wähle oben die richtige Blockchain.', 'Eso no parece una dirección de {}. Revísala o elige la cadena correcta arriba.'],
['Address format: {}', 'Adressformat: {}', 'Formato de dirección: {}'], ['Connecting to {} nodes', 'Verbinde mit {}-Nodes', 'Conectando con nodos de {}'],
['Reading signature history', 'Lese den Signaturverlauf', 'Leyendo el historial de firmas'], ['Checking public key exposure', 'Prüfe, ob der öffentliche Schlüssel offenliegt', 'Comprobando la exposición de la clave pública'],
['The scanner sent an unreadable reply. Try again.', 'Der Scanner hat eine unlesbare Antwort geschickt. Versuch es nochmal.', 'El escáner envió una respuesta ilegible. Inténtalo de nuevo.'],
['Could not reach the scanner. Check your connection and try again.', 'Der Scanner ist nicht erreichbar. Prüfe deine Verbindung und versuch es nochmal.', 'No se pudo conectar con el escáner. Revisa tu conexión e inténtalo de nuevo.'],
['Scan stopped', 'Scan gestoppt', 'Escaneo detenido'], ['Unknown error. Try again.', 'Unbekannter Fehler. Versuch es nochmal.', 'Error desconocido. Inténtalo de nuevo.'], ['Unknown error.', 'Unbekannter Fehler.', 'Error desconocido.'],
['Exposed', 'Offen', 'Expuesta'], ['Protected', 'Geschützt', 'Protegida'], ['Exposed by design', 'Von Haus aus offen', 'Expuesta por diseño'], ['No private key', 'Kein privater Schlüssel', 'Sin clave privada'], ['Smart contract', 'Smart Contract', 'Contrato inteligente'], ['Program account', 'Programmkonto', 'Cuenta de programa'],
['Outgoing transactions', 'Ausgehende Transaktionen', 'Transacciones salientes'], ['Total transactions', 'Transaktionen gesamt', 'Transacciones totales'], ['Balance', 'Guthaben', 'Saldo'], ['Total received', 'Insgesamt empfangen', 'Total recibido'], ['Address type', 'Adresstyp', 'Tipo de dirección'], ['Public key', 'Öffentlicher Schlüssel', 'Clave pública'], ['Signature scheme', 'Signaturverfahren', 'Esquema de firma'],
['Share result on X', 'Ergebnis auf X teilen', 'Compartir resultado en X'], ['Get alerts for this wallet', 'Alarme für diese Wallet', 'Recibir alertas de esta wallet'], ['Scan another wallet', 'Andere Wallet scannen', 'Escanear otra wallet'],
['Taproot puts the public key inside the address. For long term storage a SegWit address (bc1q) that has never sent anything keeps the key hidden behind a hash.', 'Bei Taproot steckt der öffentliche Schlüssel in der Adresse. Für langfristige Aufbewahrung hält eine SegWit-Adresse (bc1q), die noch nie etwas gesendet hat, den Schlüssel hinter einem Hash versteckt.', 'Taproot pone la clave pública dentro de la dirección. Para guardar a largo plazo, una dirección SegWit (bc1q) que nunca haya enviado nada mantiene la clave oculta tras un hash.'],
['Every Solana address is its own public key, so there is no hash to hide behind. Real protection on Solana means a quantum resistant vault program. Those exist but are optional and still early.', 'Jede Solana-Adresse ist ihr eigener öffentlicher Schlüssel, es gibt also keinen Hash als Versteck. Echter Schutz heißt bei Solana ein quantenresistentes Vault-Programm. Solche gibt es, aber sie sind optional und noch früh.', 'Cada dirección de Solana es su propia clave pública, así que no hay hash detrás del que esconderse. La protección real en Solana es un programa de bóveda resistente a la computación cuántica. Existen, pero son opcionales y aún tempranos.'],
['Nothing to migrate here. Check the wallet that controls this program instead.', 'Hier gibt es nichts umzuziehen. Prüfe stattdessen die Wallet, die dieses Programm steuert.', 'Aquí no hay nada que migrar. Revisa en su lugar la wallet que controla este programa.'],
['Move long term funds to a fresh address that has never sent a transaction, and do not reuse addresses. Most modern wallets create a new receive address for you.', 'Zieh langfristiges Guthaben auf eine frische Adresse um, die noch nie eine Transaktion gesendet hat, und benutze Adressen nicht doppelt. Die meisten modernen Wallets erzeugen dir eine neue Empfangsadresse.', 'Mueve los fondos a largo plazo a una dirección nueva que nunca haya enviado una transacción y no reutilices direcciones. La mayoría de las wallets modernas te crean una dirección de recepción nueva.'],
['On EVM chains every send reveals the key, so a fresh address only stays hidden until its first send. Keep long term funds on an address you only ever receive to.', 'Auf EVM-Chains zeigt jedes Senden den Schlüssel, eine frische Adresse bleibt also nur bis zum ersten Senden versteckt. Halte langfristiges Guthaben auf einer Adresse, auf die du nur empfängst.', 'En las cadenas EVM cada envío revela la clave, así que una dirección nueva solo queda oculta hasta su primer envío. Guarda los fondos a largo plazo en una dirección en la que solo recibas.'],
['Keep it that way. The first send from this address puts its public key on-chain for good.', 'Lass es so. Das erste Senden von dieser Adresse bringt ihren öffentlichen Schlüssel für immer auf die Chain.', 'Mantenlo así. El primer envío desde esta dirección pone su clave pública en la cadena para siempre.'],
['Quantum risk here depends on how the keys behind this account are managed.', 'Das Quantenrisiko hängt hier davon ab, wie die Schlüssel hinter diesem Konto verwaltet werden.', 'El riesgo cuántico aquí depende de cómo se gestionen las claves detrás de esta cuenta.'],
['Open @{}', '@{} öffnen', 'Abrir @{}'], ['Bot goes live shortly', 'Der Bot startet in Kürze', 'El bot estará activo pronto'], ['Alerts switch on as soon as the bot is connected.', 'Die Alarme gehen an, sobald der Bot verbunden ist.', 'Las alertas se activan en cuanto el bot esté conectado.'],
['Stop', 'Stopp', 'Alto'], ['That is a private key or seed phrase. Never paste it anywhere. Move your funds if you shared it.', 'Das ist ein privater Schlüssel oder eine Seed-Phrase. Füge so etwas nirgends ein. Zieh dein Guthaben um, falls du es geteilt hast.', 'Eso es una clave privada o una frase semilla. Nunca la pegues en ningún sitio. Mueve tus fondos si la compartiste.'],
['Paste the account public key. It starts with xpub, ypub or zpub and is about 111 characters long.', 'Füge den öffentlichen Kontoschlüssel ein. Er beginnt mit xpub, ypub oder zpub und ist etwa 111 Zeichen lang.', 'Pega la clave pública de la cuenta. Empieza por xpub, ypub o zpub y tiene unos 111 caracteres.'],
['Deriving receive and change addresses', 'Leite Empfangs- und Wechseladressen ab', 'Derivando direcciones de recepción y de cambio'],
['All hidden', 'Alles versteckt', 'Todo oculto'], ['Partly exposed', 'Teilweise offen', 'Parcialmente expuesta'], ['Fully exposed', 'Komplett offen', 'Totalmente expuesta'], ['Empty wallet', 'Leere Wallet', 'Wallet vacía'], ['No activity', 'Keine Aktivität', 'Sin actividad'],
['{} addresses with history', '{} Adressen mit Verlauf', '{} direcciones con historial'], ['Total', 'Gesamt', 'Total'], ['On exposed addresses', 'Auf offenen Adressen', 'En direcciones expuestas'], ['Still hidden', 'Noch versteckt', 'Aún oculto'],
['Move these first:', 'Diese zuerst umziehen:', 'Mueve estas primero:'], ['Address types found: {}.', 'Gefundene Adresstypen: {}.', 'Tipos de dirección encontrados: {}.'], ['Taproot accounts are not covered yet.', 'Taproot-Konten werden noch nicht abgedeckt.', 'Las cuentas Taproot aún no están cubiertas.'],
// messages that come from the QSHIELD API
['Taproot addresses contain the public key itself, so it is visible before any send.', 'Taproot-Adressen enthalten den öffentlichen Schlüssel selbst, er ist also schon vor jedem Senden sichtbar.', 'Las direcciones Taproot contienen la propia clave pública, así que es visible antes de cualquier envío.'],
['{} is exposed.', '{} liegen offen.', '{} están expuestos.'], ['No funds at risk right now.', 'Gerade ist kein Guthaben gefährdet.', 'Ahora mismo no hay fondos en riesgo.'], ['No funds at risk.', 'Kein Guthaben gefährdet.', 'Sin fondos en riesgo.'],
['1 outgoing transaction detected.', '1 ausgehende Transaktion gefunden.', '1 transacción saliente detectada.'], ['{} outgoing transactions detected.', '{} ausgehende Transaktionen gefunden.', '{} transacciones salientes detectadas.'],
['Public key permanently visible on-chain.', 'Der öffentliche Schlüssel ist dauerhaft auf der Chain sichtbar.', 'La clave pública es visible en la cadena para siempre.'], ['{} remains at risk.', '{} bleiben gefährdet.', '{} siguen en riesgo.'], ['Balance moved.', 'Das Guthaben wurde bewegt.', 'El saldo se movió.'],
['No outgoing transactions.', 'Keine ausgehenden Transaktionen.', 'Sin transacciones salientes.'], ['Public key never revealed.', 'Der öffentliche Schlüssel wurde nie gezeigt.', 'La clave pública nunca se reveló.'],
['{} quantum-safe as long as no send occurs.', '{} sind sicher vor Quantencomputern, solange nichts gesendet wird.', '{} a salvo de la computación cuántica mientras no haya envíos.'],
['Contract address. Quantum risk depends on underlying key management.', 'Vertragsadresse. Das Quantenrisiko hängt von der Verwaltung der Schlüssel dahinter ab.', 'Dirección de contrato. El riesgo cuántico depende de la gestión de las claves que hay detrás.'],
['1 signed transaction detected.', '1 signierte Transaktion gefunden.', '1 transacción firmada detectada.'], ['{} signed transactions detected.', '{} signierte Transaktionen gefunden.', '{} transacciones firmadas detectadas.'],
['Public key visible on {}.', 'Der öffentliche Schlüssel ist auf {} sichtbar.', 'La clave pública es visible en {}.'], ['{} at risk.', '{} gefährdet.', '{} en riesgo.'],
['No outgoing transactions on {}.', 'Keine ausgehenden Transaktionen auf {}.', 'Sin transacciones salientes en {}.'], ['Public key not revealed.', 'Der öffentliche Schlüssel wurde nicht gezeigt.', 'La clave pública no se reveló.'],
['Solana program, not a wallet.', 'Solana-Programm, keine Wallet.', 'Programa de Solana, no una wallet.'],
["This address is not on the Ed25519 curve, so no private key exists for it and Shor's algorithm has nothing to recover.", 'Diese Adresse liegt nicht auf der Ed25519-Kurve, es gibt also keinen privaten Schlüssel dazu, und Shors Algorithmus hat nichts zurückzurechnen.', 'Esta dirección no está en la curva Ed25519, así que no existe clave privada y el algoritmo de Shor no tiene nada que recuperar.'],
['Funds here are controlled by a program.', 'Das Guthaben hier wird von einem Programm gesteuert.', 'Los fondos aquí los controla un programa.'], ['Balance: {}.', 'Guthaben: {}.', 'Saldo: {}.'],
['Solana addresses are the public key.', 'Solana-Adressen sind der öffentliche Schlüssel.', 'Las direcciones de Solana son la clave pública.'], ['No hash layer exists.', 'Es gibt keine Hash-Schicht.', 'No hay capa de hash.'], ['Ed25519 key visible by design.', 'Der Ed25519-Schlüssel ist von Haus aus sichtbar.', 'La clave Ed25519 es visible por diseño.'],
['{} quantum-vulnerable from arrival.', '{} sind ab Eingang für Quantencomputer angreifbar.', '{} vulnerables a la computación cuántica desde que llegan.'],
['No activity found for this key. Check that it is the right account key.', 'Für diesen Schlüssel wurde keine Aktivität gefunden. Prüfe, ob es der richtige Kontoschlüssel ist.', 'No se encontró actividad para esta clave. Comprueba que sea la clave correcta de la cuenta.'],
['This wallet has history but no balance right now.', 'Diese Wallet hat einen Verlauf, aber gerade kein Guthaben.', 'Esta wallet tiene historial pero ahora mismo no tiene saldo.'],
['All {} sits on addresses that never sent anything. Public keys are still hidden behind hashes.', 'Alle {} liegen auf Adressen, die nie etwas gesendet haben. Die öffentlichen Schlüssel sind noch hinter Hashes versteckt.', 'Todos los {} están en direcciones que nunca enviaron nada. Las claves públicas siguen ocultas tras hashes.'],
['{} of {} ({}%) sits on addresses whose public key is already on-chain. Move those funds to fresh, never used addresses.', '{} von {} ({} %) liegen auf Adressen, deren öffentlicher Schlüssel schon auf der Chain steht. Zieh dieses Guthaben auf frische, nie benutzte Adressen um.', '{} de {} ({} %) están en direcciones cuya clave pública ya está en la cadena. Mueve esos fondos a direcciones nuevas, nunca usadas.'],
['Paste an extended public key that starts with xpub, ypub or zpub.', 'Füge einen erweiterten öffentlichen Schlüssel ein, der mit xpub, ypub oder zpub beginnt.', 'Pega una clave pública extendida que empiece por xpub, ypub o zpub.'],
['That key could not be read. Check that you copied the full public key.', 'Dieser Schlüssel konnte nicht gelesen werden. Prüfe, ob du den ganzen öffentlichen Schlüssel kopiert hast.', 'No se pudo leer esa clave. Comprueba que copiaste la clave pública completa.'],
['That is a private key. Never paste a private key anywhere.', 'Das ist ein privater Schlüssel. Füge niemals einen privaten Schlüssel irgendwo ein.', 'Eso es una clave privada. Nunca pegues una clave privada en ningún sitio.'],
['No more new wallets today. Try again tomorrow.', 'Heute keine neuen Wallets mehr. Versuch es morgen nochmal.', 'No hay más wallets nuevas hoy. Inténtalo de nuevo mañana.'],
['The gas server reached its daily budget. Try again tomorrow.', 'Der Gas-Server hat sein Tagesbudget erreicht. Versuch es morgen nochmal.', 'El servidor de gas alcanzó su presupuesto diario. Inténtalo de nuevo mañana.'],
['One operation every few seconds per wallet. Try again in a moment.', 'Eine Aktion alle paar Sekunden pro Wallet. Versuch es gleich nochmal.', 'Una operación cada pocos segundos por wallet. Inténtalo de nuevo en un momento.'],
['This wallet reached its daily free limit.', 'Diese Wallet hat ihr kostenloses Tageslimit erreicht.', 'Esta wallet alcanzó su límite gratuito diario.'],
['The gas server is not set up yet.', 'Der Gas-Server ist noch nicht eingerichtet.', 'El servidor de gas aún no está configurado.'],
['This operation asks for more gas than the gas server delivers.', 'Diese Aktion verlangt mehr Gas, als der Gas-Server liefert.', 'Esta operación pide más gas del que entrega el servidor de gas.'],
['This address is not a QSHIELD wallet.', 'Diese Adresse ist keine QSHIELD Wallet.', 'Esta dirección no es una QSHIELD Wallet.'],
['The wallet does not hold enough ETH for the fee.', 'Die Wallet hat nicht genug ETH für die Gebühr.', 'La wallet no tiene suficiente ETH para la comisión.'],
['The daily ETH limit of this wallet leaves no room for the fee today.', 'Das ETH-Tageslimit dieser Wallet lässt heute keinen Platz für die Gebühr.', 'El límite diario de ETH de esta wallet no deja margen para la comisión hoy.'],
['The chain rejects this operation. The signature does not match the current key.', 'Die Chain lehnt diese Aktion ab. Die Signatur passt nicht zum aktuellen Schlüssel.', 'La cadena rechaza esta operación. La firma no coincide con la clave actual.'],
['This operation needs too much gas for the gas server.', 'Diese Aktion braucht zu viel Gas für den Gas-Server.', 'Esta operación necesita demasiado gas para el servidor de gas.'],
['Rate limit. Try again in a minute.', 'Zu viele Anfragen. Versuch es in einer Minute nochmal.', 'Demasiadas solicitudes. Inténtalo de nuevo en un minuto.'],
['The scan failed. Try again in a minute.', 'Der Scan ist fehlgeschlagen. Versuch es in einer Minute nochmal.', 'El escaneo falló. Inténtalo de nuevo en un minuto.'],
['The wallet scan failed. Try again in a minute.', 'Der Wallet-Scan ist fehlgeschlagen. Versuch es in einer Minute nochmal.', 'El escaneo de la wallet falló. Inténtalo de nuevo en un minuto.'],
['The gas server could not send this. Try again in a minute.', 'Der Gas-Server konnte das nicht senden. Versuch es in einer Minute nochmal.', 'El servidor de gas no pudo enviarlo. Inténtalo de nuevo en un minuto.'],
['Invalid address for this chain.', 'Ungültige Adresse für diese Blockchain.', 'Dirección no válida para esta cadena.']
];
const I = L === 'de' ? 1 : L === 'es' ? 2 : 0;
const exact = new Map(), pats = [];
const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
for (const e of E) {
  if (e[0].includes('{}')) pats.push([new RegExp('^' + e[0].split('{}').map(reEsc).join('(.+?)') + '$'), e[I], /[.!?] /.test(e[0])]);
  else exact.set(e[0], e[I]);
}
pats.sort((a, b) => b[0].source.length - a[0].source.length);
function one(s, multiOnly) {
  if (exact.has(s)) return exact.get(s);
  for (const [re, t, multi] of pats) {
    if (multiOnly && !multi) continue;
    const m = s.match(re); if (!m) continue;
    let k = 1;
    return t.replace(/\{(\d*)\}/g, (_, d) => { const v = m[d ? +d : k++] || ''; return exact.has(v) ? exact.get(v) : v; });
  }
  return null;
}
function T(s) {
  if (!I || typeof s !== 'string' || !/[A-Za-z]/.test(s)) return s;
  const lead = s.match(/^\s*/)[0], tail = s.match(/\s*$/)[0], core = s.trim();
  // whole message first, then sentence by sentence, so a changing part never swallows the next sentence
  let r = exact.has(core) ? exact.get(core) : one(core, true);
  if (r == null) {
    const parts = core.split(/(?<=[.!?])\s+(?=["A-Z0-9])/);
    if (parts.length > 1) { let hit = false; const out = parts.map(p => { const x = one(p); if (x != null) hit = true; return x == null ? p : x; }); if (hit) r = out.join(' '); }
    else r = one(core);
  }
  return r == null ? s : lead + r + tail;
}
window.QS_T = T;
if (!I) return;
const SKIP_SEL = 'code,pre,textarea,script,style,[translate="no"],#w-wordgrid,.wrecv,.wreq-msg,#w-addr,#w-addr2';
const ATTRS = ['placeholder', 'aria-label', 'title'];
function doText(n) {
  const p = n.parentElement; if (!p || p.closest(SKIP_SEL)) return;
  const v = T(n.data); if (v !== n.data) n.data = v;
}
function doEl(el) {
  if (el.closest && el.closest(SKIP_SEL)) return;
  for (const a of ATTRS) if (el.hasAttribute && el.hasAttribute(a)) { const o = el.getAttribute(a), v = T(o); if (v !== o) el.setAttribute(a, v); }
}
function walk(n) {
  if (n.nodeType === 3) return doText(n);
  if (n.nodeType !== 1) return;
  doEl(n);
  const w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let x = w.nextNode(); x; x = w.nextNode()) x.nodeType === 3 ? doText(x) : doEl(x);
}
new MutationObserver(ms => {
  for (const m of ms) {
    if (m.type === 'characterData') doText(m.target);
    else if (m.type === 'attributes') doEl(m.target);
    else m.addedNodes.forEach(walk);
  }
}).observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
const conf = window.confirm.bind(window); window.confirm = m => conf(T(m));
})();
