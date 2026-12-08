/*ENGINE-START*/
var MIN_FLOOR=35, MAX_MONTHS=600, DAYMS=864e5;
function num(x,def){var n=Number(x);return (x===null||x===''||x===undefined||!isFinite(n))?def:n;}
function sod(d){return new Date(d.getFullYear(),d.getMonth(),d.getDate());}
function addDays(d,n){return new Date(d.getFullYear(),d.getMonth(),d.getDate()+n);}
function dim(y,m){return new Date(y,m+1,0).getDate();}
function addMonths(d,k){var m=d.getMonth()+k,ny=d.getFullYear()+Math.floor(m/12),nm=((m%12)+12)%12;return new Date(ny,nm,Math.min(d.getDate(),dim(ny,nm)));}
function diffDays(a,b){return Math.round((sod(b)-sod(a))/DAYMS);}
function pad2(n){return (n<10?'0':'')+n;}
function iso(d){return d.getFullYear()+'-'+pad2(d.getMonth()+1)+'-'+pad2(d.getDate());}
function parseISO(s){var m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s||''));if(!m)return null;var y=+m[1],mo=+m[2]-1,da=+m[3];if(y<2000||y>2100)return null;var d=new Date(y,mo,da);return(d.getMonth()===mo&&d.getDate()===da)?d:null;}

function minDue(x,bal,interest){
  var due=(x.min!=null&&x.min>0)?x.min:Math.max(MIN_FLOOR,0.01*(bal-interest)+interest);
  return Math.min(due,bal);
}
function orderDebts(list,strategy){
  var a=list.slice();
  if(strategy==='snowball')a.sort(function(p,q){return p.bal-q.bal||q.apr-p.apr;});
  else a.sort(function(p,q){return q.apr-p.apr||p.bal-q.bal;});
  return a;
}
/* V3.1 "Protect my credit score": where this month's extra goes (minimums are already paid). Returns the dollars paid.
   cr.lim  = {id: credit limit} for cards with a limit entered (loans and cards without a limit are left out).
   cr.promo = {id: last month index (1 = first simulated month) of a deferred-interest 0% promo}.
   0) a deferred-interest promo whose minimum would not clear it by the promo's last month gets (bal - min*(monthsLeft-1))/monthsLeft
      first, so its total payment is level at (bal+min)/monthsLeft (monthsLeft counts this month; soonest end first);
   1-3) lines 90%, 50%, 30%: every card at or over the line is brought to just under it (1 cent under),
        fewest dollars needed first, ties (within 1e-6) -> higher APR; all cards clear a line before the next line starts;
   4) whatever is left follows the normal order (avalanche/snowball). 10% is never targeted. */
function creditExtra(act,extra,strategy,cr,m){
  var paid=0,lim=cr.lim||{},pr=cr.promo||{};
  function pay(x,amt){var p=Math.min(extra,amt,x.bal);if(p>0){x.bal-=p;x.pm+=p;extra-=p;paid+=p;}}
  act.filter(function(x){return pr[x.id]!=null&&pr[x.id]>=m&&x.due*(pr[x.id]-m)<x.bal-1e-9;}).sort(function(a,b){return pr[a.id]-pr[b.id];}).forEach(function(x){
    if(extra<=0)return;var left=pr[x.id]-m+1;pay(x,Math.max(0,(x.bal-x.due*(left-1))/left));});
  [0.9,0.5,0.3].forEach(function(L){
    act.filter(function(x){return lim[x.id]>0&&x.bal>=L*lim[x.id]-1e-9;})
      .map(function(x){return {x:x,need:x.bal-(L*lim[x.id]-0.01)};})
      .sort(function(a,b){return Math.abs(a.need-b.need)>1e-6?a.need-b.need:b.x.apr-a.x.apr;})
      .forEach(function(c){if(extra>0)pay(c.x,c.need);});
  });
  orderDebts(act.filter(function(x){return x.bal>0;}),strategy).forEach(function(x){if(extra>0)pay(x,x.bal);});
  return paid;
}
/* One month = interest (APR/12) first, then payments. o.payment = level total per month (rollover); omit for "each pays its own minimum". */
function simulate(debts,o){
  o=o||{};
  var strategy=o.strategy==='snowball'?'snowball':'avalanche';
  var fixedPays=o.levelPays||null;
  var rollover=(!fixedPays&&o.payment!=null&&isFinite(o.payment));
  var extraM=Math.max(0,num(o.extraMonthly,0));
  var s=debts.map(function(d){
    var b=Math.max(0,num(d.balance,0)),a=Math.max(0,num(d.apr,0)),mn=num(d.min,null);
    if(mn!==null&&mn<=0)mn=null;
    return {id:d.id,apr:a,min:mn,bal:b,interest:0,payoff:b<=0.005?0:null,done:b<=0.005,pm:0,im:0,due:0};
  });
  s.forEach(function(x){if(x.done)x.bal=0;});
  var rows=[],totalInterest=0,m=0;
  function snap(mm,paid,intr){var bal={},pays={},ints={},t=0;s.forEach(function(x){bal[x.id]=x.bal;pays[x.id]=x.pm;ints[x.id]=x.im;t+=x.bal;});return {m:mm,paid:paid,interest:intr,total:t,bal:bal,pays:pays,ints:ints};}
  if(!o.noRows)rows.push(snap(0,0,0));
  var active=s.filter(function(x){return !x.done;}).length;
  while(active>0&&m<MAX_MONTHS){
    m++;
    var mi=0,sumDue=0,paid=0;
    s.forEach(function(x){x.pm=0;x.im=0;x.due=0;if(x.done)return;x.im=x.bal*x.apr/1200;x.bal+=x.im;x.interest+=x.im;mi+=x.im;x.due=fixedPays?Math.min(Math.max(0,num(fixedPays[x.id],0)),x.bal):minDue(x,x.bal,x.im);sumDue+=x.due;});
    totalInterest+=mi;
    var pay=rollover?Math.max(o.payment,sumDue):sumDue;
    s.forEach(function(x){if(x.done)return;x.bal-=x.due;x.pm+=x.due;paid+=x.due;});
    var extra=pay-sumDue+(fixedPays?extraM:0);
    if(extra>1e-9&&o.credit){paid+=creditExtra(s.filter(function(x){return !x.done&&x.bal>0;}),extra,strategy,o.credit,m);}   /* V3.1 "Protect my credit score" (only when o.credit is passed) */
    else if(extra>1e-9){
      orderDebts(s.filter(function(x){return !x.done&&x.bal>0;}),strategy).forEach(function(x){
        if(extra<=0)return;var p=Math.min(extra,x.bal);x.bal-=p;x.pm+=p;extra-=p;paid+=p;});
    }
    s.forEach(function(x){if(!x.done&&x.bal<0.005){x.bal=0;x.done=true;x.payoff=m;active--;}});
    if(!o.noRows)rows.push(snap(m,paid,mi));
    var tt=0;s.forEach(function(x){tt+=x.bal;});if(tt>1e12)break;
  }
  var per={};s.forEach(function(x){per[x.id]={payoff:x.payoff,interest:x.interest,never:!x.done};});
  return {months:m,totalInterest:totalInterest,rows:rows,per:per,never:active>0};
}
/* Level payment that clears ONE debt in exactly N months (monthly compounding APR/12, interest before payment). */
function amortPayment(bal,apr,N){var r=Math.max(0,apr)/1200;return r>0?bal*r/(1-Math.pow(1+r,-N)):bal/N;}
/* HEADLINE ENGINE: every debt gets its own level payment (never below its minimum when respectMin), paid until it is gone. No rollover. */
function levelPlan(debts,N,o){
  o=o||{};var respect=o.respectMin!==false,pays={},total=0,bound=[],pure=0;
  debts.forEach(function(d){
    var b=Math.max(0,num(d.balance,0)),a=Math.max(0,num(d.apr,0));
    if(b<=0.005){pays[d.id]=0;return;}
    var am=amortPayment(b,a,N),i=b*a/1200,mn=num(d.min,null);
    var fl=respect?minDue({min:(mn>0?mn:null)},b+i,i):0;
    if(fl>am+0.005)bound.push(d.id);
    var p=Math.ceil(Math.max(am,fl)*100)/100;
    pays[d.id]=p;total+=p;pure+=am;
  });
  return {pays:pays,total:total,bound:bound,pureTotal:pure};
}
/* Smallest N (1..120) whose level plan fits in `money` a month; null if even 120 months does not fit. */
function fastestN(debts,money,o){
  money=Math.max(0,num(money,0));
  for(var N=1;N<=120;N++){if(levelPlan(debts,N,o).total<=money+0.005)return N;}
  return null;
}
/* What-if money: base available + rent kept for debt (after tax set-aside) + overtime + extra. All plain numbers in, one number out. */
function whatIfMoney(p){
  var rent=Math.max(0,num(p.rent,0)),sa=Math.min(100,Math.max(0,num(p.setAsidePct,0))),rp=Math.min(100,Math.max(0,num(p.rentPct,0)));
  var rentNet=rent*(1-sa/100);
  return num(p.base,0)+rentNet*rp/100+Math.max(0,num(p.otHours,0))*Math.max(0,num(p.otNetPerHr,0))*num(p.pym,26/12)+Math.max(0,num(p.extra,0));
}
/* Slider positions that give at least `target` a month with the least overtime/extra: rent first, then overtime, then extra. */
function snapSliders(target,p){
  var out={rentPct:0,otHours:0,extra:0,reachable:true};
  var rent=Math.max(0,num(p.rent,0)),sa=Math.min(100,Math.max(0,num(p.setAsidePct,0))),base=num(p.base,0),maxOt=Math.max(0,num(p.maxOt,40)),maxEx=Math.max(0,num(p.maxExtra,2000));
  var rentNet=rent*(1-sa/100),need=num(target,0)-base;
  if(!(need>0.005))return out;
  if(rentNet>0&&need<=rentNet+0.005){out.rentPct=Math.min(100,Math.ceil(need/rentNet*100-1e-9));return out;}
  out.rentPct=rentNet>0?100:0;need-=rentNet>0?rentNet:0;
  var perHr=Math.max(0,num(p.otNetPerHr,0))*num(p.pym,26/12);
  if(perHr>0){var hrs=Math.min(maxOt,Math.ceil(need/perHr*2-1e-9)/2);out.otHours=hrs;need-=hrs*perHr;}
  if(need>0.005){var ex=Math.ceil(need/10-1e-9)*10;if(ex>maxEx){ex=maxEx;out.reachable=false;}out.extra=ex;}
  return out;
}
function firstMonthDue(debts){
  var sum=0;debts.forEach(function(d){var b=Math.max(0,num(d.balance,0)),a=Math.max(0,num(d.apr,0));if(b<=0.005)return;var i=b*a/1200;var mn=num(d.min,null);sum+=minDue({min:(mn>0?mn:null)},b+i,i);});return sum;
}
/* Level monthly payment (cards+car) that clears everything in N months. Extras roll to the next debt. */
function solvePayment(debts,N,strategy){
  var lo=firstMonthDue(debts);
  function ok(p){var r=simulate(debts,{payment:p,strategy:strategy,noRows:true});return !r.never&&r.months<=N;}
  if(lo<=0)return {payment:0,atMinimums:true};
  if(ok(lo))return {payment:lo,atMinimums:true};
  var hi=lo*2+1,g=0;while(!ok(hi)&&g<60){hi*=2;g++;}
  var a=lo,b=hi;for(var i=0;i<70;i++){var mid=(a+b)/2;if(ok(mid))b=mid;else a=mid;}
  return {payment:Math.ceil(b*100)/100,atMinimums:false};
}
/* Reference method: every debt paid off on its own over N months (no rollover). */
function independentPlan(debts,N){
  var P=0,I=0;
  debts.forEach(function(d){var b=Math.max(0,num(d.balance,0)),r=Math.max(0,num(d.apr,0))/1200;if(b<=0)return;var pm=r>0?b*r/(1-Math.pow(1+r,-N)):b/N;P+=pm;I+=pm*N-b;});
  return {payment:P,interest:I};
}

/* ---------- Dated timeline (plan months start today; month k = [ms(k-1), ms(k)) ) ---------- */
function makeCtx(today,sim,planInfo,fixedInfo,opts){
  today=sod(today);opts=opts||{};
  var anchor=new Date(today.getFullYear(),today.getMonth(),Math.min(today.getDate(),28));
  var ctx={today:today,anchor:anchor,sim:sim,tracks:[],startTotal:0,payAnchor:opts.payAnchor?sod(opts.payAnchor):null,payFreq:opts.payFreq||'biweekly',payNet:num(opts.payNet,0)};
  ctx.ms=function(k){return k<=0?today:addMonths(anchor,k);};
  planInfo.forEach(function(p){
    var bal=[],pay=[0],int=[0];
    sim.rows.forEach(function(r,i){bal.push(r.bal[p.id]);if(i>0){pay.push(r.pays[p.id]);int.push(r.ints[p.id]);}});
    ctx.startTotal+=bal[0]||0;
    ctx.tracks.push({id:p.id,name:p.name,apr:Math.max(0,num(p.apr,0)),dueDay:p.dueDay,dueEst:!!p.dueEst,fixed:false,known:true,bal:bal,pay:pay,int:int});
  });
  fixedInfo.forEach(function(f){
    var pay=[0],int=[0],bal=null,payment=Math.max(0,num(f.payment,0));
    if(f.balance!=null&&isFinite(f.balance)){
      bal=[Math.max(0,f.balance)];var b=bal[0],r=Math.max(0,num(f.apr,0))/1200;
      for(var k=1;k<=MAX_MONTHS&&b>0.005;k++){var i=b*r,p=Math.min(payment,b+i);b=b+i-p;if(b<0.005)b=0;bal.push(b);pay.push(p);int.push(i);}
    }else{for(var q=1;q<=MAX_MONTHS;q++){pay.push(payment);int.push(0);}}
    ctx.tracks.push({id:f.id,name:f.name,apr:Math.max(0,num(f.apr,0)),dueDay:f.dueDay,dueEst:!!f.dueEst,fixed:true,known:bal!==null,bal:bal,pay:pay,int:int});
  });
  return ctx;
}
function getBal(t,k){if(!t.known)return null;return k<t.bal.length?t.bal[Math.max(0,k)]:t.bal[t.bal.length-1];}
function getPay(t,k){return(k>=1&&k<t.pay.length)?t.pay[k]:0;}
function cleanDay(d){d=Math.round(num(d,1));return(d<1||d>31)?1:d;}
function dueDate(ctx,k,dueDay){
  var S=k<=1?ctx.anchor:ctx.ms(k-1),dd=cleanDay(dueDay),y=S.getFullYear(),m=S.getMonth();
  var c=new Date(y,m,Math.min(dd,dim(y,m)));
  if(c<S){var ny=y+Math.floor((m+1)/12),nm=(m+1)%12;c=new Date(ny,nm,Math.min(dd,dim(ny,nm)));}
  if(k<=1&&c<ctx.today)c=ctx.today;
  return c;
}
function monthIdx(ctx,date){
  var k=(date.getFullYear()-ctx.today.getFullYear())*12+(date.getMonth()-ctx.today.getMonth())+1;
  if(k<1)k=1;
  while(ctx.ms(k)<=date)k++;
  while(k>1&&ctx.ms(k-1)>date)k--;
  return k;
}
/* First paycheck on or after d (strict: strictly after d). Weekly and every-2-weeks step by days from the anchor; twice-a-month and monthly use calendar days. */
function payNext(ctx,d,strict){
  if(!ctx.payAnchor)return null;
  var f=ctx.payFreq||'biweekly',a=ctx.payAnchor,r;
  if(f==='weekly'||f==='biweekly'){
    var step=f==='weekly'?7:14,n=Math.ceil(diffDays(a,d)/step);r=addDays(a,step*n);
    if(strict&&r<=d)r=addDays(r,step);return r;
  }
  var d1=a.getDate(),d2=f==='semimonthly'?(d1<=15?d1+15:d1-15):d1,days=f==='semimonthly'?[Math.min(d1,d2),Math.max(d1,d2)]:[d1];
  var y=d.getFullYear(),m=d.getMonth();
  for(var g=0;g<30;g++){
    for(var i=0;i<days.length;i++){
      var c=new Date(y,m,Math.min(days[i],dim(y,m)));
      if(strict?c>d:c>=sod(d))return c;
    }
    m++;if(m>11){m=0;y++;}
  }
  return null;
}
function nextPaycheck(ctx,from){return payNext(ctx,from,false);}
function nextAfter(ctx,d){return payNext(ctx,d,true);}
function paychecksIn(ctx,S,E){
  var out=[];if(!ctx.payAnchor)return out;
  var d=nextPaycheck(ctx,S),g=0;
  while(d&&d<E&&g<400){out.push(d);d=nextAfter(ctx,d);g++;}
  return out;
}
function assemble(ctx,S,E,mode,res,extra){
  var ev=[],planPaid=0,fixedPaid=0,interest=0,ts=0,te=0;
  res.forEach(function(r){
    r.ev.forEach(function(e){ev.push({date:e.date,id:r.id,name:r.name,amount:e.amount,dueEst:r.dueEst,fixed:r.fixed});});
    if(r.fixed)fixedPaid+=r.paid;else{planPaid+=r.paid;interest+=r.interest;ts+=r.start||0;te+=r.end||0;}
  });
  ev.sort(function(a,b){return a.date-b.date||(a.name<b.name?-1:1);});
  var prog=ctx.startTotal>0.005?Math.max(0,Math.min(1,1-te/ctx.startTotal)):1;
  var out={mode:mode,start:S,end:E,days:diffDays(S,E),tracks:res,events:ev,planPaid:planPaid,fixedPaid:fixedPaid,cash:planPaid+fixedPaid,
    interest:interest,totalStart:ts,totalEnd:te,dropped:ts-te,progress:prog,debtFree:te<0.005,paychecks:paychecksIn(ctx,S,E)};
  if(extra)for(var k in extra)out[k]=extra[k];
  return out;
}
/* Any day range [S,E) (E exclusive). Daily interest = balance x APR/365 (an estimate); payments land on due dates. */
function windowDays(ctx,S,E,opt){
  opt=opt||{};
  if(!S||!E||isNaN(S)||isNaN(E))return {error:'Pick both dates.'};
  S=sod(S);E=sod(E);
  if(!(E>S))return {error:'The end date must be after the start date.'};
  var clamped=false;
  if(S<ctx.today){S=ctx.today;clamped=true;if(!(E>S))return {error:'That window is in the past. The plan starts today.'};}
  if(diffDays(S,E)>3650)return {error:'Pick a window of 10 years or less.'};
  var k0=monthIdx(ctx,S),res=[],dates=[];
  for(var d0=S;d0<E&&opt.collect;d0=addDays(d0,1))dates.push(d0);
  ctx.tracks.forEach(function(t){
    var r={id:t.id,name:t.name,fixed:t.fixed,known:t.known,dueEst:t.dueEst,start:null,end:null,interest:0,paid:0,ev:[],daily:opt.collect?{bal:[],int:[],paid:[]}:null};
    var k=k0,bal=t.known?getBal(t,k-1):null,nextMs=ctx.ms(k),due=dueDate(ctx,k,t.dueDay);
    for(var d=ctx.ms(k0-1);d<E;d=addDays(d,1)){
      if(d>=nextMs){k++;bal=t.known?getBal(t,k-1):null;nextMs=ctx.ms(k);due=dueDate(ctx,k,t.dueDay);}
      var inW=d>=S,di=0,dp=0;
      if(inW&&r.start===null&&t.known)r.start=bal;
      if(t.known&&bal>0){di=bal*t.apr/36500;bal+=di;}
      if(d.getTime()===due.getTime()){
        var p=getPay(t,k);
        if(p>0){dp=p;if(t.known){bal=Math.max(0,bal-p);if(getBal(t,k)<0.005)bal=0;}if(inW)r.ev.push({date:d,amount:p});}
      }
      if(inW){r.interest+=di;r.paid+=dp;if(r.daily){r.daily.bal.push(bal);r.daily.int.push(di);r.daily.paid.push(dp);}}
    }
    r.end=bal;res.push(r);
  });
  return assemble(ctx,S,E,'days',res,{clamped:clamped,dates:dates});
}
/* Whole plan months a+1..a+n. Exactly the monthly schedule rows, added up. */
function windowMonths(ctx,a,n){
  a=Math.round(num(a,-1));n=Math.round(num(n,0));
  if(a<0||n<1||n>MAX_MONTHS)return {error:'Pick between 1 and 600 months.'};
  var S=ctx.ms(a),E=ctx.ms(a+n),res=[];
  ctx.tracks.forEach(function(t){
    var r={id:t.id,name:t.name,fixed:t.fixed,known:t.known,dueEst:t.dueEst,start:getBal(t,a),end:getBal(t,a+n),interest:0,paid:0,ev:[]};
    for(var k=a+1;k<=a+n;k++){
      r.interest+=(k<t.int.length?t.int[k]:0);
      var p=getPay(t,k);
      if(p>0){r.paid+=p;r.ev.push({date:dueDate(ctx,k,t.dueDay),amount:p});}
    }
    res.push(r);
  });
  return assemble(ctx,S,E,'months',res,{a:a,n:n});
}
function debtFree(ctx){
  if(ctx.sim.never)return {never:true,date:null,per:{}};
  var per={},latest=null;
  ctx.tracks.forEach(function(t){
    if(t.fixed)return;
    var k=0;for(var i=t.pay.length-1;i>=1;i--){if(t.pay[i]>0){k=i;break;}}
    var dt=k>0?dueDate(ctx,k,t.dueDay):null;
    per[t.id]={k:k,date:dt};
    if(dt&&(!latest||dt>latest))latest=dt;
  });
  return {never:false,date:latest,per:per};
}
function totalSeries(ctx){
  var pts=[],rows=ctx.sim.rows;
  for(var k=0;k<rows.length;k++)pts.push({d:ctx.ms(k),v:rows[k].total});
  return pts;
}
function valueAt(pts,t){
  if(!pts.length)return 0;
  if(t<=pts[0].d)return pts[0].v;
  for(var i=1;i<pts.length;i++){
    if(t<=pts[i].d){var a=pts[i-1],b=pts[i],span=b.d-a.d;return span>0?a.v+(b.v-a.v)*(t-a.d)/span:b.v;}
  }
  return pts[pts.length-1].v;
}
/*ENGINE-END*/
