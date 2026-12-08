/* ===== V2 "less effort": estimates, payday hero + check-in, paste-a-statement, extra money, payday reminder ===== */
function undoSnap(){var s=JSON.stringify(data);return function(){try{data=normalize(JSON.parse(s));}catch(e){return;}save();syncInputs();renderAll();};}
function setVal(id,v){var e=$(id);if(!e)return;e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));}
/* ----- estimates: anything the app guessed is tagged until the user confirms it ----- */


function fqNoteHtml(){
  var bi=-1;data.bills.forEach(function(b,i){if(bi<0&&b.fq)bi=i;});if(bi<0)return '';
  var n=data.bills.filter(function(b){return b.fq;}).length;
  return '<p class="ring-est fq-ask" id="fqNote"><span class="chip est">Pick one</span> '+(n===1?esc(data.bills[bi].name)+' has no pay frequency':n+' bills have no pay frequency')+', so '+(n===1?'it is':'they are')+' counted as monthly for now. <button type="button" class="lnk" data-edit="bill:'+bi+'">Pick how often</button></p>';
}


/* ----- Today: one "Do this" hero ----- */
function cycleItems(cl){
  var np=cl&&cl.np;if(!np)return [];var onDay=diffDays(today,np)===0;
  return cl.items.filter(function(it){return !it.fixed&&(onDay?it.grp===1:it.grp===0);});
}
function lastPayday(){
  if(!C.ctx)return null;var d=nextPaycheck(C.ctx,addDays(today,-60)),g=0,last=null;
  while(d&&d<=today&&g<80){last=d;d=nextAfter(C.ctx,d);g++;}
  return last;
}
function pdDue(cl){
  var s=data.settings;if(s.payEst||!C.ctx)return null;
  var lp=lastPayday();if(!lp)return null;var n=diffDays(lp,today);if(n<0||n>6)return null;
  if(s.ciPay===iso(lp))return null;
  var items=cycleItems(cl).filter(function(it){return !it.checked;});
  if(!items.length)return null;
  return {lp:lp,items:items};
}

function whyOrderText(){
  var nu=nextUp(null),st=data.settings.strategy;if(!nu||!hasPlan())return '';var nm=shortName(nu.id);
  return st==='snowball'?'Why this order: every real minimum is paid first, then extra goes to '+nm+', your smallest balance, so you clear whole debts sooner.':'Why this order: every real minimum is paid first, then extra goes to '+nm+' ('+nu.apr+'% APR, your highest rate), which costs the least interest.';
}
function heroHtml(cl){
  if(!hasPlan()||!cl||!cl.np)return '';
  var items=cycleItems(cl),due=pdDue(cl),h='<div class="do-hero" id="doHero">';
  if(due){
    var tot=0,seen={};due.items.forEach(function(it){tot+=it.amount;seen[it.id]=1;});var nd=Object.keys(seen).length;
    h+='<span class="lab">Payday check-in</span><div class="do-t" id="doT">Did you pay the plan?</div><div class="do-s">This paycheck: '+money0(tot)+' across '+plural(nd,'debt')+'. Yes adds up the payments, applies a pay period of interest (estimate) and rolls your balances forward. You can undo it.</div>'+
      '<div class="do-b"><button type="button" class="btn primary" id="ciYes" data-ciyes="1">Yes, all of it</button><button type="button" class="btn" id="ciChg" data-cichg="1">Something changed</button></div></div>';
    return h;
  }
  var all=(cl.items||[]).filter(function(x){return !x.fixed;}),open=all.filter(function(x){return !x.checked;});
  if(open.length){
    var it=open[0],grp=all.filter(function(x){return x.grp===it.grp;}),pos=grp.indexOf(it)+1,d=debtById(it.id),est=d&&d.est&&(d.est.min||d.est.apr);
    h+='<span class="lab">Do this today</span><div class="do-t" id="doT">Pay <span class="num">'+fm(it.amount)+'</span> to '+esc(shortName(it.id))+'</div><div class="do-s">Due '+esc(dWk(it.date))+(it.dueEst?' (guess)':'')+' · payment '+pos+' of '+grp.length+' for this check'+(est?' · <span class="chip est">Estimate</span> '+(d.est.min?'minimum is estimated, update from statement':'rate is estimated'):'')+'</div><div class="do-why">'+esc(reasonFor(it))+'</div>'+
      '<div class="do-b"><button type="button" class="btn primary" id="doDone" data-done="'+esc(it.key)+'" aria-label="Done: I paid '+esc(shortName(it.id))+' '+esc(fm(it.amount))+'">Done</button></div></div>';
  }else if(all.length){
    h+='<span class="lab">All set</span><div class="do-t" id="doT">You’re paid up for this paycheck</div><div class="do-s">Next payday '+esc(dWk(cl.np))+'. Nothing else to do until then.</div></div>';
  }else{
    h+='<span class="lab">All set</span><div class="do-t" id="doT">Nothing to pay before payday</div><div class="do-s">Next payday '+esc(dWk(cl.np))+'. We’ll show your next payment then.</div></div>';
  }
  return h;
}
function payPlanYes(){
  var cl=C.cl,due=pdDue(cl);if(!due)return;
  var undo=undoSnap(),py=pyOf(data.income.freq),paid=0,intr=0,n={};
  planList().forEach(function(d){
    if(d.balance>0.005&&d.apr>0){var i=Math.round(d.balance*d.apr/100/py*100)/100;if(i>0){var prev=d.balance;d.balance=Math.round((d.balance+i)*100)/100;data.history.push({id:'h'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),date:iso(today),debtId:d.id,name:d.name,amount:d.balance,type:'balance',prev:prev,note:'Interest for this pay period (estimate)',fixed:false});intr+=i;}}
  });
  due.items.forEach(function(it){
    var d=debtById(it.id);if(!d)return;var amt=it.amount;if(d.balance!==null)amt=Math.min(amt,d.balance);amt=Math.round(amt*100)/100;if(!(amt>0))return;
    var h=applyPayment(d,amt,iso(today),'Payday check-in');data.checked[it.key]={hid:h.id,debtId:d.id,name:d.name,amount:amt,date:iso(it.date),fixed:h.fixed};paid+=amt;n[d.id]=1;
  });
  data.settings.ciPay=iso(due.lp);
  var wins=newWins();commit('Rolled forward: '+money0(paid)+' paid to '+plural(Object.keys(n).length,'debt')+', about '+money0(intr)+' interest added (estimate)',{undo:undo});celebrateQueue(wins);
}
/* ----- monthly check-in: "Nothing changed" by default, says ahead or behind ----- */
function lastCheckinRec(){var c=data.checkins;return c.length?c[c.length-1]:null;}
function aheadBehind(prevDf,nowDf){
  if(!nowDf)return {k:'none',text:'Plan updated'};
  var nd=parseISO(nowDf),label=dMYs(nd);
  if(!prevDf)return {k:'on',text:'You’re on track: debt-free '+label};
  var pd=parseISO(prevDf),diff=diffDays(nd,pd),mo=Math.round(diff/30.4);
  if(Math.abs(diff)<15)return {k:'on',text:'You’re on track: same debt-free month as last time ('+label+')'};
  if(diff>0)return {k:'ahead',text:'You’re '+plural(Math.max(1,mo),'month')+' ahead of last time: debt-free '+label};
  return {k:'behind',text:'You’re '+plural(Math.max(1,-mo),'month')+' behind last time: debt-free '+label+'. A little extra on payday catches it up.'};
}


/* ----- paste a statement: read it here, show the numbers, one tap to use them ----- */
function openPaste(cb){
  var d=$('pasteDlg');
  function close(){try{d.close();}catch(e){}}
  function stepIn(txt){
    d.innerHTML='<div class="sheet"><h2 id="pstT">Paste a statement</h2><p class="small muted">Copy the text from your statement or app and paste it here. The numbers are read on this phone. Nothing is sent anywhere.</p><div class="f"><label for="pstTxt">Statement text</label><textarea id="pstTxt" rows="6" style="font-size:16px" autocomplete="off"></textarea><div class="err" id="pstTxt-e" role="alert"></div></div><div class="btns"><button class="btn primary" type="button" id="pstRead">Read it</button><button class="btn" type="button" id="pstCancel">Cancel</button></div></div>';
    $('pstTxt').value=txt||'';
    $('pstCancel').onclick=close;
    $('pstRead').onclick=function(){
      var t=$('pstTxt').value;if(!t.trim()){$('pstTxt-e').textContent='Paste some statement text first';return;}
      var r=parseStatement(t);
      if(!r.found.length){$('pstTxt-e').textContent='We couldn’t find a balance, rate or minimum in that. Try the part of the statement with “New Balance” and “Minimum Payment”.';return;}
      stepOut(t,r);
    };
  }
  function stepOut(txt,r){
    function row(lab,v){return '<li><span>'+lab+'</span>'+(v===null?'<span class="nf">not found</span>':'<b class="num">'+v+'</b>')+'</li>';}
    d.innerHTML='<div class="sheet"><h2 id="pstT">Check these numbers</h2><p class="small muted">This is what we read. Nothing changes until you tap Use these numbers.</p><ul class="pst-rows" id="pstRows">'+row('Balance',r.balance===null?null:money2(r.balance))+row('Rate (APR)',r.apr===null?null:r.apr+'%')+row('Minimum payment',r.min===null?null:money2(r.min))+row('Due day',r.dueDay===null?null:'the '+ord(r.dueDay))+'</ul><div class="btns"><button class="btn primary" type="button" id="pstUse">Use these numbers</button><button class="btn" type="button" id="pstBack">Back</button></div></div>';
    $('pstBack').onclick=function(){stepIn(txt);};
    $('pstUse').onclick=function(){close();cb(r);};
  }
  stepIn('');d.showModal();var t=$('pstTxt');if(t)t.focus();
}
function fillDebtFields(p,r){
  if(r.balance!==null)setVal(p+'Bal',String(r.balance));
  if(r.apr!==null&&$(p+'Apr'))setVal(p+'Apr',String(r.apr));
  if(r.min!==null)setVal(p+'Min',String(r.min));
  if(r.dueDay!==null&&$(p+'Due'))setVal(p+'Due',String(r.dueDay));
  toast('Filled from your statement. Check it, then save.');
}
function applyStatement(d,r){
  var undo=undoSnap();compute();var before=dfText();d.est=d.est||{};
  if(r.balance!==null)setBalance(d,r.balance,'From pasted statement');
  if(r.apr!==null){d.apr=r.apr;d.est.apr=0;}
  if(r.min!==null){d.min=r.min;d.est.min=0;}
  if(r.dueDay!==null){d.dueDay=r.dueDay;d.est.due=0;}
  save();var w=newWins();compute();var now=dfText();
  commit('Updated from your statement'+(now?' · debt-free '+now+(before&&before!==now?' (was '+before+')':''):''),{undo:undo});celebrateQueue(w);
}
/* ----- extra money: where to put it and how many months sooner ----- */
function extraCalc(x){
  var c=C.cur;if(!c||!c.sim||c.invalid)return {bad:'Fix the plan first.'};
  var left=x,hits=[],inp=C.inp.map(function(d){return {id:d.id,balance:d.balance,apr:d.apr,min:d.min};});
  var ord2=orderDebts(inp.filter(function(d){return d.balance>0.005;}).map(function(d){return {id:d.id,apr:d.apr||0,bal:d.balance};}),data.settings.strategy);
  ord2.forEach(function(o){if(left<=0.004)return;var t=Math.min(left,o.bal);left-=t;var d=inp.filter(function(q){return q.id===o.id;})[0];d.balance=Math.round((d.balance-t)*100)/100;hits.push({id:o.id,amt:Math.round(t*100)/100,paid:d.balance<0.005,apr:o.apr});});
  /* same total payment before and after, so the only difference is the extra money (a level plan's fixed per-debt payments would hide the gain) */
  var opt=c.def.kind==='min'?{strategy:data.settings.strategy}:{payment:c.payment,strategy:data.settings.strategy};
  var base=simulate(C.inp.map(function(d){return {id:d.id,balance:d.balance,apr:d.apr,min:d.min};}),opt),sim2=simulate(inp,opt);
  var mv=(base.never||sim2.never)?null:Math.max(0,base.months-sim2.months),sv=(base.never||sim2.never)?null:Math.max(0,base.totalInterest-sim2.totalInterest);
  return {hits:hits,left:left,months:mv,saved:sv,wasNever:base.never,nowOk:!sim2.never};
}
function extraHtml(r,x){
  if(r.bad)return '<p class="small muted">'+esc(r.bad)+'</p>';
  var top=r.hits[0],h='';
  if(top)h+='<p class="ex-hit"><b>Put it on '+esc(shortName(top.id))+'</b>'+(top.apr?' ('+top.apr+'% APR'+(data.settings.strategy==='snowball'?', your smallest balance':', your highest rate')+')':'')+(r.hits.length>1?'. It clears that debt and the rest goes to '+esc(r.hits.slice(1).map(function(q){return shortName(q.id);}).join(', '))+'.':'.')+'</p>';
  if(r.wasNever&&r.nowOk)h+='<p class="ex-hit"><b>This makes your plan possible.</b></p>';
  else if(r.months!==null){h+='<p class="ex-hit">'+(r.months>0?'You’d be debt-free <b>'+plural(r.months,'month')+' sooner</b>':'Your debt-free date stays the same')+' and save about <b>'+money0(r.saved)+'</b> in interest.'+(estItems().length?' <span class="chip est">Estimate</span>':'')+'</p>';}
  if(r.left>0.005)h+='<p class="small muted">'+money0(r.left)+' is more than you owe on cards and loans.</p>';
  return h;
}
function openExtra(){
  if(!hasPlan()){toast('Add a debt first');return;}
  var body=fld('exA','How much extra money did you get? ($)','',{ph:'e.g. 400',hint:'Overtime, a bonus, a refund, anything beyond your plan.'})+
    '<div class="lbl">What was it?</div>'+chipsHtml('exk',[['Overtime','Overtime'],['Bonus','Bonus'],['Other','Other']],'Overtime',{label:'What the extra money was',cls:'sm'})+'<div id="exRes" aria-live="polite" style="margin-top:12px"></div>';
  openSheet('Got extra money?',body,function(){
    var p=pm('exA',{required:true,max:1e7});if(!p.ok||!(p.val>0)){setErr('exA',p.ok?'Type how much you got, like 400':p.err);return false;}setErr('exA','');
    var r=extraCalc(p.val);if(r.bad||!r.hits.length){setErr('exA','Nothing to pay down right now');return false;}
    var kind=chipVal('exk')||'Extra money',hs=[];
    r.hits.forEach(function(h){var d=debtById(h.id);if(d)hs.push(applyPayment(d,h.amt,iso(today),kind));});
    var wins=newWins();save();renderAll();
    toast('Put '+money0(p.val-r.left)+' on '+shortName(r.hits[0].id)+(r.months>0?' · '+plural(r.months,'month')+' sooner':''),{undo:function(){hs.forEach(function(h){undoEntry(h.id);});save();renderAll();}});celebrateQueue(wins);
    return true;
  },{ok:'Put it there'});
  document.querySelectorAll('[data-chip="exk"]').forEach(function(b){b.addEventListener('click',function(){setChip('exk',b.dataset.val);});});
  var upd=function(){var p=pm('exA',{max:1e7});$('exRes').innerHTML=p.ok&&p.val>0?extraHtml(extraCalc(p.val),p.val):'';};
  $('exA').addEventListener('input',upd);
}
/* ----- one-tap repeating payday reminder (.ics) ----- */
function buildPaydayICS(){
  var np=C.ctx?nextPaycheck(C.ctx,today):null;if(!np)return null;
  var f=data.income.freq,d1=np.getDate(),r;
  if(f==='weekly')r='FREQ=WEEKLY;INTERVAL=1';else if(f==='biweekly')r='FREQ=WEEKLY;INTERVAL=2';
  else if(f==='semimonthly'){var d2=d1<=15?d1+15:d1-15;r='FREQ=MONTHLY;BYMONTHDAY='+Math.min(d1,d2)+','+Math.max(d1,d2);}
  else r='FREQ=MONTHLY;BYMONTHDAY='+d1;
  var stamp=new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d+/,''),nx=new Date(np.getFullYear(),np.getMonth(),np.getDate()+1);
  var L=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Payoff//Local//EN','CALSCALE:GREGORIAN','METHOD:PUBLISH','X-WR-CALNAME:Payoff payday',
    'BEGIN:VEVENT','UID:payday-repeat@payoff.local','DTSTAMP:'+stamp,'DTSTART;VALUE=DATE:'+ymd(np),'DTEND;VALUE=DATE:'+ymd(nx),'RRULE:'+r,
    'SUMMARY:Payday: pay the plan','DESCRIPTION:Open Payoff and tap Done on your next payment. This reminder was made on your phone and never sent anywhere.','TRANSP:TRANSPARENT',
    'BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:Payday: pay the plan','TRIGGER:PT8H','END:VALARM','END:VEVENT','END:VCALENDAR'];
  return {text:L.map(icsFold).join('\r\n')+'\r\n',rrule:r,start:np};
}
function downloadPaydayICS(){
  var r=buildPaydayICS();if(!r){toast('Set your payday first');return;}
  var bad=function(){toast('Couldn’t make the file on this browser.');};
  try{saveFile(new Blob([r.text],{type:'text/calendar;charset=utf-8'}),'payoff-payday-reminder.ics','text/calendar').then(function(x){if(x==='cancelled')return;
    data.settings.icsAt=iso(today);save();renderRot();toast('Payday reminder saved. Open the file to add it to your calendar.');},bad);}
  catch(e){bad();}
}
/* ----- events ----- */
document.addEventListener('click',function(e){
  var t=e.target&&e.target.closest?e.target.closest('[data-done],[data-ciyes],[data-cichg],[data-extra],[data-estopen],[data-estok],[data-estc],[data-este],[data-paste],[data-fillbal],[data-bstep],[data-pdics]'):null;
  if(!t)return;
  if(t.dataset.done!==undefined){toggleCheck(t.dataset.done);return;}
  if(t.dataset.ciyes){payPlanYes();return;}
  if(t.dataset.cichg){openCheckin();return;}
  if(t.dataset.extra){try{$('sheet').close();}catch(x){}openExtra();return;}
  if(t.dataset.estopen){openEstimates();return;}
  if(t.dataset.estok==='bills'){var u=undoSnap();data.bills.forEach(function(b){b.est=0;});commit('Bills confirmed',{undo:u});return;}
  if(t.dataset.estc!==undefined||t.dataset.este!==undefined){
    var items=estItems(),it=items[+(t.dataset.estc!==undefined?t.dataset.estc:t.dataset.este)];if(!it)return;
    if(t.dataset.este!==undefined){estEditItem(it);return;}
    var undo=undoSnap();estConfirmItem(it);save();renderAll();openEstimates();
    toast('Confirmed: '+it.label,{undo:function(){undo();if($('sheet').open)openEstimates();}});return;
  }
  if(t.dataset.paste){
    var p=t.dataset.paste;openPaste(function(r){fillDebtFields(p,r);});return;
  }
  if(t.dataset.fillbal){setVal('odBal',t.dataset.fillbal);return;}
  if(t.dataset.bstep){
    var step=+t.dataset.bstep;if(!data.bills.length||!data.bills.every(function(b){return b.est;}))return;
    var tot=0;data.bills.forEach(function(b){tot+=b.amount;});var nt=Math.max(0,tot+step),f2=tot>0?nt/tot:1;
    data.bills.forEach(function(b){var a=Math.max(0,Math.round(b.amount*f2/5)*5);b.amount=a;b.entered=a;});save();
    if(typeof OB.step==='string')renderStep();else renderAll();
    return;
  }
  if(t.dataset.pdics){downloadPaydayICS();return;}
});
