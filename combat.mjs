import {phases,plan,fresh,change,rate} from './engine.mjs';
const ID='ea5e-combat', flag=(o,k)=>o?.flags?.[ID]?.[k], set=k=>game.settings.get(ID,k);
const C=()=>game.combat, state=c=>flag(c,'board')?.[0], uid=()=>game.user.id, gm=()=>game.user.isGM;
const leader=()=>game.users.activeGM?.id===uid(), key=()=>foundry.utils.randomID();
const clamp=(v,max=99)=>Math.max(0,Math.min(max,Math.floor(+v||0)));
const list=c=>c?.combatants?.contents||[], warn=m=>ui.notifications.warn('EA5E · '+m);
const esc=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const owner=(t,u=game.user)=>!!u&&(u.isGM||(!t?.hidden&&t?.actor?.testUserPermission(u,'OWNER')));
const visible=t=>gm()||(!t.hidden&&t.visible!==false);
const player=t=>game.users.contents.find(u=>!u.isGM&&u.active&&owner(t,u));
const storage=(b,id)=>[ID,game.world.id,uid(),b.id,id].join('.');
function conf(t){
 const a=t.actor,s=a?.system, f=flag(t,'options')||{};
 const attacks=Math.max(1,...Array.from(a?.items||[]).filter(i=>/extra-attack|^extra attack/i.test(i.system?.identifier||i.name)).map(i=>+(i.name.match(/\d+/)?.[0]||1)+1),a?.classes?.fighter?.system?.levels>=20?4:a?.classes?.fighter?.system?.levels>=11?3:1);
 return {enemy:t.token?.disposition===-1||(!a?.hasPlayerOwner&&t.token?.disposition==null),speed:+s?.attributes?.movement?.walk||30,legend:+s?.resources?.legact?.max||0,attacks,multi:2,actions:0,rapid:false,parent:'',rank:+s?.abilities?.dex?.value||10,auto:true,...f};
}
function available(t){return !flag(t.actor,'accelerated')&&!flag(t,'accelerated')}
function targets(c){return list(c).filter(t=>!conf(t).parent||!c.combatants.get(conf(t).parent))}
function prep(c,round,previous={}){
 return {id:key(),round,phase:-1,rows:{},locks:{},votes:{},previous,locked:false};
}
let queue=Promise.resolve();
function process(c,msg,user){
 queue=queue.then(()=>handle(c,msg,user)).catch(e=>{console.error(ID,e);warn(e.message)});return queue;
}
async function send(k,id='',v=null){
 const c=C();if(!c)return;
 const b=state(c), msg={k,id,v,combat:c.id,round:b?.id,phase:b?.phase,nonce:key()};
 if(leader())return process(c,msg,game.user);
 if(!game.users.activeGM)return warn('An active GM is required.');
 return game.user.setFlag(ID,'request',[msg]);
}
function pick(b,id){return localStorage.getItem(storage(b,id))||b.previous[id]||'F'}
function choose(b,t,x){localStorage.setItem(storage(b,t.id),x);draw()}
const released=new Set();
function release(){
 const c=C(),b=state(c);if(!b?.locked||b.phase!==-1)return;
 const data={};
 for(const t of targets(c))if(b.locks[t.id]===uid()&&!b.votes[t.id]&&!released.has(b.id+t.id)){
   data[t.id]=pick(b,t.id);released.add(b.id+t.id);
 }
 if(Object.keys(data).length)send('reveal','',data);
}
async function handle(c,m,u){
 if(!leader()||!u||!c||c!==C()||m.combat!==c.id)return;
 const {k,id,v}=m,t=id?c.combatants.get(id):null, admin=u.isGM;
 let b=structuredClone(state(c));
 if(b?.id!==m.round||b?.phase!==m.phase)return;
 const save=()=>c.update({['flags.'+ID+'.board']:[b]});
 if(k==='prepare'&&admin){
  if(b&&b.phase!==5)return;
  b=prep(c,Math.max(1,c.round+(b?1:0)),b?.previous);return save();
 }
 if(!b)return;
 if(k==='stop'&&admin)return c.unsetFlag(ID,'board');
 if(k==='config'&&admin&&t){
  if(v.parent&&(!c.combatants.get(v.parent)||v.parent===id||conf(c.combatants.get(v.parent)).parent||list(c).some(x=>conf(x).parent===id)))throw Error('Use a top-level parent and one level of companions.');
  const relink=conf(t).parent!==v.parent||conf(t).enemy!==v.enemy;await t.setFlag(ID,'options',v);if(b.phase===-1&&relink){b=prep(c,b.round,b.previous);return save()}return;
 }
 if(k==='resetFree'&&admin&&t){await (t.actor||t).unsetFlag(ID,'accelerated');return}
 if(k==='join'&&admin&&t&&b.phase>=0&&b.phase<5&&!b.rows[id]){
  const f=conf(t);b.rows[id]=fresh({phase:b.phase,max:f.actions||(b.phase>=3?3:b.phase===0?1:2)},null,f);return save();
 }
 if(b.phase===-1){
  const voters=targets(c);
  if(k==='lock'&&!b.locked&&t&&owner(t,u)&&!c.combatants.get(conf(t).parent))b.locks[id]=u.id;
  else if(k==='gmLock'&&admin&&!b.locked){
   b.gm=u.id;for(const x of voters)if(!player(x))b.locks[x.id]=u.id;
  }else if(k==='reveal'&&b.locked){
   for(const x of voters)if(b.locks[x.id]===u.id&&['F','S','A','P'].includes(v?.[x.id]))b.votes[x.id]=v[x.id];
  }else if(k==='force'&&admin){
   for(const x of voters)b.votes[x.id]??=pick(b,x.id);
   b.gm=u.id;
  }else if(k==='reset'&&admin){b=prep(c,b.round,b.previous);return save()}
  else return;
  b.locked=!!b.gm&&voters.every(x=>b.locks[x.id]);
  if(!voters.length||!voters.every(x=>b.votes[x.id]))return save();
  b.previous={...b.votes};const updates=[];
  for(const x of [...voters,...list(c).filter(y=>!voters.includes(y))]){
   const f=conf(x),parent=b.rows[f.parent],choice=b.votes[x.id]||'F';
   const p=parent?{phase:parent.phase,max:f.actions||(parent.phase>=3?3:2)}:plan(choice,f,!available(x));
   if(p.free)await (x.actor||x).setFlag(ID,'accelerated',true);
   const prev=flag(c,'previousRows')?.[x.id];
   b.rows[x.id]=fresh(p,prev,f);
   updates.push({_id:x.id,initiative:(6-p.phase)*1000+clamp(f.rank,999)});
  }
  await c.updateEmbeddedDocuments('Combatant',updates);
  b.phase=Math.min(...Object.values(b.rows).map(r=>r.phase));
  return c.update({round:b.round,turn:0,['flags.'+ID+'.board']:[b]});
 }
 const events=[];
 function apply(x,op,val){
  const r=b.rows[x.id];if(!r)return;
  const n=change(r,op,val,conf(x),set('movement'));
  if(r.state==='ready'&&n.state!=='ready')events.push(['Start',x]);
  if(n.state==='done'&&r.state!=='done')events.push(['End',x]);
  b.rows[x.id]=n;
 }
 if(k==='next'&&admin&&b.phase<5){
  for(const x of list(c))if(b.rows[x.id]?.phase===b.phase)apply(x,'finish');
  b.phase=Math.min(5,...list(c).map(x=>b.rows[x.id]?.phase).filter(p=>p>b.phase));
 }else if(k==='back'&&admin){
  const p=Math.max(-1,...list(c).map(x=>b.rows[x.id]?.phase).filter(p=>p<b.phase));
  if(p<0)return;b.phase=p;
 }else if(t&&owner(t,u)&&b.rows[id]){
  const r=b.rows[id];
  if(!['reaction','legend','restoreLeg','refund','undo'].includes(k)&&r.phase!==b.phase)return;
  if(k==='reopen'&&r.state!=='done')return;
  if(r.state==='ready'&&!['reaction','legend','restoreLeg','refund','undo'].includes(k)){
    if(set('follow')){const i=c.turns.findIndex(x=>x.id===id);if(i>=0&&i!==c.turn)await c.update({turn:i})}
  }
  apply(t,k,v);
 }else return;
 const update={['flags.'+ID+'.board']:[b]};
 if(b.phase===5)update['flags.'+ID+'.previousRows']=Object.fromEntries(Object.entries(b.rows).map(([i,r])=>[i,{reaction:r.reaction,leg:r.leg}]));
 await c.update(update);
 for(const [ev,x] of events)Hooks.callAll('ea5eCombat'+ev,c,x);
}
const btn=(k,label,title='',v='',cls='')=>`<button type="button" class="${cls}" data-op="${k}" data-v="${esc(v)}" title="${esc(title||label)}">${label}</button>`;
const icon=(k,i,title)=>btn(k,'<i class="fa-solid fa-'+i+'"></i>',title);
const openRows=new Set(),configs=new Set(),native=new WeakSet(),mounts=new Set();
function edit(t){
 const f=conf(t);
 return '<div class="ec-edit">'+Object.entries({rank:'Order (high first)',speed:'Speed',attacks:'Attacks per first Attack',multi:'Multiattack rolls',legend:'Legendary max',actions:'Fixed actions (0 = phase)'}).map(([k,l])=>`<label>${l}<input name="${k}" type="number" min="0" value="${f[k]}"></label>`).join('')+
 Object.entries({enemy:'Enemy phase',rapid:'Rapid Response',auto:'Track activity use'}).map(([k,l])=>`<label>${l}<input type="checkbox" name="${k}" ${f[k]?'checked':''}></label>`).join('')+
 '<label>Link to<select name="parent"><option value="">Independent</option>'+list(C()).filter(x=>x!==t&&!conf(x).parent).map(x=>`<option value="${x.id}" ${f.parent===x.id?'selected':''}>${esc(x.name)}</option>`).join('')+'</select></label>'+btn('save','Save settings')+btn('resetFree','Restore free acceleration')+'</div>';
}
function votes(t,b){
 const f=conf(t),id=t.id,own=owner(t),locked=b.locks[id],x=pick(b,id);
 if(C().combatants.get(f.parent))return '<small>Linked</small>';
 if(!own||locked||gm()&&player(t))return '<small>'+ (locked?'✓ Locked':'Choosing…')+'</small>';
 const free=f.rapid||available(t);
 const selected=x==='A'&&!free?'P':x==='P'&&f.rapid?'A':x;
 const options={F:'Fast',S:'Slow'};
 if(f.enemy&&free)options.A=f.rapid?'Rapid Response':'Free acceleration';
 if(f.enemy&&!f.rapid)options.P='Paid acceleration · spend one action';
 return Object.entries(options).map(([v,title])=>btn('vote',v,title,v,selected===v?'chosen':'')).join('');
}
function row(t,b){
 const id=t.id,r=b?.rows[id],f=conf(t),own=owner(t),now=r&&r.phase===b.phase,planning=b.phase===-1;
 const can=own&&now&&r.state!=='done';
 const gear=gm()?icon('edit','sliders','Combatant settings'):'';
 const pip=(op,l,title)=>own?btn(op,l,title):'<small>'+l+'</small>';
 const img=t.token?.texture?.src||t.actor?.img||'icons/svg/mystery-man.svg';
 const sub=C().combatants.get(f.parent)&&visible(C().combatants.get(f.parent));
 let s=`<div class="ec-row ${sub?'linked':''} ${now?r.state:''}" data-id="${id}"><div class="ec-line"><img data-op="focus" src="${esc(img)}"><strong data-op="expand" title="${esc(t.name)}">${t.hidden?'◌ ':''}${t.defeated?'† ':''}${esc(t.name)}${now&&r.state==='done'?' ✓':''}</strong>`;
 if(planning)s+=votes(t,b)+gear;
 else if(!r)s+=gm()?btn('join','Join','Join current group')+gear:'';
 else{
  const count=r.left+'/'+r.max;
  const step=(k,l,title,enabled)=>'<button type="button" data-op="'+k+'" title="'+title+'"'+(enabled?'':' disabled')+'>'+l+'</button>';
  s+=(own?'<span class="ec-count">'+step('spend','−','Spend one action',can&&r.left>0)+'<span data-op="count" title="Actions remaining · right-click to refund">'+count+'</span>'+step('refund','+','Refund one action',r.left<r.max)+'</span>':count)+pip('reaction',r.reaction?'R':'–','Toggle reaction');
  if(f.legend)s+=pip('legend','L'+r.leg,'Spend legendary · right-click to restore');
  if(can)s+=r.state==='ready'?icon('begin','play','Begin turn'):icon('finish','check','Finish turn');
  if(now&&own&&r.state==='done')s+=icon('reopen','rotate-left','Reopen without refresh');
 }
 s+='</div>';
 if(r){
  s+=`<div class="ec-meta" data-op="expand">${r.state} · ${+r.move.toFixed(1)}/${r.limit||f.speed} ${r.move>r.limit&&set('movement')!=='manual'?'Over':r.bought===2?'Dash':r.bought?'Move':'dist.'}${r.remain?' · '+r.remain+' follow-up · Damage '+rate(r.hits-1)+'%':r.hits?' · Next damage '+rate(r.hits)+'%':''}${r.haste?' · Haste':''}</div>`;
  if(openRows.has(id)){
   s+='<div class="ec-detail">'+r.log.map(l=>'<div>'+esc(l)+'</div>').join('');
   if(own)s+='<div class="ec-controls">'+(can?Object.entries({spend:'Action',attack:'Attack',cantrip:'Cantrip',multi:'Multiattack',clearMove:'Reset distance',endSeq:'End sequence',buy:r.bought?'Dash':'Move',surge:'Surge',haste:'Toggle Haste',useHaste:'Use Haste'}).map(([k,l])=>btn(k,l)).join(''):'')+btn('refund','+ Action')+btn('undo','Undo last')+btn('undoMove','Undo step')+btn('undoAll','Undo move')+gear+'</div>';
   s+='</div>';
  }
 }
 if(configs.has(id)&&gm())s+=edit(t);
 return s+'</div>';
}
function render(root){
 const c=C(),b=state(c),scroll=root.querySelector('.ec-body')?.scrollTop||0;
 if(!c||!b){root.innerHTML='';return}
 if(root.contains?.(document.activeElement)&&document.activeElement?.matches?.('input,select'))return;
 const ts=list(c).filter(visible).sort((x,y)=>conf(y).rank-conf(x).rank);
 function group(items){
  const roots=items.filter(t=>!items.some(x=>x.id===conf(t).parent));
  return roots.map(t=>row(t,b)+items.filter(x=>conf(x).parent===t.id).map(x=>row(x,b)).join('')).join('');
 }
 let body='',foot='';
 if(b.phase===-1){
  body='<p>F · Fast &nbsp; S · Slow &nbsp; A · Free &nbsp; P · Paid</p>';
  if(gm())body+='<div class="ec-controls">'+['F','S','Previous'].map(x=>btn('batch',x==='Previous'?x:'All '+x,'NPCs only',x)).join('')+'</div>';
  body+=group(ts);
  if(gm())foot=(b.gm?'GM locked':btn('gmLock','Lock NPCs','','','chosen'))+btn('reset','Reset')+btn('force','Override','Start with defaults for missing votes');
  else foot='Choose to lock in · hidden until reveal';
  if(b.locked)foot+=' · Revealing…';
 }else{
  phases.forEach((label,i)=>{
   const items=ts.filter(t=>b.rows[t.id]?.phase===i);
   if(items.length)body+=`<h4 class="${i===b.phase?'current':''}">${label}<span>${items.length}</span></h4>`+group(items)
  });
  const extra=ts.filter(t=>!b.rows[t.id]);if(extra.length)body+='<h4>Reinforcements</h4>'+group(extra);
  body+='<h4 class="'+(b.phase===5?'current':'')+'">End of round</h4>';
  if(b.phase===5)body+='<p>Resolve remaining saves and round effects. Check lair events before the next group acts.</p>';
  if(gm())foot=icon('back','backward-step','Previous group · no rollback')+btn(b.phase===5?'prepare':'next',b.phase===5?'Declare round '+(b.round+1):'Next phase','','','chosen');
 }
 if(gm())foot+=btn('endCombat','End Combat','End this encounter in Foundry',c.id);
 root.innerHTML=`<header><b>Round ${b.round}</b>${btn('pause',bypass?'Paused':'Auto','Toggle local movement and activity detection','',bypass?'chosen':'')}${icon('pop','up-right-from-square','Float tracker')}${btn('native','Native','Foundry controls')}</header><div class="ec-label">${phases[b.phase]??(b.phase<0?'Declarations':'Round complete')}</div><div class="ec-body">${body}</div><footer>${foot}</footer>`;
 root.querySelector('.ec-body').scrollTop=scroll;
 game.eaTheme?.paint(root);
}
function draw(){
 for(const root of mounts){if(!root.isConnected){mounts.delete(root);continue}
 if(root.dataset.float)render(root);else mount(root.parentElement)}
}
let combatVisible;
Hooks.on('changeSidebarTab',app=>{
 combatVisible=app===ui.combat||app.tabName==='combat';
 draw();
});
const detached=new WeakSet();
function mount(host){
 if(!host)return;
 let root=host.querySelector(':scope > .ec-root');
 if(!root){root=make();host.prepend(root)}
 mounts.add(root);
 const c=C(),b=state(c);
 const away=!detached.has(host)&&combatVisible===false;
 root.classList.toggle('ec-away',away);
 const active=!away&&!floating?.rendered&&b&&!native.has(host)&&set('sidebar')&&(!ui.combat?.viewed||ui.combat.viewed.id===c.id);
 host.classList.toggle('ec-replace',!!active);
 root.classList.toggle('ec-bar',!active);
 if(active)render(root);
 else root.innerHTML=!c?'':b?btn('show','EA5E · Round '+b.round)+icon('pop','up-right-from-square','Float tracker')+(gm()?btn('stop','Stop'):''):(gm()&&list(c).length?btn('prepare','Begin EA5E declarations'):'');
}
let timer;
function refresh(){clearTimeout(timer);timer=setTimeout(()=>{draw();release()},45)}
function make(){
 const el=document.createElement('div');el.className='ec-root';
 el.onclick=e=>{const a=e.target.closest('[data-op]');if(a){e.stopPropagation();act(el,a,a.dataset.op)}};
 el.oncontextmenu=e=>{const a=e.target.closest('[data-op]'),k=a?.dataset.op;if(['count','spend','legend'].includes(k)){e.preventDefault();e.stopPropagation();act(el,a,k==='legend'?'restoreLeg':'refund')}};
 return el;
}
let ending=false;
async function endEncounter(id){
 const c=C();
 if(!gm()||ending||!c||c.id!==id||!state(c))return;
 ending=true;
 try{
  await c.endCombat();
 }catch(err){
  warn(err.message);
 }finally{
  ending=false;
  refresh();
 }
}
function act(root,a,k){
 if(k==='endCombat')return endEncounter(a.dataset.v);
 const node=a.closest('[data-id]'),id=node?.dataset.id||'',t=C()?.combatants.get(id),b=state(C()),v=a.dataset.v;
 if(k==='count')return;
 if(k==='stop'&&!confirm('Stop EA5E tracking? Native initiative values will remain.'))return;
 if(k==='pause'){bypass=!bypass;return draw()}
 if(k==='undo'&&b?.rows[id]?.undo.at(-1)?.op==='move')return undoMovement(t,false);
 if(k==='pop')return popup();
 if(k==='native'){if(root.dataset.float)return floating.close();native.add(root.parentElement);return draw()}
 if(k==='show'){if(floating?.rendered){floating.bringToFront();return}if(!set('sidebar'))return popup();native.delete(root.parentElement);return draw()}
 if(k==='expand'||k==='edit'){const s=k==='edit'?configs:openRows;s.has(id)?s.delete(id):s.add(id);return draw()}
 if(k==='focus'){const tok=t.token?.object;if(tok?.visible){if(owner(t))tok.control();canvas.animatePan(tok.center)}return}
 if(k==='batch'){for(const x of targets(C()))if(!player(x)&&!b.locks[x.id])localStorage.setItem(storage(b,x.id),v==='Previous'?b.previous[x.id]||'F':v);return draw()}
 if(k==='vote'){choose(b,t,v);if(!gm())send('lock',id);return}
 if(k==='save'){
  const f={};for(const i of node.querySelectorAll('[name]'))f[i.name]=i.type==='checkbox'?i.checked:i.type==='number'?clamp(i.value,999):i.value;
  f.attacks||=1;f.speed||=1;configs.delete(id);return send('config',id,f)
 }
 if(k==='force'&&!confirm('Reveal now using local defaults for all missing choices, including locked players who have not revealed?'))return;
 if(['undoMove','undoAll'].includes(k))return undoMovement(t,k==='undoAll');
 return send(k,id)
}
let floating;
Hooks.on('deleteCombat',()=>{
 if(floating?.rendered&&!state(C()))floating.close();
});
function popup(){
 if(!state(C()))return warn('Start EA5E declarations in the Combat sidebar first.');
 if(!floating){
  class Panel extends foundry.applications.api.ApplicationV2{
   static DEFAULT_OPTIONS={id:'ea-combat-window',window:{title:'EA5E • Combat',resizable:true},position:{width:370,height:680}};
   async _renderHTML(){return make()}
   _replaceHTML(el,content){el.dataset.float='1';content.replaceChildren(el);mounts.add(el);render(el);setTimeout(draw,0)}
   async close(options){const result=await super.close(options);draw();return result}
  }
  floating=new Panel();
 }
 return floating.render({force:true})
}
function active(doc){
 const c=C(),b=state(c);if(!b||b.phase<0||b.phase>4)return;
 const t=list(c).find(x=>x.token?.uuid===doc?.uuid),r=b.rows[t?.id];
 if(t&&owner(t)&&r?.phase===b.phase&&r.state!=='done'&&conf(t).auto)return t;
}
// Animated tokens may still report the start point on the rendered document.
const positions=new Map(),rewinding=new Set();
const location=d=>({x:+d.x,y:+d.y,elevation:+(d.elevation??0)});
const stored=d=>location(d._source??d);
const same=(a,b)=>!!a&&!!b&&['x','y','elevation'].every(k=>Math.abs((a[k]??0)-(b[k]??0))<0.001);
function remember(){for(const x of list(C()))if(x.token&&!positions.has(x.token.uuid))positions.set(x.token.uuid,stored(x.token))}
async function undoMovement(t,all){
 const d=t.token,r=state(C()).rows[t.id],steps=r.steps;
 if(!steps?.length||!d||!d.isOwner)return warn('No recorded movement available for this token.');
 if(r.phase!==state(C()).phase)return warn('Return to this group before undoing movement.');
 if(!same(stored(d),steps.at(-1).to))return warn('Token has moved independently. Correct the counters manually.');
 const first=steps.at(all?0:-1);
 if(all&&steps.some((x,i)=>i&&!same(x.from,steps[i-1].to)))return warn('Separate movement detected. Undo the last step only.');
 if(rewinding.has(d.uuid))return;
 rewinding.add(d.uuid);
 try{
  await d.update(location(first.from),{eaUndo:true,animate:false});
  positions.set(d.uuid,stored(d));
  if(!same(stored(d),first.from))return warn('Move was blocked. Counters unchanged.');
  await send('rewind',t.id,{count:all?steps.length:1});
 }catch(e){warn(e.message)}finally{rewinding.delete(d.uuid)}
}
function moved(d,to,opt,user,origin){
 const from=positions.get(d.uuid)??origin;
 if(!from||same(from,to)){positions.set(d.uuid,to);return}
 positions.set(d.uuid,to);
 if((user?.id??user)!==uid()||opt?.eaUndo||rewinding.has(d.uuid)||bypass||!set('distance'))return;
 const t=active(d);if(!t||d.parent?.id!==canvas.scene?.id)return;
 const size=canvas.grid.size/2,points=[from,to].map(p=>({...p,x:p.x+size,y:p.y+size}));
 const distance=canvas.grid.measurePath(points).distance;
 if(distance>0)send('move',t.id,{from,to,distance:Math.round(distance*100)/100});
}
// Deduplicate updateToken + moveToken by actual persisted endpoint.
Hooks.on('updateToken',(d,ch,opt,user)=>{
 if(!('x'in ch||'y'in ch||'elevation'in ch))return;
 moved(d,location({...stored(d),...ch}),opt,user);
});
Hooks.on('moveToken',(d,m,opt,user)=>moved(d,stored(d),opt,user,m?.origin&&location(m.origin)));
let bypass=false;
Hooks.on('dnd5e.postUseActivity',(a,config,result)=>{
 if(!set('activity')||bypass||result===false||result?.canceled)return;
 const item=a.item,actor=a.actor||item?.actor;
 if(!actor||!item||!state(C()))return;
 const matches=list(C()).filter(x=>x.actor?.uuid===actor.uuid&&owner(x));
 const t=matches.length===1?matches[0]:matches.find(x=>x.token?.object?.controlled);
 if(!t||!conf(t).auto)return;
 const type=a.activation?.type||item.system?.activation?.type||item.system?.activities?.get?.(a.id)?.activation?.type;
 const r=state(C()).rows[t.id];if(!r)return;
 if(type?.startsWith('reaction'))return r.reaction&&send('reaction',t.id);
 if(type==='legendary')return send('legend',t.id);
 if(!active(t.token))return;
 const name=item.name;
 if(/^action surge\b/i.test(name))return send('surge',t.id);
 if(!['action','bonus'].includes(type))return;
 const k=item.type==='spell'?(item.system.level===0?'cantrip':'spend'):/^multiattack$/i.test(name)?'multi':a.type==='attack'&&type!=='bonus'?'attack':'spend';
 return send(k,t.id,{name})
});
Hooks.on('dnd5e.restCompleted',(actor,res)=>{
 if(actor.isOwner&&res?.longRest&&flag(actor,'accelerated'))actor.unsetFlag(ID,'accelerated')
});
Hooks.once('init',()=>{
 for(const [k,name] of Object.entries({sidebar:'Use EA5E sidebar during managed combat',activity:'Track dnd5e activity uses',distance:'Track token movement'}))
 game.settings.register(ID,k,{name,scope:k==='sidebar'?'client':'world',config:true,type:Boolean,default:true,onChange:refresh});
 game.settings.register(ID,'follow',{name:'Experimental · move native turn marker at each individual start (may trigger native turn effects early)',scope:'world',config:true,type:Boolean,default:false});
 game.settings.register(ID,'movement',{name:'Movement allowance',scope:'world',config:true,type:String,choices:{flex:'Flexible',continuous:'Continuous',manual:'Manual spending'},default:'flex'});
});
Hooks.on('renderCombatTracker',(app,html)=>{
 const host=html?.querySelector?.('.window-content')||html;
 if(!host?.prepend)return;
 if(app.isPopout)detached.add(host);
 else if(typeof app.active==='boolean')combatVisible=app.active;
 mount(host)
});
Hooks.on('updateUser',(u,delta,opts,by)=>{
 const m=delta.flags?.[ID]?.request?.[0];
 if(m&&by===u.id&&leader())process(C(),m,u);
 if(delta.flags?.ea5e)refresh();
});
for(const h of ['updateCombat','createCombat','deleteCombat','deleteCombatant','updateCombatant','updateActor','canvasReady','combatStart','userConnected'])Hooks.on(h,()=>{remember();refresh()});
Hooks.on('createCombatant',()=>{remember();refresh()});
Hooks.once('ready',()=>{
 game.eaCombat={undoMove:(id,all=false)=>undoMovement(C().combatants.get(id),all),open:popup,send,prepare:()=>send('prepare'),stop:()=>send('stop'),get:()=>structuredClone(state(C())),spendAction:(id,name)=>send('spend',id,{name}),refundAction:id=>send('refund',id),pause:(value=true)=>{bypass=value;draw()}};
 remember();ui.combat?.render(true);refresh()
});
