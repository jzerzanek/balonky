# Bum: volné praskání (návrh)

Stav: čeká na schválení. Velikost: malá až střední změna (jeden soubor, `index.html`).

## Proč to děláme
Tříletý syn hraje Praskání jen chvíli. Barvy ho přestanou bavit, schválně mačká lebku a špatné barvy a přepíná na Foukání. Baví ho, když balonek něco udělá (lebka, růžový balonek s fanfárou) a nikdy neprohrává. Chceme třetí hru, ve které se dá praskat všechno, nic se nedá udělat špatně a speciální balonky dělají legraci a ničí okolí.

## Cíle
- Třetí tlačítko v úvodním menu: **💥 Bum**.
- Hra bez cíle, bez zadané barvy, bez mínusových bodů a bez konce. Hraje se do omrzení, ven se jde tlačítkem domů.
- Počítadlo zničených balonků a rekord.
- Speciální balonky, které jsou zábavné, a ne trestající.
- Hratelné bez čtení (jen ikony, zvuky, efekty).

## Nechceme
- Žádné prohrávání, odečítání bodů ani odpočítávání času.
- Žádná změna pravidel Praskání.
- Žádné nové volby v Nastavení a žádné úspěchy či odměny navíc.
- Nic strašidelného. Čertík, pirát a „twist“ s touto hrou nesouvisí.

## Omezení
- Celá hra je jeden soubor `index.html`, offline a bez knihoven. Zvuky se generují v kódu.
- Hraje se dotykem na telefonu a tabletu. Počet balonků na obrazovce je omezený kvůli plynulosti.
- Po změně se zvýší `VERSION` (navrhuji **1.4.0**) kvůli aktualizaci offline cache.

## Přístupy
- **A) Třetí tlačítko, které použije stávající Praskání s vypnutými pravidly. VYBRÁNO.** Nejméně nového kódu, vzhled a zvuky jsou známé.
- B) Samostatná hra s vlastním kódem: čistší, ale spousta kopírovaného kódu.
- C) Přepínač v Nastavení Praskání: syn by si ho nezapnul sám.

Společný kód (vytvoření balonku, rozpoznání kliknutí, prasknutí, částice, zvuky) se vyjme do funkcí, které používají oba režimy. Velký přepis na třídy se nedělá, jen vyjmutí společných funkcí.

## Návrh
**Menu.** Tlačítko „💥 Bum“ pod Foukáním a nad Nastavením.

**Hra.** Balonky stoupají jako v Praskání (náhodná barva a tvar). Nahoře uprostřed počítadlo „🎈 N“ a vpravo nahoře rekord „🏆 N“, uložený v zařízení hned při překonání. Každý prasklý balonek se počítá, i ty, které zničí speciální balonek. Každých 50 balonků konfety a zvonek.

**Speciální balonky.** Každých asi 10 až 14 vytvořených balonků se objeví jeden speciální (jeden z 11 druhů), vždy nejvýš jeden najednou.
- **Bomba:** vyšle **rázovou vlnu**, která se od bomby šíří všemi směry (oranžový prstenec s bílým okrajem a průsvitným jádrem) až do vzdálenosti asi 38 % kratší strany obrazovky (asi 0,55 s). **Balonky zanikají ve chvíli, kdy k nim vlna dorazí** (blízké dřív, vzdálenější později). Vlna v každém okamžiku praskne každý viditelný balonek, jehož tělo už její čelo dosáhlo, tedy i ten, který do kruhu zasahuje jen okrajem, a i ten, který do kruhu vletí až během vlny. Zvuk „bum“. Je to sytě rudý balonek s obrázkem kreslené bomby (koule, čepička, hořící knot) celým uvnitř.
- **Růžový:** zničí všechny balonky na obrazovce v řetězové reakci, zahraje známou fanfáru a třpyt (stejně jako dnes).
- **Blesk:** zničí všechny balonky ve **vodorovném i svislém** pruhu (asi dvě výšky a šířky balonku kolem něj), tedy v kříži, nový zvuk „zap“ a záblesk přes celou obrazovku oběma směry.
- **Oheň:** sytě oranžový balonek (`#ff5500`) s žlutým plamenem uvnitř. Po prasknutí vznikne **plamen, který rychle stoupá vzhůru** (asi 520 až 600 px/s). Směr se každých 0,2 až 0,45 s nahodile mění **i do stran, ale nejvýš 50° od svislice, takže nikdy neklesá**. Od bočních stěn se odráží a nahoře za okrajem mizí. Špičkou je nakloněn ve směru letu. **Každý balonek, kterého se dotkne, se zapálí**: asi 0,35 s hoří (oranžový nádech, plameny nahoře) a pak praskne (započítá se; hráč ho může mezitím klepnout, počítá se jednou). Najednou jsou nejvýš 3 plameny. Zvuk praskání ohně.
- **Kaštan:** tmavě zelený balonek (`#1d5c2a`) s obrázkem trnité slupky kaštanu uvnitř (mírně elipsovité tělo a asi 46 hustých nepravidelných trnů různé délky, šířky a rozestupů, ne pravidelná hvězda). Po prasknutí **vyletí trnitý kaštan po balistické křivce** (výstřel šikmo nahoru do jedné ze stran rychlostí 600 až 800 px/s, gravitace asi 1200 px/s²), **odráží se od všech stěn** (od podlahy o něco slaběji) a **každý balonek, kterého se dotkne, praskne**. Žije asi 5 s, najednou jsou nejvýš 3 kaštany. Zvuk výstřelu a tiché „tok“ při odrazu.
- **Šipky:** tmavě hnědý balonek s obrázkem osmi šipek uvnitř. Po prasknutí vystřelí **osm šipek na všechny strany** (po osmi směrech, rychlost asi 900 px/s), které **propíchnou každý balonek v cestě** a pokračují, dokud neopustí obrazovku. Zvuk „fwip“.
- **Lebka:** beze trestu. Smutný zvuk, zatřesení na asi 0,6 s a k tomu **5 malých jedovatých zelených nadýchaných mráčků** (poloměr jen asi 4,5 % kratší strany obrazovky), které asi 4,5 s plují po obrazovce (odrážejí se od okrajů) a **každý balonek, kterého se dotknou, zničí** (započítá se). Najednou je nejvýš 12 obláčků.

**Úvod.** Po klepnutí na 💥 Bum se nejdřív ukáže úvodní karta (stejná jako u Praskání): nadpis „💥 Bum“, krátké vysvětlení („Praskej všechno! Nic se nedá udělat špatně, počítá se jen, kolik balonků zničíš.“), hned pod ním **tlačítko Hrát (s ikonou ▶ před nápisem)**, aby je děti měly po ruce bez rolování, a pod ním přehled sedmi speciálních balonků. Každý řádek má **skutečný obrázek balonku** (nakreslený stejným kódem jako ve hře) a krátký popis. Celá karta se vejde na telefon 360×640 bez rolování. Hra začne až po klepnutí na Hrát. Tlačítko Hrát má ikonu ▶ i u Praskání a **úvodní karta Praskání má stejné rozvržení, písmo, ikony a okraje** (tlačítko Hrát hned pod textem, přehled pod ním), ať je to všude jednotné. Tlačítko domů už v kartě není, zůstává jen to vlevo nahoře, které je vidět na každé obrazovce.

**Konec.** Tlačítko domů uloží rekord a vrátí do menu, jako dnes u Praskání.

## Ověření
- Spuštění hry v headless prohlížeči a vynucení každého speciálního balonku: bomba, růžový, blesk, lebka. Kontrola počítadla a chyb v konzoli.
- Regrese Praskání: zadaná barva, body, mínusy, konec hry a rekord se chovají jako dnes.
- Zkouška na všech čtyřech tvarech balonků a na úzké obrazovce telefonu.

## Rozhodnutí, která jsem udělal sám
- Četnost speciálních balonků, poloměr bomby, šířka blesku, velikost, počet a rychlost jedovatých obláčků, rychlost a počet směrů šipek (osm), rychlost, gravitace a odrazivost kaštanu, rychlost, velikost a doba hoření plamene.
- Vzhled a barvy (každý speciální má vlastní, odlišnou od běžných): bomba = sytě rudá (`#b3001b`), blesk = zlatá (`#d4a21a`), šipky = tmavě hnědá (`#5a3418`), oheň = sytě oranžová (`#ff5500`), kaštan = tmavě zelená (`#1d5c2a`), růžový a lebka jako dnes.
- Oslava po 50 balonků. Rekord se ukládá zvlášť pro Bum.
- Číslo verze 1.4.0.

## Ponecháno realizaci
Přesné barvy a animace efektů, zvuk „zap“ a konkrétní umístění počítadla na obrazovce (podle Foukání).

**Úvod Foukání.** Stejná karta (nadpis „💨 Foukání“, krátký text, tlačítko Hrát s ikonou ▶, pod ním přehled se třemi řádky: klepání, podržení, překvapení). Pumpička je za úvodu skrytá a první balonek se objeví až po Hrát.

**Zvuk efektů.** Balonky zničené efektem speciálního balonku (bomba, růžový, blesk, lebka, šipky, oheň, kaštan) vydají krátké tiché prasknutí (`popTick`, nejvýš jednou za 40 ms, aby se při hromadném výbuchu nesléval hluk). Klepnutý balonek má dál svůj zvuk.

**Magnet (azurový `#00b4d8`, uvnitř bílá podkova s červenými konci).** Po prasknutí se všechny viditelné balonky za 0,8 s plynule stáhnou na místo, kde magnet praskl (do hroznu, s modrými čarami a kruhy), krátce se drží a zespodu přilétne špendlík s ostrou jehlovou špičkou (1500 px/s), který je postupně propíchne zdola nahoru. Každý propíchnutý balonek se počítá a vydá krátké prasknutí. Zvuk: stoupající tón s cinknutím při přitažení, pak svištění špendlíku. Bez dalších balonků proletí špendlík sám. Verze 1.5.0.

**Střídání speciálů.** Druhy se berou ze zamíchaného balíčku všech druhů (`nextSpecialKind`, `SPECIAL_KINDS`): každý se objeví jednou, než se začne znovu, a stejný druh nikdy nejde dvakrát po sobě (ani na přelomu balíčků). Balíček se při novém spuštění Bumu vynuluje.

**Nové konce Foukání (základní, tedy vždy zapnuté, celkem 11 + 3 strašidelné po zapnutí v Nastavení).** *Roj* (`swarm`): balonek praskne a vyletí z něj 18 malých balonků všech barev, rozlétnou se, zpomalí, vznesou se a zmizí; zvuk prasknutí a tři cinknutí. *Shoření* (`burn`, samovznícení, ~3,7 s): (1) po povrchu balonku naskočí pár maličkých plamínků a ~1,3 s rostou, (2) pak se slijí v jeden velký plamen (vrstvy rudá, oranžová, žlutá, bílé jádro a dva jazyky po stranách), který balonek celý pohltí (do ~2,5 s), (3) v plameni balonek černá a scvrkává se a nakonec se rozpadne na padající popel (`ash`); zvuk praskání ohně. Hlavní seznam: `BASE_ENDS`.

**Mráz (světle ledově modrý `#a9e3fb`, uvnitř bílá vločka s modrým lemem).** Po prasknutí se z místa rozběhne mrazivá vlna (~0,45 s) a každý balonek, ke kterému dorazí, zamrzne: zastaví se, přestane se houpat, zbělá do pastelového ledu (mění se `col`, takže sedí na každý tvar), dostane rampouchy a jiskřičky; padá sníh. Asi po 1,25 s (vzdálenější o chvilku později) se zmrazené balonky samy roztříští na padající ledové střepy; každý se počítá a cinkne (`iceTick`, nejvýš co 40 ms). Zvuk zamrznutí: mrazivé praskání a tři cinknutí. Verze 1.6.0. Kvůli devátému řádku přehledu jsou úvodní karty o pár pixelů těsnější (ikony 30×38).

**Vítr (barva tlačítek z hlavního menu `#ff5d73`, uvnitř vpravo hrbolatý bílý obláček a vlevo z něj svazek tří těsných čar, vše s černým obrysem, podle ikony 💨 u Foukání v menu na telefonu; kreslí se vlastním kódem, protože emoji v plátně vypadá na některých telefonech jen jako šedý obrys).** Po prasknutí se z náhodné strany (zleva nebo zprava) přes obrazovku přežene poryv (~0,3 s, bílé vlnité čáry s kudrlinkami, zvuk „fííí"). Každý viditelný balonek, ke kterému dorazí, začne tlačit do strany se zrychlením, balonek se naklání a kolébá; když narazí na protější okraj, praskne o něj (plesknutí, jiskry od stěny). Každý se počítá.

**Rachejtle (tmavě indigová `#3a1c71`, uvnitř bílá raketka s červenou špičkou a barevnými jiskrami).** Po prasknutí vystřelí tři raketky do vějíře (vlevo nahoru, nahoru, vpravo nahoru) po balistickém oblouku s jiskřivým ohonem a hvízdáním; balonky v cestě praskají. V nejvyšším bodě každá vybuchne jako ohňostroj (dva duhové kruhy jisker, jemné prskání místo hlasité rány) a praskne balonky v okruhu ~17 % kratší strany obrazovky. Hlavní raketky vybuchují zhruba ve třetině výšky obrazovky (výška letu se počítá z místa prasknutí). Z každé vybuchlé raketky pak do stran vyletí dvě menší raketky (zmenšené na ~0,6), které asi půl sekundy padají obloukem šikmo dolů do stran s jiskřivým ohonem (druhá vlna, cestou praskají balonky) a zhruba o čtvrtinu obrazovky níž taky vybuchnou menším ohňostrojem. Rozptyl vějíře se řídí šířkou obrazovky, aby ohňostroje zůstaly na displeji.

**Přehled v úvodu Bumu (11 řádků).** Karta se vejde na obrazovku, tlačítko Hrát je hned vidět; přehled speciálů pod ním se dá odrolovat a dokud je dole další obsah, jeho spodek jemně mizí (třída `more`).

**Nastavení: rekordy.** Sekce jsou ve stejném pořadí jako hlavní menu (Praskání, Foukání, Bum). Praskání (rekord a kolo) a Bum (rekord) každá tlačítko „Podrž pro smazání rekordu". Rekord se smaže až po podržení ~1,5 s (jako otevírání Nastavení), krátké klepnutí nic nedělá; pak tlačítko ukáže „Smazáno ✓" a rekord 0. Verze 1.7.0.

**Řetězová reakce.** Speciální balonek zničený efektem jiného speciálu (vlna bomby, šipky, oheň, kaštan, mráčky, magnet, mráz, vítr, rachejtle, růžový…) spustí i svůj vlastní efekt, ne jen tiché prasknutí (`popPlain` volá `specialEffect`). Šipky tak trefí bombu a ta vybuchne, vlna bomby odpálí jinou bombu atd. Na obrazovce dál vzniká nejvýš jeden nový speciál najednou, takže řetěz nemá kde nekonečně růst.

**Konec Foukání „kaštan" (`nut`, základní).** Plně nafouknutý balonek zacinká a během ~0,5 s zezelená; **zachová si svůj tvar** (srdíčko, hvězda, ovál…) a z jeho skutečného obrysu (`nutOutline`, půlením podél paprsků) vyrostou zelené bodliny jako na slupce kaštanu, uvnitř přibudou tmavší čárky. Zatřese se, praskne na zelené kousky a vypadne lesklý hnědý kaštan se světlou čepičkou, špičkou a veselým obličejem (oči, úsměv, tvářičky). Dopadne nad pumpičku, párkrát povyskočí (vlastní zvuk `nutBoingSnd`: dřevěné „ťuk" a pružné „bóing" ve vyšších tónech, hlasitost podle síly dopadu; hluboký odskok z Bumu je na telefonu skoro neslyšný), zasměje se s otevřenou pusou (zesílený smích `giggle(.7)`) a zmizí; celkem ~3,6 s.

**Konec Foukání „kuřátko" (`chick`, základní, ~4 s).** Balonek si zachová tvar, zbělá do barvy vajíčka (s jemným béžovým obrysem), třikrát ťukne a zatřese se (`knockSnd`), napříč se od středu rozběhne nepravidelná klikatá prasklina. Pak vrchní skořápka (část tvaru nad prasklinou) odletí s otáčením a ze spodní půlky vykoukne žluté kuřátko s chocholkou, očima, tvářičkami a oranžovým zobáčkem; poskakuje, mává křidélky a čtyřikrát zapípá (`chirpSnd`: dvakrát rychle klesající vysoký tón jako opravdové kuřátko, dost hlasitě i pro telefonní reproduktor; první pípnutí hned po vykouknutí; zobáček se při tom otevře). Na konci kuřátko i skořápka zmizí.

Konce kaštan a kuřátko vyšly ve verzi 1.8.0.

**Holínky (nápad syna; limetkový `#a6d608`, uvnitř dvě žluté holínky).** Na místě prasknutí se objeví žluté holínky a poskočí. Pak cupitají (střídavě zvedají holínky, natočené směrem chůze) k nejbližšímu balonku v okolí místa prasknutí (dosah ~1,15× bomba), kopnou ho pryč ve směru chůze (tupé gumové „bum", `bootKickSnd`) a jdou k dalšímu; nejvýš pětkrát, pak zmizí. Kopnutý balonek letí rychle, točí se, praskne každý balonek, do kterého vrazí (kuželky), a sám praskne o okraj obrazovky. Vše se počítá.

**Duha (nápad syna; bílý balonek s šedým obrysem, uvnitř duha s obláčky).** Nad místem prasknutí se během ~0,8 s zleva doprava nakreslí duhový oblouk ze sedmi proužků se zaoblenými konci přes většinu šířky obrazovky (kouzelný zvuk `rainbowSnd`). Dokud svítí (~3 s), praskne každý balonek, kterého se dotkne, i ten, který do něj vletí; balonky pod obloukem a nad ním zůstanou. Pak se třpytí a během ~0,6 s zmizí.

Holínky a duha vyšly ve verzi 1.9.0; delší duha (3 s) a oprava Foukání ve verzi 1.9.1.

**Oprava Foukání:** klepnutí na nafukovaný balonek ho už neprasknou (dřív se po Hrát chovalo jako Praskání); balonek se jen nafukuje pumpičkou.

**Bum pro dva.** V úvodu Bumu je pod „Hrát" tlačítko „Pro dva" (napůl červené, napůl modré, dvě postavičky). Hraje se na jednom telefonu vedle sebe: létají jen červené a modré balonky (a speciály jako v Bumu), nahoře jsou dvě počítadla 🔴 a 🔵. Hra nepozná, kdo klepl, proto se každé prasknutí připíše majiteli barvy (praskat cizí balonky jen pomáhá soupeři); co zničí speciál, se rozdělí podle barev, speciál sám se nepočítá. Kdo má první 50, vyhrává: ostatní balonky prasknou, zespodu vyletí velký usměvavý balonek vítězovy barvy se zlatou korunkou, zazní fanfára a konfety; po ~2,6 s se dole ukáže „🏆 Vyhrál 🔴/🔵", skóre a tlačítko „Znovu". Rekord Bumu se hrou pro dva nemění.

**Bum pro dva – barvy a cíl.** Barvy hráčů se pro každou hru losují z dvojic, které se dobře rozliší (`DUO_PAIRS`: např. červená–modrá, zelená–fialová, žlutá–modrá; nikdy oranžová s červenou, hnědou či žlutou, ani šedá), s náhodným pořadím; počítadla, výsledek a vítězný balonek jsou v barvách hráčů (barevné tečky). Cíl hry se volí v Nastavení v sekci Bum („Hra pro dva do: 20 / 30 / 50 / 100", výchozí 50, ukládá se do `balonky-duoGoal`).

**Trojzubec (jen hra pro dva).** Každý 10.–13. balonek dané barvy, který vyletí (ať ho pak někdo praskne, nebo ne; počítá se pro každou barvu zvlášť, `duoSince`/`duoNext`), je balonek té barvy s bílým trojzubcem (s tmavým lemem); body hráčů na to vliv nemají. Aby se nepletl s ostatními, je o kousek větší než největší běžný balonek (~1,22× základní velikost), má zlatý pulzující obrys se září a kolem něj obíhají čtyři třpytivé hvězdičky. Prasknout ho může kdokoli; z něj vyšlehnou klikaté blesky v jeho barvě (s bílým jádrem, `zapSnd`) ke třem nejbližším balonkům stejné barvy a ty postupně prasknou (nejvýš 3). Body dostane majitel barvy, včetně bodu za trojzubec. Běžné speciály neblokuje (chodí zvlášť), v Bumu pro jednoho se neobjevuje; zasažený efektem jiného speciálu taky vyšlehne (řetězová reakce).

**Štít (jen hra pro dva).** Každý 15.–19. balonek dané barvy (počítá se zvlášť od trojzubce, `duoSinceS`/`duoNextS`) je balonek té barvy se stříbrným erbovním štítem a stříbrně modrou září (stejně velký jako trojzubec). Prasknout ho může kdokoli; počítá se majiteli barvy. Z něj vylétnou modré jiskry ke všem soupeřovým balonkům na obrazovce a každý dostane štít (`shield`): průsvitnou světle modrou silovou bublinu se šestiúhelníkovou mřížkou, stříbrným okrajem a přejíždějícím odleskem; zazní třpytivý akord (`shieldSnd`). Balonek se štítem je potřeba klepnout dvakrát: první klepnutí štít roztříští na skleněné střípky s cinknutím (`shieldBreakSnd`, bez bodu), druhé balonek praskne. Efekty speciálů (bomba, blesky, trojzubec…) praskají balonky se štítem rovnou. V Bumu pro jednoho se neobjevuje.

**Fontána a šnek (jen hra pro dva).** Další speciály v barvě hráče, každý s vlastním počítadlem balonků té barvy (`duoSp`), stejně velké jako trojzubec. *Fontána* (každý 16.–20. balonek, tyrkysová záře, uvnitř tři malé bílé balonky se svázanými šňůrkami): po prasknutí vystříkne do vějíře 8 menších balonků své barvy (`fvx/fvy`, rozletí se, zpomalí, pak stoupají), s vodními kapkami a cinkáním; každý je bod pro majitele barvy. *Šnek* (každý 20.–24. balonek, oranžová záře, uvnitř šneček s ulitou): po prasknutí balonky jeho barvy na 5 s zpomalí na ~třetinu (`duoSlow`), u počítadla majitele po tu dobu svítí 🐌; zvuk pomalého klesajícího „uííí". Obojí se počítá majiteli barvy a v Bumu pro jednoho se neobjevuje.

**Barevné speciály – omezení.** Každá barva má na obrazovce nejvýš jeden svůj barevný speciál (trojzubec, štít, fontánu nebo šneka); oba hráči ho mohou mít současně. Když na další dojde řada a jeho barva už jeden má, počká a objeví se hned, jakmile ten první zmizí. Ikona fontány: tři malé bílé balonky se svázanými šňůrkami.

**Rychlost a neviditelnost (jen hra pro dva).** Další barevné speciály s vlastním počítadlem balonků té barvy (`duoSp`). *Rychlost* (každý 18.–22. balonek, limetková záře, uvnitř dvě bílé šipky za sebou mířící nahoru): po prasknutí soupeřovy balonky na obrazovce zrychlí na ~2,6× (`fast`) a táhnou bílé čárky rychlosti; zvuk stoupajícího „fíí". *Neviditelnost* (každý 22.–26. balonek, fialová záře, uvnitř bílé přeškrtnuté oko): po prasknutí soupeřovy balonky na obrazovce skoro zprůhlední (jen nádech barvy, bez provázku, `ghost`) a jednou za čas na chvilku zřetelněji probleskou (`ghostAlpha`); praskat se dají dál a body dostává majitel barvy; zvuk sestupného kouzelného cinkání. Platí pravidlo jednoho barevného speciálu na barvu.

**Barevné speciály – spravedlivé střídání.** Když se pro barvu uvolní místo (nemá na obrazovce žádný barevný speciál), vyletí z těch, na které už došla řada, ten, který čeká nejdéle (největší překročení svého odstupu). Dřív měl přednost vždy trojzubec (nejkratší odstup) a vzácné speciály, hlavně neviditelnost, se za hru skoro nedostaly na řadu.

**Barevné speciály – rytmus a střídání (platí místo dřívějších samostatných odstupů a pravidla „kdo čeká nejdéle").** Všech šest barevných speciálů (trojzubec, štít, fontána, šnek, rychlost, neviditelnost) má jeden společný rytmus: každý 10.–13. balonek dané barvy je barevný speciál té barvy, pokud ta barva zrovna žádný na obrazovce nemá (jinak počká). Který to bude, se bere ze zamíchaného balíčku každého hráče (`nextColourKind`, `duoBag`): každý druh jednou, než se začne znovu, a nikdy stejný dvakrát po sobě. Trojzubec zničí nejvýš 3 nejbližší balonky své barvy.

**Rovnoměrné barvy.** Barva každého nového balonku hry pro dva se bere ze zamíchaného balíčku [0,0,1,1] (`nextDuoColour`): za každé čtyři balonky vyletí dva od každé barvy, rozdíl mezi barvami nikdy nepřesáhne 2 a pořadí je pořád náhodné (dřív hod mincí, který dělal delší řady jedné barvy).

**Chobotnice (Bum; mořsky tyrkysový `#0e8f84`, uvnitř růžová chobotnička).** Po prasknutí na místě zůstane růžová chobotnička (hlavička s tečkami, velké oči, úsměv, osm vlnících se chapadel). Chapadla se natáhnou k náhodně 3 až 5 balonkům vybraným úplně náhodně odkudkoli z obrazovky, bez omezení vzdálenosti. Chytá je **po jednom**: chapadlo se natáhne k balonku (~0,3 s), přitáhne ho k chobotnici (~0,6 s) a tam balonek praskne s bublavým mlasknutím (`octoSnd`); po krátké pauze další. Pak se chobotnička usměje a zmizí (celkem ~3–5,5 s). Je ve střídání speciálů Bumu (14 druhů), v přehledu úvodu má řádek.

Hra pro dva (barevné speciály trojzubec, štít, fontána, šnek, rychlost, neviditelnost) a chobotnice v Bumu vyšly ve verzi 1.10.0.
