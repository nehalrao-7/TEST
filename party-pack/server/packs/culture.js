// Each pack moves from four easy openers to four deep cuts.
const {deck} = require('./_lib');
const mix = (id, name, emoji, lead, rows) => deck(id,name,emoji,lead,rows,'culture');

module.exports = [
mix('nextStop','Next stop, Toronto','🚋','Where are we? ',`
A ferry from Jack Layton Terminal drops us near Centreville~Centre Island
We’re crossing rainbow stripes at Church and Wellesley~The Village
We’re looking up at the Chinese archway by the library on Gerrard near Broadview~East Chinatown
The GO train, VIA and UP Express all meet under one roof~Union Station
We’re ordering souvlaki by the Alexander the Great statue on the Danforth~Greektown
We’re on Bloor between Christie and Bathurst for karaoke and hotteok~Koreatown
We just got off Line 1 at Empress Walk by Mel Lastman Square~North York Centre
We’re shopping for bangles on Gerrard between Greenwood and Coxwell~Gerrard India Bazaar
We hopped off the Spadina streetcar to find a giant red canoe in this park~Canoe Landing Park
We're looking at the dog fountain across from the Flatiron Building~Berczy Park
A double-decker GO bus lets us off by the mall at McCowan and the 401~Scarborough Town Centre
We’re in the Port Lands for a skyline photo at the end of Polson Street~Polson Pier
We’re at the foot of Roncesvalles by a pedestrian bridge over the Gardiner~Sunnyside
We're eating momos on Queen West around Jameson~Parkdale
The Scarborough mall at Finch and McCowan known for its dinosaur displays~Woodside Square
We’re under the winged figure at the eastern entrance to Exhibition Place~Princes’ Gates
We’re staring at a checkered box on colourful stilts at OCAD U~Sharp Centre for Design
Going south on Line 1, we just left Sheppard–Yonge and haven’t reached Lawrence. Which stop?~York Mills
We're at the Scarborough inn with a collection of rescued building façades~Guild Park and Gardens
The old streetcar barns on Christie south of St. Clair now host a farmers market~Wychwood Barns
`),
mix('homeCrowd','Toronto sports nights','🏟️','',`
Which Raptor hit the four-bounce shot against Philly?~Kawhi Leonard
Who flipped his bat against Texas in the 2015 ALDS?~José Bautista
Which Blue Jay won the 2023 Home Run Derby, 16 years after his dad won it?~Vladimir Guerrero Jr.
Which Leaf wears 34 and scored four goals in his NHL debut?~Auston Matthews
Who ran through Golden State defenders in the 2019 Finals wearing number 7 for Toronto?~Kyle Lowry
Who hit the walk-off homer that ended the 1993 World Series?~Joe Carter
Which Raptor won the 2000 dunk contest after putting his arm through the hoop?~Vince Carter
Which Leafs captain scored the overtime winner to eliminate Tampa Bay in 2023?~John Tavares
Which Raptor was nicknamed Spicy P?~Pascal Siakam
Which Jays shortstop shared a big-league last name with his dad Dante?~Bo Bichette
Which Raptors superfan wears a turban and has a courtside seat?~Nav Bhatia
Who threw the first Blue Jays no-hitter, against Cleveland in 1990?~Dave Stieb
Which Raptor was traded to San Antonio in the deal that brought Kawhi north?~DeMar DeRozan
Which Toronto FC star was nicknamed the Atomic Ant?~Sebastian Giovinco
Which Blue Jay hit the 2016 wild-card walk-off and took his imaginary parrot around the bases?~Edwin Encarnación
Which Leaf scored the shootout winner in the snowy 2014 Winter Classic?~Tyler Bozak
Who coached Toronto to the 2019 NBA title?~Nick Nurse
Which undrafted Raptors guard was nicknamed Steady Freddy?~Fred VanVleet
Which Jays pitcher was nicknamed Doc and wore number 32?~Roy Halladay
Which US striker scored Toronto FC’s opener in the 2017 MLS Cup final?~Jozy Altidore
`),
mix('afterSchool','After school in Canada','📺','Name the show. ',`
A sponge flips burgers at the Krusty Krab~SpongeBob SquarePants
An aardvark, his little sister D.W. and a library card~Arthur
Two stepbrothers build a roller coaster while their platypus goes to work~Phineas and Ferb
A kid with fairy godparents named Cosmo and Wanda~The Fairly OddParents
Six teens spend their shifts and their paycheques at the Galleria mall~6teen
A bald kid with a blue arrow wakes up after a century in ice~Avatar: The Last Airbender
A summer camp where losers walk the Dock of Shame~Total Drama Island
A red-haired spy takes missions with Ron and a naked mole rat~Kim Possible
A family of wizards runs a sandwich shop in Manhattan~Wizards of Waverly Place
Drake played basketball star Jimmy Brooks in this high school drama~Degrassi: The Next Generation
A Canadian prank show with hidden cameras and almost no dialogue~Just for Laughs Gags
The kids of Third Street School have a playground king named Bob~Recess
Two brothers called the Kratts jump into creature power suits~Wild Kratts
Three spies from Beverly Hills get sucked into WOOHP headquarters~Totally Spies!
A teen sees ghosts and saves Amity Park after a lab accident~Danny Phantom
Coop tries to prove his sister’s hairless purple cat is an alien~Kid vs. Kat
A Canadian game show with the Punisher, the Dump and a wheel~Uh Oh!
Canadian preschool TV with Humpty, Dumpty, Marigold, Bear and the elusive Polkaroo~Polka Dot Door
A raccoon called Bert battles a pink aardvark named Cyril Sneer~The Raccoons
A Canadian host pulls costumes from the Tickle Trunk with Casey and Finnegan nearby~Mr. Dressup
`),
mix('viralCA','Viral in Canada • 2025','🎧','Who put this on your feed? ',`
Golden, from KPop Demon Hunters~HUNTR/X
Soda Pop and Your Idol, by a fictional boy band~Saja Boys
Ordinary, including a wedding version~Alex Warren
Anxiety and DENIAL IS A RIVER~Doechii
back to friends and undressed~sombr
Messy, by a singer from South London~Lola Young
Love Me Not, from the album Bird’s Eye~Ravyn Lenae
MUTT, from the actor who played André on Victorious~Leon Thomas
Punkrocker with Iggy Pop, heard in Superman~Teddybears
The Days, remixed by NOTION~Chrystal
Shake It To The Max (FLY), by a Ghanaian American singer~MOLIY
check and 1-800, by a Vancouver rapper~bbno$
Lover, You Should’ve Come Over, from the 1994 album Grace~Jeff Buckley
Quitter, by an American Idol contestant from Vancouver Island~Cameron Whitcomb
The hit Beautiful Things, by the singer known for onstage flips~Benson Boone
The Giver, by the artist behind Pink Pony Club~Chappell Roan
Manchild, the lead single from Man’s Best Friend~Sabrina Carpenter
Sports car, from the Calgary dancer who released So Close to What~Tate McRae
Abracadabra, from the album Mayhem~Lady Gaga
DtMF, the title track of a Puerto Rican artist’s 2025 album~Bad Bunny
`),
mix('pinoy','Filipino party table','🍧','What’s on the table? ',`
A purple yam that turns ice cream violet~Ube
Shaved ice, milk and a tower of toppings you’re meant to mix together~Halo-halo
A whole roast pig with crackly skin~Lechon
Crispy little fried spring rolls filled with ground meat~Lumpiang Shanghai
Chicken or pork braised with vinegar, garlic and often soy sauce~Adobo
A sour soup often made with tamarind~Sinigang
Sweet red sauce and slices of hot dog over noodles~Filipino spaghetti
A glossy caramel custard made with egg yolks~Leche flan
A sizzling chopped pork dish associated with Pampanga~Sisig
An oxtail stew with thick peanut sauce, often served with shrimp paste~Kare-kare
A banana and sometimes jackfruit wrapped up and fried with sugar~Turon
A soft bread roll dusted with crumbs, often eaten for breakfast~Pandesal
A chilled dessert with layers of graham crackers, cream and ripe fruit~Mango float
Hot rice porridge with chicken, ginger and toasted garlic~Arroz caldo
Glutinous rice, coconut milk and brown sugar set in a tray~Biko
Warm silken tofu with brown sugar syrup and tiny sago pearls~Taho
A rice cake traditionally baked in banana leaves under and over hot coals~Bibingka
Thin rice noodles topped with orange shrimp sauce, egg and crushed pork rind~Pancit palabok
A purple rice cake steamed in bamboo around Christmas~Puto bumbong
A garlic fried rice, egg and cured beef breakfast combo~Tapsilog
`),
mix('island','Caribbean bakery & beyond','🥥','What did I order? ',`
A flaky yellow pastry filled with spicy ground beef~Jamaican patty
Smoky chicken seasoned with allspice and Scotch bonnet~Jerk chicken
A pair of bara with curried chickpeas and chutney from Trinidad and Tobago~Doubles
A soft folded bread you can tuck a Jamaican patty into~Coco bread
A Jamaican side with kidney beans, coconut milk and thyme~Rice and peas
A Jamaican breakfast pairing a yellow fruit with cured cod~Ackee and saltfish
A deep red holiday drink steeped from hibiscus and often ginger~Sorrel
A Trinidadian flatbread with ground split peas between its layers~Dhalpuri
A Guyanese Christmas stew darkened with cassareep~Pepperpot
A Trinidadian layered roti torn up to look like a ripped shirt~Buss up shut
A Jamaican sweet fried dumpling with cornmeal, often paired with fish~Festival
A one-pot Trinidadian dish of caramelized meat, rice and pigeon peas~Pelau
A Trinidadian beach sandwich famously served at Maracas Bay~Bake and shark
A Haitian dish of marinated pork chunks fried until crisp~Griot
A Puerto Rican mound of mashed fried green plantain with garlic~Mofongo
Golden fried split-pea flour balls with tamarind sauce in Guyana or Trinidad~Pholourie
A Barbadian cornmeal and okra dish often served with flying fish~Cou-cou
A Jamaican dessert with grated sweet potato, spices and coconut milk~Sweet potato pudding
A Guyanese bread roll with a bright pink spiral of sweet coconut~Salara
A Haitian spicy cabbage and carrot pickle~Pikliz
`),
mix('nightMarket','Night market crawl','🧋','Name my order. ',`
Taiwanese milk tea with chewy tapioca pearls~Bubble tea
Crispy Japanese balls hiding pieces of octopus~Takoyaki
A Vietnamese baguette with pickled carrot and daikon~Bánh mì
Korean rice cakes in a fiery red sauce~Tteokbokki
A Chinese soup dumpling you can carefully sip from~Xiaolongbao
Taiwanese bite-size fried chicken tossed with basil~Popcorn chicken
A Vietnamese noodle soup scented with star anise and charred onion~Phở
Fish-shaped Japanese cakes filled with sweet bean paste~Taiyaki
A Hong Kong waffle that looks like a sheet of edible bubble wrap~Egg waffle
A golden Korean pancake oozing cinnamon and melted sugar~Hotteok
A Japanese cabbage pancake with mayo and dancing bonito flakes~Okonomiyaki
Thai sticky rice served with sliced golden fruit and coconut sauce~Mango sticky rice
A flaky spiral of pan-fried dough dotted with green onion~Scallion pancake
A Taiwanese steamed bun folded around pork belly and crushed peanuts~Gua bao
Thai boat noodles sold in tiny bowls, traditionally from canals~Kuai tiao ruea
A Malaysian griddled turnover with crushed peanuts and sweet corn~Apam balik
A Vietnamese sizzling turmeric crêpe with bean sprouts~Bánh xèo
Red hawthorn fruits on a stick under a glassy sugar shell~Tanghulu
A Korean winter snack of a whole egg baked in a little oval loaf~Gyeran-ppang
A Thai frozen treat scraped off a metal plate in curls~Rolled ice cream
`),
mix('desiDance','Desi dance floor','🥁','Name the artist. ',`
The Punjabi star of Lover and the film Amar Singh Chamkila~Diljit Dosanjh
Why This Kolaveri Di went viral with this Tamil actor behind the mic~Dhanush
The voice of Tum Hi Ho from Aashiqui 2~Arijit Singh
The singer of Tunak Tunak Tun who danced alongside copies of himself~Daler Mehndi
Brown Munde collaborator whose documentary is called First of a Kind~AP Dhillon
The artist behind Softly and the album Making Memories~Karan Aujla
The Punjabi rapper behind 295 and the album Moosetape~Sidhu Moose Wala
The singer who teamed up with Arivu for Enjoy Enjaami~Dhee
The British Punjabi producer behind Mundian To Bach Ke~Panjabi MC
The Pakistani singer who performed Pasoori with Shae Gill~Ali Sethi
The singer who joined Badshah and Amar Arshi on the 2016 version of Kala Chashma~Neha Kakkar
The British Sri Lankan rapper behind Paper Planes~M.I.A.
The Mumbai rapper behind Jungli Sher and the album Kohinoor~DIVINE
The composer of the Arabic Kuthu track from Beast~Anirudh Ravichander
The producer who teamed with AP Dhillon and Gurinder Gill on Excuses~Intense
The British Punjabi group that recorded the Singh Is Kinng title track with Snoop Dogg~RDB
The artist behind the Punjabi singles We Rollin and Baller~Shubh
The vocalist on the Gujarati hit Khalasi with composer Achint~Aditya Gadhvi
The Canadian artist who brought Jason Derulo onto a remix of Jalebi Baby~Tesher
The singer of the 1990s Tamil hit Urvasi Urvasi alongside Suresh Peters and Shahul Hameed~A. R. Rahman
`),
mix('latin','Latin dance night','💃','Who’s on the track? ',`
Waka Waka, the official song of the 2010 World Cup~Shakira
Gasolina, from the album Barrio Fino~Daddy Yankee
Tití Me Preguntó, from Un Verano Sin Ti~Bad Bunny
The Puerto Rican singer who invited Daddy Yankee onto Despacito~Luis Fonsi
Livin’ la Vida Loca and The Cup of Life~Ricky Martin
The Miami rapper nicknamed Mr. Worldwide on Give Me Everything~Pitbull
The Colombian singer behind the album Mañana Será Bonito and the song Provenza~Karol G
The Spanish singer behind Bailando and Hero~Enrique Iglesias
The Colombian singer who teamed up with Willy William on Mi Gente~J Balvin
The salsa singer who recorded Vivir Mi Vida~Marc Anthony
The Spanish artist who released Despechá and the album Motomami~Rosalía
The late Tejano star behind Bidi Bidi Bom Bom~Selena
The Brazilian singer who brought a viral floor move to Envolver~Anitta
The bachata star who fronted Aventura on Obsesión~Romeo Santos
The Cuban salsa legend known for La Vida Es un Carnaval~Celia Cruz
The Puerto Rican artist behind Todo de Ti and the album Vice Versa~Rauw Alejandro
The Colombian artist behind Hawái and Felices los 4~Maluma
The Mexican artist who joined Eslabon Armado on Ella Baila Sola~Peso Pluma
The Argentine producer whose session #53 features Shakira~Bizarrap
The Dominican singer behind Bachata Rosa and La Bilirrubina~Juan Luis Guerra
`),
mix('watchParty','Reality TV chaos','🍿','Which show? ',`
Propose through a wall in the pods before you see your partner~Love Is Blind
A villa, a text and the chaos of Casa Amor~Love Island
Tribal Council, hidden immunity idols and a torch snuffer~Survivor
A single man hands out roses at the end of the night~The Bachelor
Drag queens face a lip sync for their lives~RuPaul’s Drag Race
Couples lose money if they break Lana’s kissing ban~Too Hot to Handle
Teams race around the world with Detours and Roadblocks~The Amazing Race
A castle full of Faithfuls trying to survive a round table~The Traitors
Players communicate through a social app and can catfish their neighbours~The Circle
A Head of Household can put houseguests on the block~Big Brother
Chefs open mystery baskets and someone gets cut after each course~Chopped
Celebs sing in elaborate costumes until their identities are revealed~The Masked Singer
An agent at the Oppenheim Group rings a bell after selling a luxury home~Selling Sunset
Amateur bakers face a technical challenge and a showstopper in a British tent~The Great British Bake Off
A US dance instructor named Abby Lee ranks her students in a pyramid~Dance Moms
People agree to get legally hitched to strangers chosen by experts in the US version~Married at First Sight
Entrepreneurs pitch to Canadian investors including Arlene Dickinson in a den~Dragons’ Den
A Korean contest starts with a hundred competitors and plaster torsos~Physical: 100
A New Jersey family of professional pastry chefs builds wild cakes at Carlo’s Bakery~Cake Boss
Singles leave Inferno for a luxury hotel called Paradise on this Korean show~Single’s Inferno
`),
];
