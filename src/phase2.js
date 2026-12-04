/* ===== Phase 2: glossary, rotating card, check-in, wins, strategy compare, rough month, calendar, print ===== */
var GLOSS={
  apr:['APR','APR is the yearly interest rate on a debt. A 24% APR adds about 2% of what you owe every month. A higher APR means the debt costs you more.'],
  minimum:['Minimum payment','The smallest amount a card or loan lets you pay each month without a penalty. Paying only that keeps you in debt the longest, so your plan pays more whenever it can. Never skip it.'],
  interest:['Interest','The fee for borrowing money. It is added to what you owe every month, so paying a balance down sooner means paying less of it.'],
  setaside:['Set-aside','A slice of extra income you hold back for taxes, so the plan never counts money you will owe. Only what is left after it goes toward debt.'],
  cushion:['Safety cushion','Money you keep out of the debt plan each month for surprises. Extra payments only come from what is left above it, so you stay afloat first.'],
  avalanche:['Avalanche','Extra money goes to the debt with the highest APR first. It costs the least interest overall.'],
  snowball:['Snowball','Extra money goes to the smallest balance first. You clear whole debts sooner, which feels good and keeps you going.']
};
function gl(k,label){return '<button type="button" class="gl" data-gl="'+k+'" aria-haspopup="dialog">'+esc(label)+'</button>';}
function openGloss(k){
  var g=GLOSS[k];if(!g)return;var d=$('glossDlg');
  d.innerHTML='<div class="sheet"><h2 id="glT">'+esc(g[0])+'</h2><p class="glbody">'+esc(g[1])+'</p><div class="btns"><button class="btn primary" type="button" id="glOk">Got it</button></div></div>';
  $('glOk').onclick=function(){d.close();};
  d.addEventListener('click',function f(e){if(e.target===d){d.close();}},{once:true});
  d.showModal();$('glOk').focus();
}
/* ----- small state helpers ----- */
var FOREVER='2099-12-31';
function snoozed(id){var u=data.settings.snooze[id];return !!u&&iso(today)<u;}
function snoozeFor(id,days){data.settings.snooze[id]=days>=36500?FOREVER:iso(addDays(today,days));save();}
function daysSinceISO(s){var d=parseISO(s);return d?diffDays(d,today):null;}
function lastCheckin(){var c=data.checkins;return c.length?c[c.length-1].date:'';}
function isIosSafari(){
  var ua=navigator.userAgent||'',ios=/iPad|iPhone|iPod/.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  return ios&&/Safari/.test(ua)&&!/CriOS|FxiOS|EdgiOS|OPiOS|GSA|DuckDuckGo/.test(ua);
}
function isStandalone(){try{return navigator.standalone===true||(window.matchMedia&&window.matchMedia('(display-mode: standalone)').matches);}catch(e){return false;}}
function markBackup(){data.settings.backupAt=iso(today);save();if(typeof renderRot==='function'){renderRot();var n=$('bkNote');if(n)n.textContent=bkText();}}

/* ----- Today: one rotating card (never more than one) ----- */
function rotPick(){
  var s=data.settings;if(!s.onboarded||!hasPlan())return null;
  if(!s.setupAt){s.setupAt=iso(today);if(!s.baseDf&&C.df&&C.df.date&&!(C.cur&&C.cur.never))s.baseDf=iso(C.df.date);save();}
  var since=daysSinceISO(lastCheckin()||s.setupAt);
  if(since!==null&&since>=30&&!snoozed('ci'))return {id:'ci',lab:'Monthly check-in',t:'Any changes since last month?',sub:'We kept your balances up to date from your payments. If they still match your statements, one tap and you’re done.',act:'Nothing changed',alt:{act:'ci',label:'Something changed'},days:7};
  var w=data.wins.length?data.wins[data.wins.length-1]:null;
  if(w&&w.date&&daysSinceISO(w.date)<=7&&!snoozed('win'))return {id:'win',lab:'New win',t:w.title,sub:w.detail||'',act:null,days:7,okLabel:'Nice'};
  var ic=installCard();if(ic)return ic;
  if(!data.sample&&s.payEst&&!snoozed('pd'))return {id:'pd',lab:'Estimate',t:'When is your next payday?',sub:'We guessed a Friday and tagged it Estimate. Set your real date so check-ins and reminders land on the right day.',act:'Set my payday',days:14};
  if(!data.sample&&!s.payEst&&!s.icsAt&&!snoozed('ics'))return {id:'ics',lab:'Reminder',t:'Remind me every payday',sub:'One tap saves a repeating payday reminder to your calendar. It is made on this phone and never sent anywhere.',act:'Add reminder',days:36500,okLabel:'No thanks'};
  var bk=s.backupAt,bd=bk?daysSinceISO(bk):null;
  if(!data.sample&&(!bk||bd>=30)&&!snoozed('bk'))return {id:'bk',lab:'Backup',t:'Save a backup file',sub:bk?'It has been '+bd+' days. A fresh file takes a few seconds and protects your numbers.':'Your numbers live only on this phone. A backup file protects them if the phone is lost or reset.',act:'Save a backup file',days:30};
  if(!data.sample&&!(s.cushion>0)&&!snoozed('cu'))return {id:'cu',lab:'Stay afloat first',t:'Add a safety cushion?',sub:'Keep a little aside each month so a surprise doesn’t knock the plan off. Extra payments then come only from what’s above it.',act:'Set a cushion',days:90};
  if(!data.sample&&s.setupMode==='quick'&&daysSinceISO(s.setupAt)>=3&&!snoozed('up'))return {id:'up',lab:'More detail',t:'Want a more exact plan?',sub:'Add a partner’s pay, other income, or each bill. Nothing you entered is lost.',act:'Switch to detailed setup',days:30};
  return null;
}

function rotAct(id){
  if(id==='ci')openCheckin();
  else if(id==='ci0')doCheckin(null);
  else if(id==='pd')openPayday();
  else if(id==='ics')downloadPaydayICS();
  else if(id==='bk')openBackup('export');
  else if(id==='cu')openEdit('cushion');
  else if(id==='up')startUpgrade();
  else if(id==='inst')installPrompt();
}
/* ----- balances from a statement: check-in and the per-debt update ----- */
function setBalance(d,v,note){
  var prev=d.balance;if(prev!==null&&Math.abs(prev-v)<0.005)return false;
  d.balance=v;if(!d.est)d.est={};d.est.balance=false;
  if(d.start===null||d.start<v)d.start=v;
  data.history.push({id:'h'+Date.now().toString(36)+Math.floor(Math.random()*1e4),date:iso(today),debtId:d.id,name:d.name,amount:v,type:'balance',prev:prev,note:note||'Balance updated'});
  return true;
}
function dfText(){return C.cur&&!C.cur.never&&C.df&&C.df.date?dMYs(C.df.date):null;}
function afterBalanceUpdate(before,msg){
  save();var w=newWins();compute();var now=dfText();
  var t=msg+(now?' · debt-free '+now+(before&&before!==now?' (was '+before+')':''):'');
  commit(t);celebrateQueue(w);
}
function checkinDebts(){return data.debts.filter(function(d){return !d.asBill&&d.balance!==null;});}

function openUpdateBal(id){
  var d=debtById(id);if(!d)return;
  openSheet('Update '+d.name.split(' (')[0],'<p class="small muted">Type the balance on your latest statement. We keep your history and update your plan.</p>'+fld('ub','Balance on my statement ($)',d.balance==null?'':d.balance,{})+'<div class="btns" style="margin-top:0"><button type="button" class="btn" id="ubPaste">Paste a statement instead</button></div>',function(){
    var p=parseMoney($('ub').value,{required:true,max:1e8});if(!p.ok){setErr('ub',p.err);return false;}setErr('ub','');
    compute();var before=dfText();setBalance(d,p.val,'From my statement');
    $('sheet').close();afterBalanceUpdate(before,'Balance updated');return false;
  },{ok:'Update balance'});
  $('ubPaste').onclick=function(){$('sheet').close();openPaste(function(r){applyStatement(d,r);});};
}
/* ----- wins: % paid bar, interest saved ----- */
function interestSaved(){
  var mn=C.sc&&C.sc.min,c=C.cur;if(!mn||!c||mn.never||c.never||c.invalid||c.key==='min')return 0;
  return Math.max(0,Math.round(mn.interest-c.interest));
}
function winsHead(){
  if(!hasPlan()||!(C.start>0))return '';
  var pct=ringPct(),sv=interestSaved();
  var marks=[25,50,75].map(function(m){return '<b class="wbar-m" style="left:'+m+'%"></b>';}).join('');
  var labs=[[0,'0%'],[25,'25%'],[50,'50%'],[75,'75%'],[100,'Free']].map(function(x){return '<span style="left:'+x[0]+'%'+(x[0]===0?';transform:none':x[0]===100?';transform:translateX(-100%)':'')+'">'+x[1]+'</span>';}).join('');
  return '<div id="winsTop"><p style="margin-top:6px"><b class="num" id="pctPaid">'+pct+'%</b> of your debt is paid off since you started tracking</p><div class="wbar" role="progressbar" aria-label="Debt paid off" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+pct+'"><i style="width:'+pct+'%"></i>'+marks+'</div><div class="wbar-l" aria-hidden="true">'+labs+'</div>'+
    (sv>0?'<p class="small" id="savedLine"><span class="saved num">'+money0(sv)+'</span> less interest than paying only minimums, if you keep this plan.</p>':'')+'</div>';
}
function savedLineRing(){var sv=interestSaved();return sv>0?'<p class="ring-sub" id="ringSaved"><b>'+money0(sv)+'</b> less interest than minimums only</p>':'';}
/* ----- Plan > More ----- */
function stratCompare(){
  if(!hasPlan()||!C.cur||C.cur.invalid||C.cur.never)return null;
  var inp=C.inp,P=Math.max(C.cur.payment||0,firstMonthDue(inp)),out={P:P};
  ['avalanche','snowball'].forEach(function(k){
    var r=simulate(inp,{payment:P,strategy:k,noRows:true}),first=null;
    Object.keys(r.per).forEach(function(id){var p=r.per[id].payoff;if(p!=null&&p>0&&(first===null||p<first))first=p;});
    out[k]={months:r.months,interest:r.totalInterest,first:first,never:r.never};
  });
  return out;
}
function renderStratBox(){
  var el=$('stratBox');if(!el)return;var sc=stratCompare();
  if(!sc){el.innerHTML='<h3>Which debt gets the extra money?</h3><p class="small muted">Add a debt and a payment plan to compare.</p>';return;}
  var cur=data.settings.strategy;
  function col(k,name,sub){var x=sc[k];return '<div class="scol" data-on="'+(cur===k?1:0)+'" id="sc-'+k+'"><h4>'+gl(k,name)+'</h4><div class="sub">'+sub+'</div><div class="big num">'+dMYs(addMonths(C.df&&C.df.date?C.df.date:today,x.months-C.cur.months))+'</div><div class="small muted">debt-free</div><dl><dt>Interest</dt><dd class="num">'+money0(x.interest)+'</dd><dt>First debt gone</dt><dd>'+(x.first?'month '+x.first:'—')+'</dd></dl><button type="button" class="btn'+(cur===k?'':' primary')+'" data-use="'+k+'" aria-pressed="'+(cur===k)+'">'+(cur===k?'Using this':'Use '+name.toLowerCase())+'</button></div>';}
  var a=sc.avalanche,s=sc.snowball,line;
  var di=s.interest-a.interest,df=a.first&&s.first?a.first-s.first:0;
  if(di<1&&Math.abs(a.months-s.months)<1&&df<=0)line='For your debts both orders end up the same.';
  else line=(di>=1?'Avalanche saves about '+money0(di)+' in interest. ':'')+(df>0?'Snowball clears your first debt '+plural(df,'month')+' sooner. ':'')+(a.months!==s.months?(a.months<s.months?'Avalanche finishes '+plural(s.months-a.months,'month')+' earlier.':'Snowball finishes '+plural(a.months-s.months,'month')+' earlier.'):'');
  el.innerHTML='<h3>Which debt gets the extra money?</h3><p class="small muted">Both use your plan’s '+money0(Math.ceil(sc.P))+' a month, and each freed-up payment moves on to the next debt.</p><div class="scmp">'+col('avalanche','Avalanche','Least interest · highest APR first')+col('snowball','Snowball','Quickest wins · smallest balance first')+'</div><p class="small" id="stratLine" style="margin-top:10px">'+esc(line.trim())+'</p>';
}
function renderMore(){
  var el=$('moreCard');if(!el)return;
  if(!$('moreDet')){
    el.innerHTML='<details class="more-d" id="moreDet"><summary>More</summary>'+
     '<div class="mrow" id="stratBox"></div>'+
     '<div class="mrow"><h3>Rough month</h3><p class="small muted">A surprise bill, or extra you can’t send this month? See your new date and how to catch up. Minimums always stay paid.</p><div class="btns"><button type="button" class="btn" data-rough="spend">Plan a rough month</button></div></div>'+
     '<div class="mrow"><h3>Extra money</h3><p class="small muted">Got overtime or a bonus? See where to put it and how many months sooner you finish.</p><div class="btns"><button type="button" class="btn" data-extra="1">I got extra money</button></div></div>'+
     '<div class="mrow"><h3>Payday reminder</h3><p class="small muted">A repeating calendar event on every payday. One tap, made on this phone.</p><div class="btns"><button type="button" class="btn" data-pdics="1">Add payday reminder (.ics)</button></div></div>'+
     '<div class="mrow"><h3>Calendar</h3><p class="small muted">A file with your debt due dates and paydays for the next 12 months. It is built on this phone and never sent anywhere.</p><div class="btns"><button type="button" class="btn" data-ics="1">Download calendar (.ics)</button></div></div>'+
     '<div class="mrow"><h3>Printable plan</h3><p class="small muted">One page with your payment, order and dates. Choose Save as PDF in the print window to keep a copy.</p><div class="btns"><button type="button" class="btn" data-print="1">Print or save as PDF</button></div></div></details>';
  }
  renderStratBox();
  var wo=$('whyOrder');if(wo)wo.textContent=whyOrderText();
  var pe=$('planEst'),ei=estItems();if(pe)pe.innerHTML=ei.length&&hasPlan()?'<span class="chip est">Estimate</span> These dates rest on estimates: '+esc(estSummary(ei))+'. <button type="button" class="lnk" data-estopen="1">Review estimates</button>':'';
  var n=$('bkNote');if(n)n.textContent=bkText();
}
/* ----- Rough month ----- */
function roughCalc(kind,amt){
  var c=C.cur,inp=C.inp,st=data.settings.strategy,minD=firstMonthDue(inp);
  if(!hasPlan()||!c||c.invalid||c.never)return {bad:'We need a working plan first.'};
  if(!(amt>0))return {empty:true};
  var P=Math.max(c.payment||0,minD),level=!!c.level,minOnly=c.def&&c.def.kind==='min';
  var extra=Math.max(0,P-minD);
  if(minOnly||extra<0.005)return {minOnly:true};
  var cut=Math.min(amt,extra),over=amt-cut,base,m1,rest,R,catchPm,inp2;
  if(level){
    base={months:c.months,interest:c.interest,tot1:c.sim.rows[1]?c.sim.rows[1].total:0};
    var pays1={},left=cut,sum=0;Object.keys(c.pays).forEach(function(k){pays1[k]=c.pays[k];});
    orderDebts(inp.filter(function(d){return d.balance>0;}).map(function(d){return {id:d.id,bal:d.balance,apr:d.apr||0,min:d.min};}),st).forEach(function(d){
      if(left<=0)return;var fl=minOf(d,d.bal),can=Math.max(0,(pays1[d.id]||0)-fl),x=Math.min(left,can);pays1[d.id]=(pays1[d.id]||0)-x;left-=x;});
    cut=cut-left;over=amt-cut;
    m1=simulate(inp,{levelPays:pays1});
    if(!m1.rows[1])return {minOnly:true};
    inp2=inp.map(function(d){return {id:d.id,balance:m1.rows[1].bal[d.id],apr:d.apr,min:d.min};});
    rest=simulate(inp2,{levelPays:c.pays,noRows:true});
    R=base.months-1;
  }else{
    var bs=simulate(inp,{payment:P,strategy:st});
    base={months:bs.months,interest:bs.totalInterest,tot1:bs.rows[1]?bs.rows[1].total:0};
    m1=simulate(inp,{payment:P-cut,strategy:st});
    if(!m1.rows[1])return {minOnly:true};
    inp2=inp.map(function(d){return {id:d.id,balance:m1.rows[1].bal[d.id],apr:d.apr,min:d.min};});
    rest=simulate(inp2,{payment:P,strategy:st,noRows:true});
    R=base.months-1;
  }
  var out={cut:cut,over:over,P:P,baseMonths:base.months,never:rest.never,minOnly:false};
  if(rest.never){out.never=true;return out;}
  out.months=1+rest.months;out.delay=out.months-base.months;
  out.interestExtra=Math.max(0,(m1.rows[1].interest+rest.totalInterest)-base.interest);
  out.lump=Math.max(0,m1.rows[1].total-base.tot1);
  out.catchPm=null;out.R=R;
  if(out.delay>0&&R>=1){
    var need;
    if(level){var lp=levelPlan(inp2,R,{respectMin:data.settings.respectMin});need=lp.total-c.payment;}
    else need=solvePayment(inp2,R,st).payment-P;
    out.catchPm=Math.max(0.01,Math.ceil(need*100)/100);
  }
  return out;
}
function roughHtml(r,kind){
  var date=C.df&&C.df.date?C.df.date:null;
  if(r.bad)return '<p>'+esc(r.bad)+'</p>';
  if(r.empty)return '<p class="small muted">Type an amount to see what it does to your date.</p>';
  if(r.minOnly)return '<p><b>Your plan pays only the minimums,</b> so there is no extra to move. A rough month won’t change your date as long as every minimum is paid.</p>';
  if(r.never)return '<p><b>This would stop the plan from finishing.</b> Try a smaller amount.</p>';
  var h='';
  if(r.over>0.005)h+='<p class="small" style="margin-bottom:8px">Your plan has '+money0(Math.ceil(r.cut))+' of extra this month, so '+money0(Math.ceil(r.over))+' of that '+(kind==='spend'?'expense':'amount')+' has to come from your cushion or savings. Minimums still get paid.</p>';
  if(r.delay<=0)h+='<div class="big">Still on track</div><p>Your debt-free date doesn’t move'+(r.interestExtra>=1?', and it costs about '+money0(r.interestExtra)+' more interest':'')+'.</p>';
  else{
    var nd=date?addMonths(date,r.delay):null;
    h+='<div class="big" id="rmDate">'+(nd?dMYs(nd):'Later')+'</div><p>'+plural(r.delay,'month')+' later'+(date?' than '+dMYs(date):'')+', and about '+money0(r.interestExtra)+' more interest.</p>';
    h+='<p style="margin-top:8px"><b>To catch up'+(date?' to '+dMYs(date):'')+':</b></p><ul>';
    if(r.catchPm)h+='<li>Pay '+money0(Math.ceil(r.catchPm))+' more a month for the next '+plural(r.R,'month')+', or</li>';
    h+='<li>Add '+money0(Math.ceil(r.lump))+' once, next month.</li></ul>';
  }
  return h;
}
function openRough(kind){
  kind=kind==='skip'?'skip':'spend';
  if(!hasPlan()){toast('Add a debt first');return;}
  var extraNow=0;try{extraNow=Math.max(0,Math.ceil((C.cur.payment||0)-firstMonthDue(C.inp)));}catch(e){}
  var body='<p class="small muted">Pick what happened. We show your new date and how to catch up. Minimums always stay paid.</p>'+chipsHtml('rk',[['spend','A surprise expense'],['skip','I can’t send extra this month']],kind,{label:'What happened',cls:'sm'})+
    mf('rm','<span id="rmLab"></span>','',{ph:'e.g. 400'})+'<div class="rmres" id="rmRes" aria-live="polite"></div>';
  openSheet('Rough month',body,function(){return true;},{ok:'Done'});
  function labels(){var k=chipVal('rk');$('rmLab').textContent=k==='skip'?'How much extra can’t you send?':'How much was the expense?';}
  function recalc(){var k=chipVal('rk'),p=pm('rm',{max:1e7});labels();$('rmRes').innerHTML=p.ok&&p.val>0?roughHtml(roughCalc(k,p.val),k):'<p class="small muted">'+(p.ok?'Type an amount to see what it does to your date.':esc(p.err))+'</p>';}
  document.querySelectorAll('[data-chip="rk"]').forEach(function(b){b.addEventListener('click',function(){setChip('rk',b.dataset.val);if(b.dataset.val==='skip'&&!$('rm').value&&extraNow>0)$('rm').value=String(extraNow);recalc();});});
  $('rm').addEventListener('input',recalc);
  if(kind==='skip'&&extraNow>0)$('rm').value=String(extraNow);
  recalc();
}
/* ----- Calendar export (.ics): built locally, saved with a Blob, no network ----- */
function icsEsc(s){return String(s).replace(/\\/g,'\\\\').replace(/;/g,'\\;').replace(/,/g,'\\,').replace(/\r?\n/g,'\\n');}
function icsFold(line){
  var out=[],cur='',bytes=0,lim=75;
  for(var i=0;i<line.length;){
    var cp=line.codePointAt(i),ch=String.fromCodePoint(cp),b=cp<0x80?1:cp<0x800?2:cp<0x10000?3:4;
    if(bytes+b>lim){out.push(cur);cur=' ';bytes=1;lim=75;}
    cur+=ch;bytes+=b;i+=ch.length;
  }
  out.push(cur);return out.join('\r\n');
}
function ymd(d){return d.getFullYear()+('0'+(d.getMonth()+1)).slice(-2)+('0'+d.getDate()).slice(-2);}
function buildICS(){
  var end=addMonths(today,12),ev=[];
  data.debts.forEach(function(d){
    if(d.asBill||!d.dueDay||(d.balance!==null&&d.balance<=0.005))return;
    var per=C.cur&&C.cur.sim&&C.cur.sim.per[d.id],last=per&&per.payoff!=null?per.payoff+1:999;
    for(var k=0;k<=12;k++){
      var m=today.getMonth()+k,y=today.getFullYear()+Math.floor(m/12),mm=((m%12)+12)%12,day=Math.min(d.dueDay,new Date(y,mm+1,0).getDate()),dt=new Date(y,mm,day);
      if(dt<today||dt>end||k>last)continue;
      ev.push({d:dt,uid:'due-'+d.id+'-'+ymd(dt),sum:'Pay '+d.name.split(' (')[0]+(d.min!=null?' (at least '+money2(d.min)+')':''),desc:'Payoff plan reminder. Pay at least the minimum, or more if your plan says so.',alarm:true});
    }
  });
  if(C.ctx){paychecksIn(C.ctx,today,end).forEach(function(dt){ev.push({d:dt,uid:'pay-'+ymd(dt),sum:'Payday'+(data.income.youCheck>0?' (about '+money0(data.income.youCheck)+')':''),desc:'Open Payoff to see what to pay from this check.',alarm:false});});}
  ev.sort(function(a,b){return a.d-b.d||(a.uid<b.uid?-1:1);});
  var stamp=new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d+/,''),L=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Payoff//Local//EN','CALSCALE:GREGORIAN','METHOD:PUBLISH','X-WR-CALNAME:Payoff plan'];
  ev.forEach(function(e){
    var nx=new Date(e.d.getFullYear(),e.d.getMonth(),e.d.getDate()+1);
    L.push('BEGIN:VEVENT','UID:'+e.uid+'@payoff.local','DTSTAMP:'+stamp,'DTSTART;VALUE=DATE:'+ymd(e.d),'DTEND;VALUE=DATE:'+ymd(nx),'SUMMARY:'+icsEsc(e.sum),'DESCRIPTION:'+icsEsc(e.desc),'TRANSP:TRANSPARENT');
    if(e.alarm)L.push('BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+icsEsc(e.sum),'TRIGGER:-P1D','END:VALARM');
    L.push('END:VEVENT');
  });
  L.push('END:VCALENDAR');
  return {text:L.map(icsFold).join('\r\n')+'\r\n',count:ev.length};
}
function downloadICS(){
  if(!hasPlan()){toast('Add a debt first');return;}
  var r=buildICS();
  var bad=function(){toast('Couldn’t make the file on this browser.');};
  try{saveFile(new Blob([r.text],{type:'text/calendar;charset=utf-8'}),'payoff-calendar-'+iso(today)+'.ics','text/calendar').then(function(x){if(x==='cancelled')return;toast(r.count+' reminders saved. Open the file to add them to your calendar.');},bad);}
  catch(e){bad();}
}
/* ----- Printable one-page plan (window.print only) ----- */
function buildPrint(){
  var c=C.cur,ok=hasPlan()&&c&&!c.invalid,py=payPY(),cash=C.cash,st=data.settings.strategy;
  var h='<h1>My payoff plan</h1><p class="pn">Made on '+esc(dLong(today))+'. Estimates, based on the numbers I entered.</p>';
  if(!ok)return h+'<p>Add a debt in Payoff to build a plan.</p>';
  var dfd=c.never?'Not yet at this payment':(C.df&&C.df.date?dMY(C.df.date):'—'),per=c.payment*12/py;
  h+='<h2>The plan</h2><table><tbody><tr><th>Debt-free</th><td class="big">'+esc(dfd)+'</td></tr><tr><th>Pay toward debt</th><td>'+money0(Math.ceil(c.payment))+' a month · about '+money0(Math.ceil(per))+' each paycheck</td></tr><tr><th>Extra money goes to</th><td>'+(st==='snowball'?'Smallest balance first (snowball)':'Highest interest first (avalanche)')+'</td></tr><tr><th>Interest left to pay</th><td>'+(c.never?'—':money0(c.interest))+'</td></tr>'+(cash.cushion>0?'<tr><th>Safety cushion</th><td>'+money0(cash.cushion)+' a month kept aside first</td></tr>':'')+'<tr><th>Left for debt each month</th><td>'+money0(cash.avail)+' after bills'+(cash.setAside>0?' and set-aside':'')+'</td></tr></tbody></table>';
  var rows=planList().concat(fixedList().filter(function(d){return d.balance!==null;})).slice(0,12).map(function(d){var dd=d.dueDay?'the '+d.dueDay+ordSuf(d.dueDay):'—',plan=d.kind==='card'||d.kind==='car';return '<tr><td>'+esc(d.name.split(' (')[0])+'</td><td>'+(d.balance==null?'—':money0(d.balance))+'</td><td>'+(d.apr==null?'—':d.apr+'%')+'</td><td>'+(d.min==null?(plan?'about '+money0(minOf(d,d.balance||0)):'—'):money0(d.min))+'</td><td>'+dd+'</td><td>'+(plan?esc(payoffTxt(d)):'Fixed bill')+'</td></tr>';}).join('');
  h+='<h2>My debts</h2><table><thead><tr><th>Debt</th><th>Balance</th><th>APR</th><th>Minimum</th><th>Due</th><th>Paid off by</th></tr></thead><tbody>'+rows+'</tbody></table>';
  var nu=nextUp(null);
  h+='<h2>Each month</h2><p>Pay every minimum on time. Then put the extra on '+(nu?esc(nu.name.split(' (')[0]):'your next debt')+'. When a debt is gone, its payment rolls to the next one.</p>';
  h+='<p class="pn">Take-home about '+money0(cash.income)+' a month · bills '+money0(cash.bills+cash.mort+cash.loan+cash.wb)+' a month.</p>';
  return h;
}
function ordSuf(n){n=+n;var t=n%100;if(t>=11&&t<=13)return 'th';return ({1:'st',2:'nd',3:'rd'})[n%10]||'th';}
function doPrint(){$('printSheet').innerHTML=buildPrint();try{window.print();}catch(e){toast('Printing isn’t available here.');}}
/* ----- events for the phase-2 controls ----- */
document.addEventListener('click',function(e){
  var t=e.target&&e.target.closest?e.target.closest('[data-gl],[data-rough],[data-checkin],[data-ics],[data-print],[data-use],[data-rotact],[data-rotno],[data-instno],[data-upg],[data-ubal]'):null;
  if(!t)return;
  if(t.dataset.gl){e.preventDefault();openGloss(t.dataset.gl);return;}
  if(t.dataset.rough!==undefined){try{$('sheet').close();}catch(x){}openRough(t.dataset.rough);return;}
  if(t.dataset.checkin){openCheckin();return;}
  if(t.dataset.ics){downloadICS();return;}
  if(t.dataset.print){doPrint();return;}
  if(t.dataset.use){data.settings.strategy=t.dataset.use;save();renderAll();toast('Extra money now goes to '+(t.dataset.use==='snowball'?'the smallest balance first':'the highest interest first'));return;}
  if(t.dataset.rotact){rotAct(t.dataset.rotact);return;}
  if(t.dataset.instno){installDismiss();renderRot();return;}
  if(t.dataset.rotno){var id=t.dataset.rotno;snoozeFor(id,+t.dataset.days||7);renderRot();return;}
  if(t.dataset.upg){startUpgrade();return;}
});
