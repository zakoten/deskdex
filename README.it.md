# DeskDex

[English](README.md) · **Italiano** · [Changelog](CHANGELOG.md)

Un vecchio telefono Android diventa uno schermo fisso da scrivania: orologio, meteo, timer di
concentrazione e una lista di obiettivi del giorno. Ogni obiettivo completato sfama e fa giocare un
piccolo compagno in pixel art da accudire, che cresce, si evolve e porta incontri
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
# 1. Scarica sprite, icone e dati delle specie in web/sprites/ (cartella esclusa da git).
#    Tutte e nove le generazioni (1025 specie):
python tools/fetch_sprites.py
#    oppure solo le generazioni I-III con la grafica originale di Smeraldo e tre regioni:
#    python tools/fetch_sprites.py --emerald-only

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

- **START**: il grande pulsante in basso apre il menu con Obiettivi, Zaino, Squadra, Pokédex, Viaggio,
  Pensione, Mosse e Opzioni. Accanto, il timer Focus e la serie restano sempre visibili.
- **Obiettivi**: si aggiungono in fondo alla lista, come *cibo* o *gioco*, e *ogni giorno* se si
  ripetono. Completarne uno sfama o rallegra il compagno, dà esperienza e può far partire un
  incontro.
- **Compagno**: se lo trascuri ha fame ed è triste, e cresce più piano (sotto il 30% di sazietà o
  felicità non cresce e non può andare in spedizione). Non va mai KO e non perde mai livelli. Sale di livello
  e si evolve. Nelle ore notturne delle impostazioni lo schermo diventa quasi nero, per risparmiare energia.
- **Incontri, squadra e Pokédex**: le specie nuove entrano in squadra, i doppioni diventano Caramelle
  Rare. Nella pagina **Squadra** tocca un membro per farlo diventare il compagno, dargli Caramelle Rare o cambiargli le mosse; la pagina **Pokédex** ha le specie che hai visto. Il meteo
  favorisce alcuni tipi.
- **Serie**: i giorni di fila con tutti gli obiettivi *ogni giorno* completati. A 3, 7 e 30 giorni
  arriva un incontro migliore, e ogni giorno alza un po' la probabilità shiny (accanto alla stella).
- **Focus**: tocca per iniziare e di nuovo quando hai finito. Ogni minuto dà l'1,6% di un livello
  e un po' di felicità (25 minuti = 40% di un livello), da 5 minuti fino a 3 ore, quando un timer
  dimenticato si ferma da solo. Ogni 25 minuti il riquadro pulsa e si riempie una Poké Ball; ogni
  100 minuti, sommando le sessioni, trovi un oggetto.
- **Zaino**: gli oggetti trovati per strada (Caramella Rara, Exp Boost, Iperpozione, Etere e Revitalizzante per le lotte del Viaggio, Master
  Ball…) e gli oggetti di tipo, che garantiscono un incontro di quel tipo. Se ne hai più copie scegli
  quante usarne in una volta (tutte le Caramelle Rare insieme, per dire). Quello che ti dà una sola
  azione arriva in un'unica scheda: i livelli guadagnati e una griglia con i Pokémon nuovi (tocca
  uno per farne il compagno), i doppioni e ogni oggetto con il suo totale ("Caramella Rara x5"). Un
  Pokémon o un oggetto da solo ha la sua scheda.
- **Cura**: tocca il compagno per coccolarlo, dagli una bacca, lavalo strofinando la scena, gioca con
  la bambola. Ha anche una barra di pulizia. La media di sazietà, felicità e pulizia decide
  la sua esperienza: sopra 75 ottiene il 50% in più, sotto 25 la metà. Se il meteo favorisce uno
  dei suoi tipi, il compagno ottiene un altro +20%.
- **Meteo**: ogni tipo è favorito da qualche condizione (sereno, nuvole, nebbia, pioggia, temporale,
  neve, vento, notte), e sotto i 5 °C Ghiaccio e Acciaio sono favoriti anche dove non nevica mai.
- **Coccarde e doti**: coccarde nella collezione a livello 25, 50, 75 e 100 (bronzo, argento, oro, prismatica), e doti del compagno man mano
  che cresce (affinità, intuito, raccolta, fortuna).
- **Spedizioni**: manda il compagno fuori con un tocco e richiamalo quando vuoi (le ricompense crescono col tempo fuori, fino a 12 ore; un livello di esperienza all'ora); il tipo principale decide dove va e cosa
  riporta. Ogni regione ha le sue scene e i suoi luoghi (bosco, grotta, vulcano, mare...), animati come nei giochi con Pokémon
  selvatici che camminano intorno all'esploratore. Ogni 30 minuti un Pokémon di passaggio ha una
  probabilità di unirsi, ed entra in squadra alla fine della spedizione, a un livello casuale che
  dipende dalle medaglie della regione attuale.
- **Regioni e Viaggio**: si parte da Kanto e si sbloccano le altre otto regioni (una per generazione)
  una alla volta, in qualunque ordine. La regione in cui sei decide cosa incontri: 90% specie della
  sua generazione, 10% delle altre sbloccate; leggendari e mitici solo della regione attuale. In
  ogni regione: 8 capipalestra in ordine (3 gettoni ciascuno; 5 Caramelle Rare e 5 strumenti del suo
  tipo), la Lega (20 gettoni il primo tentativo, poi 1 gettone per ogni altro finché non diventi Campione; servono tutte le medaglie, e la squadra viene curata dopo ogni Superquattro), la rivincita col rivale dopo la Lega
  (3 gettoni) e il raid del leggendario (un boss al livello 100 con PS ×4 contro una squadra di 6;
  gratis fino alla prima vittoria, poi 1 gettone, così puoi cercare lo shiny). Ogni regione completata
  (8 medaglie, Lega, rivale, leggendario) ti fa sbloccare una sola nuova regione, per 5 gettoni:
  il mondo si apre un passo alla volta.
  Prima di ogni palestra, prima della Lega e prima del raid c'è un percorso con 3 allenatori: lo sblocchi con 2
  gettoni e poi tutte le lotte sono gratis. Capipalestra, Lega e rivale hanno il livello medio dei tuoi 6 Pokémon
  migliori della generazione della regione, gli unici che possono combattere lì (mai sotto il loro livello originale), evoluti alla forma che hanno a quel livello, con squadre da 3 a 6
  Pokémon del loro tipo; gli allenatori dei percorsi sono 5 livelli sotto. In queste lotte puoi usare un'Iperpozione
  (cura del tutto il Pokémon in campo), un Etere (ripristina i PP) e un Revitalizzante (rianima un Pokémon esausto con
  metà dei PS), una volta ciascuno per lotta: usarli consuma il turno. Dopo aver battuto una palestra o la Lega puoi
  rifarla dalla riga **Rivincite**: 1 gettone, senza premi a parte l'esperienza della lotta.
  Ogni Pokémon della squadra scelta per la lotta prende esperienza per ogni avversario che va KO, come se avesse
  lottato, la quantità intera a tutti (anche a quelli che non sono mai entrati in campo o sono esausti), con la formula dei giochi: più il Pokémon sconfitto ha livello ed esperienza base alti, più ne dà,
  e più è basso il livello di chi la riceve, più ne guadagna. Un Lv. 100 prende quasi niente da un Lv. 99, ma un Lv. 5
  può salire di decine di livelli: un livello molto basso in squadra vale quasi un Pokémon in meno. Il moltiplicatore
  di esperienza del compagno (bonus di cura, meteo) vale per tutta la squadra e l'Exp Boost raddoppia ogni livello.
  L'esperienza arriva dopo ogni turno in cui un avversario va KO: un Pokémon può salire di livello ed evolversi in mezzo
  alla lotta (la lotta si mette in pausa finché la scheda dell'evoluzione è aperta), a meno che tu non abbia già la
  forma successiva, come sempre.
- **Mosse**: ogni Pokémon ha fino a quattro mosse, scelte nella pagina Mosse tra quelle che può
  imparare al suo livello. Le lotte usano la formula dei danni della serie principale, statistiche,
  STAB, 18 tipi, precisione, PP, priorità, stati alterati, modifiche alle statistiche, contraccolpo,
  assorbimento e colpi multipli. Ogni turno si anima evento per evento con le particelle delle lotte di
  Smeraldo, per tipo e per mossa (un tocco sull'arena lo accelera).
- **Pagina giocatore** (tocca l'avatar): nome e avatar, la *location* che decide gli incontri (90% la sua generazione, 10% le altre sbloccate, oppure *Nessuna* per tutte le generazioni sbloccate alla pari) e le medaglie delle palestre di ogni regione.
- **Viaggio e Pensione**: i gettoni (fino a 30) arrivano da ogni obiettivo giornaliero spuntato per la prima volta
  nel giorno, uno per ogni ora di spedizione e uno ogni 4 ore di focus (il tempo non deve essere
  consecutivo). Li spendi nel **Viaggio**. La **Pensione** è gratis: lasci fino a 6 Pokémon (mai il compagno) in un
  recinto con i due vecchietti di Smeraldo. Guadagnano 2 livelli all'ora per al massimo 24 ore (fissi, senza bonus di cura né Exp Boost)
  e li richiami uno per uno, con il tempo che ciascuno ha passato lì (a Lv. 100 dice solo *Livello massimo*: resta per le uova). Ogni 2 ore ognuno ha il 50% di fare un uovo di uno dei suoi tipi
  (al massimo 12). Le uova stanno nella pagina della Pensione, che ne mette a schiudere fino a 6 insieme: dopo 2 ore ognuno dà un Pokémon di quel tipo
  della generazione del tuo luogo (prima una specie che non hai, mai un leggendario, shiny solo con la solita probabilità; se le hai tutte, una Caramella Rara).
  La scelta della squadra (Squadra, lotte, Pensione) ha il filtro del Pokédex e un ordine per numero, livello o tipo.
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
  battle.js          motore delle lotte con mosse e stati alterati (con test)
  regions.js         palestre, Lega, rivale e leggendario di ogni regione, solo come codici
  app.js             stato, timer e pagina
  i18n.js            testi dell'interfaccia in ogni lingua
android/             app Android minima: un WebView a schermo intero
tools/
  fetch_sprites.py   scarica e prepara sprite, icone e dati (web/sprites/)
  expansion.py       legge i dati C di pokeemerald-expansion (specie, mosse, apprendimenti, grafica)
  make_mon_sprites.py, make_item_icons.py, make_overworld.py, make_places.py, make_battle_fx.py   convertono la grafica del gioco
  build_apk.py       compila l'APK senza Gradle
  device_setup.py    prepara il telefono via adb
device/              liste di app da togliere per ROM specifiche
tests/               test di core.js, battle.js e regions.js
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

- Grafica e dati di gioco (generazioni I-IX): [pokeemerald-expansion](https://github.com/rh-hideout/pokeemerald-expansion),
  con le generazioni I-III nella grafica originale di Smeraldo, e le immagini degli allenatori. I pezzi
  di mappa delle scene delle spedizioni vengono da [pret/pokeemerald](https://github.com/pret/pokeemerald)
  (la decompilazione di Pokémon Smeraldo) e, per Kanto, da [pret/pokefirered](https://github.com/pret/pokefirered);
  le medaglie di Johto da [pret/pokecrystal](https://github.com/pret/pokecrystal).
- Nomi, rarità, evoluzioni e tipi: [PokeAPI](https://github.com/PokeAPI/pokeapi), dai suoi file CSV
  (`data/v2/csv`). Li scarica una volta sola `fetch_sprites.py` e restano in `cache/`; l'app non
  contatta mai PokeAPI.
- Meteo: [Open-Meteo](https://open-meteo.com/).
- Font: [Press Start 2P](https://fonts.google.com/specimen/Press+Start+2P) (`web/fonts/OFL.txt`) e
  [Nunito](https://fonts.google.com/specimen/Nunito) (`web/fonts/OFL-Nunito.txt`), entrambi SIL Open Font License.

## Licenza

Codice: [MIT](LICENSE). La licenza non copre i contenuti Pokémon.

Pokémon e i relativi nomi e grafiche sono © Nintendo / Creatures Inc. / GAME FREAK inc. Questo
progetto non è affiliato né approvato da loro. Lo script scarica le grafiche solo per uso
personale: non pubblicare la cartella `web/sprites/` né l'APK, perché la contiene.
