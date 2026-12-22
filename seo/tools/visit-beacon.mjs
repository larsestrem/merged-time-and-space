/* visit-beacon.mjs — the script behind the owner's visitor report (/admin/).
 *
 * WHAT IT SENDS, once per visit and updated as the visit goes on: the pages
 * opened in order, the site the visitor came from, how long the page was on
 * screen, and which KINDS of control were used. functions/api/visit.js adds the
 * country (and US state) and the kind of device, and stores one small record.
 *
 * WHAT IT NEVER SENDS: a name, an address, an ID that lasts beyond the visit,
 * or anything typed. The visit number lives in sessionStorage and goes with the
 * tab. "Been here before" is a yes or no kept on the device. Button names come
 * from the fixed list below, never from the page, because a stopwatch card can
 * carry a child's name. privacy.html says all this in plain words: change one,
 * change the other.
 *
 * It stays silent for a visitor who said no to analytics, whose browser asks
 * not to be tracked, and for the owner's own devices (ac_notrack, set by
 * opening /admin/). One write per page change, because Cloudflare's free plan
 * allows about 1,000 a day. */
export const VISIT_JS = `(function(){
var ls,ss;try{ls=localStorage;ss=sessionStorage;if(ls.getItem("ac_notrack")||ls.getItem("ac_consent")==="denied")return;}catch(e){return;}
if(navigator.globalPrivacyControl||navigator.doNotTrack==="1")return;
var h=location.hostname;if(h!=="timeandspace.science"&&h!=="localhost"&&h!=="127.0.0.1")return;
var K="ac_visit",v=null,shown=0,sent="",sentT=0;
try{v=JSON.parse(ss.getItem(K)||"null");}catch(e){}
function save(){try{ss.setItem(K,JSON.stringify(v));}catch(e){}}
function source(){
  var u=/[?&]utm_source=([a-z0-9._-]{1,40})/i.exec(location.search);if(u)return u[1].toLowerCase();
  var r=document.referrer;if(!r)return "";
  try{r=new URL(r).hostname.replace(/^www\\./,"");}catch(e){return "";}
  return r===h?"self":r.slice(0,60);
}
/* half an hour away is a new visit */
if(!v||!v.i||Date.now()-v.l>18e5){
  var back=0;try{back=ls.getItem("ac_been")?1:0;ls.setItem("ac_been","1");}catch(e){}
  v={i:Date.now().toString(36)+Math.random().toString(36).slice(2,10),p:[],n:0,a:[],e:0,r:back,s:source(),w:0,l:0};
}
function open_(){
  var p=location.pathname;if(document.querySelector('meta[name="ac-page"][content="missing"]'))p="!"+p;
  if(v.p[v.p.length-1]!==p){if(v.p.length<14)v.p.push(p);v.n++;}
  v.l=Date.now();shown=document.visibilityState==="hidden"?0:Date.now();save();
}
function did(x){if(v.a.length<8&&v.a.indexOf(x)<0){v.a.push(x);save();}}
var WORDS=/^(start all|start|stop|play|pause|lap|now|today|reset|share|copy link|copy|full ?screen|add alarm|add timer|set alarm|set timer|print|download csv|csv|use my precise location|my location|see your location|slow it down|speed it up|circle|zoom out|settings|projector mode|learning guide|teacher notes)\\b/i;
document.addEventListener("click",function(e){
  var t=e.target&&e.target.closest?e.target.closest("button,summary,a[href]"):null;if(!t)return;
  if(t.tagName==="A"){if(t.hostname&&t.hostname!==h&&/^http/.test(t.protocol))did("opened "+t.hostname.replace(/^www\\./,"").slice(0,40));return;}
  var m=WORDS.exec((t.textContent||"").trim())||WORDS.exec(t.getAttribute("aria-label")||t.title||"");
  did(m?m[1].toLowerCase():t.className.indexOf("hamburger")>-1?"menu":"other button");
},true);
document.addEventListener("change",function(e){
  var t=e.target;if(!t||!t.tagName)return;
  did(t.type==="range"?"moved a slider":/date|time/.test(t.type)?"chose a date or time":t.tagName==="SELECT"?"chose from a list":/checkbox|radio/.test(t.type)?"changed a setting":"typed in a box");
},true);
function send(){
  if(shown){v.e+=Math.min(Date.now()-shown,216e5)/1000;shown=0;}
  v.l=Date.now();save();
  var now=v.n+"/"+v.a.length;if((now===sent&&v.e-sentT<60)||v.w>=40)return;
  sent=now;sentT=v.e;v.w++;save();
  var d=JSON.stringify({i:v.i,p:v.p,n:v.n,a:v.a,e:Math.round(v.e),r:v.r,s:v.s,w:v.w,g:ls.getItem("ac_consent")==="granted"?1:0});
  try{if(navigator.sendBeacon&&navigator.sendBeacon("/api/visit",d))return;}catch(e){}
  try{fetch("/api/visit",{method:"POST",body:d,keepalive:true})["catch"](function(){});}catch(e){}
}
open_();
document.addEventListener("visibilitychange",function(){if(document.visibilityState==="hidden")send();else if(!shown)shown=Date.now();});
window.addEventListener("pagehide",send);
window.addEventListener("pageshow",function(e){if(e.persisted)open_();});
})();`;
