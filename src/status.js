/* V4.3.6: ONE whole-dollar rule for the whole app. app.js (locked) defines money0() as plain whole dollars, so $0.40 owed showed "$0" and $0.99 showed "$1".
   moneyWhole is that original. money0 now shows cents for any real amount under $1 and is unchanged for $0 and for $1 and up, so every screen, label and aria name that uses money0 follows the same rule. */
var moneyWhole=money0;
money0=function(n){var x=Math.abs(Number(n));if(isFinite(x)&&x>=0.005&&x<0.995)return money2(n);return moneyWhole(n);};
/* V4.1 status words: ONE rule for every due label on Today, Accounts and the due strips.
   Past due (before today, unpaid) = red "Past due"
   0 to 3 days away              = amber "Due today" / "Due tomorrow" / "Due in 2 days" / "Due in 3 days"
   4 or more days away           = plain "Due Wed, Dec 9"
   Paid                          = green "Paid"
   Days are whole calendar days from today, so month ends (the 31st in a 30-day month, February) follow the date the app already settled on. */
function v41Days(date){return diffDays(today,date);}
function v41Due(date,paid){
  if(paid)return {st:'in',word:'Paid',n:null};
  var n=v41Days(date);
  if(n<0)return {st:'late',word:'Past due',n:n};
  if(n===0)return {st:'soon',word:'Due today',n:0};
  if(n===1)return {st:'soon',word:'Due tomorrow',n:1};
  if(n<=3)return {st:'soon',word:'Due in '+n+' days',n:n};
  return {st:'plain',word:'Due '+dWk(date),n:n};
}
function v41Pill(st,word){return '<span class="p-pill" data-state="'+st+'">'+esc(word)+'</span>';}
/* a $ amount takes its state color; a $0 amount is always plain */
function v41AmtState(n,st){return Math.abs(Number(n)||0)<0.005?'zero':st;}
/* a debt (or fixed bill like the mortgage) whose next payment is due in 0 to 3 days and not paid yet: {st:'soon',word}, else null */
/* V4.3.2 (N2): the plan parks an overdue card/loan payment on today. Its real due day this month is already behind us, so it is Past due.
   Returns that real due date, or null (same test as the Due checklist in ui1.js). Label only. */
function v432PastDue(d,date){
  try{if(!d||!d.dueDay||!date||+sod(date)!==+sod(today))return null;
    var y=today.getFullYear(),m=today.getMonth(),ad=new Date(y,m,Math.min(d.dueDay,dim(y,m)));
    return ad<today?ad:null;}catch(e){return null;}
}
function v41DebtSoon(d){
  try{var its=calItems(today,addDays(today,4),{all:true});
    for(var i=0;i<its.length;i++){var it=its[i];
      if(it.debt&&it.debt.id===d.id&&(it.kind==='debt'||it.kind==='fixed')&&!it.paid){
        var pd2=it.kind==='debt'?v432PastDue(it.debt,it.date):null;if(pd2)return {st:'late',word:'Past due',n:v41Days(pd2),date:pd2};   /* V4.3.2 (N2) */
        var s=v41Due(it.date,false);if(s.st==='soon')return s;}}}catch(e){}
  return null;
}

/* V411-01: paid-off figure for a debt card. Start is the user-entered orig (v32Orig), never the auto-filled d.start. */
function v41Start(d){
  var o=null;
  if(typeof v32Orig==='function')o=v32Orig(d);
  else if(d&&typeof v3Meta==='function'){var m=v3Meta(d.id);if(m&&m.orig>0)o=m.orig;}
  return (o>0)?o:null;
}
/* V4.3.1 (B1): ONE rounding for every "% paid off / % done" on Today, Accounts tiles, bars and Wins.
   floor, never 100 unless the balance is zero (so $4 left of $1,000 reads 99% everywhere). */
function v431Pct(frac,bal){
  if(bal!=null&&isFinite(bal)&&bal<=0.005)return 100;
  var p=Math.floor(100*frac+1e-9);
  if(!(p>=0))p=0;
  return p>99?99:p;
}
/* V4.3.3: with under $1 still owed, dollars to the cent so a paid-of-start line never rounds up to the whole amount ("$999.60 of $1,000", not "$1,000 of $1,000"). Whole dollars otherwise, as before. */
function v433Tiny(left){return left>0.005&&left<1;}
function v433Paid(paid,left){return v433Tiny(left)?money2(paid):money0(paid);}
function v433Of(start,left){return v433Tiny(left)?fm(start):money0(start);}
/* V4.3.4: a remaining balance under $1 shows cents, never "$0" or a rounded-up dollar while money is still owed. */
function v434Bal(n){return v433Tiny(n)?money2(n):money0(n);}
function v41PaidOff(d){
  var start=v41Start(d), current=(d&&d.balance!=null)?Number(d.balance):null;
  if(!(start>0))return {hasStart:false, words:'Add starting balance to track progress'};
  if(current==null||!isFinite(current))return {hasStart:true, start:start, current:null, paid:null, pct:null, words:null};
  if(current<0)current=0;
  var paid=start-current;if(paid<0)paid=0;   /* if current > start, 0% and $0, never a negative */
  var pct=v431Pct(paid/start,current);   /* V4.3.1: shared floor, 100 only at a zero balance */
  if(current>start)pct=0;
  var words=pct+'% paid off ('+v433Paid(paid,current)+' of '+v433Of(start,current)+')';
  return {hasStart:true, start:start, current:current, paid:paid, pct:pct, words:words};
}
function v41PaidBar(d){
  var po=v41PaidOff(d);
  if(!po.hasStart)return '<div class="v41-share"><span class="small muted v41-share-t">'+esc(po.words)+'</span></div>';
  if(po.words==null)return '';   /* has a start but no current balance: no bar until a balance is entered */
  return '<div class="v41-share"><div class="p-bar p-anim" role="img" style="--p-pct:'+po.pct+'" aria-label="'+esc(po.words)+'"><i></i></div><span class="small muted v41-share-t">'+esc(po.words)+'</span></div>';
}
