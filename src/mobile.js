/* ===== v2.2 mobile: install, Android Back, keyboard, file saving, service-worker updates =====
   No network calls. Nothing here reads or writes your debts, income or bills. The only thing stored is one flag
   under its own key ('payoffShare.installHint') so the install hint stays dismissed. */
var IHKEY='payoffShare.installHint';
function isIos(){var ua=navigator.userAgent||'';return /iPad|iPhone|iPod/.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);}
function isAndroid(){return /Android/.test(navigator.userAgent||'');}
/* ----- save a file: iPhone gets the share sheet (a plain download can strand an installed app on a blank preview), everything else downloads ----- */
function anchorSave(blob,name){
  var u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;a.rel='noopener';a.style.display='none';document.body.appendChild(a);a.click();
  setTimeout(function(){a.remove();URL.revokeObjectURL(u);},1500);return 'saved';
}
function saveFile(blob,name,type){
  try{
    if(isIos()&&window.File&&navigator.share&&navigator.canShare){
      var f=new File([blob],name,{type:type||blob.type});
      if(navigator.canShare({files:[f]})){
        return navigator.share({files:[f],title:name}).then(function(){return 'shared';},function(e){
          if(e&&e.name==='AbortError')return 'cancelled';
          return anchorSave(blob,name);
        });
      }
    }
  }catch(e){}
  try{return Promise.resolve(anchorSave(blob,name));}catch(e){return Promise.reject(e);}
}
/* ----- Android Back button / iPhone swipe-back: closes the open sheet instead of leaving the app. One history entry per open sheet, removed again when it closes. ----- */
var BK={stack:[],skip:0};
function bkTrack(d){
  if(BK.stack.indexOf(d)>=0)return;
  BK.stack.push(d);
  try{history.pushState({pfDlg:BK.stack.length},'');}catch(e){BK.stack.pop();}
}
(function(){
  try{if(history.state&&history.state.pfDlg)history.replaceState(null,'');}catch(e){}
  var sm=HTMLDialogElement.prototype.showModal;
  HTMLDialogElement.prototype.showModal=function(){var was=this.open;sm.apply(this,arguments);if(!was&&this.id!=='onb')bkTrack(this);};
  document.addEventListener('close',function(e){
    var d=e.target,i=BK.stack.indexOf(d);
    if(i<0||d.open)return;           /* closed and opened again in the same tick (sheet to sheet): keep the entry */
    BK.stack.splice(i,1);BK.skip++;
    try{history.back();}catch(x){BK.skip--;}
  },true);
  window.addEventListener('popstate',function(){
    if(BK.skip>0){BK.skip--;return;}
    var d=BK.stack.pop();if(d){try{d.close();}catch(e){}}
  });
})();
/* ----- keyboard: keep the sheet above it and the field you are typing in visible ----- */
var KB={kb:0,t:0};
function kbUpdate(){
  var v=window.visualViewport,r=document.documentElement;if(!v)return;
  var kb=Math.max(0,Math.round(window.innerHeight-v.height-v.offsetTop));if(kb<90)kb=0;
  if(kb){r.style.setProperty('--kb',kb+'px');r.style.setProperty('--vvh',Math.round(v.height)+'px');r.style.setProperty('--vvt',Math.round(v.offsetTop)+'px');}
  var was=KB.kb>0;KB.kb=kb;r.classList.toggle('kbd',kb>0);
  if(kb>0||was)kbReveal();
}
function kbReveal(){
  clearTimeout(KB.t);KB.t=setTimeout(function(){
    var el=document.activeElement;if(!KB.kb||!el||!(el.tagName==='TEXTAREA'||el.tagName==='SELECT'||(el.tagName==='INPUT'&&/^(text|number|tel|search|email|url|password|date|)$/.test(el.type))))return;
    var v=window.visualViewport,top=v?v.offsetTop:0,bot=v?v.offsetTop+v.height:window.innerHeight;
    var dlg=el.closest&&el.closest('dialog'),ft=dlg&&dlg.querySelector('.onb-foot,.sheet>.btns');
    if(ft&&ft.getBoundingClientRect().height&&ft.getBoundingClientRect().top>top+40)bot=Math.min(bot,ft.getBoundingClientRect().top);
    var r=el.getBoundingClientRect();
    if(r.bottom+10>bot||r.top<top+6)el.scrollIntoView({block:'center',behavior:'auto'});
  },180);
}
if(window.visualViewport){window.visualViewport.addEventListener('resize',kbUpdate);window.visualViewport.addEventListener('scroll',kbUpdate);}
document.addEventListener('focusin',function(e){var t=e.target;if(t&&/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)){kbReveal();setTimeout(kbReveal,420);}});
/* ----- install hint (Today tab card, shown once; dismissal lives under its own key, not in your data) ----- */
var DEFERRED_INSTALL=null;
function instDismissed(){try{return localStorage.getItem(IHKEY)==='1';}catch(e){return false;}}
function installDismiss(){try{localStorage.setItem(IHKEY,'1');}catch(e){}}

function installCard(){
  var k=instKind();if(!k)return null;
  var keep=' Your numbers live only on this phone, so also tap Back up my data on the Accounts tab for a backup file.';
  if(k==='ios')return {id:'inst',lab:'Keep your numbers',t:'Add Payoff to your Home Screen',sub:'Tap the Share button, then Add to Home Screen. Installing keeps Safari from clearing your saved numbers on its own.'+keep,act:null,days:36500,okLabel:'Got it'};
  if(k==='prompt')return {id:'inst',lab:'Install',t:'Install Payoff on this phone',sub:'It opens full screen, works without a connection, and stays put.'+keep,act:'Install',days:36500,okLabel:'Not now'};
  if(k==='sam')return {id:'inst',lab:'Install',t:'Add Payoff to your Home screen',sub:'Open the menu, then tap Install app (or Add page to, then Home screen).'+keep,act:null,days:36500,okLabel:'Got it'};
  return {id:'inst',lab:'Install',t:'Install Payoff on this phone',sub:'Open the browser menu (the three dots), then tap Install app.'+keep,act:null,days:36500,okLabel:'Got it'};
}
function installPrompt(){
  var p=DEFERRED_INSTALL;if(!p)return;DEFERRED_INSTALL=null;
  try{p.prompt();if(p.userChoice)p.userChoice.then(function(c){if(c&&c.outcome==='accepted')installDismiss();try{renderRot();}catch(e){}});}catch(e){}
  try{renderRot();}catch(e){}
}
window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();DEFERRED_INSTALL=e;try{renderRot();}catch(x){}});
window.addEventListener('appinstalled',function(){DEFERRED_INSTALL=null;installDismiss();try{renderRot();}catch(e){}});
/* ----- service worker: register, look for a new version when the app comes back to the front, reload once when a new version takes over ----- */
(function(){
  if(!('serviceWorker' in navigator)||!/^https?:$/.test(location.protocol))return;
  var pending=false,build=(document.querySelector('meta[name=payoff-build]')||{}).content;
  function idle(){var a=document.activeElement;return !document.querySelector('dialog[open]')&&!(a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName));}
  function maybeReload(){if(pending&&idle()){pending=false;location.reload();}}
  /* the worker announces its version when it takes over; this page reloads only if it was built for a different one */
  navigator.serviceWorker.addEventListener('message',function(e){var v=e.data&&e.data.payoffVersion;if(v&&build&&v!==build){pending=true;maybeReload();}});
  window.addEventListener('load',function(){
    navigator.serviceWorker.register('sw.js').then(function(reg){
      document.addEventListener('visibilitychange',function(){if(document.visibilityState==='visible'){try{reg.update();}catch(e){}maybeReload();}});
    }).catch(function(){});
  });
})();
