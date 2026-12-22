/* now-line.mjs — the "now" marker on charts that are drawn when the site is
 * built. The chart is right all day; where "now" falls on it is not something
 * the build can know, so a small script draws it in the reader's browser and
 * moves it every minute.
 *
 * THE CLOCK IS THE PLACE'S, not the reader's: somebody in California looking at
 * a New York tide chart must see New York's time on it.
 *
 * Marks: data-now="tide" (with data-t0/data-t1, the chart's window in the
 * station's own wall time) or data-now="dial" on the <svg>, plus data-tz. An
 * element with data-nowt="<zone>" is given that place's clock as text.
 * build-inline puts NOW_JS straight into any page that has one of these marks
 * (owner's request: in the page, not in a separate file).
 * tides.js redraws the big chart, rewrites the marks and calls acNow(), so there
 * is one line and one clock. A station with no zone sends data-off, its seconds
 * from UTC. The sun tool has its own hand and says so by setting __acTok. */
export const nowTide = (t0, t1, tz) => ` data-now="tide" data-t0="${t0}" data-t1="${t1}" data-tz="${tz}"`;
export const nowDial = (tz) => ` data-now="dial" data-tz="${tz}"`;
export const nowClock = (tz) => `<span class="now-t" data-nowt="${tz}"></span>`;

export const NOW_JS = `(function(){
var F={},T=null,NS='http://www.w3.org/2000/svg';
/* the place's wall clock, as if it were UTC: the frame the baked tide charts use */
function wall(z,f){ if(!z) return Math.floor((Date.now()+f*1000)/6e4)*6e4; if(!F[z]) F[z]=new Intl.DateTimeFormat('en-GB',{timeZone:z,hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'});
  var o={},p=F[z].formatToParts(new Date()),i; for(i=0;i<p.length;i++) o[p[i].type]=+p[i].value;
  return Date.UTC(o.year,o.month-1,o.day,o.hour,o.minute); }
function hm(w){ return new Date(w).toLocaleTimeString('en-US',{timeZone:'UTC',hour:'numeric',minute:'2-digit'}); }
function mark(s,html){ var g=s.querySelector('.now-g'); if(!html){ if(g) g.remove(); return; }
  if(!g){ g=document.createElementNS(NS,'g'); g.setAttribute('class','now-g'); s.appendChild(g); } g.innerHTML=html; }
function tide(s,w){ var N=s.nextElementSibling;
  /* the next day's chart waits, hidden, behind today's */
  if(N&&N.getAttribute('data-now')==='tide'&&w>=+N.getAttribute('data-t0')){ s.style.display='none'; N.style.display=''; }
  var a=+s.getAttribute('data-t0'),b=+s.getAttribute('data-t1'),H=s.viewBox.baseVal.height,x=(46+642*(w-a)/(b-a)).toFixed(1);
  var on=w>=a&&w<=b; mark(s,on?'<line x1="'+x+'" y1="30" x2="'+x+'" y2="'+(H-26)+'" stroke="#fcd34d" stroke-width="'+(H<400?3.5:1.5)+'" stroke-dasharray="'+(H<400?'9 7':'4 4')+'"/>'+(H<400?'':'<text x="'+Math.max(100,Math.min(630,x))+'" y="20" text-anchor="middle" font-size="17" font-weight="700" fill="#fcd34d" paint-order="stroke" stroke="#0a1020" stroke-width="4">Now '+hm(w)+'</text>'):'');
  /* past midnight there, and this copy of the page still holds the day before */
  var n=s.parentNode.querySelector('.home-tides-note'); if(n&&w>b&&!(N&&N.getAttribute('data-now'))) n.textContent='Yesterday\\u2019s tides \\u2014 open the live chart \\u2192'; }
function dial(s,w){ var h=(w%864e5)/864e5*2*Math.PI,S=Math.sin(h),K=Math.cos(h);
  function p(r,o){ return (146+r*S+o*K).toFixed(1)+','+(146-r*K+o*S).toFixed(1); }
  var e=p(80,0).split(',');
  mark(s,'<line x1="146" y1="146" x2="'+e[0]+'" y2="'+e[1]+'" stroke="#f8fafc" stroke-width="3" stroke-linecap="round"/><polygon points="'+p(92,0)+' '+p(78,5)+' '+p(78,-5)+'" fill="#f8fafc"/><circle cx="146" cy="146" r="4" fill="#fcd34d"/>'); }
function go(){ var L=document.querySelectorAll('[data-now]'),i,s,z;
  for(i=0;i<L.length;i++){ s=L[i]; z=s.getAttribute('data-tz'); if(s.__acTok||(!z&&!s.getAttribute('data-off'))) continue; try{ (s.getAttribute('data-now')==='tide'?tide:dial)(s,wall(z,+s.getAttribute('data-off'))); }catch(e){} }
  L=document.querySelectorAll('[data-nowt]'); for(i=0;i<L.length;i++) try{ L[i].textContent='Now '+hm(wall(L[i].getAttribute('data-nowt'))); }catch(e){}
  if(window.acSay) try{ window.acSay(wall); }catch(e){}   /* the day's tide sentence (build-tides SAY_JS) */
  clearTimeout(T); if(!document.hidden) T=setTimeout(go,60050-Date.now()%60000); }
window.acNow=go; go(); document.addEventListener('visibilitychange',go); window.addEventListener('pageshow',go);
})();`;
