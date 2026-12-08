/* ===== Guided input: one question per screen, shared by first-run setup and the Money tab ===== */
var BILL_CHIPS=[['rent','Rent or mortgage','home'],['electric','Electric','bolt'],['water','Water','drop'],['gas','Gas','flame'],['phone','Phone','phone'],['internet','Internet','wifi'],['carins','Car insurance','car'],['health','Health insurance','heart'],['groceries','Groceries','cart'],['fuel','Gas for car','fuel'],['child','Childcare','baby'],['subs','Subscriptions','repeat']];
var BILL_FREQS=[['weekly','Weekly','/week','a week'],['biweekly','Every 2 weeks','/2 weeks','every 2 weeks'],['semimonthly','Twice a month','/month','twice a month'],['paycheck','Every paycheck','/paycheck','each paycheck'],['monthly','Monthly','/month',''],['quarterly','Every 3 months','/3 months','every 3 months'],['half','Every 6 months','/6 months','every 6 months'],['yearly','Yearly','/year','a year']];
var DEBT_TYPES=[['card','Credit card','card'],['promo','0% promo card','card'],['auto','Car loan','car'],['student','Student loan','car'],['personal','Personal loan','car'],['pay4','Pay-in-4 or payment plan','car'],['medical','Medical or collections','card'],['other','Other','car']];
var EXTRA_NAMES=['Rent from a tenant','Side work','Child support','Other'];
var GROUPS={
  pay:['freq','pay'],payOne:['pay'],payday:['payday'],
  partner:['partner','partnerPay','partnerKeeps'],partnerPay:['partnerPay'],keeps:['partnerKeeps'],
  extra:['extra','extraAmt','extraTax'],extraAmt:['extraAmt'],tax:['extraTax'],
  bills:['bills'],billsQ:['billsTotal'],billOne:['billOne'],debts:['debts'],cushion:['cushion'],pace:['pace'],ot:['ot']
};
var WIZ=['freq','pay','payday','partner','partnerPay','partnerKeeps','extra','extraAmt','extraTax','bills','debts','pace','review'];
var QUICK=['freq','pay','debts','review'];
var WIZ_UPG=WIZ.slice(WIZ.indexOf('payday'));
var QUICK_BILL='My monthly bills';
var BAR_WIZ={billsTotal:1,bills:1,debts:1,cushion:1};
var BAR_SHEET={pay:1,partnerPay:1,partnerKeeps:1,extraAmt:1,extraTax:1,bills:1,billOne:1,cushion:1};
function obNew(step){return {step:step||0,mode:'wizard',grp:null,v:{},rows:null,pace:null};}
function fm(n){n=Number(n);if(!isFinite(n))return '$0';return Math.abs(n-Math.round(n))<0.005?money0(n):money2(n);}
function nf(n){return (n==null||n===0||!isFinite(Number(n)))?'':String(n);}
function stepActive(id){var inc=data.income;if(id==='partnerPay'||id==='partnerKeeps')return inc.partnerOn;if(id==='extraAmt'||id==='extraTax')return inc.extraOn;return true;}
function qv(){return data.settings.setupMode==='quick'&&!OB.upg;}
function baseSeq(){return OB.grp?GROUPS[OB.grp]:(OB.upg?WIZ_UPG:(qv()&&OB.mode==='wizard'?QUICK:WIZ));}
function curSeq(){return baseSeq().filter(stepActive);}
/* ----- small builders ----- */
function mf(id,label,val,o){
  o=o||{};var ph=o.ph||'',hid=o.hint?id+'-h ':'';
  return '<div class="f"><label for="'+id+'" id="'+id+'-l">'+label+'</label><div class="mi'+(o.suf?' hs':'')+(o.nopre?' np':'')+'">'+(o.nopre?'':'<span class="pre" aria-hidden="true">$</span>')+'<input id="'+id+'" type="text" inputmode="'+(o.mode||'decimal')+'" autocomplete="off" enterkeyhint="'+(o.enter||'next')+'" placeholder="'+esc(ph)+'" value="'+esc(val==null?'':val)+'" aria-describedby="'+hid+id+'-e" data-m="1"'+(o.max?' maxlength="'+o.max+'"':'')+'>'+(o.suf?'<span class="suf" id="'+id+'-s" aria-hidden="true">'+o.suf+'</span>':'')+'</div>'+(o.hint?'<div class="small muted hint" id="'+id+'-h">'+o.hint+'</div>':'')+'<div class="err" id="'+id+'-e" role="alert"></div></div>';
}
function tf(id,label,val,o){
  o=o||{};
  return '<div class="f"><label for="'+id+'">'+label+'</label><input id="'+id+'" type="text" inputmode="text" autocomplete="off" placeholder="'+esc(o.ph||'')+'" value="'+esc(val||'')+'" maxlength="'+(o.max||60)+'" aria-describedby="'+id+'-e"'+(o.hint?'':'')+'><div class="err" id="'+id+'-e" role="alert"></div></div>';
}
function chipsHtml(name,opts,sel,o){
  o=o||{};
  return '<div class="chips'+(o.cls?' '+o.cls:'')+'" role="group" aria-label="'+esc(o.label||'')+'"'+(o.id?' id="'+o.id+'"':'')+'>'+opts.map(function(x){return '<button type="button" class="chip-btn" data-chip="'+name+'" data-val="'+x[0]+'" aria-pressed="'+(x[0]===sel)+'">'+esc(x[1])+'</button>';}).join('')+'</div><div class="err" id="ch-'+name+'-e" role="alert"></div>';
}
function chipVal(name){var b=document.querySelector('[data-chip="'+name+'"][aria-pressed="true"]');return b?b.dataset.val:'';}
function setChip(name,val){document.querySelectorAll('[data-chip="'+name+'"]').forEach(function(b){b.setAttribute('aria-pressed',String(b.dataset.val===val));});}
function pm(id,o){ /* parse a money box: accepts commas and a leading $ */
  var el=$(id),raw=el?el.value:'';raw=String(raw).replace(/^\s*\$\s*/,'');return parseMoney(raw,o||{});
}
function pnum(id){var p=pm(id,{});return (p.ok&&p.val!=null)?p.val:0;}
function icon(n){return '<svg class="ico" aria-hidden="true"><use href="#i-'+n+'"/></svg>';}
function whoPY(who){return who==='partner'?(chipVal('pf')?pyOf(chipVal('pf')):pyOf(data.income.partnerFreq)):pyOf(chipVal('freq2')||data.income.freq);}
/* ----- live "left for debt" ----- */
function draftCash(mut){
  var real=data,d=JSON.parse(JSON.stringify(real)),c;mut(d);data=d;
  try{c=cashflow();}finally{data=real;}return c;
}
function outOf(c){return c.bills+c.wb+c.mort+c.loan+(c.cushion||0);}

function barWanted(){return OB.mode==='wizard'?!!BAR_WIZ[OB.step]:!!BAR_SHEET[OB.step];}


/* ----- pay entry (you or partner) ----- */
function taxPY(who){return pyOf(who==='you'?(chipVal('freq2')||data.income.freq):(chipVal('pf')||data.income.partnerFreq));}
/* Finance Dude's estimateWithholding (tax-withholding.js, IRS Pub. 15-T 2026 + FICA + Virginia), called AS-IS. Salary / before-tax mode passes the gross as 1 hour at that rate. */
var TAX_UI_YEAR=2026;
function taxEstimate(v,py,gross){
  try{
    var h=v.mode==='hourly';
    return estimateWithholding({hourly:h?v.rate:gross,hoursPerPeriod:h?v.hours*52/py:1,periodsPerYear:py,filingStatus:String(v.filing||'single').toUpperCase(),step2:!!v.two,
      state:v.state==='VA'?'VA':'OTHER',otherStatePct:v.state==='NONE'?0:(v.otherPct>=0?v.otherPct:4),otOver40:h&&v.ot===true});
  }catch(e){return null;}
}

/* hours are always typed as hours in a normal WEEK; the paycheck's hours = weekly hours x 52 / paychecks a year */
var PAY_WEEKS={weekly:'1 week',biweekly:'2 weeks',semimonthly:'about 2.17 weeks',monthly:'about 4.33 weeks'};
function hrsFmt(n){return String(Math.round(n*10)/10);}
function hoursHint(who){
  var el=$('pHours-h');if(!el)return;
  var f=who==='you'?(chipVal('freq2')||data.income.freq):(chipVal('pf')||data.income.partnerFreq),py=pyOf(f),h=pnum('pHours');
  if(h>0)el.textContent='That’s '+hrsFmt(h*52/py)+' hours per paycheck ('+(PAY_WEEKS[f]||'2 weeks')+').';
  else el.textContent='Hours you work in a normal week, not the whole paycheck. Most full-time jobs are 40.';
}

/* IRS-table tax estimate for the pay step: fills the tax % (whole number) while the user has not typed their own */
/* after a tax tap or a finished field, bring the % box, the estimate and the take-home line up above the sticky Next */
function taxReveal(){
  setTimeout(function(){var l=$('pLive'),t=$('pTax'),body=l&&l.closest('.body');if(!l||!body||!t||$('pTaxBox').hidden)return;
    var br=body.getBoundingClientRect(),lr=l.getBoundingClientRect(),tr=t.getBoundingClientRect(),need=lr.bottom-br.bottom+16,room=tr.top-br.top-8;
    if(need>0)body.scrollBy({top:Math.max(0,Math.min(need,room)),behavior:REDUCED?'auto':'smooth'});},90);
}
function taxRefresh(who){
  var box=$('pTaxIrs');if(!box)return;
  var v=readPayVals(who),py=taxPY(who);
  var otb=$('pOtBox');if(otb){var wk=v.hours;otb.hidden=!(v.mode==='hourly'&&wk>40+1e-9);var oh=$('pOtH');if(oh&&!otb.hidden)oh.textContent=(Math.round(wk*10)/10)+' hours a week. Hours over 40 a week are paid at 1.5× if you say Yes.';}
  hoursHint(who);
  var ob=$('pOthBox');if(ob)ob.hidden=v.state!=='OTHER';
  var show=v.mode==='before'||(v.mode==='hourly'&&v.rateBefore),est=$('pTaxEst');
  if(est)est.hidden=!show;
  if(!show)return;
  var pc=payCalc(v,py),r=taxEstimate(v,py,pc.gross);
  var bd=$('pTaxBd'),tag=$('pTaxTag'),use=$('pTaxUse'),src=$('pTaxSrc'),hint=$('pTax-h');
  if(!r||!(r.gross>0)){bd.textContent='Fill in the pay above and the tax estimate appears here.';tag.hidden=true;use.hidden=true;src.textContent='';return;}
  if(OB.taxAuto)$('pTax').value=String(r.pct);
  var f0=Math.round(r.federal),fi=Math.round(r.ss+r.medicare),s0=Math.round(r.state),stName=v.state==='VA'?'Virginia':(v.state==='NONE'?'':'State (rough)');
  bd.textContent='Federal '+money0(f0)+' + Social Security/Medicare '+money0(fi)+(v.state!=='NONE'?' + '+stName+' '+money0(s0):'')+' = '+money0(r.total)+' per paycheck, about '+r.pct+'% of '+fm(r.gross)+'.';
  tag.hidden=!OB.taxAuto;use.hidden=OB.taxAuto;use.textContent='Use the IRS estimate ('+r.pct+'%)';
  if(hint)hint.textContent=OB.taxAuto?'Filled in from the IRS tables. Change it if your pay stub says different.':'You set this yourself.';
  src.textContent='Estimate based on IRS '+TAX_UI_YEAR+' tables. It estimates what a paycheck withholds, not your final tax bill. Your pay stub is the final word.';
  var more=$('pTaxMore');if(more)more.textContent='Uses the IRS Pub. 15-T '+TAX_UI_YEAR+' percentage method (Form W-4 2020 or later), 6.2% Social Security and 1.45% Medicare'+(v.state==='VA'?', and Virginia’s published formula':v.state==='OTHER'?', and a flat '+v.otherPct+'% for your state (a rough guess)':'')+'. Your W-4, pre-tax deductions and credits can change it.';
}

function payTitle(who,mode){
  var you=who==='you',m=mode||OB.v['pm'+who]||cleanInp(data.income.inp&&data.income.inp[who]).mode,x=you?'your':'their';
  if(m==='before')return {t:you?'How much is your pay each payday before tax?':'How much is their pay each payday before tax?',s:'The amount on '+x+' paycheck before tax comes out. We take off the tax percent below to plan with what really reaches the bank.'};
  if(m==='hourly')return {t:you?'What do you earn per hour?':'What do they earn per hour?',s:'The hourly rate and the hours you work in a normal week. We work out what reaches the bank each payday.'};
  if(m==='varies')return {t:you?'What is your low take-home check?':'What is their low take-home check?',s:'Pick a lower week, in take-home pay, so the plan still holds up.'};
  return you?{t:'How much lands in your bank each payday?',s:'Look at your bank deposit, not your pay before taxes.'}:{t:'How much does their paycheck deposit?',s:'Their take-home pay, the amount that reaches the bank account.'};
}
function payAfterRender(who){
  var f=who==='you'?(chipVal('freq2')||data.income.freq):(chipVal('pf')||data.income.partnerFreq);
  var pick=chipVal('pm')||'deposit',rb=(chipVal('rb')||'before')==='before';
  $('pDepBox').hidden=pick!=='deposit';$('pVarBox').hidden=pick!=='varies';$('pBefBox').hidden=pick!=='before';$('pHrBox').hidden=pick!=='hourly';
  $('pTaxBox').hidden=!(pick==='before'||(pick==='hourly'&&rb));$('pNote').hidden=pick==='deposit';
  taxRefresh(who);var live=$('pLive');if(live)live.textContent=payLiveText(who);
  var tt=$('onbT')||$('sheetTitle'),ss=document.querySelector('#obBody .stsub'),pt=payTitle(who,pick);if(tt)tt.textContent=pt.t;if(ss)ss.textContent=pt.s;
}
function readPay(who){
  var you=who==='you',v=readPayVals(who),inc=data.income,ok=true,mode=v.mode;
  var f=you?(OB.mode==='sheet'?chipVal('freq2'):inc.freq):chipVal('pf');
  if(!f){var fid=you?'freq2':'pf';$('ch-'+fid+'-e').textContent='Pick how often '+(you?'you are':'they are')+' paid to continue';ok=false;}
  var who2=you?'your':'their';
  function need(id,msg,min){var p=pm(id,{required:true});if(!p.ok){setErr(id,p.err.indexOf('Type a number')===0?msg:p.err);ok=false;return null;}if(!(p.val>(min||0))){setErr(id,msg);ok=false;return null;}setErr(id,'');return p.val;}
  var amt=null,rate=null,hrs=null,tax=v.tax;
  var typ=null;
  if(mode==='deposit')amt=need('pDep','Add '+who2+' take-home pay to continue');
  else if(mode==='varies'){amt=need('pLow','Add a low check to continue');var tp0=pm('pTyp',{max:1e6});if(!tp0.ok){setErr('pTyp',tp0.err);ok=false;}else if(tp0.val!=null&&amt!=null&&tp0.val<amt){setErr('pTyp','A typical check is usually at least your low one. Fix it or leave it blank');ok=false;}else{setErr('pTyp','');typ=tp0.val;}}
  else if(mode==='before'){amt=need('pGross','Add '+who2+' pay before tax to continue');}
  else{rate=need('pRate','Add the hourly rate to continue');hrs=need('pHours','Add the hours you work in a week to continue');if(hrs!==null&&hrs>168){setErr('pHours','A week only has 168 hours. Type the hours in one week');ok=false;hrs=null;}}
  if(mode==='before'||(mode==='hourly'&&v.rateBefore)){
    var tp=pm('pTax',{max:90});if(!tp.ok){setErr('pTax',tp.err);ok=false;}else if(tp.val==null){setErr('pTax','');tax=20;}else{setErr('pTax','');tax=tp.val;}
  }
  if(!ok)return false;
  var inp={mode:mode,typ:typ,amount:mode==='hourly'?null:amt,tax:tax,rate:rate,hours:hrs,hoursUnit:'week',rateBefore:v.rateBefore,ot:v.ot,filing:v.filing,two:v.two,state:v.state,otherPct:v.otherPct,taxAuto:!!OB.taxAuto,netAuto:v.netAuto};
  var r=payCalc(inp,pyOf(f));
  if(!(r.net>0)){setErr(mode==='deposit'?'pDep':mode==='before'?'pGross':mode==='varies'?'pLow':'pRate','Add '+who2+' pay to continue');return false;}
  inc.inp=inc.inp||{};inc.inp[who]=cleanInp(inp);
  if(you){inc.youCheck=r.net;inc.freq=f;}else{inc.partnerCheck=r.net;inc.partnerFreq=f;inc.partnerOn=true;inc.partnerEst=mode!=='deposit';}
  OB.v.freq=inc.freq;refreshBills(data);return true;
}
/* ----- bills ----- */
function billRowsInit(){
  var rows=[],used={};
  data.bills.forEach(function(b){
    var c=null;for(var i=0;i<BILL_CHIPS.length;i++){if(BILL_CHIPS[i][1]===b.name&&!used[BILL_CHIPS[i][0]]){c=BILL_CHIPS[i];break;}}
    if(c)used[c[0]]=1;
    rows.push({key:c?c[0]:'other',name:b.name,custom:!c,raw:nf(b.entered!=null?b.entered:b.amount),freq:b.fq?'':(b.freq||'monthly'),open:!!b.fq,fq:!!b.fq,track:null,debtId:null});
  });
  data.debts.forEach(function(d){if(d.asBill){used.rent=1;rows.push({key:'rent',name:'Mortgage',custom:false,raw:nf(d.min),freq:'monthly',open:false,track:{bal:nf(d.balance),apr:nf(d.apr)},debtId:d.id});}});
  return rows;
}
function rowIcon(key){for(var i=0;i<BILL_CHIPS.length;i++)if(BILL_CHIPS[i][0]===key)return BILL_CHIPS[i][2];return 'more';}
function fq(f){for(var i=0;i<BILL_FREQS.length;i++)if(BILL_FREQS[i][0]===f)return BILL_FREQS[i];return BILL_FREQS[4];}
function billRowHtml(r,i){
  var q=fq(r.freq),ask=(r.freq===''),nm=r.custom?tf('bN'+i,'What is this bill?',r.name==='Other bill'||r.name==='Other'?'':r.name,{ph:'e.g. Gym, Pet food',max:60}):'<div class="bn" id="bNt'+i+'">'+icon(rowIcon(r.key))+'<span>'+esc(r.name)+'</span></div>';
  var h='<li class="brow" data-bi="'+i+'">'+nm+mf('bA'+i,(r.custom?'Amount':'<span class="sr">Amount for '+esc(r.name)+'</span><span aria-hidden="true">Amount</span>'),r.raw,{ph:'e.g. 120',suf:q[2]});
  h+='<div class="bconv small" id="bC'+i+'" aria-live="polite"></div>';
  h+='<div class="bm"><button type="button" class="lnk" data-bfreq="'+i+'" aria-expanded="'+r.open+'" aria-controls="bF'+i+'">How often? <b>'+(ask?'Pick one':q[1])+'</b></button>'+
     (r.key==='rent'?'<button type="button" class="lnk" data-btrack="'+i+'" aria-expanded="'+(!!r.track)+'">'+(r.track?'Don’t track the loan':'Mortgage? Track the loan too')+'</button>':'')+
     '<button type="button" class="lnk q" data-brm="'+i+'" aria-label="Remove '+esc(r.name||'this bill')+'">Remove</button></div>';
  h+='<div id="bF'+i+'"'+(r.open?'':' hidden')+'>'+(ask?'<p class="small fq-ask" role="note">We couldn’t tell how often you pay this one, so it is counted as monthly for now. Pick how often to fix that.</p>':'')+chipsHtml('bq'+i,BILL_FREQS.map(function(x){return [x[0],x[1]];}),r.freq,{label:'How often you pay this bill',cls:'sm'})+'<p class="small muted">“Every paycheck” follows your own pay schedule ('+FREQ_LABEL[data.income.freq]+'), not a partner’s.</p></div>';
  if(r.track)h+='<div class="btk"><p class="small muted">Optional. Shows the loan on your Accounts tab. It never changes your monthly plan.</p>'+mf('bTB'+i,'How much is left on the loan?',r.track.bal,{ph:'e.g. 210,000'})+mf('bTR'+i,'Interest rate (APR)',r.track.apr,{nopre:true,suf:'%',ph:'e.g. 6.5'})+'</div>';
  return h+'</li>';
}

function syncRows(){
  (OB.rows||[]).forEach(function(r,i){
    var a=$('bA'+i);if(a)r.raw=a.value;var n=$('bN'+i);if(n)r.name=n.value;
    if(r.track){var b=$('bTB'+i),p=$('bTR'+i);if(b)r.track.bal=b.value;if(p)r.track.apr=p.value;}
  });
}
function scrollClear(el){ /* keep the field clear of the live total bar and the buttons */
  var bd=$('obBody'),ft=document.querySelector('.onb-foot');if(!bd||!el)return;
  var r=el.getBoundingClientRect(),top=bd.getBoundingClientRect().top,f=ft?ft.getBoundingClientRect().top:window.innerHeight;
  var lb=$('liveBar');if(lb&&!lb.hidden&&ft)f=Math.min(f,lb.getBoundingClientRect().top);
  var over=r.bottom+28-f;if(over>0)bd.scrollTop+=over;
  r=el.getBoundingClientRect();if(r.top<top+8)bd.scrollTop-=(top+8-r.top);
}

function updConv(i){
  var r=OB.rows[i],el=$('bC'+i);if(!r||!el)return;
  var a=$('bA'+i),p=parseMoney(String(a?a.value:r.raw).replace(/^\s*\$\s*/,''),{}),q=fq(r.freq);
  if(r.freq===''||r.freq==='monthly'||!p.ok||!(p.val>0)){el.textContent='';return;}
  var py=pyOf(data.income.freq),mo=fm(billMonthly(p.val,r.freq,py));
  el.textContent=(r.freq==='paycheck'?fm(p.val)+' each of your '+py+' paychecks ('+FREQ_LABEL[data.income.freq]+') = '+mo+' a month':fm(p.val)+' '+q[3]+' = '+mo+' a month');
}
function readRows(){ /* lenient read for live totals */
  syncRows();var out=[];
  OB.rows.forEach(function(r,i){
    var p=parseMoney(String(r.raw||'').replace(/^\s*\$\s*/,''),{});var v=(p.ok&&p.val>0)?p.val:0;
    if(!v&&r.custom&&!String(r.name||'').trim())return;
    out.push({name:r.custom?(String(r.name||'').trim()||'Other bill'):r.name,val:v,freq:r.freq,track:r.track,debtId:r.debtId});
  });
  return out;
}
function readBills(){
  syncRows();var ok=true,py=pyOf(data.income.freq),out=[];
  OB.rows.forEach(function(r,i){
    var raw=String(r.raw||'').trim().replace(/^\$\s*/,''),nm=String(r.name||'').trim();
    if(r.custom&&raw===''&&nm==='')return;
    var p=parseMoney(raw,{required:true});
    var label=r.custom?(nm||'this bill'):r.name;
    if(!p.ok){setErr('bA'+i,p.err.indexOf('Type a number')===0?'Add the amount for '+label+', or tap Remove':p.err);ok=false;return;}
    setErr('bA'+i,'');
    if(r.freq===''){var fe=$('ch-bq'+i+'-e');if(fe)fe.textContent='Pick how often you pay '+label+' (weekly, monthly, yearly…)';OB.rows[i].open=true;ok=false;return;}
    var track=null;
    if(r.track){var b=parseMoney(String(r.track.bal||'').replace(/^\s*\$\s*/,''),{}),a=parseMoney(r.track.apr,{max:99.99});
      if(!b.ok){setErr('bTB'+i,b.err);ok=false;}else setErr('bTB'+i,'');
      if(!a.ok){setErr('bTR'+i,a.err);ok=false;}else setErr('bTR'+i,'');
      if(b.ok&&a.ok)track={bal:b.val,apr:a.val};}
    out.push({name:r.custom?(nm||'Other bill').slice(0,60):r.name,entered:p.val,freq:r.freq,amount:billMonthly(p.val,r.freq,py),track:track,debtId:r.debtId,hasTrack:!!r.track});
  });
  return ok?out:null;
}
function writeBills(list){
  if(OB.step==='billOne'){
    var i=OB.bi;if(list.length)data.bills[i]={name:list[0].name,amount:list[0].amount,freq:list[0].freq,entered:list[0].entered};else data.bills.splice(i,1);return;
  }
  data.bills=list.filter(function(x){return !x.hasTrack;}).map(function(x){return {name:x.name,amount:x.amount,freq:x.freq,entered:x.entered};});
  var keep={};
  list.filter(function(x){return x.hasTrack;}).forEach(function(x){
    var d=x.debtId?debtById(x.debtId):null;
    if(!d){d=newDebtObj();d.kind='mortgage';d.dueDay=1;d.est={due:1};data.debts.push(d);}
    d.kind='mortgage';d.name='Mortgage';d.asBill=true;d.min=x.amount;d.balance=x.track?x.track.bal:null;d.apr=x.track?x.track.apr:null;d.start=(d.balance!=null&&(d.start==null||d.start<d.balance))?d.balance:d.start;keep[d.id]=1;
  });
  data.debts=data.debts.filter(function(d){return !d.asBill||keep[d.id];});
}
/* ----- debts, one card at a time ----- */
function aprHint(ty){
  if(ty==='medical')return 'Medical bills and collections usually have no interest. Leave this blank (or type 0) and we count it as 0%.';
  if(ty==='card')return 'On your statement or app, often called Purchase '+gl('apr','APR')+'. Don’t know? Leave it blank and we’ll guess 24% (marked Estimate).';
  return 'On your statement or app, often called Interest rate or '+gl('apr','APR')+'. Don’t know? Leave it blank and we’ll guess 10% (marked Estimate).';
}
function minHint(ty){
  if(ty==='pay4')return 'Pay-in-4 plans like Affirm, Klarna or Afterpay have no interest. Use your payment times how many you make a month.';
  return 'Called Minimum payment due. What is a '+gl('minimum','minimum')+'? Not sure? Leave it blank and we’ll estimate it from your balance, tagged Estimate until you check it against a statement.';
}
function promoLine(d){
  if(d.tag!=='promo'||!d.promoEnd)return '';
  var n=daysUntil(d.promoEnd);if(n===null)return '';
  return n<=60?'0% promo ends in '+plural(Math.max(0,n),'day'):'0% promo until '+dShortY(parseISO(d.promoEnd));
}
function ensureStarterBills(){var m=cashflow().you;if(!(m>0))return;if(!data.bills.length||data.bills.every(function(b){return b.est;}))data.bills=starterBills(m);}
function userDebts(){return data.debts.filter(function(d){return !d.asBill;});}
function debtName(label){var n=1;data.debts.forEach(function(d){if(d.name.indexOf(label+' ')===0)n++;});return label+' '+n;}


/* ----- pace ----- */
function paceBody(){
  compute();
  var allIn=allInInfo(),mp=moneyParams(cashflow()),hasX=data.income.rent>0;
  var opts=[['24','Steady','24 months'],['12','Balanced','12 months'],['6','Fast','6 months'],['auto','All in','all your spare money → debt, '+(allIn.date?dMYs(allIn.date):'as fast as it goes')]];
  if(!OB.pace)OB.pace='auto';
  return opts.map(function(o){
    var pay,f,use;
    if(o[0]==='auto'){pay=allIn.pay;f=allIn.fit;use=100;}
    else{var sc=C.sc[o[0]];pay=sc.payment;f=fitFor(pay);use=snapSliders(targetFor(o[0]),mp).rentPct;}
    return '<button type="button" class="opt" data-pace="'+o[0]+'" aria-pressed="'+(OB.pace===o[0])+'"><b>'+o[1]+'</b> <span class="muted">· '+esc(o[2])+'</span>'+(o[0]==='auto'?' <span class="chip ok">Recommended</span>':'')+'<br><span class="num" style="font-weight:800;font-size:20px">'+money0(Math.ceil(pay))+'/mo</span> <span class="chip '+(f.k==='ok'?'ok':f.k==='est'?'est':'bad')+'">'+esc(f.txt)+'</span>'+(hasX?'<br><span class="small muted">uses '+Math.round(use)+'% of your extra income</span>':'')+'</button>';}).join('');
}
var PACE_NAME={'24':'Steady (24 months)','12':'Balanced (12 months)','6':'Fast (6 months)','auto':'All in (recommended)'};
/* ----- review ----- */
function billsTotalNow(){var py=pyOf(data.income.freq),t=0;data.bills.forEach(function(b){t+=b.amount||0;});data.debts.forEach(function(d){if(d.asBill)t+=d.min||0;});return t;}
function reviewBody(){
  var inc=data.income,c=cashflow(),ud=userDebts(),tot=0;ud.forEach(function(d){tot+=d.balance||0;});
  var inp=cleanInp(inc.inp&&inc.inp.you);
  function row(lab,val,grp,sub){return '<li class="rv"><div class="rv-t"><div class="small muted">'+lab+'</div><div class="rv-v">'+val+'</div>'+(sub?'<div class="small muted">'+sub+'</div>':'')+'</div><button type="button" class="lnk" data-chg="'+grp+'" aria-label="Change '+lab.toLowerCase()+'">Change</button></li>';}
  var h='<ul class="rvl">';
  h+=row('How often you’re paid',FREQ_LABEL[inc.freq].replace(/^./,function(x){return x.toUpperCase();}),'pay');
  h+=row('Take-home pay',money0(inc.youCheck)+' each payday','pay','About '+money0(c.you)+' a month'+(inp.mode==='varies'?' · planning with your low check'+(inp.typ?' (typical '+money0(inp.typ)+')':''):(inp.mode!=='deposit'?' · estimate from '+(inp.mode==='hourly'?'your hourly rate':'your pay before tax'):'')));
  h+=row('Next payday',esc(dShortY(parseISO(data.settings.payAnchor)||today)),'payday');
  if(!qv())h+=row('Someone else’s pay',inc.partnerOn?money0(inc.partnerCheck)+' '+FREQ_LABEL[inc.partnerFreq]:'No','partner',inc.partnerOn?('About '+money0(c.partner)+' a month'+(c.wb>0?'. They keep '+money0(c.wb)+' a month.':'')):'');
  if(!qv())h+=row('Other money coming in',inc.extraOn&&inc.rent>0?esc(inc.extraName)+', '+money0(inc.rent)+' a month':'No','extra',inc.extraOn&&inc.rent>0?(inc.setAsidePct>0?Math.round(inc.setAsidePct*10)/10+'% held back for tax ('+money0(c.setAside)+')':'No tax held back'):'');
  var bEst=data.bills.length&&data.bills.every(function(b){return b.est;});
  if(qv()&&bEst){var bt=0;data.bills.forEach(function(b){bt+=b.amount;});h+=row('Bills','about '+(typeof billsAbout==='function'?billsAbout(bt):money0(bt))+' a month '+EST,'billsQ','Typical starter amounts for your pay, not your real bills. Nudge them, or tap Change to type your own.')+'<li class="rvstep"><span class="small muted">Nudge bills</span><button type="button" class="btn" data-bstep="-100" aria-label="Lower bills by $100">− $100</button><button type="button" class="btn" data-bstep="100" aria-label="Raise bills by $100">+ $100</button></li>';}
  else h+=row('Bills',data.bills.length+(data.debts.some(function(d){return d.asBill;})?1:0)+' bill'+((data.bills.length+(data.debts.some(function(d){return d.asBill;})?1:0))===1?'':'s')+', '+money0(c.bills+c.mort)+' a month',qv()?'billsQ':'bills');
  h+=row('Debts',ud.length?ud.length+' debt'+(ud.length===1?'':'s')+', '+money0(tot)+' owed':'None yet','debts',ud.map(function(d){return esc(d.name);}).join(', '));
  if(!qv()||c.cushion>0)h+=row('Safety cushion',c.cushion>0?money0(c.cushion)+' a month kept aside':'None','cushion');
  h+=row('Payoff pace',esc(PACE_NAME[OB.pace||'auto']),'pace');
  return h+'</ul><div class="livebar'+(isShort(c)?' neg':'')+'" id="rvBar">'+barHtml(c)+'</div>'+(isShort(c)?negSteps(true):'')+'<p class="note">You can change any of this later from the Accounts tab.</p>'+(qv()?'<div class="upgbox"><b>Want more detail?</b><p class="small muted">Quick start fills your bills with typical amounts (tagged Estimate) and skips other income. Add a partner’s pay, other income, or bill-by-bill detail whenever you like. Nothing you entered is lost.</p><button type="button" class="btn" id="rvUpg">Switch to detailed setup</button></div>':'');
}
/* ----- step table ----- */
var STEP={
  freq:{t:function(){return 'How often do you get paid?';},s:function(){return 'Pick the one that matches your paycheck. We turn every amount into a monthly number so your bills and pay line up.';},
    b:function(){var inc=data.income,sel=OB.v.freq||(inc.youCheck>0||data.settings.onboarded?inc.freq:'');return chipsHtml('freq',FREQ_OPTS.map(function(o){return [o[0],o[1]];}),sel,{label:'How often you are paid'});},
    r:function(){var v=chipVal('freq');if(!v){$('ch-freq-e').textContent='Pick how often you get paid to continue';return false;}data.income.freq=v;OB.v.freq=v;refreshBills(data);return true;}},
  pay:{t:function(){return payTitle('you').t;},s:function(){return payTitle('you').s;},
    b:function(){return payBody('you');},w:function(){payAfterRender('you');},r:function(){var ok=readPay('you');if(ok&&qv()&&OB.mode==='wizard')ensureStarterBills();return ok;}},
  payday:{t:function(){return 'When is your next payday?';},s:function(){return 'We repeat it on your pay schedule, so Today can show what is due before each paycheck.';},
    b:function(){return fld('s_pd','Next payday',data.settings.payAnchor,{type:'date'})+'<div class="small muted hint">Pick the day your next paycheck arrives. A guess is fine, you can change it later.</div>';},
    r:function(){var d=parseISO($('s_pd').value);if(!d){setErr('s_pd','Pick the day of your next payday to continue');return false;}setErr('s_pd','');if(iso(d)!==data.settings.payAnchor)data.settings.payEst=false;data.settings.payAnchor=iso(d);data.settings.payEst=false;return true;}},
  partner:{t:function(){return 'Does anyone else’s pay go into the same bills?';},s:function(){return 'For example a partner or spouse. Choose No if it is just you.';},
    b:function(){return chipsHtml('pOn',[['yes','Yes'],['no','No']],data.income.partnerOn?'yes':'no',{label:'Does anyone else add pay'});},
    r:function(){var v=chipVal('pOn');if(!v){$('ch-pOn-e').textContent='Pick Yes or No to continue';return false;}data.income.partnerOn=v==='yes';return true;}},
  partnerPay:{t:function(){return payTitle('partner').t;},s:function(){return payTitle('partner').s;},
    b:function(){return payBody('partner');},w:function(){payAfterRender('partner');},r:function(){var z=pm('pDep',{});if((chipVal('pm')||'deposit')==='deposit'&&z.ok&&z.val===0&&$('pDep').value.trim()!==''){var i=data.income;i.partnerOn=false;i.partnerCheck=0;data.partnerBudget=[];return true;}return readPay('partner');}},
  partnerKeeps:{t:function(){return 'Does your partner keep some of their pay for themselves?';},s:function(){return 'How much a month? Leave it blank if they don’t.';},
    b:function(){var k=0;data.partnerBudget.forEach(function(x){k+=x.amount;});return mf('pk','Kept each month',nf(k),{ph:'e.g. 400',suf:'/month',hint:'We take it out so your plan doesn’t count money that isn’t available for bills or debt.'});},
    r:function(){var p=pm('pk',{max:1e6});if(!p.ok){setErr('pk',p.err);return false;}setErr('pk','');data.partnerBudget=p.val>0?[{name:'Kept by partner',amount:p.val}]:[];return true;}},
  extra:{t:function(){return 'Any other money coming in?';},s:function(){return 'Like rent from a tenant, side work, or child support. Not your regular paycheck.';},
    b:function(){return chipsHtml('xOn',[['yes','Yes'],['no','No']],data.income.extraOn?'yes':'no',{label:'Other money coming in'});},
    r:function(){var v=chipVal('xOn');if(!v){$('ch-xOn-e').textContent='Pick Yes or No to continue';return false;}var inc=data.income;inc.extraOn=v==='yes';if(!inc.extraOn){inc.rent=0;inc.setAsidePct=0;inc.rentEst=false;}return true;}},
  extraAmt:{t:function(){return 'What is the other money, and how much a month?';},s:function(){return 'Your best guess is fine. If it varies, use a typical month.';},
    b:function(){var inc=data.income,nm=inc.extraName,sel=EXTRA_NAMES.indexOf(nm)>=0&&nm!=='Other'?nm:(nm&&nm!=='Extra income'?'Other':'');
      return '<div class="lbl" style="margin-top:16px">What do you call it?</div>'+chipsHtml('xn',EXTRA_NAMES.map(function(n){return [n,n];}),OB.v.xn||sel,{label:'Name of the other money',cls:'sm'})+
      '<div id="xnBox"'+((OB.v.xn||sel)==='Other'?'':' hidden')+'>'+tf('xnT','Name it',(sel==='Other'&&nm!=='Other')?nm:'',{ph:'e.g. Dividends',max:40})+'</div>'+
      mf('xa','About how much a month, before tax?',nf(inc.rent),{ph:'e.g. 600',suf:'/month',hint:'We ask so you can see how much extra you could put toward debt.'});},
    w:function(){},
    r:function(){var n=chipVal('xn'),inc=data.income,ok=true;var p=pm('xa',{required:true,max:1e6});
      if(p.ok&&p.val===0&&$('xa').value.trim()!==''){inc.extraOn=false;inc.rent=0;inc.setAsidePct=0;inc.rentEst=false;OB.v.xn=n;setErr('xa','');return true;}
      if(!p.ok){setErr('xa',p.err.indexOf('Type a number')===0?'Add about how much comes in each month to continue':p.err);ok=false;}else if(!(p.val>0)){setErr('xa','Add about how much comes in each month to continue');ok=false;}else setErr('xa','');
      if(!ok)return false;
      var name=n==='Other'||!n?($('xnT')?$('xnT').value.trim():''):n;inc.extraName=(name||(n==='Other'?'Other income':'Extra income')).slice(0,40);inc.rent=p.val;OB.v.xn=n;return true;}},
  extraTax:{t:function(){return 'Do you owe tax on it?';},s:function(){return 'If you’re not sure, choose No. You can add it later.';},
    b:function(){var inc=data.income,sel=inc.setAsidePct>0?'yes':(OB.v.taxNo||data.settings.onboarded?'no':'');
      return chipsHtml('tax',[['yes','Yes'],['no','No']],sel,{label:'Do you owe tax on it'})+'<div id="xtBox"'+(sel==='yes'?'':' hidden')+'>'+mf('xt','About what percent?',nf(inc.setAsidePct>0?inc.setAsidePct:18),{nopre:true,suf:'%',ph:'e.g. 18',hint:'We hold this back (a '+gl('setaside','set-aside')+') so tax time doesn’t hurt. 18 is a common guess; use what you really owe.'})+'</div>';},
    w:function(){},
    r:function(){var v=chipVal('tax'),inc=data.income;if(!v){$('ch-tax-e').textContent='Pick Yes or No to continue';return false;}
      if(v==='no'){inc.setAsidePct=0;inc.rentEst=false;OB.v.taxNo=true;return true;}
      var p=pm('xt',{required:true,max:100});if(!p.ok){setErr('xt',p.err.indexOf('Type a number')===0?'Add a percent, like 18, to continue':p.err);return false;}if(!(p.val>0)){setErr('xt','Add a percent above 0, like 18, or choose No');return false;}setErr('xt','');
      inc.setAsidePct=p.val;inc.rentEst=true;return true;}},
  bills:{t:function(){return 'What bills do you pay?';},s:function(){return 'Tap each one, then type what you pay. Pick how often if it isn’t monthly and we do the math. Leave out card and loan payments, those come next.';},
    b:billsBody,w:function(){drawRows();},r:function(){var l=readBills();if(!l)return false;writeBills(l);OB.rows=null;return true;}},
  billOne:{t:function(){return OB.rows&&OB.rows[0]?'Change '+OB.rows[0].name:'Change this bill';},s:function(){return 'Update the amount or how often you pay it.';},
    b:billsBody,w:function(){drawRows();},r:function(){var l=readBills();if(!l)return false;writeBills(l);OB.rows=null;return true;}},
  debts:{t:function(){return debtMode()==='form'?(userDebts().length?'Add another debt':'What do you owe?'):'Your debts';},
    s:function(){return debtMode()==='form'?'One card or loan at a time. Not sure of a number? Leave it blank and we mark it as an estimate.':'Add every card or loan you want to pay off. A mortgage or other fixed bill belongs under Bills.';},
    b:debtsBody,r:function(){if(debtMode()==='form'){var ok=saveDebtForm();if(!ok)return false;OB.stay=true;return true;}
      if(!hasPlan()){$('dErr').textContent='Add at least one credit card or loan so we can build your plan, or tap Skip setup.';return false;}return true;}},
  billsTotal:{t:function(){return 'About how much do your bills add up to each month?';},s:function(){return 'Rent, utilities, phone, insurance, groceries, all of it in one number. Leave out card and loan payments, those come next. A rough total is fine, and you can break it down later.';},
    b:function(){var t=billsTotalNow();return mf('bt','All bills, per month',t>0?nf(Math.round(t*100)/100):'',{ph:'e.g. 2200',suf:'/month',hint:'Tip: look at last month’s bank statement and add up what left your account, apart from card and loan payments.'});},
    r:function(){var p=pm('bt',{required:true,max:1e6});if(!p.ok){setErr('bt',p.err.indexOf('Type a number')===0?'Add about what your bills come to, or 0 if none':p.err);return false;}setErr('bt','');
      var cur=billsTotalNow();if(data.bills.length&&Math.abs(cur-p.val)<0.005)return true;
      data.bills=p.val>0?[{name:QUICK_BILL,amount:p.val,freq:'monthly',entered:p.val,est:0}]:[];data.debts=data.debts.filter(function(x){return !x.asBill;});return true;}},
  cushion:{t:function(){return 'Want a safety cushion?';},s:function(){return 'Stay afloat first: a '+gl('cushion','safety cushion')+' is money we keep out of your debt plan every month, so a surprise bill doesn’t knock you off track. Extra payments only come from what’s left above it. Skip it if you’d rather not.';},
    b:function(){return mf('cu','Kept aside each month',nf(data.settings.cushion),{ph:'e.g. 100',suf:'/month',hint:'Leave it blank for none. You can change it any time from Money.'})+chipsHtml('cuq',[['0','None'],['100','$100'],['250','$250'],['500','$500']],'',{label:'Quick amounts',cls:'sm'});},
    w:function(){document.querySelectorAll('[data-chip="cuq"]').forEach(function(b){b.addEventListener('click',function(){var el=$('cu');el.value=b.dataset.val==='0'?'':b.dataset.val;el.dispatchEvent(new Event('input',{bubbles:true}));setChip('cuq',b.dataset.val);});});},
    r:function(){var p=pm('cu',{max:100000});if(!p.ok){setErr('cu',p.err);return false;}setErr('cu','');data.settings.cushion=p.val||0;return true;}},
  pace:{t:function(){return 'Pick a pace';},s:function(){return 'How fast you want to pay it off. You can change it any time on the Plan tab.';},b:paceBody,r:function(){return true;}},
  review:{t:function(){return 'Check your answers';},s:function(){return 'Tap Change on anything that looks off. Everything else stays as it is. You can change any of this later.';},b:reviewBody,r:function(){return true;}},
  ot:{t:function(){return 'Overtime pay (optional)';},s:function(){return 'Powers the overtime slider on the Plan tab.';},
    b:function(){return mf('otr','Your after-tax pay for one extra hour',nf(data.settings.otRate),{ph:'e.g. 30',suf:'/hour',hint:'Use what you really take home per extra hour. Leave it blank if you don’t work extra hours.'});},
    r:function(){var p=pm('otr',{max:1000});if(!p.ok){setErr('otr',p.err);return false;}setErr('otr','');data.settings.otRate=p.val||0;return true;}}
};
/* ----- rendering: wizard (full screen) and sheet (Money tab) ----- */
function stepIndex(){var s=curSeq();return s.indexOf(OB.step);}


function wireFlow(root){
  $('flowForm').onsubmit=function(e){e.preventDefault();flowNext();};
  $('obBack').onclick=flowBack;
  if($('obSkip'))$('obSkip').onclick=function(){obFinish(true);};
  if($('obCancel'))$('obCancel').onclick=sheetCancel;
  if($('sheetX'))$('sheetX').onclick=sheetCancel;
}
function flowBack(){
  var seq=curSeq(),i=seq.indexOf(OB.step);
  if(OB.step==='debts'&&OB.dAdd&&userDebts().length){OB.dAdd=false;renderStep();return;}
  if(i>0){OB.step=seq[i-1];OB.rows=null;renderStep();return;}
  if(OB.mode==='wizard'&&OB.grp){OB.grp=null;OB.step='review';OB.rows=null;renderStep();return;}
  if(OB.mode==='wizard'&&OB.step==='freq'){OB.step=0;renderOnb();}
}
function flowNext(){
  var id=OB.step,S=STEP[id];
  if(id==='review')return finishWizard();
  if(!S.r())return;
  save();
  if(OB.stay){OB.stay=false;renderStep();return;}
  var base=baseSeq(),seq=base.filter(function(x){return x===id||stepActive(x);}),i=seq.indexOf(id);
  /* "extra" answered No / "partner" answered No: later steps drop out of the sequence */
  if(i<seq.length-1){OB.step=seq[i+1];OB.rows=null;renderStep();return;}
  if(OB.mode==='sheet'){sheetDone();return;}
  if(OB.grp){OB.grp=null;OB.step='review';OB.rows=null;renderStep();return;}
  OB.step='review';renderStep();
}

function openOnboarding(step){
  var d=$('onb');
  if(!d.open||typeof OB.step!=='string'&&OB.mode!=='wizard')OB=obNew(0);
  if(!step){OB=obNew(0);OB.step=0;renderOnb();}
  else{OB=obNew(step);OB.mode='wizard';if(step==='review')OB.pace=OB.pace||'auto';renderStep();}
  if(!d.open)d.showModal();
  var t=$('onbT');if(t){t.setAttribute('tabindex','-1');t.focus({preventScroll:true});}
}

/* ----- sheets from the Money tab ----- */
function openEdit(spec){
  var g=spec,bi=null;
  if(spec.indexOf('bill:')===0){g='billOne';bi=+spec.slice(5);if(!data.bills[bi])return;}
  var seq=(GROUPS[g]||[]).filter(stepActive);if(!seq.length)return;
  OB=obNew(seq[0]);OB.mode='sheet';OB.grp=g;OB.bi=bi;OB.snap=JSON.stringify(data);OB.open=true;
  if(g==='billOne'){OB.rows=[billRowsInit()[bi]];}
  var d=$('sheet');renderStep();if(!d.open)d.showModal();d.scrollTop=0;
}
function sheetDone(){
  var c=OB.mode==='sheet';OB.open=false;var d=$('sheet');d.close();d.className='';
  var st=data.settings;if(st.scenario!=='auto')snapToScenario(st.scenario);
  commit('Saved');
}
function sheetCancel(){$('sheet').close();}
$('sheet').addEventListener('close',function(){
  if(OB&&OB.open&&OB.mode==='sheet'){
    OB.open=false;
    if(OB.snap&&JSON.stringify(data)!==OB.snap){try{data=normalize(JSON.parse(OB.snap));save();renderAll();}catch(e){}}
  }
  this.className='';
});
$('onb').addEventListener('close',function(){this.innerHTML='';});

function gapOf(c){return minsTotal()-Math.round(c.avail*100)/100;}
/* one shared rounding: every shown 'left' is Math.round(avail), and the shortfall is minimums minus that same rounded number */
function availR(c){return Math.round(c.avail);}
function shortAmt(c,mins){return Math.max(1,(mins===undefined?minsTotal():mins)-availR(c));}
function isShort(c){return gapOf(c)>0.005&&(c.income>0||c.avail<0);}
function minsTotal(){var m=0;try{m=Math.ceil(firstMonthDue(simInput()));}catch(e){m=0;}return m;}
function shortHeadline(c){
  var g=shortAmt(c);
  return '<div class="lb-row"><b class="lb-l" id="lbH">You’re '+money0(g)+' short even at minimums</b></div>';
}
function shortWarnHtml(){
  var c=C.cash;if(!c||!hasPlan()||!isShort(c))return '';
  var g=shortAmt(c);
  return '<div class="warnbox" id="shortWarn" role="note"><b>You’re '+money0(g)+' short even at minimums.</b> '+(c.avail<0?'Your bills are more than your pay.':'After bills you have '+money0(availR(c))+' left, but your minimums are '+money0(minsTotal())+'.')+' <button type="button" class="lnk" data-go="money">See what to change</button></div>';
}
function negSteps(inReview){
  var c=cashflow(),mins=minsTotal(),short=shortAmt(c,mins),over=Math.max(0,-availR(c));
  var qk=qv();
  var cand=data.bills.map(function(b,i){return {b:b,i:i};}),flex=cand.filter(function(x){return !/rent|mortgage|health|insurance|child/i.test(x.b.name);});
  var pool=flex.length?flex:cand;pool.sort(function(a,b){return b.b.amount-a.b.amount;});
  var top=pool[0],single=data.bills.length===1&&data.bills[0].name===QUICK_BILL;
  var billBtn=inReview?'<button type="button" class="lnk" data-chg="'+(qk?'billsQ':'bills')+'">Review my bills</button>':'<button type="button" class="lnk" data-edit="'+(top&&!single?'bill:'+top.i:'bills')+'">'+(top&&!single?'Change '+esc(top.b.name):'Review my bills')+'</button>';
  var amt=function(x){return money0(Math.min(x.b.amount,short));};
  var li1='<li><span>'+(top&&!single?(flex.length?'<b>Trim '+esc(top.b.name)+' first</b> ('+money0(top.b.amount)+' a month). It is your biggest bill that can flex. Even '+amt(top)+' less a month '+(top.b.amount>=short?'closes the gap.':'helps.'):'<b>Your biggest bill is '+esc(top.b.name)+'</b> ('+money0(top.b.amount)+' a month). If any of it can be lowered, even '+amt(top)+' less a month '+(top.b.amount>=short?'closes the gap.':'helps.')):'<b>Look at your biggest bills first.</b> Anything you can lower, pause or cancel?')+'</span>'+billBtn+'</li>';
  var li2;
  if(c.cushion>0)li2='<li><span><b>Lower your safety cushion</b> (now '+money0(c.cushion)+' a month). Setting it to '+(c.cushion>=short?'$0':money0(Math.max(0,c.cushion-short)))+' '+(c.cushion>=short?'closes the gap':'narrows it')+'. Bring it back once the month is positive.</span><button type="button" class="lnk" data-'+(inReview?'chg':'edit')+'="cushion">Change cushion</button></li>';
  else li2='<li><span><b>Check your pay</b> and anything held back, in case a number is off. You have no safety cushion set, so that is not the cause.</span><button type="button" class="lnk" data-'+(inReview?'chg':'edit')+'="pay">Check my pay</button></li>';
  var li3=inReview||!hasPlan()?'':'<li><span><b>See what a short month does to your date</b> and how to catch up, with minimums always paid.</span><button type="button" class="lnk" data-rough="spend">Plan a rough month</button></li>';
  return '<div class="negbox" role="note" id="negBox"><b>You’re '+money0(short)+' short even at minimums.</b><p class="small">'+(c.avail<0?'Your bills run '+money0(over)+' over your pay each month'+(c.cushion>0?' (your safety cushion is part of that)':'')+', before any debt payment'+(mins>0?', and the minimums ('+money0(mins)+') come on top of that':'')+'.':'After your bills you have '+money0(availR(c))+' left each month, but your minimums add up to '+money0(mins)+'.')+' Paying only the minimums does not close it. Every minimum still needs to be paid, so the fix is more money in or less going out.</p><ol>'+li1+li2+li3+'</ol></div>';
}
function promoWarnHtml(){
  var out=[];data.debts.forEach(function(d){if(d.tag==='promo'&&d.promoEnd&&d.balance>0.005){var n=daysUntil(d.promoEnd);if(n!==null&&n>=0&&n<=60)out.push('<b>'+esc(d.name)+'</b>: the 0% promo ends '+(n===0?'today':'in '+plural(n,'day'))+'. After that the rate is '+(d.afterApr!=null?d.afterApr+'%':'about 25% (a typical rate)')+', so try to pay it off first.');}});
  return out.length?'<div class="warnbox" role="note">'+out.join('<br>')+'</div>':'';
}
function showUndo(msg,fn){
  var box=$('uBox');if(!box)return;OB.undoFn=fn;clearTimeout(OB.undoT);
  box.innerHTML='<div class="undo"><span>'+esc(msg)+'</span><button type="button" class="lnk" data-undo="1">Undo</button></div>';
  OB.undoT=setTimeout(function(){OB.undoFn=null;var b=$('uBox');if(b)b.innerHTML='';},8000);
}
/* ----- events inside the steps ----- */
function flowRoot(e){var t=e.target;return t&&t.closest&&t.closest('#obBody')&&typeof OB.step==='string';}
function startUpgrade(){ /* quick -> detailed: keeps every number, walks the rest of the detailed flow */
  var d=$('onb');try{$('sheet').close();}catch(e){}
  OB=obNew('payday');OB.mode='wizard';OB.upg=true;OB.pace=OB.pace||'auto';renderStep();if(!d.open)d.showModal();
}
document.addEventListener('change',function(e){
  if(!flowRoot(e)||!e.target)return;var tid=e.target.id;
  if(tid==='pRate'||tid==='pHours'||tid==='pGross'||tid==='pOth'||tid==='pTax'){if(OB.step==='pay'||OB.step==='partnerPay')taxReveal();return;}
  if(tid!=='pTJ')return;
  var id=OB.step;if(id==='pay'||id==='partnerPay'){payAfterRender(id==='pay'?'you':'partner');taxReveal();}updateBar();
});
document.addEventListener('click',function(e){
  if(e.target&&e.target.id==='pTaxUse'&&flowRoot(e)){OB.taxAuto=true;var pw=OB.step==='pay'?'you':'partner';payAfterRender(pw);updateBar();return;}
  if(e.target&&e.target.id==='rvUpg'){startUpgrade();return;}
  if(!flowRoot(e))return;
  var t=e.target.closest('[data-undo],[data-chip],[data-bchip],[data-bfreq],[data-brm],[data-btrack],[data-drm],[data-dadd],[data-dcancel],[data-chg],[data-pace]');if(!t)return;
  var id=OB.step;
  if(t.dataset.undo){var f=OB.undoFn;OB.undoFn=null;clearTimeout(OB.undoT);if(f)f();return;}
  if(t.dataset.chip){
    var nm=t.dataset.chip,v=t.dataset.val;setChip(nm,v);var er=$('ch-'+nm+'-e');if(er)er.textContent='';
    if(nm==='tax'&&$('xtBox'))$('xtBox').hidden=v!=='yes';
    if(nm==='xn'&&$('xnBox'))$('xnBox').hidden=v!=='Other';
    if(nm==='dk'){OB.dk=v;var lab=DEBT_TYPES.filter(function(x){return x[0]===v;})[0][1];if(!OB.nameTouched){$('odName').value=debtName(lab);}
      $('odPromoBox').hidden=v!=='promo';$('odAprBox').hidden=(v==='promo'||v==='pay4');
      var h=$('odApr-h');if(h)h.textContent=aprHint(v);var h2=$('odMin-h');if(h2)h2.textContent=minHint(v);
      var l2=$('odBal-l');if(l2)l2.textContent=v==='pay4'?'How much do you still owe?':'How much do you owe right now?';
      var l3=$('odMin-l');if(l3)l3.textContent=v==='pay4'?'About how much do you pay each month?':'Smallest payment they ask for each month';
      var ap=$('odApr');if(ap)ap.placeholder=v==='medical'?'e.g. 0':'e.g. 22.9';}
    if(nm==='pm'||nm==='rb'||nm==='freq2'||nm==='pf'||nm==='fst'||nm==='sst'||nm==='otq'){OB.v['pm'+(id==='pay'?'you':'partner')]=chipVal('pm');payAfterRender(id==='pay'?'you':'partner');if(nm==='fst'||nm==='sst'||nm==='otq'||nm==='rb')taxReveal();}
    if(nm.indexOf('bq')===0){var i=+nm.slice(2);syncRows();OB.rows[i].freq=v;OB.rows[i].open=false;drawRows('bA'+i);}
    updateBar();
  }else if(t.dataset.bchip){
    syncRows();var key=t.dataset.bchip;
    if(key==='other'){OB.rows.push({key:'other',name:'',custom:true,raw:'',freq:'monthly',open:false,track:null,debtId:null});drawRows('bN'+(OB.rows.length-1));return;}
    var ex=-1;OB.rows.forEach(function(r,i){if(r.key===key&&!r.custom&&ex<0)ex=i;});
    if(ex>=0){var el=$('bA'+ex);if(el){el.focus({preventScroll:true});scrollClear(el);}return;}
    var c=BILL_CHIPS.filter(function(x){return x[0]===key;})[0];
    OB.rows.push({key:key,name:c[1],custom:false,raw:'',freq:'monthly',open:false,track:null,debtId:null});drawRows('bA'+(OB.rows.length-1));
  }else if(t.dataset.bfreq!==undefined){syncRows();var j=+t.dataset.bfreq;OB.rows[j].open=!OB.rows[j].open;drawRows('');var b=document.querySelector('[data-bfreq="'+j+'"]');if(b)b.focus();}
  else if(t.dataset.brm!==undefined){syncRows();var k=+t.dataset.brm,gone=OB.rows.splice(k,1)[0];drawRows('');
    showUndo('Removed '+(gone.name||'this bill'),function(){syncRows();OB.rows.splice(Math.min(k,OB.rows.length),0,gone);drawRows('bA'+Math.min(k,OB.rows.length-1));});}
  else if(t.dataset.btrack!==undefined){syncRows();var m=+t.dataset.btrack,r=OB.rows[m];r.track=r.track?null:{bal:'',apr:''};drawRows(r.track?'bTB'+m:'');}
  else if(t.dataset.drm){var dix=-1,dd0=null;data.debts.forEach(function(x,i){if(x.id===t.dataset.drm){dix=i;dd0=x;}});data.debts=data.debts.filter(function(x){return x.id!==t.dataset.drm;});save();OB.dAdd=false;renderStep();if(dd0)showUndo('Removed '+dd0.name,function(){data.debts.splice(Math.min(dix,data.debts.length),0,dd0);save();renderStep();});}
  else if(t.dataset.dadd){OB.dAdd=true;OB.nd=null;renderStep();}
  else if(t.dataset.dcancel){OB.dAdd=false;OB.nd=null;renderStep();}
  else if(t.dataset.chg){OB.grp=t.dataset.chg;OB.step=GROUPS[OB.grp].filter(stepActive)[0];OB.rows=null;renderStep();}
  else if(t.dataset.pace){OB.pace=t.dataset.pace;document.querySelectorAll('#obBody .opt').forEach(function(b){b.setAttribute('aria-pressed',String(b.dataset.pace===OB.pace));});}
});
document.addEventListener('input',function(e){
  if(!flowRoot(e))return;
  var el=e.target,id=OB.step;
  if(el.id==='odName')OB.nameTouched=true;
  if(id==='pay'||id==='partnerPay'){var pw=id==='pay'?'you':'partner';if(el.id==='pTax')OB.taxAuto=false;taxRefresh(pw);var lv=$('pLive');if(lv)lv.textContent=payLiveText(pw);
    if(el.id==='pHours'||el.id==='pGross'){clearTimeout(OB.rvT);OB.rvT=setTimeout(taxReveal,1100);} /* after the hours are typed and you pause, bring the tax result up above Next (instant when reduced motion is on); never on first load */}
  var m=/^bA(\d+)$/.exec(el.id);if(m)updConv(+m[1]);
  updateBar();
});
document.addEventListener('focusout',function(e){
  if(!flowRoot(e))return;
  var el=e.target;if(!el||!el.dataset||!el.dataset.m)return;
  if(/^\s*\$/.test(el.value))el.value=el.value.replace(/^\s*\$\s*/,'');
  var raw=String(el.value).trim();if(raw==='')return;
  var p=parseMoney(raw,{});if(!p.ok)setErr(el.id,p.err);
});
/* ----- Money tab: where a month goes ----- */


document.addEventListener('click',function(e){
  var t=e.target&&e.target.closest?e.target.closest('[data-rmx]'):null;if(!t)return;
  var k=t.dataset.rmx,snap=JSON.stringify(data),inc=data.income;
  if(k==='partner'){inc.partnerOn=false;inc.partnerCheck=0;data.partnerBudget=[];}
  else{inc.extraOn=false;inc.rent=0;inc.setAsidePct=0;inc.rentEst=false;}
  commit(k==='partner'?'Partner’s pay removed':'Other income removed',{undo:function(){data=normalize(JSON.parse(snap));save();renderAll();}});
});
