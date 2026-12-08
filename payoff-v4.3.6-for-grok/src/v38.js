/* ===================== V3.8: ONE payoff order everywhere (override file; engine.js / app.js / tax-withholding.js unchanged) =====================
   One simulation decides the order, and every screen reads it: the Plan tab (order list, per-debt payoff months, timeline,
   This month's payments), the payday card's extra target, and the share link's payoff order.
   Each month: interest, then every minimum, then the extra goes, in this order:
     1. a deferred-interest 0% promo that can't wait: just what it must get this month so its minimum plus all the extra in the
        months left still clears it before the promo ends (it is "urgent" only when that amount is above $0);
     2. Protect my credit score (toggle): (a) THIS PAYDAY (month 1): each card at or over 30% of its limit that this payday's
        extra can bring under 30% gets just enough to go 1 cent under (cards in the chosen order); (b) then the engine's credit
        order, every month as in V3.7: cards at or over the 90% / 50% / 30% lines get brought just under each line (fewest dollars
        first, ties to the higher rate), so a card this payday can't fix still gets the extra step by step;
     3. deferred-interest promos that minimums won't clear in time: the rest of the extra, soonest end first;
     4. the chosen order: highest rate first (default) or smallest balance first. A paid-off debt's payment rolls to the next.
   So when both need the same money: the promo goes first only when it's needed to meet its deadline; otherwise the
   utilization fix goes first. The old "spread evenly" months pace is gone: a months pace keeps its monthly total and pays
   it one debt at a time in this order. */
var V38_IN_ENGINE=0;   /* >0 while the engine's own simulate runs (tests call _simulate0 directly): its base order is the engine's, not the plan's rank */
var _sim0_38=(typeof _simulate0==='function')?_simulate0:simulate;
_simulate0=function(){V38_IN_ENGINE++;try{return _sim0_38.apply(this,arguments);}finally{V38_IN_ENGINE--;}};
var V38_ENGINE_SIM=_simulate0;   /* the engine's own simulate, for comparisons in tests */
function v38St(st){return st==='snowball'?'snowball':'avalanche';}
function v38Base(list,st){
  return list.slice().sort(function(a,b){
    if(st==='snowball')return (a.bal-b.bal)||(b.apr-a.apr)||(a.id<b.id?-1:1);
    return (b.apr-a.apr)||(a.bal-b.bal)||(a.id<b.id?-1:1);});
}
/* a deferred-interest 0% promo still running: n = monthly payments due on or before its end (counting this month) */
function v38PromoInfo(id){
  var d=debtById(id);if(!d||d.tag!=='promo'||!d.promoEnd||!(d.balance>0.005))return null;
  if(v3Meta(id).def!=='yes')return null;
  var e=parseISO(d.promoEnd);if(!e||e<today)return null;
  return {n:promoPays(d.dueDay,e),end:e,after:d.afterApr!=null?+d.afterApr:null};
}
function v38LimInfo(id){
  var d=debtById(id),L=limOf(d);if(!L)return null;
  var m=v3Meta(id),cd=m.close?closeDates(m.close):null;
  return {L:L,close:cd?cd.close:null,by:cd?cd.by:null};
}
function v38ProtectOn(){return !!(typeof V3!=='undefined'&&V3&&V3.credit);}

/* the extra's order for one month. act = live debts (after minimums); returns [{x, amt (null = up to its balance), why}] */
function v38Plan(act,m,extra,st,protect){
  var out=[],left=extra,b={};act.forEach(function(x){b[x.id]=x.bal;});
  var promos=act.filter(function(x){if(!x.pr)return false;var l=x.pr.n-m+1;return l>=1&&x.due*(l-1)<x.bal-1e-9;})
    .sort(function(a,b){return (a.pr.n-b.pr.n)||(a.id<b.id?-1:1);});
  promos.forEach(function(x){var l=x.pr.n-m+1,req=x.bal-(l-1)*(x.due+extra);
    if(req>1e-9){out.push({x:x,amt:req,why:'promo',urgent:true});var pp=Math.min(req,Math.max(0,left));left-=pp;b[x.id]-=pp;}});
  if(protect){
    if(m===1){   /* this payday's fix: a card the extra can bring 1 cent under 30% (cards in the chosen order) */
      v38Base(act.filter(function(x){return x.li&&b[x.id]>=0.3*x.li.L-1e-9;}),st).forEach(function(x){
        var need=b[x.id]-(0.3*x.li.L-0.01);
        if(need<=left+1e-9){out.push({x:x,amt:need,why:'util',need:need});left-=need;b[x.id]-=need;}
        else out.push({x:x,amt:0,why:'far'});});
    }
    /* the engine's credit order (as in V3.7), every month: cards still at or over a line (90%, 50%, 30%) are brought just under it,
       fewest dollars first, ties to the higher rate; this is what a card this payday can't bring under 30% follows */
    [0.9,0.5,0.3].forEach(function(L){
      act.filter(function(x){return x.li&&b[x.id]>=L*x.li.L-1e-9;})
        .map(function(x){return {x:x,need:b[x.id]-(L*x.li.L-0.01)};})
        .sort(function(p,q){return Math.abs(p.need-q.need)>1e-6?p.need-q.need:q.x.apr-p.x.apr;})
        .forEach(function(c){var a=Math.max(0,Math.min(left,c.need));out.push({x:c.x,amt:a,why:'credit'});left-=a;b[c.x.id]-=a;});
    });
  }
  promos.forEach(function(x){out.push({x:x,amt:null,why:'promo'});});
  v38Base(act,st).forEach(function(x){out.push({x:x,amt:null,why:null});});
  return out;
}

/* drop-in for simulate(): same inputs, same output shape (rows, per, months, totalInterest, never) plus .v38 */
function v38Sim(debts,o){
  o=o||{};
  var st=v38St(o.strategy||(data&&data.settings&&data.settings.strategy));
  var pay=null;
  if(o.levelPays){var t=0;Object.keys(o.levelPays).forEach(function(k){t+=Math.max(0,+o.levelPays[k]||0);});pay=t+Math.max(0,num(o.extraMonthly,0));}
  else if(o.payment!=null&&isFinite(o.payment))pay=+o.payment;
  var protect=o.credit===false?false:(o.credit?true:v38ProtectOn());
  var meta=o.v38meta||null;   /* tests: {promo:{id:{n,after}}, lim:{id:L}} instead of reading the saved plan */
  var s=debts.map(function(d){
    var b=Math.max(0,num(d.balance,0)),a=Math.max(0,num(d.apr,0)),mn=num(d.min,null);if(mn!==null&&mn<=0)mn=null;
    var pr=o.noPromo?null:(meta?(meta.promo&&meta.promo[d.id])||null:v38PromoInfo(d.id));
    var li=!protect?null:(meta?(meta.lim&&meta.lim[d.id]?{L:meta.lim[d.id]}:null):v38LimInfo(d.id));
    return {id:d.id,apr0:a,apr:a,min:mn,bal:b,interest:0,payoff:b<=0.005?0:null,done:b<=0.005,pm:0,im:0,due:0,pr:pr,li:li,ex:[]};
  });
  s.forEach(function(x){if(x.done)x.bal=0;});
  var rows=[],TI=0,m=0,targets=[null],pri1=[],amt1={},extra1=0,fix={},far={},urgent={};
  function snap(mm,paid,intr){var bal={},pays={},ints={},t=0;s.forEach(function(x){bal[x.id]=x.bal;pays[x.id]=x.pm;ints[x.id]=x.im;t+=x.bal;});return {m:mm,paid:paid,interest:intr,total:t,bal:bal,pays:pays,ints:ints};}
  if(!o.noRows)rows.push(snap(0,0,0));
  var active=s.filter(function(x){return !x.done;}).length;
  while(active>0&&m<MAX_MONTHS){
    m++;
    var mi=0,sumDue=0,paid=0;
    s.forEach(function(x){x.pm=0;x.im=0;x.due=0;if(x.done)return;
      x.apr=(x.pr&&m>x.pr.n&&x.pr.after!=null)?x.pr.after:x.apr0;   /* after the promo's last payment: the rate after the promo */
      x.im=x.bal*x.apr/1200;x.bal+=x.im;x.interest+=x.im;mi+=x.im;x.due=minDue(x,x.bal,x.im);sumDue+=x.due;});
    TI+=mi;
    var tot=pay!=null?Math.max(pay,sumDue):sumDue;
    s.forEach(function(x){if(x.done)return;x.bal-=x.due;x.pm+=x.due;paid+=x.due;});
    var extra=tot-sumDue;if(m===1)extra1=Math.max(0,extra);
    var plan=v38Plan(s.filter(function(x){return !x.done&&x.bal>0.005;}),m,Math.max(0,extra),st,protect),first=null;
    plan.forEach(function(p){
      if(m===1){if(p.why==='util')fix[p.x.id]=p.need;if(p.why==='far')far[p.x.id]=1;if(p.urgent)urgent[p.x.id]=1;
        if(p.why!=='far'&&!pri1.some(function(q){return q.id===p.x.id;}))pri1.push({id:p.x.id,why:p.why});}
      if(extra<=1e-9||p.amt===0)return;
      var a=Math.min(extra,p.amt==null?p.x.bal:p.amt,p.x.bal);
      if(a>1e-9){p.x.bal-=a;p.x.pm+=a;extra-=a;paid+=a;p.x.ex[m]=1;if(!first)first=p.x.id;if(m===1)amt1[p.x.id]=(amt1[p.x.id]||0)+a;}
    });
    targets[m]=first;
    s.forEach(function(x){if(!x.done&&x.bal<0.005){x.bal=0;x.done=true;x.payoff=m;active--;}});
    if(!o.noRows)rows.push(snap(m,paid,mi));
    var tt=0;s.forEach(function(x){tt+=x.bal;});if(tt>1e12)break;
  }
  var per={},ex={};s.forEach(function(x){per[x.id]={payoff:x.payoff,interest:x.interest,never:!x.done};ex[x.id]=x.ex;});
  /* rank: who gets the extra first this month, then the rest in the month-1 priority order */
  var rank=[];if(targets[1])rank.push(targets[1]);pri1.forEach(function(q){if(rank.indexOf(q.id)<0)rank.push(q.id);});
  var why={};pri1.forEach(function(q){if(q.why&&why[q.id]==null)why[q.id]=q.why;});
  var res={months:m,totalInterest:TI,rows:rows,per:per,never:active>0};
  /* v38 is not enumerable: the result stays row-for-row the engine's shape (JSON/equality checks see only the engine's keys) */
  Object.defineProperty(res,'v38',{value:{st:st,protect:protect,rank:rank,why:why,targets:targets,ex:ex,amt1:amt1,extra1:extra1,fix:fix,far:far,urgent:urgent,payment:pay},enumerable:false});
  return res;
}
simulate=function(debts,o){return v38Sim(debts,o);};

/* the current plan's order, read by every screen */
function v38Cur(){return (C&&C.cur&&C.cur.sim&&C.cur.sim.v38)||null;}
function v38Rank(){var v=v38Cur();return v?v.rank.filter(function(id){var d=debtById(id);return d&&d.balance>0.005&&!d.asBill;}):null;}
function v38Target(){var r=v38Rank();return r&&r.length?r[0]:null;}
var _compute38=compute;
compute=function(){var r=_compute38.apply(this,arguments);C.v38=v38Cur();return r;};

/* the old spread-evenly pace is gone everywhere */
v3SpreadN=function(){return 0;};

var _nextUp38=nextUp;
nextUp=function(excludeId){
  var r=v38Rank();if(!r)return _nextUp38(excludeId);
  for(var i=0;i<r.length;i++){var d=debtById(r[i]);if(d&&d.id!==excludeId&&d.balance>0.005&&(d.kind==='card'||d.kind==='car'))return {id:d.id,name:d.name,apr:d.apr||0,bal:d.balance};}
  return _nextUp38(excludeId);
};
function v38SortBy(list,idOf){
  var r=v38Rank();if(!r)return list;var ix={};r.forEach(function(id,i){ix[id]=i;});
  return list.map(function(x,i){return {x:x,i:i};}).sort(function(a,b){var ia=ix[idOf(a.x)],ib=ix[idOf(b.x)];ia=ia==null?1e6+a.i:ia;ib=ib==null?1e6+b.i:ib;return ia-ib;}).map(function(o){return o.x;});
}
var _orderDebts38=orderDebts;
orderDebts=function(list,st){var a=_orderDebts38(list,st);if(V38_IN_ENGINE)return a;if(st&&v38St(st)!==v38St(data.settings.strategy))return a;return v38SortBy(a,function(x){return x.id;});};
var _pdOrder38=pdOrder;
pdOrder=function(debts,st){var a=_pdOrder38(debts,st);if(st&&v38St(st)!==v38St(data.settings.strategy))return a;return v38SortBy(a,function(x){return x.id;});};

/* payday: a utilization fix gets just enough to go under 30% (in cents); the rest of this check's extra goes on down the order */
var _pdCalc38=pdCalc;
pdCalc=function(inp){
  var r=_pdCalc38(inp),v=v38Cur();if(!v||!r||!r.extras||!r.extras.length)return r;
  var fx=r.extras.filter(function(e){return !e.done&&v.fix[e.id]!=null;});if(!fx.length)return r;
  var byId={};(inp.debts||[]).forEach(function(d){byId[d.id]=d;});
  var spare=0;
  fx.forEach(function(e){var d=byId[e.id],L=limOf(debtById(e.id));if(!d||!L)return;
    var need=Math.max(0,Math.round(d.bal)-Math.round(d.minHere||0)-(Math.round(L*30)-1));   /* cents: 1 cent under 30% */
    if(e.amt>need){spare+=e.amt-need;e.amt=need;e.fix=1;}});
  r.extras=r.extras.filter(function(e){return e.amt>0;});
  if(spare>0){
    (r.order||[]).forEach(function(id){if(spare<=0)return;var d=byId[id];if(!d)return;var x=r.extras.filter(function(e){return e.id===id;})[0];
      if(x&&x.fix)return;if(inp.extraDone&&inp.extraDone[id]!=null)return;
      var room=Math.max(0,Math.round(d.bal)-Math.round(d.minHere||0)-(x?x.amt:0)),a=Math.min(room,spare);
      if(a>0){if(x)x.amt+=a;else r.extras.push({id:id,amt:a});spare-=a;}});
    r.extras.sort(function(a,b){return r.order.indexOf(a.id)-r.order.indexOf(b.id);});
  }
  var used=0;r.extras.forEach(function(e){used+=e.amt;});r.free+=r.extra-used;r.extra=used;
  return r;
};

/* ---------- words ---------- */
var V38_ORDER={avalanche:'Highest rate first',snowball:'Smallest balance first'};
function v38MY(d){return d?d.toLocaleDateString('en-US',{month:'short',year:'numeric'}):'';}
function v38Why(id){var v=v38Cur();return v&&v.why?v.why[id]||null:null;}
function v38UtilChip(d){
  var li=v38LimInfo(d.id);if(!li)return '';var v=v38Cur(),u=100*Math.max(0,d.balance)/li.L;
  if(v&&v.fix[d.id]!=null){var after=100*Math.max(0,d.balance-(v.fix[d.id]||0)-v3Min(d))/li.L;
    return '<span class="chip ok">Protect my credit score: bring under 30% before '+(li.close?esc(dShort(li.close)):'its statement date')+'</span><span class="chip info">'+upct(u)+'% used now, '+upct(Math.min(after,29.99))+'% after this payday</span>';}
  if(u>=30-1e-9)return '<span class="chip info">'+upct(u)+'% of limit used · too far to fix this payday, stepped down by the credit order</span>';
  return '<span class="chip info">'+upct(u)+'% of limit used</span>';
}
function v38PromoChip(d){var p=v38PromoInfo(d.id);return p?'<span class="chip est">Promo ends '+esc(v38MY(p.end))+', pay off first to skip back-interest</span>':'';}
var _pdWhy38=pdWhy;
pdWhy=function(id){
  var w=v38Why(id),d=debtById(id),st=v38St(data.settings.strategy);
  if(w==='promo'){var p=v38PromoInfo(id);return 'Promo ends '+(p?v38MY(p.end):'soon')+', pay off first to skip back-interest.';}
  if(w==='util'){var li=v38LimInfo(id);return 'Bring under 30% before '+(li&&li.close?dShort(li.close):'its statement date')+'. Then back to '+V38_ORDER[st].toLowerCase()+'.';}
  return _pdWhy38(id);
};
var _creditWhy38=creditWhy;
creditWhy=function(id,mode){
  if(mode==='windfall')return _creditWhy38(id,mode);
  var w=v38Why(id);
  if(w==='promo'){var p=v38PromoInfo(id);return 'its 0% promo ends '+(p?v38MY(p.end):'soon')+' and minimums won’t clear it in time';}
  if(w==='util'){var li=v38LimInfo(id);return 'Protect my credit score brings it under 30% before '+(li&&li.close?dShort(li.close):'its statement date')+', this payday only';}
  if(w==='credit')return _creditWhy38(id,mode);   /* the engine's 90/50/30 credit order (V3.7 text) */
  return '';
};
var _whyOrder38=whyOrderText;
whyOrderText=function(){
  var nu=nextUp(null);if(!nu||!hasPlan())return '';var w=v38Why(nu.id),nm=shortName(nu.id);
  if(w==='promo'||w==='util'||w==='credit')return 'Why this order: every real minimum is paid first, then extra goes to '+nm+': '+creditWhy(nu.id)+'.';
  return _whyOrder38();
};

/* ---------- Plan tab: the order, each debt's payoff month, and the rollovers (V3.8 demo look and copy) ---------- */
function v38MonthLabel(k,id){var ctx=C.ctx;if(!ctx)return '';var d=id?debtById(id):null;return v38MY(d?dueDate(ctx,Math.max(1,k),d.dueDay):ctx.ms(Math.max(0,k-1)));}
function v38PoLabel(id){var p=C.df&&C.df.per&&C.df.per[id];return p&&p.date?v38MY(p.date):'';}
function v38Runs(arr,n){var out=[],s=null;for(var i=1;i<=n;i++){if(arr[i]){if(s==null)s=i;}else if(s!=null){out.push([s,i-1]);s=null;}}if(s!=null)out.push([s,n]);return out;}
function v38PlanHtml(){
  var c=C.cur,v=v38Cur();if(!c||!v||c.never||c.invalid||!c.sim)return '';
  var sim=c.sim,ids=v38Rank()||[];if(!ids.length)return '';
  var st=v.st,N=0;ids.forEach(function(id){var p=sim.per[id];if(p&&p.payoff>N)N=p.payoff;});if(!(N>0))return '';
  var t0=v.targets[1]||ids[0],ord=V38_ORDER[st],w0=v.why[ids[0]];
  var note='Order: '+ord+(w0==='promo'?' (the promo card goes first)':w0==='util'?' ('+shortName(ids[0])+' first for this payday only)':w0==='credit'?' ('+shortName(ids[0])+' first, Protect my credit score)':'')+'.';
  var h='<div class="card v38" id="v38Order"><div class="hd"><h2 id="h-v38o">Your payoff order</h2><span class="chip ok" id="v38Same">Same everywhere</span></div>'+
    '<p class="note" style="margin-top:6px" id="v38ONote">'+esc(note)+'</p><ol class="debts" id="v38List" aria-labelledby="h-v38o">';
  ids.forEach(function(id,idx){
    var d=debtById(id),p=sim.per[id]||{},isT=id===t0,ex=v.ex[id]||[],a1=v.amt1[id]||0,role;
    if(a1>0.5)role='gets '+minWord(d)+' + '+money0(a1)+' extra now';
    else{var fe=-1;for(var k=1;k<ex.length;k++){if(ex[k]){fe=k;break;}}
      var prev=fe>1?v.targets[fe-1]:null,pp=prev?sim.per[prev]:null;
      if(fe>1&&prev&&prev!==id&&pp&&pp.payoff===fe-1){var fr=sim.rows[fe-1]?sim.rows[fe-1].pays[prev]||0:0;role=minWord(d)+' now · then '+shortName(prev)+'’s '+money0(fr)+' rolls in after '+v38PoLabel(prev);}
      else if(fe>1)role=minWord(d)+' now · gets the extra from '+v38MonthLabel(fe,id);
      else role=minWord(d)+' now';}
    var chips=v38PromoChip(d)+(v.protect&&d.kind==='card'?v38UtilChip(d):'');
    var L=limOf(d),meta=(d.apr!=null?(+d.apr).toFixed(1).replace(/\.0$/,'.0')+'% · ':'')+money0(d.balance)+(L&&v.protect?' of '+money0(L):'')+' · '+(d.kind==='car'?'payment ':'min ')+money0(v3Min(d));
    h+='<li class="dr'+(isT?' target':'')+'" data-id="'+esc(id)+'"'+(isT?' aria-current="true"':'')+'><div class="rk" aria-hidden="true">'+(idx+1)+'</div><div><div class="dn"><span class="sr">'+(idx+1)+'. </span>'+esc(shortName(id))+(isT?' <span class="chip ok" style="margin-left:4px">Target now</span>':'')+'</div>'+
      '<div class="dm">'+esc(meta)+'</div><div class="role">'+(isT?'↳ ':'')+esc(role)+'</div>'+(chips?'<div class="chips">'+chips+'</div>':'')+'</div>'+
      '<div class="po"><div class="l">Paid off</div><div class="n">'+esc(v38PoLabel(id))+'</div><div class="s">'+(p.payoff||0)+' mo</div></div></li>';
  });
  h+='</ol></div>';
  /* timeline */
  var tl='',tx=[];
  ids.forEach(function(id,idx){
    var p=sim.per[id]||{},po=p.payoff||0,ex=v.ex[id]||[],rr=v38Runs(ex,po);
    var segs=rr.map(function(x){return '<span class="ex" style="left:'+((x[0]-1)/N*100).toFixed(2)+'%;width:'+((x[1]-x[0]+1)/N*100).toFixed(2)+'%"></span>';}).join('');
    var nxt=v.targets[po+1],cap;
    var freed=sim.rows[po]?(sim.rows[Math.max(1,po-1)].pays[id]||0):0;
    if(nxt&&nxt!==id)cap='Paid off '+v38PoLabel(id)+' → its '+money0(freed)+' a month moves to '+shortName(nxt);
    else cap='Paid off '+v38PoLabel(id)+(po===N?' · last one, debt-free':'');
    var exTxt=rr.length?rr.map(function(x){return v38MonthLabel(x[0],id)+(x[1]>x[0]?' to '+v38MonthLabel(x[1],id):'');}).join(', '):'none';
    tx.push(shortName(id)+': extra '+exTxt+', paid off '+v38PoLabel(id)+'.');
    tl+='<div><div class="tlh"><span class="nm">'+(idx+1)+'. '+esc(shortName(id))+'</span><span class="mo">'+esc(v38PoLabel(id))+'</span></div>'+
      '<div class="track" role="img" aria-label="'+esc(shortName(id)+': gets the extra '+exTxt+'. Paid off '+v38PoLabel(id))+'"><span class="min" style="width:'+(po/N*100).toFixed(2)+'%"></span>'+segs+'</div><div class="tlc">'+esc(cap)+'</div></div>';
  });
  h+='<div class="card v38" id="v38Tl"><h2 id="h-v38t">Payoffs, one at a time</h2><p class="note" style="margin-top:6px">Each bar runs until that debt is paid off. The bright part is when it gets the extra and the payments rolled in from debts already paid.</p>'+
    '<div class="tl" id="v38Bars">'+tl+'</div><div class="axis" aria-hidden="true"><span>'+esc(v38MonthLabel(1))+'</span><span>'+esc(v38MonthLabel(Math.max(1,Math.round(N/2))))+'</span><span>'+esc(v38MonthLabel(N))+'</span></div>'+
    '<div class="legend" aria-hidden="true"><span><i class="lg-min"></i>Minimum only</span><span><i class="lg-ex"></i>Gets the extra</span></div><p class="sr" id="v38TlText">'+esc(tx.join(' '))+'</p></div>';
  return h;
}
function v38LastPayoff(){
  var v=v38Cur(),c=C.cur;if(!v||!c||!c.sim||c.never)return null;var best=null;
  (v38Rank()||[]).forEach(function(id){var p=c.sim.per[id];if(p&&p.payoff!=null&&(!best||p.payoff>best.k))best={id:id,k:p.payoff};});return best;
}
var _renderV3Plan38=renderV3Plan;
renderV3Plan=function(){
  _renderV3Plan38.apply(this,arguments);
  var box=$('v3Plan');['v38Order','v38Tl'].forEach(function(id){var e=$(id);if(e)e.remove();});
  if(!box||box.hidden)return;
  try{
    var st=v38St(data.settings.strategy),lb=$('v3sL');if(lb)lb.innerHTML='Order: <span id="v38OrdName">'+V38_ORDER[st]+'</span>';
    var sb=box.querySelector('#v3Strat [data-s="snowball"]');if(sb)sb.textContent='Smallest balance first';
    var seg=$('v3Strat');if(seg&&!$('v38ONote0')){var p0=document.createElement('p');p0.className='note';p0.id='v38ONote0';
      p0.textContent='Minimums on everything first. Every extra dollar goes to the '+(st==='snowball'?'smallest balance':'highest rate')+'. When a debt is paid off, its payment rolls to the next one.';seg.insertAdjacentElement('afterend',p0);}
    var lp=v38LastPayoff(),ps=box.querySelector('.psub');
    if(lp&&ps&&!$('v38Last')){var q=document.createElement('p');q.className='psub';q.id='v38Last';q.textContent=plural(lp.k,'month')+' from '+v38MonthLabel(1)+' · last payoff: '+shortName(lp.id);ps.insertAdjacentElement('afterend',q);}
    var sn=$('v3sNote');if(sn)sn.textContent=sn.textContent.replace(/Lowest balance first/g,'Smallest balance first').replace(/lowest balance first/g,'smallest balance first');
    var tg=box.querySelector('#crTog');if(tg){var sm=tg.parentNode.querySelector('small');if(sm)sm.textContent='On this payday, a card over 30% of its limit gets just enough to go under 30% before its statement date, if this payday can do it. A card it can’t fix is brought down step by step (90%, 50%, 30%). Then back to your usual order.';}
    ['crSwitch','crSpread'].forEach(function(id){var e=$(id);if(e)e.remove();});
    var h=v38PlanHtml();if(h)box.insertAdjacentHTML('afterend',h);
  }catch(e){if(window.console)console.error(e);}
};
document.addEventListener('click',function(e){var t=e.target&&e.target.closest?e.target.closest('#v3Strat [data-s]'):null;if(!t)return;
  var s=t.dataset.s;if(s===data.settings.strategy)return;e.stopImmediatePropagation();e.stopPropagation();data.settings.strategy=s;
  commit(s==='snowball'?'Order is smallest balance first':'Order is highest rate first');},true);

/* payday .pd-match is emitted by pdRow/pdRows in v36 (generate-once). Old string-splice wrapper removed. */

/* ---------- share: the toggle says due days still show; Replace my plan fills amounts from the link ---------- */
var _shOpen38=shOpen;
shOpen=function(){var r=_shOpen38.apply(this,arguments);var b=$('shHideA');if(b){var s=b.parentNode.querySelector('.sh-rt .muted');if(s)s.textContent='No $ amounts or interest rates, and no payoff dates that could give them away. Due days still show.';}return r;};
function v38FillRows(snap){
  var hide=!!(snap&&snap.hide&&snap.hide.a),rows=[];
  (snap.or||[]).forEach(function(r,i){if(!hide&&r.bal==null)return;rows.push({t:'or',i:i,label:r.n+' balance',c:hide?null:r.bal});});   /* with amounts on, a debt the plan has no balance for (e.g. a mortgage) has nothing to fill */
  (snap.it||[]).forEach(function(it,i){if(it.k==='m'||it.k==='f'||it.k==='b')rows.push({t:'it',i:i,label:it.k==='f'?it.n+' payment':it.n,c:hide||it.a==null?null:it.a});});
  return rows;
}
function v38Dol(c){if(c==null)return '';var v=Math.round(c)/100;return v%1?v.toFixed(2):String(v);}
var _shShowConfirm38=shShowConfirm;
shShowConfirm=function(){
  _shShowConfirm38.apply(this,arguments);
  try{var e=$('shConf'),rb=$('shReplace');if(!e||!rb||!SH_SNAP)return;
    var hide=!!(SH_SNAP.hide&&SH_SNAP.hide.a),rows=v38FillRows(SH_SNAP);if(!rows.length)return;
    var h='<div id="shFill"><p class="note">'+(hide?'Amounts were hidden on this link, so they start blank. Fill in what you owe.':'Amounts come from the shared plan. Check them, then replace.')+'</p><div class="blank-list v38" id="shFillList">'+
      rows.map(function(r,k){return '<div class="f"><label for="shF'+k+'">'+esc(r.label)+'</label><input id="shF'+k+'" type="text" inputmode="decimal" autocomplete="off" placeholder="Amount" data-ft="'+r.t+'" data-fi="'+r.i+'" value="'+esc(v38Dol(r.c))+'"></div>';}).join('')+'</div></div>';
    rb.insertAdjacentHTML('beforebegin',h);
  }catch(x){}
};
function v38ReadFill(snap){
  var c=JSON.parse(JSON.stringify(snap));
  document.querySelectorAll('#shFillList input[data-ft]').forEach(function(inp){
    var t=inp.dataset.ft,i=+inp.dataset.fi,raw=String(inp.value||'').replace(/[$,\s]/g,''),v=raw===''?null:Number(raw);
    var row=t==='or'?(c.or||[])[i]:(c.it||[])[i];if(!row)return;var key=t==='or'?'bal':'a';
    if(v==null||!isFinite(v)||v<0)delete row[key];else row[key]=Math.round(v*100);});
  return c;
}
var _shDoSave38=shDoSave;
shDoSave=function(force){
  if(force&&SH_SNAP&&$('shFillList')){var keep=SH_SNAP;SH_SNAP=v38ReadFill(keep);try{return _shDoSave38.call(this,true);}finally{SH_SNAP=keep;}}
  return _shDoSave38.apply(this,arguments);
};
/* a sketch debt without a minimum line gets the app's minimum rule (labeled an estimate), so every item has an amount */
var _shApply38=shApply;
shApply=function(snap){
  var r=_shApply38.apply(this,arguments);
  try{var ch=false;data.debts.forEach(function(d){if((d.kind==='card'||d.kind==='car')&&d.balance>0.005&&(d.min==null||!(d.min>0))){d.min=Math.ceil(minOf(d,d.balance));d.est=d.est||{};d.est.min=1;ch=true;}});
    if(ch){save();compute();renderAll();}}catch(e){}
  return r;
};

/* ---------- the rest of the app follows the same method ---------- */
/* Compare cards: every months pace is paid one debt at a time, so show month-1 payments (not level per-debt pays) */
var _cmpRow38=cmpRow;
cmpRow=function(def){
  var sc=C.sc&&C.sc[def[0]];if(!sc||!sc.level)return _cmpRow38(def);
  var l0=sc.level,b0=sc.bound;sc.level=false;sc.bound=[];
  try{return _cmpRow38(def);}finally{sc.level=l0;sc.bound=b0;}
};
var _planNote38=planNote;
planNote=function(c){
  if(!c||c.invalid||!c.def||c.def.kind==='min')return _planNote38(c);
  return 'Pays '+money0(Math.ceil(c.payment))+' a month one debt at a time, '+V38_ORDER[v38St(data.settings.strategy)].toLowerCase()+', and rolls freed-up payments forward.'+
    (creditOn()?' Protect my credit score can bring a card under 30% first: this payday if it can, otherwise step by step.':'');
};
/* "Rough month": a months pace is a monthly total paid one debt at a time, like any other */
var _roughCalc38=roughCalc;
roughCalc=function(kind,amt){var c=C.cur;if(!c||!c.level)return _roughCalc38.apply(this,arguments);var l0=c.level;c.level=false;try{return _roughCalc38.apply(this,arguments);}finally{c.level=l0;}};
/* "One thing to know": +$100 a month on the same method */
var _insightData38=insightData;
insightData=function(){var c=C.cur;if(!c||!c.level||c.never)return _insightData38();
  var s2=simulate(C.inp,{payment:c.payment+100,strategy:data.settings.strategy});var o=nextUp(null);
  return {months:c.months-s2.months,saved:c.interest-s2.totalInterest,first:o?o.name.split(' (')[0]:null,apr:o?o.apr:0};};
/* "Got extra this month?" with Protect on: the same two exceptions (promo that minimums won't clear; a card the lump can bring
   under 30%), then the plan's order */
windfallAlloc=function(inp,x,st){
  var act=inp.filter(function(d){return d.balance>0.005;}).map(function(d){
    var dd=debtById(d.id);return {id:d.id,bal:d.balance,apr:d.apr||0,due:dd?v3Min(dd):minDue({min:d.min},d.balance+d.balance*(d.apr||0)/1200,d.balance*(d.apr||0)/1200),pm:0,why:null,line:null};});
  var left=Math.max(0,x),paid=0,ord=[];
  function pay(a,amt,why,linePct,limVal){
    var p=Math.min(left,amt,a.bal);if(!(p>0.004))return;p=Math.min(left,a.bal,Math.round(p*100)/100);if(!(p>0.004))return;
    a.bal=Math.max(0,Math.round((a.bal-p)*100)/100);a.pm=Math.round((a.pm+p)*100)/100;left=Math.max(0,Math.round((left-p)*100)/100);paid=Math.round((paid+p)*100)/100;
    if(!a.why)a.why=why;if(why==='util'&&linePct&&limVal&&a.bal<(linePct/100)*limVal-1e-9)a.line=linePct;if(ord.indexOf(a.id)<0)ord.push(a.id);}
  act.map(function(a){return {a:a,p:v38PromoInfo(a.id)};}).filter(function(o){return o.p&&o.a.due*o.p.n<o.a.bal-1e-9;})
    .sort(function(a,b){return a.p.n-b.p.n;}).forEach(function(o){if(left>0.004)pay(o.a,Math.ceil((o.a.bal-o.a.due*o.p.n)*100-1e-9)/100,'promo',null,0);});
  if(v38ProtectOn())v38Base(act.filter(function(a){var L=limOf(debtById(a.id));return L&&a.bal>=0.3*L-1e-9;}),v38St(st)).forEach(function(a){
    var L=limOf(debtById(a.id)),need=Math.ceil((a.bal-(0.3*L-0.01))*100-1e-9)/100;if(need<=left+1e-9){pay(a,need,'util',30,L);a.fixed=true;}});
  /* then the engine's credit order (V3.7): cards still at or over 90% / 50% / 30% are brought just under each line, fewest dollars first */
  if(v38ProtectOn())[0.9,0.5,0.3].forEach(function(Ln){
    act.filter(function(a){var L=limOf(debtById(a.id));return L>0&&a.bal>=Ln*L-1e-9;})
      .map(function(a){var L=limOf(debtById(a.id));return {a:a,L:L,need:a.bal-(Ln*L-0.01)};})
      .sort(function(p,q){return Math.abs(p.need-q.need)>1e-6?p.need-q.need:q.a.apr-p.a.apr;})
      .forEach(function(c){if(left>0.004)pay(c.a,Math.ceil(c.need*100-1e-9)/100,'util',Math.round(Ln*100),c.L);});
  });
  /* exceptions are handled above, so the rest follows the base order (highest rate / smallest balance first) */
  v38Base(act.filter(function(a){return a.bal>0.005;}),v38St(st)).forEach(function(a){if(left>0.004)pay(a,a.bal,'norm',null,0);});
  var byId={};act.forEach(function(a){byId[a.id]=a;});var hits=[];
  ord.forEach(function(id){var a=byId[id],d=inp.filter(function(q){return q.id===id;})[0];if(d)d.balance=a.bal;hits.push({id:id,amt:a.pm,paid:a.bal<0.005,apr:a.apr,why:a.why,line:a.line,fixed:a.fixed});});
  return {hits:hits,left:left,paid:paid};
};
var _creditWhyW38=creditWhy;
creditWhy=function(id,mode){
  if(mode!=='windfall')return _creditWhyW38(id,mode);
  var d=debtById(id),p=v38PromoInfo(id),L=limOf(d);if(!d)return '';
  if(p&&v3Min(d)*p.n<d.balance-1e-9)return 'its 0% promo ends '+v38MY(p.end)+' and minimums won’t clear it in time';
  return _creditWhyW38(id,mode);   /* the V3.7 text: "it's at N% of its limit, and Protect my credit score brings that down first" */
};
var _windfallWhy38=windfallWhy;
windfallWhy=function(h){
  if(h.why==='util'&&h.fixed){var d=debtById(h.id),L=d?limOf(d):0,li=v38LimInfo(h.id);
    if(L)return 'it’s at '+upct(100*(d.balance)/L)+'% of its limit, and this brings it under 30% before '+(li&&li.close?dShort(li.close):'its statement date');}
  return _windfallWhy38(h);
};
/* V3.8 fluid desktop: the sidebar / right-column layout now starts at 1024px (desktop.js keys it to a 1100px query); same code path, wider range */
if(window.matchMedia){DESK.mq3=window.matchMedia('(min-width:1024px)');if(DESK.mq3.addEventListener)DESK.mq3.addEventListener('change',deskResize);}
