/* ---------- helpers: input parsing ---------- */
function parseMoney(str,o){
  o=o||{};var unit=o.unit||'dollars',eg=unit==='months'?'24':unit==='day'?'15':'1250.50';
  var s=String(str==null?'':str).trim();
  if(s===''){return o.required?{ok:false,err:'Type a number, like '+eg}:{ok:true,val:null};}
  if(/\s/.test(s))return {ok:false,err:'Remove the space inside the number, like '+eg};
  s=s.replace(/[$,]/g,'');
  if(s[0]==='-')return {ok:false,err:'Use a number that is zero or more'};
  if(!/^(\d+\.?\d*|\.\d+)$/.test(s))return {ok:false,err:'Use numbers only, like '+eg};
  var n=parseFloat(s);if(!isFinite(n)||n>1e9)return {ok:false,err:'That number is too big'};
  if(o.whole&&Math.round(n)!==n)return {ok:false,err:unit==='months'?'Use whole months, like 24':'Use a whole day, like 15'};
  if(o.max!=null&&n>o.max)return {ok:false,err:'Use '+o.max.toLocaleString('en-US')+' or less'};
  if(o.min!=null&&n<o.min)return {ok:false,err:'Use '+o.min.toLocaleString('en-US')+' or more'};
  return {ok:true,val:n};
}
function setErr(id,msg){var e=$(id+'-e')||$(id);var inp=$(id);if(e&&e!==inp)e.textContent=msg||'';if(inp&&inp.tagName==='INPUT'){if(msg)inp.setAttribute('aria-invalid','true');else inp.removeAttribute('aria-invalid');}}
function fld(id,label,val,o){
  o=o||{};
  return '<div class="f"><label for="'+id+'">'+label+(o.chip?' '+EST:'')+'</label>'+(o.hint?'<div class="small muted" style="margin:-2px 0 6px">'+o.hint+'</div>':'')+'<input id="'+id+'" type="'+(o.type||'text')+'" '+(o.type==='date'?'':'inputmode="'+(o.mode||'decimal')+'" ')+'autocomplete="off" value="'+esc(val==null?'':val)+'"'+(o.ph?' placeholder="'+esc(o.ph)+'"':'')+(o.max?' maxlength="'+o.max+'"':'')+'><div class="err" id="'+id+'-e" role="alert"></div></div>';
}

$('sheet').addEventListener('click',function(e){if(e.target===this)this.close();});
function confirmBox(title,msg,okLabel,fn,focusOk){
  var d=$('confirmDlg');
  d.innerHTML='<div class="sheet"><h2 id="confTitle">'+esc(title)+'</h2><p style="margin-top:8px">'+esc(msg)+'</p><div class="btns"><button class="btn danger" type="button" id="confOk">'+esc(okLabel)+'</button><button class="btn" type="button" id="confNo">Cancel</button></div></div>';
  $('confNo').onclick=function(){d.close();};$('confOk').onclick=function(){d.close();fn();};
  d.showModal();(focusOk?$('confOk'):$('confNo')).focus();
}
/* ---------- debt editor ---------- */
var KIND_OPTS=[['card','Credit or store card'],['car','Loan to pay down (auto, personal, student)'],['mortgage','Fixed bill: mortgage (not sped up)'],['loan','Fixed bill: other loan (not sped up)']];
var APR_GUESS={card:24.99,car:9.99};
function debtFields(p,d,isNew){
  var plan=(d.kind==='card'||d.kind==='car');
  return '<button type="button" class="btn pastebtn" data-paste="'+p+'">Paste a statement to fill this in</button>'+(isNew?selHtml(p+'Kind','What kind of debt is it?',KIND_OPTS,d.kind):'')+
    fld(p+'Name','Name',d.name,{mode:'text',max:60,ph:'Visa, Auto loan'})+
    fld(p+'Bal','Balance now ($)',d.balance==null?'':d.balance,{chip:d.est&&d.est.balance,hint:isNew?'Fixed bills like a mortgage: leave blank if you don’t want to track the balance.':(plan?'':'Leave blank if you don’t know it yet.'),ph:'2500'})+
    fld(p+'Apr','Interest rate (APR %)',d.apr==null?'':d.apr,{chip:d.est&&d.est.apr,hint:'Yearly rate ('+gl('apr','what is APR?')+'), like 22.9. Not sure? Leave it blank and we use a typical rate, marked as an estimate.'})+
    fld(p+'Min',isNew?'Minimum or payment each month ($)':(plan?(d.kind==='car'?'Payment each month ($)':'Minimum each month ($)'):'Payment each month ($)'),d.min==null?'':d.min,{chip:d.est&&d.est.min,hint:'What’s a '+gl('minimum','minimum')+'? Cards: blank = we guess the bigger of $35 or 1% of the balance plus interest. Loans and fixed bills need a number.'})+
    fld(p+'Due','Due on day of the month (1 to 31, optional)',(isNew&&d.dueDay===1&&!(d.est&&d.est.due===0))?'':d.dueDay,{chip:d.est&&d.est.due,mode:'numeric',hint:'Blank = the 1st, marked as a guess.'})+
    ((!isNew&&d.kind==='card')?fld(p+'Lim','Credit limit ($, optional)',d.limit==null?'':d.limit,{}):'');
}
/* validate + write the fields into d; returns false (with inline errors) if something is off */
function readDebt(p,d,kind,isNew){
  var ok=true,plan=(kind==='card'||kind==='car'),name=$(p+'Name').value.trim().slice(0,60);
  if(!name){setErr(p+'Name','Give it a name');ok=false;}else setErr(p+'Name','');
  var b=parseMoney($(p+'Bal').value,{required:plan}),a=parseMoney($(p+'Apr').value,{max:99.99}),m=parseMoney($(p+'Min').value,{required:!plan}),du=parseMoney($(p+'Due').value,{min:1,max:31,whole:true,unit:'day'}),li=$(p+'Lim')?parseMoney($(p+'Lim').value,{}):{ok:true,val:d.limit};
  [[p+'Bal',b],[p+'Apr',a],[p+'Min',m],[p+'Due',du],[p+'Lim',li]].forEach(function(q){if(!$(q[0]))return;if(!q[1].ok){setErr(q[0],q[1].err);ok=false;}else setErr(q[0],'');});
  if(!ok)return false;
  var est=d.est||{},prev=d.balance;
  if(!isNew){if(b.val!==d.balance)est.balance=0;if(a.val!==d.apr&&a.val!==null)est.apr=0;if(m.val!==d.min)est.min=0;if(du.val!==null&&Math.round(du.val)!==d.dueDay)est.due=0;}
  d.kind=kind;d.name=name;d.balance=b.val;
  if(a.val===null&&plan){d.apr=APR_GUESS[kind];est.apr=1;}else if(a.val===null){d.apr=null;}else d.apr=a.val;
  d.min=(m.val!==null&&m.val>0)?m.val:null;if(d.min===null&&plan&&kind==='card')est.min=1;
  if(d.min===null&&kind==='car'){d.min=estMinFor(p==='od'&&OB&&OB.dk?OB.dk:'auto',d.balance,d.apr);est.min=1;}
  if(du.val===null){if(isNew||!d.dueDay)d.dueDay=1;if(isNew)est.due=1;}else{d.dueDay=Math.round(du.val);}
  d.limit=li.val;d.est=est;
  if(d.balance!==null&&(d.start===null||d.start<d.balance))d.start=d.balance;
  d._prev=prev;return true;
}
function newDebtObj(){return {id:'n'+Date.now().toString(36)+Math.floor(Math.random()*1e4).toString(36),kind:'card',name:'',balance:null,start:null,apr:null,min:null,limit:null,dueDay:1,est:{},note:''};}

/* ---------- backup ---------- */


