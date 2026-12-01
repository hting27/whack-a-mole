import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const html=readFileSync(process.argv[2]||new URL('../index.html',import.meta.url),'utf8');
let script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
new vm.Script(script);
class Element{
  constructor(){this.style={};this.dataset={};this.attributes={};this.children=[];this.value='';this.open=false;this.hidden=false;this.innerHTML='';this.textContent='';this.disabled=false;const classes=new Set();this.classList={add:(...xs)=>xs.forEach(x=>classes.add(x)),remove:(...xs)=>xs.forEach(x=>classes.delete(x)),toggle:(x,on)=>{const next=on??!classes.has(x);next?classes.add(x):classes.delete(x);return next},contains:x=>classes.has(x)};this.parts=new Map()}
  addEventListener(type,handler){this.listeners??={};(this.listeners[type]??=[]).push(handler)}fire(type,event={}){for(const handler of this.listeners?.[type]||[])handler(event)}setAttribute(k,v){this.attributes[k]=String(v)}append(...children){this.children.push(...children)}replaceChildren(...children){this.children=children}remove(){}focus(){}showModal(){this.open=true}close(){this.open=false}
  querySelector(selector){if(!this.parts.has(selector))this.parts.set(selector,new Element());return this.parts.get(selector)}
}
const elements=new Map();const get=id=>{if(!elements.has(id))elements.set(id,new Element());return elements.get(id)};
const modes=['normal','advanced'].map(difficulty=>{const b=new Element();b.dataset.difficulty=difficulty;return b});
const tabs=['normal','advanced'].map(rank=>{const b=new Element();b.dataset.rank=rank;return b});
const document={getElementById:get,createElement:()=>new Element(),body:new Element(),hidden:false,listeners:{},addEventListener(type,handler){(this.listeners[type]??=[]).push(handler)},fire(type,event={}){for(const handler of this.listeners[type]||[])handler(event)},querySelectorAll(selector){return selector==='[data-difficulty]'?modes:selector==='[data-rank]'?tabs:[]},querySelector(selector){return selector==='dialog[open]'?[...elements.values()].find(e=>e.open)||null:get(selector==='.board'?'board':selector)}};
const memory=new Map();const localStorage={getItem:key=>memory.get(key)??null,setItem:(key,value)=>memory.set(key,value),removeItem:key=>memory.delete(key)};
let clock=0,id=0;
const rafs=new Map(),intervals=new Set(),contexts=[];
class FakeAudioContext{
  constructor(){this.state='suspended';this.currentTime=0;this.destination={};this.suspends=0;this.resumes=0;contexts.push(this)}
  suspend(){this.suspends++;return Promise.resolve().then(()=>{this.state='suspended'})}
  resume(){this.resumes++;return Promise.resolve().then(()=>{this.state='running'})}
  createOscillator(){return {frequency:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){},start(){},stop(){}}}
  createGain(){return {gain:{setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){}}}
}
const sandbox={document,localStorage,window:{AudioContext:FakeAudioContext,addEventListener(){}},navigator:{},performance:{now:()=>clock},crypto:{randomUUID:()=>String(++id)},requestAnimationFrame:callback=>{const token=++id;rafs.set(token,callback);return token},cancelAnimationFrame:token=>rafs.delete(token),setTimeout:()=>++id,clearTimeout(){},setInterval:()=>{const token=++id;intervals.add(token);return token},clearInterval:token=>intervals.delete(token),matchMedia:()=>({matches:true})};
script=script.replace(/\}\)\(\);\s*$/,'globalThis.game={state,slots,startGame,begin,tick,hit,finish,scoreHit,multiplierFor,chooseCharacter,paceAt,validName,cleanName,readRanks,pauseGame,resumeGame,quitRound,syncAudioState};})();');
vm.runInNewContext(script,sandbox);
const game=sandbox.game,{state,slots}=game;
assert.deepEqual([0,4,5,9,10,14,15,19,20,100].map(game.multiplierFor),[1,1,2,2,3,3,4,4,5,5]);
assert.equal(game.validName('   '),false);assert.equal(game.validName('測試玩家'),true);assert.equal(game.validName('a'.repeat(13)),false);assert.equal(game.cleanName('  玩家\n '),'玩家');
for(let i=0;i<500;i++)assert.equal(game.chooseCharacter('normal',()=>i/500).forbidden,false,'general play must never spawn a forbidden hamster');
assert.equal(game.chooseCharacter('advanced',()=>0).forbidden,true);
assert.equal(game.chooseCharacter('normal',()=>0).gold,true);
get('playerName').value='   ';get('setupForm').fire('submit',{preventDefault(){},submitter:modes[1]});assert.equal(state.phase,'idle');assert.equal(get('nameError').hidden,false);assert.equal(state.playerName,'');
get('playerName').value='  開局姓名  ';get('setupForm').fire('submit',{preventDefault(){},submitter:modes[1]});assert.equal(state.playerName,'開局姓名');assert.equal(state.difficulty,'advanced');assert.equal(get('modeDialog').open,false);assert.equal(get('advancedRulesDialog').open,true);assert.equal(state.phase,'idle');get('rulesBack').fire('click');assert.equal(get('modeDialog').open,true);assert.equal(get('advancedRulesDialog').open,false);
get('setupForm').fire('submit',{preventDefault(){},submitter:modes[0]});assert.equal(state.difficulty,'normal');assert.equal(state.phase,'countdown');assert.equal(get('advancedRulesDialog').open,false,'normal setup skips the NO guide');state.phase='idle';
for(let p=0;p<=1;p+=.01){assert.deepEqual(JSON.parse(JSON.stringify(game.paceAt('normal',p))),JSON.parse(JSON.stringify(game.paceAt('advanced',p))));assert.equal(game.paceAt('normal',p).spawnInterval,300-140*p);assert.equal(game.paceAt('normal',p).visibleDuration,740-300*p);assert.equal(game.paceAt('normal',p).spawnJitter,70);assert.equal(game.paceAt('normal',p).visibleJitter,120);if(p>0)for(const mode of ['normal','advanced'])assert(game.paceAt(mode,p).spawnInterval<game.paceAt(mode,p-.01).spawnInterval)}
state.phase='idle';state.playerName='';game.startGame();assert.equal(state.phase,'idle');assert.equal(get('modeDialog').open,true,'empty player name cannot start a round');
get('modeDialog').close();state.difficulty='advanced';state.playerName='測試玩家';state.rulesConfirmed=false;game.startGame();assert.equal(state.phase,'idle');assert.equal(get('advancedRulesDialog').open,true,'advanced guide must precede countdown');
get('advancedRulesDialog').close();state.rulesConfirmed=true;game.startGame();assert.equal(state.phase,'countdown');game.begin();assert.equal(state.phase,'playing');assert.equal(state.end-clock,30000);
function target(options={}){for(const s of slots){s.active=false;s.hitUntil=0}Object.assign(slots[0],{active:true,expiry:clock+1000,hitUntil:0,gold:false,forbidden:false},options)}
clock=10;state.nextSpawn=Infinity;state.score=80;state.combo=9;state.hits=3;target({forbidden:true});game.hit(0);assert.equal(state.score,70);assert.equal(state.combo,0);assert.equal(state.hits,3);assert.equal(state.wrongHits,1);game.hit(0);assert.equal(state.score,70,'duplicate input on the same hamster must not deduct twice');
clock=400;state.score=0;state.combo=4;target();game.hit(0);assert.equal(state.score,20);assert.equal(state.combo,5);
clock=800;state.score=0;state.combo=9;target({gold:true});game.hit(0);assert.equal(state.score,90);assert.equal(state.combo,10);
clock=1200;state.score=0;state.combo=19;target();game.hit(0);assert.equal(state.score,50);assert.equal(state.combo,20);
clock=1600;state.score=0;state.combo=30;target({forbidden:true});game.hit(0);assert.equal(state.score,-10,'NO penalty is fixed at ten, independent of combo');assert.equal(state.combo,0);
clock=2000;state.score=100;state.combo=7;target({forbidden:true,expiry:1999});game.tick(clock);assert.equal(state.combo,7,'letting a NO hamster escape must preserve the combo');assert.equal(state.score,100);
clock=2200;target({forbidden:false,expiry:2199});game.tick(clock);assert.equal(state.combo,0,'missing an OK hamster must reset combo');
state.score=-10;state.playerName='開局玩家';state.phase='playing';game.finish();let saved=JSON.parse(memory.get('mole-meadow-ranks-v3'));assert.equal(saved.length,1);assert.equal(saved[0].name,'開局玩家');assert.equal(saved[0].score,-10);assert.equal(saved[0].difficulty,'advanced');game.finish();assert.equal(JSON.parse(memory.get('mole-meadow-ranks-v3')).length,1);assert.equal(game.readRanks().length,1,'negative advanced scores must survive reload');
console.log('Passed: required pre-game name, advanced guide gate, general mode excludes NO, combo tiers and golden multipliers, fixed NO penalty, duplicate-hit protection, safe NO expiry, OK-miss reset, automatic named score saving and negative-score persistence.');

// Reproduce pausing longer than an entire round, then resume the same targets.
clock=10000;state.phase='idle';state.playerName='暫停玩家';state.difficulty='normal';state.saved=false;game.startGame();game.begin();await game.syncAudioState();
state.nextSpawn=10500;state.score=180;state.combo=10;state.bestCombo=10;
for(const s of slots){s.active=false;s.hitUntil=0}
Object.assign(slots[0],{active:true,forbidden:false,gold:false,expiry:10800});slots[1].hitUntil=10400;
let pauses=0,plays=0;
const animation={playState:'running',pause(){pauses++;this.playState='paused'},play(){plays++;this.playState='running'}};
get('.arcade').getAnimations=()=>[animation];
clock=10100;const previous={start:state.start,end:state.end,nextSpawn:state.nextSpawn,expiry:slots[0].expiry,hitUntil:slots[1].hitUntil,remaining:state.end-clock,progress:(clock-state.start)/30000};
get('quitButton').fire('click');assert.equal(state.phase,'paused');assert.equal(get('pauseDialog').open,true);assert.equal(pauses,1);assert.equal(rafs.has(state.raf),false);assert.equal(intervals.size,0);await game.syncAudioState();assert.equal(contexts.at(-1).state,'suspended');
clock=70100;game.tick(clock);game.hit(0);assert.equal(state.phase,'paused');assert.equal(state.score,180);assert.equal(state.combo,10);assert.equal(state.end,previous.end);game.pauseGame();assert.equal(state.pausedAt,10100,'repeated pauses must not reset the frozen timestamp');
get('resumeGame').fire('click');assert.equal(state.phase,'playing');assert.equal(get('pauseDialog').open,false);assert.equal(state.end-clock,previous.remaining);assert.equal((clock-state.start)/30000,previous.progress);assert.equal(state.nextSpawn,previous.nextSpawn+60000);assert.equal(slots[0].expiry,previous.expiry+60000);assert.equal(slots[1].hitUntil,previous.hitUntil+60000);assert.equal(plays,1);assert.equal(intervals.size,1);await game.syncAudioState();assert.equal(contexts.at(-1).state,'running');
const loop=state.raf;game.resumeGame();assert.equal(state.raf,loop,'resume must not create duplicate render loops');assert.equal(intervals.size,1);
game.hit(0);assert.equal(state.score,210,'the original hamster must remain hittable with its combo multiplier after resume');assert.equal(state.combo,11);
clock+=50;game.pauseGame();clock+=2500;get('pauseClose').fire('click');assert.equal(state.phase,'playing');assert.equal(state.score,210);assert.equal(state.combo,11);
clock+=50;game.pauseGame();clock+=2500;let prevented=false;get('pauseDialog').fire('cancel',{preventDefault(){prevented=true}});assert.equal(prevented,true);assert.equal(state.phase,'playing');
clock+=10;document.hidden=true;document.fire('visibilitychange');assert.equal(state.phase,'paused');const backgroundRemaining=state.end-clock;clock+=90000;document.hidden=false;document.fire('visibilitychange');assert.equal(state.phase,'paused','returning to the tab must wait for explicit Continue');game.resumeGame();assert.equal(state.end-clock,backgroundRemaining);assert.equal(state.phase,'playing');
clock+=10;game.pauseGame();game.resumeGame();game.pauseGame();await game.syncAudioState();assert.equal(contexts.at(-1).state,'suspended','rapid pause/resume/pause must end with muted audio');game.resumeGame();await game.syncAudioState();assert.equal(contexts.at(-1).state,'running');
clock+=10;game.pauseGame();const beforeQuit=memory.get('mole-meadow-ranks-v3');get('confirmQuit').fire('click');assert.equal(state.phase,'idle');assert.equal(get('pauseDialog').open,false);assert.equal(memory.get('mole-meadow-ranks-v3'),beforeQuit,'quitting a paused round must not submit a score');assert(slots.every(s=>!s.active));assert.equal(intervals.size,0);
document.hidden=true;state.phase='idle';state.playerName='背景開局';game.startGame();game.begin();assert.equal(state.phase,'paused','a countdown ending in a hidden tab must freeze before gameplay');clock+=60000;document.hidden=false;game.resumeGame();assert.equal(state.end-clock,30000);game.quitRound();
clock+=100;state.phase='idle';game.startGame();game.begin();clock=state.end+1;game.pauseGame();assert.equal(state.phase,'finished','an already expired round must settle rather than open a stale pause modal');assert.equal(get('pauseDialog').open,false);
console.log('Passed: exact expert speed for both modes; frozen clock/targets/score/combos/music/animation; deadline shifting; repeat pause/resume; X/Escape; background pause; countdown safety; rapid audio transitions; paused quit and timeout edge cases.');
