/* ===== Tabs, events, init ===== */
function renderEmpty(t){
  var box=$(t==='today'?'emptyToday':'emptyPlan');
  box.innerHTML='<div class="empty"><div class="mark" aria-hidden="true">'+LOGO_SVG+'</div><h2>Add your first debt</h2><p class="muted" style="margin-top:8px">Your plan, paycheck view and payoff dates show up here once you add a card or loan.</p><div class="btns" style="display:grid;gap:10px;margin-top:20px"><button class="btn primary" type="button" id="emptySetup" style="min-height:52px">Set up with guided steps</button><button class="btn" type="button" id="emptyAdd" style="min-height:52px">Add a card or loan</button>'+(sampleAllowed()?'<button class="btn" type="button" id="emptySample" style="min-height:52px">Try with sample data</button>':'')+'</div></div>';
}
function showTab(t){
  if(TABS.indexOf(t)<0)t='today';
  data.settings.tab=t;save();
  TABS.forEach(function(k){$('tab-'+k).hidden=(k!==t);});
  document.querySelectorAll('#tabs button').forEach(function(b){if(b.dataset.go===t)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
  if(!REDUCED)heroPrev={};   /* V41-14: opening a screen replays the count-up and the ring fill (reduced motion: final numbers at once) */
  renderTab(t);window.scrollTo(0,0);
}
function renderTab(t){
  var empty=!hasPlan();document.body.classList.toggle('nodebt',empty&&(t==='today'||t==='plan'));
  document.body.classList.toggle('isample',!!data.sample);
  if(empty&&(t==='today'||t==='plan')){renderEmpty(t);deskSync(t);return;}
  if(t==='today')renderToday();else if(t==='plan')renderPlan();else if(t==='debts')renderDebts();else renderMoney();
  deskSync(t);
}
function renderAll(){
  var s=data.settings;if(expirePromos(data))save();
  if(s.scenario!=='auto')snapToScenario(s.scenario);
  compute();renderTab(s.tab);
}
function syncInputs(){
  var s=data.settings;$('customVal').value=s.customMode==='amount'?s.customAmount:s.customMonths;
  $('cStart').value=s.customStart||iso(today);$('cEnd').value=s.customEnd||iso(addDays(today,30));
  $('cStart').min=iso(today);
}
function focusWin(){$('perCard').scrollIntoView({behavior:REDUCED?'auto':'smooth',block:'start'});}
/* theme */
function applyLook(m){m=m==='c'?'c':'b';document.documentElement.setAttribute('data-look',m);try{localStorage.setItem(TKEY,m);}catch(e){}
  var tc=$('tcLook');if(tc)tc.setAttribute('content',m==='c'?'#ffffff':'#0d131d');
  document.querySelectorAll('#themeSeg button').forEach(function(b){b.setAttribute('aria-pressed',String(b.dataset.lookPick===m));});}
function applyTheme(m){applyLook(m==='light'||m==='c'?'c':'b');}   /* old name, kept so older saves and test pages still work */
/* clicks */
document.addEventListener('click',function(e){
  var t=e.target.closest('[data-go],[data-ck],[data-open],[data-sc],[data-cmp],[data-cmpgo],[data-cmpx],[data-per],[data-cm],[data-s],[data-look-pick],[data-pm],[data-edit],#fullReset,#winPrev,#winNext,#undoBtn,#otSave,#pdEdit,#logOther,#logBtn,#addDebt,#expBtn,#impBtn,#deleteBtn,#clearSample,#clearSample2,#emptySetup,#emptySample,#emptyAdd,#replayOnb,#otGo');if(!t)return;
  var s=data.settings;
  if(t.dataset.go){showTab(t.dataset.go);}
  else if(t.dataset.cmpgo){showTab('plan');}
  else if(t.dataset.ck!==undefined){toggleCheck(t.dataset.ck);}
  else if(t.dataset.open){openDebtSheet(t.dataset.open);}
  else if(t.dataset.cmpx){var ck=t.dataset.cmpx;cmpOpen[ck]=!cmpOpen[ck];renderCompare();var tb=document.querySelector('[data-cmpx="'+ck+'"]');if(tb)tb.focus({preventScroll:true});}
  else if(t.dataset.sc||t.dataset.cmp){var k=t.dataset.sc||t.dataset.cmp;s.scenario=k;if(k!=='auto')snapToScenario(k);save();offset=0;renderAll();}
  else if(t.dataset.per){var p=t.dataset.per;s.period=p;offset=0;if(p==='custom'&&!$('cStart').value){$('cStart').value=s.customStart||iso(today);$('cEnd').value=s.customEnd||iso(addDays(today,30));}save();renderAll();if(p!=='full')focusWin();}
  else if(t.dataset.cm){s.customMode=t.dataset.cm;$('customVal').value=t.dataset.cm==='amount'?s.customAmount:s.customMonths;setErr('customVal','');$('customErr').textContent='';snapToScenario('custom');save();renderAll();}
  else if(t.dataset.s){s.strategy=t.dataset.s;save();renderAll();}
  else if(t.dataset.lookPick){applyLook(t.dataset.lookPick);}
  else if(t.dataset.pm){s.respectMin=t.dataset.pm==='real';save();renderAll();}
  else if(t.dataset.edit){openEdit(t.dataset.edit);}
  else if(t.id==='fullReset'){s.period='full';offset=0;save();renderAll();}
  else if(t.id==='winPrev'){if(offset>0){offset--;renderAll();}}
  else if(t.id==='winNext'){offset++;renderAll();}
  else if(t.id==='undoBtn')undoLast();
  else if(t.id==='otSave')saveOT();
  else if(t.id==='otGo')runOT();
  else if(t.id==='pdEdit')openPayday();
  else if(t.id==='logOther'||t.id==='logBtn')openLog();
  else if(t.id==='addDebt')openDebt(null);
  else if(t.id==='expBtn')openBackup('export');
  else if(t.id==='impBtn')openBackup('import');
  else if(t.id==='replayOnb'){openOnboarding(0);}
  else if(t.id==='deleteBtn')wipeAll('All your data was deleted');
  else if(t.id==='clearSample'||t.id==='clearSample2')wipeAll('Example data cleared');
  else if(t.id==='emptySetup'){openOnboarding('freq');}
  else if(t.id==='emptySample')loadSample();
  else if(t.id==='emptyAdd')openDebt(null);
});
/* custom plan + dates + pay date */
$('customVal').addEventListener('input',function(){
  var s=data.settings,amt=s.customMode==='amount';
  var p=parseMoney(this.value,{required:true,min:amt?0:1,max:amt?1e6:120,whole:!amt,unit:amt?'dollars':'months'});
  if(!p.ok){$('customErr').textContent=p.err;this.setAttribute('aria-invalid','true');return;}
  $('customErr').textContent='';this.removeAttribute('aria-invalid');
  if(amt)s.customAmount=p.val;else s.customMonths=p.val;
  snapToScenario('custom');save();renderAll();
});
function dateChange(){
  var s=data.settings;s.customStart=$('cStart').value;s.customEnd=$('cEnd').value;
  var a=parseISO(s.customStart),b=parseISO(s.customEnd),msg='';
  if(!a||!b)msg='Pick both dates.';else if(!(b>a))msg='The end date has to be after the start date.';
  $('cErr').textContent=msg;$('cStart').setAttribute('aria-invalid',msg?'true':'false');$('cEnd').setAttribute('aria-invalid',msg?'true':'false');
  if(!msg){$('cStart').removeAttribute('aria-invalid');$('cEnd').removeAttribute('aria-invalid');}
  save();renderAll();
}
$('cStart').addEventListener('change',dateChange);$('cEnd').addEventListener('change',dateChange);
$('payDate').addEventListener('change',function(){
  var d=parseISO(this.value);if(!d){$('payErr').textContent='Pick a real date';return;}
  $('payErr').textContent='';data.settings.payAnchor=iso(d);data.settings.payEst=false;offset=0;commit();
});
$('otAmt').addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();runOT();}});
/* sliders: light update while dragging, full render on release */
var slRaf=0;
function onSlide(){
  var s=data.settings;
  s.sl={ot:parseFloat($('slOt').value)||0,rentPct:parseFloat($('slRent').value)||0,extra:parseFloat($('slExtra').value)||0};
  s.scenario='auto';
  if(!slRaf)slRaf=requestAnimationFrame(function(){slRaf=0;liveWhatIf();});
}
['slOt','slRent','slExtra'].forEach(function(id){
  $(id).addEventListener('input',onSlide);
  $(id).addEventListener('change',function(){onSlide();cancelAnimationFrame(slRaf);slRaf=0;save();renderAll();});
});
/* keyboard on the debt tile list is native (buttons) */
document.addEventListener('keydown',function(e){if(e.key==='Escape'){var o=$('onb');if(o.open){e.preventDefault();}}});
$('onb').addEventListener('cancel',function(e){e.preventDefault();});
/* init */
load();
if(firstRun)silentWinsInit();
function silentWinsInit(){compute();}
save();syncInputs();
applyLook(document.documentElement.getAttribute('data-look'));
if(data.settings.scenario!=='auto')snapToScenario(data.settings.scenario);
compute();
if(!firstRun){pruneWins();silentWins();}
showTab(data.settings.tab);
if(!data.settings.onboarded)openOnboarding(0);
/* optional: when served over https, a tiny same-origin service worker lets the page open offline after the first visit */
/* service worker registration and updates: see mobile.js */
/* clear a field's error as soon as the person edits it */
document.addEventListener('input',function(e){var el=e.target;if(!el||!el.id)return;var er=document.getElementById(el.id+'-e');if(er&&er.textContent){er.textContent='';el.removeAttribute('aria-invalid');}});
