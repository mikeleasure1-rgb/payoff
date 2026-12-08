/* ===== Toast, money moves, wins, Debts + Money screens, sheets, onboarding ===== */
var toastT,toastUndo=null;
function toast(m,o){
  o=o||{};var t=$('toast');$('toastT').textContent=m;var b=$('toastBtn');b.textContent=o.undo?'Undo':'';toastUndo=o.undo||null;
  t.classList.add('show');clearTimeout(toastT);toastT=setTimeout(function(){t.classList.remove('show');toastUndo=null;},o.undo?6500:2600);
}
function commit(msg,o){pruneWins();save();renderAll();if(msg)toast(msg,o);}

/* ---------- payments ---------- */
function applyPayment(d,amt,date,note){
  var prev=d.balance;
  if(d.balance!==null)d.balance=Math.max(0,Math.round((d.balance-amt)*100)/100);
  var h={id:'h'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),date:date,debtId:d.id,name:d.name,amount:amt,type:'payment',prev:prev,note:note||'',fixed:!(d.kind==='card'||d.kind==='car')};
  data.history.push(h);return h;
}
function undoEntry(hid){
  var i=-1;data.history.forEach(function(h,k){if(h.id===hid)i=k;});if(i<0)return false;
  var h=data.history[i],d=debtById(h.debtId);
  if(d&&d.balance!==null&&h.type==='payment')d.balance=Math.round((d.balance+h.amount)*100)/100;
  else if(d&&h.type==='balance'&&h.prev!==null)d.balance=h.prev;
  data.history.splice(i,1);pruneWins();
  Object.keys(data.checked).forEach(function(k){if(data.checked[k].hid===hid)delete data.checked[k];});
  return true;
}
function undoLast(){var h=data.history[data.history.length-1];if(!h)return;undoEntry(h.id);commit('Undone');}
function toggleCheck(key){
  var cl=C.cl,it=null;(cl?cl.items:[]).forEach(function(x){if(x.key===key)it=x;});if(!it)return;
  if(it.checked){var c=data.checked[key];if(c)undoEntry(c.hid);delete data.checked[key];commit('Unchecked. Balance put back.');return;}
  var d=debtById(it.id);if(!d)return;
  var amt=it.amount;if(d.balance!==null)amt=Math.min(amt,d.balance);amt=Math.round(amt*100)/100;
  if(!(amt>0)){toast('Nothing left to pay on '+d.name.split(' (')[0]);return;}
  var h=applyPayment(d,amt,iso(today),'From your checklist');
  data.checked[key]={hid:h.id,debtId:d.id,name:d.name,amount:amt,date:iso(it.date),fixed:h.fixed};
  var wins=newWins();save();renderAll();
  toast('Logged '+fm(amt)+' to '+d.name.split(' (')[0],{undo:function(){undoEntry(h.id);delete data.checked[key];save();renderAll();}});
  celebrateQueue(wins);
}
$('toastBtn').addEventListener('click',function(){var u=toastUndo;$('toast').classList.remove('show');toastUndo=null;if(u)u();});

/* ---------- wins ---------- */
function extraPaid(){
  var t=0;data.history.forEach(function(h){if(h.type!=='payment'||h.fixed)return;var d=debtById(h.debtId);if(!d)return;var mn=d.min!=null?d.min:35;t+=Math.max(0,h.amount-mn);});return t;
}
function winConds(){
  var out=[];
  planList().forEach(function(d){if(d.start>0&&d.balance!==null&&d.balance<=0.005)out.push({id:'paid:'+d.id,title:d.name.split(' (')[0]+' is gone',big:'$0',detail:'You started at '+money0(d.start)+'.',debt:d.id,roll:d.min!=null?d.min:minOf(d,d.start||0)});});
  var pc=Math.floor(C.progress*10+1e-9)*10;
  var MS={25:'A quarter of your debt is gone',50:'Halfway: half your debt is gone',75:'Three quarters of your debt is gone'};
  [10,20,25,30,40,50,60,70,75,80,90].forEach(function(m){if((m===25||m===75?C.progress*100+1e-9:pc)>=m)out.push({id:'pct:'+m,title:MS[m]||m+'% of your debt is gone',big:m+'%',detail:v433Paid(C.start-C.total,C.total)+' paid off so far.',ms:MS[m]?1:0});});
  if(C.debtFree)out.push({id:'free',title:'Debt-free on cards and loans',big:'$0',detail:'Every card and loan is paid off.'});
  if(extraPaid()>=1000)out.push({id:'extra:1000',title:'$1,000 paid beyond the minimums',big:'$1,000',detail:'Money you chose to put toward debt, above what was required.'});
  return out;
}
function winCandidates(){
  var ids={};data.wins.forEach(function(w){ids[w.id]=1;});
  return winConds().filter(function(w){return !ids[w.id];});
}
/* wins that no longer hold (after an undo or a balance edit) are withdrawn; data.fired remembers what already celebrated */
function pruneWins(){
  compute();var ok={};winConds().forEach(function(w){ok[w.id]=1;});
  var n=data.wins.length;
  data.wins=data.wins.filter(function(w){return !/^(paid:|pct:|free$|extra:)/.test(w.id)||ok[w.id];});
  return n!==data.wins.length;
}
function addWins(list){list.forEach(function(w){data.wins.push({id:w.id,title:w.title,detail:w.detail,date:iso(today),big:w.big});});}
function newWins(){
  /* returns only the wins earned for the first time; a win re-earned after an undo comes back quietly */
  compute();var c=winCandidates(),fresh=c.filter(function(w){return !data.fired[w.id];});
  addWins(c);c.forEach(function(w){data.fired[w.id]=1;});
  return fresh;
}
function silentWins(){compute();var c=winCandidates();addWins(c);c.forEach(function(w){data.fired[w.id]=1;});}
var celebQ=[];
function celebrateQueue(list){if(!list||!list.length)return;celebQ=celebQ.concat(list);if(!$('celeb').open)setTimeout(celebNext,350);}
function celebNext(){
  var w=celebQ.shift();if(!w)return;
  var nx=nextUp(w.debt||null),d=$('celeb');
  d.innerHTML=(REDUCED?'':'<canvas id="confetti" aria-hidden="true"></canvas>')+'<div class="in"><div class="medal"><svg class="ico" aria-hidden="true"><use href="#i-trophy"/></svg></div><div class="lab">Milestone</div><h2 id="celT" style="font-size:26px;font-weight:800;margin-top:4px">'+esc(w.title)+'</h2><div class="cbig num" style="margin-top:10px">'+esc(w.big)+'</div><p class="muted" style="margin-top:8px">'+esc(w.detail)+'</p>'+(nx?'<p style="margin-top:12px;font-weight:650">'+(w.roll>0&&w.debt?'That '+money0(w.roll)+' a month now rolls to '+esc(nx.name.split(' (')[0])+', your next target.':'Next up: '+esc(nx.name.split(' (')[0]))+'</p>':(w.debt&&w.roll>0?'<p style="margin-top:12px;font-weight:650">That was your last one. Keep the '+money0(w.roll)+' a month for yourself or savings.</p>':''))+'<div class="btns" style="display:flex;margin-top:20px"><button class="btn primary" type="button" id="celOk" style="flex:1">'+(celebQ.length?'Next win':'Keep going')+'</button></div></div>';
  $('celOk').onclick=function(){d.close();};
  /* the modal would hide the toast's Undo, so offer the same Undo here while it is still on offer */
  if(toastUndo&&$('toast').classList.contains('show')){var ub=document.createElement('button');ub.type='button';ub.className='btn';ub.id='celUndo';ub.textContent='Undo that';ub.style.marginLeft='8px';var u=toastUndo;ub.onclick=function(){celebQ=[];d.close();toastUndo=null;$('toast').classList.remove('show');u();};$('celOk').parentNode.appendChild(ub);}
  d.onclose=function(){if(celebQ.length)setTimeout(celebNext,200);};
  if(!d.open)d.showModal();
  if(!REDUCED)confetti($('confetti'));
}
function confetti(cv){
  var r=cv.parentNode.getBoundingClientRect();cv.width=r.width;cv.height=r.height;var g=cv.getContext('2d'),W=cv.width,H=cv.height,cols=['#34d399','#fbbf24','#38bdf8','#a78bfa','#f472b6'],P=[];
  for(var i=0;i<70;i++)P.push({x:W/2,y:H*0.3,vx:(Math.random()-.5)*9,vy:-Math.random()*8-2,s:4+Math.random()*5,c:cols[i%5],r:Math.random()*6,vr:(Math.random()-.5)*.4});
  var t0=performance.now();
  (function f(t){var e=t-t0;g.clearRect(0,0,W,H);if(e>1200)return;var a=1-e/1200;P.forEach(function(p){p.x+=p.vx;p.y+=p.vy;p.vy+=.35;p.r+=p.vr;g.save();g.globalAlpha=a;g.translate(p.x,p.y);g.rotate(p.r);g.fillStyle=p.c;g.fillRect(-p.s/2,-p.s/2,p.s,p.s*.6);g.restore();});requestAnimationFrame(f);})(t0);
}

/* ---------- Debts ---------- */
function gradFor(d){
  if(d.kind==='car')return 'g-car';if(d.kind==='loan')return 'g-loan';if(d.kind==='mortgage')return 'g-mort';
  var cards=data.debts.filter(function(x){return x.kind==='card';}),i=Math.max(0,cards.indexOf(d));return ['g-c1','g-c2','g-c3','g-x'][i%4];
}
function ringSvg(pct,r,sw){var ci=2*Math.PI*r;return '<svg viewBox="0 0 '+(2*r+sw)+' '+(2*r+sw)+'" aria-hidden="true" focusable="false"><circle cx="'+(r+sw/2)+'" cy="'+(r+sw/2)+'" r="'+r+'" fill="none" stroke="rgba(255,255,255,.28)" stroke-width="'+sw+'"/><circle cx="'+(r+sw/2)+'" cy="'+(r+sw/2)+'" r="'+r+'" fill="none" stroke="#fff" stroke-width="'+sw+'" stroke-linecap="round" stroke-dasharray="'+ci.toFixed(2)+'" stroke-dashoffset="'+(ci*(1-Math.max(0,Math.min(1,pct/100)))).toFixed(2)+'"/></svg>';}
function payoffTxt(d){
  var c=C.cur;if(!c||!c.sim||!c.sim.per[d.id])return '—';
  var p=c.sim.per[d.id];if(p.never)return 'Not yet at this payment';
  if(p.payoff===0)return 'Paid off';
  var df=C.df&&C.df.per[d.id];return df&&df.date?dMYs(df.date)+' ('+p.payoff+' mo)':'—';
}
function estList(d){var e=d.est||{},l=[];if(e.apr)l.push('rate');if(e.min)l.push('minimum');if(e.due)l.push('due day');if(e.balance)l.push('balance');return l;}
/* Gentle "minimum doesn't cover the interest" copy: names the debt, says why, and gives a payment that makes progress. */
function coverGap(){
  return data.debts.filter(function(d){return d.balance>0.005&&(d.apr||0)>0&&d.min>0&&d.min<=d.balance*d.apr/1200+0.005;}).map(function(d){
    var intr=d.balance*d.apr/1200;return {d:d,intr:intr,need:Math.ceil(intr+0.01*d.balance)};});
}

function neverLine(d,pay,bal){
  var intr=bal*(d.apr||0)/1200;
  if(pay>0&&pay<=intr+0.005)return 'This payment ('+money2(pay)+') is less than the '+money2(intr)+' of interest this adds each month, so the balance can’t go down yet. Paying about '+money0(Math.ceil(intr+0.01*bal))+' a month would start to bring it down.';
  return 'At the current plan payment this balance can’t go down yet (the interest is '+money2(intr)+' a month). A little more toward it would get it moving.';
}

function dueTxt(d){return ord(d.dueDay||1)+(d.est&&d.est.due?' (guess)':'');}
function renderDebts(){
  var act=planList().filter(function(d){return d.balance>0.005;}).map(function(d){return {id:d.id,apr:d.apr||0,bal:d.balance};});
  var ordered=orderDebts(act,data.settings.strategy),rank={};ordered.forEach(function(o,i){rank[o.id]=i;});
  $('dSub').textContent='Tap a card to see it or edit it';countTo($('dHero'),'debts',C.total,money0);
  document.querySelectorAll('#strat button').forEach(function(b){b.setAttribute('aria-pressed',String(b.dataset.s===data.settings.strategy));});
  $('stratNote').textContent=data.settings.strategy==='snowball'?'Smallest balance first: debts vanish sooner, at a little more interest. Only decides where extra money goes.':'Highest rate first: saves the most interest. Only decides where extra money goes.';
  $('debts').innerHTML=data.debts.map(function(d){
    var plan=(d.kind==='card'||d.kind==='car'),unknown=d.balance===null,paid=!unknown&&d.balance<=0.005,pct=pctPaid(d);
    var badge='';
    if(paid)badge='<span class="badge">Paid off</span>';
    else if(plan&&rank[d.id]!==undefined)badge='<span class="badge">'+ord(rank[d.id]+1)+' for extra</span>';
    else if(!plan)badge='<span class="badge">Fixed bill</span>';
    var el=estList(d),est=el.length&&!paid?'<span class="badge e">Estimate: '+esc(el.join(', '))+'</span>':'';var pl=!paid?promoLine(d):'';if(pl)est+='<span class="badge e">'+esc(pl)+'</span>';
    var bal=unknown?'Add balance':(paid?'$0':(d.balance<100?money2(d.balance):money0(d.balance)));
    var sub=[];
    if(!paid){if(d.apr!==null)sub.push(d.apr+'% APR');sub.push((plan?'minimum ':'')+(plan&&d.min===null?'~'+money0(minOf(d,d.balance||0)):money2(d.min||0))+' per month'+(d.est&&d.est.min?' (estimated)':''));sub.push(d.est&&d.est.due?'due day not set':'due the '+dueTxt(d));}
    var line2=(plan&&!paid&&!unknown)?'Paid off by '+payoffTxt(d):(unknown?'Not in the payoff plan until you add it':'');
    var aria=d.name+', '+(unknown?'balance unknown':(paid?'paid off':money2(d.balance)+' left'))+(pct?', '+pct+' percent paid':'')+'. Open details';
    return '<button type="button" class="tile '+gradFor(d)+'" data-open="'+esc(d.id)+'"><div class="t-top"><div class="t-nm">'+esc(d.name)+'</div>'+badge+'</div><div class="t-bal num">'+bal+'</div><div class="t-sub">'+esc(sub.join(' · '))+'</div>'+(line2?'<div class="t-sub">'+esc(line2)+'</div>':'')+v41PaidBar(d)+'<div class="t-row"><div class="chips" style="margin:0">'+est+'</div>'+(plan||!unknown?'<div class="tmini">'+ringSvg(paid?100:pct,22,6)+'<span aria-hidden="true">'+(paid?'100':pct)+'%</span></div>':'')+'</div><span class="sr">'+esc((pct?'. '+pct+' percent paid':'')+'. Open details')+'</span></button>';
  }).join('');
}
function sparkline(d){
  var c=C.cur;if(!c||!c.sim)return '';var rows=c.sim.rows,pts=[];
  for(var i=0;i<rows.length;i++)pts.push(rows[i].bal[d.id]);
  var mx=Math.max.apply(null,pts.concat([1])),W=300,H=84,P=6,n=pts.length;if(n<2)return '';
  var xy=pts.map(function(v,i){return [(P+(W-2*P)*i/(n-1)),(P+(H-2*P)*(1-v/mx))];});
  var line=xy.map(function(p){return p[0].toFixed(1)+','+p[1].toFixed(1);}).join(' ');
  return '<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Balance falls from '+money0(pts[0])+' to $0 over '+(n-1)+' months" style="width:100%;height:auto;display:block;margin-top:10px"><polygon points="'+P+','+(H-P)+' '+line+' '+(W-P)+','+(H-P)+'" fill="var(--green-bg)"/><polyline points="'+line+'" fill="none" stroke="var(--c-cur)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
}
function openDebtSheet(id){
  var d=debtById(id);if(!d)return;
  var plan=(d.kind==='card'||d.kind==='car'),unknown=d.balance===null,paid=!unknown&&d.balance<=0.005,pct=pctPaid(d);
  if(!plan&&unknown){openDebt(id);return;}
  var rows='<dt>Interest rate ('+gl('apr','APR')+')</dt><dd>'+(d.apr===null?'Add it':d.apr+'%'+(d.est&&d.est.apr?' <span class="chip est">Estimate</span>':''))+'</dd>';
  rows+='<dt>'+(plan?'Minimum a month':'Payment a month')+'</dt><dd>'+(plan&&d.min===null?'about '+money0(minOf(d,d.balance||0)):money2(d.min||0))+(d.est&&d.est.min?' <span class="chip est">Estimate</span><span class="small muted" style="display:block;font-weight:500">estimated, update from statement</span>':'')+'</dd><dt>'+(d.est&&d.est.due?'Due day</dt><dd>Not set (planned for the 1st)':'Due on the</dt><dd>'+dueTxt(d))+'</dd>';
  var per=C.cur&&C.cur.sim&&C.cur.sim.per[d.id],warn='';
  if(plan&&!paid){if(per&&per.never){rows+='<dt>Paid off by</dt><dd>Not yet at this payment</dd>';warn=neverLine(d,d.min,d.balance);}else rows+='<dt>Paid off by</dt><dd>'+esc(payoffTxt(d))+'</dd><dt>Interest left</dt><dd>'+(per?money0(per.interest):'—')+'</dd>';}
  if(d.limit)rows+='<dt>Credit limit</dt><dd>'+money0(d.limit)+'</dd>';
  var sched='';
  if(plan&&!paid&&C.cur&&C.cur.sim&&!(per&&per.never)){
    var rr=C.cur.sim.rows,t='';for(var k=1;k<Math.min(rr.length,13);k++){t+='<tr><td>'+k+'</td><td>'+money2(rr[k].pays[d.id])+'</td><td>'+money2(rr[k].ints[d.id])+'</td><td>'+money2(rr[k].bal[d.id])+'</td></tr>';}
    sched='<details style="margin-top:8px"><summary>First 12 months for this '+(d.kind==='car'?'loan':'card')+'</summary><div class="tblwrap" tabindex="0" role="region" aria-label="Schedule for '+esc(d.name)+', scrolls sideways"><table><thead><tr><th scope="col">Month</th><th scope="col">You pay</th><th scope="col">Interest</th><th scope="col">Left</th></tr></thead><tbody>'+t+'</tbody></table></div></details>';
  }
  var body='<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:6px"><div><div class="num" style="font-size:38px;font-weight:800;line-height:1.1">'+(paid?'$0':money2(d.balance))+'</div><div class="muted small">'+(paid?'Paid off':pct+'% paid so far')+'</div></div><div class="tmini" style="width:68px;height:68px;color:var(--accent-text)"><svg viewBox="0 0 68 68" aria-hidden="true"><circle cx="34" cy="34" r="28" fill="none" stroke="var(--track)" stroke-width="8"/><circle cx="34" cy="34" r="28" fill="none" stroke="var(--accent)" stroke-width="8" stroke-linecap="round" stroke-dasharray="'+(2*Math.PI*28).toFixed(2)+'" stroke-dashoffset="'+(2*Math.PI*28*(1-(paid?100:pct)/100)).toFixed(2)+'"/></svg><span style="color:var(--text)" aria-hidden="true">'+(paid?100:pct)+'%</span></div></div>'+
    (plan&&!paid?sparkline(d):'')+'<dl style="display:grid;grid-template-columns:1fr 1fr;gap:10px 12px;margin:14px 0 0">'+rows.replace(/<dt>/g,'<dt class="muted small" style="font-size:13px">').replace(/<dd>/g,'<dd style="margin:0;font-weight:650">')+'</dl>'+(warn?'<p class="warn" role="note">'+esc(warn)+'</p>':'')+sched+(d.note?'<p class="note">'+esc(d.note)+'</p>':'');
  var extra=(plan&&!paid?'<button class="btn primary" type="button" id="dsUpd">Update balance from my statement</button>':'')+'<button class="btn" type="button" id="dsEdit">Edit details</button>'+(!paid&&!unknown?'<button class="btn" type="button" id="dsPaid">Mark paid off</button>':'');
  openSheet(d.name,body,function(){return true;},{ok:'Close',extra:extra});
  $('dsEdit').onclick=function(){$('sheet').close();openDebt(id);};
  var du=$('dsUpd');if(du)du.onclick=function(){$('sheet').close();openUpdateBal(id);};
  var pb=$('dsPaid');if(pb)pb.onclick=function(){
    var amt=d.balance;$('sheet').close();
    var h=applyPayment(d,amt,iso(today),'Marked paid off'),wins=newWins();save();renderAll();
    toast(d.name.split(' (')[0]+' marked paid off',{undo:function(){undoEntry(h.id);save();renderAll();}});celebrateQueue(wins);
  };
}

/* ---------- Money ---------- */
function renderMoney(){
  var c=C.cash,inc=data.income,li=function(l,v,cls){return '<li><span>'+l+'</span><span class="v '+(cls||'')+'">'+v+'</span></li>';};
  var est=(inc.rentEst||inc.partnerEst)?EST:'';
  renderMoneyCards();
  /* activity */
  var paidTot=0;data.history.forEach(function(h){if(h.type==='payment'&&!h.fixed)paidTot+=h.amount;});
  var hist=data.history.slice().reverse().slice(0,12);
  var hl=hist.length?'<ul class="dues">'+hist.map(function(e){return '<li><span class="d">'+esc(dShort(parseISO(e.date)||today))+'</span><span class="nmx">'+esc(e.name.split(' (')[0])+(e.type==='balance'?' <span class="chip info">balance set</span>':'')+(e.fixed?' <span class="chip info">fixed bill</span>':'')+(e.note?'<div class="small muted">'+esc(e.note)+'</div>':'')+'</span><span class="amt">'+money2(e.amount)+'</span></li>';}).join('')+'</ul>':'<p class="note">Nothing logged yet. Tap a row on Today when you pay it.</p>';
  $('actCard').innerHTML='<h2>Activity</h2><p style="margin-top:6px"><span class="num p-amt" data-state="'+v41AmtState(paidTot,'in')+'" style="font-size:30px;font-weight:800" id="paidTot">'+money0(paidTot)+'</span> <span class="muted">paid toward cards + loans since '+esc(dShort(parseISO(data.created)||today))+'</span></p>'+hl+'<div class="acts"><button class="btn" type="button" id="logBtn"><svg class="ico" aria-hidden="true"><use href="#i-plus"/></svg>Log a payment</button><button class="btn" type="button" id="undoBtn"'+(data.history.length?'':' disabled')+'>Undo the last one</button></div>';
  /* wins */
  var wl=data.wins.slice().reverse();
  $('winsCard').innerHTML='<h2>Wins</h2>'+winsHead()+(wl.length?'<div class="wins">'+wl.map(function(w){return '<div class="win-i"><span class="medal" aria-hidden="true"><svg class="ico"><use href="#i-trophy"/></svg></span><div><div class="t">'+esc(w.title)+'</div><div class="d">'+esc(dShortY(parseISO(w.date)||today))+' · '+esc(w.detail)+'</div></div></div>';}).join('')+'</div>':'<p class="note">'+(function(){var sm=planList().filter(function(d){return d.balance>0.005;}).sort(function(p,q){return p.balance-q.balance;})[0];return sm?'Your first win is close. Paying off '+esc(sm.name.split(' (')[0])+' ('+v434Bal(sm.balance)+') would be one.':'Log a payment and your wins show up here.';})()+'</p>');
  var lk=document.documentElement.getAttribute('data-look')||'b';
  document.querySelectorAll('#themeSeg button').forEach(function(b){b.setAttribute('aria-pressed',String(b.dataset.lookPick===lk));});
}

/* ---------- income + bills sheet ---------- */
function selHtml(id,label,opts,val){return '<div class="f"><label for="'+id+'">'+label+'</label><select id="'+id+'">'+opts.map(function(o){return '<option value="'+o[0]+'"'+(o[0]===val?' selected':'')+'>'+o[1]+'</option>';}).join('')+'</select></div>';}
function chkHtml(id,label,on){return '<label class="chkrow" for="'+id+'" style="display:flex;gap:12px;align-items:center;min-height:48px;margin-top:6px;font-weight:500"><input type="checkbox" id="'+id+'" style="width:44px;height:44px;flex:none;font-size:16px"'+(on?' checked':'')+'><span>'+label+'</span></label>';}
var FREQ_OPTS=[['weekly','Every week'],['biweekly','Every 2 weeks'],['semimonthly','Twice a month'],['monthly','Once a month']];
function openPayday(){
  var body=fld('pdD','Date of your next paycheck',data.settings.payAnchor,{type:'date',hint:'We repeat it '+FREQ_LABEL[data.income.freq]+' from this date.'});
  openSheet('Next payday',body,function(){var d=parseISO($('pdD').value);if(!d){setErr('pdD','Pick a real date');return false;}data.settings.payAnchor=iso(d);data.settings.payEst=false;commit('Payday saved');});
}
function openLog(preId){
  var opts=data.debts.map(function(d){return '<option value="'+esc(d.id)+'"'+(d.id===preId?' selected':'')+'>'+esc(d.name)+'</option>';}).join('');
  var body='<div class="f"><label for="lDebt">Which debt did you pay?</label><select id="lDebt">'+opts+'</select></div>'+fld('lAmt','How much did you pay ($)','',{ph:'250'})+fld('lDate','Date',iso(today),{type:'date'})+fld('lNote','Note (optional)','',{mode:'text',max:80});
  openSheet('Log a payment',body,function(){
    var a=parseMoney($('lAmt').value,{required:true}),dt=parseISO($('lDate').value),ok=true;
    if(!a.ok||a.val<=0){setErr('lAmt',a.ok?'Type an amount above zero':a.err);ok=false;}else setErr('lAmt','');
    if(!dt){setErr('lDate','Pick a date');ok=false;}else setErr('lDate','');
    if(!ok)return false;
    var d=debtById($('lDebt').value);if(!d)return false;
    if(d.balance!==null&&a.val>d.balance+0.005){
      if(d.balance<=0.005){setErr('lAmt',d.name+' is already paid off. Nothing to log.');return false;}
      $('lAmt').value=String(d.balance);setErr('lAmt','That’s more than you owe ('+money2(d.balance)+'), so the amount is now your balance. Tap Log it again to confirm.');return false;}
    if(d.balance===null&&a.val>1e7){setErr('lAmt','That’s too large to be a payment.');return false;}
    var h=applyPayment(d,a.val,iso(dt),$('lNote').value.trim()),wins=newWins();save();renderAll();
    toast('Payment logged. Balance updated.',{undo:function(){undoEntry(h.id);save();renderAll();}});celebrateQueue(wins);
  },{ok:'Log it'});
}
/* ---------- one-time extra ---------- */
function runOT(){
  var p=parseMoney($('otAmt').value,{required:true});
  if(!p.ok||p.val<=0){$('otErr').textContent=p.ok?'Type how much extra you got, like 1000':p.err;$('otAmt').setAttribute('aria-invalid','true');$('otRes').innerHTML='';C.otHits=null;return;}
  $('otErr').textContent='';$('otAmt').removeAttribute('aria-invalid');
  var c=C.cur;if(!c||!c.sim){$('otRes').textContent='Fix the plan first.';return;}
  var x=p.val,left=x,hits=[];
  var inp=C.inp.map(function(d){return {id:d.id,balance:d.balance,apr:d.apr,min:d.min};});
  var ord2=orderDebts(inp.filter(function(d){return d.balance>0.005;}).map(function(d){return {id:d.id,apr:d.apr||0,bal:d.balance};}),data.settings.strategy);
  ord2.forEach(function(o){if(left<=0)return;var t=Math.min(left,o.bal);left-=t;var d=inp.filter(function(q){return q.id===o.id;})[0];d.balance=Math.round((d.balance-t)*100)/100;hits.push({id:o.id,amt:t,paid:d.balance<0.005});});
  var sim2=simulate(inp,c.def.kind==='min'?{strategy:data.settings.strategy}:(c.level?{levelPays:c.pays}:{payment:c.payment,strategy:data.settings.strategy}));
  var nameOf=function(id){return shortName(id);};
  var line;
  if(c.never&&!sim2.never)line='This makes the plan possible: debt gets paid off by '+dMYs(addMonths(today,sim2.months))+'.';
  else if(c.never)line='Still not enough to beat the interest. A bit more would help.';
  else{var mv=c.months-sim2.months,sv=c.interest-sim2.totalInterest;line=(mv>0?'Finish moves up '+mv+' month'+(mv===1?'':'s'):'Finish date stays the same')+' · saves '+money0(Math.max(0,sv))+' interest';}
  var extra=left>0.005?'<li>'+money0(left)+' is more than you owe on cards and loans. Everything gets paid off.</li>':'';
  $('otRes').innerHTML='<div>'+esc(line)+'</div><ul>'+hits.map(function(h){return '<li>'+esc(nameOf(h.id))+': '+money2(h.amt)+(h.paid?' (paid off)':'')+'</li>';}).join('')+extra+'</ul><div style="margin-top:10px"><button class="btn" type="button" id="otSave">Save this to my balances</button></div>';
  C.otHits=hits;C.otX=x;
}
function saveOT(){
  var hs=[];(C.otHits||[]).forEach(function(h){var d=debtById(h.id);if(d)hs.push(applyPayment(d,Math.round(h.amt*100)/100,iso(today),'Extra money'));});
  C.otHits=null;$('otAmt').value='';$('otRes').innerHTML='';var wins=newWins();save();renderAll();toast('Saved to your balances',{undo:function(){hs.forEach(function(h){undoEntry(h.id);});save();renderAll();}});celebrateQueue(wins);
}

/* ---------- onboarding: welcome, income, bills, debts, pace ---------- */
var OB={step:0},LASTWIPE=null;
var OB_STEPS=4;
function hasPlan(){return planList().length>0;}
function sampleAllowed(){return data.sample||(data.debts.length===0&&data.bills.length===0&&!(data.income.youCheck>0));}
function obFinish(skipped){
  data.settings.onboarded=true;save();$('onb').close();
  showTab('today');renderAll();
}
function loadSample(){
  var keepTheme=data.settings.theme;
  data=sampleData();data.settings.onboarded=true;data.settings.payAnchor=nextFridayISO();data.settings.payEst=false;
  offset=0;$('cStart').value='';$('cEnd').value='';
  try{$('onb').close();}catch(e){}
  syncInputs();showTab('today');commit('Example data loaded');
}
/* back to a brand-new, empty app (used by Delete my data and Clear example data) */


/* the guided steps live in input.js */
