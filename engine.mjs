export const phases=['Accelerated','Fast · Players','Fast · Enemies','Slow · Players','Slow · Enemies'];
export function plan(choice,cfg={},used=false){
 const slow=choice==='S', npc=cfg.enemy, accel=npc&&['A','P'].includes(choice);
 const free=accel&&!cfg.rapid&&!used&&choice==='A';
 return {phase:accel?0:(slow?3:1)+(npc?1:0),max:cfg.actions||(slow?3:2),free,paid:accel&&!cfg.rapid&&!free};
}
export function fresh(p,prev,cfg){
 return {phase:p.phase,max:p.max,left:p.max-Number(p.paid),state:'ready',reaction:prev?.reaction??true,
 leg:prev?.leg??cfg.legend,haste:0,surge:0,remain:0,hits:0,move:0,bought:0,limit:0,
 log:p.phase===0?[p.free?'Free acceleration':p.paid?'Acceleration −1':'Rapid Response']:[],undo:[]};
}
export function change(prev,k,v,cfg,mode='flex'){
 const r=structuredClone(prev), log=m=>{r.log=[...r.log.slice(-14),m]};
 if(k==='rewind'){
  const count=v?.count;
  if(!r.steps?.length||![1,r.steps.length].includes(count))return prev;
  const first=r.steps.at(-count);
  r.steps.splice(-count,count);
  r.left=Math.min(r.max,r.left+r.bought-first.bought);
  Object.assign(r,{move:first.move,limit:first.limit,bought:first.bought,undo:[]});
  log('Movement corrected');return r;
 }
 if(k==='undo'){
  const last=r.undo.pop();if(!last)return prev;
  delete last.op;return {...last,state:r.state,undo:r.undo};
 }
 if(k==='finish'&&r.state==='done')return prev;
 if(k==='begin'&&r.state!=='ready')return prev;
 if(r.state==='ready'&& !['reaction','legend','refund','restoreLeg'].includes(k)){
  r.state='active';r.undo=[];r.reaction=true;r.leg=cfg.legend;
 }
 if(k==='begin')return r;
 if(k==='finish'){r.state='done';return r}
 if(k==='reopen'){r.state='active';return r}
 if(r.state==='done'&&!['reaction','legend','restoreLeg','refund'].includes(k))return prev;
 const {undo,...snapshot}=structuredClone(r);snapshot.op=k;
 const pay=()=>{if(r.left<1)throw Error('No ordinary actions remaining. Adjust the counter if needed.');r.left--};
 function buy(){
  if(r.bought>=2)throw Error('Move and Dash already spent. Use manual correction if needed.');
  pay();r.bought++;r.limit+=cfg.speed;log(r.bought===1?'Move −1':'Dash −1')
 }
 if(mode==='continuous'&&r.bought&&['attack','spend','cantrip','multi','useHaste'].includes(k)&&!(k==='attack'&&r.remain))r.limit=r.move;
 switch(k){
 case 'reaction':r.reaction=!r.reaction;log(r.reaction?'Reaction restored':'Reaction used');break;
 case 'legend': if(!r.leg)return prev;r.leg--;log('Legendary −1');break;
 case 'restoreLeg':r.leg=Math.min(cfg.legend,r.leg+1);break;
 case 'refund':r.left=Math.min(r.max,r.left+1);log('Action refunded');break;
 case 'surge':r.left++;r.max++;r.surge++;log('Action Surge +1');break;
 case 'clearMove':r.move=0;r.limit=0;r.bought=0;r.steps=[];log('Movement reset · counters unchanged');break;
 case 'haste':r.haste=1-r.haste;log(r.haste?'Haste available':'Haste cleared');break;
 case 'useHaste':if(!r.haste)return prev;r.haste=0;log('Haste spent');break;
 case 'endSeq':r.remain=0;log('Sequence closed');break;
 case 'multi':case 'attack':case 'cantrip':{
  if(k==='attack'&&r.remain){r.remain--;log('Follow-up · same rate');break}
  if(k==='multi'&&(r.multis||0)>r.surge)throw Error('Multiattack already used.');
  pay();r.hits++;r.remain=0;
  if(k==='multi'){r.multis=(r.multis||0)+1;r.remain=cfg.multi}
  if(k==='attack'){r.remain=r.attacked?0:cfg.attacks-1;r.attacked=true}
  log((v?.name||k)+' · '+rate(r.hits-1)+'%');break;
 }
 case 'spend':pay();log(v?.name||'Action −1');break;
 case 'buy':buy();break;
 case 'move':{
  if(!Number.isFinite(v?.distance)||v.distance<=0)return prev;
  (r.steps??=[]).push({from:v.from,to:v.to,limit:r.limit,move:r.move,bought:r.bought});
  if(mode!=='manual'){
   while(r.move+v.distance>r.limit+0.001&&r.left>0&&r.bought<2)buy();
   if(r.move+v.distance>r.limit+0.001)log('Over allowance · check movement');
  }
  r.move+=v.distance;log('Moved '+v.distance);break;
 }
 default:return prev;
 }
 r.undo=[...r.undo.slice(-19),snapshot];return r;
}
export const rate=n=>Math.max(25,100-25*n);
