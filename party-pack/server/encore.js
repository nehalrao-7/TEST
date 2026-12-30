const {shuffle} = require('./state');

// First public release, premiere or opening. Never pit events from the same year against each other.
const premieres = [
  [1889,'Eiffel Tower opens'], [1896,'First modern Olympics'], [1912,'Titanic sets sail'],
  [1928,'Sliced bread goes on sale in the US'], [1930,'First FIFA World Cup'], [1937,'Golden Gate Bridge opens'],
  [1955,'Disneyland opens'], [1959,'Barbie debuts'], [1963,'Doctor Who premieres'],
  [1969,'First Moon landing'], [1971,'First Starbucks opens'], [1973,'First handheld mobile phone call'],
  [1975,'Jaws hits cinemas'], [1976,'CN Tower opens to visitors'], [1977,'First Star Wars movie'],
  [1979,'Sony Walkman launches'], [1980,'Pac-Man hits arcades'], [1981,'MTV goes on air'],
  [1984,'First Apple Macintosh goes on sale'], [1985,'Back to the Future premieres'], [1989,'Game Boy launches'],
  [1990,'Home Alone hits cinemas'], [1991,'First website goes public'], [1993,'Jurassic Park premieres'],
  [1994,'Friends premieres'], [1995,'Toy Story premieres'], [1996,'First Pokémon games launch in Japan'],
  [1997,'First Harry Potter book'], [1998,'Google is incorporated'], [1999,'SpongeBob debuts on TV'],
  [2000,'PlayStation 2 launches'], [2001,'First iPod goes on sale'], [2002,'American Idol premieres'],
  [2003,'Finding Nemo hits cinemas'], [2004,'Facebook launches'], [2005,'First YouTube upload'],
  [2006,'Nintendo Wii launches'], [2007,'First iPhone goes on sale'], [2008,'First Iron Man movie'],
  [2009,'First public Minecraft build'], [2010,'Instagram launches'], [2011,'Snapchat debuts as Picaboo'],
  [2012,'First Avengers film in the MCU'], [2013,'Frozen hits cinemas'], [2014,'Mario Kart 8 launches'],
  [2015,'First Apple Watch goes on sale'], [2016,'Pokémon GO launches'], [2017,'Nintendo Switch launches'],
  [2018,'Black Panther hits cinemas'], [2019,'Disney+ launches'], [2020,'PlayStation 5 launches'],
  [2021,'Squid Game premieres'], [2022,'Wednesday debuts on Netflix'], [2023,'Barbenheimer weekend'],
  [2024,'Paris hosts its third Summer Olympics'], [2025,'Nintendo Switch 2 launches']
];

const pitches = [
  ['You’re stranded on an island. Pick a sidekick.', 'A talking crab', 'A DJ with a generator'],
  ['Save a wedding with one item.', 'A fog machine', 'A giant inflatable swan'],
  ['Which restaurant deserves funding?', 'Breakfast on a bus', 'A silent karaoke café'],
  ['Win a talent show with one prop.', 'A leaf blower', 'A shopping cart'],
  ['Your new roommate is…', 'A psychic cat', 'A chef who only makes soup'],
  ['Convince everyone to book this holiday.', 'A treehouse in a mall', 'A submarine spa'],
  ['Pick a terrible superpower to sell.', 'Read the minds of pigeons', 'Teleport exactly one metre'],
  ['Pitch the next Olympic sport.', 'Competitive napping', 'Synchronized shopping'],
  ['Make a boring meeting unforgettable.', 'Hire a referee', 'Bring a tiny orchestra'],
  ['Get everyone to try your new dessert.', 'Taco ice cream', 'Spaghetti cupcakes'],
  ['Save the group trip with one perk.', 'Unlimited snacks', 'Free parking anywhere'],
  ['Pitch a new law for weekends.', 'No alarms allowed', 'Mandatory dessert'],
  ['What should every airport have?', 'Puppy lounges', 'Slides to the gates'],
  ['Reinvent the alarm clock.', 'A bed that gently tips', 'A personal hype squad'],
  ['Pitch the next reality show.', 'Grandparents on tour', 'Chefs without kitchens'],
  ['Choose the group’s getaway vehicle.', 'A stretch golf cart', 'A disco school bus'],
  ['Pick a mascot for this room.', 'A raccoon in a tux', 'A goose on roller skates'],
  ['Build a theme park around one idea.', 'Giant kitchen appliances', 'A city run by dogs'],
  ['Launch a luxury perfume.', 'Fresh tennis balls', 'First day of school'],
  ['Make the best entrance at a reunion.', 'Ride a tiny horse', 'Arrive by parachute'],
  ['What should replace doorbells?', 'A five-second dance solo', 'A live sports announcer'],
  ['Which job would you invent?', 'Official pizza inspector', 'Professional queue stander'],
  ['Pitch a new way to travel.', 'A hammock on wheels', 'An office chair with wings'],
  ['Pick the next big fitness trend.', 'Disco vacuuming', 'Competitive grocery carrying']
];

// Track only shuffled identifiers. Rematches exhaust each deck before recycling.
function take(room,key,items,count) {
  const seen = new Set(room[key] || []);
  const order = shuffle(items.map((_,i)=>i));
  const ids = order.filter(i=>!seen.has(i)).slice(0,count);
  if (ids.length < count) {
    ids.push(...order.filter(i=>seen.has(i)).slice(0,count-ids.length));
    seen.clear();
  }
  room[key] = [...new Set([...seen,...ids])];
  return ids.map(i=>items[i]);
}
const pairs = premieres.flatMap(([year],i)=>premieres.flatMap(([other],j)=>
  other > year && other-year <= 18 ? [[i,j]] : []));
function warp(room,count=5) {
  return take(room,'timelineSeen',pairs,count).map(indices=>{
    const events = shuffle(indices.map(i=>premieres[i]));
    const options = events.map(e=>e[1]);
    const answer = events[0][0] < events[1][0] ? 0 : 1;
    return {q:'Which happened first?',options,answer,time:10,kind:'warp',
      explanation:events[answer][0]+' vs '+events[1-answer][0]+' · '+Math.abs(events[0][0]-events[1][0])+(Math.abs(events[0][0]-events[1][0])===1?' year apart':' years apart')};
  });
}
function pitch(room) {
  return take(room,'pitchSeen',pitches,3).map(([q,a,b])=>({q,options:[a,b],kind:'poll',pitch:true,time:9}));
}
function remember(room,q,result) {
  if (q.kind !== 'poll' || !result.counts.some(Boolean)) return;
  const winner = result.answer === -1 ? 'Tie' : q.options[result.answer];
  const options = shuffle([...q.options,'Tie']);
  (room.rewind ||= []).push({q:'Who won the vote? '+q.q,options,answer:options.indexOf(winner),
    kind:'rewind',time:10,margin:Math.abs(result.counts[0]-result.counts[1]),
    breakdown:q.options.map((name,i)=>({name,votes:result.counts[i]})),
    explanation:[...result.counts].sort((a,b)=>b-a).join(' – ')+' · '+(winner==='Tie'?'A perfect split':winner+' won')});
}
// Rotate only the standard set. Keep any prompts the host has edited or selected.
const clues = [
  'Your most useless talent', 'A snack you would smuggle into space', 'Your dream walk-on song',
  'The first thing you would buy after winning the lottery', 'A fictional place you would move to',
  'The weirdest food combo you actually like', 'The title of your autobiography',
  'A tiny thing that makes your day', 'An object you always lose',
  'A game you could win with your eyes closed', 'A strange thing you collected as a kid',
  'The first thing you would teach an alien', 'Your signature move on a road trip',
  'The name of your imaginary restaurant', 'A superpower you would only use for chores'
];
function shuffleClues(room) {
  const texts = take(room,'seenClues',clues,3);
  for (const [i,id] of ['karaoke','everyday','dreamJob'].entries()) {
    const q = room.questionnaire.find(x=>x.id===id);
    if (!q) continue;
    Object.assign(q,{text:texts[i],ph:'A few words…',tag:'fun'});
    delete q.who;
    delete q.what;
    delete q.clue;
  }
}
function highlight(room) {
  const polls = room.rewind || [];
  if (!polls.length) return null;
  const close = polls.reduce((best,q)=>q.margin<best.margin?q:best);
  return {title:close.margin === 0 ? 'The room split down the middle' :
    close.margin === 1 ? 'Decided by one vote' : 'The closest vote',
    options:close.breakdown};
}
module.exports = {warp,pitch,remember,pairs,pitches,shuffleClues,highlight};
