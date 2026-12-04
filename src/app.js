/* ===== App core (state, data, derived numbers) ===== */
var KEY='payoffShare.v1', TKEY='payoffShare.theme';
var $=function(id){return document.getElementById(id);};
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function money0(n){n=Number(n);if(!isFinite(n))return '—';var r=Math.round(Math.abs(n));return (n<0&&r>0?'-':'')+'$'+r.toLocaleString('en-US');}
function money2(n){n=Number(n);if(!isFinite(n))return '—';return (n<0?'-':'')+'$'+Math.abs(n).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});}
function dShort(d){return d.toLocaleDateString('en-US',{month:'short',day:'numeric'});}
function dWk(d){return d.toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'});}
function dLong(d){return d.toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric'});}
function dMY(d){return d.toLocaleDateString('en-US',{month:'long',year:'numeric'});}
function dMYs(d){return d.toLocaleDateString('en-US',{month:'short',year:'numeric'});}
function dShortY(d){return d.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});}
function rng(S,E){var long=diffDays(S,E)>330||S.getFullYear()!==E.getFullYear();return long?dShortY(S)+' to '+dShortY(E):dShort(S)+' to '+dShort(E);}
function ord(n){var s=['th','st','nd','rd'],v=n%100;return n+(s[(v-20)%10]||s[v]||s[0]);}
function plural(n,w){return n+' '+w+(n===1?'':'s');}
var EST='<span class="chip est">Estimate</span>';
var today=sod(new Date());
var REDUCED=!!(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches);
var TABS=['today','plan','debts','money'];
var SCEN_OK=['min','6','12','18','24','custom','auto'];

var PYMAP={weekly:52,biweekly:26,semimonthly:24,monthly:12};
var LOGO_SVG='<svg viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#047857"/><stop offset="1" stop-color="#34d399"/></linearGradient></defs><rect width="64" height="64" fill="url(#lg)"/><circle cx="32" cy="32" r="17.8" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="4"/><path d="M32 14.2A17.8 17.8 0 1 1 14.2 32" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/><path d="M24.5 32.5l5.5 5.5 10-10.5" fill="none" stroke="#fff" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
var FREQ_LABEL={weekly:'every week',biweekly:'every 2 weeks',semimonthly:'twice a month',monthly:'once a month'};
function pyOf(f){return PYMAP[f]||26;}
function freqOk(f){return PYMAP[f]?f:'biweekly';}
function nextFridayISO(){return iso(addDays(today,((5-today.getDay())+7)%7||7));}
function starter(){
  return {app:'payoff-share',version:1,created:iso(today),sample:false,
    settings:{tab:'today',onboarded:false,strategy:'avalanche',scenario:'auto',period:'full',customMode:'months',customMonths:30,customAmount:1000,customStart:'',customEnd:'',payAnchor:nextFridayISO(),payEst:true,otRate:0,respectMin:true,setupMode:'detailed',cushion:0,backupAt:'',setupAt:'',ciPay:'',icsAt:'',baseDf:'',snooze:{},sl:{ot:0,rentPct:100,extra:0}},
    income:{youCheck:0,freq:'biweekly',partnerOn:false,partnerCheck:0,partnerFreq:'monthly',partnerEst:false,rent:0,extraName:'Extra income',rentEst:false,setAsidePct:0,extraOn:false,inp:{you:cleanInp(),partner:cleanInp()}},
    bills:[],partnerBudget:[],debts:[],
    history:[],wins:[],fired:{},checked:{},checkins:[]};
}
/* Clearly fictional example data. Nothing here belongs to a real person. */
function sampleData(){
  var d=starter();d.sample=true;
  d.settings.onboarded=true;d.settings.payEst=false;
  d.income={youCheck:1750,freq:'biweekly',partnerOn:true,partnerCheck:1900,partnerFreq:'monthly',partnerEst:true,rent:300,extraName:'Side income',rentEst:true,setAsidePct:15,extraOn:true,inp:{you:cleanInp(),partner:cleanInp()}};
  d.bills=[{name:'Electric',amount:160},{name:'Phone',amount:95},{name:'Internet',amount:70},{name:'Insurance',amount:260},{name:'Groceries',amount:720},{name:'Gas and transport',amount:380},{name:'Childcare',amount:850},{name:'Streaming',amount:30}];
  d.bills.forEach(function(b){b.freq='monthly';b.entered=b.amount;});
  d.partnerBudget=[{name:'Their savings',amount:400},{name:'Their spending',amount:450},{name:'Their car costs',amount:350}];
  d.debts=[
    {id:'s1',kind:'card',name:'Example Visa',balance:3200,start:3200,apr:22.9,min:85,limit:6000,dueDay:12,est:{},note:''},
    {id:'s2',kind:'card',name:'Sample Store Card',balance:860,start:860,apr:26.99,min:null,limit:2500,dueDay:20,est:{min:1},note:''},
    {id:'s3',kind:'car',name:'Sample Auto Loan',balance:12400,start:12400,apr:6.5,min:298,limit:null,dueDay:5,est:{},note:''},
    {id:'s4',kind:'mortgage',name:'Example Mortgage',balance:null,start:null,apr:null,min:1350,limit:null,dueDay:1,est:{},note:''}
  ];
  return d;
}
var data=null,storageOK=true,firstRun=false;
function load(){
  try{var raw=localStorage.getItem(KEY);if(raw){data=normalize(JSON.parse(raw));return;}}catch(e){}
  data=starter();firstRun=true;
}
function save(){try{localStorage.setItem(KEY,JSON.stringify(data));storageOK=true;}catch(e){storageOK=false;}var s=$('storeNote');if(s)s.textContent=storageOK?'':'Saving is blocked in this browser mode, so changes will be lost when you close the page. Use Export my data.';}
function nn(x){var n=num(x,null);return n===null?null:Math.min(n,1e9);} /* 1e9 = the same ceiling the edit sheets use */
function clampN(x,lo,hi,def){var n=nn(x);if(n===null)return def;return Math.min(hi,Math.max(lo,n));}
function normalize(raw){
  if(raw&&raw.data&&raw.app)raw=raw.data;
  if(!raw||typeof raw!=='object'||!Array.isArray(raw.debts)||raw.app!=='payoff-share')throw new Error('bad');
  var out=starter(),s=starter();
  var st=raw.settings||{};
  ['strategy','scenario','period','customMode','customStart','customEnd','payAnchor','tab'].forEach(function(k){if(typeof st[k]==='string')out.settings[k]=st[k];});
  if(out.settings.strategy!=='snowball')out.settings.strategy='avalanche';
  if(SCEN_OK.indexOf(out.settings.scenario)<0)out.settings.scenario='auto';
  if(TABS.indexOf(out.settings.tab)<0)out.settings.tab='today';
  if(['full','1d','7d','14d','1m','3m','6m','12m','custom'].indexOf(out.settings.period)<0)out.settings.period='full';
  if(out.settings.customMode!=='amount')out.settings.customMode='months';
  if(!parseISO(out.settings.payAnchor))out.settings.payAnchor=s.settings.payAnchor;
  ['customMonths','customAmount','otRate'].forEach(function(k){var n=nn(st[k]);if(n!==null&&n>=0)out.settings[k]=n;});
  out.settings.setupMode=st.setupMode==='quick'?'quick':'detailed';
  out.settings.backupAt=parseISO(st.backupAt)?st.backupAt:'';
  out.settings.setupAt=parseISO(st.setupAt)?st.setupAt:'';
  out.settings.ciPay=parseISO(st.ciPay)?st.ciPay:'';out.settings.baseDf=parseISO(st.baseDf)?st.baseDf:'';out.settings.icsAt=parseISO(st.icsAt)?st.icsAt:'';
  out.settings.snooze={};if(st.snooze&&typeof st.snooze==='object'&&!Array.isArray(st.snooze))Object.keys(st.snooze).slice(0,20).forEach(function(k){if(/^[a-z0-9]{1,16}$/.test(k)&&parseISO(st.snooze[k]))out.settings.snooze[k]=st.snooze[k];});
  var cu=nn(st.cushion);out.settings.cushion=(cu!==null&&cu>=0)?cu:0;
  out.settings.payEst=st.payEst!==false;out.settings.respectMin=st.respectMin!==false;out.settings.onboarded=st.onboarded===true;
  var sl=st.sl||{};out.settings.sl={ot:clampN(sl.ot,0,40,s.settings.sl.ot),rentPct:clampN(sl.rentPct,0,100,s.settings.sl.rentPct),extra:clampN(sl.extra,0,2000,s.settings.sl.extra)};
  var ri=raw.income||{},oi=out.income;
  var yc=nn(ri.youCheck),pc=nn(ri.partnerCheck),ex=nn(ri.rent),sa=nn(ri.setAsidePct);
  if(yc!==null&&yc>=0)oi.youCheck=yc;if(pc!==null&&pc>=0)oi.partnerCheck=pc;if(ex!==null&&ex>=0&&ex<=1e6)oi.rent=ex;if(sa!==null&&sa>=0&&sa<=100)oi.setAsidePct=sa;
  oi.freq=freqOk(ri.freq);oi.partnerFreq=freqOk(ri.partnerFreq||'monthly');oi.partnerOn=ri.partnerOn===true;oi.partnerEst=ri.partnerEst===true;oi.rentEst=ri.rentEst===true;
  oi.extraName=String(ri.extraName||'Extra income').slice(0,40);
  oi.extraOn=ri.extraOn===true||oi.rent>0;
  function list(src){if(!Array.isArray(src))return [];return src.map(function(x){var n=nn(x&&x.amount);return {name:String((x&&x.name)||'Item').slice(0,60),amount:(n!==null&&n>=0)?n:0};}).slice(0,60);}
  out.bills=list(raw.bills).map(function(b,i){var x=raw.bills[i]||{},en=nn(x.entered);var bad=x.freq!==undefined&&x.freq!==null&&BILL_FREQ_KEYS.indexOf(x.freq)<0;b.freq=BILL_FREQ_KEYS.indexOf(x.freq)>=0?x.freq:'monthly';b.fq=(x.fq||bad)?1:0; /* fq: frequency unknown, counted as monthly only until the user picks one */b.entered=(en!==null&&en>=0)?en:b.amount;b.est=x.est?1:0;return b;});out.partnerBudget=list(raw.partnerBudget);
  var ip=ri.inp||{};oi.inp={you:cleanInp(ip.you,pyOf(oi.freq)),partner:cleanInp(ip.partner,pyOf(oi.partnerFreq))};
  refreshBills(out);
  var kinds=['card','car','loan','mortgage'],seen={};
  out.debts=raw.debts.map(function(d,i){
    if(!d||typeof d!=='object')return null;
    var id=String(d.id||('d'+i)).slice(0,30);if(seen[id])id=id+'_'+i;seen[id]=1;
    var kind=kinds.indexOf(d.kind)>=0?d.kind:'card',plan=(kind==='card'||kind==='car');
    var bal=nn(d.balance),apr=nn(d.apr),min=nn(d.min),lim=nn(d.limit),dd=nn(d.dueDay);
    if(plan&&bal===null)bal=0;if(bal!==null&&bal<0)bal=0;if(apr!==null&&(apr<0||apr>99.99))apr=null;if(plan&&apr===null)apr=0;
    if(min!==null&&min<0)min=null;
    var start=nn(d.start);if(bal!==null&&(start===null||start<bal))start=bal;
    return {id:id,kind:kind,name:String(d.name||'Debt').slice(0,60),balance:bal,start:start,apr:apr,min:min,limit:(lim!==null&&lim>=0)?lim:null,dueDay:(dd!==null&&dd>=1&&dd<=31)?Math.round(dd):1,est:(d.est&&typeof d.est==='object')?{apr:d.est.apr?1:0,min:d.est.min?1:0,due:d.est.due?1:0,balance:d.est.balance?1:0}:{},note:d.note?String(d.note).slice(0,200):'',asBill:(kind==='mortgage'&&d.asBill===true),tag:(['promo','pay4','zero'].indexOf(d.tag)>=0&&plan)?d.tag:'',promoEnd:(d.tag==='promo'&&parseISO(d.promoEnd))?d.promoEnd:null,afterApr:(function(){var a2=nn(d.afterApr);return (a2!==null&&a2>=0&&a2<=99.99)?a2:null;})()};
  }).filter(Boolean).slice(0,40);
  out.sample=raw.sample===true;
  if(Array.isArray(raw.history))out.history=raw.history.slice(-300).map(function(h){var a=nn(h&&h.amount);return {id:String(h.id||Math.random()),date:parseISO(h.date)?h.date:iso(today),debtId:String(h.debtId||''),name:String(h.name||'').slice(0,60),amount:a!==null?a:0,type:h.type==='balance'?'balance':'payment',prev:nn(h.prev),note:String(h.note||'').slice(0,80),fixed:h.fixed===true};});
  if(Array.isArray(raw.wins))out.wins=raw.wins.slice(-100).map(function(w){return {id:String(w&&w.id||'').slice(0,40),title:String(w&&w.title||'').slice(0,80),detail:String(w&&w.detail||'').slice(0,120),date:parseISO(w&&w.date)?w.date:iso(today),big:String(w&&w.big||'').slice(0,20)};}).filter(function(w){return w.id;});
  out.fired={};if(raw.fired&&typeof raw.fired==='object'&&!Array.isArray(raw.fired))Object.keys(raw.fired).slice(0,200).forEach(function(k){if(raw.fired[k])out.fired[String(k).slice(0,40)]=1;});out.wins.forEach(function(w){out.fired[w.id]=1;});
  if(raw.checked&&typeof raw.checked==='object'&&!Array.isArray(raw.checked)){Object.keys(raw.checked).slice(-120).forEach(function(k){var c=raw.checked[k];if(!c||typeof c!=='object')return;var a=nn(c.amount),dt=parseISO(c.date);if(a===null||!dt)return;out.checked[String(k).slice(0,60)]={hid:String(c.hid||''),debtId:String(c.debtId||''),name:String(c.name||'').slice(0,60),amount:a,date:iso(dt),fixed:c.fixed===true};});}
  if(Array.isArray(raw.checkins))out.checkins=raw.checkins.slice(-120).map(function(c){var cm=nn(c&&c.months),ct=nn(c&&c.total);return {id:String(c&&c.id||'').slice(0,40),date:parseISO(c&&c.date)?c.date:iso(today),note:String(c&&c.note||'').slice(0,120),df:parseISO(c&&c.df)?c.df:'',months:cm,total:ct};}).filter(function(c){return c.id;});
  if(parseISO(raw.created))out.created=raw.created;
  expirePromos(out);
  return out;
}

/*INPUT-CALC-START*/
/* pure helpers for the guided input flow (no DOM, no globals except PYMAP) */
var BILL_FREQ_KEYS=['weekly','biweekly','semimonthly','paycheck','monthly','quarterly','half','yearly'];
function r2(n){return Math.round((n+1e-9)*100)/100;}
/* a bill entered per week / paycheck / month / 6 months / year -> dollars per month */
function billMonthly(amount,freq,perYear){
  if(BILL_FREQ_KEYS.indexOf(freq)<0)return NaN; /* an unknown frequency is flagged, never quietly treated as monthly */
  var a=Number(amount);if(!isFinite(a)||a<0)return 0;
  if(freq==='weekly')return r2(a*52/12);
  if(freq==='biweekly')return r2(a*26/12);
  if(freq==='semimonthly')return r2(a*2);
  if(freq==='paycheck')return r2(a*(perYear||26)/12);
  if(freq==='quarterly')return r2(a/3);
  if(freq==='half')return r2(a/6);
  if(freq==='yearly')return r2(a/12);
  return r2(a);
}
function cleanInp(o,py){
  o=o||{};var d={mode:'deposit',amount:null,tax:20,rate:null,hours:null,rateBefore:true},out={mode:d.mode,amount:null,tax:20,rate:null,hours:null,rateBefore:true};
  if(o.mode==='before'||o.mode==='hourly'||o.mode==='varies')out.mode=o.mode;
  out.typ=null;['amount','rate','hours','typ'].forEach(function(k){var n=nn(o[k]);if(n!==null&&n>=0)out[k]=n;});
  /* hours are stored as hours per WEEK (hoursUnit:'week'). Older saves held hours per paycheck: convert once, when the pay frequency is known, so they are never counted twice */
  if(out.hours===null)out.hoursUnit='week';
  else if(o.hoursUnit==='week')out.hoursUnit='week';
  else if(py>0){out.hours=Math.round(out.hours*py/52*100)/100;out.hoursUnit='week';}
  var t=nn(o.tax);if(t!==null&&t>=0&&t<=90)out.tax=t;
  out.rateBefore=o.rateBefore!==false;
  /* IRS-estimate inputs (all taps): overtime paid at 1.5x (null = not asked yet), filing status, W-4 Step 2 box, state, and whether the tax % is still the app's estimate */
  out.ot=o.ot===true?true:(o.ot===false?false:null);
  out.filing=(o.filing==='mfj'||o.filing==='hoh')?o.filing:'single';
  out.two=o.two===true;
  out.state=(o.state==='OTHER'||o.state==='NONE')?o.state:'VA';
  var op=nn(o.otherPct);out.otherPct=(op!==null&&op>=0&&op<=30)?op:4; /* flat % used when the state is 'Other' (rough estimate, editable) */
  out.taxAuto=typeof o.taxAuto==='boolean'?o.taxAuto:(out.mode==='deposit'||out.mode==='varies');
  return out;
}
/* take-home pay for one paycheck, from whichever way it was entered */
function payCalc(v,perYear){
  var otInfo=null,amt=Number(v.amount)||0,t=Math.min(90,Math.max(0,Number(v.tax)||0))/100,gross=null,net;
  if(v.mode==='before'){gross=amt;net=v.netAuto>0?Number(v.netAuto):amt*(1-t);}
  else if(v.mode==='hourly'){
    var rate=Number(v.rate)||0,wk=Number(v.hours)||0,hrs=wk*52/perYear,capRaw=40*52/perYear,capH=r2(capRaw),otRaw=(v.ot===true&&hrs>capRaw+1e-9)?hrs-capRaw:0,otH=r2(otRaw),regH=r2(hrs-otRaw);
    /* overtime: hours over 40 a week (weekly-equivalent) paid at 1.5x */
    gross=r2(rate*(hrs-otRaw)+1.5*rate*otRaw);net=v.rateBefore?(v.netAuto>0?Number(v.netAuto):gross*(1-t)):gross;otInfo={reg:regH,ot:otH,cap:capH,hrs:r2(hrs),wk:wk};
  }
  else net=amt;
  net=r2(net);return {gross:gross===null?null:r2(gross),net:net,monthly:r2(net*perYear/12),reg:otInfo?otInfo.reg:null,ot:otInfo?otInfo.ot:0,otCap:otInfo?otInfo.cap:null,hrs:otInfo?otInfo.hrs:null,wk:otInfo?otInfo.wk:null};
}
/* every-paycheck bills follow the pay schedule */
function refreshBills(d){
  var py=pyOf(d.income.freq);
  d.bills.forEach(function(b){if(b.freq==='paycheck')b.amount=billMonthly(b.entered,'paycheck',py);});
}
/* a 0% promo that has ended becomes a normal-rate debt (rate after the promo, or a typical guess marked Estimate) */
function expirePromos(d){
  var ch=false,t=iso(today);
  d.debts.forEach(function(x){
    if(x.tag==='promo'&&x.promoEnd&&x.promoEnd<t){
      if(x.afterApr!=null){x.apr=x.afterApr;if(x.est)x.est.apr=0;}else{x.apr=APR_GUESS.card;x.est=x.est||{};x.est.apr=1;}
      x.tag='';x.promoEnd=null;ch=true;
    }
  });
  return ch;
}
/* whole days from today to an ISO date (negative = past) */
function daysUntil(isoDate){var a=parseISO(isoDate);if(!a)return null;return Math.round((a-today)/86400000);}

/* a loan payment guess from balance, rate and kind of debt (cards keep the engine's own minimum rule) */
var LOAN_TERM={auto:60,student:120,personal:36,pay4:3,medical:12,other:48};
function estMinFor(type,bal,apr){
  var b=Number(bal),a=Number(apr)||0;if(!isFinite(b)||b<=0)return 0;
  var i=b*a/1200;
  if(type==='card'||type==='promo'||!LOAN_TERM[type])return r2(Math.min(b+i,Math.max(35,0.01*b+i)));
  var n=LOAN_TERM[type],r=a/1200,p=r>0?b*r/(1-Math.pow(1+r,-n)):b/n;
  return Math.ceil(Math.min(p,b+i)*100-1e-9)/100;
}
/* typical starter bills as a share of monthly take-home; every amount is a guess, tagged est:1 until the user confirms it */
var STARTER_SHARES=[['Rent or mortgage',0.30],['Groceries',0.10],['Electric and utilities',0.035],['Car insurance and transport',0.06],['Phone',0.02],['Internet',0.015]];
function starterBills(monthly){
  var m=Number(monthly);if(!isFinite(m)||m<=0)return [];
  return STARTER_SHARES.map(function(x){var a=Math.max(10,Math.round(m*x[1]/5)*5);return {name:x[0],amount:a,freq:'monthly',entered:a,est:1};});
}
/* read balance, APR, minimum and due day out of pasted statement text. Pure text work, nothing leaves the page. */
function parseStatement(text){
  var out={balance:null,apr:null,min:null,dueDay:null,found:[]};
  if(typeof text!=='string')return out;
  var t=text.slice(0,20000).replace(/[\u00a0\u2009]/g,' ');
  var AM='(?:\\$\\s*(\\d[\\d,]*(?:\\.\\d{1,2})?)|(\\d[\\d,]*\\.\\d{2}))';
  function first(res,gap){
    for(var i=0;i<res.length;i++){
      var re=new RegExp(res[i]+'[^0-9$\\-]{0,'+(gap||45)+'}'+AM,'i'),m=re.exec(t);
      if(m){var v=parseFloat(String(m[1]||m[2]).replace(/,/g,''));if(isFinite(v))return v;}
    }
    return null;
  }
  var bal=first(['(?:new|statement|current|total|ending|closing|outstanding)\\s+balance','balance\\s+(?:due|owed|remaining)','amount\\s+owed','principal\\s+balance','balance']);
  if(bal!==null&&bal>=0&&bal<=1e8)out.balance=bal;
  var min=first(['min(?:imum)?\\.?\\s+(?:payment|amount)\\s*(?:due)?','minimum\\s+due','min\\.?\\s+due','monthly\\s+payment(?:\\s+due)?','regular\\s+payment','payment\\s+due(?!\\s+(?:date|on\\b|by\\b|the\\b))'],40);
  if(min!==null&&min>=0&&min<=1e7)out.min=min;
  var am=/(?:purchase\s+|standard\s+)?(?:APR|annual\s+percentage\s+rate|interest\s+rate)[^0-9\-]{0,45}(\d{1,2}(?:\.\d{1,3})?)\s*%/i.exec(t)||/(\d{1,2}(?:\.\d{1,3})?)\s*%\s*(?:\(v\)\s*)?(?:APR|annual\s+percentage\s+rate)/i.exec(t);
  if(am){var a=parseFloat(am[1]);if(isFinite(a)&&a>=0&&a<100)out.apr=a;}
  var dm=/(?:payment\s+)?due\s+date[^0-9A-Za-z]{0,12}(\d{1,2})\s*[\/\-]\s*(\d{1,2})/i.exec(t),dn=null;
  if(dm){dn=parseInt(dm[2],10);}
  else{var d2=/due\s+date[^0-9A-Za-z]{0,12}[A-Za-z]{3,9}\.?\s+(\d{1,2})\b/i.exec(t);if(d2)dn=parseInt(d2[1],10);}
  if(dn===null){ /* wording like "Payment due on the 15th", "due by the 1st", "due the 22nd", "due on March 3" */
    var d3=/due\s+(?:on\s+|by\s+)?(?:the\s+)?(\d{1,2})\s*(?:st|nd|rd|th)\b/i.exec(t)||/due\s+(?:on|by)\s+[A-Za-z]{3,9}\.?\s+(\d{1,2})\b/i.exec(t);
    if(d3)dn=parseInt(d3[1],10);
  }
  if(dn!==null&&dn>=1&&dn<=31)out.dueDay=dn;
  if(out.balance!==null)out.found.push('balance');if(out.apr!==null)out.found.push('apr');if(out.min!==null)out.found.push('min');if(out.dueDay!==null)out.found.push('dueDay');
  return out;
}
/*INPUT-CALC-END*/
/* ---------- derived numbers ---------- */
var C={};
function planList(){return data.debts.filter(function(d){return d.kind==='card'||d.kind==='car';});}
function fixedList(){return data.debts.filter(function(d){return d.kind==='loan'||d.kind==='mortgage';});}
function simInput(){return planList().map(function(d){return {id:d.id,balance:d.balance,apr:d.apr,min:d.min};});}
function debtById(id){return data.debts.filter(function(x){return x.id===id;})[0]||null;}
function payPY(){return pyOf(data.income.freq);}
function pym(){return payPY()/12;}
function otNetPerHr(){var r=Number(data.settings.otRate);return isFinite(r)&&r>0?r:0;}
function cashflow(){
  var inc=data.income,you=inc.youCheck*pym(),partner=inc.partnerOn?inc.partnerCheck*pyOf(inc.partnerFreq)/12:0,bills=0,wb=0;
  data.bills.forEach(function(b){bills+=b.amount;});if(inc.partnerOn)data.partnerBudget.forEach(function(b){wb+=b.amount;});
  var mort=0,loan=0;fixedList().forEach(function(d){if(d.kind==='mortgage')mort+=d.min||0;else loan+=d.min||0;});
  var rent=inc.rent,setAside=rent*inc.setAsidePct/100,cu=Math.max(0,Number(data.settings.cushion)||0),avail0=you+partner-bills-wb-mort-loan-cu;
  return {cushion:cu,you:you,partner:partner,rent:rent,setAside:setAside,income:you+partner+rent,bills:bills,wb:wb,mort:mort,loan:loan,avail0:avail0,availGross:avail0+rent,avail:avail0+rent-setAside};
}
function moneyParams(cash){
  var s=data.settings,inc=data.income;
  return {base:cash.avail0,rent:inc.rent,setAsidePct:inc.setAsidePct,rentPct:s.sl.rentPct,otHours:s.sl.ot,otNetPerHr:otNetPerHr(),pym:pym(),extra:s.sl.extra,maxOt:40,maxExtra:2000};
}
function scenarioDef(key){
  var s=data.settings;
  if(key==='min')return {key:key,label:'Minimums only',kind:'min'};
  if(key==='auto'){
    var N=C.autoN;
    if(N==null)return {key:key,label:'Your sliders (too low for a 10-year plan)',kind:'min'};
    return {key:key,label:'Your pace: '+plural(N,'month'),kind:'months',months:N};
  }
  if(key==='custom'){
    if(s.customMode==='amount')return {key:key,label:'Custom: '+money0(s.customAmount)+'/mo',kind:'amount',amount:s.customAmount};
    return {key:key,label:'Custom: '+s.customMonths+' months',kind:'months',months:s.customMonths};
  }
  return {key:key,label:key+' months',kind:'months',months:+key};
}
function runScenario(key,inp){
  var def=scenarioDef(key),st=data.settings.strategy,r={def:def,key:key,label:def.label};
  if(def.kind==='min'){r.sim=simulate(inp,{strategy:st});r.payment=firstMonthDue(inp);r.atMin=true;}
  else if(def.kind==='amount'){
    var fm=firstMonthDue(inp),p=Math.max(def.amount,fm);r.payment=p;r.belowMin=def.amount<fm-0.005;r.sim=simulate(inp,{payment:p,strategy:st});
  }else{
    var N=Math.round(def.months);
    if(!(N>=1&&N<=120)){r.invalid=true;return r;}
    var lp=levelPlan(inp,N,{respectMin:data.settings.respectMin});
    r.level=true;r.pays=lp.pays;r.payment=lp.total;r.bound=lp.bound;r.pure=lp.pureTotal;r.N=N;
    r.sim=simulate(inp,{levelPays:lp.pays,noRows:false});
    var rs=simulate(inp,{payment:lp.total,strategy:st,noRows:true});
    r.roll={months:rs.months,interest:rs.totalInterest};
  }
  r.never=r.sim.never;r.months=r.sim.months;r.interest=r.sim.totalInterest;return r;
}
function compute(){
  F=12/payPY();
  var inp=simInput();C.inp=inp;C.sc={};C.ctxs={};
  C.cash=cashflow();C.params=moneyParams(C.cash);C.money=whatIfMoney(C.params);
  C.autoN=fastestN(inp,C.money,{respectMin:data.settings.respectMin});
  ['min','6','12','18','24','custom','auto'].forEach(function(k){C.sc[k]=runScenario(k,inp);});
  C.cur=C.sc[data.settings.scenario]||C.sc['12'];
  var planInfo=planList().map(function(d){return {id:d.id,name:d.name,apr:d.apr,dueDay:d.dueDay,dueEst:!!(d.est&&d.est.due)};});
  var fixInfo=fixedList().map(function(d){return {id:d.id,name:d.name,apr:d.apr,payment:d.min,balance:d.balance,dueDay:d.dueDay,dueEst:!!(d.est&&d.est.due)};});
  C.planInfo=planInfo;C.fixInfo=fixInfo;C.ctx=null;C.df=null;
  if(C.cur&&C.cur.sim){C.ctx=makeCtx(today,C.cur.sim,planInfo,fixInfo,{payAnchor:parseISO(data.settings.payAnchor),payFreq:data.income.freq,payNet:data.income.youCheck});C.df=debtFree(C.ctx);}
  C.total=0;C.start=0;planList().forEach(function(d){C.total+=d.balance||0;C.start+=Math.max(d.start||0,d.balance||0);});
  /* one source for "debt-free" and for the ring: the balances of the cards and loans in the plan. Debt-free only when there is at least one and every balance is known and within 1 cent of 0. */
  var pl=planList();C.debtFree=pl.length>0&&pl.every(function(d){return d.balance!==null&&d.balance!==undefined&&d.balance<0.005;});
  C.progress=C.debtFree?1:(C.start>0.005?Math.max(0,Math.min(0.999,1-C.total/C.start)):1);
}
function ctxFor(key){
  if(key==='cur')return C.ctx;
  if(!C.ctxs[key]&&C.sc[key]&&C.sc[key].sim)C.ctxs[key]=makeCtx(today,C.sc[key].sim,C.planInfo,C.fixInfo,{payAnchor:parseISO(data.settings.payAnchor),payFreq:data.income.freq,payNet:data.income.youCheck});
  return C.ctxs[key];
}
/* A preset (or custom) decides what the sliders should say: the least overtime/extra that pays for it. */
function targetFor(key){
  var inp=simInput(),s=data.settings;
  if(key==='min')return 0;
  if(key==='custom'){
    if(s.customMode==='amount')return Math.max(0,s.customAmount);
    var n=Math.round(s.customMonths);return (n>=1&&n<=120)?levelPlan(inp,n,{respectMin:s.respectMin}).total:0;
  }
  var N=+key;return levelPlan(inp,N,{respectMin:s.respectMin}).total;
}
function snapToScenario(key){
  var cash=cashflow(),p=moneyParams(cash),t=targetFor(key),r=snapSliders(t,p);
  data.settings.sl={ot:r.otHours,rentPct:r.rentPct,extra:r.extra};
  return r;
}
function fitFor(pay){
  var avail=C.cash.avail,perHr=otNetPerHr()*pym();
  if(pay<=avail+0.005)return {k:'ok',txt:'Fits your budget',left:avail-pay};
  var sh=pay-avail,hrs=perHr>0?Math.ceil(sh/perHr*2)/2:null;
  if(hrs!==null&&hrs<=40)return {k:'est',txt:'~'+hrs+' extra hrs per check',short:sh,hrs:hrs};
  return {k:'bad',txt:'Out of reach for now',short:sh};
}
function nextUp(excludeId){
  var act=planList().filter(function(d){return d.balance>0.005&&d.id!==excludeId;}).map(function(d){return {id:d.id,name:d.name,apr:d.apr||0,bal:d.balance};});
  var o=orderDebts(act,data.settings.strategy);return o.length?o[0]:null;
}
function minOf(d,bal){var i=bal*(d.apr||0)/1200;return minDue({min:d.min},bal+i,i);}
