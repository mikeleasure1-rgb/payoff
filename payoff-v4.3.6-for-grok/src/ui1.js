/* ===== Today + Plan screens ===== */
var offset=0;
var rollTok={};
function roll(el,val,fmt){
  if(!el)return;var id=el.id||('r'+Math.random());
  var to=Number(val);if(!isFinite(to)){el.textContent='—';delete el.dataset.v;return;}
  if(fmt===money0&&Math.abs(to)>=0.995)fmt=moneyWhole;   /* V4.3.6: no cents flash while rolling to a figure of $1 or more */
  var from=el.dataset.v!==undefined?Number(el.dataset.v):null;el.dataset.v=String(to);
  var tok=rollTok[id]=(rollTok[id]||0)+1;
  if(REDUCED||from===null||from===to){el.textContent=fmt(to);return;}
  var t0=performance.now(),D=260;
  (function step(t){if(rollTok[id]!==tok)return;var p=Math.min(1,(t-t0)/D),e=1-Math.pow(1-p,3);el.textContent=fmt(from+(to-from)*e);if(p<1)requestAnimationFrame(step);else el.textContent=fmt(to);})(t0);
}
/* Hero count-up: the first time a figure appears (per page load) it counts up from 0; later changes glide from the old value. Presentation only. */
var heroPrev={};
function countTo(el,key,val,fmt){
  if(!el)return;var to=Number(val);if(!isFinite(to)){el.textContent='—';return;}
  var first=heroPrev[key]===undefined,from=first?0:heroPrev[key];heroPrev[key]=to;
  var tok=rollTok['h'+key]=(rollTok['h'+key]||0)+1;
  if(REDUCED||from===to){el.textContent=fmt(to);return;}
  var t0=performance.now(),D=first?760:260;el.textContent=fmt(from);
  (function step(t){if(rollTok['h'+key]!==tok)return;var p=Math.min(1,(t-t0)/D),e=1-Math.pow(1-p,4);el.textContent=fmt(from+(to-from)*e);if(p<1)requestAnimationFrame(step);else el.textContent=fmt(to);})(t0);
}
function setNowText(el,txt){if(el&&el.textContent!==txt)el.textContent=txt;}

/* ---------- Today ---------- */
var F=12/26; /* set from the pay frequency in compute() */
function firstPays(){var r=C.cur&&C.cur.sim&&C.cur.sim.rows;return r&&r.length>1?r[1].pays:{};}
function allocation(){
  var cash=C.cash,inc=data.income,s=data.settings,first=firstPays(),pay=0,minPart=0;
  planList().forEach(function(d){var p=first[d.id]||0;pay+=p;minPart+=Math.min(p,d.balance>0.005?minOf(d,d.balance):0);});
  var otM=s.sl.ot*otNetPerHr()*pym(),ex=s.sl.extra;
  var share=(cash.partner-cash.wb+cash.rent+otM+ex)*F;
  var pool=inc.youCheck+share;
  var seg=[
    {k:'bills',label:'Bills',v:cash.bills*F,col:'var(--seg-bills)'},
    {k:'mort',label:'Mortgage & fixed loans',v:(cash.mort+cash.loan)*F,col:'var(--seg-mort)'},
    {k:'min',label:'Card + loan minimums',v:minPart*F,col:'var(--seg-min)'},
    {k:'extra',label:'Extra to debt',v:Math.max(0,pay-minPart)*F,col:'var(--seg-extra)'},
    {k:'tax',label:'Tax set-aside',v:cash.setAside*F,col:'var(--seg-tax)',est:true}
  ];
  var used=0;seg.forEach(function(x){used+=x.v;});
  return {seg:seg,pool:pool,share:share,left:pool-used,pay:pay,minPart:minPart,check:inc.youCheck};
}
function checklist(){
  var ctx=C.ctx;if(!ctx)return {np:null,items:[]};
  var np=nextPaycheck(ctx,today);if(!np)return {np:null,items:[]};
  var E=nextAfter(ctx,nextAfter(ctx,np)),rep=windowDays(ctx,today,E),items=[],seen={};
  if(!rep.error)rep.events.forEach(function(e){
    var key=iso(e.date)+'|'+e.id,ck=data.checked[key];seen[key]=1;
    var it0={key:key,date:e.date,id:e.id,name:e.name,fixed:e.fixed,amount:ck?ck.amount:e.amount,checked:!!ck,dueEst:e.dueEst};
    /* V4.3.1 (B10): the plan puts an overdue card/loan payment on today. Its label must say what Calendar and the top list say: the real due day this month, already past, so "Past due" (sdate is for the label only; key and date stay as they were). */
    try{if(!e.fixed&&!ck&&e.date.getTime()===today.getTime()){var dx=debtById(e.id);
      if(dx&&dx.dueDay){var ad=new Date(today.getFullYear(),today.getMonth(),Math.min(dx.dueDay,dim(today.getFullYear(),today.getMonth())));if(ad<today)it0.sdate=ad;}}}catch(x){}
    items.push(it0);
  });
  Object.keys(data.checked).forEach(function(k){
    if(seen[k])return;var c=data.checked[k],d=parseISO(c.date);
    if(d&&d>=addDays(today,-3)&&d<E)items.push({key:k,date:d,id:c.debtId,name:c.name,fixed:c.fixed,amount:c.amount,checked:true});
  });
  items.sort(function(a,b){return a.date-b.date||(a.name<b.name?-1:1);});
  items.forEach(function(it){it.grp=it.date<np?0:(it.date<nextAfter(C.ctx,np)?1:2);});
  return {np:np,items:items};
}
function itemSub(it){
  var d=debtById(it.id),sd=v41Due(it.sdate||it.date,it.checked),t=v41Pill(sd.st,sd.word)+(sd.st==='plain'?'':' '+esc(dWk(it.sdate||it.date)))+(it.dueEst?' (guess)':'');   /* V41-02: status words, text is escaped here */
  if(d&&!it.fixed&&d.balance!==null){
    var mn=minOf(d,Math.max(d.balance,0.01)),ab=it.amount-mn;
    if(!it.checked&&ab>0.5)t+=' · includes '+fm(ab)+' above the '+fm(mn)+' minimum';   /* V4.3.4 (N7): cents when there are cents, same as the Before then line */
  }else if(it.fixed)t+=' · fixed bill';
  return t;
}
function renderPayCard(){
  var wasOpen=!!($('payDet')&&$('payDet').open);var cl=checklist(),al=allocation(),inc=data.income,h='';
  C.cl=cl;C.al=al;
  var np=cl.np,dd=np?diffDays(today,np):null;
  h+='<div class="hd"><div><div class="lab">Next payday</div><div class="num" style="font-size:26px;font-weight:800;line-height:1.15;margin-top:2px">'+(np?esc(dWk(np)):'Set your payday')+'</div>';
  h+='<div class="small muted">'+(np?(dd===0?'Today':dd===1?'Tomorrow':'In '+dd+' days'):'')+' '+(data.settings.payEst?EST:'')+'</div></div><button class="btn" type="button" id="pdEdit">Change</button></div>';
  h+=promoWarnHtml();h+=shortWarnHtml();
  h+=heroHtml(cl);
  h+='<div class="do-links"><button type="button" class="lnk" data-go="plan">See my charts</button><button type="button" class="lnk" data-extra="1">Got overtime or a bonus?</button></div>';
  h+='<details class="pay-det" id="payDet"'+(wasOpen?' open':'')+'><summary>Where this check goes</summary>';
  h+='<div class="lab" style="margin-top:18px">This check (per check)</div><div class="num" style="font-size:32px;font-weight:800;line-height:1.1" id="chkAmt">'+money0(inc.youCheck)+'</div>';
  var tot=0;al.seg.forEach(function(x){tot+=x.v;});var leftPos=Math.max(0,al.left);
  var aria=al.seg.map(function(x){return x.label+' '+money0(x.v);}).join(', ')+', '+(al.left>=0?'left over '+money0(al.left):'short '+money0(-al.left));
  h+='<div class="alloc" role="img" aria-label="Where a typical check goes: '+esc(aria)+'">'+al.seg.map(function(x){return '<i style="flex-grow:'+Math.max(0.0001,x.v).toFixed(2)+';background:'+x.col+'"></i>';}).join('')+(leftPos>0?'<i style="flex-grow:'+leftPos.toFixed(2)+';background:transparent"></i>':'')+'</div>';
  h+='<ul class="leg">'+al.seg.map(function(x){return '<li><i style="background:'+x.col+'"></i><span>'+x.label+(x.est?' ':'')+'</span><b>'+money0(x.v)+'</b></li>';}).join('')+'<li><i style="background:var(--track);border:1px solid var(--line2)"></i><span>'+(al.left>=0?'Left over':'Short')+'</span><b class="p-amt" data-state="'+(al.left>=0?'plain':'late')+'">'+money0(Math.abs(al.left))+'</b></li></ul>';
  h+='<p class="note">Includes about '+money0(Math.max(0,al.share))+' a check, spread evenly: '+(inc.partnerOn?'your partner’s pay after their own budget':'any extra income')+(inc.partnerOn&&inc.rent>0?' and ':'')+(inc.partnerOn&&inc.rent>0?esc(inc.extraName.toLowerCase())+' before the tax set-aside':'')+((data.settings.sl.ot>0||data.settings.sl.extra>0)?', plus the overtime and extra you set':'')+'. '+(inc.rentEst||inc.partnerEst?EST:'')+'</p>';
  /* checklist */
  h+='<div style="margin-top:18px;display:flex;justify-content:space-between;align-items:center"><h2 style="font-size:17px;font-weight:700">Due checklist</h2><button class="btn ghost" type="button" id="logOther">Log another</button></div>';
  if(!cl.items.length){h+='<p class="note">Nothing due in the next few weeks. Nice.</p>';}
  else{
    var G=['Due before payday','Check of '+(np?dShort(np):''),'Check of '+(np?dShort(nextAfter(C.ctx,np)):'')],lastG=-1,pd=0,all=0;
    cl.items.forEach(function(it){all+=it.amount;if(it.checked)pd+=it.amount;});
    h+='<ul class="ck">';
    cl.items.forEach(function(it){
      if(it.grp!==lastG){h+='</ul><div class="ckg">'+esc(G[it.grp])+'</div><ul class="ck">';lastG=it.grp;}
      h+='<li data-state="'+v41Due(it.sdate||it.date,it.checked).st+'"><button type="button" class="ckrow" role="checkbox" aria-checked="'+it.checked+'" data-ck="'+esc(it.key)+'" aria-label="'+(it.checked?'Paid. Tap to undo: ':'Mark paid: ')+esc(it.name.split(' (')[0])+' '+fm(it.amount)+'"><span class="box" aria-hidden="true"><svg class="ico" style="width:18px;height:18px;stroke-width:2.4"><use href="#i-check"/></svg></span><span class="tx"><span class="t1" style="display:block">'+esc(it.name.split(' (')[0])+'</span><span class="t2" style="display:block">'+itemSub(it)+'</span></span><span class="am">'+fm(it.amount)+'</span></button></li>';
    });
    h+='</ul>';
    var pct=all>0?(pd>=all-0.005?100:Math.min(99,Math.floor(pd/all*100+1e-9))):0;   /* V4.3.3: 100% only when everything in the list is paid */
    h+='<div class="prog" role="progressbar" aria-label="Paid so far" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+pct+'"><i style="width:'+pct+'%"></i></div><div class="small muted" style="margin-top:6px"><b style="color:var(--text)">'+money2(pd)+'</b> paid of '+money2(all)+' due in this stretch.</div>';
  }
  h+='</details>';
  $('payCard').innerHTML=h;
}
function ringPct(){return (C.debtFree||!(C.start>0.005))?100:v431Pct(C.progress,C.total);}   /* V4.3.1: shared rounding (status.js v431Pct) */
function renderRing(){
  var c=C.cur,R=96,CI=2*Math.PI*R,pr=Math.max(0.004,C.progress);
  var date=!C.debtFree&&c&&!c.never&&C.df&&C.df.date?C.df.date:null,dleft=date?diffDays(today,date):null,mleft=c&&!c.never?c.months:null;
  var v=C.debtFree?'Done':(date?dMYs(date):(c&&c.never?'Not yet':'—'));
  var sub=date?(plural(mleft,'month')+' · '+dleft.toLocaleString('en-US')+' days'):(!C.debtFree&&c&&c.never?'A bit more each month':'');
  var h='<div class="lab" style="position:relative">Left to pay on cards and loans</div><div class="hero-n num" id="heroLeft" style="position:relative">'+money0(C.total)+'</div><div class="ringwrap"><svg viewBox="0 0 240 240" aria-hidden="true" focusable="false"><defs><linearGradient id="rg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:var(--g1)"/><stop offset="1" style="stop-color:var(--g2)"/></linearGradient></defs><circle class="rtrack" cx="120" cy="120" r="'+R+'" fill="none" stroke-width="16"/><circle class="rarc" id="rarc" cx="120" cy="120" r="'+R+'" fill="none" stroke-width="16" stroke-dasharray="'+CI.toFixed(2)+'" stroke-dashoffset="'+(REDUCED?(CI*(1-pr)).toFixed(2):CI.toFixed(2))+'"/></svg><div class="mid"><div class="k">Debt-free</div><div class="v num" id="ringV">'+esc(v)+'</div><div class="s" id="ringS">'+esc(sub)+'</div></div></div>';
  h+='<p class="ring-sub"><b>'+v433Paid(C.start-C.total,C.total)+'</b> of '+v433Of(C.start,C.total)+' paid off · <b>'+ringPct()+'%</b> done</p>';h+=savedLineRing();h+=estNoteHtml();h+=lastCheckinLine();
  var el=$('ringCard');el.innerHTML=h;countTo($('heroLeft'),'left',C.total,money0);
  if(!REDUCED){var a=$('rarc');requestAnimationFrame(function(){requestAnimationFrame(function(){a.setAttribute('stroke-dashoffset',(CI*(1-pr)).toFixed(2));});});}
}
function renderRent(){
  var cash=C.cash,inc=data.income,s=data.settings,toDebt=(cash.rent-cash.setAside)*s.sl.rentPct/100;
  var rcEl=$('rentCard');if(!inc.extraOn||!(cash.rent>0)){rcEl.hidden=true;rcEl.innerHTML='';return;}rcEl.hidden=false;
  var h='<div class="hd"><div><div class="lab">'+esc(inc.extraName)+'</div><div class="num" style="font-size:32px;font-weight:800;line-height:1.15;margin-top:2px">+'+money0(cash.rent)+'<span class="muted" style="font-size:16px;font-weight:600"> / month</span></div></div>'+(inc.rentEst?EST:'')+'</div>';
  h+='<ul class="cf" style="margin-top:6px"><li><span>Set aside for taxes ('+(Math.round(inc.setAsidePct*10)/10)+'%) '+(inc.rentEst?EST:'')+'</span><span class="v">−'+money0(cash.setAside)+' / month</span></li><li><span>Yours to use</span><span class="v">'+money0(cash.rent-cash.setAside)+' / month</span></li><li><span>Going to debt ('+Math.round(s.sl.rentPct)+'%)</span><span class="v">'+money0(toDebt)+'</span></li></ul>';
  h+=(inc.rentEst?'<p class="note">The set-aside is a guess. Adjust it to what you really owe in tax.</p>':'')+'<div class="acts" style="grid-template-columns:1fr"><button class="btn" type="button" data-edit="extra">Change extra income or set-aside</button></div>';
  $('rentCard').innerHTML=h;
}
function insightData(){
  var c=C.cur;if(!c||!c.level||c.never)return null;
  var inp=C.inp,st=data.settings.strategy,s2=simulate(inp,{levelPays:c.pays,extraMonthly:100,strategy:st});
  var o=nextUp(null);return {months:c.months-s2.months,saved:c.interest-s2.totalInterest,first:o?o.name.split(' (')[0]:null,apr:o?o.apr:0};
}
function renderInsight(){
  var c=C.cur,d=C.debtFree?null:insightData(),h='<div class="lab">One thing to know</div>';
  if(C.debtFree)h+='<p style="font-size:19px;font-weight:700;line-height:1.35;margin-top:6px">You’re debt-free on cards and loans. Keep the habit going.</p>';
  else if(d&&d.saved>=1)h+='<p style="font-size:19px;font-weight:700;line-height:1.35;margin-top:6px">An extra $100 a month would save you <span style="color:var(--accent-text)">'+money0(d.saved)+'</span> in interest'+(d.months>0?' and finish '+plural(d.months,'month')+' sooner':'')+'. It goes to '+esc(d.first||'your next debt')+' first'+(data.settings.strategy==='snowball'?' (smallest balance).':' (highest rate).')+'</p>';
  else if(c&&c.def.kind==='min')h+='<p style="font-size:19px;font-weight:700;line-height:1.35;margin-top:6px">Minimums only is the slowest road. Try the 12-month plan on the Plan tab.</p>';
  else if(c&&c.never)h+='<p style="font-size:19px;font-weight:700;line-height:1.35;margin-top:6px">The payment doesn’t cover the interest yet. A little more on the Plan tab gets it moving.</p>';
  else if(c&&!c.never&&C.df&&C.df.date)h+='<p style="font-size:19px;font-weight:700;line-height:1.35;margin-top:6px">You’ll be debt-free by '+dMYs(C.df.date)+'. Open the Plan tab to compare other timelines.</p>';
  else h+='<p style="font-size:19px;font-weight:700;line-height:1.35;margin-top:6px">Your plan is on track. Open the Plan tab to compare other timelines.</p>';
  h+='<div class="acts" style="grid-template-columns:1fr"><button class="btn" type="button" data-cmpgo="1">Compare payoff timelines</button></div>';
  $('insight').innerHTML=h;
}
function renderToday(){setNowText($('tDate'),dLong(today));var df=$('tDF'),dd=C.cur&&!C.cur.never&&C.df&&C.df.date?C.df.date:null;df.hidden=!dd;if(dd)setNowText(df,'Debt-free '+dMYs(dd)+(estItems().length?' · est.':''));renderPayCard();renderRing();renderRot();renderRent();renderInsight();}

/* ---------- Plan ---------- */
var SCEN=[['min','Minimums'],['6','6 mo'],['12','12 mo'],['18','18 mo'],['24','24 mo'],['custom','Custom']];
var PER=[['full','Full plan'],['1d','24 hr'],['7d','7 days'],['14d','One paycheck'],['1m','1 mo'],['3m','3 mo'],['6m','6 mo'],['12m','12 mo'],['custom','Custom']];
function setRange(el,v,max,txt){el.value=String(v);el.style.setProperty('--p',(max>0?v/max*100:0).toFixed(1)+'%');el.setAttribute('aria-valuetext',txt);}
function renderWhatIf(){
  var s=data.settings,sl=s.sl,cash=C.cash,p=C.params,perHr=otNetPerHr(),c=C.cur;
  var otMo=sl.ot*perHr*pym(),rentNet=Math.max(0,cash.rent-cash.setAside),rentToDebt=rentNet*sl.rentPct/100;
  $('slOt').disabled=!(perHr>0);
  setRange($('slOt'),sl.ot,40,sl.ot+' overtime hours per check, about '+money0(sl.ot*perHr)+' a check after taxes');
  setRange($('slRent'),sl.rentPct,100,Math.round(sl.rentPct)+' percent of extra income toward debt, '+money0(rentToDebt)+' a month');
  setRange($('slExtra'),sl.extra,2000,money0(sl.extra)+' extra each month');
  $('slOtV').textContent=(sl.ot%1?sl.ot.toFixed(1):sl.ot)+' hrs';$('slRentV').textContent=Math.round(sl.rentPct)+'%';$('slExtraV').textContent=money0(sl.extra);
  $('slOtH').textContent=perHr>0?'About '+money0(perHr)+' an hour after taxes: '+money0(sl.ot*perHr)+' a check, '+money0(otMo)+' a month.':'Add your after-tax overtime rate in Money to turn this on.';
  $('slRentH').textContent=money0(rentToDebt)+' a month of '+money0(rentNet)+' (extra income after set-aside).';
  countTo($('wiMoney'),'wi',C.money,money0);
  $('wiBreak').textContent=money0(cash.avail0)+' base pay'+' + '+money0(rentToDebt)+' extra income'+' + '+money0(otMo)+' overtime'+' + '+money0(sl.extra)+' extra';
  var res='',savedM=null,savedI=null;
  if(c&&!c.invalid&&!c.never){
    var mn=C.sc.min;
    savedM=mn&&!mn.never?mn.months-c.months:null;savedI=mn&&!mn.never?mn.interest-c.interest:null;
    res='<div class="stat"><div class="n" id="rDate">'+(C.df&&C.df.date?dMYs(C.df.date):'Paid off')+'</div><div class="l">debt-free</div></div>'+
        '<div class="stat"><div class="n"><span id="rMon">'+(savedM===null?'All':Math.max(0,savedM))+'</span></div><div class="l">'+(savedM===null?'minimums never finish':'months sooner than minimums')+'</div></div>'+
        '<div class="stat"><div class="n"><span id="rInt">'+(savedI===null?'—':money0(Math.max(0,savedI)))+'</span></div><div class="l">'+(savedI===null?'':'less interest than minimums')+'</div></div>';
  }else res='<div class="stat" style="grid-column:1/-1"><div class="n">Not at this pace</div><div class="l">Your money is smaller than the interest. Move a slider up.</div></div>';
  $('wiRes').innerHTML=res;
  if(savedM!==null){var rm=$('rMon'),ri=$('rInt');rm.dataset.v=String(Math.max(0,savedM));ri.dataset.v=String(Math.max(0,savedI));}
  var note='';
  if(c&&!c.invalid){
    if(c.def.kind==='min')note='Minimums only: each debt gets its minimum and nothing more.';
    else if(c.never)note='';
    else{var sp=C.money-c.payment;note='Your money covers the <b>'+esc(c.label.toLowerCase().replace('your pace: ',''))+'</b> plan: '+money0(Math.ceil(c.payment))+' a month'+(sp>=1?', '+money0(sp)+' to spare.':'.');}
  }
  $('wiNote').innerHTML=note;
  $('wiEst').hidden=!(data.income.rentEst||s.payEst||data.income.partnerEst);
}
function liveWhatIf(){
  /* cheap path while a slider is moving: recompute and update numbers only */
  compute();
  var s=data.settings,sl=s.sl,cash=C.cash,perHr=otNetPerHr(),c=C.cur;
  var rentNet=Math.max(0,cash.rent-cash.setAside),rentToDebt=rentNet*sl.rentPct/100,otMo=sl.ot*perHr*pym();
  $('slOt').setAttribute('aria-valuetext',sl.ot+' overtime hours per check, about '+money0(sl.ot*perHr)+' a check after taxes');
  $('slRent').setAttribute('aria-valuetext',Math.round(sl.rentPct)+' percent of extra income toward debt, '+money0(rentToDebt)+' a month');
  $('slExtra').setAttribute('aria-valuetext',money0(sl.extra)+' extra each month');
  $('slOt').style.setProperty('--p',(sl.ot/40*100).toFixed(1)+'%');$('slRent').style.setProperty('--p',sl.rentPct.toFixed(1)+'%');$('slExtra').style.setProperty('--p',(sl.extra/2000*100).toFixed(1)+'%');
  $('slOtV').textContent=(sl.ot%1?sl.ot.toFixed(1):sl.ot)+' hrs';$('slRentV').textContent=Math.round(sl.rentPct)+'%';$('slExtraV').textContent=money0(sl.extra);
  $('slOtH').textContent='About '+money0(perHr)+' an hour after taxes: '+money0(sl.ot*perHr)+' a check, '+money0(otMo)+' a month.';
  $('slRentH').textContent=money0(rentToDebt)+' a month of your '+money0(rentNet)+' extra income after the tax set-aside.';
  renderCompare();
  countTo($('wiMoney'),'wi',C.money,money0);
  $('wiBreak').textContent=money0(cash.avail0)+' base pay + '+money0(rentToDebt)+' extra income + '+money0(otMo)+' overtime + '+money0(sl.extra)+' extra';
  var mn=C.sc.min;
  if(c&&!c.invalid&&!c.never&&$('rDate')){
    setNowText($('rDate'),C.df&&C.df.date?dMYs(C.df.date):'Paid off');
    if(mn&&!mn.never){roll($('rMon'),Math.max(0,mn.months-c.months),function(v){return String(Math.round(v));});roll($('rInt'),Math.max(0,mn.interest-c.interest),money0);}
  }else renderWhatIf();
}
function renderPresets(){
  var s=data.settings.scenario,inp=C.inp;
  $('presets').innerHTML=SCEN.map(function(p){
    var k=p[0],sc=C.sc[k],amt,chip='';
    if(k==='custom'){amt=(data.settings.customMode==='amount'?money0(data.settings.customAmount):data.settings.customMonths+' mo');if(sc&&!sc.invalid){var f=fitFor(sc.payment);chip='<span class="chip '+(f.k==='ok'?'ok':f.k==='est'?'est':'bad')+'">'+esc(f.txt)+'</span>';}}
    else if(sc){amt=money0(Math.ceil(sc.payment))+'/mo';var f2=fitFor(sc.payment);chip='<span class="chip '+(f2.k==='ok'?'ok':f2.k==='est'?'est':'bad')+'">'+esc(f2.txt)+'</span>';}
    return '<button type="button" class="preset" data-sc="'+k+'" aria-pressed="'+(s===k)+'"><span class="pn">'+p[1]+'</span><span class="pa">'+amt+'</span>'+chip+'</button>';
  }).join('');
  $('customBox').hidden=(s!=='custom');
  var cm=data.settings.customMode;
  document.querySelectorAll('[data-cm]').forEach(function(b){b.setAttribute('aria-pressed',String(b.dataset.cm===cm));});
  $('customLab').textContent=cm==='amount'?'Dollars to pay each month (toward cards + loans)':'Months to finish (1 to 120)';
}

/* ---------- Compare timelines (6 / 12 / 18 / 24 months, your pace, minimums only) ---------- */
var CMP=[['auto','Your pace'],['6','6 months'],['12','12 months'],['18','18 months'],['24','24 months'],['min','Minimums only']];
var cmpOpen={};
/* Debt-free month for any scenario, without building the whole dated timeline: the last card or loan payment lands on that debt's due day. */
function dfDate(sc){
  if(!sc||sc.never||!sc.sim||!C.planInfo)return null;
  var mini={today:today,anchor:new Date(today.getFullYear(),today.getMonth(),Math.min(today.getDate(),28))};
  mini.ms=function(k){return k<=0?today:addMonths(mini.anchor,k);};
  var best=null;
  C.planInfo.forEach(function(p){var pr=sc.sim.per[p.id];if(!pr||!pr.payoff)return;var d=dueDate(mini,pr.payoff,p.dueDay);if(!best||d>best)best=d;});
  return best;
}
function cmpFit(sc){
  /* real money for cards + loans (what Today, Money and the Plan banner use), rounded once like shortAmt, so every "short" figure matches. The what-if sliders snap to the chosen plan, so they never count as money you have. */
  var need=Math.ceil(sc.payment-1e-9),have=availR(C.cash),gap=need-have;
  if(gap<=0)return {ok:true,spare:have-need};
  var perHr=otNetPerHr()*pym(),hrs=perHr>0?Math.ceil(gap/perHr*2-1e-9)/2:null;
  return {ok:false,gap:gap,hrs:(hrs!==null&&hrs<=40)?hrs:null};
}
function cmpRow(def){
  var k=def[0],sc=C.sc[k],on=data.settings.scenario===k,h='';
  if(!sc||sc.invalid)return '';
  var never=!!sc.never,dt=dfDate(sc),need=Math.ceil(sc.payment-1e-9),perCheck=sc.payment*F;
  var pays=sc.level?sc.pays:((sc.sim.rows[1]&&sc.sim.rows[1].pays)||{});
  var label=def[1],sub='';
  if(k==='auto'){
    if(C.autoN==null){label='Your pace';sub='Your sliders are too low for a 10-year plan, so this is minimums.';}
    else sub='Set by your sliders: '+plural((sc.months>0&&!sc.never)?sc.months:C.autoN,'month')+'.';   /* V4.3.1 (B2): same months-left as the headline and ring (the plan's real finish), not the requested level N */
  }else if(k==='min')sub='Starts here and shrinks as each card is paid off.';
  var fit=cmpFit(sc),fitH='';
  if(never)fitH='<div class="cmp-need">The payment doesn’t cover the interest yet<small>'+gentleNever()+'</small></div>';
  else if(fit.ok)fitH='<div class="cmp-fit">Fits your money · '+money0(fit.spare)+' a month to spare</div>';
  else fitH='<div class="cmp-need">Needs extra of '+money0(fit.gap)+'/mo'+(fit.hrs!==null?'<small>About '+fit.hrs+' overtime / extra hours a check, or an extra '+money0(fit.gap)+' a month from anywhere.</small>':(otNetPerHr()>0?'<small>More than 40 extra hours a check, so mix in extra money too.</small>':'<small>Extra money from anywhere would close the gap. Add your overtime rate in Money to see it in hours.</small>'))+'</div>';
  h+='<div class="cmp" data-on="'+(on?1:0)+'" data-k="'+k+'">';
  h+='<button type="button" class="cmp-main" data-cmp="'+k+'" aria-pressed="'+on+'" aria-label="'+esc(label)+': '+money0(need)+' a month. '+(never?'Never paid off':'Debt-free '+(dt?dMYs(dt):'')+', '+money0(sc.interest)+' interest')+'. '+(on?'Selected plan.':'Tap to use this plan.')+'">';
  h+='<span class="cmp-top"><span class="cmp-name">'+esc(label)+'</span>'+(on?'<span class="chip ok">Your plan</span>':'<span class="cmp-pick">Tap to use</span>')+'</span>';
  if(sub)h+='<span class="cmp-sub">'+esc(sub)+'</span>';
  h+='<span class="cmp-pay"><span><b class="num">'+money0(need)+'</b><i>a month</i></span><span><b class="num">'+money0(perCheck)+'</b><i>a paycheck</i></span></span>';
  h+='<span class="cmp-st"><span><b class="num">'+(never?'—':money0(sc.interest))+'</b> interest</span><span>Debt-free <b class="num">'+(never?'not yet':(dt?dMYs(dt):'paid off'))+'</b></span></span>';
  h+='</button>'+fitH;
  var open=!!cmpOpen[k],id='cmpd-'+k;
  h+='<button type="button" class="cmp-tog" data-cmpx="'+k+'" aria-expanded="'+open+'" aria-controls="'+id+'" aria-label="Monthly payment by debt, '+esc(label)+'"><span class="chev" aria-hidden="true"></span></button>';
  h+='<div class="cmp-det" id="'+id+'"'+(open?'':' hidden')+'><ul>';
  var tot=0,bound=sc.bound||[];
  C.planInfo.forEach(function(p){
    var d=debtById(p.id),pr=sc.sim.per[p.id],amt=pays[p.id]||0;
    if(!d||!(d.balance>0.005))return;
    tot+=amt;
    var mo=pr&&pr.payoff?pr.payoff:null,nm=esc(p.name.split(' (')[0]);
    var meta=(mo?'for '+plural(mo,'month'):'')+(k!=='min'&&bound.indexOf(p.id)>=0?' · at its minimum':'')+(d.est&&(d.est.min||d.est.apr)?' · est.':'');
    h+='<li><span class="cd-n">'+nm+'<small>'+esc(meta)+'</small></span><b class="num">'+money2(amt)+'</b></li>';
  });
  h+='<li class="cd-t"><span class="cd-n">Total each month</span><b class="num">'+money2(tot)+'</b></li></ul></div>';
  return h+'</div>';
}
function renderCompare(){
  var h='<div class="hd"><h2 id="h-cmp">Compare payoff timelines</h2>'+((data.income.rentEst||data.income.partnerEst||data.settings.payEst)?EST:'')+'</div>';
  h+='<p class="note" style="margin-top:6px">Tap a plan to use it, or the arrow to see each debt’s payment. '+(availR(C.cash)>0?'Money you have for cards + loans: <b style="color:var(--text)">'+money0(availR(C.cash))+'</b> a month.':'Right now bills use all of your pay.')+'</p>';
  h+='<div class="seg" role="group" aria-label="How minimums are handled" id="cmpMode"><button type="button" data-pm="real" aria-pressed="'+(!!data.settings.respectMin)+'">Real minimums</button><button type="button" data-pm="plain" aria-pressed="'+(!data.settings.respectMin)+'">Plain level</button></div>';
  h+=CMP.map(cmpRow).join('');
  h+='<p class="note">A paycheck is the monthly payment × 12 ÷ '+payPY()+', since you are paid '+FREQ_LABEL[data.income.freq]+'. Interest is figured monthly (rate ÷ 12). '+(data.settings.respectMin?'Each debt pays at least its minimum.':'Minimums are ignored here: pure math.')+' Any rate or minimum you left blank is a guess '+EST+' until you fill it in.</p>';
  $('cmpCard').innerHTML=h;
}
function neverText(){return 'Not at this pace';}
function renderStats(){
  var c=C.cur;
  document.querySelectorAll('#payMode button').forEach(function(b){b.setAttribute('aria-pressed',String((b.getAttribute('data-pm')==='real')===!!data.settings.respectMin));});
  $('modeNote').innerHTML=(data.settings.respectMin?'Never pays less than a minimum.':'Ignores minimums: pure math, not what lenders require.')+' The $35 card floor is an '+EST+'.';
  if(!c||c.invalid){$('stats').innerHTML='';$('banner').innerHTML='<div class="banner red" role="alert">Enter a number of months from 1 to 120, or switch to “Pay … a month”.</div>';$('indepNote').innerHTML='';return;}
  $('stats').innerHTML=
   '<div class="stat"><div class="n">'+money0(Math.ceil(c.payment))+'</div><div class="l">to pay each month</div></div>'+
   '<div class="stat"><div class="n">'+(c.never?'—':money0(c.interest))+'</div><div class="l">interest you’ll pay</div></div>'+
   '<div class="stat"><div class="n">'+(c.never?'Not yet':c.months+' mo')+'</div><div class="l">until debt-free</div></div>';
  var fit=cmpFit(c),have=availR(C.cash),need=Math.ceil(c.payment),h='';
  if(c.never){h='<div class="banner amber" role="status">'+(coverGap().length?'The minimum doesn’t cover the interest':'The payment doesn’t cover the interest yet')+'<small>'+gentleNever()+'</small></div>';}
  else if(fit.ok){h='<div class="banner green" role="status">Yes — '+money0(fit.spare)+' left over<small>Your budget, after the tax set-aside, is '+money0(have)+' a month.</small></div>';}
  else{
    /* same rounded figure as the compare cards, Today and Money (payment - round(available)) */
    var sh=fit.gap,perHr=otNetPerHr(),hrs=perHr>0?Math.ceil(sh/perHr):null;
    if(perHr>0&&hrs&&hrs<=40*pym())h='<div class="banner amber" role="status">Needs '+money0(sh)+' of overtime or extra per month<small>Your budget (after the set-aside) leaves '+money0(have)+'. That’s about '+hrs+' overtime hours a month at '+money2(perHr)+' an hour after tax.</small></div>';
    else h='<div class="banner red" role="status">Short '+money0(sh)+' a month<small>You have '+money0(have)+'. More than overtime is likely to cover. Try a longer plan.</small></div>';
  }
  if(c.belowMin)h+='<p class="note">That amount is below your minimums, so the plan uses the minimums ('+money0(Math.ceil(c.payment))+').</p>';
  $('banner').innerHTML=h;
  $('indepNote').innerHTML=planNote(c);
}
function shortName(id){var d=debtById(id);return d?d.name.split(' (')[0]:id;}
function planNote(c){
  if(!c||c.invalid)return '';
  if(c.def.kind==='min')return 'Each debt just gets its minimum. This takes the longest.';
  if(c.def.kind==='amount')return 'Pays the full amount monthly and rolls freed-up payments into the next debt.';
  var h='Each debt gets its own level payment and ends in exactly '+c.N+' months.';
  if(c.bound&&c.bound.length)h+=' '+c.bound.map(shortName).join(' and ')+(c.bound.length>1?' have':' has')+' a bigger minimum, so '+(c.bound.length>1?'they finish':'it finishes')+' sooner.';
  var ms=c.months-c.roll.months,sv=c.interest-c.roll.interest;
  if(!c.never&&(ms>0||sv>=1))h+=' <b>Option:</b> keep paying '+money0(Math.ceil(c.payment))+' and roll freed-up payments forward: '+(ms>0?ms+' month'+(ms===1?'':'s')+' sooner, ':'')+money0(sv)+' less interest.';
  return h;
}
function renderPeriod(){
  var per=data.settings.period;
  $('perPills').innerHTML=PER.map(function(p){return '<button type="button" class="pill" data-per="'+p[0]+'" aria-pressed="'+(per===p[0])+'">'+p[1]+'</button>';}).join('');
}
function renderOT(){
  $('otNote').innerHTML='A bonus or big check. It pays balances in this order: '+orderDebts(planList().filter(function(d){return d.balance>0.005;}).map(function(d){return {id:d.id,name:d.name,apr:d.apr||0,bal:d.balance};}),data.settings.strategy).map(function(d){return esc(d.name.split(' (')[0]);}).join(' → ')+'.';
}
function renderPlan(){
  var c=C.cur;
  /* the date is only promised when the plan fits the money you have (same test and same rounded figure as the compare cards) */
  var pf=c&&!c.invalid&&!c.never?cmpFit(c):null,dated=c&&!c.invalid&&!c.never&&C.df&&C.df.date;
  $('pSub').textContent=dated?(pf&&!pf.ok?'This plan needs '+money0(pf.gap)+'/mo more than you have right now':'Debt-free '+dMY(C.df.date)+' on this plan'):'Move a slider, see the date change';
  renderCompare();renderWhatIf();renderPresets();renderStats();renderPeriod();renderWindow();renderOT();renderChart();renderSchedule();renderMore();
}
