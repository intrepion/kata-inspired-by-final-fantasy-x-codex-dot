import assert from 'node:assert/strict';
import {test} from 'vitest';
import {act,current,forcedSlot,fresh,startBattle,targets} from '../../src/engine';
test('title, checkpoint, settings, supplies, battle selection and reload',async()=>{
 const handlers=new Map(), docEvents=new Map(), m=new Map([['glasswake.v1','{incomplete']]), focused=[];
 let storageDenied=false, shown=0;
 class SilentAudio {state='suspended';resume(){} suspend(){}}
 Object.defineProperty(globalThis,'window',{configurable:true,value:{setInterval(){return 1;},clearInterval(){}}});
 globalThis.AudioContext=SilentAudio;
 const node=(command,attrs='')=>({dataset:{command,revision:attrs.match(/data-revision="([^"]*)"/)?.[1]},disabled:/\bdisabled\b/.test(attrs),focus(){document.activeElement=this;focused.push(command)},closest(){return this}});
 const buttons=()=>[...root.innerHTML.matchAll(/<button data-command="([^"]+)"([^>]*)>/g)].map(x=>node(x[1],x[2]));
 const root={innerHTML:'',addEventListener:(k,h)=>handlers.set(k,h),contains:()=>true,querySelectorAll:buttons,querySelector:()=>buttons().find(x=>!x.disabled)};
 const dialog={showModal(){shown++;},addEventListener(k,h){docEvents.set('dialog:'+k,h)},contains:()=>false,querySelectorAll:buttons};
 globalThis.document={activeElement:null,hidden:false,body:{classList:{toggle(){}}},querySelector(s){return s==='#app'?root:root.innerHTML.includes('id="modal"')?dialog:null},addEventListener:(k,h)=>docEvents.set(k,h)};
 globalThis.matchMedia=()=>({matches:false});
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>m.get(k),setItem:(k,v)=>{if(storageDenied)throw new Error('quota');m.set(k,v);}}});
 await import('../../src/main.ts');
 const click=(c,revision)=>{let el=buttons().find(x=>x.dataset.command===c);if(c==='home')el=node(c);assert.ok(el,c);if(revision!==undefined)el.dataset.revision=String(revision);handlers.get('click')({target:el,preventDefault(){}})};
 const key=(key,shiftKey=false)=>docEvents.get('keydown')({key,shiftKey,preventDefault(){}});
 assert.match(root.innerHTML,/could not be validated/);
 assert.match(root.innerHTML,/Begin journey/);
 click('music');assert.match(root.innerHTML,/Sound on/);
 document.hidden=true;docEvents.get('visibilitychange')();
 document.hidden=false;docEvents.get('visibilitychange')();
 click('music');assert.match(root.innerHTML,/Sound off/);
 click('begin');
 assert.match(root.innerHTML,/The Tidelock/);assert.equal(JSON.parse(m.get('glasswake.v1')).chapter,0);
 click('rest');assert.match(root.innerHTML,/lantern warms/);
 key('Escape');assert.match(root.innerHTML,/Paused/);key('Tab');key('Tab',true);assert.ok(focused.length>=2);
 click('motion');assert.match(root.innerHTML,/Reduced motion: on/);
 click('close');assert.doesNotMatch(root.innerHTML,/<h2>Paused/);
 click('shop');const old=JSON.parse(m.get('glasswake.v1'));click('buy:tonic');
 const after=JSON.parse(m.get('glasswake.v1'));assert.equal(after.items.tonic,old.items.tonic+1);assert.ok(after.coins<old.coins);
 storageDenied=true;click('buy:tonic');
 assert.deepEqual(JSON.parse(m.get('glasswake.v1')),after);
 click('close');assert.match(root.innerHTML,/Saving failed.*playable/);click('shop');
 assert.match(root.innerHTML,/20 <small>coins/);
 const seed=buttons().find(x=>x.dataset.command==='buy:seed');assert.equal(seed.disabled,true);
 click('buy:seed');assert.deepEqual(JSON.parse(m.get('glasswake.v1')),after);
 assert.match(root.innerHTML,/20 <small>coins/);
 storageDenied=false;
 click('close');click('grid');click('keeper:orin');assert.match(root.innerHTML,/data-command="keeper:orin" aria-pressed="true"/);click('close');
 click('fight');assert.match(root.innerHTML,/TURN ORDER/);click('action:attack');
 assert.ok(buttons().some(x=>x.dataset.command.startsWith('target:')));
 click('cancel');assert.ok(!buttons().some(x=>x.dataset.command.startsWith('target:')));
 click('action:attack');
 key('Escape');assert.ok(!buttons().some(x=>x.dataset.command.startsWith('target:')));
 assert.doesNotMatch(root.innerHTML,/<h2>Paused/);
 key('Escape');assert.match(root.innerHTML,/<h2>Paused/);
 let nativeCancelPrevented=false; docEvents.get('dialog:cancel')({preventDefault(){nativeCancelPrevented=true;}});
 assert.equal(nativeCancelPrevented,true);assert.doesNotMatch(root.innerHTML,/<h2>Paused/);
 click('home');assert.match(root.innerHTML,/Continue/);click('continue');assert.match(root.innerHTML,/The Tidelock/);
 click('home');click('begin');assert.match(root.innerHTML,/Start a new journey/);click('new-confirm');assert.equal(JSON.parse(m.get('glasswake.v1')).items.tonic,old.items.tonic);
 const load=()=>JSON.parse(m.get('glasswake.v1'));
 const command=(a,b)=>{
  const action='action:'+a.kind;
  const button=buttons().find(x=>x.dataset.command===action);
  assert.ok(button&&!button.disabled,action);
  click(action);
  if(a.target)click('target:'+a.target);
  assert.equal(Number(buttons().find(x=>x.dataset.command==='confirm').dataset.revision),b.revision);
  click('confirm');
  b=act(b,a,b.revision);
  let safe=0;
  while(b.outcome==='playing'&&!forcedSlot(b)&&!current(b).hero&&safe++<20)
   b=act(b,{kind:'enemy'},b.revision);
  return b;
 };
 click('fight');
 let lose=startBattle(load());
 click('action:guard');
 click('confirm',lose.revision-1);
 assert.match(root.innerHTML,/That turn has already resolved/);
 click('cancel');
 for(let i=0;i<300&&lose.outcome==='playing';i++){
  const fallen=forcedSlot(lose);
  const next=fallen?{kind:'swap',target:targets(lose,{kind:'swap'})[0].id}:{kind:'guard'};
  lose=command(next,lose);
 }
 assert.equal(lose.outcome,'lost');
 assert.match(root.innerHTML,/Even keepers stumble/);
 click('retry');
 assert.equal(load().chapter,0);
 for(let chapter=0;chapter<5;chapter++){
  if(chapter===1){
   click('grid');click('keeper:sable');click('node:edge');assert.match(root.innerHTML,/A new light joins/);
   assert.ok(load().nodes.includes('edge'));click('close');
  }
  click('fight');
  let b=startBattle(load());
  for(let i=0;i<300&&b.outcome==='playing';i++){
   const u=current(b),fallen=forcedSlot(b);
   const foes=b.units.filter(x=>!x.hero&&x.hp>0),injured=b.units.filter(x=>x.hero&&x.hp>0).sort((x,y)=>x.hp/x.maxHp-y.hp/y.maxHp)[0];
   let a;
   if(fallen)a={kind:'swap',target:targets(b,{kind:'swap'})[0].id};
   else if(b.lighthouse===100)a={kind:'lighthouse'};
   else if(u.charge===100)a={kind:'special'};
   else if(injured.hp/injured.maxHp<.45&&u.id==='orin'&&u.mp>=6)a={kind:'heal',target:injured.id};
   else if(injured.hp/injured.maxHp<.4&&b.items.tonic>0)a={kind:'tonic',target:injured.id};
   else if(u.id==='tavi'&&!b.active.includes('orin'))a={kind:'swap',target:'orin'};
   else if(u.id==='sable'&&u.mp>=5)a={kind:foes[0].weak,target:foes[0].id};
   else a={kind:'attack',target:foes[0].id};
   b=command(a,b);
  }
  assert.equal(b.outcome,'won',String(chapter));
  assert.equal(load().chapter,chapter+1);
  assert.match(root.innerHTML,/BEACON RESTORED/);
  click('victory');
 }
 assert.match(root.innerHTML,/THE END.*All five beacons restored/);
 click('home');assert.match(root.innerHTML,/journey complete/);
 click('continue');assert.match(root.innerHTML,/THE END/);
 assert.ok(shown>0);
});
