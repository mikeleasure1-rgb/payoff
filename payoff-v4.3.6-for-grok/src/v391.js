/* ===================== V3.9.1: clearer warnings and "what if" (override file; engine.js / app.js / tax-withholding.js unchanged) =====================
   Loaded after v39.js and before events.js. Every number below is exposed on window (V391.*) and on C.v391 so tests and
   Finance Dude's known-answer checks read the same figures the screen shows. Example data only in tests.
   1 never-pays-off alert   2 "why this order" line   3 0% promo end dates   4 what-if extra slider readout
   5 per-card credit-use meter + "minimums don't fit"   7 GROWTH DESK wording hook */
var V391={};
function v391Esc(s){return esc(String(s==null?'':s));}
function v391C(x){return Math.round(x*100)/100;}                 /* to the cent */
function v391Up(x){return Math.ceil(x*100-1e-6)/100;}            /* round UP to the cent */
function v391Up0(x){return Math.ceil(x-1e-9);}                    /* round UP to the dollar */

/* ---------- 7. GROWTH DESK wording fixes: placeholder hook (empty on purpose; the fixes come after V3.9 QA) ----------
   Add pairs like [/old words/g,'new words']. They run through the same light text sweep V3.9 uses (v39Sweep). */
var V391_WORDS=[
  [/\ba new phone\b/g,'a new device']   /* GROWTH DESK W4 (V3.9 retest): Settings and the Back up sheet still said "a new phone" */
];
(function(){try{if(typeof V39_WORDS!=='undefined'&&V391_WORDS.length)V39_WORDS.push.apply(V39_WORDS,V391_WORDS);}catch(e){}})();
V391.words=V391_WORDS;

/* ---------- 3. 0% promo end dates: after the end date the card uses its real rate ----------
   V3.8 only switched the rate for deferred-interest promos that had a "rate after" entered. Now EVERY 0% promo card with an end
   date switches after its last payment on or before the end date: to the rate after the promo, or, if that's blank, a typical
   card rate (24.99%, marked as a guess). Only deferred-interest promos jump the line (unchanged); a regular 0% promo keeps its
   place in the order, then competes at its real rate once the 0% is over. */
var V391_SIM=0;
var _v38PromoInfo391=v38PromoInfo;
function v391PromoRaw(id){
  var d=debtById(id);if(!d||d.tag!=='promo'||!d.promoEnd||!(d.balance>0.005))return null;
  var e=parseISO(d.promoEnd);if(!e||e<sod(today))return null;
  var after=d.afterApr!=null?+d.afterApr:null;
  return {n:promoPays(d.dueDay,e),end:e,after:after!=null?after:APR_GUESS.card,afterGuess:after==null,deferred:v3Meta(id).def==='yes'};
}
v38PromoInfo=function(id){
  var p=_v38PromoInfo391.apply(this,arguments);
  if(!V391_SIM)return p;                     /* chips and "skip back-interest" copy keep reading the deferred-only info */
  var r=v391PromoRaw(id);if(!r)return p;
  if(p){p=Object.assign({},p);if(p.after==null){p.after=r.after;p.afterGuess=true;}return p;}
  r.soft=true;return r;                       /* regular 0%: rate switch only, no deadline priority */
};
var _v38Plan391=v38Plan;
v38Plan=function(act){
  var hid=[];act.forEach(function(x){if(x.pr&&x.pr.soft){hid.push([x,x.pr]);x.pr=null;}});
  try{return _v38Plan391.apply(this,arguments);}finally{hid.forEach(function(h){h[0].pr=h[1];});}
};
var _v38Sim391=v38Sim;
v38Sim=function(){V391_SIM++;try{return _v38Sim391.apply(this,arguments);}finally{V391_SIM--;}};
/* the promo check: will the plan clear each 0% card by its end date? */
function v391Promos(){
  var out=[],rows=C&&C.cur&&C.cur.sim&&C.cur.sim.rows;
  planList().forEach(function(d){
    var r=v391PromoRaw(d.id);if(!r)return;
    var left=0;if(rows&&rows.length){var k=Math.min(r.n,rows.length-1);left=rows[k]&&rows[k].bal?(rows[k].bal[d.id]||0):0;}
    var per=v391Up(d.balance/r.n);
    out.push({id:d.id,name:d.name,end:iso(r.end),payments:r.n,balance:d.balance,leftAtEnd:v391C(left),clears:left<0.005,
      afterApr:r.after,afterGuess:r.afterGuess,deferred:r.deferred,perMonthToClear:per,interestAfter:v391C(left*r.after/1200)});
  });
  return out;
}
V391.promos=v391Promos;

/* ---------- 1. never-pays-off: a card or loan whose minimum doesn't cover its monthly interest ----------
   interest = balance × rate ÷ 12 (the app's monthly interest). Flagged when minimum ≤ interest (+ half a cent).
   extraNeeded = interest − minimum + $0.01, rounded up to the cent: the least extra a month that makes the balance go down.
   pay3y / pay5y = the level monthly payment that clears it in 36 / 60 months (same formula the plan uses), rounded up to the cent. */
function v391Never(){
  var per=C&&C.cur&&C.cur.sim&&C.cur.sim.per,out=[];
  planList().forEach(function(d){
    if(!(d.balance>0.005)||!((d.apr||0)>0)||!(d.min>0))return;
    var intr=d.balance*d.apr/1200;if(d.min>intr+0.005)return;
    var x=per&&per[d.id],pm=x&&!x.never&&x.payoff?x.payoff:null;
    out.push({id:d.id,name:d.name,kind:d.kind,balance:d.balance,apr:d.apr,min:d.min,interest:v391C(intr),extraNeeded:v391Up(intr-d.min+0.01),
      startFalling:v391Up(intr+0.01),pay3y:v391Up(amortPayment(d.balance,d.apr,36)),pay5y:v391Up(amortPayment(d.balance,d.apr,60)),
      planPaysOff:pm!=null,planMonths:pm,planDate:pm!=null?iso(new Date(today.getFullYear(),today.getMonth()+pm,1)).slice(0,7):null});
  });
  return out;
}
V391.never=v391Never;
function v391NeverText(n){
  var w=n.kind==='car'?'payment':'minimum';
  var s='Its '+money2(n.min)+' '+w+' doesn’t cover the '+money2(n.interest)+' of interest it adds each month, so if you pay only the '+w+', the balance can’t go down yet and it won’t get paid off. '+
    'Pay at least '+money0(v391Up0(n.extraNeeded))+' more a month ('+money0(v391Up0(n.startFalling))+' total) before the balance starts going down. '+
    'To finish in 3 years: about '+money0(v391Up0(n.pay3y))+' a month. In 5 years: about '+money0(v391Up0(n.pay5y))+' a month.';
  return s;
}

/* ---------- 5b. minimums don't fit: the month's card + loan minimums vs. what your regular pay leaves after bills ---------- */
function v391Fit(){
  if(!(data.income&&data.income.youCheck>0)||!C||!C.cash||!C.inp)return null;
  var mins=v391C(firstMonthDue(C.inp)),avail=v391C(C.cash.avail),short=v391C(mins-avail),ppm=payPY()/12;
  return {mins:mins,avail:avail,fits:short<=0.005,short:Math.max(0,short),perCheck:Math.max(0,v391Up(short/ppm)),checksPerMonth:v391C(ppm)};
}
V391.fit=v391Fit;

/* ---------- 5a. per-card credit-use meter (limit is optional) ----------
   pct = balance ÷ limit × 100. "Under 30%" means at most 1 cent under the line, the same rule the plan uses:
   to30 = balance − (30% of limit − $0.01) when the card is at or over 30%, else 0; to10 the same at 10%. */
function v391Util(d){
  if(typeof d==='string')d=debtById(d);
  var L=limOf(d);if(!L||!(d.balance>=0))return null;
  var b=Math.max(0,d.balance),pct=b/L*100;
  var need=function(f){return b>=f*L-1e-9?v391C(b-(f*L-0.01)):0;};
  return {id:d.id,name:d.name,balance:b,limit:L,pct:Math.round(pct*100)/100,shown:upct(pct),line30:v391C(0.3*L),line10:v391C(0.1*L),to30:need(0.3),to10:need(0.1),
    band:pct>=50?'bad':(pct>=30?'warn':(pct>=10?'ok':'great'))};
}
V391.util=v391Util;
function v391UtilText(u){
  if(u.to30>0)return 'Pay '+money0(v391Up0(u.to30))+' to get under 30% · '+money0(v391Up0(u.to10))+' to get under 10%';
  if(u.to10>0)return 'Under 30% · pay '+money0(v391Up0(u.to10))+' to get under 10%';
  return 'Under 10% of the limit';
}
function v391Meter(u,id){
  return '<div class="v391m '+u.band+'"'+(id?' id="'+id+'"':'')+' data-v391util="'+v391Esc(u.id)+'"><div class="ubar" role="img" aria-label="'+u.shown+'% of the limit used"><i style="width:'+Math.min(100,u.pct).toFixed(1)+'%"></i><b class="mk" style="left:10%"></b><b class="mk" style="left:30%"></b></div>'+
    '<p class="small v391mt num">'+v391Esc(v391UtilText(u))+'</p></div>';
}

/* ---------- 2. "why this order": one plain sentence, with the dollar difference between the two orders ---------- */
function v391Why(){
  if(!hasPlan()||!C||!C.cur||C.cur.never||C.debtFree)return null;
  var id=v38Target()||(nextUp(null)||{}).id;var d=id&&debtById(id);if(!d)return null;
  var w=v38Why(id),st=data.settings.strategy==='snowball'?'snowball':'avalanche',ss=null;try{ss=stratSavings();}catch(e){}
  var diff=ss?v391C(Math.abs(ss.snow-ss.aval)):null,cheaper=null;
  if(ss&&diff>=1)cheaper=ss.aval<ss.snow?'avalanche':'snowball';
  return {id:id,name:d.name,reason:w||st,strategy:st,apr:d.apr||0,balance:d.balance,diff:diff,cheaper:cheaper,
    interestAval:ss?v391C(ss.aval):null,interestSnow:ss?v391C(ss.snow):null};
}
V391.why=v391Why;
function v391WhyText(y){
  if(!y)return '';
  var nm=shortName(y.id),why;
  if(y.reason==='promo'){var p=v391PromoRaw(y.id);why='its 0% deal ends '+(p?dShortY(p.end):'soon')+' and the minimum alone won’t clear it in time';}
  else if(y.reason==='util'||y.reason==='credit')why='Protect my credit score is on, so it gets brought under 30% of its limit first';
  else if(y.strategy==='snowball')why='it has your smallest balance ('+v434Bal(y.balance)+'), so you clear a whole debt sooner';
  else why='it has your highest interest rate ('+(Math.round(y.apr*100)/100)+'%), so each extra dollar there saves the most interest';
  var nmS={avalanche:'highest rate first',snowball:'smallest balance first'};
  var dd=y.diff==null?'':(y.cheaper?'; over the whole plan, '+nmS[y.cheaper]+' costs about '+money0(y.diff)+' less interest than '+nmS[y.cheaper==='avalanche'?'snowball':'avalanche']:'; over the whole plan, both orders cost about the same interest (less than $1 apart)');
  return 'Why '+nm+' first: '+why+dd+'.';
}

/* ---------- 4. what-if extra slider: months and interest saved, live while you drag ---------- */
function v391Wi(){
  var sl=data.settings.sl||{},x=Math.max(0,+sl.extra||0),b=C&&C.v39bx&&C.v39bx.extra;
  if(!(x>0))return {extra:0,months:0,interest:0,date:null,ok:true};
  if(!b||!b.df)return {extra:x,months:null,interest:null,date:null,ok:false};
  return {extra:x,months:Math.max(0,b.sooner||0),interest:v391C(Math.max(0,b.saved||0)),date:iso(b.df).slice(0,7),baseMonths:b.baseMonths,newMonths:b.months,ok:true};
}
V391.wi=v391Wi;
function v391WiHtml(){
  var w=v391Wi();
  if(!w.extra)return 'Drag to add an extra amount each month and see how much sooner you’d be debt-free.';
  if(!w.ok)return 'Add your regular pay and debts to see what '+money0(w.extra)+' a month more would save.';
  return '<b>+'+money0(w.extra)+' a month:</b> debt-free <b id="v391WiD">'+v391Esc(v39Mo(parseISO(w.date+'-01')))+'</b>, <b id="v391WiM">'+plural(w.months,'month')+'</b> sooner, <b id="v391WiI">'+money0(w.interest)+'</b> less interest.';
}
function v391WiSync(){
  try{var s=$('slExtra');if(!s)return;var el=$('v391WiRead');
    if(!el){el=document.createElement('p');el.id='v391WiRead';el.className='small v391wi';el.setAttribute('aria-live','polite');s.insertAdjacentElement('afterend',el);}
    var h=v391WiHtml();if(el.innerHTML!==h)el.innerHTML=h;
    var lab=document.querySelector('label[for=slExtra]');if(lab&&!lab.dataset.v391){lab.dataset.v391='1';lab.textContent='Extra each month (what if)';}
  }catch(e){}
}
var _renderWhatIf391=renderWhatIf;renderWhatIf=function(){var r=_renderWhatIf391.apply(this,arguments);v391WiSync();return r;};
var _liveWhatIf391=liveWhatIf;liveWhatIf=function(){var r=_liveWhatIf391.apply(this,arguments);v391WiSync();return r;};

/* ---------- all V3.9.1 figures, refreshed with every compute ---------- */
var _compute391=compute;
compute=function(){
  var r=_compute391.apply(this,arguments);
  if(V39_IN)return r;
  try{C.v391={never:v391Never(),promos:v391Promos(),fit:v391Fit(),why:v391Why(),wi:v391Wi()};}catch(e){C.v391=null;if(window.console)console.error(e);}
  return r;
};

/* ---------- Plan tab: the alerts, the why line, the meters, the slider shortcut ---------- */
function v391AlertsHtml(){
  var V=C.v391;if(!V)return '';var h='';
  V.never.forEach(function(n){
    h+='<div class="v391al al-red" role="alert" data-v391never="'+v391Esc(n.id)+'"><b>'+v391Esc(n.name)+' won’t get paid off on its '+(n.kind==='car'?'payment':'minimum')+' alone</b><p>'+v391Esc(v391NeverText(n))+'</p>'+
      (n.planPaysOff?'<p class="small">Your plan still sends it extra, so it’s paid off by '+v391Esc(v39Mo(parseISO(n.planDate+'-01')))+' if you keep the plan.</p>':'<p class="small">At this pace your plan doesn’t pay it off either. Add to the monthly amount or call the lender.</p>')+'</div>';
  });
  if(V.fit&&!V.fit.fits)h+='<div class="v391al al-red" role="alert" id="v391Fit"><b>Your minimums don’t fit your pay</b><p>Card and loan minimums are about '+money0(v391Up0(V.fit.mins))+' a month, but '+(V.fit.avail>=0?'your regular pay leaves '+money0(Math.floor(V.fit.avail))+' after bills':'your regular pay is already '+money0(v391Up0(-V.fit.avail))+' short of your bills')+'. That’s about '+money0(v391Up0(V.fit.short))+' short each month (about '+money0(v391Up0(V.fit.perCheck))+' a paycheck). Missing a minimum can bring late fees, so look at your bills, add income, or ask a lender about a lower payment.</p></div>';
  V.promos.forEach(function(p){
    if(p.clears)return;
    h+='<div class="v391al al-amber" role="note" data-v391promo="'+v391Esc(p.id)+'"><b>'+v391Esc(p.name)+': 0% ends '+v391Esc(dShortY(parseISO(p.end)))+'</b><p>Your plan won’t clear it by then. About '+money0(p.leftAtEnd)+' will be left, and it starts costing '+(Math.round(p.afterApr*100)/100)+'% interest'+(p.afterGuess?' (we used a typical card rate because the rate after the promo is blank; add the real one in the card’s details)':'')+'. To clear it in time, pay about '+money0(v391Up0(p.perMonthToClear))+' a month on it.'+(p.deferred?' With deferred interest, the interest held back since the start can be added too.':'')+'</p></div>';
  });
  return h;
}
var _renderPlan391=renderPlan;
renderPlan=function(){
  var r=_renderPlan391.apply(this,arguments);
  try{
    var vp=$('v3Plan');
    ['v391Alerts','v391Why','v391WiGo'].forEach(function(i){var e=$(i);if(e)e.remove();});
    if(vp&&C.v391){
      var al=v391AlertsHtml(),last=$('v38Last')||vp.querySelector('.psub');
      if(al&&last)last.insertAdjacentHTML('afterend','<div id="v391Alerts">'+al+'</div>');
      var wt=v391WhyText(C.v391.why),host=$('v38ONote0')||$('v3Strat');
      if(wt&&host){host.insertAdjacentHTML('afterend','<p class="v391why" id="v391Why">'+v391Esc(wt)+'</p>');var sn=$('v3sNote');if(sn)sn.hidden=true;}   /* the older note said the same difference */
      if(!C.debtFree&&$('slExtra'))vp.insertAdjacentHTML('beforeend','<button type="button" class="btn v391wigo" id="v391WiGo" data-v391wigo="1">What if I pay extra each month?</button>');
    }
    document.querySelectorAll('#planUtilCards li').forEach(function(li,i){
      if(li.querySelector('.v391m'))return;var nm=(li.querySelector('span')||{}).textContent;
      var d=planList().filter(function(x){return x.name===nm&&limOf(x);})[0];var u=d&&v391Util(d);if(u)li.insertAdjacentHTML('beforeend',v391Meter(u,'v391PU-'+d.id));
    });
  }catch(e){if(window.console)console.error(e);}
  return r;
};
document.addEventListener('click',function(e){
  var t=e.target&&e.target.closest?e.target.closest('[data-v391wigo]'):null;if(!t)return;e.preventDefault();
  var m=$('planMore');if(m)m.open=true;var s=$('slExtra');if(s){try{s.scrollIntoView({block:'center'});}catch(x){}s.focus({preventScroll:true});}
},true);

/* ---------- Accounts: red never-pays-off line on the card, and the 30% / 10% amounts under each card's meter ---------- */
var _renderDebts391=renderDebts;
renderDebts=function(){
  _renderDebts391.apply(this,arguments);
  try{
    var nv={};(C.v391?C.v391.never:v391Never()).forEach(function(n){nv[n.id]=n;});
    document.querySelectorAll('#debts .tile[data-open]').forEach(function(t){
      var d=debtById(t.dataset.open);if(!d)return;
      var w=t.querySelector('.t-warn');
      if(nv[d.id]){if(!w){w=document.createElement('div');var ref=t.querySelector('.t-row');if(ref)t.insertBefore(w,ref);else t.appendChild(w);}
        w.className='t-sub t-warn v391bad';w.textContent='Won’t get paid off on its '+(d.kind==='car'?'payment':'minimum')+' alone: pay at least '+money0(v391Up0(nv[d.id].extraNeeded))+' more a month';}
      var u=v391Util(d),tu=t.querySelector('.t-util');
      if(u&&tu&&!tu.querySelector('.v391mt')){var ub=tu.querySelector('.ubar');var p=document.createElement('p');p.className='small v391mt num';p.textContent=v391UtilText(u);if(ub)ub.parentNode.insertBefore(p,(tu.querySelector('.ukey')||ub).nextSibling);else tu.appendChild(p);}
    });
  }catch(e){if(window.console)console.error(e);}
};
/* the debt's own sheet: the same never-pays-off text (replaces the older V3.5 note so there is one message) */
var _openDebtSheet391=openDebtSheet;
openDebtSheet=function(id){
  _openDebtSheet391.apply(this,arguments);
  try{var n=(C.v391?C.v391.never:v391Never()).filter(function(x){return x.id===id;})[0];if(!n)return;
    var old=$('v35Int'),sh=document.querySelector('#sheet .hd');
    var p=document.createElement('p');p.className='note v391al al-red';p.id='v391Int';p.setAttribute('role','alert');p.textContent=v391NeverText(n);
    if(old)old.replaceWith(p);else if(sh)sh.parentNode.insertBefore(p,sh.nextSibling);}catch(e){}
};

/* =====================================================================================================
   window.PayoffV391: pure functions for Finance Dude's known-answer math tests (no screen, no saved data, no globals changed).
   promoEndInfo(debt, plan)       debt = {id, balance, promoEnd:'YYYY-MM-DD', dueDay, min?, afterApr?}
                                  plan = {rows?: simulate() rows (or a simulate() result), start?: 'YYYY-MM-DD' (default: today)}
                                  -> {payments, end, leftAtEnd, cleared, afterApr, afterGuess}
                                  payments = monthly due dates from start through the end date (at least 1).
                                  leftAtEnd = the plan's balance after that many months (rows[payments].bal[id]); with no rows,
                                  minimums only at 0%: balance − min × payments (not below 0). cleared = leftAtEnd < $0.005.
   creditUseMeter(debts)          debts = [{id, name, kind, balance, limit}] ; only cards with a limit > 0 count
                                  -> {cards:[{id,name,balance,limit,pct,over30,over10,to30,to10}], overall:{balance,limit,pct,over30,over10}|null}
                                  pct = balance ÷ limit × 100 (to 0.01). over30/over10 = AT or over the line (the plan's rule);
                                  to30/to10 = dollars to get 1 cent under the line (0 when already under).
   minsDontFit(debts, available)  debts = [{id, balance, apr, min}] (cards and loans), available = $ a month for debt
                                  -> {totalMins, available, fits, shortfall}
                                  totalMins = this month's minimums, the plan's own rule (engine firstMonthDue: an entered minimum,
                                  else 1% of the balance + interest, at least $35, never more than the balance); fits = totalMins ≤ available + $0.005;
                                  shortfall = totalMins − available when it doesn't fit, else 0. All to the cent.
   ===================================================================================================== */
function v391Pays(dueDay,start,end){
  var n=0,dd=Math.round(+dueDay||1);if(dd<1||dd>31)dd=1;
  for(var k=0;k<121;k++){var y=start.getFullYear(),mo=start.getMonth()+k,f=new Date(y,mo,1),dt=new Date(f.getFullYear(),f.getMonth(),Math.min(dd,dim(f.getFullYear(),f.getMonth())));if(dt<start)continue;if(dt>end)break;n++;}
  return Math.max(1,n);
}
function promoEndInfo(debt,plan){
  plan=plan||{};var e=parseISO(debt&&debt.promoEnd);if(!debt||!e)return null;
  var st=plan.start?parseISO(plan.start):sod(today);if(!st)return null;
  var rows=plan.rows||null,bal=Math.max(0,+debt.balance||0),n=v391Pays(debt.dueDay,st,e),left;
  if(e<st)return {payments:0,end:iso(e),leftAtEnd:v391C(bal),cleared:bal<0.005,afterApr:debt.afterApr!=null?+debt.afterApr:APR_GUESS.card,afterGuess:debt.afterApr==null,ended:true};
  if(rows&&rows.length){var k=Math.min(n,rows.length-1);left=(rows[k]&&rows[k].bal&&rows[k].bal[debt.id])||0;}
  else left=Math.max(0,bal-(+debt.min||0)*n);
  return {payments:n,end:iso(e),leftAtEnd:v391C(left),cleared:left<0.005,afterApr:debt.afterApr!=null?+debt.afterApr:APR_GUESS.card,afterGuess:debt.afterApr==null};
}
function creditUseMeter(debts){
  var cards=[],TB=0,TL=0;
  (debts||[]).forEach(function(d){
    if(!d||d.kind!=='card'||!(+d.limit>0))return;var L=+d.limit,b=Math.max(0,+d.balance||0);
    var need=function(f){return b>=f*L-1e-9?v391C(b-(f*L-0.01)):0;};
    cards.push({id:d.id,name:d.name,balance:b,limit:L,pct:Math.round(b/L*10000)/100,over30:b>=0.3*L-1e-9,over10:b>=0.1*L-1e-9,to30:need(0.3),to10:need(0.1)});TB+=b;TL+=L;
  });
  return {cards:cards,overall:TL>0?{balance:v391C(TB),limit:TL,pct:Math.round(TB/TL*10000)/100,over30:TB>=0.3*TL-1e-9,over10:TB>=0.1*TL-1e-9}:null};
}
function minsDontFit(debts,available){
  var t=v391C(firstMonthDue(debts||[])),a=v391C(+available||0),fits=t<=a+0.005;
  return {totalMins:t,available:a,fits:fits,shortfall:fits?0:v391C(t-a)};
}
window.PayoffV391={promoEndInfo:promoEndInfo,creditUseMeter:creditUseMeter,minsDontFit:minsDontFit};
/* the screen reads the same functions */
v391Util=function(d){
  if(typeof d==='string')d=debtById(d);var L=limOf(d);if(!L||!(d.balance>=0))return null;
  var c=creditUseMeter([{id:d.id,name:d.name,kind:'card',balance:d.balance,limit:L}]).cards[0];
  return {id:c.id,name:c.name,balance:c.balance,limit:c.limit,pct:c.pct,shown:upct(c.pct),line30:v391C(0.3*L),line10:v391C(0.1*L),to30:c.to30,to10:c.to10,
    over30:c.over30,over10:c.over10,band:c.pct>=50?'bad':(c.over30?'warn':(c.over10?'ok':'great'))};
};
V391.util=v391Util;
v391Fit=function(){
  if(!(data.income&&data.income.youCheck>0)||!C||!C.cash||!C.inp)return null;
  var f=minsDontFit(C.inp,C.cash.avail),ppm=payPY()/12;
  return {mins:f.totalMins,avail:f.available,fits:f.fits,short:f.shortfall,perCheck:v391Up(f.shortfall/ppm),checksPerMonth:v391C(ppm)};
};
V391.fit=v391Fit;
v391Promos=function(){
  var out=[],rows=C&&C.cur&&C.cur.sim&&C.cur.sim.rows;
  planList().forEach(function(d){
    var r=v391PromoRaw(d.id);if(!r)return;var pe=promoEndInfo(d,{rows:rows});if(!pe)return;
    out.push({id:d.id,name:d.name,end:pe.end,payments:pe.payments,balance:d.balance,leftAtEnd:pe.leftAtEnd,clears:pe.cleared,
      afterApr:r.after,afterGuess:r.afterGuess,deferred:r.deferred,perMonthToClear:v391Up(d.balance/pe.payments),interestAfter:v391C(pe.leftAtEnd*r.after/1200)});
  });
  return out;
};
V391.promos=v391Promos;

/* =====================================================================================================
   V3.9 retest notes moved to V3.9.1 (GROWTH DESK REVIEW retest-12465339): W3, W4 (wording hook above), T2
   ===================================================================================================== */
/* W3: Accounts "Out" vs. its rows. "Held for taxes" is side income only and isn't in Out (side income isn't in In either),
   so it no longer shows a minus amount that looks like part of Out. It reads "$45 held" and says it's not counted. */
var _renderMoney391=renderMoney;
renderMoney=function(){
  var r=_renderMoney391.apply(this,arguments);
  try{document.querySelectorAll('#cashCard .mrow').forEach(function(li){
    var t=li.querySelector('.mt>div'),sub=li.querySelector('.mt .small'),v=li.querySelector('.v');if(!t||!v||!/^Held for taxes/.test(t.textContent))return;
    if(!(C.cash&&C.cash.sideSetAside>0))return;
    v.innerHTML=money0(v39SideTax())+' <small class="muted">held per month</small>';v.classList.add('muted');v.dataset.v391='held';
    if(sub&&!/Not counted in Out/.test(sub.textContent))sub.insertAdjacentHTML('beforeend',' Not counted in Out.');
  });}catch(e){}
  return r;
};
/* T2: a Today row whose visible tap says "Mark paid" is read out as "Mark paid: …" (it said "Mark done: …"; V4.3.3: was "Paid: …") */
function v391AriaPaid(root){
  try{(root||document).querySelectorAll('button.pdr-b[aria-label^="Mark done: "]').forEach(function(b){
    if(b.querySelector('.v39paid'))b.setAttribute('aria-label','Mark paid: '+b.getAttribute('aria-label').slice(11));});}catch(e){}
}
(function(){var busy=false,mo=new MutationObserver(function(){if(busy)return;busy=true;v391AriaPaid();busy=false;mo.takeRecords();});
  setTimeout(function(){v391AriaPaid();mo.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['aria-label']});},0);})();
