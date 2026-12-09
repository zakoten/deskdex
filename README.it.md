# DeskDex

[English](README.md) · **Italiano** · [Changelog](CHANGELOG.md)

Un vecchio telefono Android diventa uno schermo fisso da scrivania: orologio, meteo, timer di
concentrazione e una lista di obiettivi del giorno. Ogni obiettivo completato sfama e fa giocare un
piccolo compagno in pixel art da accudire, che cresce, si evolve, dorme di notte e porta incontri
da collezionare.

È un progetto personale fatto da un fan, senza scopo di lucro. **Questo repository non contiene
grafiche né dati di gioco**: gli sprite si scaricano sul proprio computer con uno script, dalle
fonti pubbliche indicate più sotto.

![DeskDex in orizzontale](docs/main.png)

![DeskDex in verticale, la collezione e la borsa](docs/views.png)

*In queste schermate ogni sprite è una silhouette nera; sul telefono sono a colori.*

Non ci sono un APK già pronto né una demo online, ed è voluto: entrambi dovrebbero contenere le
grafiche del gioco. Per crearsi il proprio bastano i tre comandi qui sotto.

## Cosa serve

- un telefono o tablet **Android 7.0 o successivo** (qualsiasi marca, anche con la ROM originale),
  oppure un browser qualsiasi;
- un computer Windows, macOS o Linux con **Python 3** e Pillow (`pip install pillow`);
- per creare l'APK: **Android Studio** (servono solo l'SDK e il JDK incluso) e `adb`
  (platform-tools).

## Installazione rapida

```sh
# 1. Scarica sprite, icone e dati delle specie in web/sprites/ (cartella esclusa da git)
python tools/fetch_sprites.py

# 2. Crea l'APK (DeskDex.apk)
python tools/build_apk.py

# 3. Con il telefono collegato e il debug USB attivo: installa e tieni lo schermo acceso in carica
python tools/device_setup.py
```

### Senza APK, in un browser

La cartella `web/` è una pagina statica: dopo il passo 1 basta servirla, per esempio con
`python -m http.server 8765 --directory web`, e aprirla da qualsiasi dispositivo della rete locale.
I dati restano nel `localStorage` del browser.

## Preparare il telefono, passo per passo

1. **Opzioni sviluppatore**: Impostazioni → Info sul telefono → tocca 7 volte *Numero build*.
2. **Debug USB**: Impostazioni → Sistema → Opzioni sviluppatore → attiva *Debug USB*.
3. **adb**: installa i [platform-tools](https://developer.android.com/tools/releases/platform-tools),
   collega il telefono, lancia `adb devices` e accetta la richiesta sul telefono. Deve comparire
   come `device`, non `unauthorized`.
4. **Installazione**: lancia `python tools/device_setup.py`. Installa DeskDex e cambia alcune
   impostazioni dello schermo: sempre acceso in carica, spento dopo 30 minuti a batteria,
   luminosità automatica, animazioni di sistema dimezzate. Opzioni utili:

   | opzione | cosa fa |
   | --- | --- |
   | `--landscape` | blocca in orizzontale tutto il telefono (alcune ROM lo annullano al riavvio: l'opzione *Schermo* dell'app invece resta) |
   | `--no-lock` | toglie il blocco schermo (solo se non c'è un PIN) |
   | `--debloat FILE` | disinstalla per l'utente principale le app elencate nel file (restano nel sistema); reversibile con `--restore` |
   | `--restore PACCHETTO…` | rimette le app tolte con `--debloat` |
   | `--skip-install` | cambia solo le impostazioni, senza installare l'APK |

   `device/eos-debloat.txt` è la lista usata su un Galaxy S8 con /e/OS: per altre ROM conviene
   farne una propria. Nessuna app viene disinstallata davvero, e un ripristino di fabbrica rimette
   tutto com'era.
5. **Tenerla in primo piano**: premi Home e scegli DeskDex come schermata Home predefinita, oppure
   usa la funzione *Fissa app* / *Blocco schermata* del telefono.
6. **Attenzione alla batteria**: un telefono vecchio in carica giorno e notte si può gonfiare. Se la
   ROM ha un limite di carica (per esempio 85%) attivalo, tieni la luminosità bassa e il telefono
   lontano dal sole. Lo schermo notturno è quasi nero, per non consumare gli schermi AMOLED.

Una ROM alternativa (come /e/OS usata qui) non serve. Se la vuoi comunque, segui la guida ufficiale
per il tuo modello esatto: sbloccare il bootloader cancella tutto il telefono.

## Come funziona

- **Obiettivi**: si aggiungono in fondo alla lista, come *cibo* o *gioco*, e *ogni giorno* se si
  ripetono. Completarne uno sfama o rallegra il compagno, dà esperienza e può far partire un
  incontro.
- **Compagno**: se lo trascuri ha fame ed è triste, e se arriva a zero si allontana (perde livelli;
  per ritrovarlo completa qualche obiettivo o usa un Revitalizzante). Sale di livello, si evolve e
  di notte dorme: mettilo a letto, e 8 ore di riposo danno esperienza in più.
- **Incontri e collezione**: le specie nuove entrano in squadra, i doppioni diventano Caramelle
  Rare. Nella collezione tocca un membro della squadra per farlo diventare il compagno. Il meteo
  favorisce alcuni tipi.
- **Serie**: i giorni di fila con tutti gli obiettivi *ogni giorno* completati. A 3, 7 e 30 giorni
  arriva un incontro migliore, e ogni giorno alza un po' la probabilità shiny (accanto alla stella).
- **Focus**: tocca per iniziare e di nuovo quando hai finito. Ogni minuto dà l'1,6% di un livello
  e un po' di felicità (25 minuti = 40% di un livello), da 5 minuti fino a 3 ore, quando un timer
  dimenticato si ferma da solo. Ogni 25 minuti il riquadro pulsa e si riempie una Poké Ball; ogni
  100 minuti, sommando le sessioni, trovi un oggetto.
- **Zaino**: gli oggetti trovati per strada (Caramella Rara, Revitalizzante, Exp Boost, Master
  Ball…) e gli oggetti di tipo, che garantiscono un incontro di quel tipo. Se ne hai più copie scegli
  quante usarne in una volta (tutte le Caramelle Rare insieme, per dire). Quello che ti dà una sola
  azione arriva in un'unica scheda: i livelli guadagnati e una griglia con i Pokémon nuovi (tocca
  uno per farne il compagno), i doppioni e ogni oggetto con il suo totale ("Caramella Rara x5"). Un
  Pokémon o un oggetto da solo ha la sua scheda.
- **Cura**: tocca il compagno per coccolarlo, dagli una bacca, lavalo strofinando la scena, gioca con
  la bambola. Ha anche una barra di pulizia. La media di sazietà, felicità, pulizia e salute decide
  la sua esperienza: sopra 75 ottiene il 50% in più, sotto 25 la metà. Se il meteo favorisce uno
  dei suoi tipi, il compagno ottiene un altro +20%.
- **Meteo**: ogni tipo è favorito da qualche condizione (sereno, nuvole, nebbia, pioggia, temporale,
  neve, vento, notte), e sotto i 5 °C Ghiaccio e Acciaio sono favoriti anche dove non nevica mai.
- **Medaglie e doti**: medaglie nella collezione a livello 25, 50 e 100, e doti del compagno man mano
  che cresce (affinità, intuito, raccolta, fortuna).
- **Spedizioni**: manda il compagno fuori per 1, 2 o 4 ore; il tipo principale decide dove va e cosa
  riporta.
- **Giochi**: ogni obiettivo giornaliero spuntato per la prima volta nel giorno dà un gettone (fino
  a 10). Li spendi nella **Zona Safari** (6 ball, esche e sassi cambiano le probabilità) o in una
  **lotta di tipi**: la tua squadra fino a 3 contro un allenatore, con la tabella dei tipi della
  terza generazione, in una schermata di lotta come in Smeraldo. Gli allenatori diventano più forti
  con la tua serie di giorni.
- **Impostazioni** (icona di Magnemite): lingua, città del meteo, orari
  dello schermo notturno e, nell'app Android, l'orientamento dello schermo (automatico, orizzontale
  o verticale), che resta anche dopo un riavvio.

## Schermi

Il layout è disegnato per 845×411 (orizzontale) e 411×740 (verticale) e si scala da solo: va bene
su telefoni piccoli e grandi e su tablet, in entrambi gli orientamenti. Il meteo arriva da
[Open-Meteo](https://open-meteo.com/) (senza chiave API). Finché non scegli una città, il riquadro
del meteo te la chiede: toccalo per aprire le impostazioni.

## Lingue

Italiano e inglese, da scegliere nelle impostazioni; alla prima apertura vale la lingua del
dispositivo. I testi sono in `web/i18n.js` e i nomi delle specie in `web/sprites/names.js`, che lo
script genera per ogni lingua elencata in `LANGS` dentro `tools/fetch_sprites.py`. Per aggiungere
una lingua: copia un blocco di `i18n.js`, aggiungila a `LANGS` (con il suo
[id lingua di PokeAPI](https://github.com/PokeAPI/pokeapi/blob/de6760be38b60a3024f1d9054330ff265f0dc619/data/v2/csv/languages.csv)) e
all'elenco `#set-lang` in `index.html`.

## Problemi comuni

| problema | soluzione |
| --- | --- |
| quadrati vuoti al posto degli sprite | lancia `python tools/fetch_sprites.py` e ricrea l'APK |
| `build_apk.py` non trova l'SDK o il JDK | installa Android Studio e aprilo una volta perché scarichi l'SDK, oppure imposta `ANDROID_HOME` / `JAVA_HOME` |
| `adb devices` mostra `unauthorized` | sblocca il telefono e accetta la richiesta di debug USB |
| lo schermo si spegne | il telefono deve essere in carica; rilancia `device_setup.py --skip-install` |
| "Meteo non disponibile" | controlla la rete, o reimposta la città nelle impostazioni |
| nel browser vedi il layout vecchio dopo un aggiornamento | ricarica forzata (Ctrl+F5) |
| `INSTALL_FAILED_UPDATE_INCOMPATIBLE` | l'APK è firmato con un'altra chiave (vedi sotto) |

**Conserva `deskdex-debug.keystore`.** `build_apk.py` lo crea al primo avvio e firma ogni APK con
quella chiave. Un APK firmato con un'altra chiave (un altro computer, il file cancellato) non può
aggiornare l'app installata, e disinstallare DeskDex cancella i progressi. Se cambi computer,
copia il file insieme al repo.

## Struttura

```
web/                 la dashboard (HTML, CSS, JavaScript senza dipendenze)
  core.js            regole del gioco, senza accesso alla pagina (con test)
  app.js             stato, timer e pagina
  i18n.js            testi dell'interfaccia in ogni lingua
android/             app Android minima: un WebView a schermo intero
tools/
  fetch_sprites.py   scarica e prepara sprite, icone e dati (web/sprites/)
  make_mon_sprites.py, make_item_icons.py   convertono la grafica indicizzata del gioco
  build_apk.py       compila l'APK senza Gradle
  device_setup.py    prepara il telefono via adb
device/              liste di app da togliere per ROM specifiche
tests/               test di core.js
docs/                schermate del README
```

## Sviluppo

Le regole del gioco in `web/core.js` sono coperte da test che usano una piccola tabella di specie
finta, quindi girano senza scaricare niente:

```sh
node --test
```

GitHub Actions li esegue a ogni push, insieme a un controllo della sintassi dei file JavaScript e
Python (`.github/workflows/ci.yml`).

## Fonti e diritti

- Grafiche: [pret/pokeemerald](https://github.com/pret/pokeemerald), la decompilazione di
  Pokémon Smeraldo.
- Nomi, rarità, evoluzioni e tipi: [PokeAPI](https://github.com/PokeAPI/pokeapi), dai suoi file CSV
  (`data/v2/csv`). Li scarica una volta sola `fetch_sprites.py` e restano in `cache/`; l'app non
  contatta mai PokeAPI.
- Meteo: [Open-Meteo](https://open-meteo.com/).
- Font: [Press Start 2P](https://fonts.google.com/specimen/Press+Start+2P), SIL Open Font License
  (`web/fonts/OFL.txt`).

## Licenza

Codice: [MIT](LICENSE). La licenza non copre i contenuti Pokémon.

Pokémon e i relativi nomi e grafiche sono © Nintendo / Creatures Inc. / GAME FREAK inc. Questo
progetto non è affiliato né approvato da loro. Lo script scarica le grafiche solo per uso
personale: non pubblicare la cartella `web/sprites/` né l'APK, perché la contiene.

## Installarla con Claude Code

Se preferisci non eseguire i passi a mano, [Claude Code](https://code.claude.com/docs/en/overview)
può farlo al posto tuo: legge questo README, controlla cosa manca sul computer, lancia gli script
e risolve i problemi lungo la strada.

1. Installa Claude Code seguendo la [guida ufficiale](https://code.claude.com/docs/en/overview).
2. Collega il telefono con il debug USB attivo (vedi [Preparare il telefono](#preparare-il-telefono-passo-per-passo), passi 1-3).
3. Apri un terminale in una cartella vuota, avvia `claude` e incolla questo prompt:

```text
Clona https://github.com/zakoten/deskdex e installa DeskDex seguendo il suo README.
1. Controlla che ci siano Python 3 con Pillow, l'SDK Android, un JDK e adb. Se manca qualcosa,
   dimmi cosa e come installarlo prima di andare avanti.
2. Lancia tools/fetch_sprites.py e poi tools/build_apk.py.
3. Controlla con `adb devices` che ci sia un solo telefono collegato e autorizzato, poi lancia
   tools/device_setup.py. Chiedimi prima se voglio --landscape. Non usare --no-lock né --debloat
   se non te lo chiedo io.
4. Alla fine dimmi di conservare `deskdex-debug.keystore` (senza, per aggiornare dovrei disinstallare
   l'app e perdere i dati) e spiegami come impostare DeskDex come app Home o come fissarla.
Non pubblicare né caricare da nessuna parte l'APK o la cartella web/sprites/: contengono le grafiche del gioco.
```

Claude Code chiede il permesso prima di eseguire i comandi, quindi puoi seguire e approvare ogni passo.
