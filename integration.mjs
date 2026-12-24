import assert from 'node:assert/strict';
globalThis.window=globalThis;
const classes=new Set();
const root={isConnected:true,dataset:{},classList:{toggle(k,v){if(v)classes.add(k);else classes.delete(k)}},querySelector(){return {scrollTop:0}}};
let mounted=false;
const host={classList:{toggle(k,v){if(v)classes.add(k);else classes.delete(k)}},prepend(){mounted=true},querySelector(q){return mounted&&q.includes('ec-root')?root:null}};
root.parentElement=host;
globalThis.document={querySelector:()=>host,createElement:()=>root};
const storage=new Map();globalThis.localStorage={setItem:(k,v)=>storage.set(k,v),getItem:k=>storage.get(k)};
 const callbacks={},emit=(k,...args)=>callbacks[k]?.forEach(fn=>fn(...args));
 window.Hooks={on:(k,f)=>(callbacks[k]??=[]).push(f),callAll:emit};Hooks.once=Hooks.on;
 const doc=x=>Object.assign(x,{flags:{},async setFlag(k,v,s){(this.flags[k]??={})[v]=s;emit('update'+x.type,this,{flags:{[k]:{[v]:s}}},{},this.id)},async unsetFlag(k,v){delete this.flags[k]?.[v]}});
 const gm=doc({id:'gm',isGM:true,active:true,type:'User'}),player=doc({id:'pc',active:true,type:'User'});
 const contents=['Elethor','Artemis','Bandit 1','Golem','Assassin','Erebilna'].map((name,i)=>doc({id:'id'+i,name,type:'Combatant',token:{uuid:name,x:0,y:0,disposition:i<2||i===5?1:-1},actor:doc({uuid:name,items:[],hasPlayerOwner:i===0,testUserPermission:u=>i===0&&u===player})}));
 const c=doc({id:'test',round:0,turns:contents,combatants:{contents,get:id=>contents.find(t=>t.id===id)},async update(ch){for(const [k,v]of Object.entries(ch))if(k.includes('.'))await this.setFlag(...k.split('.').slice(1),v);else this[k]=v;emit('updateCombat')},async updateEmbeddedDocuments(k,rows){this.turns=rows.sort((a,b)=>b.initiative-a.initiative).map(r=>this.combatants.get(r._id))}});
 const settings={};window.game={users:{activeGM:gm,contents:[gm,player]},world:{id:'mock'},combat:c,user:gm,settings:{register:(k,n,d)=>settings[n]=d.default,get:(k,n)=>settings[n]}};
 window.ui={notifications:{warn:console.warn},combat:{render(){emit('renderCombatTracker',this,document.querySelector('#combat'))}}};
 window.foundry={utils:{randomID:()=>crypto.randomUUID()}};
window.canvas={scene:{},grid:{size:100,measurePath:()=>({distance:15})}};
await import('./combat.mjs');
emit('init');emit('ready');
const wait=()=>new Promise(r=>setTimeout(r,170)), {send,get}=game.eaCombat;
await send('prepare');await wait();assert.match(root.innerHTML,/Lock NPCs/);
assert.match(root.innerHTML,/<footer>.*data-op="endCombat"[^>]*>End Combat<\/button><\/footer>/);
let calls=0;
c.endCombat=async()=>{calls++}; // Simulate closing the confirmation without ending.
function endClick(v=c.id){
 const button={dataset:{op:'endCombat',v}};
 root.onclick({target:{closest:()=>button},stopPropagation(){}});
}
endClick('other');assert.equal(calls,0);
game.user=player;game.eaCombat.pause(false);
assert.doesNotMatch(root.innerHTML,/data-op="endCombat"/);
endClick();assert.equal(calls,0);
game.user=gm;game.eaCombat.pause(false);
endClick();endClick();await wait();
assert.equal(calls,1);assert.equal(get().phase,-1);
await send('config','id5',{parent:'id0'});
function pick(id,v){localStorage.setItem(['ea5e-combat','mock','gm',get().id,id].join('.'),v)}
pick('id4','A');pick('id3','S');
async function remote(k,v){await player.setFlag('ea5e-combat','request',[{combat:'test',k,round:get().id,phase:get().phase,id:'id0',v}]);await wait()}
await remote('lock');assert.deepEqual(get().votes,{});
await send('gmLock');await wait();assert.equal(get().phase,-1);
await remote('reveal',{id0:'F'});
let b=get();assert.equal(b.phase,0);assert.equal(b.rows.id5.phase,1);assert.equal(b.rows.id3.phase,4);
await send('next');await send('begin','id1');await send('spend','id1');await remote('begin');
const t=c.combatants.get('id0');
emit('dnd5e.postUseActivity',{actor:t.actor,item:{name:'Bow',type:'weapon'},activation:{type:'action'},type:'attack'});
t.token.x=300;emit('updateToken',t.token,{x:300},{},'gm');await wait();assert.equal(get().rows.id0.left,0);
assert.match(root.innerHTML,/Erebilna/);
assert.doesNotMatch(root.innerHTML,/Next 100%/);
assert.match(root.innerHTML,/Next damage 75%/);
emit('changeSidebarTab',{tabName:'chat'});assert.ok(classes.has('ec-away'));assert.ok(!classes.has('ec-replace'));
emit('changeSidebarTab',ui.combat);assert.ok(!classes.has('ec-away'));assert.ok(classes.has('ec-replace'));
const d=t.token;
d._source={x:300,y:0,elevation:0};d.isOwner=true;
d.update=async (data,opt)=>{
 Object.assign(d._source,data);emit('updateToken',d,data,opt,'gm');emit('moveToken',d,{},opt,gm);return d
};
await d.update({x:600},{});await wait();
assert.equal(get().rows.id0.move,30);
await d.update({x:900},{});await wait();
assert.equal(get().rows.id0.move,45);
assert.equal(get().rows.id0.steps.length,3);
await game.eaCombat.undoMove('id0');assert.equal(d._source.x,600);
assert.equal(get().rows.id0.move,30);
await game.eaCombat.undoMove('id0',true);assert.equal(d._source.x,0);
assert.equal(get().rows.id0.left,1);assert.equal(get().rows.id0.hits,1);
await send('spend','id0');assert.equal(get().rows.id0.left,0);
await remote('refund');await remote('refund');assert.equal(get().rows.id0.left,2);
await remote('refund');assert.equal(get().rows.id0.left,2);
for(const x of [100,200,300,400]){d._source.x=x;emit('moveToken',d,{}, {},gm)}
await wait();assert.equal(get().rows.id0.move,60);assert.equal(get().rows.id0.left,0);
await game.eaCombat.undoMove('id0',true);assert.equal(get().rows.id0.left,2);
await send('next');await send('next');await send('next');assert.equal(get().phase,5);await wait();
assert.match(root.innerHTML,/data-op="endCombat"/);
endClick();await wait();assert.equal(calls,2);assert.equal(get().phase,5);
await send('prepare');assert.deepEqual(get().locks,{});
await wait();
const assassin=root.innerHTML.split('data-id="id4"')[1].split('</div>')[0];
assert.match(assassin,/data-v="P"/);assert.doesNotMatch(assassin,/data-v="A"/);
player.active=false;pick('id0','S');await send('gmLock');await wait();b=get();assert.equal(b.rows.id0.phase,3);assert.equal(b.rows.id4.left,1);
assert.match(root.innerHTML,/data-op="endCombat"/);
const pop={...root,dataset:{}};
document.createElement=()=>pop;
let closed=false;
foundry.applications={api:{ApplicationV2:class {
 async render(){this.rendered=true;this._replaceHTML(await this._renderHTML(),{replaceChildren(){}})}
 async close(){this.rendered=false;closed=true;pop.isConnected=false}
}}};
await game.eaCombat.open();
assert.match(pop.innerHTML,/data-op="endCombat"/);
c.endCombat=async()=>{calls++;game.combat=null;emit('deleteCombat',c)};
pop.onclick({target:{closest:()=>({dataset:{op:'endCombat',v:c.id}})},stopPropagation(){}});
await wait();
assert.equal(calls,3);assert.equal(closed,true);assert.equal(root.innerHTML,'');
console.log('Simulated integration passed');
