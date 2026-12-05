// Nuove categorie Geografia, Sport, Scienza, Mitologia, Corpo Umano, Scuola

export const MEGA_WORLD_CATEGORIES = [
  {
    id: 'rivers_seas',
    title: 'Fiumi, Laghi e Mari Famosi',
    pack: 'general',
    hint: 'Corsi d\'acqua, grandi laghi e mari italiani o mondiali',
    items: [
      'Po|1', 'Tevere|1', 'Arno|1', 'Adige|2', 'Piave|2', 'Ticino|2', 'Adda|2',
      'Nilo|1', 'Rio delle Amazzoni|1|amazzoni', 'Mississippi|1', 'Danubio|1',
      'Tamigi|1', 'Senna|1', 'Reno|2', 'Volga|2', 'Gange|2', 'Fiume Giallo|3',
      'Fiume Azzurro|3|yangtze', 'Eufrate|2', 'Tigri|2', 'Congo|3', 'Zambesi|3',
      'Colorado|2', 'Rio Grande|3', 'Mekong|3', 'Giordano|3', 'Tagus / Tago|3|tago',
      'Mar Mediterraneo|1|mediterraneo', 'Mar Adriatico|1|adriatico', 'Mar Tirreno|1|tirreno',
      'Mar Ionio|1|ionio', 'Mar Ligure|2', 'Mar di Sardegna|2', 'Mar Rosso|1',
      'Mar Nero|1', 'Mar Morto|1', 'Mar Caspio|2|caspio', 'Mar Baltico|2',
      'Mare del Nord|2', 'Mar dei Caraibi|2', 'Oceano Atlantico|1|atlantico',
      'Oceano Pacifico|1|pacifico', 'Oceano Indiano|1|indiano',
      'Lago di Garda|1|garda', 'Lago di Como|1|como', 'Lago Maggiore|1',
      'Lago Trasimeno|2|trasimeno', 'Lago di Bolsena|3|bolsena', 'Lago d\'Iseo|2|iseo',
      'Lago di Loch Ness|2|loch ness', 'Lago Vittoria|2', 'Lago Superiore|3', 'Lago Bajkal|4|baikal'
    ]
  },
  {
    id: 'mountains_volcanoes',
    title: 'Montagne, Catene Montuose e Vulcani',
    pack: 'general',
    hint: 'Vette, catene e vulcani famosi in Italia e nel mondo',
    items: [
      'Everest|1|monte everest', 'K2|1', 'Monte Bianco|1', 'Cervino|1|matterhorn',
      'Monte Rosa|1', 'Gran Sasso|1', 'Marmolada|2', 'Tre Cime di Lavaredo|2',
      'Gran Paradiso|2', 'Monviso|3', 'Maiella|3', 'Gennargentu|3', 'Aspromonte|3',
      'Sila|3', 'Alpi|1', 'Appennini|1', 'Dolomiti|1', 'Himalaya|1', 'Ande|1',
      'Montagne Rocciose|2', 'Pirenei|2', 'Urali|3', 'Carpazi|3', 'Atlante|3',
      'Kilimangiaro|1', 'Monte Fuji|1|fuji,fujiyama', 'Monte Olimpo|1|olimpo',
      'Monte Rushmore|2', 'Aconcagua|3', 'Denali / McKinley|4', 'Annapurna|4',
      'Vesuvio|1', 'Etna|1', 'Stromboli|1', 'Vulcano|2', 'Campi Flegrei|2',
      'Marsili|4', 'Krakatoa|3', 'Mauna Loa|3', 'Sant\'Elena|4', 'Teide|3',
      'Eyjafjallajökull|4', 'Popocatépetl|4'
    ]
  },
  {
    id: 'monuments',
    title: 'Monumenti e Meraviglie del Mondo',
    pack: 'general',
    hint: 'Edifici iconici, statue, piazze e siti archeologici celebri',
    items: [
      'Colosseo|1', 'Torre di Pisa|1', 'Torre Eiffel|1', 'Statua della Libertà|1',
      'Big Ben|1', 'Grande Muraglia Cinese|1|muraglia cinese', 'Piramidi di Giza|1|piramidi',
      'Sfinge|1', 'Taj Mahal|1', 'Cristo Redentore|1', 'Machu Picchu|1', 'Petra|2',
      'Partenone|2|acropoli', 'Duomo di Milano|1', 'Fontana di Trevi|1', 'Pantheon|1',
      'Basilica di San Pietro|1|san pietro', 'Cappella Sistina|2', 'Ponte Vecchio|2',
      'Duomo di Firenze|2|santa maria del fiore', 'Piazza San Marco|2', 'Ponte di Rialto|2',
      'Arena di Verona|1', 'Mole Antonelliana|2', 'Reggia di Caserta|2', 'Pompei|1',
      'Valle dei Templi|2', 'Bronzi di Riace|3', 'Trulli di Alberobello|2',
      'Sagrada Família|1|sagrada familia', 'Porta di Brandeburgo|2', 'Stonehenge|2',
      'Tower Bridge|2', 'Buckingham Palace|2', 'Casa Bianca|1', 'Empire State Building|1',
      'Golden Gate Bridge|2', 'Monte Rushmore|2', 'Burj Khalifa|1', 'Opera House di Sydney|2|sydney opera house',
      'Cremlino|2|san basilio', 'Chichén Itzá|3|chichen itza', 'Isola di Pasqua / Moai|2|moai',
      'Angkor Wat|4', 'Alhambra|3', 'Hagia Sophia|3|santa sofia'
    ]
  },
  {
    id: 'motorsport',
    title: 'Formula 1 e MotoGP (Piloti e Team)',
    pack: 'general',
    hint: 'Piloti di ieri e oggi o scuderie ufficiali',
    items: [
      'Ferrari|1|scuderia ferrari', 'Red Bull Racing|1|red bull', 'Mercedes|1',
      'McLaren|1', 'Aston Martin|2', 'Williams|2', 'Alpine|2', 'Haas|2', 'Sauber|3',
      'Ducati|1', 'Yamaha|1', 'Honda|1', 'Aprilia|2', 'KTM|2',
      'Charles Leclerc|1|leclerc', 'Lewis Hamilton|1|hamilton', 'Max Verstappen|1|verstappen',
      'Lando Norris|1|norris', 'Carlos Sainz|1|sainz', 'Fernando Alonso|1|alonso',
      'George Russell|2|russell', 'Oscar Piastri|2|piastri', 'Kimi Antonelli|2|antonelli',
      'Sergio Pérez|2|perez,checo', 'Pierre Gasly|2|gasly', 'Alex Albon|3|albon',
      'Michael Schumacher|1|schumacher,schumi', 'Ayrton Senna|1|senna', 'Niki Lauda|2|lauda',
      'Alain Prost|3|prost', 'Sebastian Vettel|1|vettel', 'Kimi Räikkönen|2|raikkonen',
      'Daniel Ricciardo|2|ricciardo', 'Nico Rosberg|2|rosberg', 'Jenson Button|3',
      'Juan Manuel Fangio|3|fangio', 'Gilles Villeneuve|3|villeneuve',
      'Valentino Rossi|1|vr46,rossi', 'Francesco Bagnaia|1|bagnaia,pecco',
      'Marc Márquez|1|marquez', 'Jorge Martín|2|martin', 'Enea Bastianini|2|bastianini',
      'Marco Bezzecchi|2|bezzecchi', 'Fabio Quartararo|2|quartararo', 'Pedro Acosta|3|acosta',
      'Casey Stoner|2|stoner', 'Jorge Lorenzo|2|lorenzo', 'Dani Pedrosa|2|pedrosa',
      'Marco Simoncelli|2|sic,simoncelli', 'Andrea Dovizioso|2|dovizioso', 'Giacomo Agostini|3|agostini', 'Max Biaggi|2|biaggi'
    ]
  },
  {
    id: 'nba_basket',
    title: 'Squadre NBA e Giocatori di Basket',
    pack: 'general',
    hint: 'Franchigie NBA, club italiani o leggende della pallacanestro',
    items: [
      'Los Angeles Lakers|1|lakers', 'Chicago Bulls|1|bulls', 'Golden State Warriors|1|warriors,gsw',
      'Boston Celtics|1|celtics', 'Miami Heat|1|heat', 'New York Knicks|2|knicks',
      'Brooklyn Nets|2|nets', 'Dallas Mavericks|2|mavericks,mavs', 'Denver Nuggets|2|nuggets',
      'Milwaukee Bucks|2|bucks', 'San Antonio Spurs|2|spurs', 'Philadelphia 76ers|2|sixers,76ers',
      'Phoenix Suns|2|suns', 'LA Clippers|2|clippers', 'Toronto Raptors|2|raptors',
      'Houston Rockets|2|rockets', 'Cleveland Cavaliers|2|cavs,cavaliers', 'Oklahoma City Thunder|2|okc,thunder',
      'Minnesota Timberwolves|3|timberwolves', 'Memphis Grizzlies|3|grizzlies',
      'LeBron James|1|lebron', 'Michael Jordan|1|jordan,mj', 'Kobe Bryant|1|kobe',
      'Stephen Curry|1|curry,steph', 'Shaquille O\'Neal|1|shaq', 'Kevin Durant|1|durant,kd',
      'Nikola Jokić|2|jokic', 'Luka Dončić|1|doncic,luka', 'Giannis Antetokounmpo|2|giannis',
      'Victor Wembanyama|2|wemby,wembanyama', 'Jayson Tatum|2|tatum', 'Kyrie Irving|2|kyrie',
      'James Harden|2|harden', 'Russell Westbrook|2|westbrook', 'Anthony Edwards|2',
      'Ja Morant|2|morant', 'Allen Iverson|2|iverson', 'Magic Johnson|2', 'Larry Bird|2',
      'Kareem Abdul-Jabbar|3|kareem', 'Dennis Rodman|2|rodman', 'Scottie Pippen|2|pippen',
      'Tim Duncan|3', 'Dirk Nowitzki|3', 'Marco Belinelli|2|belinelli', 'Danilo Gallinari|2|gallinari',
      'Andrea Bargnani|3|bargnani', 'Paolo Banchero|2|banchero', 'Olimpia Milano|2', 'Virtus Bologna|2'
    ]
  },
  {
    id: 'mythology',
    title: 'Dei e Creature della Mitologia',
    pack: 'general',
    hint: 'Mitologia greca, romana, norrena o egizia',
    items: [
      'Zeus|1|giove', 'Poseidone|1|nettuno', 'Ade|1|plutone', 'Atena|1|minerva',
      'Apollo|1', 'Ares|1|marte', 'Afrodite|1|venere', 'Ermes|2|mercurio',
      'Artemide|2|diana', 'Efesto|2|vulcano', 'Dioniso|2|bacco', 'Era|2|giunone',
      'Demetra|3|cerere', 'Persefone|2|proserpina', 'Estia|4|vesta', 'Crono|2|saturno',
      'Atlante|2', 'Prometeo|2', 'Ercole|1|eracle', 'Achille|1', 'Ulisse|1|odisseo',
      'Perseo|2', 'Teseo|2', 'Icaro|2', 'Orfeo|3', 'Medusa|1', 'Minotauro|1',
      'Centauro|2', 'Ciclope|1|polifemo', 'Pegaso|1', 'Cerbero|2', 'Idra|2',
      'Chimera|3', 'Sirena|1', 'Fenice|1', 'Sfinge|2', 'Kraken|2',
      'Thor|1', 'Odino|1', 'Loki|1', 'Freya|2', 'Baldur|3', 'Tyr|3', 'Fenrir|3',
      'Valchiria|2', 'Anubi|1', 'Ra|1', 'Osiride|2', 'Iside|2', 'Horus|2', 'Bastet|3', 'Seth|3'
    ]
  },
  {
    id: 'human_body',
    title: 'Organi, Ossa e Parti del Corpo Umano',
    pack: 'general',
    hint: 'Anatomia umana esterna e interna',
    items: [
      'Cuore|1', 'Cervello|1', 'Polmoni|1|polmone', 'Stomaco|1', 'Fegato|1', 'Reni|1|rene',
      'Intestino|1', 'Pancreas|2', 'Milza|2', 'Vescica|2', ' Appendice|2', 'Tiroide|2',
      'Occhio|1|occhi,pupilla,retina', 'Orecchio|1|timpano', 'Naso|1', 'Bocca|1|labbra',
      'Lingua|1', 'Denti|1|molare,incisivo', 'Gola|1|faringe,laringe', 'Esofago|2', 'Trachea|2',
      'Mano|1|dita,pollice', 'Braccio|1', 'Gomito|1', 'Polso|1', 'Spalla|1',
      'Gamba|1|coscia,polpaccio', 'Ginocchio|1', 'Caviglia|1', 'Piede|1|tallone,alluce',
      'Testa|1', 'Collo|1', 'Schiena|1', 'Pancia|1|addome', 'Petto|1|torace',
      'Cranio|1', 'Femore|1', 'Tibia|2', 'Perone|2', 'Omero|2', 'Radio|2', 'Ulna|3',
      'Clavicola|2', 'Scapola|2', 'Costole|1|gabbia toracica', 'Sterno|2', 'Bacino|2',
      'Colonna vertebrale|1|vertebre,spina dorsale', 'Rotula|2', 'Mandibola|2|mascella',
      'Diaframma|2', 'Bicipite|1', 'Tricipite|2', 'Quadricipite|2', 'Tendine d\'Achille|2',
      'Pelle|1|epidermide', ' Vene / Arterie|2|aorta', 'Cervelletto|3', 'Ipotalamo|4', 'Coccige|3'
    ]
  },
  {
    id: 'school_subjects',
    title: 'Materie Scolastiche e di Studio',
    pack: 'general',
    hint: 'Materie di licei, istituti tecnici, professionali e università',
    items: [
      'Matematica|1|algebra,geometria', 'Italiano|1|grammatica,letteratura', 'Storia|1',
      'Geografia|1', 'Inglese|1', 'Scienze|1|scienze naturali,scienze della terra',
      'Fisica|1', 'Chimica|1', 'Biologia|1', 'Educazione Fisica|1|motoria,scienze motorie',
      'Arte|1|storia dellarte,disegno', 'Musica|1', 'Tecnologia|1|disegno tecnico',
      'Informatica|1', 'Filosofia|1', 'Latino|1', 'Greco|1', 'Religione|1',
      'Educazione Civica|1|civica', 'Diritto|1', 'Economia|1|economia aziendale',
      'Spagnolo|1', 'Francese|1', 'Tedesco|1', 'Cinese|2', 'Russo|3',
      'Psicologia|2', 'Pedagogia|2', 'Sociologia|2', 'Antropologia|3',
      'Elettronica|2', 'Elettrotecnica|2', 'Meccanica|2', 'Sistemi e Reti|2|sistemi',
      'Telecomunicazioni|3', 'Topografia|3', 'Estimo|3', 'Agraria|3',
      'Grafica|2|progettazione grafica', 'Audiovisivo e Multimediale|2|cinema,fotografia,montaggio',
      'Anatomia|2', 'Statistica|2', 'Astronomia|3'
    ]
  },
  {
    id: 'languages',
    title: 'Lingue Parlate nel Mondo',
    pack: 'general',
    hint: 'Lingue ufficiali o storiche di tutto il pianeta',
    items: [
      'Italiano|1', 'Inglese|1', 'Spagnolo|1', 'Francese|1', 'Tedesco|1',
      'Portoghese|1', 'Russo|1', 'Cinese|1|mandarino,cantonese', 'Giapponese|1',
      'Coreano|1', 'Arabo|1', 'Hindi|2', 'Turco|2', 'Greco|1', 'Polacco|2',
      'Olandese|2|fiammingo', 'Svedese|2', 'Norvegese|2', 'Finlandese|2', 'Danese|2',
      'Rumeno|2', 'Albanese|2', 'Ucraino|2', 'Serbo|3', 'Croato|2', 'Ceco|3',
      'Ungherese|2', 'Bulgaro|3', 'Ebraico|2', 'Persiano|3|farsi', 'Urdu|3',
      'Bengalese|3|bengali', 'Vietnamita|2', 'Thailandese|2|thai', 'Indonesiano|3',
      'Tagalog|3|filippino', 'Swahili|3', 'Afrikaans|3', 'Islandese|3', 'Irlandese|3|gaelico',
      'Catalano|2', 'Basco|4', 'Latino|1', 'Sanscrito|4', 'Esperanto|3'
    ]
  },
  {
    id: 'sea_animals',
    title: 'Animali Marini e Acquatici',
    pack: 'general',
    hint: 'Pesci, mammiferi marini, molluschi e crostacei',
    items: [
      'Delfino|1', 'Squalo|1|squalo bianco,squalo martello,squalo balena', 'Balena|1|balenottera',
      'Orca|1', 'Capodoglio|2', 'Polpo|1|piovra', 'Calamaro|1', 'Seppia|2',
      'Medusa|1', 'Tartaruga marina|1|tartaruga', 'Stella marina|1', 'Riccio di mare|2',
      'Granchio|1', 'Aragosta|1', 'Astice|2', 'Gambero|1|gamberetto', 'Scampo|2',
      'Cavalluccio marino|1', 'Pesce pagliaccio|1', 'Pesce palla|1', 'Pesce spada|1',
      'Tonno|1', 'Salmone|1', 'Merluzzo|2', 'Orata|2', 'Branzino|2|spigola',
      'Sogliola|2', 'Acciuga|2|alice', 'Sardina|2', 'Trota|2', 'Carpa|2', 'Piranha|2',
      'Anguilla|2', 'Murena|2', 'Razza|2|manta', 'Foca|1', 'Leone marino|2|otaria',
      'Tricheco|2', 'Lontra|2', 'Narvalo|3', 'Beluga|3', 'Lamantino|3|dugongo',
      'Cozza|1', 'Vongola|1', 'Ostrica|2', 'Corallo|2', 'Anemone di mare|3',
      'Pesce lanterna|3|rana pescatrice', 'Barracuda|2', 'Pesce volante|3', 'Axolotl|3'
    ]
  },
  {
    id: 'insects',
    title: 'Insetti, Ragni e Piccoli Invertebrati',
    pack: 'general',
    hint: 'Tutto ciò che vola, striscia o punge nel micro-mondo',
    items: [
      'Ape|1', 'Vespa|1', 'Calabrone|1', 'Bombo|2', 'Formica|1', 'Mosca|1',
      'Zanzara|1', 'Farfalla|1', 'Falena|2', 'Coccinella|1', 'Ragno|1', 'Tarantola|2',
      'Vedova nera|2', 'Scorpione|1', 'Scarafaggio|1|blatta', 'Grillo|1', 'Cavalletta|1',
      'Locusta|2', 'Mantide religiosa|2|mantide', 'Libellula|1', 'Lucciola|1',
      'Bruco|1', 'Millepiedi|2', 'Centopiedi|2', 'Lombrico|1|verme', 'Lumaca|1|chiocciola',
      'Cicala|2', 'Zecca|2', 'Pulce|2', 'Pidocchio|2', 'Termite|2', 'Cimice|1',
      ' Scarabeo|2|maggiolino', 'Cervo volante|3', 'Insetto stecco|2', 'Insetto foglia|3',
      'Tarma|3', 'Tafano|3', 'Pappatacio|3', 'Pesciolino d\'argento|3', 'Forbicina|3'
    ]
  },
  {
    id: 'inventions',
    title: 'Grandi Invenzioni della Storia',
    pack: 'general',
    hint: 'Scoperte e tecnologie che hanno cambiato l\'umanità',
    items: [
      'Ruota|1', 'Stampa|1|stampa a caratteri mobili', 'Lampadina|1', 'Telefono|1',
      'Smartphone|1', 'Internet|1|web', 'Computer|1|pc', 'Televisione|1|tv',
      'Radio|1', 'Automobile|1', 'Aeroplano|1|aereo', 'Treno|1|motore a vapore',
      'Elettricità|1|batteria,pila', 'Bussola|1', 'Orologio|1', 'Carta|1',
      'Polvere da sparo|2', 'Fotocamera|2|fotografia', 'Cinema|2|cinematografo',
      'Penicillina|2|antibiotico', 'Vaccino|1', 'Anestesia|3', 'Raggi X|2',
      'Occhiali|1', 'Telescopio|2', 'Microscopio|2', 'Frigorifero|1', 'Lavatrice|2',
      'Aria condizionata|2', 'Motore a scoppio|2', 'GPS|2', 'Wi-Fi|1|wifi',
      'Intelligenza Artificiale|1|ai', 'plastica|2', 'Dinamite|2', 'Codice Morse|3|telegrafo',
      'Transistor|4', 'Microchip|3', 'Laser|3', 'Vetro|2', 'Aratro|3'
    ]
  }
];
