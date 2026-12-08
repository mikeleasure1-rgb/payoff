/* ---------- time windows ---------- */
function winSpec(){
  var per=data.settings.period,ctx=C.ctx;
  if(per==='full'||!ctx)return null;
  var o=offset,sp={per:per,nav:true};
  if(per==='1d'||per==='7d'){
    var n=per==='1d'?1:7;sp.S=addDays(ctx.today,o*n);sp.E=addDays(sp.S,n);sp.mode='days';
    sp.title=o===0?(per==='1d'?'Next 24 hours':'Next 7 days'):(per==='1d'?dWk(sp.S):rng(sp.S,addDays(sp.E,-1)));
    sp.nothing=per==='1d'&&o===0?'Nothing due in the next 24 hours.':'Nothing due in this window.';
  }else if(per==='14d'){
    var np=nextPaycheck(ctx,ctx.today);
    if(!np){sp.error='Add your next paycheck date.';return sp;}
    sp.S=np;for(var oi=0;oi<o;oi++)sp.S=nextAfter(ctx,sp.S);sp.E=nextAfter(ctx,sp.S);sp.mode='days';sp.check=true;
    sp.title='Paycheck of '+dWk(sp.S)+' → '+(sp.S.getFullYear()!==addDays(sp.E,-1).getFullYear()?dShortY(addDays(sp.E,-1)):dShort(addDays(sp.E,-1)));sp.nothing='Nothing due before your next check.';
  }else if(per==='custom'){
    sp.nav=false;
    var a=parseISO($('cStart').value),b=parseISO($('cEnd').value);
    if(!a||!b){sp.error='Pick both dates.';return sp;}
    if(!(b>a)){sp.error='The end date has to be after the start date.';return sp;}
    sp.S=a;sp.E=addDays(b,1);sp.mode='days';sp.title=rng(a,b);sp.nothing='Nothing due in this window.';
  }else{
    var n2=per==='1m'?1:per==='3m'?3:per==='6m'?6:12;
    sp.a=n2*o;sp.n=n2;sp.mode='months';sp.nothing='Nothing due: you’re debt-free by then.';
    sp.S=ctx.ms(sp.a);sp.E=ctx.ms(sp.a+n2);
    sp.title=(o===0?'Next '+(n2===1?'month':n2+' months'):(n2===1?'Month '+(sp.a+1):'Months '+(sp.a+1)+' to '+(sp.a+n2)))+' · '+rng(sp.S,addDays(sp.E,-1));
  }
  return sp;
}
function toList(rep){
  var by={};rep.events.forEach(function(e){by[e.name]=(by[e.name]||0)+e.amount;});
  var names=Object.keys(by).sort(function(a,b){return by[b]-by[a];});
  return {names:names,by:by};
}
function renderWindow(){
  var per=data.settings.period;
  $('winOut').hidden=(per==='full');
  $('winCustom').hidden=(per!=='custom');$('winPay').hidden=(per!=='14d');
  C.win=null;C.winSpec=null;
  if(per==='full')return;
  var sp=winSpec();C.winSpec=sp;
  if(per==='14d'){$('payDate').value=data.settings.payAnchor;$('payChip').innerHTML=data.settings.payEst?EST+' <span class="muted small" style="font-weight:500">(we guessed a Friday: set your real date)</span>':'';}
  var out=$('winOut');
  if(!sp||sp.error){
    out.innerHTML=(per==='custom'?'':'<div class="banner red" role="alert" style="margin-top:12px">'+esc((sp&&sp.error)||'Pick a window.')+'</div>')+fullBtn();return;}
  var rep=sp.mode==='months'?windowMonths(C.ctx,sp.a,sp.n):windowDays(C.ctx,sp.S,sp.E);
  if(rep.error){out.innerHTML=(per==='custom'?'<div class="err" role="alert">'+esc(rep.error)+'</div>':'<div class="banner red" role="alert" style="margin-top:12px">'+esc(rep.error)+'</div>')+fullBtn();return;}
  C.win=rep;
  var l=toList(rep),est=rep.mode==='days',B=function(t){return '<b style="color:var(--text)">'+t+'</b>';};
  var head;
  if(rep.cash<0.005)head=sp.nothing;
  else if(sp.check)head='This check: pay '+money0(rep.cash)+' to '+listNames(l)+'.';
  else if(rep.planPaid>0.005)head='Pay '+money0(rep.planPaid)+' to cards + loans.';
  else head='No card or loan payments due.';
  var h='';
  h+='<h3>'+esc(sp.title)+'</h3>';
  h+='<div class="head" aria-live="polite">'+esc(head)+'</div>';
  if(rep.clamped)h+='<p class="note">Your start was before today, so this starts today.</p>';
  var sub2=[];
  if(rep.cash>=0.005&&!sp.check){
    if(rep.fixedPaid>0.005)sub2.push('Mortgage and personal loan add '+B(money0(rep.fixedPaid))+', so '+B(money0(rep.cash))+' in all.');
  }else if(sp.check&&rep.planPaid>0.005)sub2.push('Cards + loans part: '+B(money0(rep.planPaid))+'.');
  sub2.push((rep.dropped>0.005?'Your cards + loans drop by '+B(money0(rep.dropped))+'. ':(rep.totalStart<0.005?'Cards + loans are already paid off. ':'Cards + loans don’t drop in this window. '))+'Interest builds up '+B((est?'about ':'')+money0(rep.interest))+(est?' '+EST:'')+'.');
  h+='<p class="note" style="margin-top:6px">'+sub2.join(' ')+'</p>';
  if(est)h+='<p class="note">Short windows use daily interest (balance × rate ÷ 365). That’s an estimate, not your card’s exact math.</p>';
  h+='<div class="mini"><div class="box"><b>'+money0(rep.cash)+'</b><span>cash needed for all debt payments</span></div><div class="box"><b>'+v431Pct(rep.progress,rep.totalEnd)+'%</b><span>of today’s cards + loans gone by the end</span></div></div>';
  h+='<div class="bar" role="progressbar" aria-label="Progress toward debt-free" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+v431Pct(rep.progress,rep.totalEnd)+'"><i style="width:'+v431Pct(rep.progress,rep.totalEnd)+'%"></i></div>';
  h+='<div class="small muted" style="margin-top:4px">'+(rep.debtFree?'Debt-free by the end of this window.':money0(rep.totalEnd)+' left on cards + loans at the end.')+'</div>';
  if(rep.events.length){
    var anyEst=rep.events.some(function(e){return e.dueEst;});
    var row=function(e){return '<li><span class="d">'+dWk(e.date)+(e.dueEst?' <span class="muted">(guess)</span>':'')+'</span><span class="nmx">'+esc(e.name)+(e.fixed?' <span class="chip info">fixed bill</span>':'')+'</span><span class="amt">'+money2(e.amount)+'</span></li>';};
    var LIM=8,first=rep.events.slice(0,LIM),rest=rep.events.slice(LIM);
    h+='<div class="rowlab">Payments due, in date order'+(anyEst?' <span class="muted small" style="font-weight:500">· “(guess)” = due day is assumed</span>':'')+'</div><ul class="dues">'+first.map(row).join('')+'</ul>';
    if(rest.length){var rt=0;rest.forEach(function(e){rt+=e.amount;});h+='<details><summary>Show '+rest.length+' more payments ('+money0(rt)+')</summary><ul class="dues">'+rest.map(row).join('')+'</ul></details>';}
    if(rep.mode==='months')h+='<p class="note">Cards + loans '+B(money2(rep.planPaid))+' matches the schedule table.</p>';
  }
  if(rep.paychecks.length){
    var pt=rep.paychecks.length*data.income.youCheck,prow=function(d){return '<li><span class="d">'+dWk(d)+'</span><span class="nmx">Your paycheck</span><span class="amt">+'+money0(data.income.youCheck)+'</span></li>';};
    h+='<div class="rowlab">Paychecks in this window '+(data.settings.payEst?EST:'')+'</div>';
    if(rep.paychecks.length>4)h+='<details><summary>'+rep.paychecks.length+' paychecks, '+money0(pt)+' in all</summary><ul class="dues">'+rep.paychecks.map(prow).join('')+'</ul></details>';
    else h+='<ul class="dues">'+rep.paychecks.map(prow).join('')+'</ul>';
  }else if(est)h+='<p class="note">No paycheck lands in this window.</p>';
  h+='<div class="rowlab">Each debt: start → end</div><div class="perdebt">'+rep.tracks.map(function(t){
    var bal=t.known?money2(t.start)+' → '+money2(t.end):'Balance unknown';
    return '<div><span>'+esc(t.name)+'</span><span>'+bal+(t.known?'<br><span class="small muted" style="font-weight:500">paid '+money2(t.paid)+' · interest '+(est?'about ':'')+money2(t.interest)+'</span>':'<br><span class="small muted" style="font-weight:500">paid '+money2(t.paid)+'</span>')+'</span></div>';}).join('')+'</div>';
  h+=fullBtn();
  if(sp.nav)h=navRow(sp)+h;
  out.innerHTML=h;
}
function listNames(l){
  var n=l.names;if(n.length===0)return 'nobody';
  var a=n.slice(0,3).map(function(x){return x.split(' (')[0]+' '+money0(l.by[x]);});
  var s=a.length>1?a.slice(0,-1).join(', ')+' and '+a[a.length-1]:a[0];
  return s+(n.length>3?' and '+(n.length-3)+' more':'');
}
function fullBtn(){return '<div style="margin-top:14px"><button class="btn" type="button" id="fullReset">Show full plan</button></div>';}
function navRow(sp){return '<div class="two" style="margin:12px 0 10px"><button class="btn" type="button" id="winPrev"'+(offset<=0?' disabled':'')+'>‹ Earlier</button><button class="btn" type="button" id="winNext">Later ›</button></div>';}

/* ---------- chart ---------- */
function niceStep(raw){var p=Math.pow(10,Math.floor(Math.log10(raw))),f=raw/p;return (f<=1?1:f<=2?2:f<=5?5:10)*p;}
function seriesList(){
  var out=[];
  [['min',C.sc.min,'Minimums only'],['cur',C.cur,(C.cur&&C.cur.key==='auto'?'':'Your plan: ')+(C.cur?C.cur.label:'')]].forEach(function(p){var s=p[1];if(!s||s.invalid||s.never)return;
    var pts=[],rows=s.sim.rows;for(var i=0;i<rows.length;i++)pts.push({d:C.ctx.ms(i),v:rows[i].total});
    out.push({key:p[0],label:p[2],pts:pts,end:C.ctx.ms(rows.length-1)});});
  return out;
}
function renderChart(){
  if(!C.ctx){$('chartBox').innerHTML='';return;}
  var ser=seriesList(),dm=chartDims(),W=dm.w,H=dm.h,L=54,R=10,T=12,B=32;
  var t0,t1,zoom=!!C.win,sel='cur';
  if(zoom){t0=C.win.start;t1=C.win.end;}
  else{
    t0=C.ctx.today;t1=null;
    ser.forEach(function(s){if(s.key===sel)t1=s.end;});
    if(!t1){t1=t0;ser.forEach(function(s){if(s.end>t1)t1=s.end;});}
    if(t1<=t0)t1=addDays(t0,30);
    t1=addDays(t1,Math.round(diffDays(t0,t1)*0.04));
  }
  var span=t1-t0;
  var dailyFor=function(key){
    if(!(zoom&&C.win.mode==='days'&&C.win.days<=366))return null;
    var cx=ctxFor(key);if(!cx)return null;
    var rep=windowDays(cx,C.win.start,C.win.end,{collect:true});if(rep.error)return null;
    var pts=[{d:rep.start,v:rep.totalStart}],tot=[];
    rep.tracks.forEach(function(t){if(t.fixed||!t.daily)return;t.daily.bal.forEach(function(b,i){tot[i]=(tot[i]||0)+b;});});
    tot.forEach(function(v,i){pts.push({d:addDays(rep.dates[i],1),v:v});});
    return pts;
  };
  var lines=ser.map(function(s){
    var dl=dailyFor(s.key);if(dl)return {s:s,pts:dl};
    var pts=[];
    pts.push({d:t0,v:valueAt(s.pts,t0)});s.pts.forEach(function(p){if(p.d>t0&&p.d<t1)pts.push(p);});pts.push({d:t1,v:valueAt(s.pts,t1)});
    return {s:s,pts:pts};
  });
  var vals=[];lines.forEach(function(l){l.pts.forEach(function(p){vals.push(p.v);});});
  var vmax=Math.max.apply(null,vals.concat([1])),vmin=zoom?Math.min.apply(null,vals.concat([vmax])):0;
  if(zoom){var pd=Math.max((vmax-vmin)*0.08,25);vmin=Math.max(0,vmin-pd);vmax=vmax+pd;}
  var step=niceStep((vmax-vmin)/4);var y0=Math.floor(vmin/step)*step,y1=Math.ceil(vmax/step)*step;if(y1<=y0)y1=y0+step;
  var ticks=[],nTick=Math.round((y1-y0)/step);
  for(var ti=0;ti<=nTick;ti++){var tv=y0+ti*step;ticks.push({v:tv,t:tv>=1000?'$'+(Math.round(tv/10)/100)+'k':'$'+Math.round(tv)});}
  var longest=0;ticks.forEach(function(k){if(k.t.length>longest)longest=k.t.length;});
  L=Math.max(54,Math.ceil(longest*8.6)+12);
  function X(d){return L+(W-L-R)*((d-t0)/span);}
  function Y(v){return T+(H-T-B)*(1-(v-y0)/(y1-y0));}
  var g='';
  ticks.forEach(function(k){g+='<line x1="'+L+'" x2="'+(W-R)+'" y1="'+Y(k.v)+'" y2="'+Y(k.v)+'" stroke="var(--grid)" stroke-width="1"/><text x="'+(L-6)+'" y="'+(Y(k.v)+4)+'" text-anchor="end">'+k.t+'</text>';});
  var days=span/DAYMS,nt=3,seen={};
  for(var i=0;i<=nt;i++){
    var td=new Date(t0.getTime()+span*i/nt),lab;
    if(days<=2)lab=(i===nt?'Midnight':td.toLocaleTimeString('en-US',{hour:'numeric'}));
    else if(days>60)lab=td.toLocaleDateString('en-US',{month:'short'})+' ’'+String(td.getFullYear()).slice(2);
    else lab=dShort(zoom&&i===nt?addDays(td,-1):td);
    g+='<text x="'+X(td)+'" y="'+(H-9)+'" text-anchor="'+(i===0?'start':i===nt?'end':'middle')+'">'+lab+'</text>';
  }
  var order=lines.slice().sort(function(a,b){return (a.s.key===sel)-(b.s.key===sel);});
  order.forEach(function(l){
    var isSel=l.s.key===sel,col=(l.s.key==='min'?'var(--c-min)':'var(--c-cur)');
    var pts=l.pts;
    var p=pts.map(function(q){return X(q.d).toFixed(1)+','+Y(q.v).toFixed(1);}).join(' ');
    g+='<polyline points="'+p+'" fill="none" stroke="'+col+'" stroke-width="'+(isSel?4:2)+'" stroke-linejoin="round" stroke-linecap="round" opacity="'+(isSel?1:.7)+'"'+(l.s.key==='min'?' stroke-dasharray="6 4"':'')+'/>';
  });
  $('chartBox').innerHTML='<svg class="chart" viewBox="0 0 '+W+' '+H+'" role="img" aria-labelledby="chTitle chDesc"><title id="chTitle">Total owed on cards and loans over time</title><desc id="chDesc">'+esc(chartSummary(ser,zoom))+'</desc>'+g+'</svg>';
  $('legend').innerHTML=ser.map(function(s){return '<span><i style="background:'+(s.key==='min'?'var(--c-min)':'var(--c-cur)')+'"></i>'+esc(s.label)+'</span>';}).join('')+(sameAsMin(ser)?'<span class="same">Same as minimums, so the two lines overlap</span>':'');
  $('chartText').textContent=chartSummary(ser,zoom)+(sameAsMin(ser)?' Your plan is the same as minimums only, so the two lines overlap.':'')+(zoom?' The chart is zoomed to your time window. Tap “Show full plan” to zoom back out.':'');
}
/* chart size: phones keep the 320x230 box; on wide screens the box follows the real width so text stays readable (redrawn by chartResize in desktop.js) */
function chartDims(){
  var w=320,h=230;
  if(isWide()){var bw=$('chartBox')?$('chartBox').clientWidth:0;if(bw>=320){w=Math.min(1100,Math.round(bw));h=Math.max(230,Math.min(420,Math.round(w*0.38)));}}
  CHARTW=w;return {w:w,h:h};
}
var CHARTW=320;
/* the plan line hides the minimums line when both are the same plan: say so instead of looking broken */
function sameAsMin(ser){
  var a=null,b=null;ser.forEach(function(s){if(s.key==='min')a=s;else if(s.key==='cur')b=s;});
  if(!a||!b||a.pts.length!==b.pts.length)return false;
  for(var i=0;i<a.pts.length;i++){if(a.pts[i].d.getTime()!==b.pts[i].d.getTime()||Math.abs(a.pts[i].v-b.pts[i].v)>0.005)return false;}
  return true;
}
function chartSummary(ser,zoom){
  var p=['Today you owe '+v434Bal(C.total)+' on cards and loans.'];
  ser.forEach(function(s){
    var r=s.key==='cur'?C.cur:C.sc[s.key];if(!r||r.never)return;var df=debtFree(ctxFor(s.key));
    p.push(s.label+': debt-free '+(df.date?dMYs(df.date):'now')+'.');
  });
  if(C.sc.min&&C.sc.min.never)p.push('Minimums only: they don’t cover the interest on one debt yet, so it doesn’t shrink.');
  if(zoom&&C.win)p.push('In your window, cards and loans go from '+money0(C.win.totalStart)+' to '+money0(C.win.totalEnd)+'.');
  return p.join(' ');
}

/* ---------- schedule ---------- */
function renderSchedule(){
  var ctx=C.ctx;if(!ctx){$('schedWrap').innerHTML='';return;}
  var plan=ctx.tracks.filter(function(t){return !t.fixed;});
  var head=function(first){return '<tr><th scope="col">'+first+'</th><th scope="col">You pay</th><th scope="col">Interest</th><th scope="col">Total left</th>'+plan.map(function(t){return '<th scope="col">'+esc(t.name.split(' (')[0])+'</th>';}).join('')+'</tr>';};
  var w=C.win,html='',note='';
  if(w&&w.mode==='days'&&w.days<=62){
    var rep=windowDays(ctx,w.start,w.end,{collect:true});
    var body='',sp=0,si=0;
    rep.dates.forEach(function(d,i){
      var pay=0,it=0,tot=0,cells='';
      plan.forEach(function(t,j){var tr=rep.tracks.filter(function(x){return x.id===t.id;})[0];pay+=tr.daily.paid[i];it+=tr.daily.int[i];tot+=tr.daily.bal[i];cells+='<td>'+money2(tr.daily.bal[i])+'</td>';});
      sp+=pay;si+=it;
      body+='<tr><td>'+dWk(d)+'</td><td>'+(pay>0?money2(pay):'—')+'</td><td>'+money2(it)+'</td><td>'+money2(tot)+'</td>'+cells+'</tr>';
    });
    html='<table><thead>'+head('Day')+'</thead><tbody>'+body+'</tbody><tfoot><tr><td>Total</td><td>'+money2(sp)+'</td><td>~'+money2(si)+'</td><td></td>'+plan.map(function(){return '<td></td>';}).join('')+'</tr></tfoot></table>';
    note='Day by day for your window. Interest is an estimate (balance × rate ÷ 365). “You pay” is cards + loans only; fixed bills like a mortgage are in the window summary above.';
    $('schedSum').textContent='Day-by-day for this window';
  }else{
    var rows=ctx.sim.rows,k1=1,k2=rows.length-1;
    if(w){var a,b;if(w.mode==='months'){a=w.a+1;b=w.a+w.n;}else{a=monthIdx(ctx,w.start);b=monthIdx(ctx,addDays(w.end,-1));}k1=a;k2=Math.min(b,rows.length-1);}
    var body2='',sp2=0,si2=0;
    for(var k=k1;k<=k2;k++){
      var r=rows[k];sp2+=r.paid;si2+=r.interest;
      body2+='<tr><td>'+k+' · <span class="muted">'+dShort(ctx.ms(k-1))+'–'+dShort(addDays(ctx.ms(k),-1))+'</span></td><td>'+money2(r.paid)+'</td><td>'+money2(r.interest)+'</td><td>'+money2(r.total)+'</td>'+plan.map(function(t){return '<td>'+money2(r.bal[t.id])+'</td>';}).join('')+'</tr>';
    }
    if(k2<k1)body2='<tr><td colspan="'+(4+plan.length)+'" style="text-align:left">Nothing left to pay in this window.</td></tr>';
    html='<table><thead>'+head('Month')+'</thead><tbody>'+body2+'</tbody><tfoot><tr><td>Total</td><td>'+money2(sp2)+'</td><td>'+money2(si2)+'</td><td></td>'+plan.map(function(){return '<td></td>';}).join('')+'</tr></tfoot></table>';
    note=(C.cur.never?'At this payment the balance can’t go down yet, so this shows the first '+rows.length+' months only. ':'')+'Each plan month runs from the '+ord(ctx.today.getDate())+' to the day before. Balances are after that month’s payments.';
    $('schedSum').textContent=w?'Month-by-month for this window':'Month-by-month (full plan)';
  }
  $('schedWrap').innerHTML=html;$('schedNote').textContent=note;
}

