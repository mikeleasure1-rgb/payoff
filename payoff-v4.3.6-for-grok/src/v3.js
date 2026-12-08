/* ===================== V3: one calm design, one debt form, honest guesses =====================
   Loaded after every V2 file, so the function declarations below replace the older ones of the same name.
   engine.js, app.js and tax-withholding.js are untouched; data still lives in payoffShare.v1.
   UI-only extras (which kind of loan, deferred interest, payments left, ...) live in payoffShare.v3ui, keyed by debt id. */
var V3UI_KEY='payoffShare.v3ui';
function v3Blank(){return {d:{},guessSeen:0};}

var V3=v3Blank();   /* V3.1 fix: loaded just after V3T below. In V3 this ran before V3T existed, v3Clean threw, and every reload started from blank UI data */

function v3Meta(id){return V3.d[id]||{};}

/* ---------- debt types: what the user picks -> what the engine already knows ---------- */
var V3T={
  card:{lab:'Card',name:'Credit card',kind:'card',tag:''},
  auto:{lab:'Car',name:'Car loan',kind:'car',tag:'',rate:7.5},
  student:{lab:'Student',name:'Student loan',kind:'car',tag:'',rate:6},
  promo:{lab:'0% promo card',name:'0% promo card',kind:'card',tag:'promo'},
  personal:{lab:'Personal loan',name:'Personal loan',kind:'car',tag:'',rate:12},
  pay4:{lab:'Pay-in-4 or payment plan',name:'Payment plan',kind:'car',tag:'pay4'},
  medical:{lab:'Medical or collections',name:'Medical bill',kind:'card',tag:'zero'},
  other:{lab:'Other loan',name:'Loan',kind:'car',tag:'',rate:10},
  mort:{lab:'Mortgage (fixed bill)',name:'Mortgage',kind:'mortgage',tag:''},
  fixed:{lab:'Other fixed loan',name:'Fixed loan',kind:'loan',tag:''}
};
V3=(function(){try{return v3Clean(JSON.parse(localStorage.getItem(V3UI_KEY)||'null'));}catch(e){return v3Blank();}})();
var V3_SHORT={promo:'0% promo',personal:'Personal',pay4:'Pay-in-4',medical:'Medical',other:'Other',mort:'Mortgage',fixed:'Fixed'};
var V3_MAIN=['card','auto','student'],V3_MORE=['promo','personal','pay4','medical','other'];
var CARD_APR_GUESS=24.99;
function isLoanT(t){return t==='auto'||t==='student'||t==='personal'||t==='other';}
function v3Type(d){
  if(!d)return 'card';var m=v3Meta(d.id);
  if(d.kind==='mortgage')return 'mort';if(d.kind==='loan')return 'fixed';
  if(m.t&&V3T[m.t]&&V3T[m.t].kind===d.kind&&(V3T[m.t].tag||'')===(d.tag||''))return m.t;
  if(d.kind==='card')return d.tag==='promo'?'promo':(d.tag==='zero'?'medical':'card');
  if(d.tag==='pay4')return 'pay4';
  var n=String(d.name||'');
  if(/student/i.test(n))return 'student';if(/personal/i.test(n))return 'personal';if(/car|auto|truck|vehicle|civic|honda|toyota|ford/i.test(n))return 'auto';
  return m.t&&isLoanT(m.t)?m.t:'other';
}
/* monthly rate that makes balance P paid off in n payments of M (bisection; plain amortization) */
function solveApr(P,M,n){
  if(!(P>0&&M>0&&n>=1))return null;
  if(M*n<=P+0.5)return 0;
  var f=function(r){return r<=0?P/n:P*r/(1-Math.pow(1+r,-n));};
  var lo=0,hi=0.08;if(f(hi)<M)return null;
  for(var i=0;i<80;i++){var mid=(lo+hi)/2;if(f(mid)<M)lo=mid;else hi=mid;}
  return Math.round(((lo+hi)/2)*1200*100)/100;
}
function payoffMonths(P,aprPct,M){
  var r=(aprPct||0)/1200;if(!(P>0))return 0;if(!(M>0))return null;
  if(r>0&&M<=P*r+0.004)return null;
  if(r===0)return Math.ceil(P/M-1e-9);
  return Math.ceil(-Math.log(1-r*P/M)/Math.log(1+r)-1e-9);
}
function yrsMo(n){if(n==null)return '';if(n<12)return plural(n,'month');var y=Math.floor(n/12),m=n%12;return plural(y,'year')+(m?' '+plural(m,'month'):'');}
var PPM={weekly:52/12,biweekly:26/12,monthly:1};
var PF_LAB={weekly:'every week',biweekly:'every 2 weeks',monthly:'every month'};

/* ---------- the one debt form (setup, Debts tab Add, Edit) ---------- */
var DF=null;
function dfChip(p){return p==='od'?'dk':'ek';}
function qf(id,label,why,val,o){
  o=o||{};
  return '<div class="f q" id="'+id+'-q"><div class="qlab"><label for="'+id+'" id="'+id+'-l">'+label+'</label>'+(o.ns?'<button type="button" class="ns" data-ns="'+id+'" aria-label="Not sure: '+esc(String(label).replace(/<[^>]+>/g,''))+'">Not sure</button>':'')+'</div>'+
    (why?'<div class="small muted hint why" id="'+id+'-h">'+why+'</div>':'')+
    '<div class="mi'+(o.suf?' hs':'')+(o.nopre?' np':'')+'">'+(o.nopre?'':'<span class="pre" aria-hidden="true">$</span>')+'<input id="'+id+'" type="'+(o.type||'text')+'" '+(o.type==='date'?'':'inputmode="'+(o.mode||'decimal')+'" ')+'autocomplete="off" placeholder="'+esc(o.ph||'')+'" value="'+esc(val==null?'':val)+'" aria-describedby="'+id+'-h '+id+'-n '+id+'-e"'+(o.type==='date'?'':' data-m="1"')+(o.est?' data-est="1"':'')+'>'+(o.suf?'<span class="suf" aria-hidden="true">'+o.suf+'</span>':'')+'</div>'+
    '<div class="estn small" id="'+id+'-n"'+(o.est?'':' hidden')+'>'+(o.est?esc(o.estTxt||'Our guess. Change it any time.'):'')+'</div><div class="err" id="'+id+'-e" role="alert"></div></div>';
}
function dfTypeRow(p,t,ctx,isNew){
  var nm=dfChip(p),inMore=V3_MORE.indexOf(t)>=0||t==='mort'||t==='fixed';
  var more=V3_MORE.concat(ctx==='sheet'&&isNew?['mort','fixed']:[]);
  return '<div class="lbl">Type</div><div class="seg4" role="group" aria-label="Kind of debt">'+V3_MAIN.map(function(k){return '<button type="button" class="chip-btn" data-chip="'+nm+'" data-val="'+k+'" aria-pressed="'+(k===t)+'">'+V3T[k].lab+'</button>';}).join('')+
    '<button type="button" class="chip-btn" id="'+p+'MoreBtn" data-dkmore="'+p+'" aria-expanded="'+(inMore)+'" aria-controls="'+p+'MoreBox" aria-pressed="'+inMore+'" data-short="'+(inMore?esc(V3_SHORT[t]||'More'):'More')+'"><span class="mlab">More</span> <span aria-hidden="true">▾</span></button></div>'+
    '<div class="chips sm more4" id="'+p+'MoreBox" role="group" aria-label="More kinds of debt"'+(inMore?'':' hidden')+'>'+more.map(function(k){return '<button type="button" class="chip-btn" data-chip="'+nm+'" data-val="'+k+'" aria-pressed="'+(k===t)+'">'+esc(V3T[k].lab)+'</button>';}).join('')+'</div><div class="err" id="ch-'+nm+'-e" role="alert"></div>';
}

function dfHtml(p,d,isNew,ctx){
  var t=DF.t,m=DF.m,fixedEdit=!isNew&&(t==='mort'||t==='fixed'),balReq=!(t==='mort'||t==='fixed'),hideBal=t==='pay4';
  var show=!isNew||DF.open||t==='pay4'||!balReq;
  var h='<div class="df" id="'+p+'Form" data-p="'+p+'">';
  h+='<div class="df-top"><div class="f nm"><label for="'+p+'Name">Name</label><input id="'+p+'Name" type="text" inputmode="text" autocomplete="off" maxlength="60" placeholder="'+esc(V3T[t].name)+'" value="'+esc(isNew&&!DF.named?'':d.name)+'" aria-describedby="'+p+'Name-e"><div class="err" id="'+p+'Name-e" role="alert"></div></div>';
  h+='<div class="f bal" id="'+p+'BalBox"'+(hideBal?' hidden':'')+'><label for="'+p+'Bal" id="'+p+'Bal-l">'+(balReq?'Balance':'Balance (optional)')+'</label><div class="mi"><span class="pre" aria-hidden="true">$</span><input id="'+p+'Bal" type="text" inputmode="decimal" autocomplete="off" enterkeyhint="next" placeholder="e.g. 2,500" value="'+esc(d.balance==null?'':d.balance)+'" aria-describedby="'+p+'Bal-e" data-m="1"></div><div class="err" id="'+p+'Bal-e" role="alert"></div></div></div>';
  h+=fixedEdit?'<p class="small muted">Fixed bill: paid every month, never sped up.</p>':dfTypeRow(p,t,ctx,isNew);
  h+='<div class="dfq" id="'+p+'Q"'+(show?'':' hidden')+'>'+dfQs(p,t,d,m,isNew,ctx)+'</div>';
  h+='<p class="dfprev small" id="'+p+'Prev" aria-live="polite"></p>';
  h+='<button type="button" class="lnk pastel" data-paste="'+p+'">Paste a statement to fill this in</button>';
  return h+'</div>';
}
function dfStart(p,d,isNew,ctx){
  var m=JSON.parse(JSON.stringify(v3Meta(d.id)));
  DF={p:p,d:d,isNew:isNew,ctx:ctx,t:isNew?(DF&&DF.p===p&&DF.keepT?DF.keepT:'card'):v3Type(d),m:m,open:!isNew,named:!isNew,touched:false};
}

function dfRestore(o){
  var p=DF.p;Object.keys(o).forEach(function(k){if(k==='est')return;var e=$(p+k);if(e&&o[k]!==undefined&&o[k]!=='')e.value=o[k];});
  Object.keys(o.est||{}).forEach(function(k){var e=$(p+k);if(e&&e.value)dfMarkEst(e,true,null);});
}
function dfRender(){
  var box=$(DF.p+'Form');if(!box)return;var keep=dfCapture();
  var tmp=document.createElement('div');tmp.innerHTML=dfHtml(DF.p,DF.d,DF.isNew,DF.ctx);box.replaceWith(tmp.firstChild);
  dfRestore(keep);dfLive();
}
function dfMarkEst(el,on,txt){
  var n=$(el.id+'-n');
  if(on){el.dataset.est='1';if(n){n.hidden=false;if(txt)n.textContent=txt;}}
  else{delete el.dataset.est;if(n){n.hidden=true;}}
}
function dfNum(id){var e=$(id);if(!e)return null;var p=parseMoney(String(e.value).replace(/^\s*\$\s*/,''),{});return p.ok?p.val:null;}
function dfEstimate(id){ /* the "Not sure" fill: returns [value,text] */
  var p=DF.p,t=DF.t,k=id.slice(p.length),bal=dfNum(p+'Bal')||0;
  if(k==='Apr'){
    if(t==='card')return [CARD_APR_GUESS,'A typical card rate, our guess. We list it under Check these numbers.'];
    var M=dfNum(p+'Min'),L=dfNum(p+'Left');
    if(isLoanT(t)&&bal>0&&M>0&&L>=1){var a=solveApr(bal,M,Math.round(L));if(a!==null){DF.aprHow='solved';return [a,'Worked out from your balance, payment and payments left. An estimate.'];}}
    DF.aprHow='typical';var rt=(V3T[t]&&V3T[t].rate)||10;return [rt,'A typical rate for a '+V3T[t].name.toLowerCase()+', our guess.'+(isLoanT(t)?' Add payments left and we can work it out instead.':'')];
  }
  if(k==='After')return [24,'A typical card rate, our guess.'];
  if(k==='Min'){
    var apr=dfNum(p+'Apr');if(apr===null)apr=t==='card'?CARD_APR_GUESS:(t==='promo'?0:((V3T[t]&&V3T[t].rate)||10));
    if(t==='card'||t==='promo')return [estMinFor('card',bal,t==='promo'?0:apr),'Our guess from your balance. Check your statement.'];
    return [estMinFor(t,bal,apr),'Our guess for a typical '+V3T[t].name.toLowerCase()+'. Check your statement.'];
  }
  if(k==='Due')return [1,'Our guess: the 1st. Fix it from your statement.'];
  return [null,''];
}
function dfLive(){
  if(!DF)return;var p=DF.p,t=DF.t,pv=$(p+'Prev'),bal=dfNum(p+'Bal'),q=$(p+'Q');
  if(q&&q.hidden&&bal>0){q.hidden=false;DF.open=true;}
  var chk=$(p+'Chk');
  if(chk){
    var M=dfNum(p+'Min'),A=dfNum(p+'Apr'),L=dfNum(p+'Left'),txt='';
    if(bal>0&&M>0&&A!==null&&L>=1&&!($(p+'Apr').dataset.est&&DF.aprHow==='solved')){
      var n=payoffMonths(bal,A,M);
      if(n===null)txt='At '+A+'% the payment doesn’t cover the interest. One of these numbers may be off.';
      else if(Math.abs(n-L)<=Math.max(2,Math.round(L*0.1)))txt='✓ These match: about '+plural(n,'payment')+' left.';
      else txt='With these numbers it takes about '+plural(n,'payment')+', not '+L+'. The rate is the usual suspect.';
    }
    chk.textContent=txt;
  }
  if(!pv)return;var s='';
  if(t==='pay4'){var L2=dfNum(p+'Left'),E=dfNum(p+'Min'),f=chipVal(p+'pf')||'biweekly';if(L2>=1&&E>0)s='That’s '+money0(L2*E)+' still owed, about '+money0(E*PPM[f])+' a month, done in '+plural(Math.round(L2),'payment')+'. No interest.';}
  else if(bal>0&&t!=='mort'&&t!=='fixed'){
    var apr=t==='promo'||t==='medical'?0:dfNum(p+'Apr'),m=dfNum(p+'Min');
    if(apr===null)apr=t==='card'?CARD_APR_GUESS:((V3T[t]&&V3T[t].rate)||10);
    if(m===null){m=t==='medical'?estMinFor('card',bal,0):dfEstimate(p+'Min')[0];}
    var intr=bal*apr/1200,n2=payoffMonths(bal,apr,m);
    s=(intr>=1?'Costs about '+money0(intr)+' a month in interest. ':(t==='promo'?'0% for now. ':'No interest. '))+(n2===null?'At '+money0(m)+' a month it never gets paid off, so your plan puts extra here.':'At '+money0(m)+' a month alone: paid off in about '+yrsMo(n2)+'. Your plan speeds that up.');
  }
  pv.textContent=s;
}
/* validate + build the debt; returns {d,m} or false */
function dfRead(){
  var p=DF.p,t=DF.t,T=V3T[t],d=JSON.parse(JSON.stringify(DF.d)),m={},ok=true,est=Object.assign({},d.est||{});
  var errs={};function bad(id,msg){errs[id]=msg;ok=false;}
  ['Name','Bal','Min','Apr','Due','Left','After','Lim','Promo','Next'].forEach(function(k){if($(p+k))setErr(p+k,'');});
  var nmEl=$(p+'Name'),name=nmEl?nmEl.value.trim().slice(0,60):'';
  var plan=T.kind==='card'||T.kind==='car';
  function num(k,o){var e=$(p+k);if(!e)return {ok:true,val:null};var r=parseMoney(String(e.value).replace(/^\s*\$\s*/,''),o||{});if(!r.ok)bad(p+k,r.err);return r;}
  function isEst(k){var e=$(p+k);return !!(e&&e.dataset.est);}
  var b={ok:true,val:null};
  if(t!=='pay4'){b=num('Bal',{required:plan});if(!b.ok&&String(b.err).indexOf('Type a number')===0)bad(p+'Bal','Add how much you owe to continue');}
  if(t==='pay4'){
    var L=num('Left',{required:true,whole:true,min:1,max:600,unit:'months'}),E=num('Min',{required:true});
    if(!L.ok&&String(L.err).indexOf('Type a number')===0)bad(p+'Left','Add how many payments are left');
    if(!E.ok&&String(E.err).indexOf('Type a number')===0)bad(p+'Min','Add the amount of one payment');
    else if(E.ok&&!(E.val>0))bad(p+'Min','Add the amount of one payment');
    var pf=chipVal(p+'pf')||'biweekly',nx=$(p+'Next')&&$(p+'Next').value?parseISO($(p+'Next').value):null;
    if(ok){d.balance=Math.round(L.val*E.val*100)/100;d.min=Math.round(E.val*PPM[pf]*100)/100;d.apr=0;est.apr=0;est.min=0;est.balance=0;
      m.left=L.val;m.each=E.val;m.pf=pf;if(nx){m.next=iso(nx);d.dueDay=nx.getDate();est.due=0;}else{if(DF.isNew||!d.dueDay)d.dueDay=1;est.due=DF.isNew?1:(est.due||0);}}
  }else{
    var a={ok:true,val:null},mn={ok:true,val:null},du={ok:true,val:null};
    if($(p+'Apr'))a=num('Apr',{max:99.99});
    if($(p+'Min'))mn=num('Min',{});
    du=num('Due',{min:1,max:31,whole:true,unit:'day'});
    if(t==='promo'){
      var pe=$(p+'Promo').value?parseISO($(p+'Promo').value):null;if(!pe)bad(p+'Promo','Pick the day the 0% ends to continue');
      var af=num('After',{max:99.99});
      if(ok){d.promoEnd=iso(pe);d.afterApr=af.val;d.apr=0;est.apr=0;}
      var df=chipVal(p+'def');if(df)m.def=df;
    }
    var li={ok:true,val:null};
    if(t==='card'||t==='promo'){   /* V3.1: credit limit required on cards and 0% promos; closing day optional */
      li=num('Lim',{});if(li.ok&&li.val!==null&&!(li.val>0))bad(p+'Lim','Type the credit limit, or tap Not sure to leave it blank.');if(li.ok&&!(li.val>0))li.val=null;   /* optional: blank = no limit, never guessed */
      var cl=num('Close',{min:1,max:31,whole:true,unit:'day'});if(cl.ok){if(cl.val)m.close=Math.round(cl.val);else delete m.close;}
    }
    if(t==='medical'){
      var mp=chipVal(p+'mp');if(!mp)bad('ch-'+p+'mp','Pick Yes or No');
      else if(mp==='yes'){m.plan=true;if(mn.ok&&!(mn.val>0))bad(p+'Min','Add the monthly amount, or pick No');}
      else{m.plan=false;mn={ok:true,val:null};}
      if(ok){d.apr=0;est.apr=0;}
    }
    if((t==='mort'||t==='fixed')&&mn.ok&&!(mn.val>0))bad(p+'Min','Add the monthly payment to continue');
    var L2=num('Left',{whole:true,min:1,max:600,unit:'months'});if(L2.ok&&L2.val)m.left=L2.val;
    if(ok){
      d.balance=b.val;
      if(t==='card'||isLoanT(t)){
        if(a.val===null||isEst('Apr')){var g=(a.val!==null&&isEst('Apr'))?a.val:dfEstimate(p+'Apr')[0];d.apr=g;est.apr=1;m.aprHow=t==='card'?'card':(DF.aprHow||'typical');}
        else{d.apr=a.val;est.apr=0;}
      }else if(t==='mort'||t==='fixed'){d.apr=a.val;est.apr=0;}
      if(t==='card'||t==='promo'||(t==='medical'&&!m.plan)){
        if(mn.val===null||!(mn.val>0)||isEst('Min')){d.min=null;est.min=1;}else{d.min=mn.val;est.min=0;}
      }else if(isLoanT(t)){
        if(mn.val===null||!(mn.val>0)||isEst('Min')){d.min=(mn.val>0&&isEst('Min'))?mn.val:estMinFor(t,d.balance,d.apr);est.min=1;}else{d.min=mn.val;est.min=0;}
      }else{d.min=mn.val;est.min=0;}
      if(du.val===null||isEst('Due')){if(DF.isNew||!d.dueDay)d.dueDay=1;est.due=1;if(du.val!==null)d.dueDay=Math.round(du.val);}
      else{d.dueDay=Math.round(du.val);est.due=0;}
      if(t==='card'||t==='promo')d.limit=li.val;else{d.limit=null;delete m.close;}
    }
  }
  if(!ok){Object.keys(errs).forEach(function(id){if(id.indexOf('ch-')===0){var e=$(id+'-e');if(e)e.textContent=errs[id];}else setErr(id,errs[id]);});
    var first=Object.keys(errs)[0],fe=first&&$(first.indexOf('ch-')===0?first+'-e':first);if(fe&&fe.scrollIntoView)fe.scrollIntoView({block:'center',behavior:REDUCED?'auto':'smooth'});return false;}
  if(!DF.isNew&&DF.d.balance!==d.balance)est.balance=0;
  d.kind=T.kind;d.tag=T.tag||'';if(t!=='promo'){delete d.promoEnd;delete d.afterApr;}
  d.name=name||v3AutoName(t,DF.isNew?null:d.id);d.est=est;
  if(d.balance!==null&&(d.start===null||d.start===undefined||d.start<d.balance))d.start=d.balance;
  m.t=t;return {d:d,m:m};
}
function v3AutoName(t,selfId){
  var base=V3T[t].name,n=0;data.debts.forEach(function(x){if(x.id!==selfId&&(x.name===base||x.name.indexOf(base+' ')===0))n++;});
  return n?base+' '+(n+1):base;
}
function v3Receipt(d){
  var t=v3Type(d),m=v3Meta(d.id),e=d.est||{},b=[];
  if(t==='pay4'&&m.left){b.push(plural(m.left,'payment')+' of '+fm(m.each)+' '+(PF_LAB[m.pf]||''));}
  else{
    if(d.balance!=null)b.push(money0(d.balance));
    if(t==='promo')b.push(promoLine(d)||'0%');
    else if(t==='medical')b.push('no interest');
    else if(d.apr!=null)b.push(d.apr+'%'+(e.apr?' (guess)':''));
    var mm=d.min!=null?d.min:(d.kind==='card'||d.kind==='car'?minOf(d,d.balance||0):null);
    if(mm!=null)b.push(money0(mm)+'/mo'+(d.kind==='card'?' min':'')+(e.min?' (guess)':''));
    if(d.dueDay)b.push(e.due?'due day not set':'due the '+ord(d.dueDay));   /* V4.3.1 (B7): a blank due day is never shown as a real "due the 1st" */
  }
  return b.join(' · ');
}
function dfWireKeys(){} /* all wiring is delegated below */
document.addEventListener('click',function(e){
  var t=e.target&&e.target.closest?e.target.closest('.df [data-chip],.df [data-dkmore],.df [data-ns]'):null;if(!t||!DF)return;
  var p=DF.p;
  if(t.dataset.dkmore!==undefined){e.stopPropagation();var bx=$(p+'MoreBox');bx.hidden=!bx.hidden;t.setAttribute('aria-expanded',String(!bx.hidden));var ml=t.querySelector('.mlab');if(ml)ml.textContent=bx.hidden?(t.dataset.short||'More'):'More';if(!bx.hidden){var f=bx.querySelector('[aria-pressed="true"]')||bx.querySelector('button');if(f)f.focus();}return;}
  if(t.dataset.ns){e.stopPropagation();var el=$(t.dataset.ns);if(!el)return;if(/Lim$/.test(t.dataset.ns)){el.value='';delete el.dataset.est;setErr(el.id,'');var nn=$(el.id+'-n');if(nn){nn.hidden=false;nn.textContent='Left blank. Add it any time from Debts to see how much of this card you’re using.';}DF.touched=true;dfLive();if(typeof updateBar==='function'&&OB&&typeof OB.step==='string')updateBar();return;}   /* V3.1: Not sure on the limit leaves it blank, never a guess */
  var r=dfEstimate(t.dataset.ns);if(r[0]===null)return;el.value=String(r[0]);dfMarkEst(el,true,r[1]);setErr(el.id,'');DF.touched=true;dfLive();if(typeof updateBar==='function'&&OB&&typeof OB.step==='string')updateBar();return;}
  var nm=t.dataset.chip,v=t.dataset.val;
  if(nm===dfChip(p)){e.stopPropagation();if(!V3T[v])return;DF.t=v;DF.keepT=v;var er=$('ch-'+nm+'-e');if(er)er.textContent='';
    var nmEl=$(p+'Name');if(nmEl&&!nmEl.value)nmEl.placeholder=V3T[v].name;dfRender();var b2=document.querySelector('[data-chip="'+nm+'"][data-val="'+v+'"]');if(b2&&b2.offsetParent)b2.focus({preventScroll:true});else{var mb=$(p+'MoreBtn');if(mb)mb.focus({preventScroll:true});}
    if(OB&&typeof OB.step==='string')updateBar();return;}
  if(nm===p+'def'||nm===p+'pf'||nm===p+'mp'){e.stopPropagation();setChip(nm,v);var er2=$('ch-'+nm+'-e');if(er2)er2.textContent='';
    if(nm===p+'mp'){$(p+'MpBox').hidden=v!=='yes';$(p+'MpNo').hidden=v!=='no';if(v==='yes'){var mi=$(p+'Min');if(mi)mi.focus();}}
    dfLive();if(OB&&typeof OB.step==='string')updateBar();return;}
},true);
document.addEventListener('input',function(e){
  var el=e.target;if(!DF||!el||!el.closest||!el.closest('.df'))return;
  if(el.dataset.est&&e.isTrusted!==false&&!el._v3set)dfMarkEst(el,false);
  if(el.id===DF.p+'Name')DF.named=true;DF.touched=true;dfLive();
},true);

/* ---------- setup: the debts step ---------- */
function debtLine(d){
  return '<li class="drow"><button type="button" class="drow-b" data-dedit="'+esc(d.id)+'" aria-label="Edit '+esc(d.name)+'"><span class="drow-t"><b>'+esc(d.name)+'</b><span class="small muted">'+esc(v3Receipt(d))+'</span></span>'+icon('chev')+'</button><button class="icbtn" type="button" data-drm="'+esc(d.id)+'" aria-label="Remove '+esc(d.name)+'">'+icon('x')+'</button></li>';
}
function debtMode(){return (userDebts().length===0||OB.dAdd)?'form':'list';}
function debtsBody(){
  var h='<div id="uBox" aria-live="polite"></div>';
  if(debtMode()==='list'){
    var last=OB.lastSaved&&debtById(OB.lastSaved);
    if(last)h+='<div class="rcpt" id="dRcpt" role="status"><span class="rc-ic" aria-hidden="true">'+icon('check')+'</span><div class="rc-t"><b>Saved '+esc(last.name)+'</b><span class="small">'+esc(v3Receipt(last))+'</span></div><button type="button" class="lnk" data-dedit="'+esc(last.id)+'">Edit</button></div>';
    h+='<ul class="dlist" aria-label="Debts added">'+userDebts().map(debtLine).join('')+'</ul>';
    h+='<div class="dacts"><button class="btn" type="button" data-dadd="1">'+icon('plus')+'Add another debt</button><button type="button" class="lnk" data-dpaste="1">Paste a statement</button></div>';
    return h;
  }
  if(!OB.nd){
    if(OB.editId&&debtById(OB.editId)){OB.nd=JSON.parse(JSON.stringify(debtById(OB.editId)));dfStart('od',OB.nd,false,'setup');}
    else{OB.editId=null;OB.nd=newDebtObj();dfStart('od',OB.nd,true,'setup');}
  }
  h+=dfHtml('od',OB.nd,DF.isNew,'setup');
  if(userDebts().length)h+='<button class="lnk" type="button" data-dcancel="1">Never mind, back to my list</button>';
  return h;
}
function saveDebtForm(){
  if(!DF||DF.p!=='od')return false;var r=dfRead();if(!r)return false;
  var d=r.d;delete d._prev;
  if(OB.editId){var ix=-1;data.debts.forEach(function(x,i){if(x.id===OB.editId)ix=i;});if(ix>=0)data.debts[ix]=d;else data.debts.push(d);}
  else data.debts.push(d);
  V3.d[d.id]=v3Clean({d:{x:r.m}}).d.x||{};v3Save();
  OB.lastSaved=d.id;OB.nd=null;OB.dAdd=false;OB.editId=null;DF=null;save();return true;
}
STEP.debts.t=function(){return debtMode()==='form'?(OB.editId?'Edit this debt':(userDebts().length?'Add another debt':'What do you owe?')):'Your debts';};
STEP.debts.s=function(){return debtMode()==='form'?'Start with the name and balance. Not sure of a number? Tap Not sure and we’ll fill in a guess you can check later.':'Tap one to change it. Add every card or loan you want to pay off. A mortgage belongs under Bills.';};
function nextLabel(){
  var id=OB.step,seq=curSeq(),last=stepIndex()===seq.length-1;
  if(id==='review')return 'Looks right, start';
  if(id==='debts')return debtMode()==='form'?(OB.editId?'Save changes':'Save debt'):'I’m done with debts';
  if(id==='billsAsk')return 'Next';
  if(OB.mode==='sheet')return last?'Save':'Next';
  return 'Next';
}
document.addEventListener('click',function(e){
  var t=e.target&&e.target.closest?e.target.closest('[data-dedit],[data-dpaste],[data-dadd],[data-dcancel]'):null;if(!t||!t.closest('#obBody'))return;
  if(t.dataset.dedit){e.stopPropagation();OB.dAdd=true;OB.editId=t.dataset.dedit;OB.nd=null;OB.lastSaved=null;renderStep();return;}
  if(t.dataset.dpaste){e.stopPropagation();OB.dAdd=true;OB.editId=null;OB.nd=null;renderStep();openPaste(function(r){fillDebtFields('od',r);});return;}
  if(t.dataset.dadd){e.stopPropagation();OB.dAdd=true;OB.nd=null;OB.editId=null;OB.lastSaved=null;DF=null;renderStep();return;}
  if(t.dataset.dcancel){e.stopPropagation();OB.dAdd=false;OB.nd=null;OB.editId=null;DF=null;renderStep();return;}
},true);

/* ---------- Debts tab: Add / Edit use the same form ---------- */
function openDebt(id){
  var d0=debtById(id),isNew=!d0,d=isNew?newDebtObj():JSON.parse(JSON.stringify(d0));
  DF=null;dfStart('e',d,isNew,'sheet');
  openSheet(isNew?'Add a debt':'Edit '+d0.name,dfHtml('e',d,isNew,'sheet'),function(){
    var r=dfRead();if(!r)return false;var nd=r.d,prev=d0?d0.balance:null;
    if(isNew)data.debts.push(nd);else{Object.keys(d0).forEach(function(k){delete d0[k];});Object.assign(d0,nd);}
    var tgt=isNew?nd:d0;
    if(!isNew&&prev!==tgt.balance&&tgt.balance!==null)data.history.push({id:'h'+Date.now(),date:iso(today),debtId:tgt.id,name:tgt.name,amount:tgt.balance,type:'balance',prev:prev,note:'Balance updated'});
    V3.d[tgt.id]=v3Clean({d:{x:r.m}}).d.x||{};v3Save();DF=null;
    commit(isNew?'Added '+tgt.name+' · '+v3Receipt(tgt):'Saved');
  },{ok:isNew?'Save debt':'Save',extra:(!isNew?'<button class="btn danger quiet" type="button" id="eDel">Delete</button>':'')});
  dfLive();
  var del=$('eDel');if(del)del.onclick=function(){$('sheet').close();var ix=data.debts.indexOf(d0);data.debts=data.debts.filter(function(x){return x.id!==d0.id;});commit('Deleted '+d0.name,{undo:function(){data.debts.splice(Math.min(ix,data.debts.length),0,d0);commit('Brought back '+d0.name);}});};
}

/* ---------- sheets: quiet close, focus the title (no ring on open) ---------- */
function openSheet(title,body,onSave,opts){
  opts=opts||{};var d=$('sheet');
  d.innerHTML='<form method="dialog" class="sheet" id="sheetForm" novalidate><div class="grab" aria-hidden="true"></div><div class="hd"><h2 id="sheetTitle" tabindex="-1" autofocus>'+esc(title)+'</h2><button class="icbtn" type="button" id="sheetX" aria-label="Close">'+icon('x')+'</button></div>'+body+'<div class="btns"><button class="btn '+(opts.quietOk?'':'primary')+'" type="submit" id="sheetOk">'+(opts.ok||'Save')+'</button>'+(opts.extra||'')+'<button class="btn quiet" type="button" id="sheetCancel">Cancel</button></div></form>';
  $('sheetX').onclick=$('sheetCancel').onclick=function(){d.close();};
  $('sheetForm').onsubmit=function(e){e.preventDefault();if(onSave()!==false)d.close();};
  if(!d.open)d.showModal();
  d.scrollTop=0;var t=$('sheetTitle');if(t)t.focus({preventScroll:true});
}

/* ---------- setup chrome: slim footer pill, back arrow, quiet Skip ---------- */
function renderStep(){
  var id=OB.step,S=STEP[id],sheet=OB.mode==='sheet',root=sheet?$('sheet'):$('onb');
  var seq=curSeq(),i=Math.max(0,seq.indexOf(id)),n=seq.length;
  var prog=sheet?(n>1?'<div class="small muted" aria-hidden="true">Step '+(i+1)+' of '+n+'</div>':''):'<div class="pwrap"><div class="pbar" role="progressbar" aria-label="Setup progress" aria-valuemin="1" aria-valuemax="'+n+'" aria-valuenow="'+(i+1)+'"><i style="width:'+Math.round((i+1)/n*100)+'%"></i></div><div class="small muted">Step '+(i+1)+' of '+n+'</div></div>';
  var showBack=sheet?i>0:(OB.grp?true:true);
  if(id==='debts'&&OB.dAdd&&userDebts().length)showBack=true;
  var inner='<div class="body sbody" id="obBody"><h2 id="onbT" tabindex="-1">'+esc(S.t())+'</h2><p class="muted stsub">'+S.s()+'</p>'+S.b()+(id==='debts'?'<div class="err" id="dErr" role="alert"></div>':'')+'</div>'+
    '<div class="onb-foot v3f"><div class="livebar" id="liveBar" hidden></div><div class="btns"><button class="btn icbtn back" type="button" id="obBack" aria-label="Back"'+(showBack?'':' hidden')+'><svg class="ico" aria-hidden="true" style="transform:scaleX(-1)"><use href="#i-chev"/></svg></button>'+(sheet?'<button class="btn quiet" type="button" id="obCancel">Cancel</button>':'')+'<button class="btn primary" type="submit" id="obNext">'+nextLabel()+'</button></div></div>';
  if(sheet){
    root.className='flow';
    root.innerHTML='<form class="sheet flowf" id="flowForm" novalidate><div class="grab" aria-hidden="true"></div><div class="hd"><div style="min-width:0">'+prog+'</div><button class="icbtn" type="button" id="sheetX" aria-label="Close">'+icon('x')+'</button></div>'+inner.replace('<h2 id="onbT"','<h2 autofocus id="sheetTitle"')+'</form>';
  }else{
    root.innerHTML='<form class="onb-in" id="flowForm" novalidate><div class="onb-top">'+prog+'<button class="lnk skip" type="button" id="obSkip">Skip setup</button></div>'+inner+'</form>';
  }
  wireFlow(root);
  if(S.w)S.w();
  updateBar();
  if(id==='debts')dfLive();
  var t=sheet?$('sheetTitle'):$('onbT');if(t){t.setAttribute('tabindex','-1');t.focus({preventScroll:true});}
  var bd=$('obBody');if(bd)bd.scrollTop=0;
}
var BAR_WIZ={billsTotal:1,bills:1,debts:1,cushion:1,billsAsk:1};
function lbBreak(c){
  var inc=data.income,rows=[],inRows=[],outRows=[];
  inRows.push(['Your pay',c.you,inc.youCheck>0?fm(inc.youCheck)+' × '+pyOf(inc.freq)+' ÷ 12':'']);
  if(c.partner>0)inRows.push(['Partner’s pay',c.partner,'']);
  if(c.rent>0)inRows.push([esc(inc.extraName||'Other income'),c.rent,'']);
  if(c.bills>0)outRows.push(['Bills',c.bills,'']);
  if(c.mort+c.loan>0)outRows.push(['Mortgage and fixed loans',c.mort+c.loan,'']);
  if(c.wb>0)outRows.push(['Partner keeps',c.wb,'']);
  if(c.cushion>0)outRows.push(['Safety cushion',c.cushion,'']);
  if(c.setAside>0)outRows.push(['Held for taxes',c.setAside,'']);
  function r(x,sign){return '<li><span>'+x[0]+(x[2]?'<span class="small muted"> · '+esc(x[2])+'</span>':'')+'</span><b class="num">'+(sign<0?'−':'')+money0(x[1])+'</b></li>';}
  var mins=minsTotal();
  return '<ul class="lbl-list"><li class="hd2"><span>Coming in</span><b class="num">'+money0(c.income)+'</b></li>'+inRows.map(function(x){return r(x,1);}).join('')+'<li class="hd2"><span>Going out</span><b class="num">−'+money0(outOf(c))+'</b></li>'+(outRows.length?outRows.map(function(x){return r(x,-1);}).join(''):'<li><span class="muted">Nothing yet</span><b></b></li>')+'<li class="tot"><span>Left for debt</span><b class="num">'+money0(c.avail)+'</b></li>'+(mins>0?'<li><span>Your minimums so far</span><b class="num">'+money0(mins)+'</b></li>':'')+'</ul><p class="small muted">'+money0(c.income)+' coming in − '+money0(outOf(c))+' going out'+(c.setAside>0?' − '+money0(c.setAside)+' held for taxes':'')+'. Change any of these on the Review screen or the Accounts tab.</p>';
}
function barHtml(c){
  var neg=isShort(c);
  return '<button type="button" class="lb-pill" id="lbPill" aria-expanded="'+(!!OB.lbOpen)+'" aria-controls="lbBox"><span class="lb-l">Left for debt</span><span class="lb-v"><b class="num lb-n" id="lbN">'+money0(c.avail)+'</b><span class="lb-u">/mo</span></span><svg class="ico lb-c" aria-hidden="true"><use href="#i-chev"/></svg></button>'+
    (neg?'<div class="lb-neg" id="lbW">'+(c.avail<0?'You’re '+money0(-availR(c))+' short this month, before any debt payment. ':'After bills you have '+money0(availR(c))+', but your minimums are '+money0(minsTotal())+'. ')+'You’re '+money0(shortAmt(c))+' short even at minimums. Check the numbers or keep going.</div>':'')+
    '<div class="lb-box" id="lbBox"'+(OB.lbOpen?'':' hidden')+'>'+lbBreak(c)+'</div>';
}
function updateBar(){
  var b=$('liveBar');
  var bt=$('bTot');if(bt&&OB.rows){var py=pyOf(data.income.freq),s=0;readRows().forEach(function(r){s+=billMonthly(r.val,r.freq,py)||0;});bt.innerHTML='<span>Bills so far</span><b class="num">'+money0(s)+'<span class="muted small"> a month</span></b>';}
  if(!b)return;
  if(OB.step==='review'&&OB.mode==='wizard'){
    var rc=cashflow();
    if(isShort(rc)){b.hidden=false;b.className='livebar neg';b.innerHTML=shortHeadline(rc)+'<div class="small muted" id="lbR">Tap Change on your pay or bills, or start now and fix it from Money.</div>';}
    else b.hidden=true;
    return;
  }
  if(!barWanted()){b.hidden=true;return;}
  var c=draftCash(function(d){draftStep(d);});
  b.hidden=false;b.className='livebar v3bar'+(isShort(c)?' neg':'');b.innerHTML=barHtml(c);
}
document.addEventListener('click',function(e){
  var t=e.target&&e.target.closest?e.target.closest('#lbPill'):null;if(!t)return;
  OB.lbOpen=!OB.lbOpen;var bx=$('lbBox');if(bx)bx.hidden=!OB.lbOpen;t.setAttribute('aria-expanded',String(!!OB.lbOpen));
});

/* ---------- welcome: one start, quiet alternatives ---------- */
function renderOnb(){
  var d=$('onb'),isRe=!sampleAllowed();
  d.innerHTML='<form class="onb-in" id="flowForm" novalidate><div class="onb-top"><div></div></div><div class="body" id="obBody"><div class="welcome v3w"><div class="mark" aria-hidden="true">'+LOGO_SVG+'</div><h2 id="onbT" tabindex="-1">Payoff</h2><p class="lead">See when you could be debt-free, and what to pay each paycheck.</p><ul class="wl"><li>About a minute: your pay, then your debts.</li><li>No account. Works offline.</li><li>Your numbers stay on this phone. Nothing is uploaded.</li></ul></div></div><div class="onb-foot"><div class="btns col">'+
    (LASTWIPE?'<button class="btn" type="button" id="obRestore">Undo: bring back what I just deleted</button>':'')+
    (sampleAllowed()?'<button class="btn primary" type="button" id="obQuick">Start</button>':'')+
    '<div class="alt">'+(sampleAllowed()?'<button class="lnk" type="button" id="obSample">Try a demo first</button><span aria-hidden="true">·</span>':'')+'<button class="'+(isRe?'btn primary':'lnk')+'" type="submit" id="obNext">'+(isRe?'Edit my numbers':'Detailed setup')+'</button></div></div></div></form>';
  $('flowForm').onsubmit=function(e){e.preventDefault();if(isRe){OB=obNew('review');OB.pace=OB.pace||'auto';}else{OB=obNew('freq');data.settings.setupMode='detailed';}renderStep();};
  if($('obQuick'))$('obQuick').onclick=function(){OB=obNew('freq');data.settings.setupMode='quick';save();renderStep();};
  if($('obSample'))$('obSample').onclick=loadSample;
  if($('obRestore'))$('obRestore').onclick=function(){try{data=normalize(JSON.parse(LASTWIPE));}catch(x){return;}LASTWIPE=null;save();syncInputs();try{$('onb').close();}catch(x){}showTab(data.settings.tab);renderAll();toast('Your data is back');};
}

/* ---------- pay frequency: say what each one means ---------- */
var FREQ_EX={weekly:'52 checks a year',biweekly:'26 checks a year, every other Friday or so',semimonthly:'24 checks a year, like the 1st and 15th',monthly:'12 checks a year'};
STEP.freq.b=function(){
  var inc=data.income,sel=OB.v.freq||(inc.youCheck>0||data.settings.onboarded?inc.freq:'');
  return '<div class="chips frq" role="group" aria-label="How often you are paid">'+FREQ_OPTS.map(function(o){return '<button type="button" class="chip-btn" data-chip="freq" data-val="'+o[0]+'" aria-pressed="'+(o[0]===sel)+'"><span>'+esc(o[1])+'</span><span class="sub">'+esc(FREQ_EX[o[0]])+'</span></button>';}).join('')+'</div><div class="err" id="ch-freq-e" role="alert"></div>';
};
STEP.freq.s=function(){return 'Every 2 weeks and twice a month sound alike, but they add up differently. Pick the one that matches your paycheck.';};

/* ---------- quick start: never invent bills ---------- */
var QUICK=['freq','pay','billsAsk','debts','review'];
GROUPS.billsAsk=['billsAsk'];GROUPS.billsQ=['billsAsk'];
function billsAbout(n){return money0(Math.round(n));}   /* one rounding for 'about $X' bills totals: the quick-start card and the review row */
function typicalBillsTotal(){var t=0;starterBills(cashflow().you).forEach(function(b){t+=b.amount;});return t;}
STEP.billsAsk={
  t:function(){return 'What about your bills?';},
  s:function(){return 'Rent, utilities, phone, insurance, groceries. Leave out card and loan payments, those come next.';},
  b:function(){
    var cur=OB.v.bq||(data.bills.length?(data.bills.every(function(b){return b.est;})?'typical':'mine'):''),tot=billsTotalNow();
    return '<div class="askcard"><p><b>Don’t know your bills yet?</b> We can start with a typical household (about '+billsAbout(typicalBillsTotal())+'/mo) and you fix it later.</p></div>'+
      chipsHtml('tbq',[['typical','Use typical bills'],['mine','I’ll enter mine']],cur,{label:'Bills',cls:'sm'})+
      '<div id="btBox"'+(cur==='mine'?'':' hidden')+'>'+mf('bt','All my bills, per month',cur==='mine'&&tot>0?nf(Math.round(tot*100)/100):'',{ph:'e.g. 2,200',suf:'/month',hint:'A rough total is fine. You can list them one by one later on the Accounts tab.'})+'</div>';
  },
  w:function(){document.querySelectorAll('[data-chip="tbq"]').forEach(function(b){b.addEventListener('click',function(){OB.v.bq=b.dataset.val;$('btBox').hidden=b.dataset.val!=='mine';if(b.dataset.val==='mine'){var el=$('bt');setTimeout(function(){el.focus();},0);}updateBar();});});},
  r:function(){
    var v=chipVal('tbq');if(!v){$('ch-tbq-e').textContent='Pick one to continue';return false;}
    if(v==='typical'){if(!(data.bills.length&&data.bills.every(function(b){return b.est;})))data.bills=starterBills(cashflow().you);data.debts=data.debts.filter(function(x){return !x.asBill;});return true;}
    var p=pm('bt',{required:true,max:1e6});if(!p.ok){setErr('bt',p.err.indexOf('Type a number')===0?'Add about what your bills come to, or 0 if none':p.err);return false;}setErr('bt','');
    var cur=billsTotalNow();if(data.bills.length&&!data.bills.every(function(b){return b.est;})&&Math.abs(cur-p.val)<0.005)return true;
    data.bills=p.val>0?[{name:QUICK_BILL,amount:p.val,freq:'monthly',entered:p.val,est:0}]:[];data.debts=data.debts.filter(function(x){return !x.asBill;});return true;
  }
};
STEP.pay.r=function(){return readPay('you');};
var _draftStep0=null;
function draftStep(d){
  var id=OB.step,inc=d.income;
  if(id==='billsAsk'){var v=chipVal('tbq');if(v==='typical')d.bills=starterBills(cashflow().you);else if(v==='mine'){var bt=pnum('bt');d.bills=bt>0?[{name:QUICK_BILL,amount:bt,freq:'monthly',entered:bt}]:[];}return;}
  if(id==='pay'||id==='partnerPay'){
    var who=id==='pay'?'you':'partner',vv=readPayVals(who),f=id==='pay'?(chipVal('freq2')||inc.freq):(chipVal('pf')||inc.partnerFreq);
    var net=payCalc(vv,pyOf(f)).net;
    if(who==='you'){inc.youCheck=net;inc.freq=f;}else{inc.partnerCheck=net;inc.partnerFreq=f;inc.partnerOn=true;}
    refreshBills(d);
  }else if(id==='partnerKeeps'){var k=pnum('pk');d.partnerBudget=k>0?[{name:'Kept by partner',amount:k}]:[];}
  else if(id==='cushion'){d.settings.cushion=pnum('cu');}
  else if(id==='billsTotal'){var b2=pnum('bt');d.bills=b2>0?[{name:QUICK_BILL,amount:b2,freq:'monthly',entered:b2}]:[];d.debts=d.debts.filter(function(x){return !x.asBill;});}
  else if(id==='extraAmt'){inc.rent=pnum('xa');}
  else if(id==='extraTax'){inc.setAsidePct=chipVal('tax')==='yes'?Math.min(100,pnum('xt')):0;}
  else if(id==='bills'||id==='billOne'){
    var py=pyOf(inc.freq),rows=readRows(),out=[],keep={};
    rows.forEach(function(r){var m=billMonthly(r.val,r.freq,py);out.push({name:r.name,amount:m,freq:r.freq,entered:r.val,track:r.track});});
    if(id==='billOne'){var i=OB.bi;if(out.length){d.bills[i]={name:out[0].name,amount:out[0].amount,freq:out[0].freq,entered:out[0].entered};}else d.bills.splice(i,1);}
    else{
      d.bills=out.filter(function(x){return !x.track;}).map(function(x){return {name:x.name,amount:x.amount,freq:x.freq,entered:x.entered};});
      d.debts=d.debts.filter(function(x){return !x.asBill;});
      out.filter(function(x){return x.track;}).forEach(function(x){d.debts.push({id:'dm',kind:'mortgage',name:'Mortgage',balance:null,start:null,apr:null,min:x.amount,limit:null,dueDay:1,est:{},note:'',asBill:true});});
    }
  }
}

/* ---------- bills: the common ones first, a running total on top ---------- */
var BILL_MAIN=['rent','electric','phone','carins','groceries','subs'];
function billsBody(){
  if(!OB.rows)OB.rows=OB.step==='billOne'?[billRowsInit.call(null)[0]].filter(Boolean):billRowsInit();
  if(OB.step==='billOne')return '<div id="uBox" aria-live="polite"></div><ul class="brows" id="bRows"></ul>';
  var used={};OB.rows.forEach(function(r){if(!r.custom)used[r.key]=1;});
  var more=BILL_CHIPS.filter(function(c){return BILL_MAIN.indexOf(c[0])<0;}),moreOpen=more.some(function(c){return used[c[0]];});
  function chip(c){return '<button type="button" class="chip-btn" data-bchip="'+c[0]+'" aria-pressed="'+(!!used[c[0]])+'">'+icon(c[2])+'<span>'+esc(c[1])+'</span></button>';}
  return '<div id="uBox" aria-live="polite"></div><p class="onel"><b>Leave out card and loan payments.</b> Those come next.</p><div class="btot" id="bTot"></div><div class="chips bgrid" id="bGrid" role="group" aria-label="Common bills">'+BILL_CHIPS.filter(function(c){return BILL_MAIN.indexOf(c[0])>=0;}).map(chip).join('')+'<button type="button" class="chip-btn" data-bchip="other">'+icon('plus')+'<span>Other</span></button></div>'+
    '<details class="bmore" id="bMore"'+(moreOpen?' open':'')+'><summary>More bills: water, gas, internet, health, childcare…</summary><div class="chips bgrid">'+more.map(chip).join('')+'</div></details>'+
    '<ul class="brows" id="bRows"></ul><p class="note" id="bEmpty" hidden>No bills yet. Tap the ones you pay. You can add more later.</p>';
}
function drawRows(focusId){
  var ul=$('bRows');if(!ul)return;
  ul.innerHTML=OB.rows.map(billRowHtml).join('');
  OB.rows.forEach(function(r,i){updConv(i);});
  document.querySelectorAll('#obBody [data-bchip]').forEach(function(b){var used={};OB.rows.forEach(function(r){if(!r.custom)used[r.key]=1;});if(b.dataset.bchip!=='other')b.setAttribute('aria-pressed',String(!!used[b.dataset.bchip]));});
  var e=$('bEmpty');if(e)e.hidden=OB.rows.length>0;
  if(focusId){var el=$(focusId);if(el){el.focus({preventScroll:true});scrollClear(el);setTimeout(function(){scrollClear(el);},120);}}
  updateBar();
}

/* ---------- pay: amount first, take-home right under it, tax details after; no silent state ---------- */
function readPayVals(who){
  var mode=chipVal('pm')||'deposit';
  var v={mode:mode,typ:pnum('pTyp'),amount:mode==='before'?pnum('pGross'):mode==='deposit'?pnum('pDep'):mode==='varies'?pnum('pLow'):null,tax:pm('pTax',{}).ok&&pm('pTax',{}).val!=null?pm('pTax',{}).val:20,rate:pnum('pRate'),hours:pnum('pHours'),rateBefore:(chipVal('rb')||'before')==='before',ot:chipVal('otq')==='yes',filing:chipVal('fst')||'single',two:!!($('pTJ')&&$('pTJ').checked),state:chipVal('sst')||'NONE',otherPct:(pm('pOth',{max:30}).ok&&pm('pOth',{max:30}).val!=null)?pm('pOth',{max:30}).val:4};
  if(OB.taxAuto&&(mode==='before'||(mode==='hourly'&&v.rateBefore))){
    var w=who||(OB.step==='partnerPay'?'partner':'you'),py=taxPY(w),g=payCalc(v,py).gross,e=taxEstimate(v,py,g);
    if(e)v.netAuto=e.net;
  }
  return v;
}
function payBody(who){
  var inc=data.income,raw=inc.inp&&inc.inp[who],inp=cleanInp(raw),py=who==='you'?inc.youCheck:inc.partnerCheck;
  var you=who==='you',pick=OB.v['pm'+who]||inp.mode;
  var hadTax=!!(raw&&(raw.mode==='before'||raw.mode==='hourly')&&(who==='you'?inc.youCheck>0:inc.partnerCheck>0));
  var dep=inp.mode==='deposit'?(inp.amount!=null?inp.amount:py):py,gross=inp.mode==='before'?inp.amount:null;
  var h='';
  if(!you||OB.mode==='sheet'){
    var cur=you?(inc.youCheck>0?inc.freq:''):(OB.v.pf||(inc.partnerCheck>0?inc.partnerFreq:''));
    h+='<div class="lbl" id="pfL" style="margin-top:14px">'+(you?'How often are you paid?':'How often are they paid?')+'</div>'+chipsHtml(you?'freq2':'pf',FREQ_OPTS.map(function(o){return [o[0],o[1]];}),cur||'',{label:'Pay frequency',cls:'sm'});
  }
  h+='<div class="lbl" id="pmL" style="margin-top:10px">'+(you?'Which number do you know?':'Which number do you know for them?')+'</div>'+chipsHtml('pm',[['deposit','Take-home per check'],['varies','It changes'],['before','Before tax'],['hourly','Hourly']],pick,{label:'How to enter your pay',cls:'sm'});
  h+='<div id="pDepBox"'+(pick==='deposit'?'':' hidden')+'>'+mf('pDep',you?'Take-home per check':'Their take-home per check',nf(dep),{ph:'e.g. 1,500',hint:'The deposit that reaches your bank, after taxes.'})+'</div>';
  h+='<div id="pVarBox"'+(pick==='varies'?'':' hidden')+'>'+mf('pLow',you?'A low take-home check, like a slow week':'Their low take-home check, like a slow week',nf(inp.mode==='varies'?inp.amount:null),{ph:'e.g. 900',hint:'We plan with a lower week so the plan holds up. Better weeks are extra.'})+mf('pTyp','A typical take-home check (optional)',nf(inp.typ),{ph:'e.g. 1,300',hint:'Just so you can see a normal week. It does not change the plan.'})+'</div>';
  h+='<div id="pBefBox"'+(pick==='before'?'':' hidden')+'>'+mf('pGross',you?'Pay each payday before tax':'Their pay each payday before tax',nf(gross),{ph:'e.g. 1,800',hint:'Called gross pay on your pay stub.'})+'</div>';
  h+='<div id="pHrBox"'+(pick==='hourly'?'':' hidden')+'><div class="two">'+mf('pRate','Hourly rate',nf(inp.rate),{ph:'e.g. 22',suf:'/hr'})+
    '<div class="f"><label for="pHours" id="pHoursL">Hours you work each week</label><div class="mi np"><input id="pHours" type="text" inputmode="decimal" autocomplete="off" placeholder="e.g. 40" value="'+esc(nf(inp.hours))+'" aria-describedby="pHours-h pHours-e" data-m="1"></div><div class="err" id="pHours-e" role="alert"></div></div></div><div class="small muted hint" id="pHours-h"></div>'+
    '<div class="lbl" style="margin-top:10px">Is that rate before or after tax?</div>'+chipsHtml('rb',[['before','Before tax'],['after','After tax']],inp.rateBefore?'before':'after',{label:'Rate before or after tax',cls:'sm'})+
    '<div id="pOtBox" hidden><div class="lbl" style="margin-top:12px" id="pOtL">Are hours over 40 a week paid as overtime (1.5×)?</div>'+chipsHtml('otq',[['yes','Yes'],['no','No']],inp.ot===true?'yes':'no',{label:'Overtime paid at one and a half times',cls:'sm'})+'<p class="small muted" id="pOtH"></p></div></div>';
  h+='<div class="plive" id="pLive" aria-live="polite"></div>';
  OB.taxAuto=inp.taxAuto!==false;
  var st=hadTax?inp.state:'';
  h+='<div id="pTaxBox"'+((pick==='before'||(pick==='hourly'&&inp.rateBefore))?'':' hidden')+'><div class="lbl taxhd">Tax details <span class="muted small">· they fine-tune the take-home above</span></div><div id="pTaxIrs" class="taxblk"><div class="lbl">How do you file taxes?</div>'+chipsHtml('fst',[['single','Single'],['mfj','Married filing jointly'],['hoh','Head of household']],inp.filing,{label:'Federal filing status',cls:'sm'})+
    '<label class="tj" for="pTJ"><input type="checkbox" id="pTJ"'+(inp.two?' checked':'')+'><span>Spouse works too / I have two jobs</span></label><p class="small muted">Tax is withheld at a higher rate than usual when you tick this.</p>'+
    '<div class="lbl" style="margin-top:12px">Which state taxes your pay?</div>'+chipsHtml('sst',[['VA','Virginia'],['OTHER','Another state'],['NONE','No state income tax']],st,{label:'State income tax',cls:'sm'})+'<p class="small muted" id="pStNote"'+(st?' hidden':'')+'>Not picked yet, so no state tax is counted.</p><div id="pOthBox"'+(st==='OTHER'?'':' hidden')+'>'+mf('pOth','Your state’s income tax rate',nf(inp.otherPct),{nopre:true,suf:'%',ph:'e.g. 4',hint:'A rough estimate. Type your state’s rate.'})+'</div></div>'+mf('pTax','About how much tax comes out?',nf(inp.tax),{nopre:true,suf:'%',ph:'e.g. 20',hint:'Typical is 15 to 25. Not sure? 20 is a fair guess and we mark it as an estimate.'})+'</div>';
  h+='<div id="pTaxEst" class="taxest" aria-live="polite" hidden><span class="chip est" id="pTaxTag">Estimate from IRS '+TAX_UI_YEAR+' withholding tables</span> <button type="button" class="lnk" id="pTaxUse" hidden>Use the IRS estimate</button><details class="taxmore"><summary>How we estimated this</summary><p class="small muted" id="pTaxBd"></p><p class="small muted" id="pTaxSrc"></p><p class="small muted" id="pTaxMore"></p></details></div>';
  h+='<p class="pnote small muted" id="pNote" aria-live="polite"'+(pick==='deposit'?' hidden':'')+'>We plan with take-home pay, the money that reaches your bank. Before-tax pay is turned into take-home with the tax estimate.</p>';
  return h;
}
document.addEventListener('click',function(e){var t=e.target&&e.target.closest?e.target.closest('[data-chip="sst"]'):null;if(!t)return;var n=$('pStNote');if(n)n.hidden=true;},true);
function payLiveText(who){
  var v=readPayVals(who),f=who==='you'?(chipVal('freq2')||data.income.freq):(chipVal('pf')||data.income.partnerFreq),py=pyOf(f),r=payCalc(v,py);
  if(!(r.net>0))return '';
  var m='about '+money0(r.monthly)+' a month',math=' Monthly: '+money0(r.net)+' × '+py+' paychecks ÷ 12 = '+money0(r.monthly)+'.';
  var noSt=(v.mode==='before'||(v.mode==='hourly'&&v.rateBefore))&&!chipVal('sst')?' No state tax counted yet.':'';
  if(v.mode==='deposit')return 'That’s '+m+'.'+math;
  if(v.mode==='varies')return 'We’ll plan with your low check, '+money0(r.net)+' each payday, '+m+'. Better weeks are extra.'+math;
  if(v.mode==='before')return 'After about '+Math.round(v.tax*10)/10+'% tax: '+money0(r.net)+' each payday, '+m+'.'+math+noSt;
  var wkH=hrsFmt(v.hours),pw=PAY_WEEKS[f]||'2 weeks',hd=wkH+' hrs/week × '+pw+' = '+hrsFmt(r.hrs)+' hours';
  var base=r.ot>0?hd+' ('+hrsFmt(r.reg)+' regular + '+hrsFmt(r.ot)+' overtime) → '+fm(r.gross):hd+' → '+fm(r.gross);
  return (v.rateBefore?fm(v.rate)+'/hr: '+base+' before tax. After about '+Math.round(v.tax*10)/10+'% tax: '+money0(r.net)+' each payday, '+m+'.':fm(v.rate)+'/hr: '+base+' each payday, '+m+'.')+math+noSt;
}

/* ---------- review: only what was entered; plain pace words ---------- */
var PACE_NAME={'24':'Steady (24 months)','12':'Balanced (12 months)','6':'Fast (6 months)','auto':'Everything left for debt (recommended)'};

/* ---------- guesses: one list, one row per guess, confirm or edit ---------- */
function estItems(){
  var out=[],s=data.settings,inc=data.income;
  data.debts.forEach(function(d){
    if(d.asBill)return;if(d.balance!==null&&d.balance<=0.005)return;
    var e=d.est||{},nm=d.name.split(' (')[0],m=v3Meta(d.id);
    if(e.apr)out.push({k:'apr',id:d.id,label:'Rate on '+nm,val:(d.apr===null?'?':d.apr+'%'),hint:m.aprHow==='solved'?'worked out from the balance, payment and payments left':'a typical rate'});
    if(e.min)out.push({k:'min',id:d.id,label:(d.kind==='car'?'Payment on ':'Minimum on ')+nm,val:d.min!==null?money2(d.min)+'/mo':'about '+money0(minOf(d,d.balance||0))+'/mo',hint:'from the balance'});
    if(e.balance)out.push({k:'balance',id:d.id,label:'Balance on '+nm,val:d.balance===null?'?':money2(d.balance),hint:'a guess'});
    if(e.due)out.push({k:'due',id:d.id,label:'Due day for '+nm,val:'not set',hint:'we plan it on the 1st until you add it'});
  });
  data.bills.forEach(function(b,i){if(b.est)out.push({k:'bill',bi:i,label:b.name,val:money0(b.amount)+'/mo',hint:'a typical amount for your pay'});});
  var yi=cleanInp(inc.inp&&inc.inp.you);
  if(s.onboarded&&inc.youCheck>0&&yi.taxAuto&&(yi.mode==='before'||(yi.mode==='hourly'&&yi.rateBefore)))out.push({k:'tax',label:'Tax taken out of your pay',val:'about '+yi.tax+'%',hint:'from the IRS '+TAX_UI_YEAR+' withholding tables'});
  if(s.payEst&&s.onboarded)out.push({k:'payday',label:'Next payday',val:dShort(parseISO(s.payAnchor)||today),hint:'we picked a Friday'});
  if(inc.partnerOn&&inc.partnerEst)out.push({k:'partner',label:'Partner’s pay',val:money0(inc.partnerCheck),hint:'an estimate'});
  if(inc.extraOn&&inc.rentEst)out.push({k:'rent',label:inc.extraName,val:money0(inc.rent)+' a month',hint:'an estimate'});
  return out;
}
function estConfirmItem(it){
  var d=it.id?debtById(it.id):null,s=data.settings,inc=data.income;
  if(it.k==='min'||it.k==='apr'||it.k==='balance'||it.k==='due'){if(d){d.est=d.est||{};d.est[it.k]=0;}}
  else if(it.k==='bill'){if(data.bills[it.bi])data.bills[it.bi].est=0;}
  else if(it.k==='bills')data.bills.forEach(function(b){b.est=0;});
  else if(it.k==='payday')s.payEst=false;
  else if(it.k==='tax'){if(inc.inp&&inc.inp.you)inc.inp.you.taxAuto=false;}
  else if(it.k==='partner')inc.partnerEst=false;
  else if(it.k==='rent')inc.rentEst=false;
}
function estEditItem(it){
  try{$('sheet').close();}catch(e){}
  if(it.id)openDebt(it.id);else if(it.k==='bill')openEdit('bill:'+it.bi);else if(it.k==='bills')openEdit('bills');else if(it.k==='payday')openPayday();else if(it.k==='tax')openEdit('payOne');else if(it.k==='partner')openEdit('partnerPay');else openEdit('extraAmt');
}
function estSummary(items){var n=items.length;return n===1?'1 number is still a guess':n+' numbers are still guesses';}
function estSheetBody(){
  var it=estItems();
  if(!it.length)return '<p>Nothing here is a guess now. Every number in your plan is one you gave or confirmed.</p>';
  return '<p class="small muted">Your debt-free date counts these as estimates until you confirm or change them.</p><ul class="est-list" id="estList">'+it.map(function(x,i){return '<li class="v3e"><div><b>'+esc(x.label)+': '+esc(x.val)+'</b> <span class="chip est">guess</span><div class="small muted">'+esc(x.hint)+'</div></div><div class="est-b"><button type="button" class="btn mini" data-estc="'+i+'" aria-label="Looks right: '+esc(x.label)+'">Looks right</button><button type="button" class="btn mini" data-este="'+i+'" aria-label="Edit '+esc(x.label)+'">Edit</button></div></li>';}).join('')+'</ul>';
}
function openEstimates(first){
  var has=estItems().length>0;
  openSheet(first?'We filled in a few blanks':'Check these numbers',(first?'<p class="lead2">Change anything that’s off.</p>':'')+estSheetBody(),function(){return true;},{ok:'Done',quietOk:has,extra:has?'<button class="btn" type="button" id="estAll">All of these look right</button>':''});
  var all=$('estAll');if(all)all.onclick=function(){var u=undoSnap();estItems().forEach(estConfirmItem);save();commit('All confirmed',{undo:function(){u();}});try{$('sheet').close();}catch(e){}};
}
function guessCardHtml(it){
  return '<div class="v3guess" id="guessCard" role="region" aria-labelledby="guessH"><h3 id="guessH">We filled in a few blanks</h3><p class="lead2">Change anything that’s off.</p>'+estSheetBody()+
    '<div class="acts" style="grid-template-columns:1fr 1fr;margin-top:12px"><button type="button" class="btn" id="gAll">All look right</button><button type="button" class="btn quiet" id="gDone">Got it</button></div></div>';
}
function estNoteHtml(){
  if(C.debtFree)return '';var it=estItems();if(!it.length||!hasPlan())return fqNoteHtml();
  if(V3.guessSeen===2)return guessCardHtml(it)+fqNoteHtml();
  return '<p class="ring-est" id="estNote"><span class="chip est">Estimate</span> '+esc(estSummary(it))+'. <button type="button" class="lnk" data-estopen="1">Check them</button></p>'+fqNoteHtml();
}
function finishWizard(){
  var key=OB.pace||'auto',s=data.settings;
  s.scenario=key;if(key==='auto')s.sl={ot:0,rentPct:100,extra:0};else snapToScenario(key);
  if(OB.upg)s.setupMode='detailed';s.onboarded=true;s.tab='today';save();$('onb').close();$('onb').innerHTML='';showTab('today');renderAll();
  if(V3.guessSeen!==1&&estItems().length){V3.guessSeen=2;v3Save();renderAll();}   /* shown once, inline on Today (no pop-up over the new plan) */
}
document.addEventListener('click',function(e){
  var t=e.target&&e.target.closest?e.target.closest('#guessCard [data-estc],#guessCard [data-este],#gAll,#gDone'):null;if(!t)return;
  e.stopPropagation();e.preventDefault();
  if(t.id==='gDone'){V3.guessSeen=1;v3Save();renderAll();return;}
  if(t.id==='gAll'){var u=undoSnap(),g0=V3.guessSeen;estItems().forEach(estConfirmItem);V3.guessSeen=1;v3Save();save();commit('All confirmed',{undo:function(){u();V3.guessSeen=g0;v3Save();renderAll();}});return;}
  var items=estItems(),it=items[+(t.dataset.estc!==undefined?t.dataset.estc:t.dataset.este)];if(!it)return;
  if(t.dataset.este!==undefined){estEditItem(it);return;}
  var undo=undoSnap();estConfirmItem(it);if(!estItems().length){V3.guessSeen=1;v3Save();}save();renderAll();
  toast('Confirmed: '+it.label,{undo:function(){undo();}});
},true);

/* ---------- backup carries the UI extras; delete removes them ---------- */
function exportJSON(){return JSON.stringify({app:'payoff-share',version:1,exportedAt:new Date().toISOString(),data:data,ui:V3},null,2);}
function doImport(t){
  var n,raw;
  try{raw=JSON.parse(t);n=normalize(raw);}
  catch(e){setErr('bPaste','That doesn’t look like a backup from this app. Nothing was changed.');return false;}
  setErr('bPaste','');
  var undo=undoSnap(),oldUi=JSON.stringify(V3);V3=v3Clean(raw&&raw.ui);V3.guessSeen=1;v3Save();
  data=n;offset=0;try{$('sheet').close();}catch(e){}syncInputs();silentWins();showTab(data.settings.tab);commit('Backup imported ('+n.debts.length+' debts, '+n.history.length+' logged payment'+(n.history.length===1?'':'s')+')',{undo:function(){V3=v3Clean(JSON.parse(oldUi));v3Save();undo();}});
  return false;
}
function wipeAll(msg,keepThemePref){
  try{LASTWIPE=JSON.stringify(data);}catch(e){LASTWIPE=null;}
  var lastUi=JSON.stringify(V3);
  try{localStorage.removeItem(KEY);localStorage.removeItem(V3UI_KEY);if(!keepThemePref)localStorage.removeItem(TKEY);}catch(e){}
  V3=v3Blank();data=starter();offset=0;OB={step:0};
  $('cStart').value='';$('cEnd').value='';
  try{$('sheet').close();}catch(e){}
  syncInputs();compute();showTab('today');renderAll();
  if(msg)toast(msg,LASTWIPE?{undo:function(){try{data=normalize(JSON.parse(LASTWIPE));}catch(e){return;}LASTWIPE=null;V3=v3Clean(JSON.parse(lastUi));v3Save();save();syncInputs();try{$('onb').close();}catch(e){}showTab(data.settings.tab);renderAll();toast('Your data is back');}}:undefined);
  openOnboarding(0);
}
function openBackup(mode){
  var json=exportJSON();
  var body=(mode==='export'?'<p class="small muted">This file has your private numbers. Keep it somewhere safe. You can import it later, or on another device.</p><div class="btns"><button class="btn primary" type="button" id="bDl">Download file</button><button class="btn" type="button" id="bCp">Copy to clipboard</button></div><div class="f"><label for="bTxt">Or copy it from here</label><textarea id="bTxt" rows="5" readonly style="font-size:16px"></textarea></div>':
   '<p class="small muted">Pick a backup file you saved earlier, or paste it below. This replaces what’s on this device now.</p><div class="f"><label for="bFile">Backup file</label><input id="bFile" type="file" accept="application/json,.json" style="font-size:16px;min-height:48px"></div><div class="f"><label for="bPaste">Or paste the backup text</label><textarea id="bPaste" rows="5" style="font-size:16px"></textarea><div class="err" id="bPaste-e" role="alert"></div></div>');
  openSheet(mode==='export'?'Export backup':'Import backup',body,function(){
    if(mode==='export')return true;
    var t=$('bPaste').value.trim();if(!t){setErr('bPaste','Choose a file or paste the backup text');return false;}
    return doImport(t);
  },{ok:mode==='export'?'Done':'Import',quietOk:mode==='export',extra:''});
  if(mode==='export'){
    $('bTxt').value=json;
    $('bDl').onclick=function(){var bad=function(){toast('Couldn’t download. Copy it from the box instead.');};try{saveFile(new Blob([json],{type:'application/json'}),'payoff-data-'+iso(today)+'.json','application/json').then(function(r){if(r==='cancelled')return;markBackup();toast(r==='shared'?'Backup ready. Pick Save to Files or a place to keep it.':'Backup downloaded');},bad);}catch(e){bad();}};
    $('bCp').onclick=function(){try{navigator.clipboard.writeText(json).then(function(){markBackup();toast('Copied');},function(){$('bTxt').select();toast('Select and copy the text');});}catch(e){$('bTxt').select();toast('Select and copy the text');}};
  }else{
    $('bFile').onchange=function(){var f=this.files&&this.files[0];if(!f)return;if(f.size>2e6){setErr('bPaste','That file is too big to be a backup');return;}var r=new FileReader();r.onload=function(){$('bPaste').value=String(r.result||'');};r.readAsText(f);};
  }
}

/* ---------- Today: the paycheck as a breakdown (minimums, extra, what's left) ---------- */
function reasonFor(it){
  var nu=nextUp(null),st=data.settings.strategy;if(!nu)return '';
  var nm=shortName(nu.id),d=debtById(it.id),mn=d&&d.balance!==null?v3Min(d):0,above=it.amount-mn,w=minWord(d);
  var sN=v3SpreadN();
  if(sN)return above>0.5?'Includes '+money0(above)+' extra above the '+money0(mn)+' '+w+'. Extra is '+spreadNote(sN)+'.':(w==='payment'?'This is your regular payment. ':'This is the minimum. ')+'It keeps this account current. Extra is '+spreadNote(sN)+'.';
  if(it.id===nu.id&&creditOn()&&creditWhy(nu.id))return (above>0.5?'Includes '+money0(above)+' extra above the '+money0(mn)+' '+w+'. ':'')+'Extra goes here first: '+creditWhy(nu.id)+'.';
  if(it.id===nu.id)return (above>0.5?'Includes '+money0(above)+' extra above the '+money0(mn)+' '+w+'. ':'')+(st==='snowball'?'Extra goes here first: it’s your smallest balance, so it’s gone soonest.':'Extra goes here first: it’s your highest rate ('+nu.apr+'% interest), so it costs you the most.');
  if(above>0.5)return 'Includes '+money0(above)+' above the '+money0(mn)+' '+w+', so this debt is paid off on schedule.';
  return (w==='payment'?'This is your regular payment. ':'This is the minimum. ')+'It keeps this account current while extra goes to '+esc(nm)+'.';
}
/* A debt's required monthly amount. Car, student, personal and other loans: the monthly payment the person entered
   (or the labeled estimate saved in its place). Cards and promo cards: the app's minimum rule. */
/* months pace (a level plan: the extra is spread so everything finishes together) -> its months; one-debt-at-a-time plans -> 0 */
function v3SpreadN(){if(typeof creditOn==='function'&&creditOn())return 0;var c=C.cur,d=c&&c.def;return d&&d.kind==='months'&&!c.never&&!c.invalid?d.months:0;}
function spreadNote(n){return 'spread so everything is paid off in '+plural(n,'month');}
function v3Min(d){
  if(!d||!(d.balance>0.005))return 0;
  if(d.kind==='car'&&d.min!=null&&d.min>0){var i=d.balance*(d.apr||0)/1200;return Math.min(d.min,d.balance+i);}
  return minOf(d,d.balance);
}
function minWord(d){return d&&d.kind==='car'?'payment':'minimum';}
/* minimums (rule above) due before the next payday, not yet ticked off */
function minsBeforePayday(cl){var t=0;cycleItems(cl).forEach(function(it){if(it.checked)return;var d=debtById(it.id);if(d)t+=Math.min(it.amount,v3Min(d));});return t;}
/* the short-month line shows only when the plan fits: in a month that is short even at minimums, "still on track" would be false */
function payBreakHtml(cl){
  /* Rows are this paycheck's share of the plan (monthly x 12 / paychecks a year), the same split as allocation(),
     with each loan's own payment counted as its minimum. */
  var al=allocation(),seg={};al.seg.forEach(function(x){seg[x.k]=x.v;});
  var fp=firstPays(),pay=0,minPart=0;
  planList().forEach(function(d){var p=fp[d.id]||0;pay+=p;minPart+=Math.min(p,v3Min(d));});
  var mins=minPart*F,extra=Math.max(0,pay-minPart)*F;
  var nu=nextUp(null),sN=v3SpreadN(),xName=sN?'your debts':(nu?shortName(nu.id):'');
  var bills=(seg.bills||0)+(seg.mort||0)+(seg.tax||0),left=al.left,due=minsBeforePayday(cl);
  var h='<div class="pcb" id="pcBreak"><div class="pcb-top"><span class="lab">This paycheck</span><b class="num pcb-amt" id="pcAmt">'+money0(al.check)+'</b></div>';
  if(al.share>0.5)h+='<div class="small muted pcb-share">plus about '+money0(al.share)+' from other money, spread over each check</div>';
  h+='<ul class="pcl">';
  if(bills>0.5)h+='<li class="q2"><span>Bills and set-asides</span><b class="num">'+money0(bills)+'</b></li>';
  h+='<li><span><b>Minimum payments</b><small>keeps every account current</small></span><b class="num" id="pcMin">'+money0(mins)+'</b></li>';
  if(extra>0.5)h+='<li><span><b>Extra toward '+esc(xName||'your debts')+'</b><small>'+(sN?spreadNote(sN):'this is what speeds up payoff')+'</small></span><b class="num ac" id="pcExtra">'+money0(extra)+'</b></li>';
  h+='<li class="pcl-left"><span><b>'+(left>=-0.5?'Left for you':'Short this check')+'</b></span><b class="num" id="pcLeft">'+money0(Math.abs(left))+'</b></li></ul>';
  if(left>=-0.5&&!(typeof isShort==='function'&&isShort(C.cash)))h+='<p class="small muted pcb-note" id="pcShort">'+(due>0.5?'Short this month? Pay just the minimums due before your next payday ('+money0(due)+') and you’re still on track. Extra waits for a better check.':'Short this month? Nothing is due before your next payday, so you’re still on track. Extra waits for a better check.')+'</p>';
  return h+'</div>';
}
var _heroHtml0=heroHtml;
heroHtml=function(cl){
  var h=_heroHtml0(cl);if(!h||!hasPlan()||!cl||!cl.np)return h;
  if(pdDue(cl))return h;
  var open=(cl.items||[]).filter(function(x){return !x.fixed&&!x.checked;});
  if(!open.length)return h;
  return h.replace('<span class="lab">Do this today</span>',payBreakHtml(cl)+'<span class="lab">Next payment</span>');
};

/* ---------- Money: one story, in → out → left ---------- */
function renderMoneyCards(){
  var c=C.cash,inc=data.income,li=function(l,v,cls){return '<li><span>'+l+'</span><span class="v '+(cls||'')+'">'+v+'</span></li>';};
  /* V41-06: st = 'in' (Money in, green), 'out' (Money out, plain) or 'bonus' (side income, dashed, not in the total). The words carry the meaning; color is the second signal. */
  function mrow(lab,sub,val,edit,al,st){var pl=st==='in'?v41Pill('in','Money in'):st==='out'?v41Pill('plain','Money out'):st==='bonus'?'<span class="p-pill p-dash" data-state="plain">Bonus, not in total</span>':'';
    return '<li class="mrow"'+(st?' data-money="'+st+'" data-state="'+(st==='in'?'in':'plain')+'"':'')+'><div class="mt"><div>'+lab+'</div>'+(sub?'<div class="small muted">'+sub+'</div>':'')+(pl?'<div class="mpill">'+pl+'</div>':'')+'</div><span class="v num">'+val+'</span>'+(edit?'<button class="btn mini" type="button" data-edit="'+edit+'" aria-label="'+esc(al||'Edit')+'">Edit</button>':'<span></span>')+'</li>';}
  var inp=cleanInp(inc.inp&&inc.inp.you),pest=inp.mode!=='deposit'?' '+EST:'';
  var keeps=0;data.partnerBudget.forEach(function(x){keeps+=x.amount;});
  var asb=0;data.debts.forEach(function(d){if(d.asBill)asb+=d.min||0;});
  var h='';
  if(!(inc.youCheck>0)&&!data.bills.length&&!inc.partnerOn&&!(c.rent>0)){
    h='<div class="mempty" id="mEmpty"><div class="lab">Left for debt per month, before card + loan minimums</div><div class="hero-n num" id="mHero">$0</div><p class="muted" style="margin-top:6px">Add your pay and your bills, and this shows what’s left each month for cards and loans.</p><div class="acts" style="grid-template-columns:1fr"><button class="btn primary" type="button" data-edit="payOne">Add your pay</button><button class="btn" type="button" data-edit="bills">Add your bills</button></div></div>';
    $('cashCard').innerHTML=h;$('billsCard').hidden=true;$('billsCard').innerHTML='';var bk0=$('bkNote');if(bk0)bk0.textContent=bkText();return;
  }
  $('billsCard').hidden=false;
  h+='<div class="lab">Left for debt per month, before card + loan minimums</div><div class="hero-n num p-amt" id="mHero" data-state="'+(c.avail<0?'late':'plain')+'">'+money0(c.avail)+'</div>';
  h+='<div class="story" aria-label="'+esc(money0(c.income)+' in, '+money0(outOf(c)+c.setAside)+' out, '+money0(c.avail)+' left')+'"><span><small>In per month</small><b class="num">'+money0(c.income)+'</b></span><span aria-hidden="true">−</span><span><small>Out per month</small><b class="num">'+money0(outOf(c)+c.setAside)+'</b></span><span aria-hidden="true">=</span><span><small>Left per month</small><b class="num">'+money0(c.avail)+'</b></span></div>';
  h+='<p class="small muted" id="mNote">Card + loan minimums and extra payments both come out of this.</p>';
  if(isShort(c))h+=negSteps(false);h+=promoWarnHtml();
  h+='<h3 class="mh"><span>In</span><span class="num">'+money0(c.income)+'</span></h3><ul class="cf mrows">';
  h+=mrow('Your pay'+pest,money0(inc.youCheck)+' '+FREQ_LABEL[inc.freq]+' × '+pyOf(inc.freq)+' ÷ 12',money0(c.you),'payOne','Edit your pay','in');
  if(inc.partnerOn)h+=mrow('Partner’s pay'+(inc.partnerEst?' '+EST:''),money0(inc.partnerCheck)+' '+FREQ_LABEL[inc.partnerFreq],money0(c.partner),'partnerPay','Edit partner’s pay','in');
  if(inc.extraOn&&c.rent>0)h+=mrow(esc(inc.extraName),'about, each month','+'+money0(c.rent),'extraAmt','Edit '+esc(inc.extraName),'bonus');
  h+='</ul><h3 class="mh"><span>Out</span><span class="num">−'+money0(outOf(c)+c.setAside)+'</span></h3><ul class="cf mrows">';
  var billEst=data.bills.some(function(b){return b.est;});
  h+=mrow('Bills'+(billEst?' '+EST:''),'<span id="mBillN">'+data.bills.length+' bill'+(data.bills.length===1?'':'s')+'</span>'+(asb>0?', plus your mortgage':'')+(billEst?' · typical amounts <button type="button" class="lnk" data-estok="bills">Looks right</button>':''),'−'+money0(c.bills+asb),'bills','Edit bills','out');
  if(inc.partnerOn)h+=mrow('Partner keeps',keeps>0?'for themselves each month':'nothing yet','−'+money0(c.wb),'keeps','Edit what your partner keeps','out');
  if(c.cushion>0)h+=mrow(gl('cushion','Safety cushion'),'kept aside before extra goes to debt','−'+money0(c.cushion),'cushion','Edit safety cushion','out');
  if(c.mort>0&&!data.debts.some(function(d){return d.asBill;}))h+=mrow('Mortgage','Listed under Debts','−'+money0(c.mort),'','','out');
  if(c.loan>0)h+=mrow('Other fixed loans','Listed under Debts','−'+money0(c.loan),'','','out');
  if(c.setAside>0||inc.extraOn)h+=mrow('Held for taxes'+(inc.rentEst?' '+EST:''),c.setAside>0?(Math.round(inc.setAsidePct*10)/10)+'% of '+esc(inc.extraName.toLowerCase())+', '+gl('setaside','set aside')+' for tax time':'no tax held back','−'+money0(c.setAside),'tax','Edit taxes held back',(C.cash&&C.cash.sideSetAside>0)?'bonus':'out');
  h+='</ul><ul class="cf" style="margin-top:10px">'+li('<b>Left for debt</b>','<b class="tot num" style="color:'+(c.avail>=0?'var(--accent-text)':'var(--red)')+'" id="availAfter">'+money0(c.avail)+'</b>')+'</ul>';
  function q(attr,lab){return '<li><button type="button" class="qrow" '+attr+'><span>'+lab+'</span>'+icon('chev')+'</button></li>';}
  h+='<h3 class="mh" style="margin-top:22px"><span>Change what goes in or out</span></h3><ul class="qlist">'+(inc.partnerOn?q('data-rmx="partner"','Remove partner’s pay'):q('data-edit="partner"','Add a partner’s pay'))+(inc.extraOn?q('data-rmx="extra"','Remove other income'):q('data-edit="extra"','Add other income'))+q('data-edit="ot"',data.settings.otRate>0?'Overtime pay: '+money0(data.settings.otRate)+'/hr':'Add overtime pay')+(c.cushion>0?'':q('data-edit="cushion"','Set a safety cushion'))+(hasPlan()?q('data-checkin="1"','Monthly check-in'):'')+(data.settings.setupMode==='quick'?q('data-upg="1"','Switch to detailed setup'):'')+'</ul>';
  $('cashCard').innerHTML=h;
  countTo($('mHero'),'money',c.avail,money0);
  var bkn=$('bkNote');if(bkn)bkn.textContent=bkText();
  var bl=data.bills.map(function(b,i){return '<li class="mrow"><div class="mt"><div>'+esc(b.name)+(b.est?' <span class="chip est">guess</span>':'')+'</div>'+(b.fq?'<div class="small fq-ask">How often do you pay this? Counted as monthly until you pick.</div>':(b.freq!=='monthly'?'<div class="small muted">'+fm(b.entered)+' '+fq(b.freq)[3]+'</div>':''))+'</div><span class="v num">'+money2(b.amount)+' /mo</span><button class="btn mini" type="button" data-edit="bill:'+i+'" aria-label="Edit '+esc(b.name)+'">'+(b.fq?'Pick how often':'Edit')+'</button></li>';}).join('')+data.debts.filter(function(d){return d.asBill;}).map(function(d){return '<li class="mrow"><div class="mt"><div>'+esc(d.name)+'</div><div class="small muted">also listed under Debts</div></div><span class="v num">'+money2(d.min||0)+' /mo</span><button class="btn mini" type="button" data-edit="bills" aria-label="Edit '+esc(d.name)+'">Edit</button></li>';}).join('');
  $('billsCard').innerHTML='<details><summary>Bills · '+money0(c.bills+asb)+' a month</summary><ul class="cf mrows">'+bl+'</ul><div class="acts" style="grid-template-columns:1fr"><button class="btn" type="button" data-edit="bills">Add or change bills</button></div></details>';
}

/* ---------- Plan: one recommended pace up top, the rest folded away ---------- */
function stratSavings(){
  var c=C.cur;if(!c||!c.sim||c.invalid||!C.inp||!C.inp.length)return null;
  var opt=function(s){return c.def.kind==='min'?{strategy:s,noRows:true}:{payment:c.payment,strategy:s,noRows:true};};
  try{var a=simulate(C.inp,opt('avalanche')),b=simulate(C.inp,opt('snowball'));if(a.never||b.never)return null;return {aval:a.totalInterest,snow:b.totalInterest,diff:b.totalInterest-a.totalInterest,mAval:a.months,mSnow:b.months};}catch(e){return null;}
}
/* the line under each of this month's payments: only a payment at its minimum is called "minimum"; anything above it says how much is extra */
function tmLabel(o,first,fp){
  if(v3SpreadN())first=null;   /* months pace: no single target */
  var d=debtById(o.id),mn=v3Min(d),x=(fp[o.id]||0)-mn,w=minWord(d);
  if(x>0.5)return (first&&o.id===first.id?'extra goes here first: ':'')+money0(mn)+' '+w+' + '+money0(x)+' extra · ';
  return (first&&o.id===first.id?'extra goes here first · ':w+' · ');
}
function thisMonthHtml(){
  var fp=firstPays(),st=data.settings.strategy,ym=iso(today).slice(0,7);
  var act=planList().filter(function(d){return d.balance>0.005&&fp[d.id]>0.005;}).map(function(d){return {id:d.id,apr:d.apr||0,bal:d.balance};});
    /* extra goes to the first in strategy order: list it first, then the others by due day */
  var first=orderDebts(act,st)[0];
  var rest=act.filter(function(a){return !first||a.id!==first.id;}).sort(function(a,b){return (debtById(a.id).dueDay||1)-(debtById(b.id).dueDay||1);});
  var list=(first?[first]:[]).concat(rest);
  if(!list.length)return '';
  return '<div class="lab" style="margin-top:18px">This month’s payments</div><ul class="tml" id="tmList">'+list.map(function(o){var d=debtById(o.id),paid=data.history.some(function(h){return h.type==='payment'&&h.debtId===o.id&&String(h.date).slice(0,7)===ym;});
    return '<li class="'+(paid?'done':'')+'"><span class="tm-b" aria-hidden="true">'+(paid?icon('check'):'')+'</span><span class="tm-t"><b>'+esc(shortName(o.id))+'</b><small>'+tmLabel(o,first,fp)+(d.est&&d.est.due?'due day not set':'due the '+ord(d.dueDay||1))+(paid?' · paid':'')+'</small></span><b class="num">'+money0(fp[o.id])+'</b></li>';}).join('')+'</ul>';
}
function renderV3Plan(){
  var box=$('v3Plan');if(!box)return;var c=C.cur;
  if(!hasPlan()||!c){box.hidden=true;return;}box.hidden=false;
  var dated=!c.invalid&&!c.never&&C.df&&C.df.date,pf=!c.invalid&&!c.never?cmpFit(c):null,ss=stratSavings(),st=data.settings.strategy;
  var h='<div class="lab">'+(data.settings.scenario==='auto'?'Recommended pace: everything left <span class="nw">for debt</span>':esc(c.label))+'</div>';
  h+='<h2 class="ph">'+(dated?'Debt-free by '+esc(dMY(C.df.date)):(c.never?'Not paid off yet at this pace':'Your plan'))+'</h2>';
  h+='<p class="psub">'+(c.payment?money0(Math.ceil(c.payment))+' a month to cards and loans':'')+(c.never?'':' · about '+money0(c.interest)+' interest'+(estItems().length?' (estimate)':''))+'</p>';
  if(pf&&pf.ok===false)h+='<p class="warnbox" role="note">This pace needs '+money0(pf.gap)+' a month more than you have now.</p>';
  var sN=v3SpreadN();
  if(sN)h+='<p class="small muted" id="v3sNote" style="margin-top:14px">Extra is '+spreadNote(sN)+'. To pay one debt at a time, choose “Pay … a month” under Try a different pace.</p>';
  else h+='<div class="lab" style="margin-top:18px" id="v3sL">Extra money goes to</div><div class="seg" role="group" aria-labelledby="v3sL" id="v3Strat"><button type="button" data-s="avalanche" aria-pressed="'+(st!=='snowball')+'">Highest rate first</button><button type="button" data-s="snowball" aria-pressed="'+(st==='snowball')+'">Lowest balance first</button></div>';
  if(ss&&!sN){var d0=Math.round(ss.diff);h+='<p class="small muted" id="v3sNote">'+(d0>=1?(st==='snowball'?'Highest rate first would save about '+money0(d0)+' in interest. Lowest balance first clears whole debts sooner.':'Saves about '+money0(d0)+' in interest compared with lowest balance first.'):'Both orders cost about the same here. Lowest balance first clears whole debts sooner.')+'</p>';}
  h+=thisMonthHtml();
  h+='<div class="acts" style="grid-template-columns:1fr;margin-top:16px"><button class="btn" type="button" data-extra="1">Got extra this month?</button></div>';
  box.innerHTML=h;
}
(function(){ /* build the folded layout once */
  var tab=$('tab-plan');if(!tab||$('v3Plan'))return;
  var lead=document.createElement('div');lead.className='card v3plan';lead.id='v3Plan';
  var hdr=tab.querySelector('.sh');hdr.insertAdjacentElement('afterend',lead);
  function fold(id,title,ids){var dt=document.createElement('details');dt.className='fold';dt.id=id;dt.innerHTML='<summary><span>'+title+'</span>'+icon('chev')+'</summary><div class="foldb"></div>';var fb=dt.lastChild;ids.forEach(function(x){var el=$(x)||tab.querySelector(x);if(el)fb.appendChild(el);});return dt;}
  var chart=$('chartCard');
  var f1=fold('planMore','Try a different pace',['cmpCard','whatif','lblPre','presets','customBox','planCard']);
  chart.insertAdjacentElement('afterend',f1);
  var f2=fold('planTools','More tools: a stretch of time, month by month, a windfall',['perCard','schedCard','otCard','moreCard']);
  f1.insertAdjacentElement('afterend',f2);
  tab.insertBefore(chart,f1);
})();
var _renderPlan0=renderPlan;
renderPlan=function(){_renderPlan0();renderV3Plan();   /* pSub keeps its own line: the dated promise when the plan fits, the gentle 'needs $X more' when it doesn't */
  var pm=$('payMode');if(pm){var b=pm.querySelectorAll('button');if(b[0])b[0].textContent='Real minimums: they shrink as you pay';if(b[1])b[1].textContent='Same payment every month';}
  var cm=$('cmpMode');if(cm){var b2=cm.querySelectorAll('button');if(b2[0])b2[0].textContent='Real minimums';if(b2[1])b2[1].textContent='Same payment every month';}
  var ml=$('lblMode');if(ml)ml.textContent='How each month’s minimum is counted';
};
document.addEventListener('click',function(e){var t=e.target&&e.target.closest?e.target.closest('#v3Strat [data-s]'):null;if(!t)return;e.stopPropagation();var s=t.dataset.s;if(s===data.settings.strategy)return;data.settings.strategy=s;commit(s==='snowball'?'Extra now goes to the lowest balance first':'Extra now goes to the highest rate first');},true);

/* ---------- Debts tab: calm cards, plain words ---------- */
var _renderDebts0=renderDebts;
renderDebts=function(){_renderDebts0();
  var sN=v3SpreadN();
  document.querySelectorAll('#debts .badge').forEach(function(b){if(sN&&/for extra$/.test(b.textContent)){b.remove();return;}var m=/^(\d+)(st|nd|rd|th) for extra$/.exec(b.textContent);if(m)b.textContent=m[1]==='1'?'Extra goes here first':'Next in line: '+ord(+m[1]);});
  document.querySelectorAll('#debts .t-sub').forEach(function(s){s.textContent=s.textContent.replace(/% APR/g,'% interest').replace(/\bmin\b/,'minimum');});
  var sn=$('stratNote'),ss=stratSavings();if(sn&&sN){sn.textContent='Your pace spreads the extra so everything is paid off in '+plural(sN,'month')+'. Highest rate first and lowest balance first matter on plans that pay one debt at a time.';}else if(sn&&ss){var d0=Math.round(ss.diff);sn.textContent=(data.settings.strategy==='snowball'?'Lowest balance first: you clear whole debts sooner. '+(d0>=1?'Highest rate first would save about '+money0(d0)+' in interest.':''):'Highest rate first: '+(d0>=1?'saves about '+money0(d0)+' in interest compared with lowest balance first.':'costs about the same as lowest balance first here.'))+' This only decides where extra money goes.';}
  var sb=document.querySelector('#strat [data-s="snowball"]');if(sb)sb.textContent='Lowest balance first';var sa=document.querySelector('#strat [data-s="avalanche"]');if(sa)sa.textContent='Highest rate first';
};

/* ---------- plain words everywhere: "% interest", never a bare "% APR" ---------- */
whyOrderText=function(){
  var nu=nextUp(null),st=data.settings.strategy;if(!nu||!hasPlan())return '';var nm=shortName(nu.id),sN=v3SpreadN();
  if(sN)return 'Why this order: every real minimum is paid first, then the extra is '+spreadNote(sN)+'.';
  if(creditOn()&&creditWhy(nu.id))return 'Why this order: every real minimum is paid first, then extra goes to '+nm+': '+creditWhy(nu.id)+'.';
  return st==='snowball'?'Why this order: every real minimum is paid first, then extra goes to '+nm+', your smallest balance, so you clear whole debts sooner.':'Why this order: every real minimum is paid first, then extra goes to '+nm+' ('+nu.apr+'% interest, your highest rate), which costs the least interest.';
};
var _extraHtml0=extraHtml;
extraHtml=function(r,x){return _extraHtml0(r,x).replace(/% APR/g,'% interest');};

/* Ops 6c1b011f P1: hide (and make inert) the tab bar while any dialog is open, so it never paints over a sheet's buttons */
function v3SheetState(){var on=!!document.querySelector('dialog[open]')&&matchMedia('(max-width:699px)').matches;document.documentElement.classList.toggle('sheet-open',on);var t=$('tabs');if(t)t.inert=on;}
(function(){var sm=HTMLDialogElement.prototype.showModal;HTMLDialogElement.prototype.showModal=function(){sm.apply(this,arguments);v3SheetState();};
  document.querySelectorAll('dialog').forEach(function(d){d.addEventListener('close',v3SheetState);});v3SheetState();})();

/* ================= V3.1 credit limit + utilization (UI) + "Protect my credit score" (engine: creditExtra) ================= */
/* sample: every card's limit is an example $5,000 (labeled on the tiles) */
var _sampleData0=sampleData;
sampleData=function(){var d=_sampleData0();d.debts.forEach(function(x){if(x.kind==='card')x.limit=5000;});return d;};
function limOf(d){return d&&d.kind==='card'&&d.limit>0?d.limit:null;}
function limCards(){return data.debts.filter(function(d){return limOf(d)&&d.balance!==null;});}
/* whole percent that never rounds across a line: 29.6% shows 29%, not 30% */
function upct(p){var r=Math.round(p);[10,30,50,90].forEach(function(L){if(p<L&&r>=L)r=L-1;});return Math.max(0,r);}
function utilAll(bals){var b=0,l=0;limCards().forEach(function(d){l+=d.limit;b+=Math.max(0,bals?(bals[d.id]!=null?bals[d.id]:d.balance):d.balance);});return l>0?{bal:b,lim:l,p:100*b/l}:null;}
function ubar(p,id){
  return '<div class="ubar" role="img" aria-label="'+upct(p)+'% of the limit used"'+(id?' id="'+id+'"':'')+'><i style="width:'+Math.min(100,Math.max(0,p)).toFixed(1)+'%"'+(p>90?' class="hi"':'')+'></i><b class="mk" style="left:10%"></b><b class="mk" style="left:30%"></b></div>'+
    '<div class="ukey" aria-hidden="true"><span style="left:10%">10%</span><span style="left:30%">30%</span></div>';
}
var UTIL_HINT='Under 30% helps your score; under 10% is best.';
function utilLine(d){var p=100*Math.max(0,d.balance)/d.limit;return money0(d.balance)+' of '+money0(d.limit)+' used ('+upct(p)+'%)';}
/* next statement closing date with this day; pay a few (3) days before it so the payment posts first */
function closeDates(day){
  var t=today,y=t.getFullYear(),mo=t.getMonth();
  for(var k=0;k<3;k++){var c=new Date(y,mo+k,Math.min(day,dim(y,mo+k)));var by=addDays(c,-3);if(by>=t)return {close:c,by:by};}
  return null;
}
function reportLine(d){
  var m=v3Meta(d.id),L=limOf(d);if(!L||!m.close||!(d.balance>0)||d.balance<0.3*L-1e-9)return '';
  var x=Math.ceil(d.balance-(0.3*L-0.01)-1e-9);if(x<=0)return '';   /* leaves 1 cent+ under 30%: $3,200 on $5,000 -> pay $1,701, leaving $1,499 (29.98%) */var cd=closeDates(m.close);if(!cd)return '';
  return 'Pay '+money0(x)+' by '+dWk(cd.by)+' to report under 30%';
}
var KEEPOPEN='Keep paid-off cards open. Closing one shrinks your total limit and raises utilization. A small charge every few months keeps it active.';
/* month a balance series first gets under a line (k = month index in the plan rows), or null */
function crossK(rows,fn,L){for(var k=0;k<rows.length;k++){if(fn(rows[k])<L)return k;}return null;}
function monthOfK(k){if(k===null)return null;if(k===0)return 'now';var ctx=C.ctx;return ctx?dMY(ctx.ms(k)):null;}
function allP(r){var b=0,l=0;limCards().forEach(function(d){l+=d.limit;b+=Math.max(0,r.bal[d.id]!=null?r.bal[d.id]:d.balance);});return l?100*b/l:0;}
/* monthly payments that land on or before the promo's end: due dates (this card's due day) from today on; at least 1 while the promo is still running */
function promoPays(dueDay,end){var n=0,dd=cleanDay(dueDay||1);for(var k=0;k<121;k++){var y=today.getFullYear(),mo=today.getMonth()+k,dt=new Date(y,mo,Math.min(dd,dim(new Date(y,mo,1).getFullYear(),new Date(y,mo,1).getMonth())));if(dt<today)continue;if(dt>end)break;n++;}return Math.max(1,n);}
/* engine options for "Protect my credit score": card limits + deferred-interest promos (last month index) */
function creditOpt(){
  var lim={},promo={},n=0;
  data.debts.forEach(function(d){var L=limOf(d);if(L&&d.balance>0.005){lim[d.id]=L;n++;}
    if(d.tag==='promo'&&d.balance>0.005&&v3Meta(d.id).def==='yes'&&d.promoEnd){var e=parseISO(d.promoEnd);if(e&&e>=today)promo[d.id]=promoPays(d.dueDay,e);}});
  return n?{lim:lim,promo:promo}:null;
}
/* the toggle applies to every simulation that does not say otherwise (o.credit===false = normal order) */
var _simulate0=simulate;
var V3SIM=0;
simulate=function(debts,o){
  o=o||{};
  if(o.credit===undefined&&V3.credit){var cr=creditOpt();if(cr){
    o=Object.assign({},o,{credit:cr});
    /* Finance Dude: with the toggle on, a months pace (level pays) becomes one debt at a time at the same monthly total */
    if(o.levelPays){var tot=0;Object.keys(o.levelPays).forEach(function(k){tot+=Math.max(0,+o.levelPays[k]||0);});o.payment=tot+Math.max(0,+o.extraMonthly||0);o.strategy=data.settings.strategy;delete o.levelPays;delete o.extraMonthly;}
  }}
  else if(o.credit===false){o=Object.assign({},o);delete o.credit;}
  V3SIM++;try{return _simulate0(debts,o);}finally{V3SIM--;}
};
function creditOn(){return !!(V3.credit&&creditOpt());}
/* Month-1 post-interest, post-minimum balance + due (matches simulate() right before creditExtra runs) */
function creditM1(d,bal,apr){
  var b=Math.max(0,bal!=null?bal:(d?d.balance||0:0)),a=Math.max(0,apr!=null?apr:(d?d.apr||0:0));
  var im=b*a/1200,b0=b+im,mn=d?minDue({min:(d.min!=null&&d.min>0)?d.min:null},b0,im):minDue({min:null},b0,im);
  return {bal:Math.max(0,b0-mn),due:mn};
}
/* why a debt is elevated by Protect my credit score in Month 1 (null if not elevated -> normal order applies) */
function creditTier(id,bal,apr){
  var cr=creditOpt();if(!cr)return null;
  var d=debtById(id),L=cr.lim[id],pr=cr.promo[id],m1=creditM1(d,bal,apr),b1=m1.bal;
  if(b1<=1e-9)return null;
  if(pr!=null&&pr>=1&&m1.due*(pr-1)<b1-1e-9)return {k:0,n:pr,kind:'promo',end:d&&d.promoEnd};
  if(L>0){var lines=[0.9,0.5,0.3];for(var i=0;i<3;i++){if(b1>=lines[i]*L-1e-9)return {k:i+1,n:b1-(lines[i]*L-0.01),kind:'util',line:lines[i],L:L,b1:b1};}}
  return null;
}
/* the order extra goes in Month 1 under creditExtra (first dollar): at-risk deferred promos, then 90% / 50% / 30% lines
   evaluated on Month-1 post-interest, post-minimum balances (fewest dollars first, ties -> higher APR), then normal order. */
function creditRank(list,st){
  var g=[],rest=[];
  list.forEach(function(x){var t=creditTier(x.id,x.bal,x.apr);if(t)g.push({x:x,k:t.k,n:t.n});else rest.push(x);});
  g.sort(function(a,b){return a.k-b.k||(Math.abs(a.n-b.n)>1e-6?a.n-b.n:b.x.apr-a.x.apr);});
  return g.map(function(c){return c.x;}).concat(_orderDebts0(rest,st));
}
var _orderDebts0=orderDebts;
orderDebts=function(list,st){return (V3SIM===0&&creditOn())?creditRank(list,st):_orderDebts0(list,st);};
/* reason text only when Protect my credit score actually elevates this debt; '' lets callers fall back to highest rate / smallest balance */
function creditWhy(id,mode){
  var d=debtById(id),cr=creditOpt();if(!d||!cr)return '';
  if(mode==='windfall'){
    var pr=cr.promo[id],L=cr.lim[id],mn=v3Min(d);
    if(pr!=null&&pr>=1&&mn*pr<d.balance-1e-9){var pe=d.promoEnd?parseISO(d.promoEnd):null;return 'its 0% promo ends '+(pe?dMYs(pe):'soon')+' and minimums won’t clear it in time';}
    if(L>0&&d.balance>=0.3*L-1e-9)return 'it’s at '+upct(100*d.balance/L)+'% of its limit, and Protect my credit score brings that down first';
    return '';
  }
  var t=creditTier(id);if(!t)return '';
  if(t.kind==='promo'){var pe2=t.end?parseISO(t.end):null;return 'its 0% promo ends '+(pe2?dMYs(pe2):'soon')+' and minimums won’t clear it in time';}
  return 'it’s at '+upct(100*Math.max(d.balance,t.b1)/t.L)+'% of its limit, and Protect my credit score brings that down first';
}
/* both orders at the same monthly total (the current plan's), one debt at a time */
function creditCompare(){
  var c=C.cur,cr=creditOpt();if(!c||c.never||c.invalid||!cr||!Object.keys(cr.lim).length||!(c.payment>0)||c.def.kind==='min')return null;
  var st=data.settings.strategy,P=c.payment;
  var a=simulate(C.inp,{payment:P,strategy:st,credit:false}),b=simulate(C.inp,{payment:P,strategy:st,credit:cr});
  if(a.never||b.never)return null;
  var r={P:P,extra:b.totalInterest-a.totalInterest,all:[monthOfK(crossK(a.rows,allP,30)),monthOfK(crossK(b.rows,allP,30))],cards:[]};
  limCards().forEach(function(d){if(!(d.balance>0))return;var f=function(row){return 100*Math.max(0,row.bal[d.id]||0)/d.limit;};
    r.cards.push({id:d.id,name:shortName(d.id),a:monthOfK(crossK(a.rows,f,30)),b:monthOfK(crossK(b.rows,f,30))});});
  return r;
}
function creditCompareHtml(){
  if(C.cur&&C.cur.def&&C.cur.def.kind==='min')return '<p class="small muted" id="crMin">Protecting your score needs money beyond the minimums. Pick a pace with extra to use it.</p>';
  var r=creditCompare();if(!r)return '';
  var mo=function(x){return x==='now'?'already under':(x||'not in 10 years');};
  var months=C.cur.def.kind==='months',amt=money0(Math.ceil(r.P));
  var cost=r.extra>=0.5?'costs +'+money0(r.extra)+' in interest':(r.extra<=-0.5?'saves '+money0(-r.extra)+' in interest':'costs no extra interest');
  var h='<p class="small" id="crCost">'+(months&&!creditOn()?'Paying one debt at a time at '+amt+'/mo, protecting your score '+cost+'.':'At '+amt+' a month, one debt at a time, protecting your score '+cost+' compared with your usual order.')+'</p><ul class="crl small muted" id="crList">';
  function when(b,a){return b==='now'&&a==='now'?'already under':(b===a?mo(b)+' either way':mo(b)+' instead of '+mo(a));}
  h+='<li>Overall under 30%: '+when(r.all[1],r.all[0])+'</li>';
  r.cards.forEach(function(c){h+='<li>'+esc(c.name)+' under 30%: '+when(c.b,c.a)+'</li>';});
  return h+'</ul>';
}
/* ---- Debts: tiles + overall line ---- */
var _renderDebtsV3=renderDebts;
renderDebts=function(){
  _renderDebtsV3();
  var box=$('debts');if(!box)return;
  var ov=$('utilAll');if(!ov){ov=document.createElement('div');ov.id='utilAll';ov.className='uall';box.parentNode.insertBefore(ov,box);}
  var u=utilAll();
  ov.innerHTML=u?'<div class="lab">Credit used</div><p class="uall-t"><b class="num">'+upct(u.p)+'%</b> of your card limits ('+money0(u.bal)+' of '+money0(u.lim)+(data.sample?', example limits':'')+')</p>'+ubar(u.p,'ubAll')+'<p class="small muted">'+UTIL_HINT+'</p>':'';
  ov.hidden=!u;
  box.querySelectorAll('.tile[data-open]').forEach(function(t){
    var d=debtById(t.dataset.open);if(!d||d.kind!=='card')return;
    var L=limOf(d),h='',paid=d.balance!==null&&d.balance<=0.005;
    if(L&&d.balance!==null){
      var p=100*Math.max(0,d.balance)/L;
      h+='<div class="t-util"><div class="t-ul num">'+utilLine(d)+(data.sample?' · example limit':'')+'</div>'+ubar(p)+'<div class="small t-uk">'+UTIL_HINT+'</div>';
      if(p>90)h+='<div class="t-flag" role="note">Over 90% of the limit. Bringing this down helps your score most.</div>';
      var rl=reportLine(d);if(rl)h+='<div class="t-rep">'+esc(rl)+'</div>';
      h+='</div>';
    }
    if(paid)h+='<div class="t-keep small">'+KEEPOPEN+'</div>';
    if(h){var w=document.createElement('div');w.innerHTML=h;var row=t.querySelector('.t-row');while(w.firstChild)t.insertBefore(w.firstChild,row);}
    if(!L){var a=document.createElement('button');a.type='button';a.className='lnk addlim';a.dataset.addlim=d.id;a.textContent='Add limit';a.setAttribute('aria-label','Add the credit limit for '+d.name);t.insertAdjacentElement('afterend',a);}
  });
};
document.addEventListener('click',function(e){var b=e.target&&e.target.closest?e.target.closest('[data-addlim]'):null;if(!b)return;e.preventDefault();e.stopPropagation();
  openDebt(b.dataset.addlim);setTimeout(function(){var f=$('eLim');if(f){f.focus({preventScroll:false});}},60);},true);
/* ---- Plan: overall + each card, and the toggle with what it costs ---- */
var _renderV3Plan31=renderV3Plan;
renderV3Plan=function(){
  _renderV3Plan31();
  var box=$('v3Plan');if(!box||box.hidden)return;var u=utilAll();
  if(!u){   /* no card has a limit: no %, no toggle; one plain line if there are cards at all */
    if(data.debts.some(function(d){return d.kind==='card'&&d.balance>0;})){var w0=document.createElement('p');w0.className='small muted';w0.id='planUtilNone';w0.textContent='Add your card limits on Accounts to see how much of your credit you’re using.';var a0=box.querySelector('#v3sNote')||box.querySelector('#v3Strat')||box.querySelector('.psub');if(a0)a0.insertAdjacentElement('afterend',w0);}
    return;}
  var h='<div class="v3util" id="planUtil"><div class="lab" style="margin-top:18px">Credit used</div><p class="uall-t" id="planUtilAll"><b class="num">'+upct(u.p)+'%</b> of your card limits</p>'+ubar(u.p)+'<ul class="crl small" id="planUtilCards">';
  limCards().forEach(function(d){h+='<li><span>'+esc(shortName(d.id))+'</span> <span class="muted num">'+utilLine(d)+'</span>'+(100*d.balance/d.limit>90?' <b class="t-flag-i">over 90%</b>':'')+'</li>';});
  h+='</ul>';
  if(creditOpt()){
    h+='<label class="crtog"><input type="checkbox" id="crTog"'+(V3.credit?' checked':'')+'> <span><b>Protect my credit score</b><small class="muted">Extra goes first to cards over 90%, then 50%, then 30% of their limit, then back to your usual order.</small></span></label>';
    h+=creditCompareHtml();
    if(creditOn()&&C.cur&&C.cur.def&&C.cur.def.kind==='months')h+='<p class="small" id="crSwitch">With this on, your pace pays one debt at a time at the same '+money0(Math.ceil(C.cur.payment))+' a month, so the extra can go where it helps your score. Turn it off to spread the extra again.</p>';
    else if(v3SpreadN())h+='<p class="small muted" id="crSpread">Your pace spreads the extra across every debt. Turn this on to pay one debt at a time at the same monthly amount instead.</p>';
  }
  h+='</div>';
  var tm=box.querySelector('.psub');var w=document.createElement('div');w.innerHTML=h;var el=w.firstChild;
  var after=box.querySelector('#v3sNote')||box.querySelector('#v3Strat')||tm;if(after)after.insertAdjacentElement('afterend',el);else box.appendChild(el);
};
document.addEventListener('change',function(e){if(e.target&&e.target.id==='crTog'){V3.credit=e.target.checked?true:undefined;if(!V3.credit)delete V3.credit;v3Save();renderAll();var t=$('crTog');if(t)t.focus({preventScroll:true});}});
/* ---- Today: overall %, when it drops under 30% / 10% on this plan, and this paycheck's milestones ---- */
function utilTodayHtml(cl){
  var u=utilAll();if(!u)return '';
  var h='<div class="tutil" id="todayUtil"><p class="small"><b>Credit used: '+upct(u.p)+'%</b> of your card limits.';
  var rows=C.cur&&C.cur.sim&&C.cur.sim.rows;
  if(rows&&rows.length){[30,10].forEach(function(L){if(u.p<L)return;var k=crossK(rows,allP,L);var mo=monthOfK(k);if(mo&&mo!=='now')h+=' Under '+L+'% by '+mo+' on this plan.';});}
  h+='</p>';
  var ms=[];
  cycleItems(cl).forEach(function(it){if(it.checked||it.fixed)return;var d=debtById(it.id),L=limOf(d);if(!L||!(d.balance>0))return;
    var b0=d.balance,b1=Math.max(0,b0-it.amount);
    [10,30].some(function(t){if(b0>=t/100*L&&b1<t/100*L){ms.push('This payment gets '+shortName(d.id)+' under '+t+'%.');return true;}return false;});});
  if(ms.length)h+='<p class="small ac" id="utilMs">'+esc(ms.join(' '))+'</p>';
  return h+'</div>';
}
var _payBreakHtml31=payBreakHtml;
payBreakHtml=function(cl){var h=_payBreakHtml31(cl);return h.replace(/<\/div>$/,utilTodayHtml(cl)+'</div>');};
document.addEventListener('input',function(e){var t=e.target;if(t&&t.id&&/^(od|e)Lim$/.test(t.id)&&t.value){var n=$(t.id+'-n');if(n)n.hidden=true;}});
/* Today insight: when Protect my credit score elevates the top debt, say why instead of "(highest rate)" */
var _renderInsight31=renderInsight;
renderInsight=function(){
  _renderInsight31();
  if(!creditOn()||C.debtFree)return;
  var o=nextUp(null),w=o?creditWhy(o.id):'';if(!w)return;
  var p=$('insight')&&$('insight').querySelector('p');
  if(p)p.innerHTML=p.innerHTML.replace(/ first \((highest rate|smallest balance)\)\./,' first ('+esc(w)+').');
};
/* Compare payoff timelines + planNote: with toggle on, months paces run one debt at a time so show Month-1 rollover pays */
var _cmpRow31=cmpRow;
cmpRow=function(def){
  var k=def[0],sc=C.sc&&C.sc[k];
  if(!creditOn()||!sc||!sc.level)return _cmpRow31(def);
  var b0=sc.bound;sc.level=false;sc.bound=[];
  try{return _cmpRow31(def);}finally{sc.level=true;sc.bound=b0;}
};
var _planNote31=planNote;
planNote=function(c){
  if(!c||c.invalid||!creditOn()||c.def.kind==='min')return _planNote31(c);
  return 'With Protect my credit score on, pays '+money0(Math.ceil(c.payment))+' a month one debt at a time (cards over 90%, 50%, then 30% first) and rolls freed-up payments forward.';
};
/* Shared lump-sum windfall allocator today ("Got extra this month?" + #otCard):
   0) deferred-interest promo ONLY when due*pr < bal, up to shortfall (bal - due*pr);
   1-3) 90% / 50% / 30% lines (fewest dollars first, ties -> higher APR);
   4) remainder in usual avalanche/snowball order. */
function windfallAlloc(inp,x,st){
  var cr=creditOpt()||{lim:{},promo:{}},lim=cr.lim||{},pr=cr.promo||{};
  var act=inp.filter(function(d){return d.balance>0.005;}).map(function(d){
    var dd=debtById(d.id);return {id:d.id,bal:d.balance,apr:d.apr||0,due:dd?v3Min(dd):minDue({min:d.min},d.balance+d.balance*(d.apr||0)/1200,d.balance*(d.apr||0)/1200),pm:0,why:null,line:null};
  });
  var left=Math.max(0,x),paid=0,ord=[];
  function pay(a,amt,why,linePct,limVal){
    var p=Math.min(left,amt,a.bal);if(!(p>0.004))return;
    p=Math.min(left,a.bal,Math.round(p*100)/100);if(!(p>0.004))return;
    a.bal=Math.max(0,Math.round((a.bal-p)*100)/100);
    a.pm=Math.round((a.pm+p)*100)/100;
    left=Math.max(0,Math.round((left-p)*100)/100);
    paid=Math.round((paid+p)*100)/100;
    if(!a.why)a.why=why;
    if(why==='util'&&linePct&&limVal&&a.bal<(linePct/100)*limVal-1e-9)a.line=linePct;
    if(ord.indexOf(a.id)<0)ord.push(a.id);
  }
  act.filter(function(a){return pr[a.id]!=null&&pr[a.id]>=1&&a.due*pr[a.id]<a.bal-1e-9;})
    .sort(function(a,b){return pr[a.id]-pr[b.id];})
    .forEach(function(a){if(left>0.004){var sf=Math.ceil((a.bal-a.due*pr[a.id])*100-1e-9)/100;pay(a,sf,'promo',null,0);}});
  [0.9,0.5,0.3].forEach(function(L){
    act.filter(function(a){return lim[a.id]>0&&a.bal>=L*lim[a.id]-1e-9;})
      .map(function(a){return {a:a,need:a.bal-(L*lim[a.id]-0.01)};})
      .sort(function(a,b){return Math.abs(a.need-b.need)>1e-6?a.need-b.need:b.a.apr-a.a.apr;})
      .forEach(function(c){if(left>0.004){var amt=Math.ceil(c.need*100-1e-9)/100;pay(c.a,amt,'util',Math.round(L*100),lim[c.a.id]);}});
  });
  _orderDebts0(act.filter(function(a){return a.bal>0.005;}),st).forEach(function(a){if(left>0.004)pay(a,a.bal,'norm',null,0);});
  var byId={};act.forEach(function(a){byId[a.id]=a;});
  var hits=[];
  ord.forEach(function(id){
    var a=byId[id],d=inp.filter(function(q){return q.id===id;})[0];
    if(d)d.balance=a.bal;
    hits.push({id:id,amt:a.pm,paid:a.bal<0.005,apr:a.apr,why:a.why,line:a.line});
  });
  return {hits:hits,left:left,paid:paid};
}
function windfallWhy(h){
  if(h.why==='promo'||h.why==='util'){var w=creditWhy(h.id,'windfall');if(w)return w;}
  if(data.settings.strategy==='snowball')return (h.apr?h.apr+'% interest, ':'')+'your smallest balance';
  return h.apr?h.apr+'% interest, your highest rate':'0% interest';
}
var _extraCalc31=extraCalc;
extraCalc=function(x){
  if(!creditOn())return _extraCalc31(x);
  var c=C.cur;if(!c||!c.sim||c.invalid)return {bad:'Fix the plan first.'};
  var st=data.settings.strategy,inp=C.inp.map(function(d){return {id:d.id,balance:d.balance,apr:d.apr,min:d.min};});
  var w=windfallAlloc(inp,x,st);
  var opt=c.def.kind==='min'?{strategy:st}:{payment:c.payment,strategy:st};
  var base=simulate(C.inp.map(function(d){return {id:d.id,balance:d.balance,apr:d.apr,min:d.min};}),opt),sim2=simulate(inp,opt);
  var mv=(base.never||sim2.never)?null:Math.max(0,base.months-sim2.months),sv=(base.never||sim2.never)?null:Math.max(0,base.totalInterest-sim2.totalInterest);
  return {hits:w.hits,left:w.left,months:mv,saved:sv,wasNever:base.never,nowOk:!sim2.never,credit:true};
};
var _extraHtml31=extraHtml;
extraHtml=function(r,x){
  if(!r||r.bad||!r.credit||!r.hits||!r.hits.length)return _extraHtml31(r,x);
  var top=r.hits[0],w=windfallWhy(top),h='';
  if(r.hits.length===1){
    h+='<p class="ex-hit"><b>Put it on '+esc(shortName(top.id))+'</b>'+(w?' ('+esc(w)+')':'')+'.'+(top.paid?' That clears that debt.':'')+'</p>';
  }else{
    var rest=r.hits.slice(1).map(function(q){return esc(shortName(q.id))+' ('+money2(q.amt)+(q.paid?', paid off':'')+')';}).join(', ');
    if(top.paid)h+='<p class="ex-hit"><b>Put '+money2(top.amt)+' on '+esc(shortName(top.id))+'</b>'+(w?' ('+esc(w)+')':'')+'. It clears that debt and the rest goes to '+rest+'.</p>';
    else{
      var stop=top.why==='util'&&top.line?'brings it under '+top.line+'% of its limit':(top.why==='promo'?'covers the promo shortfall so minimums clear it in time':w);
      h+='<p class="ex-hit"><b>Put '+money2(top.amt)+' on '+esc(shortName(top.id))+'</b>'+(stop?' ('+esc(stop)+')':'')+', and the rest to '+rest+'.</p>';
    }
  }
  if(r.wasNever&&r.nowOk)h+='<p class="ex-hit"><b>This makes your plan possible.</b></p>';
  else if(r.months!==null){h+='<p class="ex-hit">'+(r.months>0?'You’d be debt-free <b>'+plural(r.months,'month')+' sooner</b>':'Your debt-free date stays the same')+' and save about <b>'+money0(r.saved)+'</b> in interest.'+(estItems().length?' <span class="chip est">Estimate</span>':'')+'</p>';}
  if(r.left>0.005)h+='<p class="small muted">'+money0(r.left)+' is more than you owe on cards and loans.</p>';
  return h;
};
var _renderOT31=renderOT;
renderOT=function(){
  _renderOT31();
  if(creditOn()&&$('otNote'))$('otNote').innerHTML+=' With Protect my credit score on, cards over 30% drop under 30% first before the rest moves on.';
};
var _runOT31=runOT;
runOT=function(){
  if(!creditOn())return _runOT31();
  var p=parseMoney($('otAmt').value,{required:true});
  if(!p.ok||p.val<=0){$('otErr').textContent=p.ok?'Type how much extra you got, like 1000':p.err;$('otAmt').setAttribute('aria-invalid','true');$('otRes').innerHTML='';C.otHits=null;return;}
  $('otErr').textContent='';$('otAmt').removeAttribute('aria-invalid');
  var c=C.cur;if(!c||!c.sim){$('otRes').textContent='Fix the plan first.';return;}
  var x=p.val,st=data.settings.strategy,inp=C.inp.map(function(d){return {id:d.id,balance:d.balance,apr:d.apr,min:d.min};});
  var w=windfallAlloc(inp,x,st),hits=w.hits,left=w.left;
  var sim2=simulate(inp,c.def.kind==='min'?{strategy:st}:(c.level?{levelPays:c.pays}:{payment:c.payment,strategy:st}));
  var line;
  if(c.never&&!sim2.never)line='This makes the plan possible: debt gets paid off by '+dMYs(addMonths(today,sim2.months))+'.';
  else if(c.never)line='Still not enough to beat the interest. A bit more would help.';
  else{var mv=c.months-sim2.months,sv=c.interest-sim2.totalInterest;line=(mv>0?'Finish moves up '+mv+' month'+(mv===1?'':'s'):'Finish date stays the same')+' · saves '+money0(Math.max(0,sv))+' interest';}
  var extra=left>0.005?'<li>'+money0(left)+' is more than you owe on cards and loans. Everything gets paid off.</li>':'';
  $('otRes').innerHTML='<div>'+esc(line)+'</div><ul>'+hits.map(function(h){
    var tag=h.paid?' (paid off)':(h.why==='util'&&h.line?' (brings under '+h.line+'%)':(h.why==='promo'?' (promo shortfall)':''));
    return '<li>'+esc(shortName(h.id))+': '+money2(h.amt)+tag+'</li>';
  }).join('')+extra+'</ul><div style="margin-top:10px"><button class="btn" type="button" id="otSave">Save this to my balances</button></div>';
  C.otHits=hits;C.otX=x;
};
