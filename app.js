'use strict';
/* Notes live on each phone (localStorage). ntfy.sh, a free relay that needs no
   account, only carries encrypted messages and forgets them after about 12h.
   Anything the other phone hasn't confirmed is sent again. */
const RELAY = 'https://ntfy.sh';
const KEY = 'love-notes-v1', MAX = 800, RESEND = 6*3600e3;
const PAPERS = ['#FFFFFF','#FFE7EB','#FFF0C2','#DDF0F5','#EBE3F8'];
const PROMPTS = ['My favorite thing about today was you, because…','I still think about the time we…','You looked so good when…','Thank you for…','Three things I love about you: ','Next date idea: ','I knew I loved you when…','Coupon! Good for one…','You make me laugh when…','When I get home I want to…'];
const $ = (s,r=document) => r.querySelector(s), $$ = (s,r=document) => [...r.querySelectorAll(s)];
const app = $('#app'), sheet = $('#sheet');
const esc = s => String(s??'').replace(/[&<>"']/g, c => '&#'+c.charCodeAt(0)+';');
const rid = () => b64(crypto.getRandomValues(new Uint8Array(9)));
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform==='MacIntel' && navigator.maxTouchPoints>1);
const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone===true;
const catNo = c => Number.isInteger(c) && c>=0 && c<FURS.length ? c : 0;
const cleanName = n => String(n||'').trim().slice(0,24) || 'My love';

let S = null, tab = 'all', freshId = null, installEvt = null, shown = 60;
let vault = null, saving = Promise.resolve(true);   // vault = {key,salt} while a passcode is on and unlocked
function put(text){ try{ localStorage.setItem(KEY,text); return true }catch{ toast('This phone is out of storage, so that wasn’t saved.'); return false } }
function save(){
  const text = JSON.stringify(S);
  if(!vault){ const ok=put(text); saving=Promise.resolve(ok); return ok }
  const v=vault; saving = saving.then(async()=>put(JSON.stringify({salt:v.salt, box:await seal(v.key,text)}))).catch(()=>false);
  return true;
}
async function readStore(){
  let o; try{ o=JSON.parse(localStorage.getItem(KEY)) }catch{} if(!o) return null;
  if(!o.box) return migrate(o);
  if(vault?.salt!==o.salt) return 'locked';
  return migrate(JSON.parse(await unseal(vault.key,o.box)));
}
function migrate(s){ if(!s.me.topic){ s.me.topic=newTopic(); s.me.ring=false; if(s.partner) s.partner.ring=null } return s }
const newTopic = () => 'lnping-'+b64(crypto.getRandomValues(new Uint8Array(18)));
let tt; function toast(m){ const t=$('#toast'); if(t.parentNode!==(sheet.open?sheet:document.body)) (sheet.open?sheet:document.body).append(t); t.textContent=m; requestAnimationFrame(()=>t.classList.add('on')); clearTimeout(tt); tt=setTimeout(()=>t.classList.remove('on'),3600) }

/* ---------- encryption ---------- */
const enc = new TextEncoder(), dec = new TextDecoder();
function b64(u){ let s=''; for(const x of u) s+=String.fromCharCode(x); return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'') }
function unb64(s){ return Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')), c=>c.charCodeAt(0)) }
const sha = async s => new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s)));
const hex = u => [...u].map(x=>x.toString(16).padStart(2,'0')).join('');
let K = null;
async function keys(s=S.secret){
  if(K?.s===s) return K;
  const k = {s, topic:'ln-'+hex(await sha('topic|'+s)).slice(0,40), key:await crypto.subtle.importKey('raw', await sha('key|'+s), 'AES-GCM', false, ['encrypt','decrypt'])};
  if(S?.secret===s) K=k;
  return k;
}
async function seal(key,text){ const iv=crypto.getRandomValues(new Uint8Array(12)), c=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},key,enc.encode(text))), u=new Uint8Array(12+c.length); u.set(iv); u.set(c,12); return b64(u) }
async function unseal(key,box){ const u=unb64(box); return dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:u.slice(0,12)},key,u.slice(12))) }
const lock = async (o,k) => 'L1.'+await seal(k.key,JSON.stringify(o));
async function unlock(t){ if(!t?.startsWith('L1.')) throw 0; return JSON.parse(await unseal((await keys()).key,t.slice(3))) }
async function fromPass(pass,salt){ // slow on purpose, so guessing is slow too
  const k=await crypto.subtle.importKey('raw',enc.encode(pass.normalize('NFKC')),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:unb64(salt),iterations:600000},k,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
const newSalt = () => b64(crypto.getRandomValues(new Uint8Array(16)));

/* The invite holds a one-time secret plus a public key. When it's used, the two
   phones agree on a fresh key that never appears in the invite or on the relay,
   so the invite is worthless from then on. */
const EC = {name:'ECDH',namedCurve:'P-256'};
async function pairKeys(){ const k=await crypto.subtle.generateKey(EC,true,['deriveBits']); return {priv:await crypto.subtle.exportKey('jwk',k.privateKey), pub:b64(new Uint8Array(await crypto.subtle.exportKey('raw',k.publicKey)))} }
async function agree(priv,theirPub,invite){
  const a=await crypto.subtle.importKey('jwk',priv,EC,false,['deriveBits']), b=await crypto.subtle.importKey('raw',unb64(theirPub),EC,false,[]);
  return b64(await sha('agree|'+b64(new Uint8Array(await crypto.subtle.deriveBits({name:'ECDH',public:b},a,256)))+'|'+invite));
}
const SIGNS=[...'🐱🌹🍓🌙⭐🍒🌈🍩🦋🌻🍕🎈🐝🍄🌵🐳🎀🍋🔔🧁🚲🎸🍉🐢⚡🌊🍪🐧🎁🔑🏡🥑'];
const matchCode = async () => [...await sha('check|'+S.secret)].slice(0,5).map(x=>SIGNS[x%32]).join(' ');

/* ---------- sending & receiving ---------- */
function queue(m, coalesce){
  if(coalesce) S.out = S.out.filter(o => o.c!==coalesce);
  S.out.push({m:{...m, mid:rid(), f:S.me.id}, c:coalesce, at:0}); save(); flush();
}
const post = (topic, body) => fetch(RELAY+(topic?'/'+topic:''), {method:'POST', body, referrerPolicy:'no-referrer'}).then(r=>{ if(!r.ok) throw r.status });
let flushing=false, holdUntil=0;
async function flush(){
  if(flushing || !S || !navigator.onLine || Date.now()<holdUntil) return;
  if(S.join && Date.now()-S.join.at>RESEND) await sendJoin();
  if(flushing || !S?.partner || S.inv || !navigator.onLine || Date.now()<holdUntil) return;
  flushing = true;
  try{
    let o;
    while(S && !S.inv && (o = S.out.find(o => Date.now()-o.at > RESEND))){
      const first = !o.at;
      const k = await keys();
      await post(k.topic, await lock(o.m,k));
      if(S?.secret!==k.s) continue;   // key changed meanwhile: send again with the new one
      const live = S.out.find(x=>x.m.mid===o.m.mid); if(live) live.at = Date.now();
      save();
      if(first && S.partner.ring && (o.m.t==='note'||o.m.t==='arrow')) ring(S.partner, o.m.t);
    }
  }catch{ holdUntil = Date.now()+20000 }
  flushing = false; if(S?.partner) paintStatus();
}
async function ring(p, t){
  const m = {topic:p.ring.t, title:t==='note'?'You have a love note':'You’ve been shot by Cupid', message:t==='note'?'Someone who adores you left it in your mailbox.':'Someone is thinking about you right now.', tags:[t==='note'?'love_letter':'cupid']};
  if(p.ring.m==='link') m.click = location.origin+location.pathname;
  post('', JSON.stringify(m)).catch(()=>{});
}
let ackIds=new Set(), ackT=null; const acked=new Map();
function ack(mid){ // confirm once per batch; a reconnect replays recent messages, so skip those just confirmed
  if(Date.now()-(acked.get(mid)||0) < 300000) return;
  ackIds.add(mid); ackT ??= setTimeout(sendAcks, 700);
}
async function sendAcks(){
  const ids=[...ackIds].slice(0,60);
  try{ const k=await keys(); await post(k.topic, await lock({t:'ack',f:S.me.id,ids},k)); for(const i of ids){ ackIds.delete(i); acked.set(i,Date.now()) } ackT = ackIds.size?setTimeout(sendAcks,300):null }
  catch{ ackT = S?setTimeout(sendAcks,25000):null }
}

async function sendJoin(){
  const j=S.join; j.at=Date.now();
  try{ const k=await keys(j.s); await post(k.topic, await lock({t:'join',f:S.me.id,k:j.pub,n:S.me.name,c:S.me.cat},k)) }catch{ j.at=0; holdUntil=Date.now()+20000 }
  save();
}
let es=null, esT, chain=Promise.resolve();
async function connect(){
  es?.close(); es=null; clearTimeout(esT);
  if(!S || document.hidden) return;
  const {topic} = await keys(); es?.close(); if(!S) return;
  const src = es = new EventSource(`${RELAY}/${topic}/sse?since=${S.last?Math.max(0,S.last-90):'all'}`);
  src.onmessage = e => { chain = chain.then(()=>receive(e.data)).catch(()=>{}) };
  src.onerror = () => { if(src.readyState===2 && es===src) esT=setTimeout(connect,20000) };
  holdUntil=0; flush();
}
async function receive(raw){
  let ev, m; try{ ev=JSON.parse(raw); m=await unlock(ev.message) }catch{ return }
  if(!S || !m || typeof m.f!=='string' || m.f===S.me.id) return;
  if(S.inv){ if(m.t==='join') await acceptJoin(m); return }
  if(m.f!==S.partner?.id) return;   // the mailbox is locked to the two of you
  if(ev.time) S.last = Math.max(S.last||0, ev.time);
  if(m.t==='ack'){ if(Array.isArray(m.ids)) S.out=S.out.filter(o=>!m.ids.includes(o.m.mid)); save(); paintStatus(); return }
  if(typeof m.mid!=='string') return;
  if(S.seen.includes(m.mid)){ ack(m.mid); return }
  let paint = true;
  if(m.t==='hello'){
    const isNew = !S.partner.met, g = m.r;
    S.partner = {id:m.f, name:cleanName(m.n), cat:catNo(m.c), ring:g && /^lnping-[\w-]{10,40}$/.test(g.t) ? {t:g.t,m:g.m==='link'?'link':'plain'} : null, met:true};
    delete S.join;
    if(typeof m.since==='string' && /^\d{4}-\d\d-\d\d$/.test(m.since)) S.since=m.since;
    if(isNew){ hello(); toast(`You and ${S.partner.name} are paired!`) }
  } else if(m.t==='note' && typeof m.id==='string'){
    if(!S.notes.some(n=>n.id===m.id)) S.notes.push({id:m.id, from:m.f, kind:'note', text:String(m.x||'').slice(0,MAX), cat:STICKERS.some(s=>s[0]===m.s)?m.s:'love', paper:PAPERS[m.p]?m.p:0, ts:Number(m.ts)||Date.now()});
  } else if(m.t==='arrow'){
    S.notes.push({id:m.mid, from:m.f, kind:'arrow', ts:Number(m.ts)||Date.now()});
    if(Date.now()-m.ts<60000){ setTimeout(()=>shoot('them'),50) } else toast(`${S.partner?.name||'Your love'} shot you with a love arrow!`);
  } else if(m.t==='open'){ const n=S.notes.find(n=>n.id===m.id && n.from===S.me.id); if(n) n.opened=true }
  else if(m.t==='heart'){ const n=S.notes.find(n=>n.id===m.id); if(n) n.theirHeart=!!m.on }
  else paint=false;
  S.seen.push(m.mid); S.seen=S.seen.slice(-800);
  S.notes.sort((a,b)=>a.ts-b.ts);
  save(); if(await saving) ack(m.mid);   // only confirm what is safely stored
  if(paint) render();
}
function hello(){ queue({t:'hello', n:S.me.name, c:S.me.cat, r:S.me.ring?{t:S.me.topic,m:isIOS&&installed?'plain':'link'}:null, since:S.since||null}, 'hello') }

/* ---------- pairing ---------- */
async function acceptJoin(m){
  if(typeof m.k!=='string') return;
  let secret; try{ secret=await agree(S.inv.priv,m.k,S.secret) }catch{ return }
  S.partner = {id:m.f, name:cleanName(m.n), cat:catNo(m.c), ring:null, met:true};
  useKey(secret); delete S.inv; hello(); save(); render(); connect();
  toast(`${S.partner.name} is here! The invite is used up and your mailbox is locked.`);
}
function useKey(secret){ S.secret=secret; S.last=0; S.out.forEach(o=>o.at=0); ackIds.clear(); acked.clear() }
async function newInvite(){ S.inv=await pairKeys(); useKey(b64(crypto.getRandomValues(new Uint8Array(32)))) }
async function useInvite(inv){ // fills S.partner and the new key from an invite
  const mine=await pairKeys(), secret=await agree(mine.priv,inv.k,inv.s);
  delete S.inv; S.partner={id:inv.i,name:inv.n,cat:inv.c,ring:null,met:false}; S.join={s:inv.s,pub:mine.pub,at:0};
  useKey(secret); hello();
}
async function rejoin(inv){
  if(inv.i===S.me.id) return toast('That’s your own invite. Send it to your love.');
  const same=inv.i===S.partner?.id;
  if(!confirm(same?`Switch to the new key from ${inv.n}? Your notes stay. Phone alerts will need setting up again.`:`This invite is from ${inv.n}, on a phone yours hasn’t met. Only continue if your love really sent it. Pair with it and keep your notes?`)) return;
  S.me.topic=newTopic(); S.me.ring=false;
  try{ await useInvite(inv) }catch{ return toast('That invite didn’t work. Ask for a new one.') }
  save(); if(sheet.open) sheet.close(); render(); connect(); toast('New key set. You’re all good once your love’s phone answers.');
}
const inviteCode = () => b64(enc.encode(JSON.stringify({s:S.secret,k:S.inv.pub,i:S.me.id,n:S.me.name,c:S.me.cat})));
const inviteLink = () => location.origin+location.pathname+'#pair='+inviteCode();
function readInvite(t){
  try{ const c=(String(t).match(/pair=([\w-]+)/)||[,String(t).trim()])[1], o=JSON.parse(dec.decode(unb64(c)));
    return typeof o.s==='string' && o.s.length>=40 && typeof o.i==='string' && typeof o.k==='string' ? {s:o.s,k:o.k,i:o.i,n:cleanName(o.n),c:catNo(o.c)} : null }catch{ return null }
}
async function shareInvite(){
  const text = `I made us a little love note mailbox. Open this to join me: ${inviteLink()}`;
  if(navigator.share){ try{ await navigator.share({text}); return }catch(e){ if(e.name==='AbortError') return } }
  copy(text, 'Invite copied. Paste it in a text to your love.');
}
async function copy(t, ok){ try{ await navigator.clipboard.writeText(t); toast(ok) }catch{ prompt('Copy this:', t) } }

/* ---------- screens ---------- */
const picker = c => `<div class="pick" role="group" aria-label="Pick your cat">${FURS.map((f,i)=>`<button type="button" data-cat="${i}" aria-pressed="${i===c}">${catSVG(i,'plain')}${f.n}</button>`).join('')}</div>`;
function wirePicker(root, set){ $$('[data-cat]',root).forEach(b=>b.onclick=()=>{ $$('[data-cat]',root).forEach(x=>x.setAttribute('aria-pressed',x===b)); set(+b.dataset.cat) }) }

function setup(inv){
  let cat = inv ? (inv.c+1)%FURS.length : 0;
  app.innerHTML = `<div class="setup"><div class="pair">${catSVG(inv?inv.c:0,'cupid')}${catSVG(inv?cat:1,'love')}</div>
  <h1>${inv?`${esc(inv.n)} adores you`:'Love Notes'}</h1>
  <p class="lead">${inv?'And made the two of you a private little mailbox.':'A tiny private mailbox for the two of you.'}</p>
  ${isIOS&&!installed?`<div class="tip"><b>On iPhone, do this first:</b> tap Share, then “Add to Home Screen”, and open Love Notes from its new icon. Notes saved in Safari don’t carry over.${inv?` Copy your invite now, then paste it in the app. <button class="link" id="keep">Copy my invite</button>`:''}</div>`:''}
  <form id="f"><label for="nm">Your name</label><input id="nm" maxlength="24" autocomplete="given-name" placeholder="What your love calls you" required>
  <p class="lab">Pick your cat</p>${picker(cat)}
  <button class="btn red wide">${inv?'Open our mailbox':'Make our mailbox'}</button></form>
  ${inv?'':`<div class="center"><button class="link" id="have">I have an invite</button><br><button class="link" id="rest">Restore a backup</button></div>`}</div>`;
  wirePicker(app, c=>cat=c);
  $('#f').onsubmit = e => { e.preventDefault(); start(cleanName($('#nm').value), cat, inv) };
  if(inv){ const k=$('#keep'); if(k) k.onclick=()=>copy(location.origin+location.pathname+'#pair='+b64(enc.encode(JSON.stringify(inv))),'Invite copied.') }
  else { $('#have').onclick=pasteInvite; $('#rest').onclick=restore }
}
function pasteInvite(){
  open_(`<div class="top"><h2>Paste your invite</h2>${X}</div><label for="code">The whole message or link is fine</label><textarea class="code" id="code" rows="4"></textarea><button class="btn red wide" id="go" style="margin-top:14px">Join</button>`);
  $('#go').onclick=()=>{ const i=readInvite($('#code').value); if(!i) return toast('That invite doesn’t look complete. Copy the whole message and try again.'); if(S) return rejoin(i); sheet.close(); setup(i) };
}
async function start(name, cat, inv){
  S = {me:{id:rid(),name,cat,ring:false,topic:newTopic()}, secret:'', partner:null, notes:[], out:[], seen:[], last:0, since:null};
  try{ inv ? await useInvite(inv) : await newInvite() }catch{ S=null; return toast('That invite didn’t work. Ask for a new one.') }
  if(!save()){ S=null; return }
  navigator.storage?.persist?.();
  if(location.hash) history.replaceState(null,'',location.pathname);
  render(); connect(); scrollTo(0,0);
}

const X = `<button class="x" aria-label="Close" data-x>×</button>`;
function open_(h){ if(sheet.contains($('#toast'))) document.body.append($('#toast')); sheet.innerHTML=h; if(!sheet.open) sheet.showModal(); sheet.scrollTop=0 }
sheet.addEventListener('close',()=>document.body.append($('#toast')));
sheet.addEventListener('click',e=>{ if(e.target.closest('[data-x]')) return sheet.close(); if(e.target===sheet && e.clientY<sheet.getBoundingClientRect().top) sheet.close() });

const heartIcon = on => `<svg viewBox="-13 -12 26 23">${heart(0,0,1.05,on?RED:'#fff',`stroke="${INK}" stroke-width="2.2"`)}</svg>`;
const starIcon = on => `<svg viewBox="0 0 24 24"><path d="M12 2.500l2.900 6.200 6.700.8-5 4.600 1.400 6.700-6-3.400-6 3.400 1.400-6.700-5-4.600 6.700-.8Z" fill="${on?'#FFD36B':'#fff'}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/></svg>`;
const envelope = `<svg viewBox="0 0 240 140"><rect x="4" y="4" width="232" height="130" rx="10" fill="#fff" stroke="${INK}" stroke-width="3.500"/><path d="M6 130 96 68M234 130 144 68" stroke="${INK}" stroke-width="3" opacity=".35"/><path d="M6 9 108 84q12 8 24 0L234 9" fill="#FFE7EB" stroke="${INK}" stroke-width="3.500" stroke-linejoin="round"/>${heart(120,85,2.9,RED,`stroke="${INK}" stroke-width="1.200"`)}<g fill="#fff"><ellipse cx="120" cy="90" rx="6.500" ry="5"/><circle cx="110" cy="82" r="3"/><circle cx="116.500" cy="77" r="3"/><circle cx="123.500" cy="77" r="3"/><circle cx="130" cy="82" r="3"/></g></svg>`;
const time = t => new Date(t).toLocaleTimeString([], {hour:'numeric',minute:'2-digit'});
function dayName(t){ const d=new Date(t), n=new Date(), y=new Date(); y.setDate(n.getDate()-1); return d.toDateString()===n.toDateString()?'Today':d.toDateString()===y.toDateString()?'Yesterday':d.toLocaleDateString([], {weekday:'long',month:'long',day:'numeric',year:d.getFullYear()===n.getFullYear()?undefined:'numeric'}) }
function days(){ if(!S.since) return ''; const [y,m,d]=S.since.split('-').map(Number), n=new Date(); const c=Math.round((Date.UTC(n.getFullYear(),n.getMonth(),n.getDate())-Date.UTC(y,m-1,d))/864e5); return c<0?`${-c} ${c===-1?'day':'days'} to go`:`${(c+1).toLocaleString()} ${c?'days':'day'} of us` }
function status(n){ if(n.opened) return 'Opened'; const o=S.out.find(o=>o.m.t==='note'&&o.m.id===n.id); return !o?'Delivered':o.at?'On its way':S.inv?'Waiting for your love to join':'Waiting for signal' }
function paintStatus(){ $$('[data-status]').forEach(e=>{ const n=S.notes.find(n=>n.id===e.dataset.status); if(n) e.textContent=status(n) }) }

function noteHTML(n){
  const mine=n.from===S.me.id, who=mine?S.me:S.partner||{name:'My love',cat:1}, other=mine?S.partner?.cat??1:S.me.cat;
  if(n.kind==='arrow') return `<li class="shot">${mine?`You shot ${esc(S.partner?.name||'your love')} with a love arrow`:`${esc(who.name)} shot you with a love arrow`}, ${time(n.ts)}</li>`;
  if(!mine && !n.opened) return `<li class="note"><button class="env" data-open="${esc(n.id)}">${envelope}<span>Open ${esc(who.name)}’s note</span></button></li>`;
  return `<li class="note ${mine?'mine':''} ${freshId===n.id?'fresh':''}"><div class="cat">${catSVG(who.cat,n.cat,other)}</div>
    <div class="wrap"><div class="paper" style="--p:${PAPERS[n.paper]||'#fff'}"><p>${esc(n.text)}</p><div class="sign">${mine?'From you':'Love, '+esc(who.name)}</div></div></div>
    ${n.theirHeart?`<div class="stamp" role="img" aria-label="${esc(S.partner?.name)} loves this">${heartIcon(true)}</div>`:''}
    <div class="acts">${mine?'':`<button data-heart="${esc(n.id)}" aria-pressed="${!!n.myHeart}" aria-label="Love this note">${heartIcon(n.myHeart)}</button>`}
    <button data-fav="${esc(n.id)}" aria-pressed="${!!n.fav}" aria-label="Keep in favorites">${starIcon(n.fav)}</button>
    <button data-del="${esc(n.id)}" aria-label="Delete from this phone"><svg viewBox="0 0 24 24" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg></button>
    <span>${time(n.ts)}${mine?` · <i data-status="${esc(n.id)}" style="font-style:normal">${status(n)}</i>`:''}</span></div></li>`;
}
function render(){
  if(!S) return;
  const p=S.partner, all=S.notes.filter(n=>tab==='all'||n.fav), list=all.slice(-shown).reverse();
  let last='', feed='';
  for(const n of list){ const d=dayName(n.ts); if(d!==last){ feed+=`<li class="day">${d}</li>`; last=d } feed+=noteHTML(n) }
  if(!feed) feed=`<li class="empty">${catSVG(S.me.cat,tab==='fav'?'love':'mail')}<h2>${tab==='fav'?'No favorites yet':'The mailbox is empty'}</h2><p>${tab==='fav'?'Tap the star on a note to keep it here.':`Write the first note${p?' to '+esc(p.name):''}.`}</p></li>`;
  app.innerHTML = `<header class="scene"><div class="bar"><div><h1>Love Notes</h1><div class="days">${days()}</div></div><button class="gear" aria-label="Settings"><svg viewBox="0 0 24 24" fill="none" stroke="${INK}" stroke-width="2.400" stroke-linecap="round"><path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.800" fill="#fff"/><circle cx="8" cy="17" r="2.800" fill="#fff"/></svg></button></div>
    <div class="stage"><div class="cloud"></div><button class="actor me" aria-label="Shoot a love arrow">${catSVG(S.me.cat,'cupid')}<span class="tag">${esc(S.me.name)}</span></button>
    <div class="hint">${p?'Tap your cat to shoot':''}</div>
    <div class="actor them" ${p?'':'style="opacity:.45"'}>${catSVG(p?p.cat:1,p?'plain':'sleepy')}<span class="tag">${p?esc(p.name):'Your love'}</span></div></div></header>
    ${S.inv?`<section class="wait"><h2>${p?'Send the new key':'Invite your love'}</h2><p>${p?`Send ${esc(p.name)} this fresh invite. Your notes wait here until it’s opened.`:'Send this private invite. It works once, for the first phone that opens it, so send it only to your love.'}</p><button class="btn red wide" id="inv">Send the invite</button></section>`:''}
    <div class="tabs" role="group" aria-label="Show"><button data-tab="all" aria-pressed="${tab==='all'}">All notes</button><button data-tab="fav" aria-pressed="${tab==='fav'}">Favorites</button></div>
    <ul class="feed">${feed}</ul>${all.length>shown?'<div class="center"><button class="link" id="more">Show older notes</button></div>':''}
    <button class="btn red write">Write a love note</button>`;
  freshId=null;
  $('.gear').onclick=settings; $('.write').onclick=compose; $('.actor.me').onclick=fire;
  if($('#inv')) $('#inv').onclick=shareInvite;
  if($('#more')) $('#more').onclick=()=>{shown+=60;render()};
}
app.addEventListener('click', e=>{
  const b=e.target.closest('button'); if(!b||!S) return; const d=b.dataset, n=S.notes.find(n=>n.id===(d.open||d.heart||d.fav||d.del));
  if(d.tab){ tab=d.tab; shown=60; render(); return } if(!n) return;
  if(d.open){ n.opened=true; freshId=n.id; queue({t:'open',id:n.id}); render(); burst($(`[data-heart="${CSS.escape(n.id)}"]`)) }
  if(d.heart){ n.myHeart=!n.myHeart; queue({t:'heart',id:n.id,on:n.myHeart},'heart'+n.id); render(); if(n.myHeart) burst($(`[data-heart="${CSS.escape(n.id)}"]`)) }
  if(d.fav){ n.fav=!n.fav; save(); render() }
  if(d.del && confirm('Delete this note from this phone? It stays on your love’s phone.')){ S.notes=S.notes.filter(x=>x!==n); save(); render() }
});

/* ---------- cupid ---------- */
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let lastShot=0;
function fire(){
  if(!S.partner) return toast('Invite your love first, then take aim.');
  if(Date.now()-lastShot<4000) return; lastShot=Date.now();
  const m={t:'arrow',ts:Date.now()}; S.notes.push({id:rid(),from:S.me.id,kind:'arrow',ts:m.ts}); queue(m); render(); shoot('me');
}
function shoot(from){
  const st=$('.stage'); if(!st) return; const w=st.clientWidth, me=from==='me', hit=$(me?'.actor.them':'.actor.me');
  const land=()=>{ const cat=me?S.partner?.cat??1:S.me.cat; $('svg',hit).outerHTML=catSVG(cat,'struck'); hit.classList.add('hop'); burst(hit);
    toast(me?`Bullseye! ${S.partner.name} will feel that one.`:`${S.partner?.name||'Your love'} shot you with a love arrow!`);
    setTimeout(()=>{ if(hit.isConnected){ $('svg',hit).outerHTML=catSVG(cat,me?'plain':'cupid'); hit.classList.remove('hop') } },3200) };
  if(calm.matches) return land();
  const a=document.createElement('div'); a.className='arrow';
  a.innerHTML=`<svg viewBox="0 0 58 22"><path d="M8 11h38" stroke="${INK}" stroke-width="3.500"/><path d="M3 4l7 7-7 7M10 4l7 7-7 7" fill="none" stroke="${RED}" stroke-width="3.500" stroke-linecap="round"/>${heart(48,11,.8,RED,`stroke="${INK}" stroke-width="2.200"`)}</svg>`;
  st.append(a); const x0=me?100:w-158, x1=me?w-110:52, f=[];
  for(let i=0;i<=20;i++){ const t=i/20, y=88-62*4*t*(1-t), ang=Math.atan2(-62*4*(1-2*t),x1-x0)*180/Math.PI; f.push({transform:`translate(${x0+(x1-x0)*t}px,${y}px) rotate(${ang}deg)`}) }
  a.animate(f,{duration:750,easing:'ease-in'}).onfinish=()=>{ a.remove(); land() };
}
function burst(el){ if(!el||calm.matches) return; const r=el.getBoundingClientRect();
  for(let i=0;i<9;i++){ const h=document.createElement('div'); h.className='pop'; h.style.cssText=`position:fixed;z-index:15;left:${r.left+r.width/2-11}px;top:${r.top+r.height/2-11}px`; h.innerHTML=`<svg viewBox="-13 -12 26 23">${heart(0,0,1.05,[RED,'#FF7F9A','#FFD36B'][i%3])}</svg>`; document.body.append(h);
    const a=i/9*6.28, d=45+Math.random()*50; h.animate([{transform:'scale(.3)',opacity:1},{transform:`translate(${Math.cos(a)*d}px,${Math.sin(a)*d-30}px) scale(1) rotate(${(Math.random()-.5)*60}deg)`,opacity:0}],{duration:1000+Math.random()*500,easing:'cubic-bezier(.1,.7,.3,1)'}).onfinish=()=>h.remove() } }

/* ---------- write ---------- */
let draft={text:'',cat:'cupid',paper:1};
function compose(){
  const other=S.partner?.cat??1;
  open_(`<div class="top"><h2>To ${esc(S.partner?.name||'my love')}</h2>${X}</div>
  <div class="draft"><div class="cat"></div><div class="wrap"><div class="paper"><textarea id="tx" maxlength="${MAX}" aria-label="Your note" placeholder="Hey you…"></textarea></div></div></div>
  <div class="under"><button class="link" id="idea">Help me start</button><span id="cnt"></span></div>
  <div class="stickers" role="group" aria-label="Pick a cat for this note">${STICKERS.map(([k,n])=>`<button data-s="${k}">${catSVG(S.me.cat,k,other)}${n}</button>`).join('')}</div>
  <div class="papers" role="group" aria-label="Paper color">${PAPERS.map((c,i)=>`<button data-p="${i}" style="background:${c}" aria-label="${['White','Blush','Butter','Sky','Lilac'][i]} paper"></button>`).join('')}</div>
  <button class="btn red wide" id="send">Send with love</button>`);
  const tx=$('#tx'); tx.value=draft.text;
  const paint=()=>{ $('.draft .cat').innerHTML=catSVG(S.me.cat,draft.cat,other); $('.draft .paper').style.setProperty('--p',PAPERS[draft.paper]);
    $$('[data-s]',sheet).forEach(b=>b.setAttribute('aria-pressed',b.dataset.s===draft.cat)); $$('[data-p]',sheet).forEach(b=>b.setAttribute('aria-pressed',+b.dataset.p===draft.paper));
    $('#cnt').textContent=draft.text.length>MAX-150?`${MAX-draft.text.length} left`:''; $('#send').disabled=!draft.text.trim(); tx.style.height='auto'; tx.style.height=Math.max(150,tx.scrollHeight)+'px' };
  tx.oninput=()=>{draft.text=tx.value;paint()};
  $$('[data-s]',sheet).forEach(b=>b.onclick=()=>{draft.cat=b.dataset.s;paint()}); $$('[data-p]',sheet).forEach(b=>b.onclick=()=>{draft.paper=+b.dataset.p;paint()});
  $('#idea').onclick=()=>{ if(draft.text.trim() && !PROMPTS.includes(draft.text)) return toast('You’ve already started. Keep going!'); draft.text=tx.value=PROMPTS[Math.floor(Math.random()*PROMPTS.length)]; paint(); tx.focus() };
  $('#send').onclick=()=>{ const n={id:rid(),from:S.me.id,kind:'note',text:draft.text.trim(),cat:draft.cat,paper:draft.paper,ts:Date.now()}; if(!n.text) return;
    S.notes.push(n); if(!save()){ S.notes.pop(); return }
    queue({t:'note',id:n.id,x:n.text,s:n.cat,p:n.paper,ts:n.ts}); draft={text:'',cat:'cupid',paper:1}; sheet.close(); tab='all'; freshId=n.id; render(); scrollTo({top:0,behavior:calm.matches?'auto':'smooth'}); if(S.partner) shoot('me') };
  paint(); tx.focus();
}

/* ---------- settings ---------- */
async function settings(){
  const topic=S.me.topic, code=S.inv?'':await matchCode(); let cat=S.me.cat;
  open_(`<div class="top"><h2>Settings</h2>${X}</div>
  <form id="pf"><label for="nm">Your name</label><input id="nm" maxlength="24" value="${esc(S.me.name)}"><label for="sd">Together since</label><input id="sd" type="date" value="${esc(S.since||'')}">
  <p class="lab">Your cat</p>${picker(cat)}<button class="btn red wide" style="margin-top:14px">Save</button></form>
  ${installEvt?`<div class="sec"><h2>Add to Home Screen</h2><button class="btn wide" id="ins">Install Love Notes</button></div>`:''}
  <div class="sec"><h2>Phone alerts</h2><p class="small">Get a buzz when a note arrives, using the free ntfy app. The alert never shows what the note says.</p>
  <ol><li>Install <b>ntfy</b> from the ${isIOS?'<a href="https://apps.apple.com/us/app/ntfy/id1625396347" target="_blank" rel="noopener">App Store</a>':'<a href="https://play.google.com/store/apps/details?id=io.heckel.ntfy" target="_blank" rel="noopener">Play Store</a>'}.</li><li>In ntfy, tap + and paste your private topic.</li><li>Turn alerts on here.</li></ol>
  <button class="btn wide" id="ct">Copy my private topic</button><button class="btn wide" id="ro">${S.me.ring?'Turn alerts off':'Turn alerts on'}</button>${S.me.ring?'<button class="btn wide" id="rt">Send me a test alert</button>':''}</div>
  <div class="sec"><h2>Passcode</h2><p class="small">${vault?'Your notes are encrypted on this phone. Love Notes locks after a minute away.':'Encrypts the notes on this phone and asks for a passcode to open them.'}</p>${vault?'<button class="btn wide" id="ln">Lock now</button><button class="btn wide" id="po">Turn passcode off</button>':'<button class="btn wide" id="pn">Set a passcode</button>'}</div>
  <div class="sec"><h2>Your shared key</h2>${code?`<p class="small">These should match on both phones. If they don’t, change the key.</p><p style="font-size:1.7rem;margin-top:6px" id="mc">${code}</p>`:'<p class="small">Waiting for your love to open the invite.</p>'}
  <button class="btn wide" id="ck">Change our key</button><button class="btn wide" id="ui">Paste a new invite</button><p class="small" style="margin-top:10px">Change the key if a phone is lost or replaced, or if someone may have seen a backup. Your notes stay.</p></div>
  <div class="sec"><h2>Backup</h2><p class="small">Notes are saved only on your phones. Save a backup now and then, and before switching phones. It’s protected by a password you choose.</p><button class="btn wide" id="bk">Save a backup</button><button class="btn wide" id="rs">Restore a backup</button></div>
  <div class="sec"><button class="link" id="wipe">Erase everything on this phone</button></div>`);
  wirePicker(sheet,c=>cat=c);
  $('#pf').onsubmit=e=>{ e.preventDefault(); S.me.name=cleanName($('#nm').value); S.me.cat=cat; S.since=$('#sd').value||null; save(); hello(); sheet.close(); render(); toast('Saved.') };
  if($('#ins')) $('#ins').onclick=async()=>{ installEvt.prompt(); await installEvt.userChoice; installEvt=null; sheet.close() };
  $('#ct').onclick=()=>copy(topic,'Topic copied. Paste it into ntfy.');
  $('#ro').onclick=()=>{ S.me.ring=!S.me.ring; save(); hello(); const y=sheet.scrollTop; settings().then(()=>{sheet.scrollTop=y; toast(S.me.ring?'Alerts are on.':'Alerts are off.')}) };
  if($('#rt')) $('#rt').onclick=()=>post('',JSON.stringify({topic,title:'Love Notes works!',message:'This is what an alert looks like.',tags:['cupid']})).then(()=>toast('Sent. It should buzz in a moment.'),()=>toast('Couldn’t reach ntfy. Check your connection and try again.'));
  if(vault){ $('#ln').onclick=lockNow; $('#po').onclick=async()=>{ if(!confirm('Turn the passcode off? Notes on this phone will no longer be encrypted.')) return; await saving; vault=null; save(); sheet.close(); toast('Passcode is off.') } }
  else $('#pn').onclick=()=>askPass({title:'Set a passcode',text:'Use at least 6 characters. Longer is stronger, and letters beat numbers. If you forget it, only a backup can bring your notes back.',min:6,twice:true,go:'Turn it on'},async pw=>{ const salt=newSalt(), key=await fromPass(pw,salt); vault={key,salt}; save(); if(!await saving){ vault=null; return 'That couldn’t be saved. Try again.' } toast('Passcode is on.') });
  $('#ck').onclick=async()=>{ if(!confirm('Change your shared key? The old one stops working right away, and you’ll send your love a new invite. Notes stay on both phones. Phone alerts will need setting up again.')) return; await newInvite(); S.me.topic=newTopic(); S.me.ring=false; if(S.partner) S.partner.ring=null; delete S.join; S.out=S.out.filter(o=>o.c!=='hello'); save(); sheet.close(); render(); connect(); scrollTo(0,0) };
  $('#ui').onclick=pasteInvite; $('#bk').onclick=backup; $('#rs').onclick=restore;
  $('#wipe').onclick=()=>{ wipe() } }
async function wipe(){
  { if(!confirm('Erase all notes and the pairing from this phone? This can’t be undone.')) return; es?.close(); es=null; S=null; K=null; await saving; vault=null; localStorage.removeItem(KEY); draft={text:'',cat:'cupid',paper:1}; if(sheet.open) sheet.close(); setup() }
}
function askPass({title,text,min=1,twice,go}, done){
  open_(`<div class="top"><h2>${title}</h2>${X}</div><p class="small">${text}</p><form id="pa"><label for="p1">Password</label><input id="p1" type="password" autocomplete="${twice?'new-password':'current-password'}" required>${twice?'<label for="p2">Type it again</label><input id="p2" type="password" autocomplete="new-password" required>':''}<button class="btn red wide" style="margin-top:18px">${go}</button></form>`);
  $('#pa').onsubmit=async e=>{ e.preventDefault(); const pw=$('#p1').value, b=$('#pa .btn');
    if(pw.length<min) return toast(`Use at least ${min} characters.`); if(twice && pw!==$('#p2').value) return toast('Those don’t match. Try again.');
    b.disabled=true; b.textContent='One moment…'; const err=await done(pw); if(err){ b.disabled=false; b.textContent=go; toast(err) } else if(sheet.open && $('#pa')) sheet.close() };
}
function backup(){ askPass({title:'Save a backup',text:'Choose a password for this file, at least 8 characters. Without it, nobody can open the backup, including you.',min:8,twice:true,go:'Save backup'}, async pw=>{
  const salt=newSalt(), box=await seal(await fromPass(pw,salt),JSON.stringify(S));
  const name=`love-notes-backup-${new Date().toISOString().slice(0,10)}.json`, f=new File([JSON.stringify({app:KEY,salt,box})],name,{type:'application/json'});
  if(isIOS && navigator.canShare?.({files:[f]})){ try{ await navigator.share({files:[f]}); return }catch(e){ if(e.name==='AbortError') return } }
  const a=document.createElement('a'); a.href=URL.createObjectURL(f); a.download=name; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),5000); toast('Backup saved to your downloads.');
}) }
function restore(){
  const i=document.createElement('input'); i.type='file'; i.accept='.json,application/json';
  i.onchange=async()=>{ let o; try{ o=JSON.parse(await i.files[0].text()); if(o.app!==KEY) throw 0 }catch{ return toast('That file isn’t a Love Notes backup.') }
    if(o.state) return bringBack(o.state);
    askPass({title:'Open your backup',text:'Enter the password you chose when you saved it.',go:'Restore'}, async pw=>{ let s; try{ s=JSON.parse(await unseal(await fromPass(pw,o.salt),o.box)) }catch{ return 'That password didn’t work. Try again.' } sheet.close(); bringBack(s) }) };
  i.click();
}
function bringBack(s){
  if(!s?.secret||!s.me?.id||!Array.isArray(s.notes)||!Array.isArray(s.out)||!Array.isArray(s.seen)) return toast('That backup is damaged.');
  if(S && !(S.inv && !S.partner)){ // already paired: add the notes, keep the current key
    const have=new Set(S.notes.map(n=>n.id)), add=s.notes.filter(n=>!have.has(n.id)).map(n=>n.from===s.me.id?{...n,from:S.me.id}:n);
    S.notes.push(...add); S.notes.sort((a,b)=>a.ts-b.ts); save(); render(); return toast(add.length?`${add.length} ${add.length===1?'note':'notes'} brought back.`:'Those notes are already here.');
  }
  if(S && !confirm('Replace the mailbox you just started with the backup?')) return;
  S=migrate(s); K=null; if(!save()) return; render(); connect(); toast('Welcome back. Your notes are here.');
}

/* ---------- passcode lock ---------- */
async function lockNow(){ await saving; es?.close(); es=null; clearTimeout(esT); S=null; K=null; vault=null; if(sheet.open) sheet.close(); sheet.innerHTML=''; lockScreen() }
function lockScreen(){
  app.innerHTML=`<div class="setup"><div class="pair" style="display:block;width:150px">${catSVG(0,'sleepy')}</div><h1>Love Notes</h1><p class="lead">Locked, with a cat on guard.</p>
  <form id="lk"><label for="pc">Passcode</label><input id="pc" type="password" autocomplete="current-password" required><button class="btn red wide">Unlock</button></form><div class="center"><button class="link" id="fg">I forgot it</button></div></div>`;
  $('#lk').onsubmit=async e=>{ e.preventDefault(); const b=$('#lk .btn'); b.disabled=true; b.textContent='One moment…';
    try{ const o=JSON.parse(localStorage.getItem(KEY)), key=await fromPass($('#pc').value,o.salt); await unseal(key,o.box); vault={key,salt:o.salt}; boot() }
    catch{ b.disabled=false; b.textContent='Unlock'; $('#pc').value=''; $('#pc').focus(); toast('That’s not it. Try again.') } };
  $('#fg').onclick=()=>{ toast('Nobody can recover it. You can erase this phone and restore a backup.'); wipe() };
}

/* ---------- go ---------- */
addEventListener('beforeinstallprompt',e=>{ e.preventDefault(); installEvt=e });
addEventListener('online',()=>{holdUntil=0;connect()});
let hiddenAt=0;
async function refresh(){ await saving; const r=await readStore(); if(r==='locked') return lockNow(); if(r){ S=r; render(); connect() } else location.reload() }
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){ hiddenAt=Date.now(); es?.close(); es=null; if(vault) document.body.classList.add('away'); return }
  document.body.classList.remove('away');
  if(!S) return;
  if(vault && Date.now()-hiddenAt>60000) lockNow(); else refresh();
});
addEventListener('storage',e=>{ if(e.key===KEY && S) refresh() });
addEventListener('hashchange',boot);
setInterval(()=>{ if(S&&!document.hidden) flush() },30000);
async function boot(){
  if(!crypto?.subtle){ app.innerHTML='<div class="setup"><h1>Almost there</h1><p class="lead">Love Notes needs a secure address. Open it from your https:// GitHub Pages link.</p></div>'; return }
  if(!S){ const r=await readStore(); if(r==='locked') return lockScreen(); S=r; if(S && !S.partner && !S.inv){ await newInvite(); save() } }
  const inv=location.hash.includes('pair=')?readInvite(location.hash):null;
  if(!S) return setup(inv);
  if(location.hash) history.replaceState(null,'',location.pathname);
  render(); connect(); if(inv) rejoin(inv);
}
boot();
if('serviceWorker' in navigator && location.protocol==='https:') navigator.serviceWorker.register('sw.js').catch(()=>{});
