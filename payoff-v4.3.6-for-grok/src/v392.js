/* ===== V3.9.2: Quick Start steps 3 (bills) and 4 (debts) redesign =====
   Layers on top of V3.9.1 the same way v39.js / v391.js do: engine.js, app.js and tax-withholding.js are untouched.
   Step 3: three ways in (typical lines you can edit, one total, tap my bills) + Skip for now.
   Step 4: "Any debts to pay off?" Yes / No, not right now / I'll add them later; Yes shows the 8 kinds as big tiles first.
   No and Later finish setup; Plan, Today and Calendar then show a bills, savings and cushion view.
   Example data only in tests. Pure math is in the V392-PURE block below and on window.PayoffV392 for Finance Dude. */

/*V392-PURE-START*/
/* ---- typical-bill adjustment factors (Finance Dude: these are the only knobs) ----
   Base = the V3.9 starter shares of monthly take-home (STARTER_SHARES in app.js), which are "one person who rents".
   Factor 1 everywhere gives exactly the old starterBills() numbers. Rounded to $5, at least $10, the same as starterBills. */
var V392_HOME_FACTOR={rent:{housing:1.00,util:1.00},own:{housing:1.10,util:1.25}};   /* owners: escrow taxes + insurance on housing; a house uses more power, water, trash */
var V392_SIZE_FACTOR={1:{groceries:1.0,util:1.00,phone:1.0},2:{groceries:1.6,util:1.15,phone:1.6},3:{groceries:2.1,util:1.30,phone:2.1},4:{groceries:2.5,util:1.40,phone:2.5},5:{groceries:2.9,util:1.50,phone:2.9}};   /* 5 = 5 or more people */
var V392_STARTER_KEYS=['housing','groceries','util','carins','phone','internet'];   /* what each STARTER_SHARES line is, in order */
var V392_LINE_FACTOR={housing:['housing'],groceries:['groceries'],util:['util'],carins:[],phone:['phone'],internet:[],
  rent:['housing'],utilities:['util'],otherins:[],carpay:[],subs:[],other:[]};   /* which factors move which line (car insurance, internet, subscriptions, car payment, other: none) */
/* "Tap my bills" lines and the typical share of monthly take-home that "Not sure" fills in (tagged Estimate) */
var V392_TAP=[['rent','Rent or mortgage',0.30],['utilities','Utilities',0.05],['phone','Phone',0.02],['carins','Car insurance',0.04],['otherins','Other insurance',0.03],
  ['carpay','Car payment',0.08],['groceries','Groceries',0.10],['subs','Subscriptions',0.015],['other','Other bills',0.03]];
var V392_FREQS=[['weekly','Weekly'],['biweekly','Every 2 weeks'],['semimonthly','Twice a month'],['monthly','Monthly'],['yearly','Yearly']];
/* "Not sure" interest rate per kind of debt (APR %). The same numbers the V3 form already uses (V3T rates, CARD_APR_GUESS); 0% kinds stay 0. */
var V392_RATE_GUESS={card:24.99,promo:0,auto:7.5,student:6,personal:12,pay4:0,medical:0,other:10,mortgage:6.5};
var V392_PROMO_AFTER_GUESS=24;   /* rate after a 0% promo when Not sure (the V3 form's number) */
var V392_MORTGAGE={rate:6.5,termMonths:300};   /* "Paying off your mortgage early?": Not sure rate, and the term the Not sure payment assumes */
function v392R2(n){return Math.round((Number(n)+1e-9)*100)/100;}
function v392Factor(key,home,size){
  var f=1,hf=V392_HOME_FACTOR[home]||V392_HOME_FACTOR.rent,sz=Math.max(1,Math.min(5,Math.round(Number(size)||1))),sf=V392_SIZE_FACTOR[sz];
  (V392_LINE_FACTOR[key]||[]).forEach(function(k){if(hf[k]!=null)f*=hf[k];if(sf[k]!=null)f*=sf[k];});
  return f;
}
function v392Round5(x){return Math.max(10,Math.round(x/5)*5);}
/* typical starter lines for a monthly take-home, renting or owning, household size 1-5 (5 = 5+). Monthly amounts, each tagged est:1 */
function typicalBills(monthlyTakeHome,home,size){
  var m=Number(monthlyTakeHome);if(!isFinite(m)||m<=0)return [];
  return STARTER_SHARES.map(function(x,i){var k=V392_STARTER_KEYS[i],a=v392Round5(m*x[1]*v392Factor(k,home,size));return {key:k,name:x[0],amount:a,freq:'monthly',entered:a,est:1};});
}
function typicalTotal(monthlyTakeHome,home,size){var t=0;typicalBills(monthlyTakeHome,home,size).forEach(function(b){t+=b.amount;});return t;}
/* the "Not sure" amount for one Tap-my-bills line (monthly) */
function tapTypical(key,monthlyTakeHome,home,size){
  var m=Number(monthlyTakeHome),row=V392_TAP.filter(function(r){return r[0]===key;})[0];if(!row||!isFinite(m)||m<=0)return 0;
  return v392Round5(m*row[2]*v392Factor(key,home,size));
}
/* lines [{entered,freq}] -> dollars per month, using the app's own billMonthly (weekly 52/12, every 2 weeks 26/12, twice a month 2, yearly 1/12) */
function billsTotal(lines,paychecksPerYear){
  var t=0;(lines||[]).forEach(function(l){var v=billMonthly(l.entered,l.freq,paychecksPerYear);if(isFinite(v))t+=v;});return v392R2(t);
}
function rateGuess(type){return V392_RATE_GUESS[type]!=null?V392_RATE_GUESS[type]:10;}
/* no-debt view. o = {monthlyIncome, monthlyBills, monthlyCushion, monthlyHeld, paychecksPerYear, billsKnown}
   left = income - bills - cushion - held (the same order as cashflow().avail). Per paycheck = per month x 12 / paychecks a year. */
function noDebtSummary(o){
  o=o||{};var py=Number(o.paychecksPerYear)>0?Number(o.paychecksPerYear):26,f=12/py;
  function n(x){x=Number(x);return isFinite(x)?x:0;}
  var inc=n(o.monthlyIncome),bills=n(o.monthlyBills),cu=Math.max(0,n(o.monthlyCushion)),held=Math.max(0,n(o.monthlyHeld)),left=inc-bills-cu-held;
  var pm={pay:v392R2(inc),bills:v392R2(bills),cushion:v392R2(cu),held:v392R2(held),left:v392R2(left)};
  var pc={pay:v392R2(inc*f),bills:v392R2(bills*f),cushion:v392R2(cu*f),held:v392R2(held*f),left:v392R2(left*f)};
  var known=o.billsKnown!==false;
  return {perMonth:pm,perCheck:pc,paychecksPerYear:py,cushionYear:v392R2(cu*12),leftYear:v392R2(left*12),short:left<-0.005,shortByCheck:left<-0.005?v392R2(-left*f):0,
    billsKnown:known,status:!known?'needsBills':(left<-0.005?'short':'ok')};
}
/* months to pay off ONE debt: interest (APR/12) first, then max(monthlyPay, minimum); null if it never gets paid off (600-month cap like the engine) */
function singleDebtMonths(balance,aprPct,monthlyPay,minimum){
  var b=Number(balance),r=(Number(aprPct)||0)/1200,P=Math.max(Number(monthlyPay)||0,Number(minimum)||0),m=0;
  if(!(b>0.005))return 0;if(!(P>0))return null;
  while(b>=0.005&&m<600){m++;b+=b*r;b-=Math.min(P,b);}
  return b<0.005?m:null;
}
/*V392-PURE-END*/

/* ---------- saved choices (ride in data.settings.v392, so Back up / Restore keep them; no new storage key) ---------- */
function V392S(){var s=data.settings;if(!s.v392||typeof s.v392!=='object')s.v392={};return s.v392;}
function v392Clean(o){o=o&&typeof o==='object'?o:{};var out={};
  if(['typical','mine','tap','skip'].indexOf(o.bills)>=0)out.bills=o.bills;
  if(['yes','none','later'].indexOf(o.debts)>=0)out.debts=o.debts;
  if(o.home==='rent'||o.home==='own')out.home=o.home;
  var z=Math.round(Number(o.size));if(z>=1&&z<=5)out.size=z;
  if(Array.isArray(o.estDue)){var e=o.estDue.filter(function(x){return typeof x==='string'&&x.trim();}).map(function(x){return x.trim().toLowerCase().slice(0,60);}).slice(0,60);if(e.length)out.estDue=e;}
  return out;}
var _normalize392=normalize;
normalize=function(raw){
  var out=_normalize392.apply(this,arguments);
  try{var r=raw&&raw.data&&raw.app?raw.data:raw;out.settings.v392=v392Clean(r&&r.settings&&r.settings.v392);}catch(e){out.settings.v392={};}
  return out;
};
function v392NoDebtMode(){var s=V392S();return !hasPlan()&&(s.debts==='none'||s.debts==='later')?s.debts:'';}
function v392BillsSkipped(){return V392S().bills==='skip'&&!data.bills.length&&!data.debts.some(function(d){return d.asBill;});}

/* ================= STEP 3: bills ================= */
function v392Py(){return pyOf(data.income.freq);}
function v392Typ(){if(!OB.v392y){var s=V392S();OB.v392y={home:s.home||'',size:s.size||0,ed:{}};
    if(s.bills==='typical'&&data.bills.length)data.bills.forEach(function(b,i){if(!b.est)OB.v392y.ed[i]=b.entered;});}
  return OB.v392y;}
function v392TypLines(){var y=v392Typ();return typicalBills(cashflow().you,y.home||'rent',y.size||1);}
function v392TypHtml(){
  var y=v392Typ(),L=v392TypLines();
  var h='<div class="v392q"><span class="lbl0" id="v392home-l">Do you rent or own? <span class="muted small">(optional)</span></span>'+chipsHtml('v392home',[['rent','Rent'],['own','Own']],y.home,{label:'Do you rent or own',cls:'sm'})+'</div>'+
    '<div class="v392q"><span class="lbl0" id="v392size-l">How many people live with you? <span class="muted small">(optional)</span></span>'+chipsHtml('v392size',[['1','Just me'],['2','2'],['3','3'],['4','4'],['5','5+']],y.size?String(y.size):'',{label:'How many people live with you',cls:'sm v392five'})+'</div>';
  h+='<p class="small muted" id="v392TypFor">'+esc(v392TypFor())+' Change any line below.</p><ul class="v392lines" id="v392TypL">'+L.map(function(b,i){
    var ed=y.ed[i]!=null,val=ed?y.ed[i]:b.amount;
    return '<li class="v392line"><label for="v392y-'+i+'">'+esc(b.name)+'</label><div class="mi hs"><span class="pre" aria-hidden="true">$</span><input id="v392y-'+i+'" data-v392y="'+i+'" type="text" inputmode="decimal" autocomplete="off" value="'+esc(String(val))+'" aria-describedby="v392y-'+i+'-n v392y-'+i+'-e"><span class="suf" aria-hidden="true">/month</span></div><div class="estn small" id="v392y-'+i+'-n"'+(ed?' hidden':'')+'>Estimate: a typical amount</div><div class="err" id="v392y-'+i+'-e" role="alert"></div></li>';}).join('')+'</ul>';
  return h+'<div class="btot" id="v392TypTot" aria-live="polite"></div>';
}
function v392TypFor(){var y=v392Typ(),sz=y.size||1;return 'Typical for '+(sz===1?'one person':(sz>=5?'5 or more people':sz+' people'))+' who '+(y.home==='own'?'owns':'rents')+', based on your pay.';}
function v392TypRead(strict){
  var L=v392TypLines(),y=v392Typ(),out=[],ok=true;
  L.forEach(function(b,i){var el=$('v392y-'+i);if(!el){out.push(b);return;}
    var p=parseMoney(String(el.value).replace(/^\s*\$\s*/,''),{max:1e6});
    if(!p.ok||p.val===null){if(strict){setErr('v392y-'+i,'Type an amount, or 0 if you don’t have this bill');ok=false;}return;}
    if(strict)setErr('v392y-'+i,'');
    var ed=y.ed[i]!=null;if(p.val>0)out.push({name:b.name,amount:p.val,freq:'monthly',entered:p.val,est:ed?0:1});});
  return ok?out:null;
}
function v392TapState(){
  if(!OB.v392tap){OB.v392tap={};var s=V392S();
    if(s.bills==='tap')data.bills.forEach(function(b){var r=V392_TAP.filter(function(x){return x[1]===b.name;})[0];if(r)OB.v392tap[r[0]]={on:true,val:String(b.entered),freq:b.freq,est:!!b.est};});}
  return OB.v392tap;}
function v392TapHtml(){
  var st=v392TapState();
  return '<p class="small muted">Tap each bill you have. Skip any you don’t. Leave out card and loan payments, those come next.</p><ul class="v392tap" id="v392TapL">'+V392_TAP.map(function(r){
    var k=r[0],s=st[k]||{},on=!!s.on;
    return '<li class="v392br" id="v392r-'+k+'"><button type="button" class="chip-btn v392bt" data-v392b="'+k+'" aria-pressed="'+on+'" aria-expanded="'+on+'" aria-controls="v392rb-'+k+'">'+esc(r[1])+'</button>'+
      '<div class="v392rb" id="v392rb-'+k+'"'+(on?'':' hidden')+'>'+(k==='carpay'?'<p class="small muted">Only if you won’t add it as a debt in the next step.</p>':'')+
      '<div class="v392rr"><div class="f"><label for="v392a-'+k+'">Amount</label><div class="mi"><span class="pre" aria-hidden="true">$</span><input id="v392a-'+k+'" data-v392a="'+k+'" type="text" inputmode="decimal" autocomplete="off" placeholder="e.g. 120" value="'+esc(s.val||'')+'" aria-describedby="v392n-'+k+' v392a-'+k+'-e"></div></div>'+
      '<div class="f"><label for="v392f-'+k+'">How often</label><select id="v392f-'+k+'" data-v392f="'+k+'">'+V392_FREQS.map(function(f){return '<option value="'+f[0]+'"'+((s.freq||'monthly')===f[0]?' selected':'')+'>'+f[1]+'</option>';}).join('')+'</select></div></div>'+
      '<button type="button" class="ns v392ns" data-v392ns="'+k+'" aria-label="Not sure: '+esc(r[1])+'">Not sure</button><div class="estn small" id="v392n-'+k+'"'+(s.est?'':' hidden')+'>Estimate: a typical amount for your pay. Change it any time.</div><div class="err" id="v392a-'+k+'-e" role="alert"></div></div></li>';}).join('')+'</ul><div class="btot" id="v392TapTot" aria-live="polite"></div><div class="err" id="v392TapE" role="alert"></div>';
}
function v392TapSync(){var st=v392TapState();V392_TAP.forEach(function(r){var k=r[0],a=$('v392a-'+k),f=$('v392f-'+k);if(!a)return;st[k]=st[k]||{};st[k].val=a.value;st[k].freq=f?f.value:'monthly';});}
function v392TapRead(strict){
  v392TapSync();var st=v392TapState(),py=v392Py(),out=[],ok=true,any=false;
  V392_TAP.forEach(function(r){var k=r[0],s=st[k];if(!s||!s.on)return;any=true;
    var p=parseMoney(String(s.val||'').replace(/^\s*\$\s*/,''),{max:1e6});
    if(!p.ok||p.val===null||!(p.val>0)){if(strict){setErr('v392a-'+k,'Type what you pay, tap Not sure, or tap '+r[1]+' again to leave it out');ok=false;}return;}
    if(strict)setErr('v392a-'+k,'');
    out.push({name:r[1],amount:billMonthly(p.val,s.freq||'monthly',py),freq:s.freq||'monthly',entered:p.val,est:s.est?1:0});});
  if(strict&&!any){var e=$('v392TapE');if(e)e.textContent='Tap at least one bill, or choose Skip for now.';ok=false;}
  return ok?out:null;
}
function v392BillsDraft(){var v=chipVal('tbq');if(v==='typical')return v392TypRead(false)||[];if(v==='tap')return v392TapRead(false)||[];if(v==='mine'){var bt=pnum('bt');return bt>0?[{name:QUICK_BILL,amount:bt,freq:'monthly',entered:bt}]:[];}return null;}
function v392Totals(){
  var tt=$('v392TypTot');if(tt){var t=0;(v392TypRead(false)||[]).forEach(function(b){t+=b.amount;});tt.innerHTML='<span>Typical bills</span><b class="num">'+money0(t)+'<span class="muted small"> a month</span></b>';}
  var tp=$('v392TapTot');if(tp){var s=0;(v392TapRead(false)||[]).forEach(function(b){s+=b.amount;});tp.innerHTML='<span>Bills so far</span><b class="num">'+money0(s)+'<span class="muted small"> a month</span></b>';}
}
function v392ShowBox(v){[['typical','v392TypBox'],['mine','btBox'],['tap','v392TapBox']].forEach(function(x){var b=$(x[1]);if(b)b.hidden=x[0]!==v;});}
STEP.billsAsk={
  t:function(){return 'What about your bills?';},
  s:function(){return 'Rent, utilities, phone, insurance, groceries. Pick the way that’s easiest. You can change it later.';},
  b:function(){
    var s=V392S(),allEst=data.bills.length&&data.bills.every(function(b){return b.est;});
    var cur=OB.v.bq||(s.bills&&s.bills!=='skip'?s.bills:'')||(data.bills.length?(allEst?'typical':'mine'):''),tot=billsTotalNow();
    var opts=[['typical','Use typical bills','A starting point from your pay, about '+billsAbout(typicalBillsTotal())+'/mo. Change any line.'],['mine','Type one total','One number for all your bills. 0 is fine if you have none.'],['tap','Tap my bills','Pick the bills you have and type each one.']];
    return '<div class="chips v392ans" role="group" aria-label="How to add your bills">'+opts.map(function(o){return '<button type="button" class="chip-btn" data-chip="tbq" data-val="'+o[0]+'" aria-pressed="'+(o[0]===cur)+'"><span>'+esc(o[1])+'</span><span class="sub">'+esc(o[2])+'</span></button>';}).join('')+'</div><div class="err" id="ch-tbq-e" role="alert"></div>'+
      '<div id="v392TypBox"'+(cur==='typical'?'':' hidden')+'>'+v392TypHtml()+'</div>'+
      '<div id="btBox"'+(cur==='mine'?'':' hidden')+'>'+mf('bt','All my bills, per month',cur==='mine'&&tot>0?nf(Math.round(tot*100)/100):'',{ph:'e.g. 2,200',suf:'/month',hint:'A rough total is fine. You can list them one by one later on the Accounts tab.'})+'</div>'+
      '<div id="v392TapBox"'+(cur==='tap'?'':' hidden')+'>'+v392TapHtml()+'</div>'+
      '<div class="v392skip"><button type="button" class="lnk" id="v392BSkip">Skip for now</button><span class="small muted">Add bills later. Until then your numbers are marked Needs info.</span></div>';
  },
  w:function(){v392Totals();},
  r:function(){
    var v=OB.v392skipB?'skip':chipVal('tbq');OB.v392skipB=false;var s=V392S();
    if(!v){$('ch-tbq-e').textContent='Pick one to continue, or tap Skip for now';return false;}
    var list=null;
    if(v==='skip')list=[];
    else if(v==='typical'){list=v392TypRead(true);if(!list)return false;var y=v392Typ();if(y.home)s.home=y.home;else delete s.home;if(y.size)s.size=y.size;else delete s.size;}
    else if(v==='tap'){list=v392TapRead(true);if(!list)return false;}
    else{var p=pm('bt',{required:true,max:1e6});if(!p.ok){setErr('bt',p.err.indexOf('Type a number')===0?'Add about what your bills come to, or 0 if none':p.err);return false;}setErr('bt','');
      list=p.val>0?[{name:QUICK_BILL,amount:p.val,freq:'monthly',entered:p.val,est:0}]:[];}
    data.bills=list;data.debts=data.debts.filter(function(x){return !x.asBill;});s.bills=v;OB.v.bq=v==='skip'?'':v;return true;
  }
};
GROUPS.billsAsk=['billsAsk'];GROUPS.billsQ=['billsAsk'];
var _draftStep392=draftStep;
draftStep=function(d){
  if(OB.step==='billsAsk'){var l=v392BillsDraft();if(l)d.bills=l;return;}
  return _draftStep392.apply(this,arguments);
};
function v392Tog(k){v392TapSync();var st=v392TapState();st[k]=st[k]||{};st[k].on=!st[k].on;
  var b=document.querySelector('[data-v392b="'+k+'"]'),box=$('v392rb-'+k);if(b){b.setAttribute('aria-pressed',String(st[k].on));b.setAttribute('aria-expanded',String(st[k].on));}
  if(box)box.hidden=!st[k].on;var e=$('v392TapE');if(e)e.textContent='';if(st[k].on){var a=$('v392a-'+k);if(a&&!a.value)setTimeout(function(){a.focus({preventScroll:false});},0);}
  v392Totals();updateBar();}
document.addEventListener('click',function(e){
  var t=e.target&&e.target.closest?e.target.closest('[data-chip="tbq"],[data-chip="v392home"],[data-chip="v392size"],[data-v392b],[data-v392ns],#v392BSkip'):null;if(!t||OB.step!=='billsAsk')return;
  if(t.id==='v392BSkip'){e.stopPropagation();OB.v392skipB=true;flowNext();return;}
  if(t.dataset.chip==='tbq'){var v=t.dataset.val;OB.v.bq=v;setChip('tbq',v);var er=$('ch-tbq-e');if(er)er.textContent='';v392ShowBox(v);if(v==='mine'){var el=$('bt');setTimeout(function(){el.focus();},0);}v392Totals();updateBar();return;}
  if(t.dataset.chip==='v392home'||t.dataset.chip==='v392size'){
    var y=v392Typ();v392TypEdits();if(t.dataset.chip==='v392home')y.home=t.dataset.val;else y.size=+t.dataset.val;
    var box=$('v392TypBox');if(box){box.innerHTML=v392TypHtml();var b2=document.querySelector('[data-chip="'+t.dataset.chip+'"][data-val="'+t.dataset.val+'"]');if(b2)b2.focus({preventScroll:true});}
    v392Totals();updateBar();e.stopPropagation();return;}
  if(t.dataset.v392b){e.stopPropagation();v392Tog(t.dataset.v392b);return;}
  if(t.dataset.v392ns){e.stopPropagation();var k=t.dataset.v392ns,st=v392TapState(),y2=v392Typ(),a=$('v392a-'+k),f=$('v392f-'+k);
    var amt=tapTypical(k,cashflow().you,y2.home||'rent',y2.size||1);if(!(amt>0)){setErr('v392a-'+k,'Add your pay first, then we can suggest an amount');return;}
    if(a)a.value=String(amt);if(f)f.value='monthly';v392TapSync();st[k].est=true;var n=$('v392n-'+k);if(n)n.hidden=false;setErr('v392a-'+k,'');v392Totals();updateBar();return;}
},true);
function v392TypEdits(){var y=v392Typ(),L=v392TypLines();L.forEach(function(b,i){var el=$('v392y-'+i);if(el&&y.ed[i]!=null)y.ed[i]=el.value;});}
document.addEventListener('input',function(e){
  var el=e.target;if(!el||OB.step!=='billsAsk')return;
  if(el.dataset&&el.dataset.v392y!=null){var y=v392Typ();y.ed[+el.dataset.v392y]=el.value;var n=$(el.id+'-n');if(n)n.hidden=true;setErr(el.id,'');}
  if(el.dataset&&el.dataset.v392a){v392TapSync();var st=v392TapState()[el.dataset.v392a];if(st&&st.est&&e.isTrusted!==false){st.est=false;var n2=$('v392n-'+el.dataset.v392a);if(n2)n2.hidden=true;}setErr(el.id,'');}
  if(el.dataset&&(el.dataset.v392y!=null||el.dataset.v392a)){v392Totals();updateBar();}
},true);
document.addEventListener('change',function(e){var el=e.target;if(el&&el.dataset&&el.dataset.v392f&&OB.step==='billsAsk'){v392TapSync();v392Totals();updateBar();}},true);

/* ================= STEP 4: debts ================= */
GROUPS.v392debts=['debts'];
function v392DebtsOn(){if(window.__payoffV392Legacy)return false;   /* test-only: older suites (written before V3.9.2) keep the V3 debts step, like __payoffLegacyToday; test-v392 runs without it */
  return !!(OB&&OB.step==='debts'&&((OB.mode==='wizard'&&qv()&&!OB.grp)||OB.grp==='v392debts'||(OB.mode==='wizard'&&qv()&&OB.grp==='debts')));}
function v392DMode(){
  if(!v392DebtsOn())return '';
  if(OB.v392pick)return 'tiles';
  if(OB.editId)return 'form';
  if(userDebts().length&&!OB.dAdd)return 'list';
  if(!userDebts().length&&OB.dq!=='yes')return 'ask';
  if(!OB.v392t)return 'tiles';
  return 'form';
}
function v392TypeLab(t){var r=DEBT_TYPES.filter(function(x){return x[0]===t;})[0];return r?r[1]:(V3T[t]?V3T[t].lab:'Debt');}
var _dfTypeRow392=dfTypeRow;
dfTypeRow=function(p,t,ctx,isNew){
  if(p==='od'&&v392DebtsOn())return '<div class="v392kind"><span>Kind of debt: <b id="v392KindL">'+esc(DF&&DF.v392mort?'Mortgage (paying it off early)':v392TypeLab(t))+'</b></span><button type="button" class="lnk" data-v392kind="1" aria-label="Change the kind of debt">Change</button></div><div class="err" id="ch-dk-e" role="alert"></div>';
  return _dfTypeRow392.apply(this,arguments);
};
var _dfEstimate392=dfEstimate;
dfEstimate=function(id){
  if(DF&&DF.v392mort){var k=id.slice(DF.p.length),bal=dfNum(DF.p+'Bal')||0;
    if(k==='Apr'){DF.aprHow='typical';return [V392_MORTGAGE.rate,'Estimate: a typical mortgage rate. Check your statement.'];}
    if(k==='Min'){var apr=dfNum(DF.p+'Apr');if(apr===null)apr=V392_MORTGAGE.rate;var r=apr/1200,n=V392_MORTGAGE.termMonths,pmt=bal>0?(r>0?bal*r/(1-Math.pow(1+r,-n)):bal/n):0;return [Math.ceil(pmt*100-1e-9)/100,'Estimate: a typical payment for this balance. Check your statement.'];}
  }
  return _dfEstimate392.apply(this,arguments);
};
var _dfMarkEst392=dfMarkEst;
dfMarkEst=function(el,on,txt){
  if(on&&txt&&DF&&DF.p==='od'&&v392DebtsOn()&&!/^Estimate/.test(txt))txt='Estimate: '+txt.charAt(0).toLowerCase()+txt.slice(1);
  return _dfMarkEst392.call(this,el,on,txt);
};
var _debtsBody392=debtsBody;
function v392AskHtml(){
  var s=V392S(),cur=OB.v392dq||'';
  var o=[['yes','Yes','Cards, loans, medical bills, payment plans'],['none','No, not right now','We’ll plan your bills and savings instead'],['later','I’ll add them later','Finish setup now and add them any time']];
  return '<div class="chips v392ans" role="group" aria-label="Any debts to pay off">'+o.map(function(x){return '<button type="button" class="chip-btn" data-chip="v392dq" data-val="'+x[0]+'" aria-pressed="'+(x[0]===cur)+'"><span>'+esc(x[1])+'</span><span class="sub">'+esc(x[2])+'</span></button>';}).join('')+'</div><div class="err" id="ch-v392dq-e" role="alert"></div>';
}
var V392_TILE_ICON={card:'debts',promo:'debts',auto:'car',student:'plan',personal:'money',pay4:'repeat',medical:'heart',other:'more'};   /* icons that exist in the page's sprite */
function v392TilesHtml(){
  return '<div class="v392tiles" role="group" aria-label="Kind of debt">'+DEBT_TYPES.map(function(k){return '<button type="button" class="chip-btn v392tile" data-v392t="'+k[0]+'">'+icon(V392_TILE_ICON[k[0]]||'more')+'<span>'+esc(k[1])+'</span></button>';}).join('')+'</div>'+
    '<button type="button" class="lnk v392mort" data-v392t="other" data-v392m="1">Paying off your mortgage early? Add it here.</button><p class="small muted v392mortn">Only if you want to pay extra on it. If you add it here, leave it out of your bills.</p>'+
    (userDebts().length?'<button class="lnk" type="button" data-v392back="1">Never mind, back to my list</button>':'');
}
STEP.debts.b=function(){
  var md=v392DMode();
  if(!md)return _debtsBody392.apply(this,arguments);
  if(md==='ask')return '<div id="uBox" aria-live="polite"></div>'+v392AskHtml();
  if(md==='tiles'){DF=null;return '<div id="uBox" aria-live="polite"></div>'+v392TilesHtml();}
  if(md==='form'&&!OB.nd){
    if(OB.editId&&debtById(OB.editId)){OB.nd=JSON.parse(JSON.stringify(debtById(OB.editId)));dfStart('od',OB.nd,false,'setup');if(OB.v392t){DF.t=OB.v392t;}}
    else{OB.editId=null;OB.nd=newDebtObj();dfStart('od',OB.nd,true,'setup');DF.t=OB.v392t;DF.keepT=OB.v392t;
      if(OB.v392m){DF.v392mort=true;OB.nd.name='Mortgage';DF.named=true;}}
  }
  return _debtsBody392.apply(this,arguments);
};
var _debtsT392=STEP.debts.t,_debtsS392=STEP.debts.s,_debtsR392=STEP.debts.r;
STEP.debts.t=function(){var md=v392DMode();if(md==='ask')return 'Any debts to pay off?';if(md==='tiles')return 'What kind of debt?';if(md==='form'&&!OB.editId)return 'Add your '+(DF&&DF.v392mort?'mortgage':v392TypeLab(OB.v392t).toLowerCase());return _debtsT392.apply(this,arguments);};
STEP.debts.s=function(){var md=v392DMode();
  if(md==='ask')return 'Cards, loans, medical bills, payment plans, anything you’re paying down. Rent and regular bills were the last step.';
  if(md==='tiles')return 'Tap one. You can add as many as you like, of any kind.';
  if(md==='list')return 'Tap one to change it. Add as many as you like, of any kind.';
  if(md==='form')return 'Only the balance and the monthly payment are needed. Not sure of the rate? Leave it blank or tap Not sure and we use a typical one, marked Estimate.';
  return _debtsS392.apply(this,arguments);};
/* only the balance and the monthly payment are required in Quick Start; nothing else can block */
function v392PreSave(){
  if(!DF||DF.p!=='od')return {ok:true};var p='od',t=DF.t,fix={};
  if(t==='medical'&&!chipVal(p+'mp'))setChip(p+'mp','no');
  var q=$(p+'Q'),mn=$(p+'Min');
  if(t!=='pay4'&&mn&&q&&!q.hidden&&!mn.closest('[hidden]')&&!String(mn.value).trim()){setErr(p+'Min','Add the monthly payment, or tap Not sure for a typical one');mn.focus({preventScroll:true});return {ok:false};}
  var pe=$(p+'Promo');if(t==='promo'&&pe&&!pe.value){pe.value=iso(addMonths(today,12));fix.promo=pe;}
  return {ok:true,fix:fix};
}
STEP.debts.r=function(){
  var md=v392DMode();if(!md)return _debtsR392.apply(this,arguments);
  var s=V392S();
  if(md==='ask'){var v=chipVal('v392dq');if(!v){$('ch-v392dq-e').textContent='Pick one to continue';return false;}
    OB.v392dq=v;s.debts=v;if(v==='yes'){OB.dq='yes';OB.stay=true;return true;}return true;}
  if(md==='tiles'){var dE=$('dErr');if(dE)dE.textContent='Tap the kind of debt you want to add'+(userDebts().length?', or go back to your list.':'.');return false;}
  if(md==='form'){var pre=v392PreSave();if(!pre.ok)return false;var wasMort=!!DF.v392mort;
    var ok=saveDebtForm();
    if(pre.fix&&pre.fix.promo){if(ok){var d=debtById(OB.lastSaved);if(d){d.promoEnd=null;save();}}else pre.fix.promo.value='';}
    if(!ok)return false;
    if(wasMort){var dm=debtById(OB.lastSaved);if(dm){V3.d[dm.id]=Object.assign(V3.d[dm.id]||{},{t:'other',mort:1});v3Save();}}
    OB.v392t=null;OB.v392m=false;OB.v392pick=false;s.debts='yes';OB.stay=true;return true;}
  s.debts='yes';return true;   /* list: one or more debts of any kind */
};
var _nextLabel392=nextLabel;
nextLabel=function(){var md=v392DMode();if(md==='ask'||md==='tiles')return 'Next';if(md==='form')return OB.editId?'Save changes':'Save debt';return _nextLabel392.apply(this,arguments);};
var _flowBack392=flowBack;
flowBack=function(){
  var md=v392DMode();
  if(md==='form'&&!OB.editId){OB.v392t=null;OB.v392m=false;OB.nd=null;DF=null;renderStep();return;}
  if(md==='tiles'){OB.v392pick=false;if(OB.editId||userDebts().length){OB.dAdd=!!OB.editId;OB.v392t=null;renderStep();return;}
    if(OB.grp==='v392debts'){sheetCancel();return;}OB.dq='';OB.v392t=null;renderStep();return;}
  return _flowBack392.apply(this,arguments);
};
document.addEventListener('click',function(e){
  var t=e.target&&e.target.closest?e.target.closest('[data-v392t],[data-v392kind],[data-v392back],[data-dadd]'):null;if(!t||!t.closest('#obBody')||!v392DebtsOn())return;
  if(t.dataset.dadd){OB.v392t=null;OB.v392m=false;OB.v392pick=false;return;}   /* falls through to the V3 handler: Add another debt -> the tiles */
  e.stopPropagation();
  if(t.dataset.v392back){OB.v392pick=false;OB.dAdd=false;OB.editId=null;OB.nd=null;DF=null;renderStep();return;}
  if(t.dataset.v392kind){OB.v392pick=true;if(!OB.editId){OB.nd=null;}DF=null;renderStep();return;}
  if(t.dataset.v392t){OB.v392t=t.dataset.v392t;OB.v392m=t.dataset.v392m==='1';OB.v392pick=false;OB.dAdd=true;if(!OB.editId)OB.nd=null;else OB.nd=null;DF=null;renderStep();
    var b=$('odBal');if(b)setTimeout(function(){b.focus({preventScroll:true});},0);return;}
},true);
function v392OpenDebts(){
  var seq=GROUPS.v392debts;OB=obNew(seq[0]);OB.mode='sheet';OB.grp='v392debts';OB.snap=JSON.stringify(data);OB.open=true;OB.dq='yes';
  var d=$('sheet');renderStep();if(!d.open)d.showModal();d.scrollTop=0;
}

/* ---------- review: plain rows for skipped bills and no debts ---------- */
var _reviewBody392=reviewBody;
reviewBody=function(){
  var h=_reviewBody392.apply(this,arguments);if(!qv())return h;
  var s=V392S(),nd=v392NoDebtMode();
  if(!v392BillsSkipped()&&!nd)return h;
  var box=document.createElement('div');box.innerHTML=h;
  function setRow(grp,val,sub){var b=box.querySelector('[data-chg="'+grp+'"]');if(!b)return;var li=b.closest('li');if(!li)return;var v=li.querySelector('.rv-v');if(v)v.innerHTML=val;var sm=li.querySelector('.rv-t > .small.muted:not(:first-child)');if(sm)sm.remove();if(sub)li.querySelector('.rv-t').insertAdjacentHTML('beforeend','<div class="small muted">'+sub+'</div>');}
  if(v392BillsSkipped()){setRow('billsQ','Skipped for now <span class="chip est">Needs info</span>','Your plan counts your whole paycheck until you add bills.');var st=box.querySelector('.rvstep');if(st)st.remove();}
  if(nd){setRow('debts',nd==='none'?'No debts right now':'You’ll add them later',nd==='none'?'Your Plan shows bills, savings and your cushion.':'Add them any time from Plan or Accounts.');
    var pb=box.querySelector('[data-chg="pace"]');if(pb&&pb.closest('li'))pb.closest('li').remove();}
  return box.innerHTML;
};
STEP.review.b=reviewBody;   /* STEP.review.b held the input.js function itself */
/* Quick Start debts: only the name (filled in for you), balance and monthly payment are required; rate, due day, original amount,
   promo end date are optional (blank rate = the typical rate marked Estimate, blank due day = the 1st marked Estimate) */
var _v32Need392=v32Need;
v32Need=function(t){if(DF&&DF.p==='od'&&v392DebtsOn())return t==='pay4'||t==='medical'?['Name']:['Name','Bal','Min'];return _v32Need392.apply(this,arguments);};

/* ================= no-debt view: Plan, Today, Calendar ================= */
function v392SummaryNow(){var c=cashflow();return noDebtSummary({monthlyIncome:c.income,monthlyBills:c.bills+c.mort+c.loan+c.wb,monthlyCushion:c.cushion,monthlyHeld:c.setAside,paychecksPerYear:payPY(),billsKnown:!v392BillsSkipped()});}
function v392NeedBillsHtml(){
  return '<div class="v392need" id="v392NeedBills" role="status"><span class="chip est">Needs info</span> <b>Your bills aren’t in yet.</b> <span>Until you add them, we count your whole paycheck as money left, so these numbers are a rough estimate.</span><button type="button" class="btn" data-edit="billsQ">Add my bills</button></div>';
}
function v392NoDebtHtml(t){
  var nd=v392NoDebtMode(),S=v392SummaryNow(),pc=S.perCheck,pmn=S.perMonth,np=null;try{np=v39NextPayday();}catch(e){}
  function li(lab,v,neg,cls){return '<li'+(cls?' class="'+cls+'"':'')+'><span>'+lab+'</span><b class="num">'+(neg&&v>0?'−':'')+money0(v)+'</b></li>';}
  function list(x,id,cap){return '<ul class="lbl-list v392sum" id="'+id+'" aria-label="'+esc(cap)+'">'+li('Take-home pay',x.pay)+li('Bills',x.bills,1)+(x.held>0?li('Held for taxes',x.held,1):'')+li('Safety cushion',x.cushion,1)+'<li class="tot"><span>'+(x.left<0?'Short':'Left after bills')+'</span><b class="num">'+(x.left<0?'−'+money0(-x.left):money0(x.left))+'</b></li></ul>';}
  var head=nd==='none'?'No debts to pay off':'Your debts aren’t added yet';
  var h='<div class="v392nd" id="v392ND-'+t+'"><p class="eyebrow">'+esc(head)+'</p>';
  if(nd==='later')h+='<div class="v392later" id="v392Later-'+t+'"><b>Ready to add your debts?</b><span class="small muted">Add them and this page shows your payoff plan and dates.</span><button type="button" class="btn primary" data-v392add="1">Add your debts</button></div>';
  if(!S.billsKnown)h+=v392NeedBillsHtml();
  if(t==='today'){
    h+='<h2>This paycheck'+(np?' · '+esc(dShort(np)):'')+'</h2>'+list(pc,'v392SumCheck-today','Each paycheck');
  }else{
    h+='<h2>Your money plan</h2><p class="muted">What’s left after bills and your safety cushion, each paycheck and each month.</p>'+
      '<div class="v392two"><div><h3 class="mh"><span>Each paycheck</span></h3>'+list(pc,'v392SumCheck','Each paycheck')+'</div><div><h3 class="mh"><span>Each month</span></h3>'+list(pmn,'v392SumMonth','Each month')+'</div></div>';
  }
  if(S.short)h+='<p class="v392short" id="v392Short-'+t+'" role="status">Your bills and cushion are '+money0(S.shortByCheck)+' more than your pay each paycheck. Check your bills and pay on the Accounts tab.</p>';
  h+='<div class="v392cu" id="v392Cu-'+t+'">'+(pmn.cushion>0?'<b>Safety cushion: '+money0(pmn.cushion)+' a month.</b> <span>That’s '+money0(S.cushionYear)+' saved in a year.</span>':'<b>No safety cushion yet.</b> <span>A cushion is money you set aside each month for surprise bills.</span>')+
    '<button type="button" class="btn" data-edit="cushion">'+(pmn.cushion>0?'Change my cushion':'Set a safety cushion')+'</button></div>';
  if(t==='plan'&&S.perMonth.left>0)h+='<p class="small muted" id="v392Left">Left after bills: '+money0(pmn.left)+' a month, '+money0(S.leftYear)+' a year. It’s yours to save or spend.</p>';
  if(nd==='none')h+='<p class="small"><button type="button" class="lnk" data-v392add="1">Have a debt after all? Add it</button></p>';
  return h+'</div>';
}
var _renderEmpty392=renderEmpty;
renderEmpty=function(t){
  if(!v392NoDebtMode())return _renderEmpty392.apply(this,arguments);
  var box=$(t==='today'?'emptyToday':'emptyPlan');if(box)box.innerHTML=v392NoDebtHtml(t);
};
var _renderTab392=renderTab;
renderTab=function(t){
  try{document.querySelectorAll('.v392nd').forEach(function(x){x.remove();});}catch(e){}   /* no stale no-debt view left in the hidden tab */
  var r=_renderTab392.apply(this,arguments);
  try{document.querySelectorAll('.v392inj').forEach(function(x){x.remove();});
    var nd=v392NoDebtMode(),need=v392BillsSkipped();
    if(t==='cal'&&(nd||need)){var c=$('tab-cal'),hd=c&&c.querySelector('.sh');if(hd){var h='';
      if(nd==='later')h+='<div class="v392later" id="v392Later-cal"><b>Ready to add your debts?</b><span class="small muted">Your calendar shows bills and paydays now. Add debts to see their due dates too.</span><button type="button" class="btn primary" data-v392add="1">Add your debts</button></div>';
      else if(nd==='none')h+='<p class="small muted" id="v392None-cal">No debts to pay off. Your calendar shows bills and paydays.</p>';
      if(need)h+=v392NeedBillsHtml();
      hd.insertAdjacentHTML('afterend','<div class="card v392inj" id="v392CalCard">'+h+'</div>');}}
    if((t==='today'||t==='plan')&&need&&hasPlan()){var sc=$('tab-'+t),hd2=sc&&sc.querySelector('.sh');if(hd2)hd2.insertAdjacentHTML('afterend','<div class="card v392inj" id="v392Need-'+t+'">'+v392NeedBillsHtml()+'</div>');}
  }catch(e){}
  return r;
};
document.addEventListener('click',function(e){var t=e.target&&e.target.closest?e.target.closest('[data-v392add]'):null;if(!t)return;e.stopPropagation();v392OpenDebts();},true);

/* ================= window.PayoffV392 (Finance Dude) ================= */
window.PayoffV392={
  HOME_FACTOR:V392_HOME_FACTOR,SIZE_FACTOR:V392_SIZE_FACTOR,STARTER_KEYS:V392_STARTER_KEYS,LINE_FACTOR:V392_LINE_FACTOR,TAP:V392_TAP,FREQS:V392_FREQS,
  RATE_GUESS:V392_RATE_GUESS,PROMO_AFTER_GUESS:V392_PROMO_AFTER_GUESS,MORTGAGE:V392_MORTGAGE,
  typicalBills:typicalBills,typicalTotal:typicalTotal,tapTypical:tapTypical,billsTotal:billsTotal,rateGuess:rateGuess,noDebtSummary:noDebtSummary,singleDebtMonths:singleDebtMonths,
  summaryNow:function(){return v392SummaryNow();},state:function(){return JSON.parse(JSON.stringify(V392S()));},noDebtMode:function(){return v392NoDebtMode();},billsSkipped:function(){return v392BillsSkipped();}
};

/* ================= D05 (Finance Dude): minimums don't fit -> no debt-free date in the Plan headline =================
   When minsDontFit(plan debts, money left after bills).fits is false, the Plan headline says
   "Not reachable on current pay. Short $X a month." (X = shortfall, to the cent, money2) instead of "Debt-free by …". */
function v392Unreach(){
  try{if(!hasPlan()||!C||!C.inp||!C.cash||!(data.income&&data.income.youCheck>0))return null;
    var f=minsDontFit(C.inp,C.cash.avail);return f&&f.fits===false?f:null;}catch(e){return null;}
}
var _renderPlan392=renderPlan;
renderPlan=function(){
  var r=_renderPlan392.apply(this,arguments);
  try{var f=v392Unreach(),vp=$('v3Plan'),ph=vp&&vp.querySelector('.ph');
    if(f&&ph){ph.id='v392Unreach';ph.textContent='Not reachable on current pay. Short '+money2(f.shortfall)+' a month.';
      /* D05 gap: no month count / last-payoff line under it; one calm hint instead */
      var ll=$('v38Last');if(ll)ll.remove();
      if(!$('v392UnreachHint')){var ps=vp.querySelector('.psub');var q=document.createElement('p');q.className='psub';q.id='v392UnreachHint';q.textContent='Raise pay or lower bills or minimums to get a date.';(ps||ph).insertAdjacentElement('afterend',q);}}
  }catch(e){if(window.console)console.error(e);}
  return r;
};
window.PayoffV392.unreachable=function(){var f=v392Unreach();return f?{shortfall:f.shortfall,totalMins:f.totalMins,available:f.available,fits:f.fits}:null;};

/* ================= GROWTH DESK setup walkthrough (V3.9 FINDINGS.md) items 4-6 ================= */
function v392Legacy(){return !!window.__payoffV392Legacy;}
/* (4) Skip setup with pay entered and no debts: the no-debt view, never the "Add your first debt" dead end */
var _v392NoDebtMode0=v392NoDebtMode;
v392NoDebtMode=function(){
  var m=_v392NoDebtMode0();if(m||v392Legacy())return m;
  if(!hasPlan()&&data.settings.onboarded&&!data.sample&&data.income&&data.income.youCheck>0)return 'later';
  return '';
};
/* (4) Calendar: a bill with no due day is shown on an estimated day (marked Estimate), not left off.
   Day of the month by kind of bill (named so it's easy to check); weekly / every 2 weeks / yearly bills start from the next payday. */
var V392_EST_DAY={housing:1,ins:10,util:15,subs:20,other:5};
function v392EstMeta(b){
  var n=billNeeds(b);if(!n)return null;
  if(n==='day')return {day:V392_EST_DAY[grpGuess(b.name)]||5,est:1};
  var np=null;try{var c=payCtx('you');np=c?nextPaycheck(c,today):null;}catch(e){}
  return {next:iso(np||addDays(today,7)),est:1};
}
var _billMeta392=billMeta;
/* only bills from the V3.9.2 bills step (typical / one total / tap / skip) or a due day left blank / Not sure in detailed setup;
   older saves and the example data keep the V3.9.1 behaviour */
function v392EstOk(b){var s=data.settings.v392||{};if(s.bills)return true;var k=String(b&&b.name||'').trim().toLowerCase();return (s.estDue||[]).indexOf(k)>=0;}
billMeta=function(b){
  var m=_billMeta392.apply(this,arguments);if(v392Legacy()||!v392EstOk(b))return m;
  var n=billNeeds(b);if(!n||(n==='day'?m.day:m.next))return m;
  var e=v392EstMeta(b);return e?Object.assign({},m,e):m;
};
function v392EstBills(){if(v392Legacy())return [];return data.bills.filter(function(b){var m=billMeta(b);return m&&m.est;});}
var _billWhen392=billWhen;
billWhen=function(b){var w=_billWhen392.apply(this,arguments);var m=billMeta(b);return w&&m&&m.est?w+' (estimated day)':w;};
/* (5) detailed setup bills: a due day is optional, with a Not sure button; blank = shown on an estimated day */
var _billRowHtml392=billRowHtml;
billRowHtml=function(r,i){
  var h=_billRowHtml392.apply(this,arguments);if(v392Legacy())return h;
  h=h.replace('<span class="small muted"> (1 to 31)</span></label>',function(){return '<span class="small muted"> (1 to 31, optional)</span></label>';});
  h=h.replace(/(<input id="b([DX])(\d+)" data-bdue="(?:day|next)"[^>]*>)/,function(all,inp,k,n){return inp+'<button type="button" class="ns v392bdns" data-v392bdns="b'+k+n+'" aria-label="Not sure of the due day">Not sure</button><div class="estn small" id="b'+k+n+'-v392n" hidden>Estimate: we show it on a typical day until you add the real one.</div>';});
  return h;
};
document.addEventListener('click',function(e){var t=e.target&&e.target.closest?e.target.closest('[data-v392bdns]'):null;if(!t)return;e.stopPropagation();
  var el=$(t.dataset.v392bdns);if(el){el.value='';setErr(el.id,'');var n=$(t.dataset.v392bdns+'-v392n');if(n)n.hidden=false;}},true);
var _readBills392=readBills;
readBills=function(){
  if(v392Legacy())return _readBills392.apply(this,arguments);
  /* the V3.2 rule made a blank due day an error. Blank is fine now: run the old check on filled ones only */
  var blanks=[];(OB.rows||[]).forEach(function(r,i){['bD','bX'].forEach(function(k){var e=$(k+i);if(e&&!String(e.value||'').trim()){blanks.push(e);e.dataset.v392blank='1';e.removeAttribute('data-bdue');e.id=e.id+'_v392';}});});
  var names=[];blanks.forEach(function(e){var i=+(/^b[DX](\d+)/.exec(e.id)||[0,-1])[1];var r=OB.rows[i];if(r)names.push(String(r.name||'').trim().toLowerCase());});
  var out;try{out=_readBills392.apply(this,arguments);if(out!==false&&out!==null){var s=data.settings.v392=data.settings.v392||{};var cur=(s.estDue||[]).filter(function(n){return names.indexOf(n)<0;});s.estDue=cur.concat(names.filter(Boolean)).slice(0,60);if(!s.estDue.length)delete s.estDue;}}finally{blanks.forEach(function(e){e.id=e.id.replace(/_v392$/,'');e.setAttribute('data-bdue',e.id.indexOf('bD')===0?'day':'next');delete e.dataset.v392blank;setErr(e.id,'');});}
  return out;
};
/* (5) keep the whole bill row (amount, How often?, due day) clear of the sticky Left for debt bar on a phone */
var _scrollClear392=scrollClear;
scrollClear=function(el){
  var li=el&&el.closest?el.closest('#bRows li'):null;
  if(li&&!v392Legacy()){var last=li.querySelector('.bdue')||li.querySelector('.bm');if(last)_scrollClear392.call(this,last);}
  return _scrollClear392.apply(this,arguments);
};
/* (6) welcome copy names all three: pay, bills, debts */
var _renderOnb392=renderOnb;
renderOnb=function(){var r=_renderOnb392.apply(this,arguments);try{document.querySelectorAll('#onb .wl li').forEach(function(li){if(/About a minute: your pay, then your debts\./.test(li.textContent))li.textContent='About a minute: your pay, your bills, then your debts.';});}catch(e){}return r;};
/* Calendar card: say which bills sit on an estimated day */
var _renderTab392b=renderTab;
renderTab=function(t){
  var r=_renderTab392b.apply(this,arguments);
  try{var x=$('v392EstDays');if(x)x.remove();
    if(t==='cal'){var eb=v392EstBills();if(eb.length){var hd=$('tab-cal')&&$('tab-cal').querySelector('.sh');if(hd)hd.insertAdjacentHTML('afterend','<div class="card v392inj" id="v392EstDays"><p class="small"><span class="chip est">Estimate</span> '+plural(eb.length,'bill')+' '+(eb.length===1?'is':'are')+' on an estimated day until you add '+(eb.length===1?'its':'their')+' due day: '+esc(eb.map(function(b){return b.name;}).join(', '))+'. <button type="button" class="lnk" data-calsetup>Add due days</button></p></div>');}}
  }catch(e){}
  return r;
};
/* the extra room under the bill rows is for the V3.9.2 row-scroll fix; the older scripted suites (legacy flag) keep the V3.9.1 layout */
try{if(!v392Legacy())document.body.classList.add('v392pad');}catch(e){}
window.PayoffV392.EST_DAY=V392_EST_DAY;   /* Calendar: day of the month a bill with no due day is shown on (Estimate) */
window.PayoffV392.estimatedDay=function(b){var m=billMeta(b);return m&&m.est?(m.day||m.next):null;};

/* D05 gap: Today's top card (the ring) shows no debt-free month or month count when the minimums don't fit; same wording as Plan */
var _renderRing392=renderRing;
renderRing=function(){
  var r=_renderRing392.apply(this,arguments);
  try{var f=v392Unreach(),card=$('ringCard');if(f&&card){var mid=card.querySelector('.ringwrap .mid');
    if(mid){mid.id='v392UnreachToday';mid.setAttribute('role','img');mid.setAttribute('aria-label','Not reachable on current pay. Short '+money2(f.shortfall)+' a month.');
      mid.innerHTML='<div class="k" aria-hidden="true">Not reachable on current pay.</div><div class="v num v392uv" aria-hidden="true">Short '+esc(money2(f.shortfall))+'</div><div class="s" aria-hidden="true">a month.</div>';}}}
  catch(e){if(window.console)console.error(e);}
  return r;
};
/* D05 gap: the Today pay card (top card on a phone, right rail on desktop) leads with "Debt-free <month>"; swap for the same wording.
   The small "Debt-free <month> · est." pill in Today's header is hidden too, so Today shows no debt-free month anywhere up top. */
var _pdHtml392=pdHtml;
pdHtml=function(){
  var h=_pdHtml392.apply(this,arguments);
  try{var f=v392Unreach();if(f&&typeof h==='string')h=h.replace(/(<p class="v39hero" id="v39Hero">)Debt-free <b>[^<]*<\/b> · /,function(m,a){return a+'<b id="v392UnreachHero">Not reachable on current pay. Short '+esc(money2(f.shortfall))+' a month.</b> · ';});}catch(e){}
  return h;
};
var _renderToday392=renderToday;
renderToday=function(){
  var r=_renderToday392.apply(this,arguments);
  try{var df=$('tDF');if(df&&v392Unreach())df.hidden=true;}catch(e){}
  return r;
};
/* D05 sweep (2:55 AM): when the minimums don't fit, nothing claims a debt-free month, month count or payoff date on current pay.
   Covered: desktop sidebar card, Plan stat tiles, first-payoff note, side-income line, order delta, Avalanche/Snowball columns,
   debt tiles, payoff timeline bars, chart summary. Left alone on purpose: "pick a pace" options and the what-if slider,
   which each say the monthly amount they assume. Runs after every render; idempotent. */
function v392UnTxt(f){return 'Not reachable on current pay · short '+money2(f.shortfall)+'/mo';}
function v392CoverDates(){
  var f=v392Unreach();
  if(!f){document.querySelectorAll('.v39bonus[data-v392]').forEach(function(e){if(e._v392orig!=null)e.innerHTML=e._v392orig;delete e.dataset.v392;});
    document.querySelectorAll('.v392hide').forEach(function(e){e.hidden=false;e.classList.remove('v392hide');});
    var nl=$('v392NoLine');if(nl)nl.remove();
    document.querySelectorAll('[data-v392txt]').forEach(function(e){if(e._v392orig!=null)e.textContent=e._v392orig;delete e.dataset.v392txt;});
    return;}
  var sh='short '+money2(f.shortfall)+'/mo',q=function(s){return document.querySelectorAll(s);};
  q('.side-sum').forEach(function(s){var d=s.querySelector('.side-d'),m=s.querySelector('.small.muted');
    if(d&&!d.classList.contains('v392un')){d.classList.add('v392un');d.id='v392UnSide';d.textContent='Not reachable on current pay';}
    if(m){m.id='v392UnSideSub';m.textContent=sh;}});
  q('#stats .stat').forEach(function(st){var l=st.querySelector('.l'),n=st.querySelector('.n');if(l&&n&&/debt-free/i.test(l.textContent)){n.textContent='Not reachable';n.classList.add('v392un');l.textContent='on current pay · '+sh;st.id='v392UnStat';}});
  q('#v39Win').forEach(function(e){if(!e.hidden){e.hidden=true;e.classList.add('v392hide');}});
  q('#v39Delta,#v39Delta2').forEach(function(e){if(!e.hidden){e.hidden=true;e.classList.add('v392hide');}});
  q('.v39bonus').forEach(function(e){if(!e.dataset.v392){e.dataset.v392='1';e._v392orig=e.innerHTML;e.innerHTML='<b>With side income:</b> no date while the minimums don’t fit your regular pay.';}});
  q('.scol').forEach(function(c){var bg=c.querySelector('.big'),sm=bg&&bg.nextElementSibling;if(bg&&/\d{4}/.test(bg.textContent)){bg.textContent='Not reachable';bg.classList.add('v392un');if(sm)sm.textContent='on current pay';}
    c.querySelectorAll('dt').forEach(function(dt){if(/First debt gone/.test(dt.textContent)&&dt.nextElementSibling)dt.nextElementSibling.textContent='—';});});
  q('.tile .t-sub').forEach(function(e){if(/^Paid off by /.test(e.textContent))e.textContent='No payoff date on current pay';});   /* belt and braces; payoffTxt covers it too */
  q('#v38Bars .tlh .mo').forEach(function(e){if(/\d{4}/.test(e.textContent))e.textContent='—';});
  q('#v38Bars .tlc').forEach(function(e){if(/Paid off/.test(e.textContent))e.textContent='No payoff date on current pay';});
  q('#v38Bars .track[aria-label]').forEach(function(e){e.setAttribute('aria-label',e.getAttribute('aria-label').replace(/Paid off [A-Z][a-z]+ \d{4}/,function(){return 'no payoff date on current pay';}));});
  /* "pick a pace" options: each says its monthly amount; when it's more than you have, it shows how short instead of a month */
  var av=C&&C.cash?C.cash.avail:0;
  q('.cmp-main').forEach(function(bt){var st=bt.querySelector('.cmp-st'),pb=bt.querySelector('.cmp-pay b');if(!st||!pb)return;var need=parseMoney(pb.textContent.replace(/[$,]/g,''),{}).val;
    if(!(need>av+0.005))return;var sp=[].filter.call(st.children,function(x){return /Debt-free/i.test(x.textContent);})[0];
    if(sp&&!sp.dataset.v392){sp.dataset.v392='1';sp.innerHTML='<b>Not reachable</b> on current pay · short '+money0(Math.ceil(need-av))+'/mo';sp.classList.add('v392uncmp');}
    var al=bt.getAttribute('aria-label');if(al)bt.setAttribute('aria-label',al.replace(/Debt-free [A-Z][a-z]+ \d{4}/,function(){return 'Not reachable on current pay, short '+money0(Math.ceil(need-av))+' a month';}));});
  q('#v38List .po').forEach(function(e){var n=e.querySelector('.n'),sx=e.querySelector('.s');if(n&&/\d{4}/.test(n.textContent)){n.textContent='No date';if(sx)sx.textContent='on current pay';}});
  q('#v38Tl .axis').forEach(function(e){if(!e.hidden){e.hidden=true;e.classList.add('v392hide');}});
  q('#v38TlText').forEach(function(e){var t=e.textContent,u=t.replace(/paid off [A-Z][a-z]+ \d{4}/gi,function(){return 'no payoff date on current pay';});if(u!==t)e.textContent=u;});
  q('#rDate').forEach(function(e){if(/\d{4}/.test(e.textContent)){e.textContent='Not reachable';e.classList.add('v392un');var l=e.nextElementSibling;if(l)l.textContent='on current pay · '+sh;}});
  /* C1: the plan-vs-minimums drawing would slope to $0; show a calm no-line state instead (text set with textContent) */
  var hideIt=function(e){if(e&&!e.hidden){e.hidden=true;e.classList.add('v392hide');}};
  var cb=$('chartBox');if(cb){hideIt(cb);hideIt($('legend'));var nl=$('v392NoLine');if(!nl){nl=document.createElement('div');nl.id='v392NoLine';nl.className='v392noline';nl.setAttribute('role','note');cb.insertAdjacentElement('afterend',nl);}
    nl.textContent='No payoff line on current pay — short '+money2(f.shortfall)+' a month.';}
  var swapTxt=function(e,t){if(!e)return;if(!e.dataset.v392txt){e._v392orig=e.textContent;e.dataset.v392txt='1';}if(e.textContent!==t)e.textContent=t;};
  var tln=document.querySelector('#v38Tl p.note');if(tln&&(tln.dataset.v392txt||/runs until that debt is paid off/.test(tln.textContent)))swapTxt(tln,'Bars show debts; no payoff dates on current pay.');
  q('.side-sum .lab').forEach(function(l){if(l.dataset.v392txt||/^\s*Debt-free\s*$/i.test(l.textContent))swapTxt(l,'Payoff');});
  q('#chartText').forEach(function(e){var t=e.textContent,u=t.replace(/debt-free [A-Z][a-z]+ \d{4}/gi,function(){return 'not reachable on current pay ('+sh+')';});if(u!==t)e.textContent=u;});
}
var _renderAll392u=renderAll;
renderAll=function(){var r=_renderAll392u.apply(this,arguments);try{v392CoverDates();}catch(e){if(window.console)console.error(e);}return r;};
var _renderTab392u=renderTab;
renderTab=function(t){var r=_renderTab392u.apply(this,arguments);try{v392CoverDates();}catch(e){if(window.console)console.error(e);}return r;};
window.PayoffV392.coverDates=v392CoverDates;
/* D05 sweep: per-debt payoff dates (debt tile, debt details "Paid off by", printable plan) */
var _payoffTxt392=payoffTxt;
payoffTxt=function(d){if(v392Unreach())return 'No payoff date on current pay';return _payoffTxt392.apply(this,arguments);};
var _buildPrint392=buildPrint;
buildPrint=function(){var h=_buildPrint392.apply(this,arguments);try{var f=v392Unreach();if(f&&typeof h==='string')h=h.replace(/(<th>Debt-free<\/th><td class="big)(">)[^<]*(<\/td>)/,function(m,a,b,c){return a+' v392pr'+b+esc(v392UnTxt(f))+c;});}catch(e){}return h;};
/* D05 sweep: what-if slider readout. Extra on top of minimums that already don't fit can't give a date; say how short it would be */
var _v391WiHtml392=v391WiHtml;
v391WiHtml=function(){
  var f=v392Unreach();if(!f)return _v391WiHtml392.apply(this,arguments);
  var w=v391Wi();if(!w||!w.extra)return _v391WiHtml392.apply(this,arguments);
  return '<b>+'+money0(w.extra)+' a month:</b> <span id="v392UnWi">still not reachable on current pay · short '+money2(f.shortfall+w.extra)+'/mo</span>';
};
/* the what-if sliders update the Plan without a full render */
var _liveWhatIf392=liveWhatIf;
liveWhatIf=function(){var r=_liveWhatIf392.apply(this,arguments);try{v392CoverDates();}catch(e){}return r;};
