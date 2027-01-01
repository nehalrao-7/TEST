const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const B=require('../server/bank');
const Show=require('../server/show');
const S=require('../server/state');
const {quiz}=require('../server/games').engines;

test('only majority topics qualify, without bots, duplicate votes, passes or disabled topics',()=>{
  const vote=(...interests)=>({profile:{interests}});
  const players=[vote('six','movies','bolly-90s'),vote('six','sports'),vote('sports','six'),vote(),{...vote('movies'),bot:true}];
  assert.deepEqual(B.consensus(players,['six','movies','sports']),{voters:3,packs:['six','sports']});
  assert.deepEqual(B.consensus([vote('six','six'),vote('sports')],['six','sports']).packs,[]);
  assert.deepEqual(B.consensus([],['six']).packs,['six']);
});

test('narrow packs cannot pull Bollywood or replay exhausted cards in any game',()=>{
  const hist={};
  for(const type of ['movie','jeopardy','quiz','kbc','quiz']){
    const content=B.buildContent(type,[],{enabled:['six'],hist});
    assert.doesNotMatch(JSON.stringify(content),/DDLJ|bolly|Dilwale/i);
    if(type==='movie')assert.equal(content.questions.length,0);
    for(const id of B.questionIds(content)){
      assert.match(id,/^six:/);
      assert.ok(!hist[id]);hist[id]=[1,Date.now()];
    }
    assert.equal(B.questionIds(B.buildContent(type,[],{enabled:[]})).length,0);
  }
  assert.equal(Object.keys(hist).length,20);
});

test('sixteen answers to one prompt make one spotlight question',()=>{
  const players=Array.from({length:16},(_,i)=>({id:i,name:'Friend '+i,answers:{a:'item '+i}}));
  assert.equal(Show.spotlight({players},[{id:'a',text:'Snack'}]).length,1);
});

test('sprint comeback only rewards correct answers from 400 points behind',()=>{
  const state=S.freshState();S.setState(state);state.flow={preset:'gta'};
  const [a,b,c]=['A','B','C'].map(name=>S.createPlayer({name}));
  S.award(a.id,400,'lead');
  const game={id:'rush',mode:'individual',title:'Photo Finish',content:{questions:[{q:'Test',answer:0,options:['A','B']}]}};
  const live={...quiz.init(),gameId:'rush',phase:'question',qIndex:0,opensAt:1000,deadline:2000};
  for(const p of [a,b,c])live.answers[p.id]={choice:p===c?1:0,at:1500};
  quiz.reveal(live,game);
  assert.deepEqual(live.result.boost,{[b.id]:100});
  assert.equal(live.result.paid[b.id]-live.result.paid[a.id],100);
});

test('16 clients, one approved TV, two full GTA shows and fresh majority-only cards',async t=>{
  delete process.env.DATABASE_URL;delete process.env.ROOM_KEY;delete process.env.ROOM_PREVIEW_KEY;delete process.env.VERCEL;
  const dir=process.env.DATA_DIR=fs.mkdtempSync(path.join(os.tmpdir(),'gta16-'));
  const real=Date.now;let clock=real();Date.now=()=>clock;
  t.after(()=>{Date.now=real;fs.rmSync(dir,{recursive:true,force:true})});
  const store=require('../server/stores').getStore();
  const {handle}=require('../server/core');
  const request=async(route,payload,expected=200)=>{
    const r=await handle(store,'POST',route,payload);
    assert.equal(r.status||200,expected,r.json?.error);
    return r.json;
  };
  const {code:room,token}=await request('room/create',{name:'Host'});
  const tokens=[token];
  for(let i=1;i<16;i++)tokens.push((await request('join',{room,name:'Guest '+i})).token);
  const act=async(i,type,data={},status)=>(await request('act',{room,token:tokens[i],action:{type,...data}},status)).view;
  const view=i=>request('view',{room,token:tokens[i],role:'player'});
  const pair=await request('tv/pair',{room});
  assert.equal((await view(1)).tvSecret,undefined);
  assert.equal((await view(0)).tvRequest,pair.pin);
  await act(1,'pairTV',{pin:pair.pin,allow:true},403);
  assert.ok((await request('tv/pair',{room,ticket:pair.ticket})).waiting);
  await act(0,'pairTV',{pin:pair.pin,allow:true});
  await request('tv/pair',{room,ticket:'wrong'},403);
  const {tvSecret}=await request('tv/pair',{room,ticket:pair.ticket});
  await request('tv/pair',{room,ticket:pair.ticket},403);
  const tv=()=>request('view',{room,tvSecret,role:'tv'});
  await act(0,'preset',{id:'gta'});
  const seen=new Set();
  for(let night=1;night<=2;night++){
    await act(0,'start',{startNow:true});
    for(let i=0;i<16;i++)await act(i,'profile',{interests:['six','gtaLife',i===0?'hockey':'six']});
    let v,turns=0;
    for(let j=0;j<200;j++){
      v=await tv();
      const L=v.live;
      if(v.flow.stage==='podium')break;
      if(L?.phase==='arm'){
        clock=L.goAt+250;
        await Promise.all(tokens.map((_,i)=>view(i)));
        await Promise.all(tokens.map((_,i)=>act(i,'game',{action:{type:'tap',ms:150+i*7}})));
        assert.equal((await tv()).live.result.ranking.length,16);
      }else if(L?.phase==='question'){
        turns++;
        clock=L.opensAt+50;
        assert.equal(v.teams.length,0);
        if(L.gameId==='g4'){
          assert.match(L.question.topic,/GTA landmarks|Growing up GTA/);
          assert.ok(!seen.has(L.question.q));
          seen.add(L.question.q);
        }
        await Promise.all(tokens.map((_,i)=>view(i)));
        await Promise.all(tokens.map((_,i)=>act(i,'game',{action:{type:'answer',gameId:L.gameId,index:L.qIndex,choice:i%L.question.options.length}})));
        const after=await tv();
        assert.equal(after.live.answered,16);
        assert.equal(after.live.phase,'reveal');
      }else clock=Math.max(clock+500,(v.nextDeadline||clock+500)+80);
    }
    assert.equal(v.flow.stage,'podium');
    assert.equal(v.players.length,16);
    const stats=(await store.listHistory(1)).rows[0];
    assert.equal(stats.cards,7);
    assert.equal(stats.repeats,0);
    assert.deepEqual(stats.packs.sort(),['gtaLife','six']);
    assert.equal(seen.size,7*night);
    assert.equal(turns,17);
    assert.equal((await view(0)).players[0].score,v.players[0].score);
    await act(0,'rematch');
  }
  await act(0,'setPacks',{ids:['six','music']});
  await act(0,'preset',{id:'crown'});
  const custom=await act(0,'setGames',{order:['g1','g3','g4']});
  assert.deepEqual(custom.flow.packs,['six','music']);
  await act(0,'start',{startNow:true});
  for(let i=0;i<16;i++)await act(i,'profile',{interests:[i%2?'six':'music']});
  for(let i=0;i<3;i++){
    const noMatch=await tv();
    assert.equal(noMatch.live.gen,'visual');
    assert.equal(noMatch.live.total,3);
    await act(0,'skip');await act(0,'skip');
  }
});
