/* ===================== V3.2 Calendar + bills by month =====================
   Every amount comes from what the person entered (bills, pay) or from the payoff plan's own dated payments (windowDays).
   Nothing is guessed: a bill with no due date is left off and counted, never stacked on one day. */
var CAL_GROUPS=[['housing','Housing'],['util','Utilities'],['cards','Cards'],['loans','Loans'],['ins','Insurance'],['subs','Subscriptions'],['other','Other']];
var CAL_GLAB={};CAL_GROUPS.forEach(function(g){CAL_GLAB[g[0]]=g[1];});
var CAL_INC_T={ot:'Overtime',side:'Side income',once:'One-time',other:'Other income'};
var CAL_FREQ=[['monthly','Every month'],['biweekly','Every 2 weeks'],['half','Every 6 months'],['yearly','Every year'],['weekly','Every week'],['semimonthly','Twice a month'],['quarterly','Every 3 months'],['paycheck','Every paycheck']];
function calClean(o){ /* self-contained: runs while v3.js loads, before this file's vars exist */
  var out={bm:{},paid:{},unp:{},inc:[],f:{g:{},i:{},it:{},partner:false}};var CAL_ITYPES_K=['pay','partner','ot','rent','side','once','other'];if(!o||typeof o!=='object')return out;
  var G=['housing','util','cards','loans','ins','subs','other'],isoRe=/^\d{4}-\d\d-\d\d$/;
  var bm=o.bm&&typeof o.bm==='object'?o.bm:{};
  Object.keys(bm).slice(0,200).forEach(function(k){var m=bm[k];if(!m||typeof m!=='object'||k.length>80)return;var r={};
    var d=Number(m.day);if(isFinite(d)&&d>=1&&d<=31&&Math.round(d)===d)r.day=d;
    if(typeof m.next==='string'&&isoRe.test(m.next))r.next=m.next;
    if(G.indexOf(m.grp)>=0)r.grp=m.grp;if(m.vary===true||m.vary===1)r.vary=1;
    if(m.ov&&typeof m.ov==='object'){r.ov={};Object.keys(m.ov).slice(0,60).forEach(function(ym){var a=Number(m.ov[ym]);if(/^\d{4}-\d\d$/.test(ym)&&isFinite(a)&&a>=0&&a<1e7)r.ov[ym]=Math.round(a*100)/100;});if(!Object.keys(r.ov).length)delete r.ov;}
    out.bm[k]=r;});
  var up=o.unp&&typeof o.unp==='object'?o.unp:{};out.unp={};Object.keys(up).slice(-500).forEach(function(k){if(up[k]&&k.length<120&&/\|\d{4}-\d\d-\d\d$/.test(k))out.unp[k]=1;});
  var pd=o.paid&&typeof o.paid==='object'?o.paid:{};
  Object.keys(pd).slice(-2000).forEach(function(k){if(pd[k]&&k.length<120&&/\|\d{4}-\d\d-\d\d$/.test(k))out.paid[k]=1;});
  if(Array.isArray(o.inc))out.inc=o.inc.slice(0,300).map(function(x){if(!x||typeof x!=='object')return null;var a=Number(x.amount);if(!isFinite(a)||a<=0||a>=1e7||typeof x.date!=='string'||!isoRe.test(x.date))return null;
    return {id:String(x.id||('i'+Math.random().toString(36).slice(2,8))).slice(0,20),type:['ot','side','once','other'].indexOf(x.type)>=0?x.type:'once',name:String(x.name||'').slice(0,40),amount:Math.round(a*100)/100,date:x.date,recv:x.recv===true};}).filter(Boolean);
  var rd=Number(o.rentDay);if(isFinite(rd)&&rd>=1&&rd<=31&&Math.round(rd)===rd)out.rentDay=rd;
  if(typeof o.pAnchor==='string'&&isoRe.test(o.pAnchor))out.pAnchor=o.pAnchor;
  if(o.askPay===1)out.askPay=1;
  var f=o.f&&typeof o.f==='object'?o.f:{};
  if(f.g&&typeof f.g==='object')Object.keys(f.g).forEach(function(k){if(G.indexOf(k)>=0&&f.g[k]===0)out.f.g[k]=0;});
  if(f.i&&typeof f.i==='object')Object.keys(f.i).slice(0,300).forEach(function(k){if(f.i[k]===0&&k.length<90)out.f.i[k]=0;});
  out.f.partner=f.partner===true;out.f.it={};
  if(f.it&&typeof f.it==='object')Object.keys(f.it).forEach(function(k){if(CAL_ITYPES_K.indexOf(k)>=0&&f.it[k]===0)out.f.it[k]=0;});
  if(o.dueAsked===1)out.dueAsked=1;if(o.needAsked&&typeof o.needAsked==='object'){out.needAsked={};Object.keys(o.needAsked).slice(0,400).forEach(function(k){if(k.length<40&&o.needAsked[k])out.needAsked[k]=1;});}
  return out;
}
function calEmpty(c){return !c||(!Object.keys(c.bm||{}).length&&!Object.keys(c.paid||{}).length&&!(c.inc||[]).length&&!c.rentDay&&!c.pAnchor&&!c.askPay&&!Object.keys((c.f||{}).g||{}).length&&!Object.keys((c.f||{}).i||{}).length&&!(c.f||{}).partner&&!Object.keys(c.unp||{}).length&&!Object.keys((c.f||{}).it||{}).length&&!c.dueAsked&&!Object.keys(c.needAsked||{}).length);}
function CALD(){if(!V3.cal)V3.cal=calClean(null);return V3.cal;}
function ymOf(d){return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2);}
function billKey(b){return 'b:'+String(b.name||'').trim().toLowerCase();}
function billMeta(b){return CALD().bm[billKey(b)]||{};}
function grpGuess(name){
  var n=String(name||'').toLowerCase();
  if(/rent|mortgage|\bhoa\b|housing|lot fee/.test(n))return 'housing';
  if(/insur|geico|progressive|allstate|state farm|health plan|dental|vision|life ins/.test(n))return 'ins';
  if(/netflix|spotify|hulu|disney|prime|apple|youtube|subscri|stream|gym|membership|icloud|paramount|music|\bmax\b/.test(n))return 'subs';
  if(/electric|power|\bgas\b|water|sewer|trash|utilit|internet|wi-?fi|phone|cell|mobile|cable|energy|propane|oil/.test(n))return 'util';
  return 'other';
}
function billGrp(b){return billMeta(b).grp||grpGuess(b.name);}
function billNeeds(b){ /* what dates this frequency needs: 'day', 'next' or '' (paycheck bills follow paydays) */
  var f=b.freq;if(f==='paycheck')return '';if(f==='monthly'||f==='semimonthly')return 'day';return 'next';
}
function billDated(b){var n=billNeeds(b),m=billMeta(b);return n===''||(n==='day'?!!m.day:!!m.next);}
function payCtx(which){
  if(which==='partner'){var a=CALD().pAnchor;return a?{payAnchor:sod(parseISO(a)),payFreq:data.income.partnerFreq||'monthly'}:null;}
  var p=parseISO(data.settings.payAnchor);return p?{payAnchor:sod(p),payFreq:data.income.freq||'biweekly'}:null;
}
function paydaysIn(S,E,which){var c=payCtx(which);return c?paychecksIn(c,S,E):[];}
function monthsSpan(S,E,fn){var y=S.getFullYear(),m=S.getMonth()-1;for(var g=0;g<300;g++){var first=new Date(y,m,1);if(first>=E)break;fn(first.getFullYear(),first.getMonth());m++;}}
/* all dates of one bill in [S,E): {date, moved (due day 29-31 moved to a short month's last day), day} */
function billDates(b,S,E){
  var m=billMeta(b),f=b.freq,out=[];
  function push(d,day){if(d>=S&&d<E)out.push({date:d,moved:!!(day&&d.getDate()!==day),day:day});}
  if(f==='paycheck'){paydaysIn(S,E,'you').forEach(function(d){push(d,0);});return out;}
  if(f==='monthly'||f==='semimonthly'){if(!m.day)return out;var days=f==='monthly'?[m.day]:(m.day<=15?[m.day,m.day+15]:[m.day-15,m.day]);
    monthsSpan(S,E,function(y,mo){days.forEach(function(dd){push(new Date(y,mo,Math.min(dd,dim(y,mo))),dd);});});return out.sort(function(a,b2){return a.date-b2.date;});}
  if(!m.next)return out;var A=sod(parseISO(m.next));if(!A)return out;
  var _push=push;push=function(d,day){if(d>=A)_push(d,day);};   /* never before the next due date the user typed: dates go forward from it only */
  if(f==='weekly'||f==='biweekly'){var st=f==='weekly'?7:14,n=Math.ceil(diffDays(A,S)/st),d=addDays(A,st*n);for(var g=0;d<E&&g<800;g++){push(d,0);d=addDays(d,st);}return out;}
  var step=f==='quarterly'?3:(f==='half'?6:12),day0=A.getDate(),k=Math.floor(((S.getFullYear()-A.getFullYear())*12+S.getMonth()-A.getMonth())/step)-1;
  for(var j=0;j<400;j++,k++){var mm=A.getMonth()+step*k,yy=A.getFullYear()+Math.floor(mm/12),m2=((mm%12)+12)%12,dt=new Date(yy,m2,Math.min(day0,dim(yy,m2)));if(dt>=E)break;push(dt,day0);}
  return out;
}
function billAmt(b,d){var m=billMeta(b),ov=m.ov&&m.ov[ymOf(d)];if(ov!=null)return {amt:ov,real:true};var a=b.entered!=null?b.entered:b.amount;return {amt:Math.round((a||0)*100)/100,real:false};}
function isPaid(okey){return !!CALD().paid[okey];}
function calHidden(key,grp){var f=CALD().f;return f.g[grp]===0||f.i[key]===0;}
function incHidden(t){var it=CALD().f.it||{};return it[t]===0;}
var CAL_ITYPES=[['pay','Paycheck'],['partner','Partner’s pay'],['ot','Overtime'],['rent','Rent received'],['side','Side income'],['once','One-time'],['other','Other']];
function fixedDebts(){return data.debts.filter(function(d){return (d.kind==='mortgage'||d.kind==='loan')&&d.min>0&&!(d.balance!==null&&d.balance<=0.005);});}
/* every dated item in [S,E). opts.all ignores the filters */
function calItems(S,E,opts){
  opts=opts||{};S=sod(S);E=sod(E);var out=[];
  function add(it){it.hidden=!opts.all&&calHidden(it.key,it.grp);out.push(it);}
  data.bills.forEach(function(b){
    if(!billDated(b))return;var key=billKey(b),g=billGrp(b),m=billMeta(b);
    billDates(b,S,E).forEach(function(x){var a=billAmt(b,x.date),ok=key+'|'+iso(x.date);
      add({date:x.date,kind:'bill',cat:'bill',key:key,okey:ok,name:b.name,amt:a.amt,grp:g,est:!!(m.vary&&!a.real),real:a.real,vary:!!m.vary,moved:x.moved,day:x.day,paid:isPaid(ok),bill:b});});
  });
  fixedDebts().forEach(function(d){ /* mortgage / fixed loan: the same payment every month on its due day */
    var key='d:'+d.id,g=d.kind==='mortgage'?'housing':'loans',dd=d.dueDay||1;
    monthsSpan(S,E,function(y,mo){var dt=new Date(y,mo,Math.min(dd,dim(y,mo)));if(dt<S||dt>=E)return;var ok=key+'|'+iso(dt);
      add({date:dt,kind:'fixed',cat:'bill',key:key,okey:ok,name:d.name,amt:Math.round(d.min*100)/100,grp:g,moved:dt.getDate()!==dd,day:dd,paid:isPaid(ok)||!!data.checked[iso(dt)+'|'+d.id],sub:'Fixed payment',debt:d});});
  });
  if(C.ctx){var S2=S<today?today:S;if(E>S2){var w=windowDays(C.ctx,S2,E);if(!w.error)w.events.forEach(function(e){if(e.fixed)return;var d=debtById(e.id);if(!d)return;
    var key='d:'+d.id,g=d.kind==='card'?'cards':'loans',mn=Math.min(e.amount,v3Min(d)),ex=Math.round((e.amount-mn)*100)/100,ok=key+'|'+iso(e.date);
    add({date:e.date,kind:'debt',cat:'debt',key:key,okey:ok,name:d.name,amt:Math.round(e.amount*100)/100,grp:g,min:mn,extra:ex>0.005?ex:0,sub:ex>0.005?'Planned: '+money0(mn)+' minimum + '+money0(ex)+' extra':'Minimum payment',paid:isPaid(ok)||!!data.checked[iso(e.date)+'|'+d.id],debt:d});});}}
  if(C.ctx&&S<today){var m0=new Date(today.getFullYear(),today.getMonth(),1),pS=S<m0?m0:S,pE=E<today?E:today;
    if(pE>pS){var nx={},w2=windowDays(C.ctx,today,addDays(today,62));if(!w2.error)w2.events.forEach(function(e){if(!e.fixed&&!nx[e.id])nx[e.id]=e;});
      Object.keys(nx).forEach(function(id){var d=debtById(id),e=nx[id];if(!d)return;var Y=today.getFullYear(),M=today.getMonth(),dd=d.dueDay||e.date.getDate(),dt=new Date(Y,M,Math.min(dd,dim(Y,M)));
        if(dt<pS||dt>=pE)return;var key='d:'+d.id,g=d.kind==='card'?'cards':'loans',ok=key+'|'+iso(dt),ck=data.checked[iso(dt)+'|'+d.id],a=Math.round((ck?ck.amount:e.amount)*100)/100,mn=Math.min(a,v3Min(d)),ex=Math.round((a-mn)*100)/100;
        add({date:dt,kind:'debt',cat:'debt',past:true,key:key,okey:ok,name:d.name,amt:a,grp:g,min:mn,extra:ex>0.005?ex:0,sub:(ex>0.005?'Planned: '+money0(mn)+' minimum + '+money0(ex)+' extra':'Minimum payment')+' · earlier this month',paid:!!ck||isPaid(ok)||!CALD().unp[ok],debt:d});});}}
  data.debts.forEach(function(d){var m=v3Meta(d.id);if(d.kind!=='card'||!m.close||!(d.balance>0.005))return;
    monthsSpan(S,E,function(y,mo){var dt=new Date(y,mo,Math.min(m.close,dim(y,mo)));if(dt<S||dt>=E)return;out.push({date:dt,kind:'close',key:'c:'+d.id,name:d.name,amt:0,grp:'cards',hidden:!opts.all&&calHidden('d:'+d.id,'cards'),debt:d,moved:dt.getDate()!==m.close,day:m.close});});});
  var inc=data.income;
  if(inc.youCheck>0)paydaysIn(S,E,'you').forEach(function(d){out.push({date:d,kind:'inc',itype:'pay',key:'i:pay',name:'Paycheck',amt:inc.youCheck,counted:true,hidden:!opts.all&&incHidden('pay')});});
  if(inc.partnerOn&&inc.partnerCheck>0&&CALD().f.partner)paydaysIn(S,E,'partner').forEach(function(d){out.push({date:d,kind:'inc',itype:'partner',key:'i:partner',name:'Partner’s pay',amt:inc.partnerCheck,counted:true,hidden:!opts.all&&incHidden('partner')});});
  if(inc.extraOn&&inc.rent>0&&CALD().rentDay){var rd=CALD().rentDay;monthsSpan(S,E,function(y,mo){var dt=new Date(y,mo,Math.min(rd,dim(y,mo)));if(dt>=S&&dt<E)out.push({date:dt,kind:'inc',itype:'rent',key:'i:rent',name:inc.extraName||'Rent received',amt:inc.rent,counted:true,moved:dt.getDate()!==rd,day:rd,hidden:!opts.all&&incHidden('rent')});});}
  CALD().inc.forEach(function(x){var d=parseISO(x.date);if(!d||d<S||d>=E)return;out.push({date:sod(d),kind:'inc',itype:x.type,key:'i:'+x.id,name:x.name||CAL_INC_T[x.type],amt:x.amount,counted:!!x.recv,recv:!!x.recv,entry:x,hidden:!opts.all&&incHidden(x.type)});});
  out.sort(function(a,b){return a.date-b.date||(a.kind==='inc'?-1:0)-(b.kind==='inc'?-1:0)||(a.name<b.name?-1:1);});
  return out;
}
function r2c(n){return Math.round(n*100)/100;}
function calTotals(items){
  var t={bills:0,debts:0,due:0,paid:0,left:0,billsLeft:0,debtsLeft:0,billsPaid:0,debtsPaid:0,income:0,n:0,hiddenN:0,by:{}};
  items.forEach(function(it){
    if(it.kind==='close')return;
    if(it.kind==='inc'){if(it.counted){if(it.hidden){t.hiddenN++;t.incomeHidden=r2c((t.incomeHidden||0)+it.amt);}else t.income+=it.amt;}return;}
    if(it.hidden){t.hiddenN++;return;}
    t.n++;var isB=it.cat==='bill';
    if(isB)t.bills+=it.amt;else t.debts+=it.amt;
    if(it.paid){t.paid+=it.amt;if(isB)t.billsPaid+=it.amt;else t.debtsPaid+=it.amt;}else{t.left+=it.amt;if(isB)t.billsLeft+=it.amt;else t.debtsLeft+=it.amt;}
    var b=t.by[it.key]||(t.by[it.key]={key:it.key,name:it.name,cat:it.cat,grp:it.grp,n:0,amt:0,paid:0,est:false});b.n++;b.amt+=it.amt;if(it.paid)b.paid+=it.amt;if(it.est)b.est=true;
  });
  ['bills','debts','due','paid','left','billsLeft','debtsLeft','billsPaid','debtsPaid','income'].forEach(function(k){t[k]=r2c(t[k]);});
  t.due=r2c(t.bills+t.debts);
  return t;
}
function calRange(S,E,opts){var items=calItems(S,E,opts);return {items:items,tot:calTotals(items)};}
function leftOffBills(){return data.bills.filter(function(b){return !billDated(b);});}
/* pay periods: each paycheck covers the days until the next one */

/* bills by month on Accounts: bills + fixed payments, each occurrence with its own paid mark */
function monthBills(y,m){var S=new Date(y,m,1),E=new Date(y,m+1,1),all=calItems(S,E),items=all.filter(function(it){return (it.cat==='bill'||it.kind==='debt')&&!it.hidden;}),hid=all.filter(function(it){return (it.cat==='bill'||it.kind==='debt')&&it.hidden;}).length;var t=calTotals(items);   /* V3.2 batch 3: card and loan plan payments too (same totals as the Calendar month) */return {S:S,items:items,left:t.left,paid:t.paid,total:t.due,hid:hid};}
/* early payments: show the next date when this one is paid and the next is within 7 days */
function billRowOcc(key,now){
  now=sod(now||today);var S=addDays(now,-400),E=addDays(now,400),list=calItems(S,E,{all:true}).filter(function(it){return it.key===key&&it.cat==='bill';});
  var cur=null,nxt=null;list.forEach(function(it){if(it.date<=now)cur=it;else if(!nxt)nxt=it;});
  if(!cur)return {show:nxt,cur:null,next:nxt,early:false};
  if(cur.paid&&nxt&&diffDays(now,nxt.date)<=7)return {show:nxt,cur:cur,next:nxt,early:true};
  return {show:cur,cur:cur,next:nxt,early:false};
}


/* ---------------- Calendar tab UI ---------------- */
var CAL={y:today.getFullYear(),m:today.getMonth(),day:null,preset:'payday',rs:null,re:null,pick:0};
function calShort(n){if(n>=0.005&&n<0.995)return money2(n);n=Math.round(n);   /* V4.3.6: a day with under $1 due shows $0.40, not $0 */if(n>=10000)return '$'+Math.round(n/1000)+'k';if(n>=1000)return '$'+(Math.round(n/100)/10)+'k';return '$'+n;}
function calPresetRange(k){
  var t=today,c=payCtx('you');
  if(k==='payday'){var np=c?nextAfter(c,t):null;if(np)return [t,np];k='month';}
  if(k==='2w')return [t,addDays(t,14)];
  if(k==='30')return [t,addDays(t,30)];
  if(k==='month')return [t,new Date(t.getFullYear(),t.getMonth()+1,1)];
  if(k==='custom'&&CAL.rs&&CAL.re)return [CAL.rs,addDays(CAL.re,1)];
  return null;
}
function dLong(d){return d.toLocaleDateString('en-US',{weekday:'long',month:'short',day:'numeric'});}
function dS(d){return d.toLocaleDateString('en-US',{month:'short',day:'numeric'});}
function levelOf(n){return n<=0?0:(n<100?1:(n<500?2:3));}
function renderCal(){
  var D=CALD(),y=CAL.y,m=CAL.m,S=new Date(y,m,1),E=new Date(y,m+1,1),items=calItems(S,E),by={};
  items.forEach(function(it){var k=it.date.getDate();(by[k]=by[k]||[]).push(it);});
  var rg=calPresetRange(CAL.preset),rS=rg&&rg[0],rE=rg&&rg[1];
  /* ask once about paydays when they're still a guess */
  var ask='';
  if(data.settings.payEst&&!D.askPay&&data.income.youCheck>0){var c=payCtx('you'),np=c?nextPaycheck(c,today):null;ask='<div class="card calask" role="note"><b>Is your next payday '+(np?esc(dLong(np)):'set')+'?</b><p class="small">Paydays are a guess right now ('+esc(FREQ_LABEL[data.income.freq]||'')+'). Set the real date so the calendar lines up with your checks.</p><div class="acts"><button class="btn primary" type="button" data-calpay>Set my next payday</button><button class="btn" type="button" data-calpayok>That’s right</button></div></div>';}
  $('calAsk').innerHTML=ask;
  var h='<div class="cal-hd"><button class="icbtn" type="button" data-calm="-1" aria-label="Previous month">'+icon('chev')+'</button><h2 id="calT" aria-live="polite">'+esc(dMY(S))+'</h2><button class="icbtn" type="button" data-calm="1" aria-label="Next month">'+icon('chev')+'</button></div>';
  h+='<div class="cal-wk" aria-hidden="true"><span>S</span><span>M</span><span>T</span><span>W</span><span>T</span><span>F</span><span>S</span></div><div class="cal-grid" id="calGrid" role="group" aria-labelledby="calT">';
  for(var b=0;b<S.getDay();b++)h+='<span class="cd blank" aria-hidden="true"></span>';
  for(var dd=1;dd<=dim(y,m);dd++){
    var dt=new Date(y,m,dd),its=(by[dd]||[]).filter(function(x){return !x.hidden;}),due=0,left=0,nb=0,nd=0,pay=false,cl=false,allPaid=true,hasDue=false;
    its.forEach(function(x){if(x.kind==='inc'){if(x.key==='i:pay'||x.key==='i:partner')pay=true;return;}if(x.kind==='close'){cl=true;return;}hasDue=true;due+=x.amt;if(!x.paid){left+=x.amt;allPaid=false;}if(x.cat==='bill')nb++;else nd++;});
    var inR=rS&&dt>=rS&&dt<rE,isT=dt.getTime()===today.getTime(),sel=CAL.day&&CAL.day.getTime()===dt.getTime(),lv=levelOf(due);
    var lab=dS(dt)+(nb?', '+plural(nb,'bill'):'')+(nd?', '+plural(nd,'debt payment'):'')+(hasDue?', '+money0(due)+(allPaid?', all paid':(left<due-0.005?', '+money0(left)+' still due':'')):', nothing due')+(pay?', payday':'')+(cl?', card statement closes':'')+(isT?', today':'')+(inR?', in range':'');
    h+='<button type="button" class="cd l'+lv+(inR?' inr':'')+(isT?' tdy':'')+(hasDue&&allPaid?' allp':'')+'" data-cald="'+iso(dt)+'" aria-label="'+esc(lab)+'" aria-pressed="'+(!!sel)+'"><span class="cn">'+dd+'</span>'+(hasDue?'<span class="ca">'+(allPaid?'✓':calShort(left))+'</span>':'<span class="ca"></span>')+'<span class="cm">'+(pay?'<i class="mk-pay" aria-hidden="true">$</i>':'')+(cl?'<i class="mk-cl" aria-hidden="true">◇</i>':'')+'</span></button>';
  }
  h+='</div><div class="cal-leg" aria-label="Legend"><span><i class="sw l1" aria-hidden="true"></i>under $100</span><span><i class="sw l2" aria-hidden="true"></i>$100–$499</span><span><i class="sw l3" aria-hidden="true"></i>$500+</span><span><i class="mk-pay" aria-hidden="true">$</i> payday</span><span><i class="mk-cl" aria-hidden="true">◇</i> statement closes</span><span>✓ all paid</span></div><p class="small muted">Each day shows what’s still due. Darker means more is due. Swipe or use the arrows for other months.</p>';
  $('calCard').innerHTML=h;
  renderCalRange(rS,rE);renderCalDay();renderPeriods();renderCalSetup();
}
function renderCalRange(rS,rE){
  var P=[['payday','Until next payday'],['2w','Next 2 weeks'],['month','Rest of month'],['30','Next 30 days'],['custom','Pick days']];
  var h='<h2 id="calRH">How much is due</h2><div class="chips sm calpre" role="group" aria-labelledby="calRH">'+P.map(function(p){return '<button type="button" class="chip-btn" data-calp="'+p[0]+'" aria-pressed="'+(CAL.preset===p[0])+'">'+p[1]+'</button>';}).join('')+'</div>';
  if(CAL.preset==='custom'&&!(CAL.rs&&CAL.re))h+='<p class="calpick" role="status">'+(CAL.pick===1?'Now tap the last day.':'Tap the first day on the calendar, then the last day.')+'</p>';
  if(!rS){$('calRange').innerHTML=h;return;}
  var r=calRange(rS,rE),t=r.tot,hidN=t.hiddenN;
  h+='<p class="calrg num"><b>'+esc(dS(rS))+' – '+esc(dS(addDays(rE,-1)))+'</b> · '+plural(diffDays(rS,rE),'day')+'</p>';
  if(hidN)h+='<div class="calfb" role="status"><span>Filters hiding '+plural(hidN,'item')+'</span><button class="btn mini" type="button" data-calfr>Show all</button></div>';
  h+='<div class="caltot"><div><span class="lab">Still due</span><b class="num" id="calLeft">'+money0(t.left)+'</b></div><div><span class="lab">Already paid</span><b class="num" id="calPaid">'+money0(t.paid)+'</b></div><div><span class="lab">Total</span><b class="num" id="calDue">'+money0(t.due)+'</b></div></div>';
  h+='<ul class="cf calsplit"><li><span>Bills</span><span class="v num" id="calBills">'+money0(t.bills)+(t.billsPaid?' <small>('+money0(t.billsPaid)+' paid)</small>':'')+'</span></li><li><span>Card and loan payments</span><span class="v num" id="calDebts">'+money0(t.debts)+(t.debtsPaid?' <small>('+money0(t.debtsPaid)+' paid)</small>':'')+'</span></li><li><span>Coming in</span><span class="v num" id="calInc">'+money0(t.income)+'</span></li></ul>';
  if(t.income>0)h+='<p class="small">After everything due, '+(t.income-t.due>=0?'<b>'+money0(t.income-t.due)+'</b> is left from what comes in.':'what’s due is <b>'+money0(t.due-t.income)+' more</b> than what comes in in these days.')+'</p>';
  var by=Object.keys(t.by).map(function(k){return t.by[k];}).sort(function(a,b){return b.amt-a.amt;});
  h+='<details class="calby"'+(by.length<=6?' open':'')+'><summary>By item ('+by.length+')</summary><ul class="cf">'+by.map(function(b){return '<li><span>'+esc(b.name)+(b.n>1?' ×'+b.n:'')+'<small class="muted"> · '+esc(CAL_GLAB[b.grp]||'')+(b.est?' · estimate':'')+'</small></span><span class="v num">'+money0(b.amt)+(b.paid>=b.amt-0.005&&b.amt>0?' <small>paid</small>':(b.paid>0?' <small>'+money0(b.paid)+' paid</small>':''))+'</span></li>';}).join('')+'</ul></details>';
  var lo=leftOffBills().length;if(lo)h+='<p class="small warnline" role="note">'+plural(lo,'bill')+' left off until '+(lo===1?'it has':'they have')+' a due day. <button type="button" class="lnk" data-calsetup>Add due days</button></p>';
  h+=filtersHtml();
  h+='<p class="small muted">Card and loan payments come from your payoff plan. Ones due earlier this month count as already paid unless you mark them not paid. Overtime, side income and one-time money count only once received.</p>';
  $('calRange').innerHTML=h;
}
function filtersHtml(){
  var f=CALD().f,keys={};
  data.bills.forEach(function(b){if(billDated(b)){var g=billGrp(b);(keys[g]=keys[g]||[]).push([billKey(b),b.name]);}});
  fixedDebts().forEach(function(d){var g=d.kind==='mortgage'?'housing':'loans';(keys[g]=keys[g]||[]).push(['d:'+d.id,d.name]);});
  planList().forEach(function(d){if(d.balance>0.005){var g=d.kind==='card'?'cards':'loans';(keys[g]=keys[g]||[]).push(['d:'+d.id,d.name]);}});
  var h='<details class="calf" id="calF"><summary>Filters</summary>';
  CAL_GROUPS.forEach(function(g){var ks=keys[g[0]];if(!ks)return;var on=f.g[g[0]]!==0;
    h+='<div class="cfg"><button type="button" class="chip-btn" data-calg="'+g[0]+'" aria-pressed="'+on+'">'+esc(g[1])+'</button><div class="cfi">'+ks.map(function(k){var id='cf_'+k[0].replace(/[^a-z0-9]/gi,'_');return '<label class="chkrow" for="'+id+'"><input type="checkbox" id="'+id+'" data-cali="'+esc(k[0])+'"'+(on&&f.i[k[0]]!==0?' checked':'')+(on?'':' disabled')+'><span>'+esc(k[1])+'</span></label>';}).join('')+'</div></div>';});
  var tys=calIncTypes(),fit=CALD().f.it||{};
  if(tys.length)h+='<div class="cfg cfinc"><p class="lbl0" id="cfIncL">Money coming in</p><div class="cfi" role="group" aria-labelledby="cfIncL">'+tys.map(function(t){var id='cfit_'+t[0];return '<label class="chkrow" for="'+id+'"><input type="checkbox" id="'+id+'" data-calit="'+t[0]+'"'+(fit[t[0]]!==0?' checked':'')+'><span>'+esc(t[1])+'</span></label>';}).join('')+'</div></div>';
  if(data.income.partnerOn&&data.income.partnerCheck>0)h+='<label class="chkrow" for="cfPartner"><input type="checkbox" id="cfPartner" data-calpartner'+(f.partner?' checked':'')+'><span>Count partner’s pay</span></label>'+(f.partner&&!CALD().pAnchor?'<p class="small warnline">Add the partner’s next payday below so their checks show up.</p>':'');
  return h+'</details>';
}
function renderCalDay(){
  var box=$('calDay');if(!CAL.day){box.hidden=true;box.innerHTML='';return;}box.hidden=false;
  var d=CAL.day,its=calItems(d,addDays(d,1));
  var h='<h2 id="calDH" tabindex="-1">'+esc(dLong(d))+'</h2>';
  if(!its.length)h+='<p class="muted" style="margin-top:6px">Nothing due this day.</p>';
  h+='<ul class="calitems">'+its.map(function(it){
    var mv=it.moved?'<div class="small mvnote">Due the '+ord(it.day)+'. This month ends on the '+ord(it.date.getDate())+', so it shows here.</div>':'';
    if(it.kind==='inc')return '<li class="ci inc"><div class="ci-t"><b>'+esc(it.name)+'</b> <span class="num">+'+money0(it.amt)+'</span>'+(it.entry&&!it.recv?'<div class="small muted">Not received yet, so not counted.</div>':'')+mv+'</div>'+(it.entry?'<button type="button" class="btn mini" data-calrecv="'+esc(it.entry.id)+'" aria-pressed="'+(!!it.recv)+'">'+(it.recv?'Received ✓':'Mark received')+'</button>':'')+'</li>';
    if(it.kind==='close')return '<li class="ci cl"><div class="ci-t"><b>◇ '+esc(it.name)+' statement closes</b><div class="small">Not a due date. Card companies report your balance today. Paying before this date keeps the reported balance lower'+(it.debt.limit>0?'; under '+money0(it.debt.limit*0.3)+' keeps it under 30%.':'.')+'</div>'+mv+'</div></li>';
    var sub=it.kind==='debt'?it.sub:(it.kind==='fixed'?'Fixed payment':(CAL_GLAB[it.grp]+(it.est?' · estimate':(it.real?' · real amount':''))));
    return '<li class="ci'+(it.paid?' paid':'')+(it.hidden?' hid':'')+'"><button type="button" class="ci-b" data-calpaid="'+esc(it.okey)+'" aria-pressed="'+(!!it.paid)+'" aria-label="'+esc(it.name+', '+money0(it.amt)+(it.paid?', paid. Tap to mark not paid':', not paid. Tap to mark paid'))+'"><span class="ci-box" aria-hidden="true">'+(it.paid?'✓':'')+'</span><span class="ci-t"><b>'+esc(it.name)+'</b><span class="small">'+esc(sub)+(pastDue(it)?' · past due date':'')+(it.hidden?' · hidden by filters':'')+'</span></span><span class="num ci-a">'+money0(it.amt)+'</span></button>'+mv+(it.vary?'<button type="button" class="lnk" data-calov="'+esc(it.key)+'" data-ym="'+ymOf(it.date)+'">'+(it.real?'Change ':'Enter ')+'the real amount for '+esc(it.date.toLocaleDateString('en-US',{month:'long'}))+'</button>':'')+'</li>';
  }).join('')+'</ul>';
  h+='<div class="acts" style="grid-template-columns:1fr"><button class="btn" type="button" data-calinc="'+iso(d)+'">Add money received this day</button></div>';
  box.innerHTML=h;
}

function billWhen(b){var m=billMeta(b),f=b.freq;if(f==='paycheck')return 'every payday';if(f==='monthly')return m.day?'the '+ord(m.day)+' of each month':'';if(f==='semimonthly')return m.day?'the '+ord(m.day)+' and '+ord(m.day<=15?m.day+15:m.day-15):'';if(!m.next)return '';var lab=(CAL_FREQ.filter(function(x){return x[0]===f;})[0]||['',''])[1].toLowerCase();return lab+', next '+dS(parseISO(m.next));}
function renderCalSetup(){
  var D=CALD(),inc=data.income,h='<h2 id="calSH">Bills on the calendar</h2>';
  if(!data.bills.length)h+='<p class="muted" style="margin-top:6px">No bills yet.</p>';
  h+='<ul class="calbl">'+data.bills.map(function(b,i){var w=billWhen(b);return '<li><button type="button" class="qrow" data-calbill="'+i+'"><span><b>'+esc(b.name)+'</b><span class="small'+(w?' muted':' needday')+'">'+(w?esc(fm(b.entered!=null?b.entered:b.amount)+' · '+w+' · '+CAL_GLAB[billGrp(b)]+(billMeta(b).vary?' · varies':'')):'Needs a due day')+'</span></span>'+icon('chev')+'</button></li>';}).join('')+'</ul>';
  h+='<div class="acts" style="grid-template-columns:1fr"><button class="btn" type="button" data-edit="bills">Add or change bills</button></div>';
  h+='<h3 class="mh" style="margin-top:18px"><span>Money coming in</span></h3><ul class="cf">';
  h+='<li><span>Paycheck'+(inc.youCheck>0?' · <span class="nw">take-home</span> per check <span class="nw">'+money0(inc.youCheck)+'</span>':'')+'<small class="muted"> · '+esc(FREQ_LABEL[inc.freq]||'')+(data.settings.payEst?' · payday is a guess':'')+'</small></span><button class="btn mini" type="button" data-calpay>Payday</button></li>';
  if(inc.extraOn&&inc.rent>0)h+='<li><span>'+esc(inc.extraName||'Rent received')+' · '+money0(inc.rent)+'/mo<small class="'+(D.rentDay?'muted':'needday')+'"> · '+(D.rentDay?'the '+ord(D.rentDay):'Needs a day')+'</small></span><button class="btn mini" type="button" data-calrent>Day</button></li>';
  if(inc.partnerOn&&inc.partnerCheck>0)h+='<li><span>Partner’s pay · '+money0(inc.partnerCheck)+'<small class="muted"> · '+(D.f.partner?'counted':'not counted (turn on in Filters)')+(D.pAnchor?' · next '+esc(dS(parseISO(D.pAnchor))):' · needs next payday')+'</small></span><button class="btn mini" type="button" data-calpanchor>Payday</button></li>';
  h+='</ul>';
  var rec=D.inc.slice().sort(function(a,b){return a.date<b.date?1:-1;}).slice(0,8);
  if(rec.length)h+='<ul class="cf">'+rec.map(function(x){return '<li><span>'+esc(x.name||CAL_INC_T[x.type])+'<small class="muted"> · '+esc(CAL_INC_T[x.type])+' · '+esc(dS(parseISO(x.date)))+(x.recv?' · received':' · not received yet')+'</small></span><span class="v num">'+money0(x.amount)+'</span></li>';}).join('')+'</ul>';
  h+='<div class="acts" style="grid-template-columns:1fr"><button class="btn" type="button" data-calinc="'+iso(today)+'">Add money received (overtime, side income, one-time)</button></div>';
  $('calSetup').innerHTML=h;
}
/* ---------- sheets ---------- */
function selOpts(opts,val){return opts.map(function(o){return '<option value="'+o[0]+'"'+(o[0]===val?' selected':'')+'>'+esc(o[1])+'</option>';}).join('');}
function openBillCal(i){
  var b=data.bills[i];if(!b)return;var m=billMeta(b),key=billKey(b);
  function body(f){var need=f==='paycheck'?'':(f==='monthly'||f==='semimonthly'?'day':'next');
    return '<div class="f"><label for="cbFreq">How often</label><select id="cbFreq">'+selOpts(CAL_FREQ,f)+'</select></div>'+
    fld('cbAmt','Amount each time',b.entered!=null?b.entered:b.amount,{ph:'e.g. 120'})+
    '<div id="cbDayBox"'+(need==='day'?'':' hidden')+'>'+fld('cbDay','Due day (1 to 31)',m.day||'',{mode:'numeric',ph:'e.g. 15',hint:'Days 29 to 31 move to the last day of shorter months.'})+'</div>'+
    '<div id="cbNextBox"'+(need==='next'?'':' hidden')+'>'+fld('cbNext','Next due date',m.next||'',{type:'date',hint:'The date of the next charge. We repeat it from there.'})+'</div>'+
    '<p class="small muted" id="cbPayN"'+(need===''?'':' hidden')+'>Shows on each payday.</p>'+
    '<div class="f"><label for="cbGrp">Group</label><select id="cbGrp">'+selOpts(CAL_GROUPS.filter(function(g){return g[0]!=='cards'&&g[0]!=='loans';}),billGrp(b))+'</select></div>'+
    chkHtml('cbVary','Changes month to month (use as an estimate, enter the real amount when it comes)',!!m.vary);}
  openSheet(b.name,body(b.freq),function(){
    var f=$('cbFreq').value,need=f==='paycheck'?'':(f==='monthly'||f==='semimonthly'?'day':'next'),ok=true,first=null;
    ['cbAmt','cbDay','cbNext'].forEach(function(id){setErr(id,'');});
    var a=parseMoney($('cbAmt').value,{required:true});if(!a.ok){setErr('cbAmt',a.err);ok=false;first=first||'cbAmt';}
    var dv=null,nv=null;
    if(need==='day'){var dd=parseMoney($('cbDay').value,{required:true,min:1,max:31,whole:true,unit:'day'});if(!dd.ok){setErr('cbDay',String($('cbDay').value).trim()?dd.err:'Add the due day (1 to 31)');ok=false;first=first||'cbDay';}else dv=dd.val;}
    if(need==='next'){nv=parseISO($('cbNext').value);if(!nv){setErr('cbNext','Pick the next due date');ok=false;first=first||'cbNext';}}
    if(!ok){var fe=$(first);if(fe){fe.focus();fe.scrollIntoView({block:'center'});}return false;}
    b.freq=f;b.entered=a.val;b.amount=billMonthly(a.val,f,pyOf(data.income.freq));b.fq=0;
    var nm=Object.assign({},m);delete nm.day;delete nm.next;if(dv)nm.day=dv;if(nv)nm.next=iso(nv);nm.grp=$('cbGrp').value;if($('cbVary').checked)nm.vary=1;else delete nm.vary;
    CALD().bm[key]=nm;v3Save();commit('Saved '+b.name);
  },{ok:'Save'});
  $('cbFreq').onchange=function(){var f=this.value,need=f==='paycheck'?'':(f==='monthly'||f==='semimonthly'?'day':'next');$('cbDayBox').hidden=need!=='day';$('cbNextBox').hidden=need!=='next';$('cbPayN').hidden=need!=='';};
}
function openBillMonth(key,ym){
  var b=data.bills.filter(function(x){return billKey(x)===key;})[0];if(!b)return;var m=CALD().bm[key]||(CALD().bm[key]={}),cur=m.ov&&m.ov[ym];
  var dt=new Date(+ym.slice(0,4),+ym.slice(5)-1,1),mon=dt.toLocaleDateString('en-US',{month:'long',year:'numeric'});
  openSheet(b.name+': '+mon,fld('boAmt','Real amount for '+mon,cur!=null?cur:'',{ph:'e.g. '+Math.round(b.entered||b.amount||0),hint:'From the bill. It replaces the estimate ('+fm(b.entered!=null?b.entered:b.amount)+') for '+mon+' only.'}),function(){
    var a=parseMoney($('boAmt').value,{required:true});if(!a.ok){setErr('boAmt',a.err);$('boAmt').focus();return false;}
    m.ov=m.ov||{};m.ov[ym]=a.val;v3Save();commit(b.name+': '+fm(a.val)+' for '+mon);
  },{ok:'Save',extra:cur!=null?'<button class="btn quiet" type="button" id="boClr">Use the estimate again</button>':''});
  var c=$('boClr');if(c)c.onclick=function(){delete m.ov[ym];$('sheet').close();v3Save();commit('Back to the estimate for '+mon);};
}
function openIncome(dIso){
  openSheet('Money received','<div class="f"><label for="inType">Type</label><select id="inType">'+selOpts([['ot','Overtime'],['side','Side income'],['once','One-time'],['other','Other income']],'ot')+'</select></div>'+fld('inAmt','Amount received',''  ,{ph:'e.g. 250'})+fld('inDate','Date received',dIso||iso(today),{type:'date'})+fld('inName','Note (optional)','',{mode:'text',max:40})+chkHtml('inRecv','I’ve received it (only received money is counted)',true),function(){
    var a=parseMoney($('inAmt').value,{required:true}),d=parseISO($('inDate').value),ok=true;setErr('inAmt','');setErr('inDate','');
    if(!a.ok||!(a.val>0)){setErr('inAmt',a.ok?'Type an amount more than $0':a.err);ok=false;}if(!d){setErr('inDate','Pick the date');ok=false;}
    if(!ok){var f=document.querySelector('#sheet [aria-invalid="true"]');if(f)f.focus();return false;}
    CALD().inc.push({id:'i'+Date.now().toString(36),type:$('inType').value,name:$('inName').value.trim().slice(0,40),amount:a.val,date:iso(d),recv:$('inRecv').checked});v3Save();commit('Added '+money0(a.val));
  },{ok:'Add'});
}
function openDaySheet(kind){
  var D=CALD(),isR=kind==='rent';
  if(isR)openSheet('Day it comes in',fld('rdDay','Day of the month (1 to 31)',D.rentDay||'',{mode:'numeric',ph:'e.g. 1',hint:'Days 29 to 31 move to the last day of shorter months.'}),function(){var v=parseMoney($('rdDay').value,{required:true,min:1,max:31,whole:true,unit:'day'});if(!v.ok){setErr('rdDay',v.err);$('rdDay').focus();return false;}D.rentDay=v.val;v3Save();commit('Saved');},{ok:'Save'});
  else openSheet('Partner’s next payday',fld('paDay','Date of their next check',D.pAnchor||'',{type:'date',hint:'We repeat it '+(FREQ_LABEL[data.income.partnerFreq]||'')+' from this date.'}),function(){var d=parseISO($('paDay').value);if(!d){setErr('paDay','Pick a date');$('paDay').focus();return false;}D.pAnchor=iso(d);v3Save();commit('Saved');},{ok:'Save'});
}
/* ---------- events ---------- */
document.addEventListener('click',function(e){
  var t=e.target&&e.target.closest?e.target.closest('[data-calm],[data-cald],[data-calp],[data-calpaid],[data-calov],[data-calinc],[data-calrecv],[data-calbill],[data-calg],[data-calfr],[data-calsetup],[data-calpay],[data-calpayok],[data-calrent],[data-calpanchor],[data-mbm],[data-mbs],[data-mbpaid]'):null;if(!t)return;
  var ds=t.dataset;
  if(ds.calm){var m=CAL.m+(+ds.calm);CAL.y+=Math.floor(m/12);CAL.m=((m%12)+12)%12;renderCal();var b=document.querySelector('[data-calm="'+ds.calm+'"]');if(b)b.focus({preventScroll:true});return;}
  if(ds.cald){var d=sod(parseISO(ds.cald));
    if(CAL.preset==='custom'&&(!CAL.rs||!CAL.re||CAL.pick===1)){if(CAL.pick!==1){CAL.rs=d;CAL.re=null;CAL.pick=1;}else{if(d<CAL.rs){CAL.re=CAL.rs;CAL.rs=d;}else CAL.re=d;CAL.pick=0;}}
    CAL.day=d;renderCal();var c=document.querySelector('[data-cald="'+ds.cald+'"]');if(c)c.focus({preventScroll:true});return;}
  if(ds.calp){CAL.preset=ds.calp;if(ds.calp==='custom'){CAL.rs=null;CAL.re=null;CAL.pick=0;}renderCal();var p=document.querySelector('[data-calp="'+ds.calp+'"]');if(p)p.focus({preventScroll:true});return;}
  if(ds.calpaid){togglePaid(ds.calpaid);renderCal();var q=document.querySelector('[data-calpaid="'+CSS.escape(ds.calpaid)+'"]');if(q)q.focus({preventScroll:true});return;}
  if(ds.calov){openBillMonth(ds.calov,ds.ym);return;}
  if(ds.calinc){openIncome(ds.calinc);return;}
  if(ds.calrecv){var x=CALD().inc.filter(function(i){return i.id===ds.calrecv;})[0];if(x){x.recv=!x.recv;v3Save();renderCal();}return;}
  if(ds.calbill!==undefined){openBillCal(+ds.calbill);return;}
  if(ds.calg){var f=CALD().f;if(f.g[ds.calg]===0)delete f.g[ds.calg];else f.g[ds.calg]=0;v3Save();var op=$('calF')&&$('calF').open;renderCal();if(op&&$('calF'))$('calF').open=true;var g=document.querySelector('[data-calg="'+ds.calg+'"]');if(g)g.focus({preventScroll:true});return;}
  if(ds.calfr!==undefined){var f2=CALD().f;f2.g={};f2.i={};f2.it={};v3Save();renderCal();return;}
  if(ds.calsetup!==undefined){var s=$('calSetup');if(s)s.scrollIntoView({block:'start'});return;}
  if(ds.calpay!==undefined){CALD().askPay=1;v3Save();openPayday();return;}
  if(ds.calpayok!==undefined){CALD().askPay=1;data.settings.payEst=false;v3Save();commit('Payday confirmed');return;}
  if(ds.calrent!==undefined){openDaySheet('rent');return;}
  if(ds.calpanchor!==undefined){openDaySheet('partner');return;}
  if(ds.mbm){MB.mode=ds.mbm;if(ds.mbm!=='both')MB.off=0;renderBillMonths();var mb=document.querySelector('[data-mbm="'+ds.mbm+'"]');if(mb)mb.focus({preventScroll:true});return;}
  if(ds.mbs){MB.off+=(+ds.mbs);renderBillMonths();var ms=document.querySelector('[data-mbs="'+ds.mbs+'"]');if(ms)ms.focus({preventScroll:true});return;}
  if(ds.mbpaid){togglePaid(ds.mbpaid);renderBillMonths();var mp=document.querySelector('[data-mbpaid="'+CSS.escape(ds.mbpaid)+'"]');if(mp)mp.focus({preventScroll:true});return;}
},true);
document.addEventListener('change',function(e){var t=e.target;if(!t||!t.dataset)return;
  if(t.dataset.cali){var f=CALD().f;if(t.checked)delete f.i[t.dataset.cali];else f.i[t.dataset.cali]=0;v3Save();var id=t.id;renderCal();if($('calF'))$('calF').open=true;var n=$(id);if(n)n.focus({preventScroll:true});}
  else if(t.dataset.calit){var fi=CALD().f;fi.it=fi.it||{};if(t.checked)delete fi.it[t.dataset.calit];else fi.it[t.dataset.calit]=0;v3Save();var iid=t.id;renderCal();if($('calF'))$('calF').open=true;var ni=$(iid);if(ni)ni.focus({preventScroll:true});}
  else if(t.dataset.calpartner!==undefined){CALD().f.partner=t.checked;v3Save();renderCal();if($('calF'))$('calF').open=true;var p=$('cfPartner');if(p)p.focus({preventScroll:true});}
},true);
/* swipe between months (no animation, so reduced motion is respected by design) */
(function(){var x0=null,y0=null;document.addEventListener('touchstart',function(e){var g=e.target.closest&&e.target.closest('#calGrid');if(!g){x0=null;return;}x0=e.touches[0].clientX;y0=e.touches[0].clientY;},{passive:true});
  document.addEventListener('touchend',function(e){if(x0===null)return;var dx=e.changedTouches[0].clientX-x0,dy=e.changedTouches[0].clientY-y0;x0=null;if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.5){var m=CAL.m+(dx<0?1:-1);CAL.y+=Math.floor(m/12);CAL.m=((m%12)+12)%12;renderCal();}},{passive:true});})();
/* ---------- Accounts: bills by month ---------- */
var MB={mode:'this',off:0};

function mbRow(it,early){
  var sd=v41Due(it.date,it.paid);   /* V41-12: status word + colored edge, no icons */
  var sub=(early?'Next due · counts in '+it.date.toLocaleDateString('en-US',{month:'long'})+' · ':'')+(it.kind==='debt'?(it.extra?'Card/loan payment · plan':'Card/loan payment · minimum')+(it.past?' · earlier this month':''):(it.kind==='fixed'?'Fixed payment':CAL_GLAB[it.grp]))+(it.est?' · estimate':'')+(it.moved?' · moved from the '+ord(it.day)+' (short month)':'');
  var when=sd.st==='plain'?'':esc(dS(it.date))+' · ';
  return '<li class="mb-row'+(it.paid?' paid':'')+(early?' early':'')+'" data-state="'+sd.st+'"><button type="button" class="ci-b" data-mbpaid="'+esc(it.okey)+'" aria-pressed="'+(!!it.paid)+'" aria-label="'+esc(it.name+', due '+dS(it.date)+', '+money0(it.amt)+(it.paid?', paid. Tap to mark not paid':', not paid. Tap to mark paid'))+'"><span class="ci-t"><b>'+esc(it.name)+'</b><span class="small">'+v41Pill(sd.st,sd.word)+' '+when+esc(sub)+'<span class="num ci-a">'+money0(it.amt)+'</span></span></span></button></li>';
}
var _renderMoney31=renderMoney;
renderMoney=function(){
  _renderMoney31();
  var bc=$('billsCard'),bm=$('billMonths');
  if(!bm&&bc){bm=document.createElement('div');bm.className='card';bm.id='billMonths';var cc=$('cashCard')||bc;cc.parentNode.insertBefore(bm,cc);}   /* V3.2 cleaner Accounts: bills by month first, then the income math */
  if(bm){bm.hidden=!data.bills.length&&!fixedDebts().length&&!planList().some(function(d){return d.balance>0.005;});if(!bm.hidden)renderBillMonths();}
};
/* ---------- V3.2: one paid mark per due date, shared by Calendar, Accounts (Bills by month) and Today's checklist.
   Marking a card or loan payment paid asks "Lower balance?"; yes logs the payment the same way Today's checklist does. ---------- */
function calItemByOkey(okey){var m=/\|(\d{4}-\d\d-\d\d)$/.exec(String(okey||''));if(!m)return null;var d=parseISO(m[1]),r=null;if(!d)return null;
  calItems(d,addDays(d,1),{all:true}).forEach(function(it){if(it.okey===okey)r=it;});return r;}
var LOW=null;
function togglePaid(okey){
  var p=CALD().paid,it=calItemByOkey(okey),d=it&&it.debt;
  var U=CALD().unp||(CALD().unp={});
  if(it?it.paid:p[okey]){
    delete p[okey];if(it&&it.past)U[okey]=1;v3Save();
    var ck=d?iso(it.date)+'|'+d.id:null,c=ck?data.checked[ck]:null;
    if(c){undoEntry(c.hid);delete data.checked[ck];commit('Marked not paid. '+d.name.split(' (')[0]+' balance put back to '+amt35(d.balance)+'.');}
    lowHide();return;
  }
  p[okey]=1;var wasPast=!!(it&&it.past);delete U[okey];v3Save();
  if(wasPast){lowHide();return;}   /* earlier this month: the balance you typed already reflects it */
  if(d&&d.balance!==null&&d.balance>0.005&&it.amt>0)lowAsk(okey,it);else lowHide();
}
function lowBox(){var b=$('lowAsk');if(!b){b=document.createElement('div');b.id='lowAsk';b.className='lowask';b.setAttribute('role','region');b.setAttribute('aria-label','Lower balance?');b.setAttribute('aria-live','polite');b.hidden=true;document.body.appendChild(b);}return b;}
function lowAsk(okey,it){
  var d=it.debt,amt=Math.round(Math.min(it.amt,d.balance)*100)/100,after=Math.max(0,Math.round((d.balance-amt)*100)/100);LOW={okey:okey,id:d.id,amt:amt,date:iso(it.date)};
  var b=lowBox();b.innerHTML='<p><b>Lower balance?</b> You marked '+esc(d.name)+' '+amt35(amt)+' paid for '+esc(dS(it.date))+'. Lower its balance from '+amt35(d.balance)+' to '+amt35(after)+'?</p>'+
    '<div class="acts"><button type="button" class="btn primary" data-lowyes>Lower balance</button><button type="button" class="btn" data-lowno>Not now</button></div>';
  b.hidden=false;var y=b.querySelector('[data-lowyes]');if(y)setTimeout(function(){y.focus({preventScroll:true});},30);
}
function lowHide(){var b=$('lowAsk');if(b){b.hidden=true;b.innerHTML='';}LOW=null;}
function lowYes(){
  if(!LOW)return;var L=LOW,d=debtById(L.id);lowHide();if(!d||d.balance===null)return;
  var amt=Math.round(Math.min(L.amt,d.balance)*100)/100;if(!(amt>0))return;
  var h=applyPayment(d,amt,iso(today),'Marked paid on the calendar');
  data.checked[L.date+'|'+d.id]={hid:h.id,debtId:d.id,name:d.name,amount:amt,date:L.date,fixed:h.fixed};
  var wins=newWins();save();renderAll();
  toast('Balance lowered to '+amt35(d.balance),{undo:function(){undoEntry(h.id);delete data.checked[L.date+'|'+d.id];save();renderAll();}});
  celebrateQueue(wins);
}
document.addEventListener('click',function(e){var t=e.target&&e.target.closest?e.target.closest('[data-lowyes],[data-lowno]'):null;if(!t)return;e.preventDefault();
  if(t.hasAttribute('data-lowyes'))lowYes();else lowHide();},true);
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&LOW)lowHide();});
/* Accounts: "Jump to" chips */
document.addEventListener('click',function(e){var t=e.target&&e.target.closest?e.target.closest('[data-jump]'):null;if(!t)return;var h=$(t.dataset.jump);if(!h)return;e.preventDefault();
  var y=h.getBoundingClientRect().top+scrollY-64;window.scrollTo({top:Math.max(0,y),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
  if(!h.hasAttribute('tabindex'))h.setAttribute('tabindex','-1');h.focus({preventScroll:true});});
var _showTab32low=showTab;showTab=function(){lowHide();return _showTab32low.apply(this,arguments);};
/* income types that can show up for this household (for the Filters panel) */
function calIncTypes(){var inc=data.income,have={};if(inc.youCheck>0)have.pay=1;if(inc.partnerOn&&inc.partnerCheck>0&&CALD().f.partner)have.partner=1;if(inc.extraOn&&inc.rent>0&&CALD().rentDay)have.rent=1;
  CALD().inc.forEach(function(x){have[x.type]=1;});return CAL_ITYPES.filter(function(t){return have[t[0]];});}
/* ---------- pay periods (V3.2 review fixes, rule from Nov 24 8:33 PM steering) ----------
   Totals match the period's list exactly, from the period start (not from today):
   - items marked paid count under "Already paid" (whatever their date);
   - unpaid items count under "Still due"; ones whose date has passed get a "past due date" tag, never dropped.
   Bills left off for want of a due day are always mentioned; never a plain "Covered". */
function payPeriods(n){
  var c=payCtx('you');if(!c||!(data.income.youCheck>0))return [];
  var p0=nextPaycheck(c,addDays(today,-40)),last=null,g=0;while(p0&&p0<=today&&g<60){last=p0;p0=nextAfter(c,p0);g++;}
  var st=last||nextPaycheck(c,today),out=[];
  for(var i=0;i<n&&st;i++){var nx=nextAfter(c,st),r=calRange(st,nx),t=r.tot,inc=t.income,cur=st<=today&&today<nx,pdN=0,pdA=0;
    r.items.forEach(function(it){if(it.kind==='inc'||it.kind==='close'||it.hidden||it.paid)return;if(it.date<today){pdN++;pdA+=it.amt;}});
    var due=t.due;
    out.push({start:st,end:nx,cur:cur,income:inc,due:due,bills:t.bills,debts:t.debts,paid:t.paid,still:t.left,pastDueN:pdN,pastDueAmt:r2c(pdA),left:r2c(inc-due),tight:due>inc+0.005,close:!(due>inc+0.005)&&due>=0.9*inc-1e-9&&due>0,items:r.items,tot:t});st=nx;}
  return out;
}
function negM(v){return v>0.005?'−'+money0(v):money0(0);}
function renderPeriods(){
  var ps=payPeriods(4),box=$('calPeriods');
  if(!ps.length){box.innerHTML='<h2>Pay periods</h2><p class="muted" style="margin-top:6px">Add your take-home per check and your next payday to see what each check has to cover.</p><div class="acts" style="grid-template-columns:1fr"><button class="btn" type="button" data-edit="payOne">Add your pay</button></div>';return;}
  var lo=leftOffBills().length,loTxt=lo?plural(lo,'bill')+' without a due day':'';
  var h='<h2>Pay periods</h2><p class="small muted">Each check and everything due from that payday to the next one.</p>';
  if(lo)h+='<p class="small warnline" role="note" id="ppLeftOff">'+plural(lo,'bill')+' left off until '+(lo===1?'it has':'they have')+' a due day, so these totals leave '+(lo===1?'it':'them')+' out. <button type="button" class="lnk" data-calsetup>Add due days</button></p>';
  h+='<ul class="pps">'+ps.map(function(p){
    var flag=p.tight?'<span class="badge2 bad">Tight: due is more than comes in</span>':(p.close?'<span class="badge2 warn">Close: 90% or more of this check</span>':'<span class="badge2 ok">'+(lo?'Covered, not counting '+esc(loTxt):'Covered')+'</span>');
    var rows='<li><span>Coming in</span><span class="v num">'+money0(p.income)+'</span></li>';
    rows+='<li><span>Bills</span><span class="v num">'+negM(p.bills)+'</span></li><li><span>Card and loan payments</span><span class="v num">'+negM(p.debts)+'</span></li>';
    rows+='<li class="pp-split"><span class="small">Already paid '+money0(p.paid)+' · Still due '+money0(p.still)+'</span><span></span></li>';
    rows+='<li><span><b>Left after them</b></span><span class="v num"><b>'+(p.left<0?'−'+money0(-p.left):money0(p.left))+'</b></span></li>';
    var note=p.pastDueN?'<p class="small muted pp-note"><span class="pastdue">past due date</span> '+plural(p.pastDueN,'item')+' ('+money0(p.pastDueAmt)+') '+(p.pastDueN===1?'is':'are')+' past '+(p.pastDueN===1?'its':'their')+' due date and not marked paid, so '+(p.pastDueN===1?'it’s':'they’re')+' still counted as due.</p>':'';
    return '<li class="pp'+(p.tight?' tight':(p.close?' close':''))+(p.cur?' cur':'')+'"><div class="pp-h"><b>'+esc(dS(p.start))+' check'+(p.cur?' (now)':'')+'</b>'+flag+'</div><div class="small">'+esc(dS(p.start))+' – '+esc(dS(addDays(p.end,-1)))+'</div><ul class="cf">'+rows+'</ul>'+note+'</li>';}).join('')+'</ul>';
  box.innerHTML=h;
}
function pastDue(it){return !it.paid&&it.date<today&&it.kind!=='inc'&&it.kind!=='close';}
/* ---------- Bills by month (V3.2 review fixes): one-row month switcher; unpaid by date, paid collapsed at the bottom ---------- */
MB.po=MB.po||{};
function renderBillMonths(){
  var box=$('billMonths');if(!box)return;
  var base=new Date(today.getFullYear(),today.getMonth()+MB.off+(MB.mode==='next'?1:0),1),months=MB.mode==='both'?[base,new Date(base.getFullYear(),base.getMonth()+1,1)]:[base];
  var h='<h2 id="mbH">Bills by month</h2><p class="small muted" id="mbSub">Bills, fixed payments, and the card and loan payments in your plan.</p><div class="mb-sw"><button class="icbtn" type="button" data-mbs="-1" aria-label="Earlier month"'+(MB.off<=0&&MB.mode!=='next'?' disabled':'')+'>'+icon('chev')+'</button>'+
    '<div class="seg3" role="group" aria-labelledby="mbH"><button type="button" data-mbm="this" aria-pressed="'+(MB.mode==='this')+'">This month</button><button type="button" data-mbm="next" aria-pressed="'+(MB.mode==='next')+'">Next month</button><button type="button" data-mbm="both" aria-pressed="'+(MB.mode==='both')+'" aria-label="This month and next">Both</button></div>'+
    '<button class="icbtn" type="button" data-mbs="1" aria-label="Later month">'+icon('chev')+'</button></div>';
  var allLeft=0;
  months.forEach(function(S){
    var mb=monthBills(S.getFullYear(),S.getMonth()),ym=ymOf(S),isCur=S.getFullYear()===today.getFullYear()&&S.getMonth()===today.getMonth();allLeft+=mb.left;
    var rows=mb.items.map(function(it){return {it:it,early:false};});
    if(isCur){var keys={};mb.items.forEach(function(it){keys[it.key]=1;});
      Object.keys(keys).forEach(function(k){var r=billRowOcc(k,today);if(r.early&&r.show&&r.show.date>=new Date(S.getFullYear(),S.getMonth()+1,1))rows.push({it:r.show,early:true});});}
    var un=rows.filter(function(r){return !r.it.paid;}),pd=rows.filter(function(r){return r.it.paid;});
    un.sort(function(a,b){return a.it.date-b.it.date;});pd.sort(function(a,b){return a.it.date-b.it.date;});
    var pdSum=pd.reduce(function(t,r){return t+(r.early?0:r.it.amt);},0);
    h+='<section class="mb-sec" aria-labelledby="mb-'+ym+'"><h3 class="mh" id="mb-'+ym+'"><span>'+esc(dMY(S))+'</span></h3><p class="mb-tot num" data-mbtot="'+ym+'"><span class="nw">Left this month <b>'+money0(mb.left)+'</b></span> · <span class="nw">Paid '+money0(mb.paid)+'</span> · <span class="nw">Total '+money0(mb.total)+'</span></p><ul class="mb-list">';
    h+=un.map(function(r){return mbRow(r.it,r.early);}).join('');
    if(!rows.length)h+='<li class="muted small">No dated bills this month.</li>';
    else if(!un.length)h+='<li class="muted small mb-done">Everything this month is paid.</li>';
    h+='</ul>';
    if(mb.hid)h+='<p class="small muted mb-hid">'+plural(mb.hid,'item')+' hidden by your Calendar filters.</p>';
    if(pd.length)h+='<details class="mb-paid" data-mbpg="'+ym+'"'+(MB.po[ym]?' open':'')+'><summary>Paid ('+pd.length+') · '+money0(pdSum)+'</summary><ul class="mb-list">'+pd.map(function(r){return mbRow(r.it,r.early);}).join('')+'</ul></details>';
    h+='</section>';
  });
  if(MB.mode==='both')h+='<p class="mb-all num">Left to pay in both months: <b id="mbAll">'+money0(allLeft)+'</b></p>';
  var lo=leftOffBills().length;if(lo)h+='<p class="small warnline" role="note">'+plural(lo,'bill')+' need'+(lo===1?'s':'')+' a due day before '+(lo===1?'it shows':'they show')+' here. <button type="button" class="lnk" data-calgo data-calsetup>Add due days on Calendar</button></p>';
  box.innerHTML=h;
  box.querySelectorAll('details.mb-paid').forEach(function(d){d.addEventListener('toggle',function(){MB.po[d.dataset.mbpg]=d.open;});});
}
/* after a tap in Bills by month the row may have moved (to or from Paid): keep focus somewhere sensible */
document.addEventListener('click',function(e){var t=e.target&&e.target.closest?e.target.closest('[data-mbpaid]'):null;if(!t)return;var ok=t.dataset.mbpaid;
  setTimeout(function(){var q=document.querySelector('[data-mbpaid="'+CSS.escape(ok)+'"]');if(q&&!q.closest('details:not([open])'))return;var sec=q&&q.closest('.mb-sec'),sm=sec&&sec.querySelector('details.mb-paid summary');if(sm)sm.focus({preventScroll:true});},0);});
/* ---------- Today's checklist reads the same paid mark (V3.2 review D4) ----------
   A payment marked paid on the Calendar or Accounts (even with "Not now") shows checked on Today. Unchecking it there clears the mark.
   Only a checklist tick or "Lower balance" changes a balance, and never twice. */
var _checklist31=checklist;
checklist=function(){var cl=_checklist31.apply(this,arguments);
  (cl.items||[]).forEach(function(it){if(it.checked)return;var ok='d:'+it.id+'|'+iso(it.date);if(isPaid(ok)){it.checked=true;it.calMark=ok;}});return cl;};
var _toggleCheck31=toggleCheck;
toggleCheck=function(key){var cl=C.cl,it=null;(cl?cl.items:[]).forEach(function(x){if(x.key===key)it=x;});
  if(it&&it.checked&&it.calMark&&!data.checked[key]){delete CALD().paid[it.calMark];v3Save();commit('Marked not paid. Balance unchanged.');return;}
  return _toggleCheck31.apply(this,arguments);};
/* ---------- one-time "needs info" prompt for older entries (the badge stays until fixed) ---------- */
var NEED_BOOT=false;setTimeout(function(){NEED_BOOT=!!(data&&data.settings&&data.settings.onboarded);},0);   /* only for data that was already there when the app opened, not set up a moment ago */
function needAskList(){var a=CALD().needAsked||{};return data.debts.filter(function(d){return missingInfo(d).length&&!a[d.id];});}
function needAskShow(){
  if(!NEED_BOOT||!data.settings.onboarded||$('needAsk'))return;var L=needAskList();if(!L.length)return;
  var D=CALD();D.needAsked=D.needAsked||{};L.forEach(function(d){D.needAsked[d.id]=1;});v3Save();   /* asked once: never again for these entries */
  var b=document.createElement('div');b.id='needAsk';b.className='lowask';b.setAttribute('role','region');b.setAttribute('aria-label','Some accounts need info');b.setAttribute('aria-live','polite');
  var d0=L[0];
  b.innerHTML='<p><b>A few details are missing.</b> '+esc(L.length===1?d0.name+' needs its '+missingInfo(d0).join(', ')+'.':plural(L.length,'account')+' need info, starting with '+d0.name+' ('+missingInfo(d0).join(', ')+').')+' They keep a “Needs info” badge until it’s added. We won’t ask again.</p>'+
    '<div class="acts"><button type="button" class="btn primary" data-needgo="'+esc(d0.id)+'">Add missing info</button><button type="button" class="btn" data-needlater>Later</button></div>';
  document.body.appendChild(b);
}
document.addEventListener('click',function(e){var t=e.target&&e.target.closest?e.target.closest('[data-needgo],[data-needlater]'):null;if(!t)return;e.preventDefault();var b=$('needAsk');if(b)b.remove();
  if(t.dataset.needgo){openDebt(t.dataset.needgo);setTimeout(v32ShowMissing,60);}},true);
setTimeout(needAskShow,900);
/* ---------- setup bills step asks each bill's due day (V3.2 review open item a) ----------
   Monthly / twice a month / not picked yet: a day of the month. Weekly, every 2 weeks, every 3 or 6 months, yearly: the next charge date.
   Every paycheck: none (it's charged on paydays). A tracked mortgage keeps its own due day. Saved in the same place the Calendar uses. */
function bdKind(r){if(r.track)return '';var f=r.freq;if(f==='paycheck')return '';if(f==='weekly'||f==='biweekly'||f==='quarterly'||f==='half'||f==='yearly')return 'next';return 'day';}
function bdName(r){return r.custom?(String(r.name||'').trim()||'Other bill'):r.name;}
function bdInit(r){if(r.bdInit)return;r.bdInit=1;var m=CALD().bm[billKey({name:bdName(r)})]||{};if(r.day==null&&m.day)r.day=String(m.day);if(r.next==null&&m.next)r.next=m.next;}
var _billRowHtml31=billRowHtml;
billRowHtml=function(r,i){var h=_billRowHtml31(r,i),k=bdKind(r);bdInit(r);if(!k)return h;
  var lab=esc(bdName(r)),f;
  if(k==='day')f='<div class="f bdue"><label for="bD'+i+'">Due day <span class="sr">for '+lab+'</span><span class="small muted"> (1 to 31)</span></label><input id="bD'+i+'" data-bdue="day" type="text" inputmode="numeric" autocomplete="off" maxlength="2" placeholder="e.g. 15" value="'+esc(r.day||'')+'" aria-describedby="bD'+i+'-e bD'+i+'-h"><div class="small muted" id="bD'+i+'-h">Days 29 to 31 move to the last day of shorter months.</div><div class="err" id="bD'+i+'-e" role="alert"></div></div>';
  else f='<div class="f bdue"><label for="bX'+i+'">Next charge date <span class="sr">for '+lab+'</span></label><input id="bX'+i+'" data-bdue="next" type="date" value="'+esc(r.next||'')+'" aria-describedby="bX'+i+'-e"><div class="err" id="bX'+i+'-e" role="alert"></div></div>';
  return h.replace(/<\/li>$/,f+'</li>');};
var _syncRows31=syncRows;
syncRows=function(){_syncRows31.apply(this,arguments);(OB.rows||[]).forEach(function(r,i){var d=$('bD'+i),x=$('bX'+i);if(d)r.day=d.value;if(x)r.next=x.value;});};
var BD_PENDING=null;
var _readBills31=readBills;
readBills=function(){
  var out=_readBills31.apply(this,arguments);var ok=true,first=null,pend={};
  (OB.rows||[]).forEach(function(r,i){var raw=String(r.raw||'').trim(),nm=String(r.name||'').trim();if(r.custom&&raw===''&&nm==='')return;
    var k=bdKind(r),name=bdName(r);if(!k)return;
    if(k==='day'){var e=$('bD'+i);if(!e)return;var p=parseMoney(String(e.value||''),{required:true,whole:true,min:1,max:31,unit:'day'});
      if(!p.ok){setErr('bD'+i,String(e.value||'').trim()?p.err:'Add the day '+name+' is due (1 to 31)');ok=false;if(!first)first=e;return;}setErr('bD'+i,'');pend[name.toLowerCase()]={day:p.val};}
    else{var x=$('bX'+i);if(!x)return;var dv=x.value?parseISO(x.value):null;
      if(!dv){setErr('bX'+i,'Pick the next date '+name+' is charged');ok=false;if(!first)first=x;return;}setErr('bX'+i,'');pend[name.toLowerCase()]={next:iso(dv)};}
  });
  if(!ok){if(first&&(!document.activeElement||!document.activeElement.getAttribute||document.activeElement.getAttribute('aria-invalid')!=='true')){first.focus({preventScroll:true});try{scrollClear(first);}catch(e){}}return null;}
  BD_PENDING=pend;return out;};
var _writeBills31=writeBills;
writeBills=function(list){_writeBills31.apply(this,arguments);var P=BD_PENDING;BD_PENDING=null;if(!P)return;var bm=CALD().bm;
  data.bills.forEach(function(b){var v=P[String(b.name||'').trim().toLowerCase()];if(!v)return;var k=billKey(b),m=Object.assign({},bm[k]||{});delete m.day;delete m.next;if(v.day)m.day=v.day;if(v.next)m.next=v.next;bm[k]=m;});
  v3Save();};
/* ---------- V3.4: marking a bill or payment paid logs a win; un-marking removes exactly that win ----------
   One win per item per due date (id = 'pd:' + short hash of the item key + '|' + due date), whether it was marked on
   Today, the Calendar or Bills by month, however often it's toggled. Copy: "Paid <name>" / "$120 · on time" (or "late"
   when marked after the due date). Balances are untouched here: only Today's tick and "Lower balance" change them, as before.
   Items that only count as paid by default (card and loan payments earlier this month) don't log a win until you mark them. */
function pdHash(s){var h=5381;for(var i=0;i<s.length;i++)h=((h<<5)+h+s.charCodeAt(i))>>>0;return h.toString(36);}
function pdWinId(okey){var m=/^(.*)\|(\d{4}-\d\d-\d\d)$/.exec(String(okey||''));return m?'pd:'+pdHash(m[1])+'|'+m[2]:null;}
/* a debt payment ticked on Today is recorded in data.checked; that record stands even after the debt is paid off and drops off the calendar */
function pdChecked(okey){var m=/^d:(.+)\|(\d{4}-\d\d-\d\d)$/.exec(String(okey||''));return m?data.checked[m[2]+'|'+m[1]]||null:null;}
function pdSync(okey){
  var id=pdWinId(okey);if(!id)return;var it=calItemByOkey(okey),ck=pdChecked(okey),has=data.wins.some(function(w){return w.id===id;});
  var on=!!((it&&it.paid&&(isPaid(okey)||ck))||(!it&&ck));
  if(on&&!has){/* F1: a logged debt payment uses the amount actually paid (data.checked, same as the toast and Activity), never the re-planned amount */
    var due=it?iso(it.date):ck.date,name=it?it.name:ck.name,amt=ck&&ck.amount>0?ck.amount:(it?it.amt:0),late=iso(today)>due;
    data.wins.push({id:id,title:'Paid '+String(name||'').split(' (')[0],detail:money0(amt)+' · '+(late?'late':'on time'),date:iso(today),big:false});data.fired[id]=1;save();}
  else if(!on&&has){data.wins=data.wins.filter(function(w){return w.id!==id;});delete data.fired[id];save();}
}
var _togglePaid34=togglePaid;
togglePaid=function(okey){var r=_togglePaid34.apply(this,arguments);pdSync(okey);try{if(typeof renderMoney==='function'&&!$('tab-money').hidden)renderMoney();}catch(e){}return r;};
var _toggleCheck34=toggleCheck;
toggleCheck=function(key){var r=_toggleCheck34.apply(this,arguments);var m=/^(\d{4}-\d\d-\d\d)\|(.+)$/.exec(String(key||''));if(m){pdSync('d:'+m[2]+'|'+m[1]);}return r;};
var _lowYes34=lowYes;
lowYes=function(){var L=LOW;var r=_lowYes34.apply(this,arguments);if(L)pdSync(L.okey);return r;};
/* an Undo elsewhere (toast) can clear a paid mark without going through the toggles: drop wins whose item is no longer paid */
function pdReconcile(){var n=data.wins.length;data.wins=data.wins.filter(function(w){if(!/^pd:/.test(w.id))return true;
  var m=/\|(\d{4}-\d\d-\d\d)$/.exec(w.id);if(!m)return false;var d=parseISO(m[1]);if(!d)return false;
  if(Object.keys(data.checked).some(function(k){var c=data.checked[k],mm=/^(\d{4}-\d\d-\d\d)\|(.+)$/.exec(k);return c&&mm&&pdWinId('d:'+mm[2]+'|'+mm[1])===w.id;}))return true;
  return calItems(d,addDays(d,1),{all:true}).some(function(it){return it.okey&&pdWinId(it.okey)===w.id&&it.paid;});});if(data.wins.length!==n)save();}
var _renderMoney34=renderMoney;
renderMoney=function(){try{pdReconcile();}catch(e){}return _renderMoney34.apply(this,arguments);};

/* ===================== V3.5 (overrides only) ===================== */
var V35_DUE_MSG='Due day has to be a day of the month, from 1 to 31.',V35_CLOSE_MSG='Closing day has to be a day of the month, from 1 to 31.',V35_DATE_MSG='That date isn’t valid.';
function m35(n){n=Number(n)||0;return (Math.abs(n)<1&&Math.abs(n)>=0.005)?money2(n):money0(n);}
function amt35(n){n=Math.round((Number(n)||0)*100)/100;return Math.abs(n-Math.round(n))<0.005?money0(n):money2(n);}
/* --- data: due-reminder state survives normalize / backup / restore --- */
var _normalize35=normalize;
normalize=function(raw){
  var out=_normalize35(raw),src=raw&&typeof raw==='object'?raw:{},du=src.due&&typeof src.due==='object'?src.due:{},res={seen:{},got:{}},lim=iso(addDays(today,-60)),n=0;
  ['seen','got'].forEach(function(k){var o=du[k]&&typeof du[k]==='object'?du[k]:{};Object.keys(o).forEach(function(key){if(n>400||typeof key!=='string'||key.length>80)return;var m=/\|(\d{4}-\d\d-\d\d)$/.exec(key);if(!m||m[1]<lim)return;var v=o[key];if(k==='seen'){if(typeof v==='string'&&/^\d{4}-\d\d-\d\d$/.test(v)){res.seen[key]=v;n++;}}else if(v){res.got[key]=1;n++;}});});
  out.due=res;
  try{var rc=Array.isArray(src.checkins)?src.checkins:[];out.checkins.forEach(function(c){var r=rc.filter(function(x){return x&&x.id===c.id;})[0];if(r&&Array.isArray(r.diffs))c.diffs=r.diffs.filter(function(s){return typeof s==='string';}).slice(0,12).map(function(s){return s.slice(0,120);});});}catch(e){}
  return out;
};
try{if(!data.due)data.due={seen:{},got:{}};}catch(e){}
function due35(){if(!data.due||typeof data.due!=='object')data.due={seen:{},got:{}};if(!data.due.seen)data.due.seen={};if(!data.due.got)data.due.got={};return data.due;}

/* --- 1. Backup reminder + Home Screen nudge --- */
function bkText(){var b=data.settings.backupAt,d=b?parseISO(b):null;return d?'Last backup: '+dShortY(d)+'.':'You haven’t saved a backup file yet.';}
var V35_NUDGE='Add Payoff to your Home Screen so Safari is less likely to clear your numbers. On iPhone: tap Share, then Add to Home Screen.',V35_STAND='This Home Screen app keeps its own copy. Back up to move it or protect it.';
/* --- 3/4. rotator copy --- */
var _rotPick35=rotPick;
rotPick=function(){
  var p=_rotPick35();if(!p)return p;
  if(p.id==='inst'){var s5=data.settings,bk5=s5.backupAt,bd5=bk5?daysSinceISO(bk5):null;if(!data.sample&&(!bk5||bd5>=30)&&!snoozed('bk'))p={id:'bk',days:30};}
  if(p.id==='bk'){p.lab='Backup';p.t='Save a backup file';p.sub=bkText()+' '+(isStandalone()?V35_STAND:V35_NUDGE);p.act='Save a backup file';p.days=30;}
  else if(p.id==='ci'){p.lab='On track?';p.t='Are you on track?';p.sub='Type the balances on your latest statements. We’ll compare them to the plan and show a new debt-free date.';p.act='Update balances';p.pact='ci';p.alt={act:'ci0',label:'Nothing changed'};p.days=7;}
  else if(p.id==='cu'){if(data.sample)return null;p.lab='Stay afloat first';p.t='Add a starter cushion?';p.sub='Set aside $500 or $1,000 each month for surprises. It’s off until you turn it on, and it doesn’t change your plan until then.';p.act='Set it up';p.days=90;}
  return p;
};


/* --- 2. Due-date reminders (in-app, day before) --- */
function dueItems35(){
  if(!data.settings.onboarded)return {tm:[],td:[]};
  var t0=sod(today),t1=addDays(t0,1),t2=addDays(t0,2),D=due35(),tm=[],td=[],seenK={};
  var its=[];try{its=calItems(t0,t2,{all:true});}catch(e){its=[];}
  its.forEach(function(it){
    if(!(it.kind==='bill'||it.kind==='fixed'||it.kind==='debt')||it.past||it.paid||!it.okey||seenK[it.okey])return;
    if(!(it.amt>0.004))return;seenK[it.okey]=1;
    var dt=sod(it.date);if(D.got[it.okey])return;
    if(+dt===+t1)tm.push(it);
    else if(+dt===+t0){var s=D.seen[it.okey];if(!s||s>=iso(t0))td.push(it);}
  });
  return {tm:tm,td:td};
}


/* --- 3. Monthly "On track?" check-in --- */

function onTrack35(prevDf,nowDf){
  if(!nowDf)return {k:'none',text:'At these payments the plan can’t finish yet. A little more each month gets it moving.'};
  var lab=dMYs(parseISO(nowDf)),k='on';
  if(prevDf){var d=diffDays(parseISO(nowDf),parseISO(prevDf));if(Math.abs(d)>=15)k=d>0?'ahead':'behind';}
  return {k:k,text:(k==='ahead'?'You’re ahead: debt-free ':(k==='behind'?'You’re behind: debt-free ':'You’re on track: debt-free '))+lab+'.'};
}
function doCheckin(vals,undo){
  var ds=checkinDebts();undo=undo||undoSnap();compute();
  var prev=lastCheckinRec(),prevDf=prev&&prev.df?prev.df:(data.settings.baseDf||''),n=0,diffs=[];
  if(vals)ds.forEach(function(d,i){var old=d.balance;if(Math.abs(vals[i]-old)>0.004)diffs.push(d.name.split(' (')[0]+': plan '+money2(old)+' · statement '+money2(vals[i]));if(setBalance(d,vals[i],'Monthly check-in'))n++;});
  compute();
  var nowDf=!C.cur.never&&C.df&&C.df.date?iso(C.df.date):'',v=onTrack35(prevDf,nowDf);
  data.checkins.push({id:'c'+Date.now().toString(36),date:iso(today),note:v.text.slice(0,120),df:nowDf,months:C.cur&&!C.cur.never?C.cur.months:null,total:C.total,diffs:diffs.slice(0,12)});
  delete data.settings.snooze.ci;var lp=lastPayday();if(lp)data.settings.ciPay=iso(lp);
  var w=newWins();commit(v.text+(diffs.length?' '+diffs.join('. ')+'.':''),{undo:undo});celebrateQueue(w);
}


/* --- 4. Starter cushion: None / $500 / $1,000 chips (default stays 0) --- */
try{STEP.cushion.b=function(){return mf('cu','Kept aside each month',nf(data.settings.cushion),{ph:'e.g. 500',suf:'/month',hint:'Leave it blank for none. You can change it any time from Money.'})+chipsHtml('cuq',[['0','None'],['500','$500'],['1000','$1,000'],['100','$100'],['250','$250']],'',{label:'Quick amounts',cls:'sm'});};}catch(e){}

/* --- 5. Plain-language warnings --- */
var _parseMoney35=parseMoney;
parseMoney=function(s,o){
  var r=_parseMoney35(s,o);
  if(o&&o.unit==='day'&&r&&!r.ok&&String(s==null?'':s).trim()!=='')r.err=V35_DUE_MSG;
  return r;
};
var _dfRead35=dfRead;
dfRead=function(){
  var r=_dfRead35.apply(this,arguments);
  try{var p=DF.p,c=$(p+'Close'),ce=$(p+'Close-e');if(c&&ce&&ce.textContent===V35_DUE_MSG)ce.textContent=V35_CLOSE_MSG;}catch(e){}
  return r;
};
function gentleNever(){
  var g=coverGap();
  if(!g.length)return 'Right now each month’s interest is a bit more than this payment, so the balance can’t go down yet. A little more each month gets it moving.';
  var x=g[0],o=g.length>1?' The same goes for '+(g.length-1===1?'one other debt':(g.length-1)+' other debts')+'.':'';
  return esc(x.d.name||'This debt')+': the '+m35(x.d.min)+' minimum is less than the '+m35(x.intr)+' of interest it adds each month, so the balance can’t go down yet. Paying about '+money0(x.need)+' a month would start to bring it down.'+o;
}


/* --- 6. Sample tour on Accounts → Privacy and files --- */
function trySample35(){
  var bc=$('backupCard');if(!bc)return;var w=$('trySampleAcc');
  var show=sampleAllowed()&&!data.sample;
  if(!show){if(w)w.remove();return;}
  if(!w){w=document.createElement('div');w.className='acts';w.id='trySampleAcc';w.style.marginTop='12px';w.innerHTML='<button class="btn" type="button" id="trySample3">Try with sample data</button>';var ref=$('deleteBtn');ref=ref?ref.closest('.acts'):null;if(ref)bc.insertBefore(w,ref);else bc.appendChild(w);
    $('trySample3').onclick=function(){loadSample();};}
}

/* --- 8b. Under $1 left is never "done" --- */
function pctPaid(d){if(!(d.start>0&&d.balance!==null))return 0;var p=v431Pct(1-d.balance/d.start,d.balance);return p;}
var _ringInfo35=ringInfo;
ringInfo=function(d){
  var r=_ringInfo35(d);
  if(r&&d&&d.balance!==null&&d.balance>=0.005&&r.small!=='used'&&r.pct>99){var t=v3Type(d);r.pct=99;r.big='99%';if(isLoanT(t)){var o=v32Orig(d);r.say='99% of the '+money0(o||0)+' loan paid off';}else r={pct:99,cls:'ok',big:'99%',small:'paid',say:'99% paid since you added it'};}
  return r;
};
var _countTo35=countTo;
countTo=function(el,k,v,f){if(f===money0)f=(Math.abs(v)>=0.005&&Math.abs(v)<0.995)?money2:moneyWhole;return _countTo35(el,k,v,f);};   /* V4.3.6: cents only when the figure itself is under $1; no cents flash while counting up to a bigger one */
var _renderRing35=renderRing;
renderRing=function(){
  var pg=C.progress,cap=!C.debtFree&&C.total>=0.005;if(cap&&C.progress>0.99)C.progress=0.99;
  try{_renderRing35.apply(this,arguments);}finally{C.progress=pg;}
  if(cap&&C.total<1){var hl=$('heroLeft');if(hl&&/^\$0$/.test(hl.textContent))hl.textContent=money2(C.total);var rs=document.querySelector('#ringCard .ring-sub b');if(rs)rs.textContent=money2(C.start-C.total);}
};
var _renderDebts35=renderDebts;
renderDebts=function(){
  _renderDebts35.apply(this,arguments);
  try{document.querySelectorAll('#debts [data-open]').forEach(function(t){var d=debtById(t.dataset.open);if(!d||t.querySelector('.t-warn'))return;var w=intWarn35(d);if(!w)return;var x=document.createElement('div');x.className='t-sub t-warn';x.textContent='Minimum doesn’t cover the interest';var ref=t.querySelector('.t-row');if(ref)t.insertBefore(x,ref);else t.appendChild(x);});}catch(e){}
};
var _openDebtSheet35=openDebtSheet;
openDebtSheet=function(id){
  _openDebtSheet35.apply(this,arguments);
  try{var d=debtById(id);if(!d)return;var w=intWarn35(d);if(!w)return;var sh=document.querySelector('#sheet .hd');if(!sh||$('v35Int'))return;var p=document.createElement('p');p.className='note warn v35-int';p.id='v35Int';p.setAttribute('role','note');p.textContent=w;sh.parentNode.insertBefore(p,sh.nextSibling);}catch(e){}
};
var _renderMoney35=renderMoney;
renderMoney=function(){_renderMoney35.apply(this,arguments);try{trySample35();}catch(e){}var b=$('bkNote');if(b)b.textContent=bkText();};
var _renderAll35=renderAll;
renderAll=function(){var r=_renderAll35.apply(this,arguments);try{trySample35();}catch(e){}return r;};
var _setErr35=setErr;
setErr=function(id,msg){var inp=$(id);if(msg&&inp&&inp.type==='date'&&inp.validity&&inp.validity.badInput)msg=V35_DATE_MSG;return _setErr35(id,msg);};
/* ===================== end V3.5 ===================== */
/* ===================== V3.5 polish (Mike + Ops quality notes) ===================== */
/* version line from the build */
function ver35(){var m=document.querySelector('meta[name="payoff-build"]'),b=m?m.getAttribute('content')||'':'',x=/payoff-v(\d+)-(\d+)/.exec(b);return x?'Payoff V'+x[1]+'.'+x[2]:'Payoff';}
function verLine35(){var v=$('verLine');if(v)v.textContent=ver35();}
try{verLine35();}catch(e){}
/* short single-line labels */
function needLabel35(miss){var m=miss.map(function(s){return s==='statement closing day'?'closing day':s;});var t=m.length===1?'Add '+m[0]:(m.length===2?'Add '+m[0]+' & '+m[1]:'Add missing info');return t.length>32?'Add missing info':t;}
var LBL35={'Add money received (overtime, side income, one-time)':'Add money received','Real minimums: they shrink as you pay':'Real minimums','Same payment every month':'Same each month','Update balance from my statement':'Update from statement','Undo the last one':'Undo last payment','Until next payday':'Until payday','Highest rate first':'Highest rate','Lowest balance first':'Lowest balance','Add payday reminder (.ics)':'Add payday reminder','Download calendar (.ics)':'Download calendar','Export my data':'Export data'};
function polish35(root){
  root=root||document;
  root.querySelectorAll('button').forEach(function(b){
    if(b.children.length>1)return;var tn=null;b.childNodes.forEach(function(n){if(n.nodeType===3&&n.nodeValue.trim())tn=n;});if(!tn)return;
    var k=tn.nodeValue.trim();if(LBL35[k]){if(!b.getAttribute('aria-label'))b.setAttribute('aria-label',k);tn.nodeValue=LBL35[k];}
  });
  root.querySelectorAll('button[data-needinfo]').forEach(function(b){var d=debtById(b.dataset.needinfo);if(!d)return;var mi=missingInfo(d);if(mi.length)b.textContent=needLabel35(mi);});
  ['slOtH','lbR'].forEach(function(id){var e=$(id);if(e&&/\b(in|from) Money\b/.test(e.textContent))e.textContent=e.textContent.replace(/\b(in|from) Money\b/g,'$1 Accounts');});
  root.querySelectorAll('.cmp-need small,.hint,.small').forEach(function(e){if(e.children.length===0&&/\b(in|from) Money\b/.test(e.textContent))e.textContent=e.textContent.replace(/\b(in|from) Money\b/g,'$1 Accounts');});
  verLine35();
}
var _renderAll35p=renderAll;
renderAll=function(){var r=_renderAll35p.apply(this,arguments);try{polish35();}catch(e){}return r;};
var _renderCal35p=renderCal;
renderCal=function(){var r=_renderCal35p.apply(this,arguments);try{polish35($('tab-cal')||document);}catch(e){}return r;};
var _renderPlan35p=typeof renderPlan==='function'?renderPlan:null;
if(_renderPlan35p)renderPlan=function(){var r=_renderPlan35p.apply(this,arguments);try{polish35();}catch(e){}return r;};
try{STEP.cushion.b=function(){return mf('cu','Kept aside each month',nf(data.settings.cushion),{ph:'e.g. 500',suf:'/month',hint:'Leave it blank for none. You can change it any time from Accounts.'})+chipsHtml('cuq',[['0','None'],['500','$500'],['1000','$1,000'],['100','$100'],['250','$250']],'',{label:'Quick amounts',cls:'sm'});};}catch(e){}
/* install card: iPhone/iPad (any browser) gets Share wording; Android keeps the menu wording */
function instKind(){
  if(isStandalone()||instDismissed())return null;
  var ua=navigator.userAgent||'',ios=/iPad|iPhone|iPod/.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  if(ios)return snoozed('a2hs')?null:'ios';
  if(isAndroid())return DEFERRED_INSTALL?'prompt':(/SamsungBrowser/.test(ua)?'sam':'menu');
  return null;
}
var _installCard35=installCard;
installCard=function(){var c=_installCard35();if(!c)return c;var k=instKind();
  if(k==='ios'){c.lab='';c.t='Add Payoff to your Home Screen';c.sub='Tap Share, then Add to Home Screen. Safari is then less likely to clear your numbers. Back up now and then too.';}
  else if(k==='menu'){c.lab='';c.t='Install Payoff on this phone';c.sub='Open the browser menu (the three dots at the top right), then tap Install app. Back up now and then too.';}
  else if(k==='prompt'||k==='sam'){c.lab='';c.sub=c.sub.replace(/ Your numbers live only on this phone, so also tap Back up my data on the Accounts tab for a backup file\./,' Back up now and then too.');}
  return c;};
/* one promo card at a time: Due beats everything, then the usual rotation */
var _rotPick35p=rotPick;
rotPick=function(){
  var p=_rotPick35p();if(!p)return p;
  if(p.id==='ci'){p.lab='';p.sub='Type your latest statement balances to see your new debt-free date.';}
  if(p.id==='bk')p.lab='';
  return p;
};
/* Batch A: Due stays its own banner above the rotator (one-card rotation is Batch B) */

function dueHtml35(r){
  function nm(it){return esc(String(it.name||'').split(' (')[0]);}
  var allLate=!r.tm.length&&r.td.length>0&&r.td.every(function(it){return it.kind==='debt'&&v432PastDue(it.debt,it.date);});
  var h='<div id="dueCard" class="due-in" data-state="'+(allLate?'late':'soon')+'" role="group" aria-labelledby="dueLab">';   /* V41-02: amber, with the words, only for due today / tomorrow */
  if(r.tm.length===1)h+='<p class="due-one" id="dueLab">'+v41Pill('soon','Due tomorrow')+' '+nm(r.tm[0])+' · <span class="num nw">'+amt35(r.tm[0].amt)+'</span></p>';
  else if(r.tm.length>1)h+='<h3 class="due-h" id="dueLab">'+v41Pill('soon','Due tomorrow')+'</h3><ul class="due-list">'+r.tm.map(function(it){return '<li><span>'+nm(it)+'</span><b class="num nw">'+amt35(it.amt)+'</b></li>';}).join('')+'</ul>';
  h+=r.td.map(function(it,i){var pdd=it.kind==='debt'?v432PastDue(it.debt,it.date):null;   /* V4.3.2 (N2): overdue = Past due with its real due date */
    return '<p class="due-one due-td"'+(!r.tm.length&&i===0?' id="dueLab"':'')+'>'+(pdd?v41Pill('late','Past due')+' '+esc(dWk(pdd)):v41Pill('soon','Due today'))+' '+nm(it)+' · <span class="num nw">'+amt35(it.amt)+'</span></p>';}).join('');
  var first=(r.tm[0]||r.td[0]).date;
  h+='<div class="rot-b"><button type="button" class="btn primary" id="dueCal" data-date="'+iso(first)+'">Show on Calendar</button><button type="button" class="btn" id="dueGot">Got it</button></div></div>';
  return h;
}

/* interest warning: plain wording */
function intWarn35(d){
  var g=coverGap().filter(function(x){return x.d.id===d.id;})[0];if(!g)return '';
  var mn=g.d.min,it=g.intr,same=money0(mn)===money0(it),f=function(v){return same?money2(v):m35(v);};
  return 'The '+f(mn)+' minimum doesn’t cover the roughly '+f(it)+' of interest it adds each month, so paying only the minimum won’t bring the balance down. Paying about '+money0(g.need)+' a month would start to bring it down.';
}
/* On track?: short sheet, short toast, date shown once and kept on one line */
function openCheckin(){
  var ds=checkinDebts();if(!ds.length){toast('Add a debt first');return;}
  var body='<p class="small muted" id="ckHint">Type the balance from your latest statement. Leave it as it is if it already matches.</p><div class="ck35">'+ds.map(function(d,i){return fld('ck'+i,esc(d.name.split(' (')[0])+' balance ($)',(Math.round(d.balance*100)/100).toFixed(2),{});}).join('')+'</div>'+
    '<p class="small muted ck-log">Paid something you haven’t logged? <button type="button" class="lnk" id="ckLog">Log a payment</button></p>';
  openSheet('On track?',body,function(){
    var vals=[],ok=true;
    ds.forEach(function(d,i){var p=parseMoney($('ck'+i).value,{required:true,max:1e8});if(!p.ok){setErr('ck'+i,p.err);ok=false;}else{setErr('ck'+i,'');vals.push(p.val);}});
    if(!ok){var bad=document.querySelector('#sheet [aria-invalid="true"]');if(bad)bad.focus();return false;}
    var undo=undoSnap();$('sheet').close();doCheckin(vals,undo);return false;
  },{ok:'Nothing changed'});
  var f=$('sheetForm');if(f){f.classList.add('ck-sheet');f.addEventListener('input',function(){
    var chg=ds.some(function(d,i){var el=$('ck'+i);if(!el)return false;var p=parseMoney(el.value,{required:true,max:1e8});return !p.ok||Math.abs(p.val-d.balance)>0.004;});
    $('sheetOk').textContent=chg?'Update my plan':'Nothing changed';
  });}
  $('ckLog').onclick=function(){$('sheet').close();openLog();};
}
var _doCheckin35p=doCheckin;
doCheckin=function(vals,undo){
  var _c=commit;commit=function(msg,o){var t=String(msg||''),m=/^(You’re (?:ahead|behind|on track): debt-free [A-Z][a-z]{2} \d{4}\.|At these payments the plan can’t finish yet\.)/.exec(t);return _c(m?m[1]:t,o);};
  try{return _doCheckin35p(vals,undo);}finally{commit=_c;}
};
function lastCheckinLine(){
  var c=lastCheckinRec();if(!c||!c.note)return '';var n=daysSinceISO(c.date);if(n===null||n>14)return '';
  var note=esc(c.note).replace(/([A-Z][a-z]{2}) (\d{4})/g,'<span class="nw">$1 $2</span>');
  return '<p class="ci-last" id="ciLast"><b class="nw">Check-in '+esc(dShort(parseISO(c.date)))+'</b> · '+note+(c.diffs&&c.diffs.length?c.diffs.map(function(s){return '<span class="ci-d">'+esc(s)+'</span>';}).join(''):'')+'</p>';
}
/* account detail sheet: one primary, short secondary rows, one close path (X + Close) */
var _openDebtSheet35p=openDebtSheet;
openDebtSheet=function(id){
  _openDebtSheet35p.apply(this,arguments);
  try{
    var d=debtById(id),f=$('sheetForm'),bt=f&&f.querySelector('.btns');if(!d||!bt)return;
    bt.classList.add('ds35');
    var need=bt.querySelector('[data-needinfo]'),upd=$('dsUpd'),ed=$('dsEdit'),pd=$('dsPaid'),ok=$('sheetOk'),cc=$('sheetCancel');
    if(need){need.textContent=needLabel35(missingInfo(d));}
    if(upd){upd.textContent='Update from statement';upd.setAttribute('aria-label','Update balance from my statement');}
    var prim=need||upd||ed;
    [need,upd,ed,pd].forEach(function(b){if(b){b.classList.remove('primary');b.classList.remove('wide');}});
    if(prim){prim.classList.add('primary','wide');}
    if(upd&&upd!==prim)upd.classList.add('wide');
    if(ok){ok.hidden=true;ok.setAttribute('aria-hidden','true');ok.tabIndex=-1;}
    if(cc){cc.textContent='Close';cc.classList.add('btn','wide','ds-close');cc.classList.remove('ghost');}
    var order=[prim,upd!==prim?upd:null,ed!==prim?ed:null,pd,cc].filter(Boolean);order.forEach(function(b){bt.appendChild(b);});
  }catch(e){}
};
var _openSheet35p=openSheet;
openSheet=function(){var r=_openSheet35p.apply(this,arguments);try{polish35($('sheet'));}catch(e){}return r;};
var _renderDebts35p=renderDebts;
renderDebts=function(){var r=_renderDebts35p.apply(this,arguments);try{polish35($('tab-debts')||document);}catch(e){}return r;};
var _renderMoney35p=renderMoney;
renderMoney=function(){var r=_renderMoney35p.apply(this,arguments);try{polish35();}catch(e){}return r;};
/* setup bills step: the bold line below already says "Leave out card and loan payments", so the sub doesn't repeat it */
try{if(STEP.bills)STEP.bills.s=function(){return 'Tap each one, then type what you pay. Pick how often if it isn’t monthly and we do the math.';};}catch(e){}
/* ===================== end V3.5 polish ===================== */
/* ===================== V3.5 Batch B: one promo card on Today ===================== */
/* Today shows ONE promo card in #rotCard. Order: Due today, Due tomorrow, Backup due, Install, On track,
   then the older rotation (new win, payday, payday reminder, cushion, more detail). "One thing to know" (#insight) stays below as the one insight card.
   After you dismiss the card (Not now, Got it, or the install card's dismiss) the slot stays empty until your next visit:
   the next app open, or coming back to the app after at least a minute away. Taking a card's action is not a dismissal. */
var ROT35={hold:false,away:0};
function rotVisit35(){ROT35.hold=false;ROT35.away=0;}
document.addEventListener('click',function(e){var t=e.target&&e.target.closest?e.target.closest('#rotCard [data-rotno],#rotCard [data-instno],#rotCard #dueGot'):null;if(!t)return;ROT35.hold=true;
  setTimeout(function(){try{var a=document.activeElement;if(!a||a===document.body||!document.body.contains(a)){var n=$('insight'),g=n&&n.querySelector('button');if(g)g.focus({preventScroll:true});}}catch(x){}},0);},true);
document.addEventListener('visibilitychange',function(){
  if(document.visibilityState==='hidden'){ROT35.away=Date.now();return;}
  if(ROT35.hold&&ROT35.away&&Date.now()-ROT35.away>=60000){rotVisit35();try{renderRot();}catch(e){}}
});
function duePick35(){
  var r=dueItems35();
  if(r.td.length)return {id:'due',key:'due-td',due:{tm:[],td:r.td}};
  if(r.tm.length)return {id:'due',key:'due-tm',due:{tm:r.tm,td:[]}};
  return null;
}
function bkCard35(){
  var s=data.settings,bk=s.backupAt,bd=bk?daysSinceISO(bk):null;
  if(data.sample||(bk&&bd<30)||snoozed('bk'))return null;
  return {id:'bk',key:'bk',lab:'',t:'Save a backup file',sub:bkText()+' '+(isStandalone()?V35_STAND:V35_NUDGE),act:'Save a backup file',days:30};
}
function ciCard35(){
  var s=data.settings,since=daysSinceISO(lastCheckin()||s.setupAt);
  if(since===null||since<30||snoozed('ci'))return null;
  return {id:'ci',key:'ci',lab:'',t:'Are you on track?',sub:'Type your latest statement balances to see your new debt-free date.',act:'Update balances',pact:'ci',alt:{act:'ci0',label:'Nothing changed'},days:7};
}
var _rotPickB35=rotPick;
rotPick=function(){
  if(!data.settings.onboarded)return null;
  var dp=null;try{dp=duePick35();}catch(e){dp=null;}
  if(dp)return dp;
  var base=_rotPickB35();if(!base)return null;   /* also handles "no plan yet" and first-run setupAt */
  var p=bkCard35();if(p)return p;
  p=installCard();if(p){p.key='inst';return p;}
  p=ciCard35();if(p)return p;
  base.key=base.key||base.id;return base;
};
function rotOrder35(){var o=[];try{var r=dueItems35();if(r.td.length)o.push('due-td');if(r.tm.length)o.push('due-tm');if(data.settings.onboarded&&_rotPickB35()){if(bkCard35())o.push('bk');if(installCard())o.push('inst');if(ciCard35())o.push('ci');}}catch(e){}return o;}
/* Due no longer has its own box: it is the promo card when it wins */
function renderDue35(){var ob=$('dueBox');if(ob)ob.remove();}
function renderRot(){
  var el=$('rotCard');if(!el)return;renderDue35();
  var p=ROT35.hold?null:rotPick();var rc=$('ringCard');if(rc)rc.classList.toggle('compact',!!p);
  if(!p){el.hidden=true;el.innerHTML='';el.removeAttribute('data-rot');el.removeAttribute('data-key');return;}
  el.hidden=false;el.setAttribute('data-rot',p.id);el.setAttribute('data-key',p.key||p.id);
  if(p.id==='due'){
    var r=p.due,shown=r.tm.concat(r.td),D=due35(),ch=false,ti=iso(today);
    shown.forEach(function(it){if(!D.seen[it.okey]){D.seen[it.okey]=ti;ch=true;}});if(ch)try{save();}catch(e){}
    el.innerHTML=dueHtml35(r);
    $('dueGot').onclick=function(){var D2=due35();shown.forEach(function(it){D2.got[it.okey]=1;});ROT35.hold=true;save();renderRot();};
    $('dueCal').onclick=function(){var d=parseISO(this.dataset.date);if(!d)return;showTab('cal');CAL.y=d.getFullYear();CAL.m=d.getMonth();CAL.day=sod(d);try{renderCal();}catch(e){}};
    return;
  }
  var pa=p.pact||(p.id==='ci'?'ci0':p.id);
  el.innerHTML='<div class="rot-t">'+(p.lab?'<span class="lab">'+esc(p.lab)+'</span>':'')+esc(p.t)+'</div>'+(p.sub?'<div class="rot-s">'+esc(p.sub)+'</div>':'')+'<div class="rot-b">'+(p.act?'<button type="button" class="btn primary" data-rotact="'+pa+'">'+esc(p.act)+'</button>':'')+(p.alt?'<button type="button" class="btn" data-rotact="'+p.alt.act+'">'+esc(p.alt.label)+'</button>':'')+'<button type="button" class="btn" '+(p.id==='inst'?'data-instno="1"':'data-rotno="'+p.id+'" data-days="'+p.days+'"')+'>'+esc(p.okLabel||'Not now')+'</button></div>';
}
/* Batch B sweep: keep short dates, "Month YYYY" and "due the 7th" on one line in the Plan card and Activity (text is unchanged, only wrapped in .nw) */
var NW35=/(due the \d{1,2}(?:st|nd|rd|th))|((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.? \d{1,2}(?:, \d{4})?(?!\d))|((?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{4})/g;
function nwText35(root,re){
  var R=re||NW35;if(!root)return;var w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,null),ns=[],n;
  while((n=w.nextNode())){var pe=n.parentElement;if(!pe||pe.closest('.nw,.sr,button,input,select,option,textarea,script,style,svg,title,[contenteditable]'))continue;R.lastIndex=0;if(R.test(n.nodeValue))ns.push(n);}
  ns.forEach(function(t){var s=t.nodeValue,f=document.createDocumentFragment(),i=0,m;R.lastIndex=0;
    /* inside a flex/grid box, splitting a text node turns each piece into its own item and the spaces between them collapse:
       keep short text whole in one no-break span instead, and leave longer text alone */
    var d='';try{d=getComputedStyle(t.parentNode).display||'';}catch(e){}
    if(/flex|grid/.test(d)){if(s.trim().length<=40){var w1=document.createElement('span');w1.className='nw';w1.textContent=s;t.parentNode.replaceChild(w1,t);}return;}
    while((m=R.exec(s))){if(m.index>i)f.appendChild(document.createTextNode(s.slice(i,m.index)));var sp=document.createElement('span');sp.className='nw';sp.textContent=m[0];f.appendChild(sp);i=m.index+m[0].length;}
    if(i<s.length)f.appendChild(document.createTextNode(s.slice(i)));t.parentNode.replaceChild(f,t);});
}
/* Ops polish: "debt-free" never breaks at its hyphen anywhere in the UI (kept as text, wrapped in .nw) */
var DF35=/[Dd]ebt-free/g;
function nwSweep35(){try{document.querySelectorAll('#tab-plan .v3plan .ph,#tab-plan .v3plan .tm-t small,#actCard>p,#toastT').forEach(function(r){nwText35(r);});nwText35(document.body,DF35);}catch(e){}}
var _toastB35=toast;
toast=function(){var r=_toastB35.apply(this,arguments);try{var t=$('toastT');if(t){nwText35(t);nwText35(t,DF35);}}catch(e){}return r;};
var _renderRingB35=renderRing;
renderRing=function(){var r=_renderRingB35.apply(this,arguments);try{nwText35($('ringCard'),DF35);}catch(e){}return r;};
var _showTabB35=showTab;
showTab=function(){var r=_showTabB35.apply(this,arguments);nwSweep35();return r;};
var _openSheetB35=openSheet;
openSheet=function(){var r=_openSheetB35.apply(this,arguments);try{nwText35($('sheet'),DF35);}catch(e){}return r;};
var _renderAllB35=renderAll;
renderAll=function(){var r=_renderAllB35.apply(this,arguments);nwSweep35();return r;};
if(_renderPlan35p){var _renderPlanB35=renderPlan;renderPlan=function(){var r=_renderPlanB35.apply(this,arguments);nwSweep35();return r;};}
var _renderMoneyB35=renderMoney;
renderMoney=function(){var r=_renderMoneyB35.apply(this,arguments);nwSweep35();return r;};
/* Ops polish: the cushion card has no eyebrow (title says it) */
var _rotPickC35=rotPick;
rotPick=function(){var p=_rotPickC35();if(p&&p.id==='cu')p.lab='';return p;};
/* ===================== end V3.5 Batch B ===================== */
