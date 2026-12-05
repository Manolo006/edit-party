// Nuove categorie Cibo, Snack, Casa, Moda, Lavori, Trasporti e Vita Quotidiana

export const MEGA_LIFESTYLE_CATEGORIES = [
  {
    id: 'pasta_shapes',
    title: 'Formati di Pasta',
    pack: 'daily',
    hint: 'Pasta lunga, corta, fresca o ripiena (es. Spaghetti, Fusilli, Paccheri)',
    items: [
      'Spaghetti|1', 'Penne|1|penne rigate,pennette', 'Rigatoni|1', 'Fusilli|1',
      'Farfalle|1', 'Maccheroni|1', 'Mezze maniche|1', 'Bucatini|2', 'Linguine|2',
      'Tagliatelle|1', 'Fettuccine|2', 'Pappardelle|2', 'Orecchiette|1', 'Trofie|2',
      'Paccheri|2', 'Tortellini|1', 'Cappelletti|2', 'Ravioli|1', 'Agnolotti|3',
      'Culurgiones|4', 'Lasagne|1', 'Cannelloni|2', 'Gnocchi|1', 'Conchiglie|2|conchiglioni',
      'Stelline|2|pastina', 'Ditalini|2', ' Tortiglioni|2', ' Penne lisce|2',
      'Cavatappi|3|cellentani', 'Cavatelli|3', 'Strozzapreti|2', 'Caserecce|2',
      'Pici|3', 'Bigoli|3', 'Pizzoccheri|3', 'Malloreddus|3|gnocchetti sardi',
      'Ziti|3', 'Calamarata|3', 'Capellini|3|capelli dangelo', 'Mafaldine|3|reginette',
      'Radiatori|4', 'Anelletti|3', 'Fregola|3', 'Passatelli|3'
    ]
  },
  {
    id: 'snacks_sweets',
    title: 'Merendine, Biscotti, Cioccolatini e Snack',
    pack: 'daily',
    hint: 'Dolci confezionati, biscotti, barrette o patatine famose',
    items: [
      'Nutella|1|nutella biscuits', 'Kinder Bueno|1|bueno', 'Kinder Sorpresa|1|ovetto kinder',
      'Kinder Pinguì|1|pingui', 'Kinder Fetta al Latte|1|fetta al latte', 'Kinder Brioss|1',
      'Kinder Cereali|1', 'Kinder Delice|1|delice', 'Kinder Maxi|2', 'Duplo|2',
      'Tronky|2', 'Fiesta|1', 'Girella|2', 'Buondì|2|buondi', 'Crostatina|1',
      'Flauti|1|flauto', 'Pangoccioli|1', 'Saccottino|2', 'Plumcake|1', 'Camille|2',
      'Pan di Stelle|1', 'Gocciole|1', 'Baiocchi|1', 'abbracci|2', 'Macine|2',
      'Ringo|1', 'Oreo|1', 'Pavesini|2', 'Oro Saiwa|2', 'Grisbì|2|grisbi',
      'Mikado|1', 'Loacker|2|wafer', 'Twix|1', 'Mars|1', 'Snickers|1', 'KitKat|1|kit kat',
      'Bounty|2', 'Lion|2', 'Toblerone|2', 'Milka|1', 'Lindt / Lindor|2|lindor',
      'Ferrero Rocher|1|rocher', 'Pocket Coffee|2', 'Mon Chéri|2|mon cheri', 'Raffaello|2',
      'Baci Perugina|1|bacio perugina', 'Galak|2', 'M&M\'s|1|m&m,mms', 'Smarties|1',
      'Haribo|1|orsetti gommosi', 'Goleador|1', 'Chupa Chups|1', 'Mentos|2', 'Tic Tac|1',
      'Pringles|1', 'Fonzies|1', 'Doritos|1', 'Cipster|2', 'Rodeo|3', 'Dixie|3'
    ]
  },
  {
    id: 'cheeses',
    title: 'Formaggi e Latticini',
    pack: 'daily',
    hint: 'Italiani ed esteri, freschi o stagionati',
    items: [
      'Mozzarella|1|mozzarella di bufala,fior di latte', 'Parmigiano Reggiano|1|parmigiano',
      'Grana Padano|1|grana', 'Gorgonzola|1', 'Pecorino|1|pecorino romano,pecorino sardo',
      'Ricotta|1', 'Stracchino|1|crescenza', 'Mascarpone|1', 'Burrata|1',
      'Provola|1|provolone,scamorza', 'Fontina|2', 'Asiago|2', 'Taleggio|2',
      'Caciocavallo|2', 'Caciotta|2', 'Primo sale|2', 'Fiocchi di latte|2',
      'Squacquerone|3', 'Robiola|2', 'Certosa|2', 'Galbanino|2', 'Sottilette|1',
      'Babybel|2', 'Philadelphia|1', 'Brie|1', 'Camembert|2', 'Cheddar|1',
      'Emmental|1|groviera', 'Leerdammer|2', 'Feta|1', 'Gouda|2', 'Edamer|3',
      'Roquefort|3', 'Stilton|4', 'Raclette|3', 'bitto|4', 'Castelmagno|4', 'Halloumi|4'
    ]
  },
  {
    id: 'jobs',
    title: 'Mestieri e Professioni',
    pack: 'daily',
    hint: 'Qualsiasi lavoro, arte o professione',
    items: [
      'Medico|1|dottore,chirurgo,pediatra', 'Infermiere|1', 'Insegnante|1|professore,maestro',
      'Avvocato|1', 'Giudice|2|magistrato', 'Notaio|2', 'Ingegnere|1', 'Architetto|1',
      'Geometra|2', 'Commercialista|2', 'Poliziotto|1', 'Carabiniere|1', 'Finanziere|2',
      'Vigile del fuoco|1|pompiere', 'Militare|2|soldato', 'Cuoco|1|chef', 'Pizzaiolo|1',
      'Pasticciere|2', 'Panettiere|2|fornaio', 'Macellaio|2', 'Cameriere|1', 'Barista|1',
      'Meccanico|1', 'Idraulico|1', 'Elettricista|1', 'Muratore|1', 'Falegname|2',
      'Fabbro|2', 'Imbianchino|2', 'Giardiniere|2', 'Agricoltore|2|contadino',
      'Parrucchiere|1|barbiere', 'Estetista|2', 'Dentista|1', 'Veterinario|1',
      'Farmacista|1', 'Psicologo|1', 'Fisioterapista|2', 'Pilota|1', 'Hostess|2|steward',
      'Autista|1|camionista,tassista', 'Macchinista|3', 'Marinaio|2|capitano',
      'Giornalista|1', 'Fotografo|1', 'Regista|2', 'Video Editor / Montatore|2|videomaker',
      'Attore|1', 'Cantante|1|musicista', 'Programmatore|1|sviluppatore,informatico',
      'Grafico|2|designer', 'Postino|2|corriere', 'Commesso|1|cassiere', 'Agente immobiliare|2',
      'Banchiere|2', 'Astronauta|2', 'Archeologo|3', 'Orologiaio|4'
    ]
  },
  {
    id: 'clothing_items',
    title: 'Capi di Abbigliamento e Accessori',
    pack: 'daily',
    hint: 'Vestiti, scarpe, borse e accessori che indossi',
    items: [
      'Maglietta|1|t-shirt,tshirt', 'Felpa|1|hoodie', 'Camicia|1', 'Polo|2',
      'Maglione|1|pullover,cardigan', 'Canottiera|2|top', 'Giacca|1|blazer',
      'Giubbotto|1|piumino,bomber', 'Cappotto|1|trench', 'Impermeabile|2|k-way',
      'Gilet|2|smanicato', 'Pantaloni|1|cargo,chino', 'Jeans|1', 'Pantaloncini|1|shorts,bermuda',
      'Gonna|1', 'Vestito|1|abito', 'Tuta|1', 'Leggings|2', 'Pigiama|1',
      'Costume da bagno|1|costume,bikini', 'Accappatoio|2', 'Scarpe|1|sneakers',
      'Stivali|1|anfibi', 'Mocassini|2', 'Tacchi|2|decollete', 'Sandali|2',
      'Ciabatte|1|infradito,pantofole', 'Calzini|1|calze,collant', 'Mutande|1|boxer,slip',
      'Reggiseno|2', 'Cappello|1|berretto,cappellino', 'Sciarpa|1', 'Guanti|1',
      'Cintura|1', 'Cravatta|1', 'Papillon|2', 'Bretelle|3', 'Occhiali|1|occhiali da sole',
      'Orologio|1', 'Zaino|1', 'Borsa|1|marsupio,pochette', 'Portafoglio|2',
      'Collana|1', 'Bracciale|1|braccialetto', 'Anello|1', 'Orecchini|1'
    ]
  },
  {
    id: 'home_items',
    title: 'Mobili ed Elettrodomestici di Casa',
    pack: 'daily',
    hint: 'Arredamento ed elettrodomestici di cucina, salotto o camera',
    items: [
      'Letto|1', 'Divano|1|sofà', 'Poltrona|1', 'Tavolo|1', 'Tavolino|2', 'Sedia|1',
      'Sgabello|2', 'Armadio|1|cabina armadio', 'Comodino|1', 'Cassettiera|2|como',
      'Scrivania|1', 'Libreria|1', 'Mensola|2|scaffale', 'Mobile TV|2|credenza,madia',
      'Scarpiera|2', 'Specchio|1', 'Tappeto|1', 'Tenda|2', 'Lampada|1|lampadario,abat-jour',
      'Frigorifero|1|frigo,congelatore,freezer', 'Forno|1', 'Microonde|1|forno a microonde',
      'Piano cottura|2|fornelli', 'Cappa|3', 'Lavastoviglie|1', 'Lavatrice|1',
      'Asciugatrice|2', 'Televisore|1|tv', 'Aspirapolvere|1|folletto,roomba',
      'Ferro da stiro|2', 'Asciugacapelli|1|phon', 'Friggitrice ad aria|1|air fryer',
      'Tostapane|2', 'Frullatore|2|mixer,bimby', 'Macchina del caffè|1', 'Bollitore|2',
      'Condizionatore|1|climatizzatore', 'Ventilatore|1', 'Termosifone|1|calorifero,stufa'
    ]
  },
  {
    id: 'transport',
    title: 'Mezzi di Trasporto',
    pack: 'daily',
    hint: 'Di terra, d\'aria o d\'acqua, a motore o a pedali',
    items: [
      'Automobile|1|macchina,auto', 'Moto|1|motocicletta', 'Motorino|1|scooter,vespa',
      'Bicicletta|1|bici,mountain bike', 'Monopattino|1', 'Skateboard|2', 'Pattini|2',
      'Autobus|1|bus,pullman', 'Filobus|3', 'Tram|1', 'Metropolitana|1|metro',
      'Treno|1|alta velocita', 'Aereo|1|aeroplano,jet', 'Elicottero|1', 'Mongolfiera|2',
      'Dirigibile|3', 'Aliante|3', 'Razzo|2|navicella spaziale', 'Nave|1|nave da crociera',
      'Traghetto|1|aliscafo', 'Barca a vela|1|barca', 'Yacht|2', 'Gommone|2', 'Motoscafo|2',
      'Canoa|2|kayak', 'Pedalò|2|pedalo', 'Gondola|2', 'Sottomarino|2',
      'Camion|1|tir', 'Furgone|1', 'Camper|2|roulotte', 'Taxi|1', 'Limousine|2',
      'Ambulanza|1', 'Trattore|1', ' ruspa / Escavatore|2', 'Motoslitta|3', 'Funivia|2|seggiovia',
      'Carrozza|2', 'Slitta|2', 'Tuk-tuk|3|ape car,apecar', 'Hovercraft|4'
    ]
  },
  {
    id: 'supermarkets_stores',
    title: 'Supermercati e Catene di Negozi in Italia',
    pack: 'daily',
    hint: 'Dove fai la spesa, shopping di elettronica, sport o casa',
    items: [
      'Conad|1', 'Coop|1', 'Esselunga|1', 'Lidl|1', 'Eurospin|1', 'Carrefour|1',
      'MD|1', 'Pam|2|panorama', 'Despar|2|eurospar,interspar', 'Famila|2', 'Bennet|2',
      'Penny Market|2|penny', 'Aldi|2', 'Todis|2', 'Crai|2', 'Sigma|2', 'Tigros|3',
      'Iper|2', ' Unes / U2|3', 'NaturaSì|3|naturasi', 'Eataly|2',
      'IKEA|1|ikea', 'Leroy Merlin|1', 'Brico|2|bricocenter,obi', 'Mondo Convenienza|2',
      'Maisons du Monde|2', 'Kasanova|2', 'Flying Tiger|2|tiger', 'Action|2', ' Miniso|3',
      'MediaWorld|1', 'Unieuro|1', 'Euronics|1', 'Trony|2', 'Expert|2', 'Apple Store|2',
      'GameStop|1|gamelife', 'Decathlon|1', 'Cisalfa|2', 'Foot Locker|1|footlocker',
      'JD Sports|2', 'Sephora|1', 'Douglas|2', 'KIKO|1|kiko', 'Tigotà|1|tigota',
      'Acqua & Sapone|1|acqua e sapone', 'Feltrinelli|2', 'Mondadori|1', 'Giunti|2'
    ]
  },
  {
    id: 'sauces_condiments',
    title: 'Salse, Spezie e Condimenti',
    pack: 'daily',
    hint: 'Tutto ciò che dà sapore ai piatti o alle patatine',
    items: [
      'Ketchup|1', 'Maionese|1|mayo', 'Senape|1', 'Salsa Barbecue|1|bbq,barbecue',
      'Salsa rosa|1|salsa cocktail', 'Salsa piccante|1|tabasco,sriracha', 'Salsa di soia|1|soia',
      'Salsa agrodolce|2', 'Salsa yogurt|2|tzatziki', 'Salsa burger|2', 'Salsa tonnata|2',
      'Guacamole|2', 'Hummus|2', 'Pesto|1', 'Ragù|1|ragu', 'Besciamella|2',
      'Olio d\'oliva|1|olio', 'Aceto|1|aceto balsamico,aceto di mele', 'Burro|1',
      'Sale|1', 'Pepe|1|pepe nero', 'Peperoncino|1', 'Origano|1', 'Basilico|1',
      'Rosmarino|1', 'Salvia|2', 'Prezzemolo|1', 'Timo|2', 'Alloro|2', 'Menta|2',
      'Erba cipollina|2', 'Curry|2', 'Curcuma|2', 'Paprika|2', 'Zafferano|2',
      'Cannella|2', 'Noce moscata|2', 'Zenzero|2', 'Wasabi|2', 'Salsa teriyaki|2|teriyaki',
      'Tahina|3', ' senape al miele|2', 'Chimichurri|4', 'Worcester|3|worcestershire', ' Panna da cucina|2'
    ]
  },
  {
    id: 'colors',
    title: 'Colori e Sfumature',
    pack: 'daily',
    hint: 'Colori base e tonalità particolari',
    items: [
      'Rosso|1', 'Blu|1', 'Giallo|1', 'Verde|1', 'Arancione|1', 'Viola|1',
      'Rosa|1', 'Nero|1', 'Bianco|1', 'Grigio|1', 'Marrone|1', 'Azzurro|1',
      'Celeste|1', 'Turchese|2', 'Acquamarina|2', 'Ciano|2', 'Indaco|2', 'Blu notte|2',
      'Magenta|2', 'Fucsia|1', 'Lilla|2', 'Lavanda|2', 'Glicine|3', 'Malva|3',
      'Bordeaux|1', 'Amaranto|3', 'Cremisi|3', 'Scarlatto|3', 'Vermiglio|4',
      'Corallo|2', 'Salmone|2', 'Pesca|2', 'Beige|1', 'Panna|2|avorio,crema',
      'Tortora|2', 'Kaki|2', 'Verde acqua|2', 'Smeraldo|2', 'Verde oliva|2|verde militare',
      'Lime|2', 'Ottanio|3|petrolio', 'Senape|2', 'Ocra|3', 'Ambra|3',
      'Oro|1|dorato', 'Argento|1', 'Bronzo|2', 'Rame|2', 'Pervinca|4', ' Borgogna|3'
    ]
  },
  {
    id: 'weather_nature',
    title: 'Fenomeni Meteo e Naturali',
    pack: 'daily',
    hint: 'Dal meteo di tutti i giorni agli eventi estremi della natura',
    items: [
      'Pioggia|1|pioggerella,acquazzone', 'Neve|1|nevicata', 'Sole|1', 'Vento|1|brezza,raffica',
      'Nuvole|1', 'Grandine|1', 'Nebbia|1|foschia', 'Temporale|1', 'Fulmine|1|lampo',
      'Tuono|1', 'Arcobaleno|1', 'Ghiaccio|1|gelata', 'Brina|2', 'Rugiada|2',
      'Uragano|1|ciclone,tifone', 'Tornado|1|tromba daria', 'Tempesta di sabbia|2',
      'Bufera di neve|2|tormenta', 'Terremoto|1|sisma', 'Tsunami|1|maremoto',
      'Eruzione vulcanica|1|lava', 'Valanga|2|slavina', 'Frana|2', 'Alluvione|1|inondazione',
      'Siccità|2|ondata di caldo', 'Monsone|3', 'Aurora boreale|2', 'Eclissi|2',
      'Alta marea|2|marea', 'Geyser|3', 'Miraggio|3', 'Stelle cadenti|2|meteora'
    ]
  }
];
