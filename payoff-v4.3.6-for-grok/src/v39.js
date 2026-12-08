/* ===================== V3.9: privacy + data safety, math consistency, calmer screens (override file; engine.js / app.js / tax-withholding.js unchanged) =====================
   Everything here is loaded after v38.js and before events.js. Overrides wrap the earlier functions (var _x=fn; fn=function(){...}).
   Example data only in tests. Sections: P0 (O1 O3 O4 O5), P1 (F1-F10), P2 (S1-S10, O2 O6-O10). */
var V39_UKEY='payoffShare.v39undo';
function v39Esc(s){return esc(String(s==null?'':s));}
function v39Mo(d){return d?d.toLocaleDateString('en-US',{month:'short',year:'numeric'}):'';}
/* ---------- the undo stash: survives a reload, expires after 24 hours, can be erased for good ---------- */
function v39Stash(kind,d,u,m){try{localStorage.setItem(V39_UKEY,JSON.stringify({k:kind,t:Date.now(),d:d,u:u,m:m||''}));}catch(e){}}
function v39StashGet(){try{var s=JSON.parse(localStorage.getItem(V39_UKEY)||'null');if(s&&s.d&&Date.now()-s.t<864e5)return s;if(s)localStorage.removeItem(V39_UKEY);}catch(e){}return null;}
function v39StashClear(){try{localStorage.removeItem(V39_UKEY);}catch(e){}}
function v39Restore(){
  var s=v39StashGet();if(!s)return false;
  try{data=normalize(JSON.parse(s.d));}catch(e){return false;}
  try{if(s.u)V3=v3Clean(JSON.parse(s.u));}catch(e){}
  LASTWIPE=null;v39StashClear();try{v3Save();}catch(e){}save();syncInputs();try{$('onb').close();}catch(e){}
  compute();showTab(data.settings.tab||'today');renderAll();toast('Your data is back');v39BarSync();return true;
}
var _toast39=toast;
toast=function(m,o){if(m==='Your data is back'){v39StashClear();}return _toast39.apply(this,arguments);};

/* ---------- O3: confirm before Delete my data / Clear example data, with Back up first; the Undo survives a reload ---------- */
var _wipe39=wipeAll;
wipeAll=function(msg,keep){
  var ud='',uu='';try{ud=JSON.stringify(data);uu=JSON.stringify(V3);}catch(e){}
  _wipe39.apply(this,arguments);
  if(ud){v39Stash('wipe',ud,uu,msg);LASTWIPE=ud;}
  try{localStorage.removeItem(V39A_KEY);}catch(e){}   /* assumed-paid labels belong to the wiped data */
  v39BarSync();
};
function v39AskWipe(kind){
  var d=$('confirmDlg'),ex=kind==='sample';
  d.innerHTML='<div class="sheet v39cf"><h2 id="confTitle">'+(ex?'Clear the example data?':'Delete all your data?')+'</h2>'+
    '<p style="margin-top:8px">'+(ex?'This removes the made-up example debts, bills and income and starts you fresh.':'This removes your debts, bills, income and logged payments from this device.')+' You can undo it for 24 hours.</p>'+
    '<div class="btns col"><button class="btn primary" type="button" id="v39BkFirst">Back up first</button>'+
    '<button class="btn danger" type="button" id="v39ConfOk">'+(ex?'Clear example data':'Delete my data')+'</button>'+
    '<button class="btn" type="button" id="v39ConfNo">Cancel</button></div><p class="small muted" id="v39BkSt" role="status" style="margin-top:8px"></p></div>';
  $('v39ConfNo').onclick=function(){d.close();};
  $('v39ConfOk').onclick=function(){d.close();wipeAll(ex?'Example data cleared':'All your data was deleted');};
  $('v39BkFirst').onclick=function(){
    var st=$('v39BkSt'),b=$('v39BkFirst'),json=exportJSON();
    function done(){try{markBackup();}catch(e){}b.textContent='✓ Backed up';if(st)st.textContent='Backup saved. Now you can '+(ex?'clear it.':'delete.');}
    try{saveFile(new Blob([json],{type:'application/json'}),'payoff-data-'+iso(today)+'.json','application/json').then(function(r){if(r==='cancelled')return;done();},function(){try{navigator.clipboard.writeText(json).then(done,function(){if(st)st.textContent='Couldn’t save the file. Use Accounts › Back up instead.';});}catch(e){if(st)st.textContent='Couldn’t save the file. Use Accounts › Back up instead.';}});}
    catch(e){if(st)st.textContent='Couldn’t save the file. Use Accounts › Back up instead.';}
  };
  if(!d.open)d.showModal();$('v39ConfNo').focus();
}
document.addEventListener('click',function(e){
  var t=e.target&&e.target.closest?e.target.closest('#deleteBtn,#clearSample,#clearSample2'):null;if(!t)return;
  e.stopImmediatePropagation();e.preventDefault();v39AskWipe(t.id==='deleteBtn'?'delete':'sample');
},true);
/* welcome screen after a wipe: the Undo button also works after a reload, and there is a way to erase the copy for good */
var _renderOnb39=renderOnb;
renderOnb=function(){
  _renderOnb39.apply(this,arguments);
  var s=v39StashGet();if(!s||s.k!=='wipe'||!LASTWIPE)return;
  var r=$('obRestore');if(r){r.textContent='Undo: bring back what I deleted';r.onclick=function(){v39Restore();};}
  if(!$('v39Erase')&&r){var e=document.createElement('button');e.type='button';e.className='lnk';e.id='v39Erase';e.textContent='Erase for good';e.onclick=function(){v39StashClear();LASTWIPE=null;renderOnb();toast('Erased for good');};r.parentNode.insertBefore(e,r.nextSibling);}
};
/* ---------- O4: a replaced plan can be undone (also after a reload) ---------- */
function v39Counts(){
  var lim=0,hold=0,deb=(data.debts||[]).length;(data.debts||[]).forEach(function(d){if(d.limit>0)lim++;});
  try{var pd=PD();Object.keys(pd.done||{}).forEach(function(k){Object.keys(pd.done[k]||{}).forEach(function(q){if(q.indexOf('h:')===0)hold++;});});}catch(e){}
  var inc=data.income||{};
  return {lim:lim,hold:hold,deb:deb,side:inc.extraOn&&inc.rent>0?inc.rent:0,partner:inc.partnerOn&&inc.partnerCheck>0?inc.partnerCheck:0,hist:(data.history||[]).length,bills:(data.bills||[]).length,check:inc.youCheck||0};
}
function v39OwedNow(){var t=0;(data.debts||[]).forEach(function(d){if(d.balance>0)t+=d.balance;});return t;}
/* what the plan would really look like after Replace: apply it, read the date, then put everything back exactly */
function v39DryReplace(snap){
  /* nothing may be written: snapshot every localStorage key and put them all back after the re-render (Keep mine must leave storage byte-identical) */
  var ud=JSON.stringify(data),uu=JSON.stringify(V3),ls={},r={df:null,owed:0},tab=data.settings&&data.settings.tab;
  try{for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);ls[k]=localStorage.getItem(k);}}catch(e){}
  try{shApply(snap);r.df=C.df&&C.df.date?C.df.date:null;(data.debts||[]).forEach(function(d){if(d.balance>0)r.owed+=d.balance;});}catch(e){}
  finally{try{data=normalize(JSON.parse(ud));V3=v3Clean(JSON.parse(uu));}catch(e){}
    try{syncInputs();compute();showTab(tab||'today');renderAll();}catch(e){}
    try{var now=[];for(var j=0;j<localStorage.length;j++)now.push(localStorage.key(j));now.forEach(function(k){if(!(k in ls))localStorage.removeItem(k);});Object.keys(ls).forEach(function(k){if(localStorage.getItem(k)!==ls[k])localStorage.setItem(k,ls[k]);});}catch(e){}}
  return r;
}
var _shShowConfirm39=shShowConfirm;
shShowConfirm=function(){
  _shShowConfirm39.apply(this,arguments);
  try{
    var e=$('shConf');if(!e||!SH_SNAP)return;
    var hide=!!(SH_SNAP.hide&&SH_SNAP.hide.a),n=v39Counts(),sn=SH_SNAP,sOwed=0,sDebts=(sn.or||[]).length,sBills=(sn.it||[]).filter(function(x){return x.k==='b';}).length;
    (sn.or||[]).forEach(function(r){if(r.bal>0)sOwed+=r.bal/100;});
    var dfNow=C.df&&C.df.date?v39Mo(C.df.date):'—',owedNow=v39OwedNow(),dry=v39DryReplace(v38ReadFill(sn)),dfNew=dry.df?v39Mo(dry.df):'—';
    var m=function(v){return money0(v);};   /* V4.3.6: same whole-dollar rule as everywhere else */
    var rows=[['Debts',String(n.deb),String(sDebts)],['Owed',m(owedNow),hide&&!dry.owed?'blank until you fill it in':m(dry.owed||sOwed)],['Debt-free',dfNow,dfNew],['Bills',String(n.bills),String(sBills)]];
    var drop=[];
    if(n.lim)drop.push('Credit limits on '+n.lim+' card'+(n.lim>1?'s':''));
    if(n.hold)drop.push(n.hold+' hold'+(n.hold>1?'s':'')+' for later checks');
    if(n.side)drop.push('Side income ('+m(n.side)+' a month)');
    if(n.partner)drop.push('Partner’s pay and their own budget');
    if(n.hist)drop.push(n.hist+' logged payment'+(n.hist>1?'s':''));
    drop.push('Pay schedule, set-asides and notes');
    var h='<div id="v39Cmp"><table class="v39cmp"><thead><tr><th></th><th>Now on this device</th><th>Shared plan</th></tr></thead><tbody>'+
      rows.map(function(r){return '<tr><th scope="row">'+r[0]+'</th><td>'+v39Esc(r[1])+'</td><td>'+v39Esc(r[2])+'</td></tr>';}).join('')+'</tbody></table>'+
      (dfNow!==dfNew?'<p class="v39mv" id="v39Move"><b>Your debt-free date would move from '+v39Esc(dfNow)+' to '+v39Esc(dfNew)+'.</b></p>':'')+'<div class="v39drop" id="v39Drop"><b>If you replace, these are dropped:</b><ul>'+drop.map(function(x){return '<li>'+v39Esc(x)+'</li>';}).join('')+'</ul><p class="small muted" style="margin:6px 0 0">You can undo it for 24 hours, even after a reload.</p></div></div>';
    var p=e.querySelector('p.small.muted');if(p)p.textContent='Saving this snapshot would replace the plan now on this device.';
    var kb=$('shKeep');if(kb)kb.insertAdjacentHTML('beforebegin',h);
  }catch(x){}
};
var _shDoSave39=shDoSave;
shDoSave=function(force){
  var ud='',uu='',had=shHasLocalPlan();try{ud=JSON.stringify(data);uu=JSON.stringify(V3);}catch(e){}
  var r=_shDoSave39.apply(this,arguments);
  if(force&&had&&ud){v39Stash('replace',ud,uu,'Plan replaced');v39BarSync();toast('Plan replaced',{undo:function(){v39Restore();}});}
  return r;
};

/* ---------- O1: with the passcode lock on, Copy / Messages / QR need a passcode of at least 8 characters ---------- */
var _shOpts39=shOpts;
shOpts=function(){var o=_shOpts39.apply(this,arguments);o.lock=!!($('shLock')&&$('shLock').getAttribute('aria-checked')==='true');return o;};
var _shLink39=shLink;
shLink=async function(opt){opt=opt||{};if(opt.lock&&String(opt.pass==null?'':opt.pass).length<SH_MIN)return {err:'pass-short',obj:null};return _shLink39.apply(this,arguments);};
function v39LockShort(){var o=shOpts();return !!(o.lock&&String(o.pass||'').length<SH_MIN);}
function v39ShareState(){
  var short=v39LockShort(),er=$('shPassErr');
  ['shCopy','shMsg','shQrBtn'].forEach(function(id){var b=$(id);if(!b)return;if(short){b.setAttribute('data-blocked','1');b.setAttribute('aria-describedby','shPassErr');}else{b.removeAttribute('data-blocked');b.removeAttribute('aria-describedby');}b.classList.toggle('v39off',short);});
  if(short&&er&&!er.textContent)er.textContent='Enter a passcode of at least 8 characters to copy, send or show this link. Without one, it would open for anyone.';
  var l=$('shLen');if(l&&short)l.textContent='';
}
var _shRefresh39=shRefreshLink;
shRefreshLink=async function(){await _shRefresh39.apply(this,arguments);v39ShareState();v39SeePreview();};
var _shNeed39=shNeedLink;
shNeedLink=async function(){
  if(v39LockShort()){v39ShareState();var i=$('shPassIn');if(i)try{i.focus();}catch(e){}return null;}
  var L=await _shNeed39.apply(this,arguments);
  if(!L||!L.url)return null;
  if(shOpts().lock&&L.kind!=='p')return null;   /* never hand out an unlocked link when the lock is on */
  return L;
};
/* ---------- O5: Hide amounts also hides the debt-free date; "They will see…" preview ---------- */
var _shSnap39=shSnap;
shSnap=function(opt){var p=_shSnap39.apply(this,arguments);if(opt&&opt.hideAmt){delete p.df;}return p;};
function v39SeePreview(){
  var box=$('v39See');if(!box){var card=document.querySelector('#shSheet .sh-card'),call=card&&card.querySelector('.sh-call.a');if(!card||!call)return;box=document.createElement('div');box.id='v39See';box.className='v39see';box.setAttribute('aria-live','polite');call.parentNode.insertBefore(box,call);}
  var o=shOpts(),hA=o.hideAmt,hN=o.hideNames,sn;try{sn=shSnap({hideAmt:hA,hideNames:hN});}catch(e){return;}
  var names=(sn.or||[]).map(function(r){return r.n;}),items=[];
  items.push('Debt-free date: <b>'+(sn.df?v39Esc(shMd(sn.df)):'hidden')+'</b>');
  items.push((sn.or||[]).length+' debt'+((sn.or||[]).length===1?'':'s')+' in payoff order: <b>'+v39Esc(names.slice(0,3).join(', ')+(names.length>3?', +'+(names.length-3)+' more':''))+'</b>');
  items.push('Dollar amounts and rates: <b>'+(hA?'hidden':'shown')+'</b>');
  items.push('This check’s list: <b>'+((sn.it||[]).length)+' item'+((sn.it||[]).length===1?'':'s')+'</b>, due days '+(hA?'only':'and amounts'));
  items.push(o.lock?'Opens only with your passcode':'Opens for <b>anyone with the link</b>');
  box.innerHTML='<b>They will see…</b><ul>'+items.map(function(x){return '<li>'+x+'</li>';}).join('')+'</ul>';
}
var _shOpen39=shOpen;
shOpen=function(){
  var r=_shOpen39.apply(this,arguments);
  var s=document.querySelector('#shHideA-l'),sub=s&&s.parentNode.querySelector('.muted');if(sub)sub.textContent='No $ amounts, interest rates or debt-free date. Due days still show.';
  v39SeePreview();v39ShareState();
  return r;
};

/* ---------- S1: one slim top bar (saved + example-data + pending Undo), popups above the tab bar that go away in ~3 s ---------- */
(function(){var w=$('saveWrap'),s=$('sampleBar');if(w&&s)w.appendChild(s);
  if(w&&!$('v39Undo')){var u=document.createElement('div');u.id='v39Undo';u.className='v39undo';u.hidden=true;u.setAttribute('role','status');w.appendChild(u);}
  var sb=$('saveTxt');if(sb)sb.textContent='Saved on this device';
  var b=$('saveBar');if(b)b.setAttribute('aria-label','Saved on this device. Open Back up and Restore');
  var sp=document.querySelector('#sampleBar span');if(sp)sp.innerHTML='<b>Example data</b><span class="v39lg"> · made up</span>';
  var cs=$('clearSample');if(cs){cs.textContent='Clear';cs.setAttribute('aria-label','Clear example data');}
})();
function v39BarSync(){
  var u=$('v39Undo');if(!u)return;var s=v39StashGet();
  if(s&&s.k==='replace'&&hasPlan()){u.hidden=false;u.innerHTML='<span>Your plan was replaced.</span><button type="button" class="btn" id="v39UndoGo">Undo</button><button type="button" class="lnk" id="v39UndoX" aria-label="Dismiss">✕</button>';
    $('v39UndoGo').onclick=function(){v39Restore();};$('v39UndoX').onclick=function(){v39StashClear();v39BarSync();};}
  else{u.hidden=true;u.innerHTML='';}
}
toast=(function(prev){return function(m,o){
  var r=prev.apply(this,arguments);o=o||{};var t=$('toast');
  clearTimeout(toastT);toastT=setTimeout(function(){t.classList.remove('show');toastUndo=null;},o.undo?5500:3000);
  return r;};})(toast);
var _showTab39=showTab;
showTab=function(t){var r=_showTab39.apply(this,arguments);if(!toastUndo){var e=$('toast');if(e)e.classList.remove('show');}return r;};
/* ---------- boot: pick up an Undo that survived a reload ---------- */
setTimeout(function(){
  var s=v39StashGet();
  if(s&&s.k==='wipe'&&!LASTWIPE&&!(data&&data.settings&&data.settings.onboarded)){LASTWIPE=s.d;try{if($('onb').open)renderOnb();}catch(e){}}
  v39BarSync();
},0);

/* =====================================================================================================================
   P1: TODAY + CALENDAR MATH AND CONSISTENCY (F1–F10)
   ===================================================================================================================== */
/* ---------- F1: one partner on/off setting. Partner pay counts when Partner’s pay is on, has an amount and a payday: on Today AND on Calendar ---------- */
var _CALD39=CALD;
CALD=function(){var c=_CALD39.apply(this,arguments);if(c&&c.f)c.f.partner=true;return c;};
function v39Deps(P){return (P&&P.ck&&P.ck.list)||[];}
function v39DepOf(P,d){var k=iso(d),L=v39Deps(P);for(var i=0;i<L.length;i++)if(iso(L[i].date)===k)return L[i];return null;}
function v39PartnerOnly(P,d){var e=v39DepOf(P,d);return !!(e&&e.partner&&!e.you);}
function v39DepName(P,d){return v39PartnerOnly(P,d)?'Partner’s pay, '+dShort(d):dShort(d)+' check';}
/* rename partner-only deposits in a piece of Today text: "Your Dec 26 check" / "the Dec 26 check" -> "Partner’s pay, Dec 26" (V4.3.3: including the short-check warning) */
function v39RenameDeps(P,h){
  /* (V4.3.3: only the user own deposits keep "Your ... check will be"; see below) */
  var keep=[],pOnly={};v39Deps(P).forEach(function(e){if(e.partner&&!e.you)pOnly[dShort(e.date)]=1;});
  /* V4.3.3: the "Your Dec 26 check will be $X short" warning stays "Your ... check" only for the user's own deposits; a partner-only deposit is named "Partner’s pay, Dec 26" everywhere */
  h=h.replace(/Your ([A-Z][a-z]{2} \d{1,2}) check will be/g,function(m,ds){if(pOnly[ds])return m;keep.push(m);return '\u0000K'+(keep.length-1)+'\u0000';});
  v39Deps(P).forEach(function(e){if(!(e.partner&&!e.you))return;var ds=dShort(e.date),nm='Partner’s pay, '+ds;
    h=h.replace(new RegExp('(Your|your|the|The) '+ds+' check','g'),nm).replace(new RegExp('(^|[^\\w’,]) ?'+ds+' check','g'),function(m,p){return p+(p?' ':'')+nm;});});
  h=h.replace(/\u0000K(\d+)\u0000/g,function(m,i){return keep[+i];});
  return h;
}
/* the deposits that make up a month, for "1 of 3 December paydays: Dec 4, Dec 18, Partner’s pay, Dec 26" */
function v39MonthPaydays(D){
  var M1=new Date(D.getFullYear(),D.getMonth(),1),M2=new Date(D.getFullYear(),D.getMonth()+1,1),dep=pdDeposits(M1,M2);
  return dep.map(function(x){return (x.partner&&!x.you?'Partner’s pay, ':'')+dShort(x.date);});   /* V4.3.4 (N6): same phrase as V4.3.3 uses everywhere else */
}
/* ---------- the cushion can cover a short check in one tap (stored in the check's own "done" record, so it survives a reload) ---------- */
var _pdHeldIn39=pdHeldIn;
pdHeldIn=function(T,ex){
  var r=_pdHeldIn39.apply(this,arguments),pd=PD(),add=0;
  Object.keys(pd.done||{}).forEach(function(DS){if(DS>T)return;var h=pd.done[DS]['cuse:'+T];if(h&&h.a>0)add+=Math.round(h.a*100);});
  return add?{c:r.c+add,from:r.from}:r;
};
function v39CuseFor(DS){var pd=PD(),a=0;Object.keys(pd.done||{}).forEach(function(k){if(k>DS)return;var h=pd.done[k]['cuse:'+DS];if(h&&h.a>0)a+=h.a;});return a;}
function v39UseCushion(T,amt){
  var P=pdBuild();if(!P)return;var DS=iso(P.D),pd=PD(),dn=pdDone(DS),have=pd.cushHave-(P.cuDone?P.cuDone/100:0);
  var use=Math.min(Math.round(amt*100)/100,Math.max(0,pd.cushHave));if(!(use>0))return;
  var key='cuse:'+T,prev=dn[key]&&dn[key].a||0;dn[key]={a:Math.round((prev+use)*100)/100,h:''};pd.cushHave=Math.round((pd.cushHave-use)*100)/100;
  save();renderAll();
  toast('Used '+money2(use)+' of your cushion',{undo:function(){var d2=pdDone(DS);if(prev>0)d2[key]={a:prev,h:''};else delete d2[key];PD().cushHave=Math.round((PD().cushHave+use)*100)/100;save();renderAll();}});
}
/* ---------- helpers for Today ---------- */
function v39FirstPayoff(){
  var s=C&&C.cur&&C.cur.sim;if(!s||!s.per)return null;var best=null;
  Object.keys(s.per).forEach(function(id){var p=s.per[id],m=p&&p.payoff;if(!(m>0))return;var d=debtById(id);if(!d||!(d.balance>0.005))return;if(!best||m<best.m)best={m:m,id:id,name:shortName(id)};});
  if(best){var dt=new Date(today.getFullYear(),today.getMonth()+best.m,1);best.date=dt;}
  return best;
}
function v39Left(){return C&&C.total!=null?C.total:0;}
function v39NextText(P){
  var key=pdNextKey(P);if(!key)return null;var f=pdFind(P,key);if(!f)return null;
  if(f.t==='item'&&f.it.kind==='min'){var d=debtById(f.it.id);return 'Log '+pdM(f.it.c)+' to '+(d?shortName(d.id):f.it.name);}
  if(f.t==='x'){return 'Log '+pdM(f.x.amt)+' to '+shortName(f.x.id);}
  if(f.t==='item'&&f.it.kind==='sa')return 'Set aside '+pdM(f.it.c)+' for '+f.it.name;
  if(f.t==='item')return 'Mark '+f.it.name+' paid ('+pdM(f.it.c)+')';
  if(f.t==='h')return 'Hold '+pdM(f.h.amt)+' for '+v39DepName(P,parseISO(f.h.t));
  if(f.t==='cu')return 'Top up your cushion ('+pdM2(P.r.cush)+')';
  return null;
}
/* ---------- the Today card (V4.2.1: generate-once from P — no DOM parse/patch) ---------- */
var _pdHtml39=pdHtml;
pdHtml=function(P){
  try{return v39EmitToday(P);}catch(e){if(window.console)console.error(e);try{return _pdHtml39.apply(this,arguments);}catch(e2){return '';}}
};
/* Alias kept for v40 enhance hook list / older call sites. */
function v39TodayCard(P,h){try{return v39EmitToday(P);}catch(e){return h||'';}}
function pd0Have(P){return Math.max(0,Math.round((PD().cushHave-(P.cuDone?P.cuDone/100:0))*100)/100);}
function v39CuFixBtn(T,need,have){
  return have>0?'<button type="button" class="btn v39fix" data-v39fix="cush" data-t="'+T+'" data-amt="'+Math.min(have,need/100)+'">Use '+money0(Math.min(have,need/100))+' of my cushion</button>':'<button type="button" class="btn v39fix" data-pdgo="set">Open “Split this check”</button>';
}
function v39CoachHtml(P){
  /* V4.3: money-app speech — one next-up strip (Copilot/Undebt/Rocket payday clarity). */
  var nt=v39NextText(P),r=P.r;
  if(r.short>0)return '<p class="v39coach" id="v39Coach" role="status"><b>Short this check.</b> '+(nt?'Next up: '+esc(nt)+'.':'See ways to cover below.')+'</p>';
  if(!nt)return '<p class="v39coach" id="v39Coach" role="status"><b>You’re clear</b> for this check.</p>';
  var match=false;
  try{if(typeof v38Target==='function'&&r.extras&&r.extras[0]&&!r.extras[0].done&&r.extras[0].id===v38Target())match=true;}catch(e){}
  return '<p class="v39coach" id="v39Coach" role="status"><b>Next up:</b> '+esc(nt)+(match?' · On Plan pace':'')+'</p>';
}
function v39PrepSpecs(P){
  var rows=pdRowSpecs(P),D=P.D,nt=v39NextText(P),mo=D.toLocaleDateString('en-US',{month:'long'}),days=v39MonthPaydays(D);
  rows.forEach(function(o){
    if(o.info)return;
    var it=P.items.filter(function(x){return x.okey===o.key;})[0];
    if(it&&it.kind==='sa'){
      o.name=esc(it.pb?'Partner’s own budget':it.name);
      o.sub=v41Pill(it.paid?'in':'plain',it.paid?'Paid':'Set aside')+' <span class="pdr-d">('+it.sa.i+' of '+it.sa.n+' '+mo+' paydays: '+days.join(', ')+')'+(it.pb?' · their own spending':'')+'</span>';
    }
  });
  var unpaid=rows.filter(function(o){return !o.info&&!o.paid;}),firstKey=unpaid[0]&&unpaid[0].key,showAll=!!window.__payoffAccAll;
  var vis={};if(!showAll)unpaid.slice(0,3).forEach(function(o){vis[o.key]=1;});
  rows.forEach(function(o){
    if(o.info){if(!showAll)o.hide=1;return;}
    /* Coach strip owns the next-action sentence; row chip stays a short Paid affordance (aria still names the next log). */
    if(o.paid)o.chip='Paid · tap to undo';
    else{o.chip='Mark paid';}   /* V4.3.4 (N4): no labOverride, so the row's spoken name is "Mark paid: <bill> <amount>", matching its visible chip (the coach strip still says "Next up") */
    if(!showAll&&!vis[o.key])o.hide=1;
  });
  return {rows:rows,unpaid:unpaid,vis:vis,showAll:showAll};
}
function v39EmitRows(P,prep){
  var n=0;
  return prep.rows.map(function(o){
    if(o.info){
      return '<li class="pdr info"'+(o.hide?' data-v39x="1" hidden':'')+'><div class="pdr-b"><span class="pdn" aria-hidden="true">–</span><span class="pdr-tx"><span class="pdr-n">'+o.name+'</span><span class="pdr-s">'+v41Pill('zero','Off')+' <span class="pdr-d">'+o.sub+'</span></span></span><b class="num pdr-v">$0</b></div></li>';
    }
    if(!o.paid)n++;
    return pdRow(n,o);
  }).join('');
}
function v39EmitToday(P){
  /* V4.3 sensible IA (generate-once): this-check amount → coach → list → next → free;
     win / standings / month-vs-check stay supportive, not competing. */
  var r=P.r,D=P.D,DS=iso(D),prep=v39PrepSpecs(P),nt=v39NextText(P),have=pd0Have(P),a=pdAheadInfo(P);
  var doneN=0,doneC=0,tot=0;
  prep.rows.forEach(function(o){if(o.info)return;tot++;if(o.paid){doneN++;doneC+=o.c||0;}});
  var moreC=0;prep.unpaid.slice(3).forEach(function(o){moreC+=o.c||0;});
  var hidN=prep.showAll?0:prep.rows.filter(function(o){return !!o.hide;}).length;

  var win=v39FirstPayoff(),df=C.df&&C.df.date?v39Mo(C.df.date):null,wn='';
  if(win)wn='<div class="v39win" id="v39Win" role="note"><span class="v39w-i" aria-hidden="true">★</span><span><b>First payoff in '+plural(win.m,'month')+'</b>: '+v39Esc(win.name)+' by '+v39Esc(v39Mo(win.date))+'</span></div>';
  /* Quiet standings only — check amount lives in #pdAmt (PocketGuard/Rocket payday primacy). */
  var hero='<p class="v39hero" id="v39Hero">'+(df?'Debt-free <b>'+v39Esc(df)+'</b> · ':'')+'<b>'+money0(v39Left())+'</b> left on cards and loans</p>';
  var coach=v39CoachHtml(P);
  var pg='<div class="v39prog" id="v39Prog"'+(tot?'':' hidden')+'><div class="v39pbar" aria-hidden="true"><i style="width:'+(tot?Math.round(100*doneN/tot):0)+'%"></i></div><span>'+doneN+' of '+tot+' done'+(doneC>0?' · '+pdM(doneC)+' logged':'')+'</span></div>';

  var h='<section class="pdp'+(r.short?' short':'')+'" id="pdPlan" aria-labelledby="pdH">';
  h+='<div class="pdp-hd"><h2 id="pdH" class="pdp-t">This paycheck</h2><button type="button" class="lnk pdp-set" data-pdgo="set" aria-label="Split this check">Split this check</button></div>';
  var kk=v39PartnerOnly(P,D)?'Partner’s pay, '+dShort(D):esc(dShort(D))+' check';
  h+='<div class="pdp-top"><div class="pdp-k">'+kk+' · take-home</div><b class="num pdp-amt" id="pdAmt">'+pdM(r.check)+'</b></div>';
  var sub=[];if(P.dep.you&&P.dep.partner)sub.push('Your '+pdM(P.dep.you)+' + partner’s '+pdM(P.dep.partner));
  if(P.otC)sub.push('Includes '+pdM(P.otC)+' overtime you marked received');if(P.dep.partner&&!P.dep.you)sub.push('Partner’s check');if(P.held&&P.held.c)sub.push('Includes '+pdM(P.held.c)+' held from your '+P.held.from.map(function(x){return esc(dShort(parseISO(x)));}).join(' and ')+' check');sub.push('<span class="nw">Covers '+esc(dShort(D))+(diffDays(D,P.D2)>1?' – '+esc(dShort(addDays(P.D2,-1))):' only')+'</span>');sub.push('<span class="nw">next check '+esc(dWk(P.D2))+'</span>');
  h+='<div class="pdp-sub">'+sub.join(' · ')+'</div>';
  h+=coach;

  if(P.otWait.length){var w=0;P.otWait.forEach(function(x){w+=c36(x.amount);});
    h+='<p class="pdp-note" id="pdOtWait">'+pdM(w)+' overtime isn’t counted yet. It’s added to this check once you mark it received on Calendar.<span class="v39fixrow"><button type="button" class="btn v39fix" data-go="cal">Mark received on Calendar</button></span></p>';}
  if(P.before.length){var b=0,bx=0,bxIds={};P.before.forEach(function(it){b+=c36(it.amt);if(it.xtra>0){bx+=c36(it.xtra);bxIds[it.id]=1;}});
    /* V4.3.2 (N1): "still due" is the required amounts only; extra the plan wants to send before payday is said separately and is not counted as due */
    var bxN=Object.keys(bxIds),bxTxt=bx>0?' Your plan would also put an extra '+pdM(bx)+' on '+(bxN.length===1?esc(shortName(bxN[0])):'your cards and loans')+' in that stretch, but that part is not due.':'';
    h+='<p class="pdp-note" id="pdBefore">Before then: '+pdM(b)+' ('+plural(P.before.length,'item')+') is still due by '+esc(dShort(addDays(D,-1)))+' from your current check.'+bxTxt+'<span class="v39fixrow"><button type="button" class="btn v39fix" data-v39fix="due">Show what’s due</button></span></p>';}
  if(r.short)h+='<div class="pd-tight" role="note" id="pdTight"><b>Tight check: '+pdM(r.short)+' short.</b> Bills and minimums due before your next check come to '+pdM(r.step1)+'. Here’s the order that keeps everything on time.<span class="v39fixrow">'+v39CuFixBtn(DS,r.short,have)+'</span></div>';
  var ahead=pdAheadHtml(P);
  if(ahead){
    var T2=a&&a.st&&a.st[0]?iso(a.st[0].D):(r.short?DS:null),need2=a&&a.st&&a.st[0]?a.st[0].c:r.short;
    if(T2)ahead=ahead.replace(/<\/div>$/,'<span class="v39fixrow">'+v39CuFixBtn(T2,need2,have)+'</span></div>');
    h+=ahead;
  }
  var shortNow=r.short>0||(a&&a.st&&a.st.length),mon=C.cash?Math.round(C.cash.avail):null,chk=Math.round(Math.max(0,r.free)/100);
  if(mon!=null&&(shortNow||mon!==chk)){var ex;
    if(shortNow&&mon>=0){var gap=r.short>0?r.short:(a.st[0]?a.st[0].c:0);
      ex='Accounts, whole month: <b>'+money0(C.cash.avail)+' per month</b> left for debt, after bills and before minimums, and it works. Today looks at this check alone, and it comes up <b>'+pdM(gap)+' short '+(r.short>0?'for this check':'on the '+esc(dShort(a.st[0].D))+' check')+'</b> because bills land before the next check.';}   /* V4.3.1 (B8): name the check that is short; "this check" only when it is this one */
    else ex='Accounts, whole month: <b>'+(mon<0?money0(-mon)+' per month</b> short':money0(mon)+' per month</b> left for debt')+', after bills and before minimums. Today, this check alone: <b>'+pdM(Math.max(0,r.free))+' per check</b> free after bills, minimums, set-asides'+(r.hold||r.cush?', holds, cushion':'')+(r.extra?' and extra to debt':'')+'. They count different stretches of time, so the numbers differ.';
    h+='<details class="v39expl-det" id="v39WholeDet"><summary class="v39expl-sum">Why month and this check differ</summary><p class="v39expl" id="v39Whole">'+ex+'</p></details>';}

  h+=pg;
  var rowHtml=v39EmitRows(P,prep);
  h+=rowHtml?'<ol class="pdl" id="pdList">'+rowHtml+'</ol>':'<p class="pdp-note" id="pdNone">Nothing is due from this check.</p>';
  if(rowHtml&&hidN){var lab=prep.unpaid.length>3?'+'+(prep.unpaid.length-3)+' more ('+pdM(moreC)+') · Show all':'Show '+hidN+' done · Show all';
    h+='<button type="button" class="v39more" id="v39More" aria-expanded="false" data-v39more="1" data-lab="'+esc(lab)+'">'+lab+'</button>';}

  var next=pdNextKey(P);
  if(next)h+='<button type="button" class="btn primary pd-next" id="pdNext" data-pdtick="'+esc(next)+'">'+(nt||'Mark the next one done')+'</button>';
  else if(P.items.length||r.cush||r.extras.length)h+='<p class="pd-all" id="pdAll">You’re clear for this check. Nice work.</p>';

  var fl=r.free<0?'Short':'Free to spend',fs=r.free<0?'this check comes up short by':'safe until the next payday, after this list';
  h+='<div class="v39pin" id="v39Pin"><div class="pd-free'+(r.free<0?' neg':'')+'" id="pdFree"><div><div class="pd-fl">'+fl+'</div><div class="pd-fs">'+fs+'</div></div><b class="num pd-fv" id="pdFreeV">'+pdM(r.free)+'</b></div>';
  h+='<div class="pd-sum" id="pdSum">Adds up to this check: '+pdM2(r.sum)+'</div></div>';
  if(r.short){h+='<h3 class="pd-oh" id="pdOptH">Ways to cover the '+pdM(r.short)+'</h3><ol class="pdo" id="pdOpts">'+pdOptions(P).map(function(o){return '<li class="'+(o.ok?'':'no')+'" data-opt="'+o.k+'"><b>'+o.t+'</b><span>'+o.s+'</span></li>';}).join('')+'</ol>';
    h+='<p class="pd-never" id="pdNever">Every minimum stays on time. Never skip one: a 30-day late payment hurts your credit score far more than a short week.</p>';}

  h+=wn+hero;  /* supporting standings after the action surface */
  var pace=r.extras.length?pdPlanPace():null;
  if(rowHtml&&pace)h+='<p class="pdp-note pd-pace" id="pdPace">Plan pace: about '+money0(pace.per)+' extra per check on average ('+money0(pace.extraMo)+'/mo). Minimums not included.</p>';
  h+=pdInsights(P);
  h+='</section>';
  return v39RenameDeps(P,h);
}
document.addEventListener('click',function(e){
  var m=e.target&&e.target.closest?e.target.closest('[data-v39more]'):null;
  if(m){e.preventDefault();e.stopPropagation();var on=m.getAttribute('aria-expanded')!=='true';m.setAttribute('aria-expanded',on?'true':'false');
    document.querySelectorAll('#pdList > li[data-v39x]').forEach(function(l){l.hidden=!on;});
    m.textContent=on?'Show less':(m.dataset.lab||m.textContent);return;}
  var f=e.target&&e.target.closest?e.target.closest('[data-v39fix]'):null;
  if(f){e.preventDefault();e.stopPropagation();var k=f.dataset.v39fix;
    if(k==='cush')v39UseCushion(f.dataset.t,parseFloat(f.dataset.amt));
    else if(k==='due'){var d=$('payDet');if(d){d.open=true;d.scrollIntoView({block:'start',behavior:'auto'});}}}
},true);
/* progress line after each logged payment */
var _pdTick39=pdTick;
pdTick=function(key){
  var r=_pdTick39.apply(this,arguments);
  try{var P=pdBuild();if(P){var li=0,n=0;v39PrepSpecs(P).rows.forEach(function(o){if(o.info)return;n++;if(o.paid)li++;});var nx=pdNextKey(P),msg=$('toastT').textContent;
    if(msg&&!/ left$/.test(msg)&&/^(Logged|Marked|Set aside|Holding|Used)/.test(msg)){$('toastT').textContent=msg+' · '+li+' of '+n+' done';}}}catch(e){}
  return r;
};

/* ---------- F2: Calendar pay periods count things the way Today does (set-asides, boundary items), so the numbers match ---------- */
function v39ItemCat(it){return it.kind==='sa'?'sa':(it.kind==='min'?'debts':'bills');}
function v39PeriodsToday(){
  var P=pdBuild();if(!P)return null;
  var L=P.ck.list,i0=L.indexOf(P.dep),out={};
  /* the current check straight from the Today plan (the same items, the same cents) */
  var cur={D:P.D,check:P.r.check,bills:0,debts:0,sa:0,hold:P.r.hold||0,cush:P.r.cush||0,extra:P.r.extra||0,free:P.r.free,step1:P.r.step1,cur:true};
  P.items.forEach(function(it){cur[v39ItemCat(it)]+=it.c;});out[iso(P.D)]=cur;
  var seen={};P.items.forEach(function(it){seen[it.okey]=1;});
  for(var k=i0+1;k<L.length-1&&L[k].date<addDays(P.D,100);k++){
    var D=L[k].date,D2=L[k+1].date,DS=iso(D),dn=PD().done[DS]||{},e={D:D,check:0,bills:0,debts:0,sa:0,step1:0};
    pdRawItems(D,D2).concat(pdRawItems(D2,addDays(D2,3))).forEach(function(it){if(it.paid||seen[it.okey])return;seen[it.okey]=1;var c=c36(it.amt);e[v39ItemCat(it)]+=c;e.step1+=c;});
    pdSetAsides({D:D}).forEach(function(it){if(!dn[it.okey]){e.sa+=it.c;e.step1+=it.c;}});
    var ot=0;CALD().inc.forEach(function(x){if(x.type!=='ot'||!x.recv)return;var d=parseISO(x.date);if(d&&d>=D&&d<D2)ot+=c36(x.amount);});
    e.check=L[k].you+L[k].partner+ot+pdHeldIn(DS,iso(P.D)).c;out[DS]=e;
  }
  return {P:P,by:out,L:L};
}
function v39PeriodRows(ps){
  var T=v39PeriodsToday();if(!T)return null;
  return ps.map(function(p){
    var ds=T.L.filter(function(x){return x.date>=p.start&&x.date<p.end;}),res={start:p.start,end:p.end,cur:false,check:0,bills:0,debts:0,sa:0,step1:0,hold:0,cush:0,extra:0,free:null,deps:[],p:p};
    ds.forEach(function(x){var e=T.by[iso(x.date)];if(!e)return;res.deps.push(x);res.check+=e.check;res.bills+=e.bills;res.debts+=e.debts;res.sa+=e.sa;res.step1+=e.step1;if(e.cur){res.cur=true;res.hold=e.hold;res.cush=e.cush;res.extra=e.extra;res.free=e.free;}});
    if(!res.deps.length||!res.deps.some(function(x){return T.by[iso(x.date)];})){   /* a stretch from before the plan's current check (it is the "Before then" money on Today): the calendar's own numbers */
      res.check=c36(p.income);res.bills=c36(p.bills);res.debts=c36(p.debts);res.sa=0;res.step1=c36(p.due);res.legacy=true;}
    res.left=res.check-res.step1;
    if(!res.legacy){var sl=v39CheckShorts(T.P).filter(function(x){return x.D>=p.start&&x.D<p.end;});if(sl.length){res.inToday=true;res.short=sl.reduce(function(t,x){return t+x.c;},0);}}
    return res;
  });
}
var _renderPeriods39=renderPeriods;
renderPeriods=function(){
  var ps=payPeriods(4),box=$('calPeriods');
  var rows=ps.length?null:null;
  try{rows=ps.length?v39PeriodRows(ps):null;}catch(e){rows=null;if(window.console)console.error(e);}
  if(!rows||!rows.length)return _renderPeriods39.apply(this,arguments);
  var P=pdBuild(),lo=leftOffBills().length;
  var h='<h2>Pay periods</h2><p class="small muted">Each check and what it has to cover, counted the same way as Today: bills, minimums, and each check’s share of set-asides.</p>';
  if(data.income.partnerOn&&data.income.partnerCheck>0&&!CALD().pAnchor)h+='<p class="small warnline" role="note" id="ppPartnerAsk">Partner’s pay isn’t counted yet: add their next payday. <button type="button" class="lnk" data-calpanchor>Add partner’s payday</button></p>';
  if(lo)h+='<p class="small warnline" role="note" id="ppLeftOff">'+plural(lo,'bill')+' left off until '+(lo===1?'it has':'they have')+' a due day. <button type="button" class="lnk" data-calsetup>Add due days</button></p>';
  h+='<ul class="pps" id="v39Pps">'+rows.map(function(r,i){
    var neg=function(c){return Math.round(c)>0?'−'+pdM(c):pdM(0);};var sh=r.inToday?r.short:Math.max(0,-r.left),tight=sh>0,close=!tight&&r.check>0&&r.step1>=0.9*r.check&&r.step1>0,held=r.inToday&&r.left<0?(-r.left)-r.short:0;
    var nm=v39PeriodName(r);
    var flag=tight?'<span class="badge2 bad">Tight: short '+pdM(sh)+'</span>':(close?'<span class="badge2 warn">Close: 90% or more of this check</span>':'<span class="badge2 ok">'+(lo?'Covered, not counting '+plural(lo,'bill')+' without a due day':'Covered')+'</span>');
    var body='<div class="small">'+esc(dS(r.start))+' – '+esc(dS(addDays(r.end,-1)))+'</div><ul class="cf">'+
      '<li><span>Coming in</span><span class="v num">'+pdM(r.check)+'</span></li>'+
      '<li><span>Bills</span><span class="v num">'+neg(r.bills)+'</span></li>'+
      '<li><span>Card and loan payments</span><span class="v num">'+neg(r.debts)+'</span></li>'+
      '<li><span>Set-asides (groceries, gas, partner’s budget…)</span><span class="v num">'+neg(r.sa)+'</span></li>'+
      '<li><span><b>Left after them</b></span><span class="v num" data-v39left="'+r.left+'"><b>'+(r.left<0?'−'+pdM(-r.left):pdM(r.left))+'</b></span></li>'+
      (held>0?'<li><span>Covered by money held from earlier checks</span><span class="v num">+'+pdM(held)+'</span></li><li><span><b>Still short</b> <small class="muted">(same as Today)</small></span><span class="v num" data-v39short="'+sh+'"><b>'+(sh>0?'−'+pdM(sh):pdM(0))+'</b></span></li>':'')+
      (r.cur?'<li><span>Held for later checks</span><span class="v num">'+neg(r.hold)+'</span></li>'+(r.cush?'<li><span>Cushion top-up</span><span class="v num">'+neg(r.cush)+'</span></li>':'')+(r.extra?'<li><span>Extra to debt</span><span class="v num">'+neg(r.extra)+'</span></li>':'')+'<li><span><b>Free to spend</b> <small class="muted">(same as Today)</small></span><span class="v num" id="v39PpFree"><b>'+(r.free<0?'−'+pdM(-r.free):pdM(r.free))+'</b></span></li>':'')+'</ul>';
    return '<li class="pp'+(tight?' tight':(close?' close':''))+(r.cur?' cur':'')+'"><details'+(r.cur?' open':'')+'><summary class="pp-h"><b>'+esc(nm)+(r.cur?' (now)':'')+'</b>'+flag+'<span class="pp-lf num" data-v39pshort="'+sh+'">'+(tight?'−'+pdM(sh)+' short':pdM(Math.max(0,r.left))+' left')+'</span></summary>'+body+'</details></li>';}).join('')+'</ul>';
  box.innerHTML=h;
};
/* ---------- calendar polish: one partner setting (F1), opens on the month of the next payday + a jump (O7), plain legend (O7), a useful empty day (S4) ---------- */
function v39NextPayday(){var c=payCtx('you'),np=c?nextPaycheck(c,today):null;var P=null;try{P=pdChecks();}catch(e){}if(P&&P.D&&P.D>=sod(today))return P.D;return np;}
var _renderCal39=renderCal;
renderCal=function(){
  var r=_renderCal39.apply(this,arguments);
  try{
    var pr=$('cfPartner');if(pr){var row=pr.closest('label');if(row){var nx=row.nextElementSibling;if(nx&&nx.classList.contains('warnline'))nx.remove();row.remove();}}
    var np=v39NextPayday(),hd=document.querySelector('#calCard .cal-hd');
    if(np&&hd&&!hd.querySelector('[data-v39np]')){var b=document.createElement('button');b.type='button';b.className='btn v39np';b.setAttribute('data-v39np',iso(np));b.textContent='Next payday · '+dS(np);hd.insertAdjacentElement('afterend',b);}
    var lg=document.querySelector('#calCard .cal-leg + p.small');if(lg)lg.textContent='Each day shows what’s still due. A stronger color means more is due. Swipe or use the arrows for other months.';
    var cd=$('calDay');if(cd&&cd.parentNode&&$('calRange')&&cd.compareDocumentPosition($('calRange'))&Node.DOCUMENT_POSITION_PRECEDING){}
  }catch(e){if(window.console)console.error(e);}
  return r;
};
var _renderCalDay39=renderCalDay;
renderCalDay=function(){
  var r=_renderCalDay39.apply(this,arguments);
  try{if(CAL.day){var d=CAL.day,its=calItems(d,addDays(d,1));
    if(!its.length){
      var nx=null;for(var k=1;k<=62&&!nx;k++){var d2=addDays(d,k),i2=calItems(d2,addDays(d2,1)).filter(function(x){return x.kind!=='close';});if(i2.length)nx=d2;}
      var h='<div class="v39empty" id="v39Empty"><p class="small muted" style="margin:0 0 8px">Nothing is due and no money is expected this day.</p><div class="acts" style="grid-template-columns:1fr">'+
        (nx?'<button type="button" class="btn" data-v39goto="'+iso(nx)+'">Jump to the next day with something due · '+esc(dS(nx))+'</button>':'')+
        '<button type="button" class="btn" data-edit="bills">Add a bill that falls on this day</button></div></div>';
      var box=$('calDay'),acts=box.querySelector('.acts');if(acts)acts.insertAdjacentHTML('beforebegin',h);else box.insertAdjacentHTML('beforeend',h);}}}catch(e){}
  return r;
};
document.addEventListener('click',function(e){
  var t=e.target&&e.target.closest?e.target.closest('[data-v39np],[data-v39goto]'):null;if(!t)return;e.preventDefault();e.stopPropagation();
  var d=parseISO(t.dataset.v39np||t.dataset.v39goto);if(!d)return;CAL.y=d.getFullYear();CAL.m=d.getMonth();CAL.day=sod(d);renderCal();
  var h=$('calDH');if(h)try{h.focus({preventScroll:false});}catch(x){}
},true);
/* the Calendar opens on the month of the next payday when that is a different month */
(function(){var np=null;try{np=v39NextPayday();}catch(e){}})();
var _showTab39cal=showTab;
var V39_CALOPEN=false;
showTab=function(t){
  if(t==='cal'&&!V39_CALOPEN){V39_CALOPEN=true;try{var np=v39NextPayday();if(np&&!CAL.day&&(np.getMonth()!==CAL.m||np.getFullYear()!==CAL.y)&&hasPlan()){CAL.y=np.getFullYear();CAL.m=np.getMonth();}}catch(e){}}
  return _showTab39cal.apply(this,arguments);
};
/* S4: the day's bills and Pay actions, then the pay periods, come before the range totals and setup */
(function(){var c=$('calCard'),d=$('calDay'),p=$('calPeriods'),r=$('calRange');if(c&&d&&p&&r&&c.parentNode===r.parentNode){c.insertAdjacentElement('afterend',d);d.insertAdjacentElement('afterend',p);}})();

/* ---------- F7: the plan and the date use REGULAR pay only. Side income is a "finish sooner" bonus line ---------- */
var V39_BONUSPASS=0,V39_IN=0;   /* V39_BONUSPASS: 0, or {rent,ot,extra} = which bonus money a "what if" pass adds */
var _moneyParams39=moneyParams;
moneyParams=function(cash){
  var p=_moneyParams39.apply(this,arguments),B=V39_BONUSPASS;
  if(B){if(B.rent)p.rentPct=100;else{p.rent=0;p.rentPct=0;}if(!B.ot)p.otHours=0;if(!B.extra)p.extra=0;return p;}
  p.rent=0;p.rentPct=0;
  if(V39_IN){p.otHours=0;p.extra=0;}   /* Finance Dude rule 3: the main plan and date use regular pay only; overtime and extra are bonus lines */
  return p;
};
var _cashflow39=cashflow;
cashflow=function(){var c=_cashflow39.apply(this,arguments);c.availWithSide=c.avail;c.sideSetAside=c.setAside;if(!(V39_BONUSPASS&&V39_BONUSPASS.rent)){c.avail=c.avail0;c.availGross=c.avail0;c.income=c.you+c.partner;c.setAside=0;}return c;};
/* one shared source for the tax held back on side income (Today's side-income card and Accounts' "Held for taxes" both read it) */
function v39SideTax(){try{var c=C.cash||cashflow();return c.sideSetAside||0;}catch(e){return 0;}}
var _compute39=compute;
compute=function(){
  if(V39_IN)return _compute39.apply(this,arguments);
  V39_IN++;var out;
  try{
    out=_compute39.apply(this,arguments);   /* the plan: regular pay only */
    var cash=C.cash,inc=data.income,sl=data.settings.sl||{},bon=null,bx={};
    C.v39b=null;C.v39bx={};
    if(!C.debtFree&&C.cur&&!C.cur.never&&C.df&&C.df.date){
      var snap={df:C.df.date,months:C.cur.months,interest:C.cur.interest};
      var runs=[];
      if(inc.extraOn&&inc.rent>0&&(inc.rent-(cash.sideSetAside||0))>0.5)runs.push(['rent',{rent:1}]);
      if(sl.ot>0)runs.push(['ot',{ot:1}]);
      if(sl.extra>0)runs.push(['extra',{extra:1}]);
      var self=this,args=arguments;
      runs.forEach(function(r){
        V39_BONUSPASS=r[1];
        try{_compute39.apply(self,args);var b={df:C.df&&C.df.date,months:C.cur&&C.cur.months,interest:C.cur&&C.cur.interest,money:C.money};
          if(r[0]==='rent')b.extra=(cash.rent-(cash.sideSetAside||0));
          if(b.df){b.sooner=snap.months-b.months;b.saved=snap.interest-b.interest;b.baseMonths=snap.months;}
          bx[r[0]]=b;}catch(e){}
        finally{V39_BONUSPASS=0;}
      });
      if(runs.length)out=_compute39.apply(this,arguments);   /* leave C as the regular-pay plan */
      C.v39b=bx.rent||null;C.v39bx=bx;
    }
  }finally{V39_IN--;V39_BONUSPASS=0;}
  return out;
};
function v39BonusLine(k,id){
  var b=C.v39bx&&C.v39bx[k];if(!b||!b.df)return '';
  var lab={rent:'With side income',ot:'With overtime',extra:'With extra'}[k];
  var sooner=b.sooner>0?' · '+plural(b.sooner,'month')+' sooner':'';
  return '<p class="v39bonus" id="'+id+'" data-v39bonus="'+k+'"><b>'+lab+':</b> debt-free <b>'+v39Esc(v39Mo(b.df))+'</b>'+sooner+(b.saved>=1?' · saves about '+money0(b.saved)+' in interest':'')+'</p>';
}
function v39BonusHtml(){return v39BonusLine('rent','v39Bonus');}
var _renderRent39=renderRent;
renderRent=function(){
  var c=C.cash,sa0=c?c.setAside:0;if(c)c.setAside=v39SideTax();   /* Finance Dude rule 1: the same set-aside Accounts shows */
  var r;try{r=_renderRent39.apply(this,arguments);}finally{if(c)c.setAside=sa0;}
  try{var el=$('rentCard');if(el&&!el.hidden){var lab=el.querySelector('.lab');if(lab)lab.textContent='Finish sooner: '+(data.income.extraName||'side income');
    var ul=el.querySelector('ul.cf');var li=ul&&ul.querySelectorAll('li');if(li&&li[2])li[2].innerHTML='<span>Not in your plan or date. It only moves the finish line.</span><span class="v"></span>';
    if(ul)ul.insertAdjacentHTML('afterend',v39BonusHtml());}}catch(e){}
  return r;
};
/* the Plan tab says the same thing */
var _renderPlan39=renderPlan;
renderPlan=function(){
  var r=_renderPlan39.apply(this,arguments);
  /* the bonus lines sit on the visible Plan card (#v3Plan), not inside the folded "Try a different pace" */
  try{['v39Bonus2','v39BonusOt','v39BonusEx'].forEach(function(id){var e=$(id);if(e)e.remove();});var vp=$('v3Plan')||$('planCard');if(vp){var h=v39BonusLine('rent','v39Bonus2')+v39BonusLine('ot','v39BonusOt')+v39BonusLine('extra','v39BonusEx');if(h)vp.insertAdjacentHTML('beforeend',h);}}catch(e){}
  return r;
};
/* ---------- F4: one number, one rounding: the pace the plan really pays (rounded up to the dollar) is what every screen calls "a month to cards and loans" ---------- */
function v39Pace(){var c=C&&C.cur;return c&&c.payment>0&&!c.never?Math.ceil(c.payment-1e-9):null;}
var _countTo39=countTo;
countTo=function(el,key,val,fmt){
  if(key==='wi'){var p=v39Pace();if(p!=null&&C.cur&&C.cur.payment<=C.money+0.005)val=p;}
  return _countTo39.call(this,el,key,val,fmt);
};
function v39FixWi(){
  try{var p=v39Pace(),b=$('wiBreak');if(!b)return;var sl=data.settings.sl,perHr=otNetPerHr(),otMo=sl.ot*perHr*pym(),cash=C.cash;
    b.textContent='The plan uses your regular pay: '+money0(C.money)+' a month available'+(p!=null&&C.cur.payment<=C.money+0.005?', and pays '+money0(p)+' a month'+(C.money-p>=1?'; '+money0(Math.floor(C.money-p))+' stays with you.':'.'):'.')+((otMo>0||sl.extra>0)?' Overtime ('+money0(otMo)+') and extra ('+money0(sl.extra)+') don’t move your date; they show as bonus lines.':'');
    var wl=$('v39WiBonus');if(wl)wl.remove();var wh=v39BonusLine('ot','v39WiOt')+v39BonusLine('extra','v39WiEx');if(wh)b.insertAdjacentHTML('afterend','<div id="v39WiBonus">'+wh+'</div>');
    var lab=document.querySelector('label[for=slRent]');if(lab)lab.textContent='Side income toward debt (bonus, not in the plan)';
  }catch(e){}
}
var _renderWhatIf39=renderWhatIf;renderWhatIf=function(){var r=_renderWhatIf39.apply(this,arguments);v39FixWi();return r;};
var _liveWhatIf39=liveWhatIf;liveWhatIf=function(){var r=_liveWhatIf39.apply(this,arguments);v39FixWi();return r;};
/* ---------- F6: only suggest an extra the check can afford ---------- */
function v39Afford(){ /* dollars a month the current check can really send to debt */
  try{var P=C.pd||pdBuild();if(!P)return null;var perCheck=Math.max(0,P.r.free)/100+P.r.extra/100,F2=12/payPY();return Math.floor(perCheck/F2);}catch(e){return null;}
}
var _insightData39=insightData;
insightData=function(){
  var d=_insightData39.apply(this,arguments);
  try{var a=v39Afford();var c=C.cur;if(d&&a!=null&&a<100){
    var x=Math.max(0,a);if(x<10){d.afford=0;return d;}
    var s2=simulate(C.inp,{payment:c.payment+x,strategy:data.settings.strategy});
    return {months:c.months-s2.months,saved:c.interest-s2.totalInterest,first:d.first,apr:d.apr,x:x};}}catch(e){}
  return d;
};
/* V4.3.1 (B5): the first unpaid checklist row that carries an extra above its minimum (same test as itemSub in ui1.js), and whether it sits in a later check's group. */
function v431ListedExtra(){
  try{var cl=checklist();if(!cl||!cl.np)return null;var at2=nextAfter(C.ctx,cl.np);
    for(var i=0;i<cl.items.length;i++){var it=cl.items[i];if(it.checked||it.fixed)continue;var dd=debtById(it.id);if(!dd||dd.balance===null)continue;
      var ab=it.amount-minOf(dd,Math.max(dd.balance,0.01));
      if(ab>0.5)return {name:it.name.split(' (')[0],later:it.grp===2&&!!at2,np:cl.np,at:at2};}
  }catch(e){}
  return null;
}
var _renderInsight39=renderInsight;
renderInsight=function(){
  var d=null;try{d=C.debtFree?null:insightData();}catch(e){}
  var r=_renderInsight39.apply(this,arguments);
  try{var el=$('insight'),p=el&&el.querySelector('p');
    if(d&&d.afford===0&&p&&/extra \$100/.test(p.textContent)){
      var xl=v431ListedExtra();   /* V4.3.1 (B5): never say "no room for an extra" next to an extra the checklist lists; say which check it belongs to */
      if(xl&&xl.later)p.textContent='Your '+dShort(xl.np)+' check has no room for an extra payment, so none is suggested on it. The extra in the checklist is planned for your '+dShort(xl.at)+' check. Once a check has money left over, Today will show what it can add.';
      else if(xl)p.textContent='Your checklist already includes an extra payment on '+xl.name+', so no more extra is suggested here. Once a check has money left over, Today will show what it can add.';
      else p.textContent='This check has no room for an extra payment right now, so none is suggested. Once a check has money left over, Today will show what it can add.';}
    else if(d&&d.x&&p)p.innerHTML=p.innerHTML.replace('An extra $100 a month','An extra '+money0(d.x)+' a month');}catch(e){}
  return r;
};

/* =====================================================================================================
   P2 batch: words, setup, Accounts, backup, credit protect, assumed-paid bills
   ===================================================================================================== */
/* ---------- one name for each thing (S5, S6, S7, O6, O8, O10): a light text sweep on whatever the app draws ---------- */
var V39_WORDS=[
  [/Lowest balance first/g,'Smallest balance first'],[/lowest balance first/g,'smallest balance first'],[/Lowest balance/g,'Smallest balance'],[/lowest balance/g,'smallest balance'],
  [/\bthis phone\b/g,'this device'],[/\bThis phone\b/g,'This device'],
  [/Got overtime or a bonus\?/g,'Got extra money?'],[/Got extra this month\?/g,'Got extra money?'],[/Got a one-time windfall\?/g,'Got extra money?'],
  [/^Put it there$/,'Add to my plan'],
  [/Try with sample data/g,'Try with example data'],[/Try a demo first/g,'See an example first'],[/\bsample data\b/g,'example data'],[/\bSample data\b/g,'Example data'],[/\bdemo\b/g,'example'],[/\bDemo\b/g,'Example'],
  [/Export my data/g,'Back up my data'],[/Export backup/g,'Back up my data'],[/Import backup/g,'Restore from backup'],[/Import data/g,'Restore from backup'],[/You can import it later/g,'You can restore it later'],
  [/Or copy it from here/g,'Or copy the text'],[/\bLowest rate\b/g,'Lowest rate']
];
function v39Sweep(root){
  if(!root)return;
  var w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,{acceptNode:function(n){var p=n.parentNode;if(!p||/^(SCRIPT|STYLE|TEXTAREA|NOSCRIPT)$/.test(p.nodeName))return NodeFilter.FILTER_REJECT;return n.nodeValue&&/[a-zA-Z]/.test(n.nodeValue)?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_REJECT;}}),ns=[],n;
  while((n=w.nextNode()))ns.push(n);
  ns.forEach(function(n){var v=n.nodeValue,o=v;V39_WORDS.forEach(function(r){o=o.replace(r[0],r[1]);});if(o!==v)n.nodeValue=o;});
  if(root.querySelectorAll)root.querySelectorAll('[aria-label]').forEach(function(e){var v=e.getAttribute('aria-label'),o=v;V39_WORDS.forEach(function(r){o=o.replace(r[0],r[1]);});if(o!==v)e.setAttribute('aria-label',o);});
  /* S5: say what the buttons do */
  try{var pe=document.getElementById('pdEdit');if(pe&&pe.textContent.trim()==='Change'){pe.textContent='Change payday date';}
    document.querySelectorAll('.pdp-set').forEach(function(b){if(b.textContent.trim()==='Settings'){b.textContent='Split this check';b.setAttribute('aria-label','Split this check');}});}catch(e){}
}
(function(){
  var busy=false;
  var mo=new MutationObserver(function(ms){
    if(busy)return;busy=true;
    try{ms.forEach(function(m){if(m.type==='characterData'){var p=m.target.parentNode;if(p&&p.nodeType===1)v39Sweep(p);}else m.addedNodes.forEach(function(n){if(n.nodeType===1)v39Sweep(n);else if(n.nodeType===3&&n.parentNode)v39Sweep(n.parentNode);});});}catch(e){}
    busy=false;mo.takeRecords();
  });
  setTimeout(function(){v39Sweep(document.body);mo.observe(document.body,{childList:true,subtree:true,characterData:true});},0);
})();

/* ---------- S6: welcome ---------- */
var _renderOnb39b=renderOnb;
renderOnb=function(){
  _renderOnb39b.apply(this,arguments);
  try{
    var q=$('obQuick');if(q)q.textContent='Quick start · 5 short steps';
    var s=$('obSample');if(s){s.className='btn';s.textContent='See an example first';var sp=s.parentNode&&s.parentNode.querySelector('span[aria-hidden]');if(sp)sp.remove();
      var foot=q&&q.parentNode;if(foot&&s.parentNode!==foot){foot.insertBefore(s,q.nextSibling);}}
  }catch(e){}
};

/* ---------- S5: payday date and how often you're paid; "Split this check" ---------- */
openPayday=function(){
  var f=data.income.freq||'biweekly';
  var body=fld('pdD','Date of your next paycheck',data.settings.payAnchor,{type:'date',hint:'We repeat it from this date.'})+
    '<div class="f"><label for="pdF">How often are you paid?</label><select id="pdF">'+selOpts([['weekly','Every week'],['biweekly','Every 2 weeks'],['semimonthly','Twice a month'],['monthly','Once a month']],f)+'</select></div>';
  openSheet('Change payday date',body,function(){
    var d=parseISO($('pdD').value);if(!d){setErr('pdD','Pick a real date');return false;}
    data.settings.payAnchor=iso(d);data.settings.payEst=false;var nf=$('pdF').value;if(nf&&FREQ_LABEL[nf])data.income.freq=nf;
    commit('Payday saved');
  });
};
var _pdOpenSet39=pdOpenSet;
pdOpenSet=function(){_pdOpenSet39.apply(this,arguments);var t=$('sheetTitle');if(t)t.textContent='Split this check';};

/* ---------- O2 + S10: the debt form ---------- */
var _v32Need39=v32Need;
v32Need=function(t){return _v32Need39(t).filter(function(k){return k!=='Lim'&&k!=='Close';});};   /* limit and closing day are optional: left blank they show as "Needs info" */
var _dfHtml39=dfHtml;
dfHtml=function(p,d,isNew,ctx){
  var h=_dfHtml39.apply(this,arguments);
  /* S10: the name starts empty with a placeholder; the type's name is only a hint */
  if(isNew&&ctx==='sheet'){h=h.replace(/(id="[a-z]+Name" type="text"[^>]*placeholder=")([^"]*)(" value=")[^"]*(")/,function(m,a,ph,b,c){return a+'e.g. '+(ph&&ph!=='e.g. '?ph:'Chase card')+b+c;});}
  /* O2: "Not sure" on credit limit and closing day */
  ['Lim','Close'].forEach(function(k){
    var id=p+k,lab=k==='Lim'?'Credit limit':'Statement closing day',re=new RegExp('(<label for="'+id+'" id="'+id+'-l">[^<]*</label>)(</div>)');
    if(re.test(h)&&h.indexOf('data-ns="'+id+'"')<0)h=h.replace(re,'$1<button type="button" class="ns" data-v39ns="'+id+'" aria-label="Not sure: '+lab+'">Not sure</button>$2');
  });
  return h;
};
document.addEventListener('click',function(e){
  var t=e.target&&e.target.closest?e.target.closest('[data-v39ns]'):null;if(!t)return;e.stopPropagation();e.stopImmediatePropagation();
  var el=$(t.dataset.v39ns);if(!el)return;el.value='';setErr(el.id,'');
  var nn=$(el.id+'-n');if(nn){nn.hidden=false;nn.textContent='Left blank for now. It shows as “Needs info” until you add it.';}
  t.setAttribute('aria-pressed','true');
  if(typeof DF!=='undefined'&&DF)DF.touched=true;
  try{if(typeof updateBar==='function'&&OB&&typeof OB.step==='string')updateBar();}catch(x){}
},true);
/* a debt with a guessed rate, due day or minimum, or no limit/closing day, is "Needs info"; a guessed rate is shown as assumed, never 0% */
var _missingInfo39=missingInfo;
missingInfo=function(d){
  var out=_missingInfo39.apply(this,arguments);
  try{var e=d.est||{};if(!d.asBill){if(e.apr&&out.indexOf('interest rate')<0)out.push('interest rate');if(e.due&&out.indexOf('due day')<0)out.push('due day');}}catch(x){}
  return out;
};
var _renderDebts39=renderDebts;
renderDebts=function(){
  _renderDebts39.apply(this,arguments);
  try{document.querySelectorAll('#debts .tile[data-open]').forEach(function(t){
    var d=debtById(t.dataset.open);if(!d||!d.est||!d.est.apr)return;
    var sub=t.querySelector('.t-sub');if(sub&&!/Assumed/.test(sub.textContent))sub.textContent=sub.textContent.replace(/(\d+(?:\.\d+)?)% interest/,'Assumed $1% · Needs info');
  });}catch(e){}
};

/* ---------- S9 + O9: Protect my credit score ---------- */
var _renderPlan39b=renderPlan;
renderPlan=function(){
  var r=_renderPlan39b.apply(this,arguments);
  try{
    var tg=$('crTog');if(tg){tg.setAttribute('role','switch');
      var lab=tg.closest('label'),sm=lab&&lab.querySelector('small');
      if(sm&&!sm.dataset.v39){sm.dataset.v39='1';var old=sm.textContent;
        sm.innerHTML='Pays your cards down under 30% of their limit first, so your credit score looks better.<br>Everything else stays in your usual order. <button type="button" class="lnk v39how" data-v39how="1" aria-expanded="false">How it works</button><span class="v39howt" hidden>'+esc(old)+'</span>';}
    }
    var dl=v39DeltaHtml();var host=$('v3sNote')||$('v3Strat');
    if(dl&&host){var el=$('v39Delta');if(!el){el=document.createElement('p');el.id='v39Delta';el.className='small v39delta';host.insertAdjacentElement('afterend',el);}el.textContent=dl;}
  }catch(e){}
  return r;
};
document.addEventListener('click',function(e){
  var t=e.target&&e.target.closest?e.target.closest('[data-v39how]'):null;if(!t)return;e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
  var x=t.parentNode.querySelector('.v39howt');if(x){x.hidden=!x.hidden;t.setAttribute('aria-expanded',String(!x.hidden));}
},true);
document.addEventListener('change',function(e){if(e.target&&e.target.id==='crTog'){var t=$('toast');if(t){t.classList.remove('show');t.hidden=true;}}},true);

/* ---------- O8: smallest balance first, and what switching would change ---------- */
function v39DeltaHtml(){
  var ss=stratSavings();if(!ss)return '';
  var cur=data.settings.strategy==='snowball'?'snow':'aval',oth=cur==='snow'?'aval':'snow';
  var mC=cur==='snow'?ss.mSnow:ss.mAval,mO=oth==='snow'?ss.mSnow:ss.mAval,iC=cur==='snow'?ss.snow:ss.aval,iO=oth==='snow'?ss.snow:ss.aval;
  var dm=mO-mC,di=Math.round(iO-iC),name=oth==='snow'?'smallest balance first':'highest rate first';
  var dt=function(m){return v39Mo(new Date(today.getFullYear(),today.getMonth()+m,1));};
  /* V4.3.1 (B3): use the same debt-free date every other screen shows (C.df.date, built from the real due days), not a month count from today.
     The other strategy gets the same dated treatment (makeCtx + debtFree, like ui_win.js). Falls back to the old month count if a date can't be built. */
  try{
    var c0=C.cur,dCur=C.df&&C.df.date?C.df.date:null,dOth=null;
    if(c0&&c0.sim&&dCur&&C.planInfo&&C.fixInfo){
      var so=simulate(C.inp,c0.def.kind==='min'?{strategy:oth==='snow'?'snowball':'avalanche'}:{payment:c0.payment,strategy:oth==='snow'?'snowball':'avalanche'});
      if(!so.never){var cx=makeCtx(today,so,C.planInfo,C.fixInfo,{payAnchor:parseISO(data.settings.payAnchor),payFreq:data.income.freq,payNet:data.income.youCheck});dOth=debtFree(cx).date;}
    }
    if(dCur&&dOth){
      dm=(dOth.getFullYear()*12+dOth.getMonth())-(dCur.getFullYear()*12+dCur.getMonth());
      var dtxt2=dm===0?'the same debt-free month ('+v39Mo(dCur)+')':'debt-free '+v39Mo(dOth)+' ('+Math.abs(dm)+' month'+(Math.abs(dm)===1?'':'s')+(dm<0?' sooner':' later')+')';
      var itxt2=Math.abs(di)<1?'about the same interest':(di>0?'about $'+Math.abs(di).toLocaleString('en-US')+' more interest':'about $'+Math.abs(di).toLocaleString('en-US')+' less interest');
      return 'Switch to '+name+': '+dtxt2+', '+itxt2+'.';
    }
  }catch(e){}
  var dtxt=dm===0?'the same debt-free month ('+dt(mC)+')':'debt-free '+dt(mO)+' ('+Math.abs(dm)+' month'+(Math.abs(dm)===1?'':'s')+(dm<0?' sooner':' later')+')';
  var itxt=Math.abs(di)<1?'about the same interest':(di>0?'about $'+Math.abs(di).toLocaleString('en-US')+' more interest':'about $'+Math.abs(di).toLocaleString('en-US')+' less interest');
  return 'Switch to '+name+': '+dtxt+', '+itxt+'.';
}
var _renderMoney39b=renderMoney;
renderMoney=function(){
  var r=_renderMoney39b.apply(this,arguments);
  try{
    var sn=$('stratNote');if(sn){var dl=v39DeltaHtml(),el=$('v39Delta2');if(dl){if(!el){el=document.createElement('p');el.id='v39Delta2';el.className='small v39delta';sn.insertAdjacentElement('afterend',el);}el.textContent=dl;}else if(el)el.remove();}
    v39AccSync();
    document.querySelectorAll('#cashCard .mrow').forEach(function(li){
      var t=li.querySelector('.mt>div'),sub=li.querySelector('.mt .small'),v=li.querySelector('.v');if(!t||!sub||!v||li.dataset.v39)return;
      if(/^Side income|^Other income/.test(t.textContent)&&/each month/.test(sub.textContent)){li.dataset.v39='1';sub.textContent='A finish-sooner bonus: not counted in your plan or in the total';v.classList.add('muted');}
      else if(/^Held for taxes/.test(t.textContent)&&C.cash&&C.cash.sideSetAside>0){li.dataset.v39='1';sub.innerHTML=(data.income.setAsidePct>0?(Math.round(data.income.setAsidePct*10)/10)+'% of '+esc(String(data.income.extraName||'side income').toLowerCase())+', '+gl('setaside','set aside')+' for tax time. ':'')+'Side income only (a bonus, not in your plan)';v.textContent='−'+money0(v39SideTax());v.classList.add('muted');}
    });
  }catch(e){}
  return r;
};

/* ---------- S8 + O6 + O10: Accounts header (Share, Back up), one section at a time ---------- */
var V39ACC={sec:'debts'};
var V39SECS=[['debts','Debts'],['bills','Bills'],['income','Income'],['settings','Settings']];
function v39AccSync(){
  var tab=$('tab-money');if(!tab)return;
  var hd=tab.querySelector('.sh,.tab-hd,header');
  var map={'tab-debts':'debts','actCard':'debts','winsCard':'debts','billsCard':'bills','h-cash':'income','cashCard':'income','saveCard':'settings','backupCard':'settings','setCard':'settings','shCard':'settings'};
  Object.keys(map).forEach(function(id){var e=$(id);if(!e)return;var n=e.id==='h-cash'?e.closest('.card')||e:e;n.setAttribute('data-v39s',map[id]);});
  var h2=$('h-set');if(h2){var c=h2.closest('.card');if(c)c.setAttribute('data-v39s','settings');}
  tab.setAttribute('data-v39show',window.__payoffAccAll?'all':V39ACC.sec);   /* __payoffAccAll: test-only, set by tools/due-shim for suites that predate the section tabs */
  if(!$('v39AccAct')){
    var host=tab.querySelector('.accjump');
    if(host){var a=document.createElement('div');a.id='v39AccAct';a.className='v39acc-act';
      a.innerHTML='<button type="button" class="btn" data-sh="open" id="v39ShareBtn">Share</button><button type="button" class="btn" id="v39BkBtn">Back up</button>';
      host.parentNode.insertBefore(a,host);}
  }
  document.querySelectorAll('.accjump [data-jump]').forEach(function(b){
    var k={'h-debts':'debts','mbH':'bills','h-cash':'income','h-set':'settings'}[b.dataset.jump];if(!k)return;
    b.dataset.v39sec=k;b.setAttribute('aria-pressed',String(k===V39ACC.sec));b.textContent={debts:'Debts',bills:'Bills',income:'Income',settings:'Settings'}[k];
  });
  var sn=$('saveNow');if(sn)sn.hidden=true;
}
document.addEventListener('click',function(e){
  var t=e.target&&e.target.closest?e.target.closest('.accjump [data-v39sec]'):null;
  if(t&&!window.__payoffAccAll){e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();V39ACC.sec=t.dataset.v39sec;v39AccSync();var tab=$('tab-money');if(tab)tab.scrollIntoView({block:'start'});return;}
  var b=e.target&&e.target.closest?e.target.closest('#v39BkBtn'):null;
  if(b){e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();openBackup('export');}
},true);

/* ---------- O6: backup naming; no "Save now"; raw text folded away; one Done ---------- */
var _openBackup39=openBackup;
openBackup=function(mode){
  _openBackup39.apply(this,arguments);
  try{
    var t=$('sheetTitle');
    if(mode==='export'){
      if(t)t.textContent='Back up my data';
      var c=$('sheetCancel');if(c)c.remove();
      var ok=$('sheetOk');if(ok){ok.textContent='Done';ok.className='btn';}
      var ta=$('bTxt'),f=ta&&ta.closest('.f');if(f&&!f.closest('details')){var dt=document.createElement('details');dt.className='v39raw';dt.innerHTML='<summary>Show the raw text</summary>';f.parentNode.insertBefore(dt,f);dt.appendChild(f);}
      var dl=$('bDl');if(dl)dl.textContent='Download backup file';var cp=$('bCp');if(cp)cp.textContent='Copy backup text';
    }else{
      if(t)t.textContent='Restore from backup';var ok2=$('sheetOk');if(ok2)ok2.textContent='Restore';
    }
  }catch(e){}
};

/* ---------- O10: Messages only where the browser can share; one wording on desktop ---------- */
(function(){
  var hid=function(){var m=$('shMsg');if(m&&typeof navigator.share!=='function'){m.hidden=true;m.style.display='none';}};
  new MutationObserver(hid).observe(document.documentElement,{childList:true,subtree:true});
  setTimeout(hid,0);
})();

/* ---------- F8: bills the example data marked paid are "assumed paid" until confirmed ---------- */
var V39A_KEY='payoffV39.assumed';
function v39AssumedGet(){try{var o=JSON.parse(localStorage.getItem(V39A_KEY)||'{}');return o&&typeof o==='object'?o:{};}catch(e){return {};}}
function v39AssumedSet(o){try{if(Object.keys(o).length)localStorage.setItem(V39A_KEY,JSON.stringify(o));else localStorage.removeItem(V39A_KEY);}catch(e){}}
var _loadSample39=loadSample;
loadSample=function(){
  var r=_loadSample39.apply(this,arguments);
  try{var o={};Object.keys(CALD().paid||{}).forEach(function(k){if(CALD().paid[k])o[k]=1;});v39AssumedSet(o);renderAll();}catch(e){}
  return r;
};
function v39AssumedItems(){
  var A=v39AssumedGet(),out=[];if(!Object.keys(A).length)return out;
  try{var S=addDays(today,-21);calItems(S,today,{all:true}).forEach(function(it){if(it.okey&&A[it.okey]&&isPaid(it.okey)&&(it.kind==='bill'||it.kind==='fixed'))out.push(it);});}catch(e){}
  return out;
}
var _renderCalDay39b=renderCalDay;
renderCalDay=function(){
  _renderCalDay39b.apply(this,arguments);
  try{var A=v39AssumedGet();document.querySelectorAll('#calDay [data-calpaid]').forEach(function(b){var k=b.dataset.calpaid;if(!A[k]||b.getAttribute('aria-pressed')!=='true')return;var li=b.closest('li');if(!li||li.querySelector('.pd-assumed'))return;
    li.insertAdjacentHTML('beforeend','<div class="small v39ass"><span class="pd-assumed">Assumed paid</span> <button type="button" class="lnk" data-v39conf="'+esc(k)+'">Confirm I paid it</button></div>');});}catch(e){}
};
document.addEventListener('click',function(e){
  var c=e.target&&e.target.closest?e.target.closest('[data-v39conf]'):null;
  if(c){e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();var A=v39AssumedGet();if(c.dataset.v39conf==='all')A={};else delete A[c.dataset.v39conf];v39AssumedSet(A);renderAll();toast('Confirmed paid');return;}
  var p=e.target&&e.target.closest?e.target.closest('[data-calpaid]'):null;
  if(p){var A2=v39AssumedGet();if(A2[p.dataset.calpaid]){delete A2[p.dataset.calpaid];v39AssumedSet(A2);}}
},true);
var _pdHtml39b=pdHtml;
pdHtml=function(){
  var h=_pdHtml39b.apply(this,arguments);
  try{var as=v39AssumedItems();if(as.length&&h){var tot=0;as.forEach(function(it){tot+=it.amt;});
    var note='<p class="small muted v39as" id="v39AssumedNote"><span class="pd-assumed">Assumed paid</span> '+as.length+' bill'+(as.length>1?'s':'')+' from before today ('+money0(tot)+'), not counted against this check. <button type="button" class="lnk" data-v39conf="all">Confirm</button></p>';
    var i=h.lastIndexOf('</section>');h=i>0?h.slice(0,i)+note+h.slice(i):h+note;}}catch(e){}
  return h;
};

/* one word for the made-up data: the example debts read "Example ..." on screen (the saved names are unchanged) */
V39_WORDS.push([/\bSample (Store Card|Auto Loan|Visa|Mortgage)\b/g,'Example $1']);
/* O10: tapping a sidebar tab while Share is open leaves Share */
document.addEventListener('click',function(e){
  var t=e.target&&e.target.closest?e.target.closest('#tabs button,#tabs a'):null;
  if(t&&document.body.classList.contains('sh-open')&&typeof shHideAll==='function'){try{shHideAll();}catch(x){}}
},true);
/* "Link copied" (and every other popup) never throws: if the popup element was removed or replaced, it is rebuilt before showing (Ops retest of 2277745a) */
function v39ToastEnsure(){
  try{
    var t=$('toast');
    if(!t){t=document.createElement('div');t.className='toast';t.id='toast';t.setAttribute('role','status');t.setAttribute('aria-live','polite');document.body.appendChild(t);}
    if(!$('toastT')){var s=document.createElement('span');s.id='toastT';t.insertBefore(s,t.firstChild);}
    if(!$('toastBtn')){var b=document.createElement('button');b.type='button';b.id='toastBtn';t.appendChild(b);
      b.addEventListener('click',function(){var u=toastUndo;var e=$('toast');if(e)e.classList.remove('show');toastUndo=null;if(u)u();});}
  }catch(e){}
}
toast=(function(prev){return function(m,o){v39ToastEnsure();try{return prev.apply(this,arguments);}catch(e){try{var x=$('toastT');if(x)x.textContent=m;var t=$('toast');if(t)t.classList.add('show');}catch(e2){}}};})(toast);

/* ---- V3.8.1 hotfix folded into V3.9 (verbatim from 2277745a; wraps the V3.9 shNeedLink/shRefreshLink above) ---- */
/* V3.8.1 hotfix. While the passcode lock is on, Copy, Messages and QR need a passcode of 8+ characters.
   Wraps shNeedLink (all three actions, and Copy on the QR page, go through it) and shRefreshLink; engine logic is untouched. */
(function(){
  var MSG='Enter a passcode of 8+ characters to share a locked link';
  function lockOn(){var l=document.getElementById('shLock');return !!(l&&l.getAttribute('aria-checked')==='true');}
  function passLen(){var i=document.getElementById('shPassIn');return i?String(i.value||'').length:0;}
  function blocked(){return lockOn()&&passLen()<(typeof SH_MIN==='number'?SH_MIN:8);}
  function apply(){
    try{
      var bl=blocked(),ids=['shCopy','shMsg','shQrBtn'];
      ids.forEach(function(id){var b=document.getElementById(id);if(!b)return;if(bl)b.setAttribute('aria-disabled','true');else b.removeAttribute('aria-disabled');});
      if(bl){var ln=document.getElementById('shLen');if(ln)ln.textContent='';}
      var anchor=document.getElementById('shCopy');
      if(!anchor)return;
      var m=document.getElementById('v381Msg');
      if(!m){m=document.createElement('p');m.id='v381Msg';m.className='small muted';m.setAttribute('role','status');anchor.parentNode.insertBefore(m,anchor);}
      m.textContent=bl?MSG:'';m.hidden=!bl;
    }catch(e){}
  }
  if(typeof shNeedLink==='function'){
    var _need=shNeedLink;
    shNeedLink=async function(){
      if(blocked()){apply();var i=document.getElementById('shPassIn');try{if(i)i.focus();}catch(e){}try{toast(MSG);}catch(e){}return null;}
      var L=await _need.apply(this,arguments);
      /* lock on: only ever return a locked link (kind 'p'); never an unlocked one */
      if(lockOn()&&(!L||L.kind!=='p'))return null;
      return L;
    };
  }
  if(typeof shRefreshLink==='function'){
    var _ref=shRefreshLink;
    shRefreshLink=async function(){
      apply();
      try{return await _ref.apply(this,arguments);}finally{apply();}
    };
  }
  document.addEventListener('input',function(e){if(e.target&&e.target.id==='shPassIn')apply();});
})();
/* O6: Accounts buttons read "Back up" / "Restore" so they fit side by side on a 360px phone; screen readers get the full names */
(function(){var e=$('expBtn'),i=$('impBtn');if(e){e.textContent='Back up';e.setAttribute('aria-label','Back up my data');}if(i){i.textContent='Restore';i.setAttribute('aria-label','Restore from backup');}})();
/* "Add missing info": the limit and closing day are optional now, but when they are the missing info, the form still lands on them (focus + a gentle hint, not an error) */
var _v32ShowMissing39=v32ShowMissing;
v32ShowMissing=function(){
  var r=_v32ShowMissing39.apply(this,arguments);
  try{
    if(!DF)return r;var a=document.activeElement,p=DF.p;
    if(a&&a.id&&a.id.indexOf(p)===0&&/^(INPUT|SELECT|TEXTAREA)$/.test(a.nodeName))return r;
    var first=null;['Lim','Close'].forEach(function(k){var e=$(p+k);if(!e||first||e.closest('[hidden]'))return;if(!String(e.value).trim()){first=e;var nn=$(e.id+'-n');if(nn){nn.hidden=false;nn.textContent='Optional. Add it when you know it, or tap Not sure.';}}});
    if(first){first.focus({preventScroll:true});first.scrollIntoView({block:'center'});}
  }catch(e){}
  return r;
};

/* ---------- Finance Dude rule 5: every Today tip uses the free amount Today shows ---------- */
function v39Free(){try{var P=C.pd||pdBuild();return P?Math.max(0,P.r.free):0;}catch(e){return 0;}}   /* cents */
/* "Pay $X by <date> to report under 30%" shows on Today only when this check can free up that much */
var _pdInsights39=pdInsights;
pdInsights=function(P){
  var h=_pdInsights39.apply(this,arguments);
  try{var free=Math.max(0,P.r.free);
    limCards().forEach(function(d){var t=reportLine(d);if(!t)return;var m=/^Pay \$([\d,]+) by/.exec(t),x=m?Math.round(parseFloat(m[1].replace(/,/g,''))*100):0;
      if(x>free){var li='<li><b>'+esc(shortName(d.id))+':</b> '+esc(t.charAt(0).toLowerCase()+t.slice(1))+'.</li>';h=h.replace(li,'');}});
    if(h&&!/<li>/.test(h))h='';}catch(e){}
  return h;
};
/* "Where this check goes" and "This paycheck": the same check, the same items and the same free amount as the Today card */
function v39CheckSplit(P){
  var r=P.r,o={check:r.check,bills:0,mort:0,mins:0,sa:0,hold:(r.hold||0)+(r.cush||0),extra:r.extra||0,free:r.free};
  P.items.forEach(function(it){if(it.kind==='min'){var d=debtById(it.id);if(d&&(d.kind==='mortgage'||d.asBill))o.mort+=it.c;else o.mins+=it.c;}else if(it.kind==='sa')o.sa+=it.c;else if(it.kind==='fixed')o.mort+=it.c;else o.bills+=it.c;});
  return o;
}
function v39PayDet(){
  try{var P=C.pd||pdBuild(),det=$('payDet');if(!P||!det)return;var o=v39CheckSplit(P),m=function(c){return money0(c/100);};
    var seg=[['Bills',o.bills,'var(--seg-bills)'],['Mortgage & fixed loans',o.mort,'var(--seg-mort)'],['Card + loan minimums',o.mins,'var(--seg-min)'],['Set-asides',o.sa,'var(--seg-tax)'],['Holds and cushion',o.hold,'var(--track)'],['Extra to debt',o.extra,'var(--seg-extra)']].filter(function(x){return x[1]>0;});
    var free=Math.max(0,o.free),short=o.free<0?-o.free:0;
    var aria=seg.map(function(x){return x[0]+' '+m(x[1]);}).join(', ')+', '+(short?'short '+m(short):'left over '+m(free));
    var al=det.querySelector('.alloc');if(al){al.setAttribute('aria-label','Where this check goes: '+aria);al.innerHTML=seg.map(function(x){return '<i style="flex-grow:'+Math.max(0.0001,x[1]/100).toFixed(2)+';background:'+x[2]+'"></i>';}).join('')+(free>0?'<i style="flex-grow:'+(free/100).toFixed(2)+';background:transparent"></i>':'');}
    var lg=det.querySelector('ul.leg');if(lg)lg.innerHTML=seg.map(function(x){return '<li><i style="background:'+x[2]+'"></i><span>'+x[0]+'</span><b>'+m(x[1])+'</b></li>';}).join('')+'<li><i style="background:var(--track);border:1px solid var(--line2)"></i><span>'+(short?'Short':'Left over')+'</span><b class="p-amt" data-state="'+(short?'late':'plain')+'" id="v39DetLeft">'+m(short||free)+'</b></li>';
    var ca=$('chkAmt');if(ca)ca.textContent=m(o.check);
    var nt=lg&&lg.nextElementSibling;if(nt&&nt.classList.contains('note'))nt.textContent='Per check. Minimums are in “Card + loan minimums”; extra to debt is on top of them. Left over is your Free to spend.';
  }catch(e){if(window.console)console.error(e);}
}
/* (the old averaged paycheck split #pcBreak stays hidden on Today since V3.6, so it is left as it was) */

var _renderPayCard39f=renderPayCard;
renderPayCard=function(){var r=_renderPayCard39f.apply(this,arguments);v39PayDet();return r;};

/* ---------- Finance Dude rule 4: a restored backup with no APR uses the Not-sure default (24.99% for cards), marked Needs info, never 0% ---------- */
var _normalize39=normalize;
normalize=function(raw){
  var src=raw&&raw.data&&raw.app?raw.data:raw,miss={};
  try{(src&&src.debts||[]).forEach(function(d,i){var a=d&&d.apr;if(a===null||a===undefined||a===''||isNaN(+a)||+a<0||+a>99.99)miss[i]=1;});}catch(e){}
  var out=_normalize39.apply(this,arguments);
  try{out.debts.forEach(function(d,i){if(!miss[i]||d.asBill)return;if(d.kind==='card'&&d.tag==='promo')return;   /* a 0% promo's rate is 0 by design */
    if(d.kind!=='card'&&d.kind!=='car')return;   /* fixed payments (mortgage etc.) keep their own handling */
    var g=d.kind==='card'?CARD_APR_GUESS:9.99;
    d.apr=g;d.est=d.est||{};d.est.apr=1;});}catch(e){}
  return out;
};

/* ---------- Finance Dude rule 6: a saved copy of a shared plan keeps the shared debt-free month ----------
   The link carries the debts, this check's bills and the paycheck, not the sender's whole budget, so the copy can't rebuild their pace from income.
   It sets a monthly amount that reaches the same month (same debts, same order), and says so on Plan. */
var _shApply39=shApply;
shApply=function(snap){
  var r=_shApply39.apply(this,arguments);
  try{
    if(snap&&snap.df&&!(snap.hide&&snap.hide.a)&&/^\d{4}-\d\d$/.test(snap.df)&&data.debts.some(function(d){return d.balance>0;})){
      var tgt=snap.df,s=data.settings,keep={sc:s.scenario,cm:s.customMode,ca:s.customAmount};
      var mon=function(){compute();return C.df&&C.df.date&&C.cur&&!C.cur.never?iso(C.df.date).slice(0,7):'9999-99';};
      s.scenario='custom';s.customMode='amount';
      var lo=1,hi=1;data.debts.forEach(function(d){if(d.balance>0)hi+=d.balance;});hi=Math.ceil(hi);
      s.customAmount=hi;if(mon()<=tgt){
        while(hi-lo>1){var mid=Math.floor((lo+hi)/2);s.customAmount=mid;if(mon()<=tgt)hi=mid;else lo=mid;}
        s.customAmount=hi;compute();V3.v39match={df:tgt,amt:hi};if(typeof v3Save==='function')v3Save();save();renderAll();
      }else{s.scenario=keep.sc;s.customMode=keep.cm;s.customAmount=keep.ca;compute();}
    }
  }catch(e){if(window.console)console.error(e);}
  return r;
};
var _renderPlan39m=renderPlan;
renderPlan=function(){
  var r=_renderPlan39m.apply(this,arguments);
  try{var m=V3.v39match,pc=$('planCard');if(m&&pc&&!$('v39Match')&&data.settings.scenario==='custom'&&data.settings.customAmount===m.amt){
    pc.insertAdjacentHTML('beforeend','<p class="small muted" id="v39Match">This plan came from a shared link. The link carries the debts, this check’s bills and the paycheck, not the whole budget, so the pace is set to '+money0(m.amt)+' a month to match the shared debt-free month. Check it fits your money.</p>');}}catch(e){}
  return r;
};
var _v3Clean39=v3Clean;
v3Clean=function(o){var out=_v3Clean39.apply(this,arguments);try{var m=o&&o.v39match;if(m&&typeof m.df==='string'&&/^\d{4}-\d\d$/.test(m.df)&&isFinite(+m.amt)&&+m.amt>0)out.v39match={df:m.df,amt:Math.round(+m.amt)};}catch(e){}return out;};
/* V3 was loaded before this wrapper existed: pick the saved match note back up */
try{(function(){var raw=JSON.parse(localStorage.getItem(V3UI_KEY)||'null');if(raw&&raw.v39match){var c=v3Clean(raw);if(c.v39match)V3.v39match=c.v39match;}})();}catch(e){}

/* ---------- W2 (fix round 1): one month count. A months pace of N can finish in N-1 once the payment is rounded up (F4),
   so "Your pace" names the months the plan actually takes: the same count as the Plan header, Today and the sidebar ---------- */
function v39PaceLabel(){try{var c=C.cur;return c&&c.def&&c.def.key==='auto'&&c.def.kind==='months'&&c.months>0&&!c.never?'Your pace: '+plural(c.months,'month'):null;}catch(e){return null;}}
var _compute39w2=compute;
compute=function(){
  var r=_compute39w2.apply(this,arguments);
  try{var L=v39PaceLabel();if(L){C.cur.def.label=L;if(C.sc&&C.sc.auto){C.sc.auto.label=L;if(C.sc.auto.def)C.sc.auto.def.label=L;}}}catch(e){}
  return r;
};
var _v3SpreadN39=v3SpreadN;
v3SpreadN=function(){var n=_v3SpreadN39.apply(this,arguments);try{if(n&&C.cur&&C.cur.def&&C.cur.def.key==='auto'&&C.cur.months>0)return C.cur.months;}catch(e){}return n;};

/* ---------- F1 + F2 (fix round 1) ----------
   F1: a Calendar pay period is named by its deposit dates, never the period start: "Partner’s pay, Nov 26", "Dec 25 check + Partner’s pay, Dec 26".
   F2 (Finance Dude ruling, 9:47 PM: Today's numbers are right): ONE function gives each check's shortfall after holds and carry-forward.
   Today's warning (pdAheadInfo) and the Calendar pay periods both call it, so the two screens cannot disagree. */
function v39CheckShorts(P){
  var out=[];if(!P||!P.r)return out;
  out.push({D:P.D,c:Math.max(0,P.r.short||0),cur:true,j:0});
  if(P.hc&&P.later)P.hc.later.forEach(function(x,i){if(i>0&&P.later[i-1])out.push({D:P.later[i-1].D,c:x&&x.short>0?x.short:0,cur:false,j:i});});
  return out;
}
pdAheadInfo=function(P){
  if(!P.hc||!P.later)return null;
  var st=v39CheckShorts(P).filter(function(x){return !x.cur&&x.c>0;}).map(function(x){return {j:x.j,D:x.D,c:x.c};});
  var mine=P.r.short||0,all=[];if(mine)all.push({D:P.D,c:mine});st.forEach(function(x){all.push({D:x.D,c:x.c});});
  if(!st.length&&all.length<2)return null;
  var inc=0,due=0,end=null,s=0;
  if(st.length){var j=st[0].j;s=st[0].c;inc=P.r.check;due=P.r.step1;for(var k=0;k<j;k++){inc+=P.later[k].check;due+=P.later[k].step1;}end=addDays(P.later[j-1].D2,-1);}
  var across=null,tot=0;all.forEach(function(x){tot+=x.c;});if(all.length>1)across={dates:all.map(function(x){return x.D;}),c:tot};
  return {st:st,inc:inc,due:due,end:end,s:s,mine:mine,across:across,have:Math.max(0,c36(PD().cushHave))};
};
function v39PeriodName(r){
  var ds=r.deps||[];if(!ds.length)return dS(r.start)+' check';
  var you=ds.filter(function(x){return x.you;}),par=ds.filter(function(x){return x.partner&&!x.you;});
  return you.map(function(x){return dS(x.date)+' check';}).concat(par.map(function(x){return 'Partner’s pay, '+dS(x.date);})).join(' + ');
}
