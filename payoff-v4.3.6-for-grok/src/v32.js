/* ===================== V3.2: save you can see, required numbers, Accounts tab, honest tile rings =====================
   Loaded right after v3.js. Function declarations here replace the V3/V3.1 ones of the same name (dfQs, dfCapture, v3Clean, v3Save);
   everything else is wrapped. engine.js, app.js and tax-withholding.js are unchanged. */
TABS=['today','plan','cal','money'];   /* Debts + Money are one tab now ("Accounts", key money); Calendar is new */
var TAB_ALIAS={debts:'money',accounts:'money',calendar:'cal'};
var V32_VERSION='3.2';
/* ---------- the debt form: required fields (Finance Dude spec, Nov 24) ---------- */
function dfQs(p,t,d,m,isNew,ctx){
  var e=d.est||{},h='',fresh=isNew&&!DF.touched;
  var minV=d.min,aprV=d.apr,dueV=(isNew&&e.due!==0&&!DF.dueSet)?'':d.dueDay;
  var estMin=!isNew&&e.min,estApr=!isNew&&e.apr,estDue=!isNew&&e.due;
  if(t==='card'&&!isNew&&d.min===null&&e.min)minV=minOf(d,d.balance||0);
  var dueQ=qf(p+'Due','Due day','The day of the month it’s due, so Today can remind you.',estDue&&!isNew?d.dueDay:dueV,{nopre:true,mode:'numeric',ph:'e.g. 15',ns:true,est:estDue,estTxt:'Our guess: the '+ord(d.dueDay||1)+'. Fix it from your statement.'});
  if(t==='card'){
    h+=qf(p+'Min','Minimum payment','The smallest payment on your statement, the '+gl('minimum','minimum')+'.',minV,{ph:'e.g. 85',ns:true,est:estMin,estTxt:'Our guess from your balance. Check your statement.'});
    h+=qf(p+'Apr','Interest rate','The yearly rate on your statement, often called the '+gl('apr','APR')+'.',aprV,{nopre:true,suf:'%',ph:'e.g. 22.9',ns:true,est:estApr,estTxt:'A typical card rate, our guess.'});
    h+=dueQ;
    h+=qf(p+'Lim','Credit limit','The most you can charge on this card. It’s on your statement or card app. We use it to show how much of the card you’re using.',d.limit,{ph:'e.g. 5,000'});
    h+=qf(p+'Close','Statement closing day','On your statement (not the due day). Your balance on that day is what card companies report.',m.close,{nopre:true,mode:'numeric',ph:'e.g. 25'});
    h+=qf(p+'Orig','Starting balance','What you originally owed, so we can show how much you\'ve paid off. Optional — leave it blank if you do not know it.',m.orig,{ph:'e.g. 5,000'});
  }else if(t==='promo'){
    h+=qf(p+'Promo','When does the 0% end?','On your statement or card offer. We warn you 60 days before.',d.promoEnd||'',{type:'date',nopre:true});
    h+=qf(p+'After','Rate after the promo','What the rate jumps to once the 0% ends.',d.afterApr,{nopre:true,suf:'%',ph:'e.g. 26.99',ns:true});
    h+='<div class="f q" id="'+p+'Def-q"><div class="qlab"><span class="lbl0" id="'+p+'Def-l">If it isn’t paid off in time, is interest charged back to day one?</span></div><div class="small muted hint why">This is called deferred interest. Store cards often work this way. Check the offer terms.</div>'+chipsHtml(p+'def',[['yes','Yes'],['no','No'],['unsure','Not sure']],m.def||'',{label:'Deferred interest',cls:'sm three'})+'</div>';
    h+=qf(p+'Min','Minimum payment','The smallest payment on your statement, the '+gl('minimum','minimum')+'.',minV,{ph:'e.g. 40',ns:true,est:estMin,estTxt:'Our guess from your balance. Check your statement.'});
    h+=dueQ;
    h+=qf(p+'Lim','Credit limit','The most you can charge on this card. It’s on your statement or card app. We use it to show how much of the card you’re using.',d.limit,{ph:'e.g. 5,000'});
    h+=qf(p+'Close','Statement closing day','On your statement (not the due day). Your balance on that day is what card companies report.',m.close,{nopre:true,mode:'numeric',ph:'e.g. 25'});
    h+=qf(p+'Orig','Starting balance','What you originally owed, so we can show how much you\'ve paid off. Optional — leave it blank if you do not know it.',m.orig,{ph:'e.g. 5,000'});
  }else if(isLoanT(t)){
    h+=qf(p+'Orig','Original loan amount','How much you borrowed when the loan started. It’s on your loan papers or lender app. We use it to show how much you’ve paid off.',m.orig,{ph:'e.g. 18,000'});
    h+=qf(p+'Min','Monthly payment','What you pay on it each month.',minV,{ph:'e.g. 298',ns:true,est:estMin,estTxt:'Our guess for a typical '+V3T[t].name.toLowerCase()+'. Check your statement.'});
    h+=qf(p+'Apr','Interest rate','The yearly rate on your loan statement or app, often called the '+gl('apr','APR')+'.',aprV,{nopre:true,suf:'%',ph:'e.g. 6.5',ns:true,est:estApr,estTxt:m.aprHow==='solved'?'Worked out from your balance, payment and payments left. An estimate.':'A typical rate for a '+V3T[t].name.toLowerCase()+', our guess.'});
    h+=qf(p+'Left','Payments left (optional)','Helps us check the rate. Tap Not sure on the rate and we work it out from this.',m.left,{nopre:true,mode:'numeric',ph:'e.g. 48'});
    h+='<p class="small xchk" id="'+p+'Chk" aria-live="polite"></p>';
    h+=dueQ;
  }else if(t==='pay4'){
    h+=qf(p+'Left','Payments left','How many payments are still to go.',m.left,{nopre:true,mode:'numeric',ph:'e.g. 3'});
    h+=qf(p+'Min','Each payment','The amount of one payment.',m.each!=null?m.each:(isNew?'':d.min),{ph:'e.g. 75'});
    h+='<div class="f q"><div class="qlab"><span class="lbl0">How often?</span></div>'+chipsHtml(p+'pf',[['biweekly','Every 2 weeks'],['monthly','Monthly'],['weekly','Weekly']],m.pf||'biweekly',{label:'How often you pay',cls:'sm three'})+'</div>';
    h+=qf(p+'Next','Next payment (optional)','So Today can show it before it’s due.',m.next||'',{type:'date',nopre:true});
  }else if(t==='medical'){
    var pl=m.plan===true||(m.plan==null&&!isNew&&d.min!=null&&!e.min);
    h+='<div class="f q"><div class="qlab"><span class="lbl0">Are you on a payment plan for it?</span></div>'+chipsHtml(p+'mp',[['yes','Yes'],['no','No']],isNew&&m.plan==null?'':(pl?'yes':'no'),{label:'On a payment plan',cls:'sm'})+'</div>';
    h+='<div id="'+p+'MpBox"'+(pl?'':' hidden')+'>'+qf(p+'Min','Monthly amount','What the plan asks for each month.',pl?d.min:'',{ph:'e.g. 50'})+'</div>';
    h+='<p class="small muted" id="'+p+'MpNo"'+(m.plan===false||(!pl&&!isNew)?'':' hidden')+'>No interest is counted. We plan a small monthly payment (an estimate) so it gets paid off. Change it any time.</p>';
    h+=dueQ;
  }else{ /* mortgage / fixed loan: a bill you pay, not sped up */
    h+=qf(p+'Min','Monthly payment','The same amount you pay every month.',minV,{ph:'e.g. 1,350'});
    h+=qf(p+'Apr','Interest rate (optional)','Only shown on the Accounts tab.',aprV,{nopre:true,suf:'%',ph:'e.g. 6.5'});
    h+=dueQ;
    h+=qf(p+'Orig','Starting balance','What you originally owed, so we can show how much you\'ve paid off. Optional — leave it blank if you do not know it.',m.orig,{ph:'e.g. 5,000'});
  }
  return h;
}
function dfCapture(){ /* keep what was typed when the type changes (V3.2 adds Orig and Close; an untouched prefilled name follows the new type) */
  if(!DF)return {};var p=DF.p,o={};['Name','Bal','Min','Apr','Due','Left','Promo','After','Next','Lim','Orig','Close'].forEach(function(k){var e=$(p+k);if(e)o[k]=e.value;});
  if(!DF.named)delete o.Name;
  o.est={};document.querySelectorAll('#'+p+'Form input[data-est]').forEach(function(e){o.est[e.id.slice(p.length)]=1;});
  return o;
}
/* name is required: a new debt starts with the type's name filled in (Credit card, Car loan 2, ...), so saving never needs a blank name */
var _dfHtml31=dfHtml;
dfHtml=function(p,d,isNew,ctx){
  var h=_dfHtml31(p,d,isNew,ctx);
  if(isNew&&DF&&!DF.named){var nm=v3AutoName(DF.t,null);h=h.replace('id="'+p+'Name" type="text" inputmode="text" autocomplete="off" maxlength="60" placeholder="'+esc(V3T[DF.t].name)+'" value=""','id="'+p+'Name" type="text" inputmode="text" autocomplete="off" maxlength="60" placeholder="'+esc(V3T[DF.t].name)+'" value="'+esc(nm)+'"');}
  h=h.replace('<label for="'+p+'Name">Name</label>','<label for="'+p+'Name">Name <span class="req">(required)</span></label>');
  return h;
};
function v32FocusInvalid(){
  if(!DF)return;var f=$(DF.p+'Form');if(!f)return;
  var el=f.querySelector('[aria-invalid="true"]');
  if(!el){var er=[].slice.call(f.querySelectorAll('.err')).filter(function(e){return e.textContent;})[0];if(er){var q=er.closest('.f');el=q&&q.querySelector('input,button');}}
  if(el){try{el.focus({preventScroll:true});}catch(e){}if(el.scrollIntoView)el.scrollIntoView({block:'center',behavior:REDUCED?'auto':'smooth'});}
}
/* the fields each kind needs for the plan to be right (exactly what the engine and the V3.1 credit math read) */
function v32Need(t){
  if(t==='card')return ['Name','Bal','Lim','Apr','Min','Due','Close'];
  if(t==='promo')return ['Name','Bal','Lim','Min','Due','Close','Promo'];
  if(isLoanT(t))return ['Name','Bal','Orig','Apr','Min','Due'];
  return ['Name'];
}
var V32_MSG={
  Name:'Add a name, like the bank or store',
  Bal:'Add how much you owe to continue',
  Lim:'Add the credit limit. It’s on your statement or card app.',
  Apr:'Add the interest rate, or tap Not sure for a typical rate (marked as a guess)',
  Min:'Add the minimum payment, or tap Not sure for our guess',
  Due:'Add the due day (1 to 31), or tap Not sure',
  Close:'Add the statement closing day (1 to 31). It’s on your statement, near the due date.',
  Orig:'Add the original loan amount. It’s on your loan papers or lender app.',
  Promo:'Pick the day the 0% ends to continue'
};
var _dfRead31=dfRead;
dfRead=function(){
  if(!DF)return false;var p=DF.p,t=DF.t,extra={};
  var r=_dfRead31();
  var le=$(p+'Lim-e');if(le&&/tap Not sure/.test(le.textContent))le.textContent='Type the credit limit (more than $0)';
  function el(k){return $(p+k);}
  function shown(k){var e=el(k);return !!(e&&!e.closest('[hidden]'));}
  function blank(k){var e=el(k);return !e||!String(e.value).trim();}
  function errOn(k){var e=$(p+k+'-e');return !!(e&&e.textContent);}
  var origV=null;
  v32Need(t).forEach(function(k){
    if(!shown(k)||errOn(k))return;
    if(blank(k)){var m=V32_MSG[k];if(k==='Min'&&isLoanT(t))m='Add the monthly payment, or tap Not sure for our guess';extra[k]=m;return;}
    if(k==='Lim'||k==='Orig'){var v=parseMoney(String(el(k).value).replace(/^\s*\$\s*/,''),{});if(!v.ok)extra[k]=v.err;else if(!(v.val>0))extra[k]=k==='Lim'?'Type the credit limit (more than $0)':'Type the original loan amount (more than $0)';else if(k==='Orig')origV=v.val;}
    if(k==='Close'){var c=parseMoney(String(el(k).value),{min:1,max:31,whole:true,unit:'day'});if(!c.ok)extra[k]=c.err;}
  });
  if(Object.keys(extra).length){Object.keys(extra).forEach(function(k){setErr(p+k,extra[k]);});v32FocusInvalid();return false;}
  if(!r){v32FocusInvalid();return false;}
  if(isLoanT(t)&&origV>0)r.m.orig=Math.round(origV*100)/100;
  else if(!isLoanT(t)){ /* V411-01: optional Starting balance, stored as m.orig; never written to locked d.start */
    var oe=$(p+'Orig');
    if(oe){var raw=String(oe.value).replace(/^\s*\$\s*/,'').trim();
      if(!raw){delete r.m.orig;}
      else{var ov=parseMoney(raw,{});if(!ov.ok){setErr(p+'Orig',ov.err);v32FocusInvalid();return false;}
        if(!(ov.val>0)){setErr(p+'Orig','Type the starting balance (more than $0), or leave it blank');v32FocusInvalid();return false;}
        r.m.orig=Math.round(ov.val*100)/100;}
    }
  }
  return r;
};
/* ---------- UI storage: V3.2 keeps the loan's original amount and the calendar's data in payoffShare.v3ui ---------- */
function v3Clean(o){
  var out=v3Blank();if(!o||typeof o!=='object')return out;
  out.guessSeen=o.guessSeen===2?2:(o.guessSeen?1:0);
  var d=o.d&&typeof o.d==='object'?o.d:{};
  Object.keys(d).slice(0,400).forEach(function(id){
    var m=d[id];if(!m||typeof m!=='object'||String(id).length>40)return;var r={};
    if(V3T[m.t])r.t=m.t;
    if(m.def==='yes'||m.def==='no'||m.def==='unsure')r.def=m.def;
    var l=Number(m.left);if(isFinite(l)&&l>=1&&l<=600&&Math.round(l)===l)r.left=l;
    var e=Number(m.each);if(isFinite(e)&&e>0&&e<1e7)r.each=Math.round(e*100)/100;
    if(m.pf==='weekly'||m.pf==='biweekly'||m.pf==='monthly')r.pf=m.pf;
    if(typeof m.next==='string'&&/^\d{4}-\d\d-\d\d$/.test(m.next))r.next=m.next;
    if(m.plan===true||m.plan===false)r.plan=m.plan;
    if(m.aprHow==='solved'||m.aprHow==='typical'||m.aprHow==='card')r.aprHow=m.aprHow;
    var cd=Number(m.close);if(isFinite(cd)&&cd>=1&&cd<=31&&Math.round(cd)===cd)r.close=cd;
    var og=Number(m.orig);if(isFinite(og)&&og>0&&og<1e9)r.orig=Math.round(og*100)/100;   /* V3.2 original loan amount */
    out.d[id]=r;
  });
  if(o.credit===true)out.credit=true;
  out.cal=calClean(o.cal);   /* V3.2 calendar: bill due dates, groups, paid marks, income received, filters (cal32.js) */
  return out;
}
function v3Save(){
  try{if(!Object.keys(V3.d).length&&!V3.guessSeen&&!V3.credit&&calEmpty(V3.cal))localStorage.removeItem(V3UI_KEY);else localStorage.setItem(V3UI_KEY,JSON.stringify(V3));if(SAVE)SAVE.uiOk=true;}catch(e){if(SAVE)SAVE.uiOk=false;}
  if(SAVE){SAVE.at=Date.now();saveUi();}
}
/* ---------- Save you can see ---------- */
var SAVE={at:0,uiOk:true};
var _save31=save;
save=function(){_save31();if(storageOK)SAVE.at=Date.now();saveUi();};
function savedWhen(){
  if(!SAVE.at)return 'Saved on this phone';
  var s=Math.round((Date.now()-SAVE.at)/1000);
  if(s<60)return 'Saved just now';if(s<3600)return 'Saved '+Math.floor(s/60)+' min ago';
  return 'Saved at '+new Date(SAVE.at).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});
}
function saveUi(){
  var ok=storageOK!==false&&SAVE.uiOk!==false,t=ok?savedWhen():'Not saved. This browser is blocking storage.';
  var b=$('saveBar'),x=$('saveTxt'),st=$('saveState');
  if(x)x.textContent=t;
  if(b){b.classList.toggle('bad',!ok);b.setAttribute('aria-label',(ok?t+' on this phone':t)+'. Open Back up and Restore');var ic=b.querySelector('.sv-ic');if(ic)ic.textContent=ok?'✓':'!';}
  if(st)st.innerHTML=ok?'<span aria-hidden="true">✓ </span>'+esc(t)+' on this phone':'<span aria-hidden="true">! </span>'+esc(t)+' Tap Back up my data to keep a copy.';
}
setInterval(function(){if(!document.hidden)saveUi();},20000);
function saveNow(){
  save();v3Save();
  var ok=false;try{ok=localStorage.getItem(KEY)===JSON.stringify(data);}catch(e){}
  var tm=new Date().toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});
  if(ok)toast('Saved ✓ '+tm+'. Everything is kept on this phone.');else toast('Couldn’t save in this browser. Tap Back up my data to keep a copy.');
  saveUi();return ok;
}
document.addEventListener('click',function(e){
  var t=e.target&&e.target.closest?e.target.closest('#saveBar,#saveNow,#bkBtn,#rsBtn,[data-needinfo],[data-calgo]'):null;if(!t)return;
  if(t.id==='saveBar'){showTab('money');var c=$('saveCard');if(c){c.scrollIntoView({block:'start'});var h=$('h-save');if(h){h.setAttribute('tabindex','-1');h.focus({preventScroll:true});}}return;}
  if(t.id==='saveNow'){saveNow();return;}
  if(t.id==='bkBtn'){openBackup('export');return;}
  if(t.id==='rsBtn'){openBackup('import');return;}
  if(t.dataset.calgo!==undefined){showTab('cal');return;}
  if(t.dataset.needinfo){e.preventDefault();e.stopPropagation();openDebt(t.dataset.needinfo);setTimeout(v32ShowMissing,60);}
},true);
/* backup sheet: plain names and the two-copies note */
var _openBackup31=openBackup;
openBackup=function(mode){
  _openBackup31(mode);
  var h=$('sheetTitle');if(h)h.textContent=mode==='export'?'Back up my data':'Restore from backup';
  var ok=$('sheetOk');if(ok&&mode!=='export')ok.textContent='Restore';
  var f=$('sheetForm'),p=f&&f.querySelector('p.small.muted');
  if(p)p.insertAdjacentHTML('afterend','<p class="small sc-two">The home-screen app and Safari keep separate copies. Back up in one, then Restore in the other (or on a new phone) to move your data.</p>');
};
/* the old buttons in "Privacy and files" do the same thing */
/* ---------- Tabs: Accounts = Debts + Money; old routes land on it ---------- */
var _normalize31=normalize;
normalize=function(raw){
  try{var r=raw&&raw.data&&raw.app?raw.data:raw;if(r&&r.settings&&TAB_ALIAS[r.settings.tab]){raw=JSON.parse(JSON.stringify(raw));r=raw&&raw.data&&raw.app?raw.data:raw;r.settings.tab=TAB_ALIAS[r.settings.tab];}}catch(e){}
  return _normalize31(raw);
};
var _showTab31=showTab;
showTab=function(t){
  var toDebts=t==='debts';t=TAB_ALIAS[t]||t;_showTab31(t);
  if(toDebts){var h=$('h-debts');if(h)window.scrollTo(0,Math.max(0,h.getBoundingClientRect().top+window.scrollY-12));}
};
renderTab=function(t){
  t=TAB_ALIAS[t]||t;
  var empty=!hasPlan();document.body.classList.toggle('nodebt',empty&&(t==='today'||t==='plan'));
  document.body.classList.toggle('isample',!!data.sample);
  if(empty&&(t==='today'||t==='plan')){renderEmpty(t);deskSync(t);saveUi();return;}
  if(t==='today')renderToday();else if(t==='plan')renderPlan();else if(t==='cal')renderCal();else{renderDebts();renderMoney();}
  deskSync(t);saveUi();
};
function routeHash(){
  var h=String(location.hash||'').replace(/^#\/?/,'').toLowerCase();if(!h)return;
  var map={today:'today',plan:'plan',cal:'cal',calendar:'cal',money:'money',accounts:'money',debts:'debts'};
  if(map[h]&&data.settings.onboarded)showTab(map[h]);
}
window.addEventListener('hashchange',routeHash);
setTimeout(routeHash,0);
/* ---------- Tiles: % of limit used for cards, % paid off for loans, never a 0% "paid since you added it" ---------- */
function v32Orig(d){var m=v3Meta(d.id);return m.orig>0?m.orig:null;}
function ringInfo(d){
  if(!d||d.balance===null)return null;var t=v3Type(d),bal=Math.max(0,d.balance);
  if(d.kind==='card'&&d.limit>0){var p=100*bal/d.limit,n=upct(p);return {pct:p,cls:p>=50?'bad':(p>=30?'warn':'ok'),big:n+'%',small:'used',say:'Using '+n+'% of '+money0(d.limit)+' limit'+(p>=50?', high':(p>=30?', above 30%':''))};}
  if(isLoanT(t)){var o=v32Orig(d);if(!o)return null;var q=v431Pct((o-bal)/o,bal);return {pct:q,cls:'ok',big:q+'%',small:'paid off',say:q+'% of the '+money0(o)+' loan paid off'};}
  if(bal<=0.005)return {pct:100,cls:'ok',big:'100%',small:'paid off',say:'Paid off'};
  var pp=pctPaid(d);if(pp>0)return {pct:pp,cls:'ok',big:pp+'%',small:'paid',say:pp+'% paid since you added it'};
  return null;
}
function missingInfo(d){
  var t=v3Type(d),m=v3Meta(d.id),out=[];if(d.asBill)return out;
  var plan=d.kind==='card'||d.kind==='car';
  if(plan&&d.balance===null)out.push('balance');
  if(t==='card'||t==='promo'){if(!(d.limit>0))out.push('credit limit');if(!m.close)out.push('statement closing day');if(t==='promo'&&!d.promoEnd)out.push('promo end date');}
  if(isLoanT(t)){if(!(m.orig>0))out.push('original loan amount');}
  return out;
}
function v32ShowMissing(){
  if(!DF)return;var p=DF.p,first=null;
  v32Need(DF.t).forEach(function(k){var e=$(p+k);if(!e||e.closest('[hidden]'))return;if(!String(e.value).trim()&&(k==='Lim'||k==='Close'||k==='Orig'||k==='Promo'||k==='Bal')){setErr(p+k,'Needed for your plan. '+V32_MSG[k]);if(!first)first=e;}});
  if(first){first.focus({preventScroll:true});first.scrollIntoView({block:'center'});}
}
var _renderDebts31=renderDebts;
renderDebts=function(){
  _renderDebts31();
  var ds=$('dSub');if(ds)ds.textContent='Debts, bills, income';
  document.querySelectorAll('#tab-debts .addlim').forEach(function(a){a.remove();});
  document.querySelectorAll('#debts .tile[data-open]').forEach(function(t){
    var d=debtById(t.dataset.open);if(!d)return;
    var r=ringInfo(d),miss=missingInfo(d),tm=t.querySelector('.tmini'),sr=t.querySelector('.sr');
    if(tm){if(r){tm.className='tmini r32 r32-'+r.cls;tm.innerHTML=ringSvg(Math.min(100,r.pct),22,6)+'<span aria-hidden="true"><b>'+esc(r.big)+'</b><small>'+esc(r.small)+'</small></span>';}else tm.remove();}
    else if(r){var row=t.querySelector('.t-row');if(row)row.insertAdjacentHTML('beforeend','<div class="tmini r32 r32-'+r.cls+'">'+ringSvg(Math.min(100,r.pct),22,6)+'<span aria-hidden="true"><b>'+esc(r.big)+'</b><small>'+esc(r.small)+'</small></span></div>');}
    var m=v3Meta(d.id),ul=t.querySelector('.t-util');
    if(ul&&d.kind==='card'){ul.querySelectorAll('.t-uk').forEach(function(x){x.remove();});ul.insertAdjacentHTML('beforeend','<div class="small t-close">'+(m.close?'<b>Closes the '+ord(m.close)+'.</b> ':'')+'Card companies report your balance on the statement closing day. Paying before that date lowers what lenders see.</div>');}
    if(sr)sr.textContent='. '+(r?r.say+'. ':'')+(miss.length?'Needs info: '+miss.join(', ')+'. ':'')+'Open details';
    if(miss.length){
      var top=t.querySelector('.t-top');if(top&&!top.querySelector('.need'))top.insertAdjacentHTML('beforeend','<span class="badge need">Needs info</span>');
      var a=document.createElement('button');a.type='button';a.className='btn needinfo';a.dataset.needinfo=d.id;a.textContent='Add missing info: '+miss.join(', ');a.setAttribute('aria-label','Add missing info for '+d.name+': '+miss.join(', '));t.insertAdjacentElement('afterend',a);
    }
  });
  var nb=$('needAll'),nn=data.debts.filter(function(d){return missingInfo(d).length;}).length,box=$('debts');
  if(!nb&&box){nb=document.createElement('p');nb.id='needAll';nb.className='needall';nb.setAttribute('role','note');box.parentNode.insertBefore(nb,box);}
  if(nb){nb.hidden=!nn;nb.textContent=nn?(nn===1?'1 debt needs info':nn+' debts need info')+' before your plan is exact. Tap “Add missing info” under it.':'';}
};
var _openDebtSheet31=openDebtSheet;
openDebtSheet=function(id){
  _openDebtSheet31(id);var d=debtById(id);if(!d)return;var r=ringInfo(d),tm=document.querySelector('#sheet .tmini');if(!tm)return;
  var lab=tm.previousElementSibling&&tm.previousElementSibling.querySelector('.muted.small');
  if(!r){tm.remove();if(lab&&/paid so far/.test(lab.textContent))lab.textContent='';return;}
  var C2=2*Math.PI*28;tm.classList.add('r32s','r32-'+r.cls);
  tm.innerHTML='<svg viewBox="0 0 68 68" aria-hidden="true"><circle cx="34" cy="34" r="28" fill="none" stroke="var(--track)" stroke-width="8"/><circle class="arc" cx="34" cy="34" r="28" fill="none" stroke-width="8" stroke-linecap="round" stroke-dasharray="'+C2.toFixed(2)+'" stroke-dashoffset="'+(C2*(1-Math.min(100,r.pct)/100)).toFixed(2)+'"/></svg><span style="color:var(--text)" aria-hidden="true">'+esc(r.big)+'</span>';
  if(lab)lab.textContent=r.say;
  var miss=missingInfo(d);if(miss.length){var b=document.querySelector('#sheet .btns');if(b)b.insertAdjacentHTML('afterbegin','<button class="btn primary" type="button" data-needinfo="'+esc(d.id)+'">Add missing info: '+esc(miss.join(', '))+'</button>');}
};
/* version line on Accounts */
(function(){var c=$('setCard');if(c)c.insertAdjacentHTML('beforeend','<p class="small muted ver" id="verLine">Payoff V4.0</p>');})();
/* sample data: made-up closing days, loan amount and bill due days, so the example shows every V3.2 feature (nothing here is anyone's real data) */
var _sampleData31=sampleData;
sampleData=function(){
  var d=_sampleData31();
  try{
    V3.d.s1=Object.assign({},V3.d.s1||{},{close:7});V3.d.s2=Object.assign({},V3.d.s2||{},{close:15});V3.d.s3=Object.assign({},V3.d.s3||{},{orig:18000});
    var c=CALD(),days={electric:[9,1],phone:[22],internet:[30],insurance:[14],childcare:[1],streaming:[31]};
    d.bills.forEach(function(b){var k=String(b.name).toLowerCase(),x=days[k];if(x){c.bm['b:'+k]={day:x[0]};if(x[1])c.bm['b:'+k].vary=1;}});
  }catch(e){}
  return d;
};

/* ================= V3.3: setup "pace" step = debt-free timeframes =================
   Options (Ops spec, V3.4): All in (recommended), 6 / 12 / 18 / 24 / 36 months, Pick my own (3 to 60 months). Over budget = "Tight" tag.
   Each shows the monthly payment it takes and whether it fits, using the same numbers as the Plan tab's
   "Compare payoff timelines" (runScenario level plans, dfDate, cmpFit). Over budget: says how much more a month.
   36 months is a real preset (like 6/12/18/24); "Pick my own" is the existing Custom months pace. */
SCEN_OK.push('36');
SCEN.splice(5,0,['36','36 mo']);
CMP.splice(5,0,['36','36 months']);
var _compute33=compute;
function curFrom33(k){C.cur=C.sc[k];C.ctx=null;C.df=null;
  if(C.cur&&C.cur.sim){C.ctx=makeCtx(today,C.cur.sim,C.planInfo,C.fixInfo,{payAnchor:parseISO(data.settings.payAnchor),payFreq:data.income.freq,payNet:data.income.youCheck});C.df=debtFree(C.ctx);}}
/* V3.4 (Finance Dude): "All in" is the fastest whole-month LEVEL plan (every debt finishes the same month). That level payment is
   usually a bit under the money left for debt, because one month sooner as a level plan costs more than you have. But the same
   full amount, rolled highest-rate-first, often DOES finish a month or more sooner. When it does, All in now sends everything left
   (payment = the money left for debt, date from that run, $0 to spare). When it doesn't finish any sooner, All in keeps the level
   plan and C.allInLeft says why the small leftover stays with you. */
function allInFull33(){
  var au=C.sc.auto;C.allInLeft=null;if(!au||!au.level||au.never||C.autoN==null||!(C.money>au.payment+0.5))return;
  var pay=Math.min(C.money,Math.round(C.money)),st=data.settings.strategy,sim=simulate(C.inp,{payment:pay,strategy:st});   /* rounded like availR, so cmpFit shows $0 left */
  if(sim.never||!(sim.months>0))return;
  if(sim.months<au.months){
    C.sc.auto={def:{key:'auto',label:'Your pace: '+plural(sim.months,'month'),kind:'amount',amount:pay},key:'auto',label:'Your pace: '+plural(sim.months,'month'),
      payment:pay,sim:sim,never:sim.never,months:sim.months,interest:sim.totalInterest,allIn:true,levelN:au.months,levelPay:au.payment};
    C.autoN=sim.months;
  }else C.allInLeft={left:C.money-au.payment,months:au.months};
}
compute=function(){
  _compute33.apply(this,arguments);
  C.sc['36']=runScenario('36',C.inp);
  allInFull33();
  var k=data.settings.scenario;
  if(k==='36'||(k==='auto'&&C.sc.auto&&C.sc.auto.allIn))curFrom33(k);
};
function allInInfo(){
  /* what All in gives with all of your extra income going to debt (sliders neutral): read it, then put everything back */
  var s=data.settings,sl0=s.sl,sc0=s.scenario;s.sl={ot:0,rentPct:100,extra:0};s.scenario='auto';compute();
  var r={date:C.df&&C.df.date?C.df.date:null,pay:C.cur&&C.cur.payment?C.cur.payment:0,allIn:!!(C.cur&&C.cur.allIn),left:C.allInLeft};r.fit=fitFor(r.pay);
  s.sl=sl0;s.scenario=sc0;compute();return r;
}
var PACE33=[['auto','All in (recommended)'],['6','6 months'],['12','12 months'],['18','18 months'],['24','24 months'],['36','36 months'],['custom','Pick my own']];
var PACE_MIN=3,PACE_MAX=60;   /* Ops spec: setup's own timeframe is 3 to 60 months (the Plan tab's Custom box keeps its own 1 to 120) */
function paceCustomSc(n){var s=data.settings,m0=s.customMode,n0=s.customMonths;s.customMode='months';s.customMonths=n;var r=runScenario('custom',C.inp);s.customMode=m0;s.customMonths=n0;return r;}
/* an older saved Custom value outside 3 to 60 (set in the Plan tab's 1-120 box before V3.4) is kept as-is, not clamped */
function paceLegacy(){return OB.paceSaved!=null&&OB.paceN===OB.paceSaved&&OB.paceN>=1&&OB.paceN<=120&&!(OB.paceN>=PACE_MIN&&OB.paceN<=PACE_MAX);}
function paceInfo(k){
  /* {pay, date, fit:{ok,spare|gap,hrs}} for one option, from the same scenarios the Plan tab shows */
  var sc,date;
  if(k==='auto'){var a=allInInfo();return {pay:a.pay,date:a.date,fit:cmpFit({payment:a.pay}),never:!a.date,auto:true,left:a.left,allIn:a.allIn};}
  if(k==='custom'){if(!(OB.paceN>=PACE_MIN&&OB.paceN<=PACE_MAX)&&!paceLegacy())return null;sc=paceCustomSc(OB.paceN);}
  else sc=C.sc[k];
  if(!sc||sc.invalid)return null;
  date=dfDate(sc);return {pay:sc.payment,date:date,fit:cmpFit(sc),never:!!sc.never};
}
function paceFitHtml(i){
  if(!i)return '';
  if(i.never)return '<span class="pc-fit bad">This doesn’t pay down the balance yet</span>';
  if(i.fit.ok&&i.auto){
    /* All in: never "to spare" next to "everything left goes to debt". $0 left, or a plain reason why a small amount stays with you */
    if(i.fit.spare<=0)return '<span class="pc-fit ok">Fits your money · uses everything left for debt</span>';
    return '<span class="pc-fit ok">Fits your money · '+money0(i.fit.spare)+' a month stays with you (paying it wouldn’t make you debt-free any sooner)</span>';}
  if(i.fit.ok)return '<span class="pc-fit ok">Fits your money · '+money0(i.fit.spare)+' a month to spare</span>';
  return '<span class="pc-fit bad">Needs '+money0(i.fit.gap)+' more a month than you have'+(i.fit.hrs?' (about '+i.fit.hrs+' extra hours each payday)':'')+'</span>';
}
function paceOptHtml(k,lab){
  var on=OB.pace===k,i=paceInfo(k),sub='',id='pc-'+k;
  /* V3.4: when All in is the faster rolled plan, say the order (as the Plan tab does): highest rate first (or smallest balance first) */
  if(k==='auto')sub='Everything left after bills goes to debt'+(i&&i.allIn?', '+(data.settings.strategy==='snowball'?'smallest balance first':'highest rate first'):'')+(i&&i.date?' · debt-free by '+dMYs(i.date):'');
  else if(k==='custom')sub=i&&i.date?(paceLegacy()?'Your saved timeframe: '+plural(OB.paceN,'month')+', by '+dMYs(i.date)+' (new picks are '+PACE_MIN+' to '+PACE_MAX+')':'Debt-free in '+plural(OB.paceN,'month')+', by '+dMYs(i.date)):'Choose how many months';
  else sub=i&&i.date?'Debt-free by '+dMYs(i.date):'';
  var pay=i?'<span class="pc-pay num">'+money0(Math.ceil(i.pay-1e-9))+' a month</span>':'';
  var tight=i&&!i.never&&i.fit&&!i.fit.ok?' <span class="pc-tag">Tight</span>':'';
  return '<button type="button" class="opt pc-opt" id="'+id+'" data-pace="'+k+'" aria-pressed="'+on+'" aria-describedby="'+id+'-d">'+
    '<span class="pc-top"><span class="pc-lab"><b>'+esc(lab)+'</b>'+tight+'</span>'+pay+'</span>'+
    '<span class="pc-d" id="'+id+'-d"><span class="small">'+esc(sub)+'</span>'+(i?'<br>'+paceFitHtml(i):'')+'</span></button>';
}
function paceBody33(){
  compute();
  if(!OB.pace){var sc=data.settings.scenario;OB.pace=data.settings.onboarded&&PACE33.some(function(o){return o[0]===sc;})?sc:'auto';}
  if(OB.pace==='custom'&&OB.paceN==null){OB.paceN=data.settings.customMode==='months'?data.settings.customMonths:null;OB.paceSaved=OB.paceN;}
  var h='<div class="pc-list" role="group" aria-labelledby="onbT">'+PACE33.map(function(o){return paceOptHtml(o[0],o[1]);}).join('')+'</div>';
  h+='<div class="f pc-custom" id="paceCustom"'+(OB.pace==='custom'?'':' hidden')+'><label for="paceN">Months until debt-free <span class="small muted">('+PACE_MIN+' to '+PACE_MAX+')</span></label>'+
     '<input id="paceN" type="text" inputmode="numeric" autocomplete="off" maxlength="3" placeholder="e.g. 30" value="'+(OB.paceN!=null?esc(String(OB.paceN)):'')+'" aria-describedby="paceN-e paceN-h">'+
     '<div class="small muted" id="paceN-h">Your monthly payment and date update as you type.</div><div class="err" id="paceN-e" role="alert"></div></div>';
  return h;
}
function paceRefresh(k){var b=$('pc-'+k);if(!b)return;var t=document.createElement('div');t.innerHTML=paceOptHtml(k,(PACE33.filter(function(o){return o[0]===k;})[0]||[])[1]);b.replaceWith(t.firstChild);}
function paceRead(){
  if(OB.pace!=='custom'){var i=paceInfo(OB.pace),b={'auto':'Everything left for debt (recommended)','6':'6 months','12':'12 months','18':'18 months','24':'24 months','36':'36 months'}[OB.pace];if(b)PACE_NAME[OB.pace]=b+(i&&i.date?' (debt-free by '+dMYs(i.date)+')':'');return true;}
  if(paceLegacy()&&$('paceN')&&String($('paceN').value).trim()===String(OB.paceSaved)){setErr('paceN','');paceName();return true;}
  var e=$('paceN'),p=parseMoney(e?e.value:'',{required:true,whole:true,min:PACE_MIN,max:PACE_MAX,unit:'months'});
  if(!p.ok){setErr('paceN',String(e&&e.value||'').trim()?p.err:'Type how many months, from '+PACE_MIN+' to '+PACE_MAX);if(e)e.focus();return false;}
  setErr('paceN','');OB.paceN=p.val;paceName();return true;
}
function paceName(){if(OB.paceN>=PACE_MIN||paceLegacy()){var i=paceInfo('custom');PACE_NAME.custom='Your own: '+plural(OB.paceN,'month')+(i&&i.date?' (debt-free by '+dMYs(i.date)+')':'');}}
PACE_NAME={'auto':'Everything left for debt (recommended)','12':'12 months','18':'18 months','24':'24 months','36':'36 months','6':'6 months','custom':'Your own timeframe'};
STEP.pace={t:function(){return 'How fast do you want to be debt-free?';},s:function(){return 'Pick a timeframe. Each one shows what it takes each month. You can change it any time on the Plan tab.';},b:paceBody33,r:paceRead};
document.addEventListener('click',function(e){
  var t=e.target&&e.target.closest?e.target.closest('#obBody [data-pace]'):null;if(!t)return;
  e.stopPropagation();e.preventDefault();OB.pace=t.dataset.pace;
  document.querySelectorAll('#obBody [data-pace]').forEach(function(b){b.setAttribute('aria-pressed',String(b.dataset.pace===OB.pace));});
  var c=$('paceCustom');if(c){c.hidden=OB.pace!=='custom';if(OB.pace==='custom'){var n=$('paceN');if(n)setTimeout(function(){n.focus({preventScroll:true});try{c.scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});}catch(x){}},30);}else setErr('paceN','');}
},true);
document.addEventListener('input',function(e){if(!e.target||e.target.id!=='paceN')return;
  var p=parseMoney(e.target.value,{required:true,whole:true,min:PACE_MIN,max:PACE_MAX,unit:'months'});OB.paceN=p.ok?p.val:(String(e.target.value).trim()===String(OB.paceSaved)?OB.paceSaved:null);if(p.ok){setErr('paceN','');paceName();}
  paceRefresh('custom');var b=$('pc-custom');if(b)b.setAttribute('aria-pressed',String(OB.pace==='custom'));});
var _finishWizard33=finishWizard;
finishWizard=function(){
  /* an older saved Custom value outside 3 to 60 (e.g. 90 months from the Plan box) is kept as-is unless it was changed here */
  if(OB.pace==='custom'){if(OB.paceN>=PACE_MIN&&OB.paceN<=PACE_MAX){data.settings.customMode='months';data.settings.customMonths=OB.paceN;}
    else if(!(OB.paceSaved!=null&&OB.paceN===OB.paceSaved))OB.pace='auto';}
  return _finishWizard33.apply(this,arguments);
};
/* ---------- V3.4: clear "+ Add a debt" buttons inside the Debts section (iOS users couldn't find the small header button).
   One right under the Debts heading (always), and a second under the last debt tile once there are 2+ debts. ---------- */
function addDebtBtn(id){var b=document.createElement('button');b.type='button';b.id=id;b.className='btn add-debt-wide';
  b.innerHTML='<svg class="ico" aria-hidden="true"><use href="#i-plus"/></svg>Add a debt';
  b.addEventListener('click',function(e){e.preventDefault();openDebt(null);});return b;}
function addDebtSync(){var b=$("addDebtEnd");if(b)b.hidden=!((typeof data!=="undefined"&&data&&data.debts||[]).length>=2);}
(function(){
  var hb=$('addDebt');if(hb){var tn=[].slice.call(hb.childNodes).filter(function(n){return n.nodeType===3&&n.nodeValue.trim();})[0];if(tn)tn.nodeValue='Add debt';}
  var h=$('h-debts'),tiles=$('debts');if(!h||!tiles||$('addDebtTop'))return;
  var t=addDebtBtn('addDebtTop');t.classList.add('top');h.parentNode.insertBefore(t,h.nextSibling);
  var e=addDebtBtn('addDebtEnd');tiles.parentNode.insertBefore(e,tiles.nextSibling);
  addDebtSync();try{new MutationObserver(addDebtSync).observe(tiles,{childList:true,subtree:true});}catch(x){}
})();

/* V3.4: when All in became the faster rolled run (not a level plan), keep Today's "One thing to know" tip working: what an extra $100 a month does */
var _insightData34=insightData;
insightData=function(){var c=C.cur;if(!c||!c.allIn||c.never)return _insightData34.apply(this,arguments);
  var st=data.settings.strategy,s2=simulate(C.inp,{payment:c.payment+100,strategy:st});var o=nextUp(null);
  return {months:c.months-s2.months,saved:c.interest-s2.totalInterest,first:o?o.name.split(' (')[0]:null,apr:o?o.apr:0};};
