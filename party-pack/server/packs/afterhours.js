// Each row supplies a clue and its answer. Distractors come from the same category.
// The row order is fixed so question IDs and the exported deck are reproducible.
const {pack} = require('./_lib');
function deck(id,name,emoji,lead,rows,group='everyone') {
  const entries = rows.trim().split('\n').map(row=>row.split('~'));
  const lines = entries.map(([clue,answer],i)=>{
    const wrong = [3,7,13].map(offset=>entries[(i+offset)%entries.length][1]);
    const difficulty = 1+Math.floor(5*i/entries.length);
    return [difficulty,lead+clue,answer,...wrong].join('|');
  });
  return pack({id,name,emoji,group},lines.join('\n'));
}
module.exports = [
deck('six','GTA landmarks','🚇','Where in the GTA? ',`
A glass floor over the city and the EdgeWalk~CN Tower
The Raptors play home games here~Scotiabank Arena
A retractable roof and Blue Jays home runs~Rogers Centre
A castle on a hill with a tunnel to the stables~Casa Loma
A giant crystal juts out of this museum on Bloor~Royal Ontario Museum
A photo with the big TORONTO sign~Nathan Phillips Square
A pedestrian neighbourhood of Victorian whiskey warehouses~Distillery District
An underwater tunnel called Dangerous Lagoon~Ripley’s Aquarium of Canada
The Mississauga mall across from Celebration Square~Square One
Vaughan roller coasters Leviathan and Yukon Striker~Canada’s Wonderland
A Chinatown neighbour famous for Pedestrian Sundays~Kensington Market
A Toronto market famous for its peameal bacon sandwiches~St. Lawrence Market
Cherry blossoms beside Grenadier Pond~High Park
The Scarborough cliffs above Lake Ontario~Scarborough Bluffs
The waterfront venue formerly called the Molson Amphitheatre~Budweiser Stage
A huge shopping centre at Kennedy and Steeles in Markham~Pacific Mall
Brampton’s park with gardens and a petting zoo near Bramalea City Centre~Chinguacousy Park
A former quarry with a Saturday farmers market in the Don Valley~Evergreen Brick Works
The island amusement park with a vintage carousel~Centreville
A green neon palm tree outside a concert venue on Spadina~El Mocambo
`,'canada'),
pack({id:'gtaLife',name:'Growing up GTA',emoji:'🍁',group:'canada'},`
1|Which reloadable card works on the TTC and GO?|PRESTO|Compass|Opus|Clipper
1|What three-letter code is printed on Pearson luggage tags?|YYZ|YTZ|YVR|YUL
1|What’s Toronto’s annual end-of-summer fair called for short?|The Ex|The Royal|The Big E|The Stampede
1|What number comes after CP on Toronto’s 24-hour local news channel?|24|12|42|21
2|Which Toronto team made the 2019 NBA championship parade possible?|Raptors|Grizzlies|Argonauts|Blue Jays
2|What green-and-white regional transit service has double-decker trains?|GO Transit|VIA Rail|UP Express|TTC
2|Which annual Toronto film festival awards the People’s Choice Award?|TIFF|Hot Docs|VIFF|Sundance
2|Which GTA highway is famous for electronic tolls?|407|401|427|404
3|What’s the nickname for the pedestrian tunnels under downtown Toronto?|PATH|LINK|TUBE|GRID
3|Which Toronto radio station broadcasts on 99.9 FM?|Virgin Radio|CHUM FM|KISS 92.5|Indie88
3|Which giant mall sits by Highway 401 and Allen Road?|Yorkdale|Fairview Mall|Sherway Gardens|Vaughan Mills
3|What do Torontonians call the long overnight art festival?|Nuit Blanche|Luminato|Doors Open|Winterlicious
4|What was the Rogers Centre originally called?|SkyDome|Maple Leaf Stadium|Ontario Place|The Dome Centre
4|What word does the V stand for in DVP?|Valley|Village|Vaughan|Victoria
4|Which island airport uses the code YTZ?|Billy Bishop|Pearson|Buttonville|Downsview
4|What’s the name of York Region’s rapid bus service with colourful route names?|Viva|MiWay|Brampton Transit|Durham Region Transit
5|Which school is home to the Rams teams now called the Bold?|Toronto Metropolitan University|York University|Humber Polytechnic|University of Toronto
5|Dufferin station on Line 2 sits under which east-west street?|Bloor|St. Clair|Queen|Dundas
5|What was the former name of the Scotiabank Arena?|Air Canada Centre|Maple Leaf Gardens|Rogers Arena|Molson Centre
5|Which GO line runs from Union through Pickering to Oshawa?|Lakeshore East|Milton|Lakeshore West|Barrie
`),
deck('webthrowback','Internet throwbacks','💾','Name the app or site. ',`
Send a disappearing photo and protect your streak~Snapchat
You could poke someone or write on their Wall~Facebook
The original home of the blue bird and a 140-character limit~Twitter
A camera logo and the Valencia filter~Instagram
Six-second looping videos~Vine
Swipe right for a match, swipe left to pass~Tinder
Make a playlist and see your year Wrapped~Spotify
A penguin avatar, an igloo and a pet puffle~Club Penguin
Move blocks with a pickaxe and fear the Creeper~Minecraft
A daily five-letter puzzle with yellow and green tiles~Wordle
Green owl reminding you to practise Spanish~Duolingo
Join a server and hop into a voice channel~Discord
Pin wedding ideas to boards~Pinterest
A pink moustache on a rideshare car back in the day~Lyft
Watch gamers live and send a Kappa emote~Twitch
Pick your Top 8 friends~Myspace
Send a nudge that shook your friend’s chat window~MSN Messenger
Reblogs and a dashboard full of GIFs~Tumblr
The drawing game that makes you guess what your friends sketched, from OMGPOP~Draw Something
Collect virtual pets and spend Neopoints in Neopia~Neopets
`),
deck('lunchbox','Snack passport','🥟','What am I eating? ',`
Fries buried under cheese curds and gravy~Poutine
Rice and seaweed rolls sliced into bite-sized circles in Japan~Maki
A Mexican tortilla folded around a filling, often sold al pastor~Taco
A triangular pastry stuffed with spiced potatoes and peas~Samosa
A dough ring boiled before baking, famous in Montréal~Bagel
A Vietnamese baguette sandwich with pickled carrot and daikon~Bánh mì
A Spanish saffron rice dish cooked in a wide shallow pan~Paella
An Italian dessert layered with coffee-soaked ladyfingers~Tiramisu
A stack of flaky phyllo with nuts and syrup~Baklava
Steamed buns, dumplings and tea on a Cantonese brunch table~Dim sum
A rich purple yam from the Philippines used in ice cream~Ube
A Japanese savoury pancake with cabbage, often topped with bonito flakes~Okonomiyaki
A Korean bowl of mixed rice, meat and vegetables with gochujang~Bibimbap
A Trinidadian street snack of two bara with curried chickpeas~Doubles
A Sicilian deep-fried rice ball with a filling~Arancino
A Vietnamese noodle soup with fragrant broth and fresh herbs~Phở
A Turkish boat-shaped flatbread with toppings~Pide
A Peruvian dish of fish cured in citrus juice~Ceviche
A spongy flatbread often made with teff in Ethiopia~Injera
A Brazilian chocolate sweet rolled in sprinkles and made with condensed milk~Brigadeiro
`),
deck('wildcalls','Wild surprises','🦦','Which animal ',`
has black and white stripes and belongs to the horse family?~Zebra
has a pouch and hops on powerful back legs in Australia?~Kangaroo
is the tallest living land animal?~Giraffe
has eight arms, three hearts and blue blood?~Octopus
builds dams and has a flat paddle-shaped tail?~Beaver
is a black-and-white bear with a taste for bamboo?~Giant panda
can fly and is a mammal that often hangs upside down?~Bat
has a bill like a duck and lays eggs despite being a mammal?~Platypus
is a pink bird that feeds with its bill upside down?~Flamingo
is the largest fish alive and has a spotted back?~Whale shark
can eject a foul-smelling spray and is famous for its white stripe?~Skunk
has fingerprints remarkably similar to humans and eats eucalyptus?~Koala
produces cube-shaped droppings?~Wombat
is a salamander known for keeping its feathery external gills as an adult?~Axolotl
has an elongated tooth that looks like a unicorn horn in Arctic waters?~Narwhal
is the largest living rodent?~Capybara
is a venomous lizard native to Indonesian islands and the largest living lizard?~Komodo dragon
is a flightless New Zealand parrot active mostly at night?~Kākāpō
has a striped rear like a zebra but is the giraffe’s closest living relative?~Okapi
is a scaly mammal that curls up when threatened and feeds on ants?~Pangolin
`),
deck('stamps','Boarding pass','🛫','Which city are we flying to? ',`
JFK, yellow cabs and Central Park~New York City
CDG, the Louvre and the Eiffel Tower~Paris
LHR, red double-deckers and Big Ben~London
HND, Shibuya Crossing and the Imperial Palace~Tokyo
YYZ, Queen Street West and the CN Tower~Toronto
DXB, the Burj Khalifa and the Palm Jumeirah~Dubai
LAX, Venice Beach and the Hollywood sign~Los Angeles
SYD, the Harbour Bridge and Bondi Beach~Sydney
FCO, the Colosseum and the Trevi Fountain~Rome
YVR, Stanley Park and Granville Island~Vancouver
BCN, Park Güell and the Sagrada Família~Barcelona
SIN, Gardens by the Bay and the Merlion~Singapore
AMS, the Rijksmuseum and the Jordaan~Amsterdam
BOM, Marine Drive and the Gateway of India~Mumbai
GIG, Copacabana and Sugarloaf Mountain~Rio de Janeiro
CPT, Table Mountain and the V&A Waterfront~Cape Town
EZE, La Boca and the Casa Rosada~Buenos Aires
LIS, yellow trams and the Belém Tower~Lisbon
BKK, the Grand Palace and Wat Arun~Bangkok
KEF, Hallgrímskirkja and the Sun Voyager~Reykjavík
`),
deck('arena','Call the sport','🏅','Name the sport. ',`
Slam dunk, shot clock, free throw~Basketball
Penalty kick, offside, goalkeeper and a round ball~Soccer
Blue line, icing, slapshot~Ice hockey
Home run, dugout, seventh-inning stretch~Baseball
Love, deuce, grass courts~Tennis
Birdie, bogey, sand trap~Golf
Wicket, over, googly~Cricket
Scrum, lineout, try~Rugby union
Broom, button, skip and a stone~Curling
Shuttlecock, net, smash~Badminton
Libero, set, spike~Volleyball
Foil, épée, sabre~Fencing
Pommel horse, rings, vault~Artistic gymnastics
Chicane, DRS, Grand Prix~Formula One
Coxswain, oarlock, scull~Rowing
Chalk, hold, boulder and a climbing wall~Sport climbing
Triple axel, Salchow, toe loop~Figure skating
A goal in a pool, eggbeater kick, shot clock~Water polo
Peloton, yellow jersey, breakaway~Road cycling
Chukka, mallet, pony~Polo
`),
deck('backstage','Band practice','🎷','Which instrument ',`
has 88 keys in its standard modern acoustic form?~Piano
has six strings in its standard acoustic form and a sound hole?~Guitar
has four strings, is held under the chin and is tuned G D A E?~Violin
uses two sticks on a drum with wires stretched under the bottom head?~Snare drum
has a long slide that changes the pitch of a brass tube?~Trombone
is a small Hawaiian relative of the guitar, often tuned G C E A?~Ukulele
has a keyboard on one side, buttons on the other and bellows between?~Piano accordion
is a large bowed string instrument held between the knees on an endpin?~Cello
was patented by Adolphe Sax?~Saxophone
is played by blowing across a hole while holding a silver tube sideways?~Concert flute
has a single reed and a cylindrical bore, common in klezmer?~Clarinet
is a pair of hand drums called dayan and bayan?~Tabla
is a plucked Indian instrument with sympathetic strings and movable curved frets?~Sitar
uses air stored in a bag to keep drones playing?~Bagpipes
sounds the tuning A for a typical symphony orchestra with its double reed?~Oboe
has tuned wooden bars struck with mallets and shares its name with a word starting with X?~Xylophone
is a brass instrument usually played with the right hand inside the bell?~French horn
is also known as a mouth organ?~Harmonica
is played without touching it by moving hands near two antennas?~Theremin
is a West African 21-string bridge harp traditionally made with a gourd?~Kora
`),
deck('wordparty','Say what?','💬','Which word fits both clues? ',`
A flying mammal and a hitter’s tool~Bat
A tree’s coat and a dog’s sound~Bark
Where a river meets land and where you deposit money~Bank
A finger accessory and a phone sound~Ring
A fruit and a colour named for it~Orange
A tiny rodent and a computer accessory~Mouse
A place to park boats and a computer connection point~Port
A tie in a match and making a picture~Draw
A water source and the opposite of sick~Well
A playing card suit and a tool for digging~Spade
A bird with a long neck and a construction machine~Crane
A title of chivalry and a chess piece that moves in an L~Knight
A season and a coiled piece of metal~Spring
A company’s identity and a mark made with a hot iron~Brand
A thin sheet in a book and a royal attendant~Page
A fish and the low part in a band~Bass
A musical note quality and a way of speaking~Tone
A fastener on a door and a flash of lightning~Bolt
A boat’s side-to-side lean and a collection of items written down~List
Postage on a letter and something a collector puts in an album~Stamp
`),
deck('codes','Group chat decoder','📲','What’s the abbreviation for “',`
Laughing out loud”?~LOL
Be right back”?~BRB
Oh my gosh”?~OMG
By the way”?~BTW
In my opinion”?~IMO
I don’t know”?~IDK
Talk to you later”?~TTYL
For your information”?~FYI
As soon as possible”?~ASAP
To be honest”?~TBH
In real life”?~IRL
If you know, you know”?~IYKYK
Too long, didn’t read”?~TLDR
Let me know”?~LMK
Ask me anything”?~AMA
What you see is what you get”?~WYSIWYG
Your mileage may vary”?~YMMV
As far as I know”?~AFAIK
If I recall correctly”?~IIRC
In case you missed it”?~ICYMI
`)
];
