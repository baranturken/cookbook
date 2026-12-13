var RB={}; RECIPES.forEach(function(r){ RB[r.id]=r; });

/* =================== HELPERS =================== */
function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];}); }
function clone(o){ return JSON.parse(JSON.stringify(o)); }
function frac(x){
  var r=Math.round(x*8)/8; if(r<=0) r=0.125;
  var w=Math.floor(r+1e-9), f=Math.round((r-w)*8), m=['','⅛','¼','⅜','½','⅝','¾','⅞'];
  return f===0?String(w):(w>0?String(w):'')+m[f];
}
function spoon(tsp){
  var r=Math.round(tsp*4)/4; if(r<=0) r=0.25;
  var tb=Math.floor(r/3+1e-9), rem=Math.round((r-3*tb)*4)/4, p=[];
  if(tb>0) p.push(frac(tb)+' yk');
  if(rem>0) p.push(frac(rem)+' çk');
  return p.join(' + ');
}
function mmss(ms){ var s=Math.max(0,Math.ceil(ms/1000)); var m=Math.floor(s/60), r=s%60; return m+':'+(r<10?'0':'')+r; }
function ceil5(x){ return Math.ceil(x/5-1e-9)*5; }
/* One amount for a step or prep line, already scaled. */
function fmtQ(id,q){
  var c=CAT[id];
  if(c.fam==='g') return Math.max(5,Math.round(q/5)*5)+' g';
  if(c.fam==='n') return frac(q)+' '+c.u;
  if(c.fam==='p') return 'bir tutam';
  return q>=12||(c.ml&&q>=6)?Math.round(q)*5+' ml':spoon(q);
}
/* A shopping total: round up to what you can buy. */
function fmtTotal(id,t){
  var c=CAT[id];
  if(c.fam==='g') return ceil5(t)+' g';
  if(c.fam==='n'){ var n=Math.ceil(t-1e-9), s=n+' '+c.u; if(c.bulk) s+=' (≈ '+Math.ceil(n/c.bulk.per)+' '+c.bulk.u+')'; return s; }
  if(c.fam==='p') return 'az miktar';
  return t<3?spoon(t):ceil5(t*5)+' ml';
}
function scaleOf(r){ return (D.servings[r.id]||1)/r.base; }
function ingOf(r,id){ for(var i=0;i<r.ings.length;i++) if(r.ings[i].i===id) return r.ings[i]; }
function useIn(ing,p){ for(var i=0;i<ing.uses.length;i++) if(ing.uses[i].p===p) return ing.uses[i]; }
function amt(r,id,p){
  var ing=ingOf(r,id), u=ing&&useIn(ing,p); if(!u) return '';
  var q=CAT[id].fam==='p'?u.q:u.q*scaleOf(r);
  return '<b>'+fmtQ(id,q)+'</b>';
}
function fill(r,html){ return html.replace(/\{(\w+)@(\w+)\}/g,function(_,id,p){return amt(r,id,p);}); }
function chkKey(r,id,p){ return r.id+'|'+id+'|'+p; }
function prepProg(r){
  var t=0,d=0; r.ings.forEach(function(g){ g.uses.forEach(function(u){ t++; if(L.checks[chkKey(r,g.i,u.p)]) d++; }); });
  return {done:d,total:t};
}
function tagHtml(g){ return g.s==='v'?'<span class="tag v">videoda</span>':g.s==='e'?'<span class="tag e">tahmin</span>':''; }

/* Shopping need across recipes: id -> {tot, by:[{rid,q}], opt}. */
function need(rids){
  var m={};
  rids.forEach(function(rid){
    var r=RB[rid]; if(!r) return; var f=scaleOf(r);
    r.ings.forEach(function(g){
      var c=CAT[g.i]; if(c.nobuy) return; if(g.opt&&!D.opt) return;
      var q=0; g.uses.forEach(function(u){ if(!u.dup) q+=u.q; });
      if(c.fam!=='p') q*=f;
      var e=m[g.i]||(m[g.i]={tot:0,by:[],opt:true}); e.tot+=q; e.by.push({rid:rid,q:q}); if(!g.opt) e.opt=false;
    });
  });
  return m;
}

/* =================== STATE =================== */
function lsGet(k,d){ try{ var v=localStorage.getItem(k); return v==null?d:JSON.parse(v); }catch(e){ return d; } }
function lsSet(k,v){ try{ localStorage.setItem(k,JSON.stringify(v)); }catch(e){} }
/* D is synced through the db (picked recipes, servings, shopping ticks). J is the journal per recipe. */
var D=Object.assign({picked:[],servings:{},bought:{},have:{},opt:false},lsGet('cb.d',{}));
var J=lsGet('cb.j',{});
var L=Object.assign({step:{},checks:{},timers:[]},lsGet('cb.l',{}));
L.alerts=[]; L.view='home'; L.rid=null; L.rtab='prep'; L.q=''; L.status='all'; L.tag='all'; L.sync='local';
(function(){ var now=Date.now(); L.timers=L.timers.filter(function(t){ return now-t.end<30*60000; }); })();
function persistL(){ lsSet('cb.l',{step:L.step,checks:L.checks,timers:L.timers}); }
function jget(rid){ return J[rid]||(J[rid]={cooked:false,date:'',rating:0,notes:'',photos:[]}); }

/* =================== SYNC (Supabase, optional) =================== */
/* Signed out, everything lives in this browser. Signed in, D and J are mirrored to Supabase
   and pulled again whenever the page comes back into view. Last writer wins. */
var CFG=window.CB_CONFIG||{}, SB=null, USER=null, saveT=null, saving=false, dirty=false, jT={}, jBusy={}, jRetry={}, URLS={}, lastPull=0;
function setSync(s){
  L.sync=s; var el=document.getElementById('syncpill'); if(!el) return;
  el.textContent=s==='ok'?'senkron':s==='wait'?'eşitleniyor':s==='err'?'çevrimdışı':s==='off'?'bu cihazda':'giriş yap';
  el.className='pill'+(s==='ok'?' ok':'');
}
function saveD(){
  lsSet('cb.d',D); if(!USER) return;
  dirty=true; clearTimeout(saveT); saveT=setTimeout(flushD,600);
}
async function flushD(){
  saveT=null;
  if(saving){ saveT=setTimeout(flushD,300); return; }
  if(!dirty||!USER) return; dirty=false; saving=true;
  var r=await SB.from('cookbook_state').upsert({user_id:USER.id,data:clone(D),updated_at:new Date().toISOString()});
  saving=false;
  if(r.error){ dirty=true; setSync('err'); } else if(dirty) flushD();
}
function saveJ(rid){
  lsSet('cb.j',J); if(!USER) return;
  clearTimeout(jT[rid]); jT[rid]=setTimeout(function(){ flushJ(rid); },600);
}
async function flushJ(rid){
  if(jBusy[rid]){ jT[rid]=setTimeout(function(){ flushJ(rid); },300); return; }
  jT[rid]=null; if(!USER) return; jBusy[rid]=true;
  var j=jget(rid), r=await SB.from('journal').upsert({user_id:USER.id,recipe_id:rid,cooked:!!j.cooked,cooked_on:j.date||null,rating:j.rating||0,notes:j.notes||'',photos:j.photos||[],updated_at:new Date().toISOString()});
  jBusy[rid]=false;
  if(r.error){ jRetry[rid]=1; setSync('err'); }
}
function journalUsed(j){ return j.cooked||j.rating||j.notes||(j.photos&&j.photos.length); }
async function pull(){
  if(!USER) return; lastPull=Date.now(); setSync('wait');
  var a=await SB.from('cookbook_state').select('data').eq('user_id',USER.id).maybeSingle();
  var b=await SB.from('journal').select('recipe_id,cooked,cooked_on,rating,notes,photos').eq('user_id',USER.id);
  if(a.error||b.error){ setSync('err'); return; }
  /* Unsaved edits on this device win; otherwise the server copy does. A first sign-in uploads what this browser has. */
  if(dirty||saving||saveT){ if(!saving) flushD(); }
  else if(a.data){ D=Object.assign({picked:[],servings:{},bought:{},have:{},opt:false},a.data.data); lsSet('cb.d',D); }
  else { dirty=true; flushD(); }
  var seen={};
  b.data.forEach(function(row){
    var rid=row.recipe_id; seen[rid]=1;
    if(jT[rid]||jBusy[rid]||jRetry[rid]) return;
    J[rid]={cooked:row.cooked,date:row.cooked_on||'',rating:row.rating||0,notes:row.notes||'',photos:row.photos||[]};
  });
  Object.keys(J).forEach(function(rid){ if(RB[rid]&&(jRetry[rid]||(!seen[rid]&&journalUsed(J[rid])))){ delete jRetry[rid]; saveJ(rid); } });
  lsSet('cb.j',J); setSync('ok'); softRender(); signPhotos();
}
/* Photos sit in a private bucket; the page shows them through signed links that last an hour. */
async function signPhotos(){
  if(!USER) return; var now=Date.now(), want=[];
  Object.keys(J).forEach(function(rid){ (J[rid].photos||[]).forEach(function(p){ var u=URLS[p]; if(!u||u.exp<now+120000) want.push(p); }); });
  if(!want.length) return;
  var r=await SB.storage.from('photos').createSignedUrls(want,3600);
  if(r.error||!r.data) return;
  r.data.forEach(function(x){ if(x.signedUrl&&x.path) URLS[x.path]={u:x.signedUrl,exp:now+3600000}; });
  softRender();
}
function photoUrl(p){ var u=URLS[p]; return u?u.u:''; }
function softRender(){ var a=document.activeElement; if(a&&(a.tagName==='TEXTAREA'||a.tagName==='INPUT')) return; render(true); }
function startSync(){
  if(!CFG.url||!CFG.key||!window.supabase){ setSync('off'); return; }
  SB=supabase.createClient(CFG.url,CFG.key,{auth:{flowType:'pkce',persistSession:true,detectSessionInUrl:true}});
  setSync('local');
  SB.auth.onAuthStateChange(function(ev,sess){
    var u=sess&&sess.user||null, changed=(u&&u.id)!==(USER&&USER.id); USER=u;
    if(/[?&]code=/.test(location.search)) history.replaceState(null,'',location.pathname+location.hash);
    if(!changed) return;
    /* supabase-js must not be awaited inside this callback, so defer the follow-up calls. */
    setTimeout(function(){ if(USER) pull(); else { URLS={}; setSync('local'); } render(true); },0);
  });
}
async function sendCode(email){
  var r=await SB.auth.signInWithOtp({email:email,options:{emailRedirectTo:location.origin+location.pathname}});
  if(r.error){ toast('Gönderilemedi: '+r.error.message); return false; }
  L.otpEmail=email; toast('Giriş e-postası gönderildi'); return true;
}
async function verifyCode(code){
  var r=await SB.auth.verifyOtp({email:L.otpEmail,token:code,type:'email'});
  if(r.error){ toast('Kod geçersiz ya da süresi dolmuş'); return; }
  L.otpEmail=''; go('');
}
async function signOut(){
  await SB.auth.signOut();
  /* Your copy is on the server; clear this browser so the next person here doesn't see it. */
  D={picked:[],servings:{},bought:{},have:{},opt:false}; J={}; URLS={}; lsSet('cb.d',D); lsSet('cb.j',J);
  toast('Çıkış yapıldı'); render(true);
}
function accountView(){
  var h='<h2>Hesap</h2>';
  if(!SB) return h+'<div class="card"><p>Senkronizasyon bu sitede kapalı. Her şey bu tarayıcıda saklanıyor.</p></div>';
  if(USER){
    return h+'<div class="card"><p><b>'+esc(USER.email||'')+'</b> olarak giriş yaptın.</p><p>Alışveriş listen, günlüğün ve fotoğrafların tüm cihazlarında aynı.</p></div>'+
      '<div class="rows"><button class="btn sm" data-act="syncnow">Şimdi eşitle</button><button class="btn sm" data-act="signout">Çıkış yap</button></div>';
  }
  h+='<div class="card"><p>Giriş yapınca alışveriş listen, günlüğün ve fotoğrafların her cihazında aynı olur. Giriş yapmadan da her şey bu tarayıcıda çalışır.</p></div>';
  if(!L.otpEmail){
    return h+'<form id="f-email" class="rows"><label class="kick" for="acc-email">E-posta</label><input id="acc-email" class="field" type="email" autocomplete="email" required><button class="btn pri" type="submit">Giriş e-postası gönder</button></form>';
  }
  return h+'<form id="f-code" class="rows"><p class="sub-h"><b>'+esc(L.otpEmail)+'</b> adresine bir e-posta gönderdik. İçindeki bağlantıya bu cihazda dokun ya da 6 haneli kodu buraya yaz.</p>'+
    '<label class="kick" for="acc-code">Kod</label><input id="acc-code" class="field" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required>'+
    '<button class="btn pri" type="submit">Giriş yap</button><button class="btn sm" type="button" data-act="otpreset">Başka bir e-posta kullan</button></form>';
}

/* =================== TOAST / LIGHTBOX =================== */
var toastT=null;
function toast(msg){ var el=document.getElementById('toast'); el.textContent=msg; el.className='show'; clearTimeout(toastT); toastT=setTimeout(function(){ el.className=''; },2200); }
var lbState=null;
function openLb(rid,idx){ lbState={rid:rid,idx:idx,del:false}; renderLb(); }
function renderLb(){
  var el=document.getElementById('lb');
  if(!lbState){ el.className=''; el.innerHTML=''; return; }
  var id=jget(lbState.rid).photos[lbState.idx];
  if(!id){ lbState=null; renderLb(); return; }
  el.className='show';
  el.innerHTML='<img alt="Pişirme fotoğrafı" src="'+esc(photoUrl(id))+'"><div class="trow"><button class="btn" data-act="lbclose">Kapat</button><button class="btn" data-act="lbdel">'+(lbState.del?'Emin misin? Sil':'Fotoğrafı sil')+'</button></div>';
}

/* =================== AUDIO / TIMERS =================== */
var audioCtx=null, alertLoop=null;
function ensureAudio(){
  try{ if(!audioCtx){ var AC=window.AudioContext||window.webkitAudioContext; if(AC) audioCtx=new AC(); } if(audioCtx&&audioCtx.state==='suspended') audioCtx.resume(); }catch(e){}
}
function beep(){
  try{
    if(!audioCtx) return; var t=audioCtx.currentTime;
    [0,0.28,0.56].forEach(function(d){
      var o=audioCtx.createOscillator(), g=audioCtx.createGain();
      o.type='square'; o.frequency.value=880;
      g.gain.setValueAtTime(0.0001,t+d); g.gain.exponentialRampToValueAtTime(0.3,t+d+0.01); g.gain.exponentialRampToValueAtTime(0.0001,t+d+0.2);
      o.connect(g); g.connect(audioCtx.destination); o.start(t+d); o.stop(t+d+0.22);
    });
  }catch(e){}
}
function buzz(){ try{ if(navigator.vibrate) navigator.vibrate([400,150,400,150,400]); }catch(e){} }
function startAlertLoop(){ if(alertLoop) return; beep(); buzz(); alertLoop=setInterval(function(){ beep(); buzz(); },2200); }
function stopAlertLoop(){ if(alertLoop){ clearInterval(alertLoop); alertLoop=null; } }
function tkey(rid,key){ return rid+':'+key; }
function findT(k){ return L.timers.filter(function(t){return t.k===k;})[0]; }
function startTimer(rid,sid,key,label,min,msg){
  ensureAudio(); var k=tkey(rid,key);
  L.timers=L.timers.filter(function(t){return t.k!==k;});
  L.timers.push({k:k,rid:rid,sid:sid,label:label,msg:msg||'',total:min*60,end:Date.now()+min*60000,done:false});
  L.alerts=L.alerts.filter(function(x){return x!==k;}); persistL(); render(true);
}
function addMin(k,m){
  var t=findT(k); if(!t) return;
  var base=t.done?Date.now():t.end; t.end=base+m*60000; t.total=t.done?m*60:t.total+m*60; t.done=false;
  L.alerts=L.alerts.filter(function(x){return x!==k;}); persistL(); render(true);
}
function cancelTimer(k){ L.timers=L.timers.filter(function(t){return t.k!==k;}); L.alerts=L.alerts.filter(function(x){return x!==k;}); persistL(); render(true); }
function tick(){
  var now=Date.now(), fired=false;
  L.timers.forEach(function(t){ if(!t.done&&now>=t.end){ t.done=true; fired=true; if(L.alerts.indexOf(t.k)<0) L.alerts.push(t.k); } });
  if(fired){ persistL(); render(true); startAlertLoop(); return; }
  L.timers.forEach(function(t){
    if(t.done) return;
    var left=t.end-now, pct=Math.min(100,Math.max(0,100-left/(t.total*1000)*100));
    document.querySelectorAll('[data-left="'+t.k+'"]').forEach(function(el){ el.textContent=mmss(left); });
    document.querySelectorAll('[data-bar="'+t.k+'"]').forEach(function(el){ el.style.width=pct+'%'; });
  });
}
function renderAlert(){
  var el=document.getElementById('alert');
  if(!L.alerts.length){ el.className=''; el.innerHTML=''; stopAlertLoop(); document.title='Tarif Defterim'; return; }
  var k=L.alerts[0], t=findT(k), r=t&&RB[t.rid];
  el.className='show';
  el.innerHTML='<h1>Süre doldu</h1><p>'+esc(t?t.label:'Zamanlayıcı')+(r?' · '+esc(r.title):'')+'</p><p>'+esc(t?t.msg:'')+'</p>'+
    '<button class="btn" data-act="dismiss" data-k="'+esc(k)+'">Tamam</button><button class="btn ghost" data-act="tadd" data-k="'+esc(k)+'" data-m="1">+1 dk</button>';
  document.title='SÜRE DOLDU – '+(t?t.label:'');
}

/* =================== VIEWS =================== */
function rowHtml(act,k,on,main,small){
  return '<button class="row" role="checkbox" aria-checked="'+on+'" data-act="'+act+'" data-k="'+esc(k)+'"><span class="box">✓</span><span class="txt">'+main+(small?'<small>'+small+'</small>':'')+'</span></button>';
}
function allTags(){ var s={}; RECIPES.forEach(function(r){ r.tags.forEach(function(t){ s[t]=1; }); }); return Object.keys(s).sort(); }
function matches(r){
  var j=jget(r.id);
  if(L.status==='new'&&j.cooked) return false;
  if(L.status==='cooked'&&!j.cooked) return false;
  if(L.tag!=='all'&&r.tags.indexOf(L.tag)<0) return false;
  var q=L.q.trim().toLocaleLowerCase('tr');
  if(q&&(r.title+' '+r.en+' '+r.tags.join(' ')+' '+r.creator).toLocaleLowerCase('tr').indexOf(q)<0) return false;
  return true;
}
function cardsHtml(){
  var list=RECIPES.filter(matches);
  if(!list.length) return '<p class="sub-h">Bu filtreyle tarif yok.</p>';
  return list.map(function(r){
    var j=jget(r.id), on=D.picked.indexOf(r.id)>=0, ph=j.photos[0]&&photoUrl(j.photos[0]);
    var meta=[r.time,r.creator,r.platform].filter(Boolean).join(' · ');
    return '<div class="rc'+(on?' picked':'')+'"><div class="body"><button class="open" data-act="open" data-id="'+r.id+'"><h3>'+esc(r.title)+'</h3><span class="meta">'+esc(meta)+'</span></button>'+
      '<button class="cq" aria-pressed="'+j.cooked+'" data-act="cookedq" data-id="'+r.id+'">'+(j.cooked?'✓ Pişirdim'+(j.rating?' · '+j.rating+'/10':''):'Pişirdim mi? Dokun')+'</button></div>'+
      (ph?'<img class="ph" alt="" src="'+esc(ph)+'">':'')+
      '<button class="add" aria-pressed="'+on+'" data-act="pick" data-id="'+r.id+'"><b>'+(on?'✓':'+')+'</b>'+(on?'Listede':'Listeye ekle')+'</button></div>';
  }).join('');
}
function homeView(){
  var h='<div class="filters" role="group" aria-label="Durum">';
  [['all','Hepsi'],['new','Denenmedi'],['cooked','Pişirdim']].forEach(function(s){ h+='<button aria-pressed="'+(L.status===s[0])+'" data-act="fstatus" data-v="'+s[0]+'">'+s[1]+'</button>'; });
  h+='</div><input id="search" class="field" type="search" placeholder="Tarif ara" value="'+esc(L.q)+'" aria-label="Tarif ara">';
  h+='<div class="filters" role="group" aria-label="Etiket"><button aria-pressed="'+(L.tag==='all')+'" data-act="ftag" data-v="all">Tüm etiketler</button>';
  allTags().forEach(function(t){ h+='<button aria-pressed="'+(L.tag===t)+'" data-act="ftag" data-v="'+esc(t)+'">'+esc(t)+'</button>'; });
  h+='</div><div id="cards">'+cardsHtml()+'</div>';
  return h;
}

/* ----- recipe: prep tab ----- */
function sourceCard(r){
  var h='<div class="card"><div class="kick">Kaynak</div>';
  h+='<p>'+(r.url?'<a href="'+esc(r.url)+'" target="_blank" rel="noopener">'+esc(r.en)+'</a>':esc(r.en))+[r.creator,r.platform,r.dur].filter(Boolean).map(function(x){return ' · '+esc(x);}).join('')+'</p>';
  if(r.verified) h+='<p><span class="tag v">videoda</span> '+esc(r.verified)+'</p>';
  if(r.estimated) h+='<p><span class="tag e">tahmin</span> '+esc(r.estimated)+'</p>';
  return h+'</div>';
}
function prepView(r){
  var p=prepProg(r), pct=Math.round(p.done/p.total*100), srv=D.servings[r.id]||1, f=scaleOf(r);
  var h='<h2>Hazırlık istasyonu</h2><p class="sub-h">'+srv+' kişilik. Ölç, işaretle, sonra pişir.</p>'+sourceCard(r)+
    '<div class="kick">'+p.done+' / '+p.total+' hazır</div><div class="meter"><i style="width:'+pct+'%"></i></div>';
  var d=r.equip.filter(function(e){return L.checks[r.id+'|eq|'+e.id];}).length;
  h+='<div class="sec"><h3>Ekipman</h3><span>'+d+' / '+r.equip.length+' hazır</span></div><div class="rows">';
  r.equip.forEach(function(e){ h+=rowHtml('chk',r.id+'|eq|'+e.id,!!L.checks[r.id+'|eq|'+e.id],'<b>'+esc(e.n)+'</b> <span class="alt">'+esc(e.en)+'</span>','kullanım: '+esc(e.use)); });
  h+='</div>';
  r.parts.forEach(function(P){
    var items=[]; r.ings.forEach(function(g){ g.uses.forEach(function(u){ if(u.p===P.id) items.push([g,u]); }); });
    var dn=items.filter(function(x){return L.checks[chkKey(r,x[0].i,P.id)];}).length;
    h+='<div class="sec"><h3>'+esc(P.name)+'</h3><span>'+dn+' / '+items.length+'</span></div><p class="sub-h">'+esc(P.hint)+'</p><div class="rows">';
    items.forEach(function(x){
      var g=x[0],u=x[1],c=CAT[g.i], q=c.fam==='p'?u.q:u.q*f;
      var note=[u.note||'', !u.note&&g.note?g.note:'', g.opt?'isteğe bağlı':''].filter(Boolean).join(' · ');
      h+=rowHtml('chk',chkKey(r,g.i,P.id),!!L.checks[chkKey(r,g.i,P.id)],'<b>'+fmtQ(g.i,q)+'</b> '+esc(c.tr)+' <span class="alt">'+esc(c.en)+'</span> '+tagHtml(g),esc(note));
    });
    h+='</div>';
  });
  return h+'<div style="margin-top:16px"><button class="btn sm" data-act="resetchk">İşaretleri temizle</button></div>';
}

/* ----- recipe: cook tab ----- */
function timerBlock(r,st){
  var tm=st.timer, k=tkey(r.id,tm.key), t=findT(k);
  if(!t) return '<div class="tstart">'+tm.presets.map(function(m){ return '<button class="btn pri" data-act="tstart" data-sid="'+st.id+'" data-key="'+tm.key+'" data-label="'+esc(tm.label)+'" data-min="'+m+'">Başlat '+m+' dk</button>'; }).join('')+'</div>';
  if(t.done) return '<div class="tcard done"><div class="kick">'+esc(t.label)+'</div><div class="tbig">Bitti</div><div class="trow"><button class="btn sm" data-act="tadd" data-k="'+esc(k)+'" data-m="1">+1 dk</button><button class="btn sm" data-act="tcancel" data-k="'+esc(k)+'">Temizle</button></div></div>';
  return '<div class="tcard"><div class="kick">'+esc(t.label)+'</div><div class="tbig" data-left="'+esc(k)+'">'+mmss(t.end-Date.now())+'</div><div class="bar"><i data-bar="'+esc(k)+'"></i></div><div class="trow"><button class="btn sm" data-act="tadd" data-k="'+esc(k)+'" data-m="1">+1 dk</button><button class="btn sm" data-act="tcancel" data-k="'+esc(k)+'">İptal</button></div></div>';
}
function stationHtml(r,st){
  var p=prepProg(r);
  return '<p class="lead"><b>'+p.done+' / '+p.total+'</b> hazır.</p><ul class="big">'+st.station.map(function(s){ return '<li>'+esc(s)+'</li>'; }).join('')+
    '</ul><div class="tstart"><button class="btn pri" data-act="rtab" data-v="prep">İstasyonu aç</button></div>';
}
function cookView(r){
  var n=r.steps.length, i=Math.min(Math.max(L.step[r.id]||0,0),n-1), st=r.steps[i];
  var prog=r.steps.map(function(_,k){return '<i class="'+(k<=i?'on':'')+'"></i>';}).join('');
  var body=st.station?stationHtml(r,st):fill(r,st.html);
  var h='<div class="kick">Adım '+(i+1)+' / '+n+'</div><div class="prog">'+prog+'</div><h2>'+esc(st.title)+'</h2>'+body;
  if(st.timer) h+=timerBlock(r,st);
  return h;
}

/* ----- shopping rows (shared by recipe tab and combined list) ----- */
function shopRows(m,showBy){
  var ids=Object.keys(m), h='';
  var open=ids.filter(function(id){return !D.have[id];}), have=ids.filter(function(id){return D.have[id];});
  AISLES.forEach(function(A){
    var list=open.filter(function(id){return CAT[id].aisle===A[0];}).sort(function(a,b){return CAT[a].tr.localeCompare(CAT[b].tr,'tr');});
    if(!list.length) return;
    var got=list.filter(function(id){return D.bought[id];}).length;
    h+='<div class="sec"><h3>'+A[1]+'</h3><span>'+got+' / '+list.length+'</span></div><div class="rows">'+list.map(function(id){ return shopItem(id,m[id],showBy); }).join('')+'</div>';
  });
  if(have.length){
    h+='<div class="sec"><h3>Evde var</h3><span>'+have.length+' kalem</span></div><div class="rows">'+have.map(function(id){
      return '<div class="item"><div class="row" style="min-height:52px;font-size:17px"><span class="txt"><b>'+esc(CAT[id].tr)+'</b> <span class="alt">'+fmtTotal(id,m[id].tot)+'</span></span></div><button class="have" aria-pressed="true" data-act="have" data-id="'+id+'">Evde yok</button></div>';
    }).join('')+'</div>';
  }
  if(!ids.length) h+='<p class="sub-h">Alınacak bir şey yok.</p>';
  return h;
}
function shopItem(id,e,showBy){
  var c=CAT[id], by='';
  if(showBy) by=e.by.map(function(b){ return esc(RB[b.rid].title)+' '+fmtQ(id,b.q); }).join(' · ');
  if(e.opt) by=(by?by+' · ':'')+'isteğe bağlı';
  var main='<b>'+fmtTotal(id,e.tot)+'</b> '+esc(c.tr)+' <span class="alt">'+esc(c.en||'')+'</span>';
  return '<div class="item">'+rowHtml('bought',id,!!D.bought[id],main,by)+'<button class="have" aria-pressed="false" data-act="have" data-id="'+id+'">Evde var</button></div>';
}
function shopTab(r){
  var m=need([r.id]), on=D.picked.indexOf(r.id)>=0;
  return '<h2>Alışveriş</h2><p class="sub-h">'+(D.servings[r.id]||1)+' kişilik için bu tarifte alınacaklar.</p>'+
    '<button class="btn sm '+(on?'on':'pri')+'" style="width:100%" data-act="pick" data-id="'+r.id+'">'+(on?'Birleşik listede ✓ (çıkar)':'Birleşik alışveriş listesine ekle')+'</button>'+
    optToggle()+shopRows(m,false);
}
function optToggle(){ return '<div style="margin:14px 0 0"><button class="btn sm" style="width:100%" data-act="opt" aria-pressed="'+D.opt+'">İsteğe bağlı malzemeler: '+(D.opt?'dahil':'hariç')+'</button></div>'; }

/* ----- combined list ----- */
function shopView(){
  var picked=D.picked.filter(function(id){return RB[id];}), m=need(picked), ids=Object.keys(m);
  var open=ids.filter(function(id){return !D.have[id];}), got=open.filter(function(id){return D.bought[id];}).length;
  var h='<h2>Alışveriş listesi</h2>';
  if(!picked.length) return h+'<div class="card"><p>Henüz tarif seçmedin. Defterde bir tarifin yanındaki <b>+</b> düğmesine bas; seçtiğin tüm tariflerin malzemeleri burada tek listede toplanır.</p></div><button class="btn pri" style="width:100%" data-act="home">Deftere dön</button>';
  h+='<p class="sub-h">'+picked.length+' tarif · '+open.length+' kalem · '+got+' alındı</p><div class="meter"><i style="width:'+(open.length?Math.round(got/open.length*100):0)+'%"></i></div>';
  h+='<div class="sec"><h3>Seçilen tarifler</h3><span>kişi sayısı</span></div>';
  picked.forEach(function(id){
    var r=RB[id], s=D.servings[id]||1;
    h+='<div class="pick"><b>'+esc(r.title)+'</b><button class="icon" aria-label="Listeden çıkar" data-act="pick" data-id="'+id+'">×</button><div class="seg sm" role="group" aria-label="Kişi sayısı">'+[1,2,3,4].map(function(n){ return '<button aria-pressed="'+(s===n)+'" data-act="srvof" data-id="'+id+'" data-n="'+n+'">'+n+'</button>'; }).join('')+'</div></div>';
  });
  h+=optToggle()+shopRows(m,true);
  h+='<div class="trow" style="margin-top:20px"><button class="btn sm" data-act="copy">Metin olarak kopyala</button><button class="btn sm" data-act="clearbought">Alınanları temizle</button></div>';
  return h;
}
function listText(){
  var m=need(D.picked.filter(function(id){return RB[id];})), out=[];
  AISLES.forEach(function(A){
    var l=Object.keys(m).filter(function(id){return !D.have[id]&&!D.bought[id]&&CAT[id].aisle===A[0];}).sort(function(a,b){return CAT[a].tr.localeCompare(CAT[b].tr,'tr');});
    if(!l.length) return; out.push(A[1].toUpperCase()); l.forEach(function(id){ out.push('- '+CAT[id].tr+': '+fmtTotal(id,m[id].tot)); }); out.push('');
  });
  return out.join('\n').trim();
}

/* ----- journal tab ----- */
function journalView(r){
  var j=jget(r.id), h='<h2>Günlük</h2><p class="sub-h">Bu tarifi pişirdin mi, nasıl oldu?</p>';
  h+='<button class="btn '+(j.cooked?'on':'pri')+'" style="width:100%" data-act="cooked" aria-pressed="'+j.cooked+'">'+(j.cooked?'Pişirdim ✓':'Pişirdim olarak işaretle')+'</button>';
  if(j.cooked){
    h+='<div class="sec"><h3>Tarih</h3><span>isteğe bağlı</span></div><input id="jdate" class="field" type="date" value="'+esc(j.date)+'" data-act="jdate" aria-label="Pişirme tarihi">';
  }
  h+='<div class="sec"><h3>Puan</h3><span>'+(j.rating?j.rating+' / 10':'puan verilmedi')+'</span></div><div class="rate" role="group" aria-label="Puan">';
  for(var n=1;n<=10;n++) h+='<button aria-pressed="'+(j.rating===n)+'" data-act="rate" data-n="'+n+'">'+n+'</button>';
  h+='</div><div class="sec"><h3>Notlar</h3></div><textarea id="jnotes" class="field" placeholder="Ne değiştirdin, tadı nasıldı, bir dahaki sefere ne yapacaksın?" aria-label="Notlar">'+esc(j.notes)+'</textarea>';
  h+='<div class="sec"><h3>Fotoğraflar</h3><span>'+j.photos.length+'</span></div>';
  if(USER){
    h+='<label class="btn sm" style="display:grid;place-items:center;cursor:pointer" for="jfile">Fotoğraf ekle</label><input id="jfile" type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/*" multiple hidden>';
  } else if(SB){
    h+='<p class="sub-h">Fotoğraflar hesabında saklanır. Eklemek için giriş yap.</p><button class="btn sm" style="width:100%" data-act="account">Giriş yap</button>';
  }
  if(j.photos.length) h+='<div class="photos">'+j.photos.map(function(id,i){ var u=photoUrl(id); return '<button data-act="photo" data-i="'+i+'" aria-label="Fotoğrafı büyüt">'+(u?'<img alt="" loading="lazy" src="'+esc(u)+'">':'<span class="sub-h">…</span>')+'</button>'; }).join('')+'</div>';
  return h;
}
function shrink(file,max){
  return new Promise(function(res,rej){
    var img=new Image(), u=URL.createObjectURL(file);
    img.onload=function(){
      var s=Math.min(1,max/Math.max(img.width,img.height)), c=document.createElement('canvas');
      c.width=Math.round(img.width*s); c.height=Math.round(img.height*s);
      c.getContext('2d').drawImage(img,0,0,c.width,c.height); URL.revokeObjectURL(u);
      c.toBlob(function(b){ b?res(b):rej(new Error('toBlob')); },'image/jpeg',0.85);
    };
    img.onerror=function(){ URL.revokeObjectURL(u); rej(new Error('decode')); };
    img.src=u;
  });
}
async function addPhotos(files){
  var rid=L.rid, j=jget(rid), n=0;
  if(!USER) return;
  toast('Yükleniyor…');
  for(var i=0;i<files.length;i++){
    try{
      var blob; try{ blob=await shrink(files[i],1600); }catch(e){ blob=files[i]; }
      var ext=blob.type==='image/png'?'png':blob.type==='image/webp'?'webp':'jpg';
      var path=USER.id+'/'+rid+'/'+Date.now()+'-'+Math.random().toString(36).slice(2,8)+'.'+ext;
      var up=await SB.storage.from('photos').upload(path,blob,{contentType:blob.type||'image/jpeg'});
      if(up.error) throw up.error;
      j.photos.push(path); n++;
    }catch(e){ toast('Fotoğraf yüklenemedi'); }
  }
  if(n){ saveJ(rid); toast(n+' fotoğraf eklendi'); await signPhotos(); render(true); }
}

/* =================== RENDER =================== */
function renderHead(){
  var h='';
  if(L.view==='home'){
    h='<div class="top"><div class="brand">Tarif Defterim<small>'+RECIPES.length+' tarif · '+RECIPES.filter(function(r){return jget(r.id).cooked;}).length+' pişirildi</small></div><button id="syncpill" class="pill" data-act="account">…</button></div>';
  } else if(L.view==='account'){
    h='<div class="top"><button class="icon" data-act="home" aria-label="Deftere dön">‹</button><div class="brand">Hesap</div></div>';
  } else if(L.view==='shop'){
    h='<div class="top"><button class="icon" data-act="home" aria-label="Deftere dön">‹</button><div class="brand">Alışveriş listesi</div></div>';
  } else {
    var r=RB[L.rid];
    h='<div class="top"><button class="icon" data-act="home" aria-label="Deftere dön">‹</button><div class="brand">'+esc(r.title)+'<small>'+esc([r.time,r.creator].filter(Boolean).join(' · '))+'</small></div></div>'+
      '<div class="tabs" role="tablist">'+[['prep','Hazırlık'],['cook','Pişir'],['shop','Alışveriş'],['log','Günlük']].map(function(t){ return '<button class="tab" role="tab" aria-selected="'+(L.rtab===t[0])+'" data-act="rtab" data-v="'+t[0]+'">'+t[1]+'</button>'; }).join('')+'</div>';
    if(L.rtab!=='log'){
      h+='<div class="scaler"><div class="lbl">Kişi</div><div class="seg">'+[1,2,3,4].map(function(n){ return '<button aria-pressed="'+((D.servings[r.id]||1)===n)+'" data-act="serv" data-n="'+n+'">'+n+'</button>'; }).join('')+'</div></div>';
    }
  }
  document.getElementById('head').innerHTML=h; setSync(L.sync);
}
function renderDock(){
  var h='';
  if(L.timers.length) h+='<div class="chips">'+L.timers.map(function(t){
    return '<button class="chip'+(t.done?' done':'')+'" data-act="chipgo" data-k="'+esc(t.k)+'">'+esc(t.label)+' <span '+(t.done?'':'data-left="'+esc(t.k)+'"')+'>'+(t.done?'bitti':mmss(t.end-Date.now()))+'</span></button>';
  }).join('')+'</div>';
  if(L.view==='home'){
    if(D.picked.length) h+='<button class="btn pri" data-act="goshop">Alışveriş listesi · '+D.picked.length+' tarif</button>';
  } else if(L.view==='recipe'){
    var r=RB[L.rid];
    if(L.rtab==='cook'){
      var n=r.steps.length, last=(L.step[r.id]||0)>=n-1;
      h+='<div class="nav"><button class="btn" data-act="back"'+((L.step[r.id]||0)===0?' disabled':'')+'>Geri</button><button class="btn pri" data-act="next">'+(last?'Bitti, günlüğe geç':'İleri')+'</button></div>';
    } else if(L.rtab==='prep'){
      h+='<button class="btn pri" data-act="rtab" data-v="cook">Pişirmeye geç</button>';
    }
  } else if(L.view==='shop' && D.picked.length){
    h+='<button class="btn" data-act="home">Deftere dön</button>';
  }
  document.getElementById('dock').innerHTML=h;
}
function render(keep){
  var main=document.getElementById('view'), top=keep?main.scrollTop:0, r=L.rid&&RB[L.rid];
  if(L.view==='recipe'&&!r){ L.view='home'; }
  renderHead();
  if(L.view==='home') main.innerHTML=homeView();
  else if(L.view==='shop') main.innerHTML=shopView();
  else if(L.view==='account') main.innerHTML=accountView();
  else main.innerHTML=L.rtab==='prep'?prepView(r):L.rtab==='cook'?cookView(r):L.rtab==='shop'?shopTab(r):journalView(r);
  main.scrollTop=top; renderDock(); renderAlert(); renderLb(); tick();
}
function route(){
  var h=location.hash.replace(/^#/,'');
  if(h==='shop'){ L.view='shop'; }
  else if(h==='hesap'){ L.view='account'; }
  else if(h.indexOf('r-')===0&&RB[h.slice(2)]){ var id=h.slice(2); if(L.rid!==id) L.rtab='prep'; L.view='recipe'; L.rid=id; }
  else L.view='home';
  render();
}
function go(h){ if(location.hash.replace(/^#/,'')===h){ route(); } else location.hash=h; }

/* =================== EVENTS =================== */
document.addEventListener('click',function(e){
  var b=e.target.closest('[data-act]'); if(!b||b.tagName==='INPUT') return;
  var a=b.dataset.act, d=b.dataset, r=L.rid&&RB[L.rid];
  switch(a){
    case 'open': L.rtab='prep'; L.rid=d.id; go('r-'+d.id); return;
    case 'home': go(''); return;
    case 'goshop': go('shop'); return;
    case 'account': go('hesap'); return;
    case 'syncnow': pull(); return;
    case 'signout': signOut(); return;
    case 'otpreset': L.otpEmail=''; render(true); return;
    case 'pick':
      var i=D.picked.indexOf(d.id); if(i>=0) D.picked.splice(i,1); else D.picked.push(d.id);
      saveD(); render(true); return;
    case 'fstatus': L.status=d.v; render(true); return;
    case 'ftag': L.tag=d.v; render(true); return;
    case 'rtab': L.rtab=d.v; render(); return;
    case 'serv': D.servings[L.rid]=+d.n; saveD(); render(true); return;
    case 'srvof': D.servings[d.id]=+d.n; saveD(); render(true); return;
    case 'chk': L.checks[d.k]=!L.checks[d.k]; persistL(); render(true); return;
    case 'resetchk': Object.keys(L.checks).forEach(function(k){ if(k.indexOf(L.rid+'|')===0) delete L.checks[k]; }); persistL(); render(true); return;
    case 'bought': D.bought[d.k]=!D.bought[d.k]; saveD(); render(true); return;
    case 'have': D.have[d.id]=!D.have[d.id]; saveD(); render(true); return;
    case 'opt': D.opt=!D.opt; saveD(); render(true); return;
    case 'clearbought': D.bought={}; saveD(); render(true); return;
    case 'copy':
      var txt=listText();
      (navigator.clipboard&&navigator.clipboard.writeText?navigator.clipboard.writeText(txt):Promise.reject()).then(function(){ toast('Liste kopyalandı'); },function(){
        var ta=document.createElement('textarea'); ta.value=txt; ta.className='field'; ta.style.cssText='position:fixed;inset:20% 5% auto;z-index:70;height:50%'; document.body.appendChild(ta); ta.select(); toast('Metni seç ve kopyala'); ta.addEventListener('blur',function(){ ta.remove(); });
      });
      return;
    case 'next': var n=r.steps.length, cur=L.step[r.id]||0; if(cur>=n-1){ L.rtab='log'; } else L.step[r.id]=cur+1; persistL(); render(); return;
    case 'back': L.step[r.id]=Math.max(0,(L.step[r.id]||0)-1); persistL(); render(); return;
    case 'tstart':
      var st=r.steps.filter(function(s){return s.id===d.sid;})[0];
      startTimer(r.id,d.sid,d.key,d.label,+d.min,st.timer.msg); return;
    case 'tadd': addMin(d.k,+d.m); return;
    case 'tcancel': cancelTimer(d.k); return;
    case 'dismiss': L.alerts=L.alerts.filter(function(x){return x!==d.k;}); render(); return;
    case 'chipgo':
      var t=findT(d.k); if(!t) return; L.step[t.rid]=Math.max(0,RB[t.rid].steps.map(function(s){return s.id;}).indexOf(t.sid)); L.rtab='cook'; L.rid=t.rid; persistL(); go('r-'+t.rid); return;
    case 'cooked':
      var j=jget(L.rid); j.cooked=!j.cooked; saveJ(L.rid); render(true); return;
    case 'cookedq': var jq=jget(d.id); jq.cooked=!jq.cooked; saveJ(d.id); render(true); return;
    case 'rate':
      var jr=jget(L.rid); jr.rating=jr.rating===+d.n?0:+d.n; if(jr.rating) jr.cooked=true; saveJ(L.rid); render(true); return;
    case 'photo': openLb(L.rid,+d.i); return;
    case 'lbclose': lbState=null; renderLb(); return;
    case 'lbdel':
      if(!lbState.del){ lbState.del=true; renderLb(); return; }
      var jp=jget(lbState.rid), pid=jp.photos.splice(lbState.idx,1)[0]; saveJ(lbState.rid);
      if(USER&&pid) SB.storage.from('photos').remove([pid]).catch(function(){});
      lbState=null; render(true); return;
  }
});
document.addEventListener('input',function(e){
  var el=e.target;
  if(el.id==='search'){ L.q=el.value; document.getElementById('cards').innerHTML=cardsHtml(); return; }
  if(el.id==='jnotes'){ jget(L.rid).notes=el.value; saveJ(L.rid); return; }
});
document.addEventListener('submit',async function(e){
  var f=e.target; e.preventDefault();
  var btn=f.querySelector('button[type="submit"]'); if(!btn||btn.disabled) return;
  btn.disabled=true;
  try{
    if(f.id==='f-email'){ if(await sendCode(document.getElementById('acc-email').value.trim())) render(true); }
    if(f.id==='f-code') await verifyCode(document.getElementById('acc-code').value.trim());
  }finally{ btn.disabled=false; }
});
document.addEventListener('change',function(e){
  var el=e.target;
  if(el.id==='jdate'){ jget(L.rid).date=el.value; saveJ(L.rid); }
  if(el.id==='jfile'&&el.files&&el.files.length){ addPhotos(Array.prototype.slice.call(el.files)); el.value=''; }
});
document.addEventListener('keydown',function(e){
  if(e.key==='Escape'&&lbState){ lbState=null; renderLb(); return; }
  if(L.view!=='recipe'||L.rtab!=='cook'||/INPUT|TEXTAREA/.test(document.activeElement.tagName)) return;
  if(e.key==='ArrowRight'){ var n=document.querySelector('[data-act="next"]'); if(n) n.click(); }
  if(e.key==='ArrowLeft'){ var p=document.querySelector('[data-act="back"]'); if(p) p.click(); }
});
window.addEventListener('hashchange',route);
/* The wake lock drops whenever the page is hidden, so ask again on return. Audio needs one gesture after a reload. */
function wake(){ try{ if(navigator.wakeLock&&document.visibilityState==='visible') navigator.wakeLock.request('screen').catch(function(){}); }catch(e){} }
document.addEventListener('visibilitychange',function(){
  tick(); wake();
  if(document.visibilityState==='visible'&&USER&&Date.now()-lastPull>15000){ pull(); signPhotos(); }
});
document.addEventListener('pointerdown',ensureAudio,{once:true});
wake();
route();
setInterval(tick,250);
startSync();
