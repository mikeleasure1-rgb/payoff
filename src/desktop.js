/* ===== Desktop layout (presentation only) =====
   >= 1100px: left sidebar (nav + total owed + debt-free date) | content | right rail (the same Next payday / Do this today / Pay these card).
   768-1099px: two columns of cards, the bottom tab bar stays.
   Nothing here does money math: the rail is the existing #payCard node moved into #rail and drawn by renderPayCard(); the sidebar reads C.total / C.df / C.debtFree from compute(). */
/* tablet/desktop layouts need width AND height (same query as the CSS), so a landscape phone such as 844x390 keeps the phone layout */
function isWide(){return window.matchMedia?window.matchMedia('(min-width:768px) and (min-height:500px)').matches:window.innerWidth>=768&&window.innerHeight>=500;}
var DESK={mq3:(window.matchMedia?window.matchMedia('(min-width:1100px)'):null),opened:false};
function isDesk3(){return !!(DESK.mq3&&DESK.mq3.matches);}
function renderSide(){
  var el=$('sideTop');if(!el)return;
  var c=C.cur,date=!C.debtFree&&c&&!c.never&&C.df&&C.df.date?C.df.date:null;
  var v=C.debtFree?'Done':(date?dMYs(date):(c&&c.never?'Not yet':'—'));
  var sub=date?(plural(c.months,'month')+' to go'+(estItems().length?' · est.':'')):'';
  el.innerHTML='<div class="side-brand"><span>Payoff</span></div>'
    +'<div class="side-sum" role="group" aria-label="Where you stand"><div class="lab"><span class="l-long">Left to pay on cards and loans</span><span class="l-short">Owed</span></div><div class="side-n num">'+money0(C.total)+'</div>'
    +'<div class="lab" style="margin-top:14px">Debt-free</div><div class="side-d num">'+esc(v)+'</div>'+(sub?'<div class="small muted">'+esc(sub)+'</div>':'')+'</div>';
}
function deskSync(t){
  var rail=$('rail'),pc=$('payCard'),on=isDesk3()&&hasPlan();
  document.body.classList.toggle('desk3',isDesk3());document.body.classList.toggle('norail',!on);
  rail.hidden=!on;
  if(on){
    if(pc.parentNode!==rail)rail.appendChild(pc);
    if(t!=='today')renderPayCard();           /* Today already drew it; other tabs draw it with the same function */
    var d=$('payDet');if(d&&!DESK.opened){d.open=true;DESK.opened=true;}   /* "everything due" is open by default in the rail */
    renderSide();
  }else{
    if(pc.parentNode===rail)$('tab-today').insertBefore(pc,$('ringCard'));
    $('sideTop').innerHTML='';
  }
}
/* keep the chart and the layout right when the window is resized or rotated */
var deskRaf=0;
function deskResize(){
  if(deskRaf)return;
  deskRaf=requestAnimationFrame(function(){deskRaf=0;
    if(!data||!data.settings)return;
    var t=data.settings.tab;
    if((isDesk3()&&hasPlan())===$('rail').hidden||isDesk3()!==document.body.classList.contains('desk3')){renderTab(t);return;}
    var bw=$('chartBox')?$('chartBox').clientWidth:0;
    if(t==='plan'&&hasPlan()&&bw>0&&isWide()&&Math.abs(Math.min(1100,Math.round(bw))-CHARTW)>6)renderChart();
    else if(t==='plan'&&hasPlan()&&!isWide()&&CHARTW!==320&&bw>0)renderChart();
  });
}
window.addEventListener('resize',deskResize);
if(window.ResizeObserver&&$('chartBox')){try{new ResizeObserver(deskResize).observe($('chartBox'));}catch(e){}}
if(DESK.mq3&&DESK.mq3.addEventListener)DESK.mq3.addEventListener('change',deskResize);
