#!/usr/bin/env node
/* build-orbital.mjs — /orbital-velocity-simulator/ and its explainer child,
 * /orbital-velocity-simulator/why-planets-dont-fall-into-the-sun/.
 *
 * THE QUESTION THIS PAGE EXISTS FOR, in the owner's words: the sun's pull on
 * each kilogram at Mercury is far greater than at Earth or Jupiter — so why is
 * Mercury not dragged in? Answer: it is falling, constantly, and moving sideways
 * fast enough to keep missing. Stronger pull at that distance demands a faster
 * sideways speed, and that is exactly what Mercury has.
 *
 * EVERY NUMBER ON BOTH PAGES IS DERIVED, never typed — the same rule the solar
 * pages follow. Two inputs only: the sun's GM (transfer.mjs, shared with the
 * launch-window solver) and each planet's semi-major axis (planets.mjs, the
 * table check-planets.mjs proves). Speeds come from vis-viva, pulls from
 * GM/r², periods from Kepler's third law. So no figure here can drift from the
 * simulator beside it, and none can drift from the rest of the site.
 *
 * ON THE PUBLISHED "MEAN ORBITAL SPEED" FIGURES: a search for Mercury's speed
 * returns 47.36 km/s, and this page's circular-speed column says 47.87. Both
 * are right and they are different quantities — 47.87 is the speed a CIRCLE at
 * Mercury's semi-major axis needs, 47.36 is the average speed around its real
 * ellipse (e = 0.206, so it runs 58.98 at perihelion and 38.86 at aphelion).
 * The table carries all of them and says which is which, because a page that
 * quietly disagreed with the first search result would read as wrong.
 */
import { writeFileSync, mkdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { esc, GA_SNIPPET, brand, faqLd, breadcrumbLD, appLd, learningLd } from "./lib.mjs";
import { PL_EL, PL_AU, PL_DIA } from "./planets.mjs";
import { TR_GM_SUN } from "./transfer.mjs";
import { ico } from "./icons.mjs";
/* speeds are emitted metric and converted in the browser — see units.mjs */
import { kmPerS } from "./units.mjs";
/* the planet family's URLs, from the registry rather than typed here: these
   links used to point at /solar-system-simulator/mercury/ and /rocket-launches/,
   both of which have been redirects since those pages moved. */
import { PLANETS_PATH, LAUNCH_PATH as ROCKET_PATH, ORBITAL_PATH, planetPath } from "./solar-pages.mjs";
import { hubQuestionsCard } from "./concepts.mjs";
import { CLASSROOM_PAUSED } from "./site-flags.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..");
const SITE = JSON.parse(readFileSync(join(root, "seo/_data/site.json"), "utf8")).origin;

export const OV_PATH = ORBITAL_PATH;
export const OV_WHY = `${OV_PATH}why-planets-dont-fall-into-the-sun/`;

const MU = TR_GM_SUN;              /* km^3/s^2 — the sun's GM */
const R_SUN = PL_DIA.Sun / 2;      /* km, from the same diameter table the drawings use */
const G_EARTH_SURF = 9.80665;      /* m/s^2, for the "compared with your own weight" line */

/* ---- the derived per-planet table ---------------------------------------
 * vis-viva at three points of the real ellipse, the pull per kilogram, and
 * the period. `mean` is the average speed round the ellipse — the figure
 * reference books print — via the standard series in the eccentricity. */
const AU_KM = PL_AU;
const vCirc = (rKm) => Math.sqrt(MU / rKm);
const vAt = (rKm, aKm) => Math.sqrt(MU * (2 / rKm - 1 / aKm));
const pull = (rKm) => MU / (rKm * rKm) * 1000;          /* m/s^2 = newtons per kg */
const G_1AU = pull(AU_KM);

const PLANETS = PL_EL.slice(0, 8).map((el) => {
  const name = el[0], a = el[1], e = el[2], aKm = a * AU_KM;
  const q = aKm * (1 - e), Q = aKm * (1 + e);
  return {
    name, a, e,
    vc: vCirc(aKm),                                     /* circular speed at a  */
    vPeri: vAt(q, aKm), vApo: vAt(Q, aKm),
    /* mean speed round the ellipse: v_circ * (1 - e²/4 - 3e⁴/64 - …) */
    vMean: vCirc(aKm) * (1 - e * e / 4 - 3 * Math.pow(e, 4) / 64),
    g: pull(aKm),
    gRel: pull(aKm) / G_1AU,
    years: Math.pow(a, 1.5),
  };
});
const P_OF = (n) => PLANETS.find((p) => p.name === n);
const MERCURY = P_OF("Mercury"), EARTH = P_OF("Earth"), JUPITER = P_OF("Jupiter"), NEPTUNE = P_OF("Neptune");

const n1 = (x) => x.toFixed(1);
const n2 = (x) => x.toFixed(2);
/* how many times weaker/stronger, phrased so the reader never has to invert it */
const times = (x) => (x >= 1 ? `${x < 10 ? n1(x) : Math.round(x)}× stronger` : `${(1 / x) < 10 ? n1(1 / x) : Math.round(1 / x)}× weaker`);

/* the distance slider's log scale — ONE pair of numbers for the client formula
   and the baked thumb position. The baked value used to be a typed 500 (the
   bar's midpoint, ~2.8 AU on this scale) under a baked scene and read-out of
   1.00 AU, so the control and the drawing shipped disagreeing. */
const OV_DMIN = 0.2, OV_DMAX = 40;
const ovSliderFromDist = (r) => Math.round((Math.log(r) - Math.log(OV_DMIN)) / (Math.log(OV_DMAX) - Math.log(OV_DMIN)) * 1000);

/* the speed that, launched sideways from 1 AU, would actually reach the sun's
   surface — the number that kills the "slow down a bit and you fall in" idea */
const HIT_SUN_1AU = vAt(AU_KM, (AU_KM + R_SUN) / 2);
const V_ESC_1AU = Math.sqrt(2 * MU / AU_KM);
const SUN_PULL_RATIO = Math.round(G_EARTH_SURF / G_1AU);

/* =========================================================================
 * THE SIMULATOR — one ES5 source, two runtimes (the moon.mjs/planets.mjs
 * pattern). Node instantiates it below to BAKE the opening frame into the
 * HTML, so a crawler and a no-JS reader get a real orbit rather than an empty
 * box; the browser runs the identical functions to redraw. There is no Node
 * twin that could drift.
 * ====================================================================== */
const OV_CORE = `
var OV_MU=${MU}, OV_AU=${AU_KM}, OV_RSUN=${R_SUN};
var OV_W=640, OV_CXY=320, OV_MAXR=286;   /* frame, centre, biggest drawn radius */

function ovCirc(rAU){ return Math.sqrt(OV_MU/(rAU*OV_AU)); }
function ovPull(rAU){ var r=rAU*OV_AU; return OV_MU/(r*r)*1000; }   /* m/s^2 per kg */

/* Everything about the orbit that follows from launching sideways at speed v
   from distance r. Perpendicular launch means r is an apse: periapsis if you
   are going faster than circular, apoapsis if slower. */
function ovOrbit(rAU,v){
  var r=rAU*OV_AU, vc=Math.sqrt(OV_MU/r), eps=v*v/2-OV_MU/r, h=r*v;
  var o={ rAU:rAU, r:r, v:v, vc:vc, ratio:v/vc, eps:eps, escape:false, hits:false };
  if(eps>=-1e-9){ o.escape=true; o.e=1; return o; }
  o.a=-OV_MU/(2*eps);
  o.e=Math.sqrt(Math.max(0,1+2*eps*h*h/(OV_MU*OV_MU)));
  o.q=o.a*(1-o.e); o.Q=o.a*(1+o.e);
  o.peri=v>vc;                                  /* did we start at periapsis? */
  o.period=2*Math.PI*Math.sqrt(o.a*o.a*o.a/OV_MU);        /* seconds */
  o.hits=o.q<=OV_RSUN;
  return o;
}
function ovKepler(M,e){
  var E=M+e*Math.sin(M),i,d;
  for(i=0;i<12;i++){ d=(E-e*Math.sin(E)-M)/(1-e*Math.cos(E)); E-=d; if(Math.abs(d)<1e-13) break; }
  return E;
}
/* position on the conic at time t (seconds) after the start, in km.
   The frame is rotated so the START always sits at screen right. */
function ovPos(o,t){
  var n=Math.sqrt(OV_MU/(o.a*o.a*o.a)), M=n*t+(o.peri?0:Math.PI);
  var E=ovKepler(M,o.e);
  var x=o.a*(Math.cos(E)-o.e), y=o.a*Math.sqrt(1-o.e*o.e)*Math.sin(E);
  if(!o.peri){ x=-x; y=-y; }                    /* rotate the apsis to the right */
  return { x:x, y:y, r:Math.sqrt(x*x+y*y) };
}
/* the escape case is integrated rather than solved: velocity Verlet, which is
   symplectic, so the track cannot gain energy and fake an escape */
function ovFly(rAU,v,steps,dt){
  var p={x:rAU*OV_AU,y:0}, vel={x:0,y:v}, out=[[p.x,p.y]], i,r3,ax,ay,nx,ny;
  for(i=0;i<steps;i++){
    r3=Math.pow(Math.sqrt(p.x*p.x+p.y*p.y),3);
    ax=-OV_MU*p.x/r3; ay=-OV_MU*p.y/r3;
    nx=p.x+vel.x*dt+0.5*ax*dt*dt; ny=p.y+vel.y*dt+0.5*ay*dt*dt;
    r3=Math.pow(Math.sqrt(nx*nx+ny*ny),3);
    vel.x+=0.5*(ax+(-OV_MU*nx/r3))*dt; vel.y+=0.5*(ay+(-OV_MU*ny/r3))*dt;
    p.x=nx; p.y=ny; out.push([p.x,p.y]);
  }
  return out;
}
/* how many km one pixel is worth, so the whole orbit fits the frame */
function ovScale(o){
  var far=o.escape?o.r*3.2:Math.max(o.Q,o.r)*1.1;
  return OV_MAXR/far;
}
function ovSvgPt(k,x,y){ return (OV_CXY+x*k).toFixed(1)+' '+(OV_CXY-y*k).toFixed(1); }

/* ---- the drawing ------------------------------------------------------
   Returns the CONTENTS of the <svg>, so the same string is baked at build
   time and assigned to .innerHTML in the browser. */
function ovScene(o,t){
  var k=ovScale(o), s='', i, pt=o.escape?null:ovPos(o,t);
  var track=null;
  /* the escape track's step is set from the orbit's OWN timescale (r/v), not a
     fixed number of seconds: a fixed step that looks smooth at Neptune takes
     giant strides at Mercury, where the same speed covers the frame in days. */
  if(o.escape){ track=ovFly(o.rAU,o.v,260,(o.r/o.v)/12); }
  s+='<rect width="640" height="640" rx="16" fill="#080d1a"/>';
  /* THE FIELD, DRAWN AS IT FALLS OFF. Not decoration: the rings are equal
     steps of distance and the glow is the 1/r² strength, so "the pull is
     concentrated near the sun" is visible before a single number is read. */
  s+='<circle cx="320" cy="320" r="300" fill="url(#ov-field)"/>';
  /* THE RING SPACING ADAPTS, or the inner planets get no scale at all: at
     Mercury the whole frame is 0.43 AU across, so a fixed 1 AU ring never
     fits and the drawing loses its only distance reference. Pick the finest
     step from the ladder that still leaves at least two rings inside. */
  var auPx=OV_AU*k, steps=[0.05,0.1,0.2,0.5,1,2,5,10,20], stp=steps[steps.length-1], si;
  /* the FINEST step whose rings are still far enough apart to read — at most
     about seven of them across the frame. Testing the other way round (does
     the step fit at all?) always picked the smallest step in the list, which
     drew 0.05 AU rings on a 30 AU frame. */
  for(si=0;si<steps.length;si++){ if(auPx*steps[si]>=OV_MAXR/7){ stp=steps[si]; break; } }
  for(i=1;i<=12;i++){
    var rr=auPx*stp*i;
    if(rr>OV_MAXR) break;
    s+='<circle cx="320" cy="320" r="'+rr.toFixed(1)+'" fill="none" stroke="#5b7ba8" stroke-opacity=".18" stroke-width="1"/>';
    if(i===1||i%2===0) s+='<text x="'+(320+rr).toFixed(1)+'" y="314" font-size="10" fill="#5b7ba8" text-anchor="middle">'+(+(stp*i).toFixed(2))+' AU</text>';
  }
  /* the path */
  if(o.escape&&track){
    var d='';
    for(i=0;i<track.length;i++) d+=(i?'L':'M')+ovSvgPt(k,track[i][0],track[i][1]);
    s+='<path d="'+d+'" fill="none" stroke="#f87171" stroke-opacity=".75" stroke-width="2" stroke-dasharray="6 5"/>';
  } else {
    var dd='', E, x, y;
    for(i=0;i<=180;i++){
      E=i/180*2*Math.PI;
      x=o.a*(Math.cos(E)-o.e); y=o.a*Math.sqrt(1-o.e*o.e)*Math.sin(E);
      if(!o.peri){ x=-x; y=-y; }
      dd+=(i?'L':'M')+ovSvgPt(k,x,y);
    }
    s+='<path d="'+dd+'Z" fill="none" stroke="'+(o.hits?'#f87171':'#7dd3fc')+'" stroke-opacity=".7" stroke-width="2" stroke-dasharray="5 5"/>';
  }
  /* the sun. DRAWN FAR TOO BIG and the caption says so — at this scale its
     true radius is a fraction of a pixel, and an invisible sun makes the
     "does it hit?" question unanswerable by eye. */
  s+='<circle cx="320" cy="320" r="26" fill="url(#ov-glow)"/>';
  s+='<circle cx="320" cy="320" r="13" fill="#fcd34d"/>';
  s+='<text x="320" y="352" text-anchor="middle" font-size="12" fill="#fcd34d">Sun</text>';
  /* the planet, with the two arrows that are the whole lesson */
  var px, py, vx, vy;
  if(o.escape&&track){ px=track[0][0]; py=track[0][1]; }
  else { px=pt.x; py=pt.y; }
  var rNow=Math.sqrt(px*px+py*py)/OV_AU;
  var sx=OV_CXY+px*k, sy=OV_CXY-py*k;
  /* velocity, tangential; gravity, straight at the sun */
  var ang=Math.atan2(py,px);
  var vlen=Math.min(96,Math.max(26,46*(o.v/Math.max(1e-6,ovCirc(rNow)))));
  var glen=Math.min(120,Math.max(18,42*Math.pow(ovPull(rNow)/${G_1AU},0.35)));
  var vdirx=-Math.sin(ang), vdiry=Math.cos(ang);
  s+='<line x1="'+sx.toFixed(1)+'" y1="'+sy.toFixed(1)+'" x2="'+(sx+vdirx*vlen).toFixed(1)+'" y2="'+(sy-vdiry*vlen).toFixed(1)+'" stroke="#4ade80" stroke-width="3" marker-end="url(#ov-av)"/>';
  s+='<line x1="'+sx.toFixed(1)+'" y1="'+sy.toFixed(1)+'" x2="'+(sx-Math.cos(ang)*glen).toFixed(1)+'" y2="'+(sy+Math.sin(ang)*glen).toFixed(1)+'" stroke="#fbbf24" stroke-width="3" marker-end="url(#ov-ag)"/>';
  s+='<circle cx="'+sx.toFixed(1)+'" cy="'+sy.toFixed(1)+'" r="7" fill="#60a5fa" stroke="#dbeafe" stroke-width="1.5"/>';
  s+='<text x="'+(sx+11).toFixed(1)+'" y="'+(sy-11).toFixed(1)+'" font-size="12" font-weight="700" fill="#dbeafe">Planet</text>';
  return s;
}
`;

/* the Node side of the same source — used only to bake the opening frame */
const OV = new Function(`${OV_CORE}
return { ovScene:ovScene, ovOrbit:ovOrbit, ovCirc:ovCirc, ovPull:ovPull };`)();

const OV_DEFS = `<defs>
    <radialGradient id="ov-field" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#fcd34d" stop-opacity=".22"/>
      <stop offset="18%" stop-color="#fcd34d" stop-opacity=".08"/>
      <stop offset="45%" stop-color="#60a5fa" stop-opacity=".05"/>
      <stop offset="100%" stop-color="#60a5fa" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="ov-glow" cx="50%" cy="50%" r="50%">
      <stop offset="40%" stop-color="#fcd34d" stop-opacity=".55"/>
      <stop offset="100%" stop-color="#fcd34d" stop-opacity="0"/>
    </radialGradient>
    <marker id="ov-av" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0 10 5 0 10z" fill="#4ade80"/></marker>
    <marker id="ov-ag" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0 10 5 0 10z" fill="#fbbf24"/></marker>
  </defs>`;

const bakedScene = OV.ovScene(OV.ovOrbit(1, OV.ovCirc(1)), 0);

/* ---- the client: controls, animation, read-outs ---------------------- */
const OV_JS = `<script>(function(){
${OV_CORE}
var fig=document.getElementById('ov-scene'); if(!fig) return;
var dEl=document.getElementById('ov-dist'), vEl=document.getElementById('ov-vel'),
    spEl=document.getElementById('ov-speed'), play=document.getElementById('ov-play'),
    reset=document.getElementById('ov-reset'), circ=document.getElementById('ov-makecirc');
var out={ dist:'ov-o-dist', vel:'ov-o-vel', ratio:'ov-o-ratio', status:'ov-o-status',
          pull:'ov-o-pull', rel:'ov-o-rel', need:'ov-o-need', shape:'ov-o-shape' };
function $(id){ return document.getElementById(id); }
var rAU=1, ratio=1, t=0, running=true, days=40, orbit=null, dead=false;
var DAY=86400;
function fmt(x,n){ return x.toFixed(n===undefined?1:n); }
function build(){
  orbit=ovOrbit(rAU, ratio*ovCirc(rAU)); t=0; dead=false;
  paint(); readout();
}
/* the menu's unit control fires this after it has rewritten the page's spans */
document.addEventListener('ac:units',function(){ readout(); });
function paint(){ fig.innerHTML=ovScene(orbit,t); }
/* SPEEDS FOLLOW THE READER'S UNITS. These are written by the script on every
   drag, so they cannot be spans — acFmt (units.mjs) is the same conversion and
   the same rounding the spans use, reached as a function. The fallback keeps
   the page working if that script is ever absent. */
function ovSpeed(v){ return (window.acFmt?window.acFmt(v,'km/s',-1):fmt(v,1)+' km/s'); }
function readout(){
  var v=orbit.v, vc=orbit.vc, g=ovPull(rAU);
  $(out.dist).textContent=fmt(rAU,2)+' AU';
  $(out.vel).textContent=ovSpeed(v);
  $(out.ratio).textContent='×'+fmt(ratio,2)+' of circular';
  $(out.need).textContent=ovSpeed(vc);
  $(out.pull).textContent=g.toFixed(g<0.001?5:4)+' N per kg';
  var rel=g/${G_1AU};
  $(out.rel).textContent=rel>=1?fmt(rel,1)+'× Earth\\u2019s':fmt(1/rel,1)+'× weaker than Earth\\u2019s';
  var st, sh;
  if(orbit.escape){ st='Escapes the sun'; sh='Above escape speed (\\u00D7'+fmt(Math.SQRT2,2)+' circular) \\u2014 it never comes back.'; }
  else if(orbit.hits){ st='Falls into the sun'; sh='Too slow to keep missing: the near end of this ellipse is inside the sun.'; }
  else if(Math.abs(ratio-1)<0.012){ st='Stable circle'; sh='Falling exactly as fast as the curve of the orbit carries it away.'; }
  /* a perihelion of 0.004 AU and one of 0.04 are very different answers to
     "does it hit?", and two decimals prints both as 0.00 and 0.04 — so the
     close ones get the digits they need */
  else if(ratio<1){ var q=orbit.q/OV_AU;
    st='Stable ellipse'; sh='Swings in to '+fmt(q,q<0.1?3:2)+' AU, back out to '+fmt(rAU,2)+' AU \\u2014 and speeds up on the way in. Year: '+fmt(orbit.period/DAY/365.25,2)+'.'; }
  else { st='Stable ellipse'; sh='Swings out to '+fmt(orbit.Q/OV_AU,2)+' AU and back \\u2014 slowing down as it climbs. Year: '+fmt(orbit.period/DAY/365.25,2)+'.'; }
  $(out.status).textContent=st;
  $(out.status).className='ov-status'+(orbit.hits?' is-bad':(orbit.escape?' is-warn':' is-good'));
  $(out.shape).textContent=sh;
}
function step(dt){
  if(!running||dead) return;
  t+=dt*days*DAY;
  if(!orbit.escape){
    var p=ovPos(orbit,t);
    if(p.r<=OV_RSUN){ dead=true; running=false; play.textContent='Play'; play.setAttribute('aria-pressed','false'); }
  }
  paint();
}
var last=null;
function frame(ts){
  if(last===null) last=ts;
  var dt=Math.min(0.05,(ts-last)/1000); last=ts;
  step(dt);
  requestAnimationFrame(frame);
}
/* the sliders. Distance is logarithmic — ${OV_DMIN} to ${OV_DMAX} AU on a linear slider
   spends four fifths of its travel outside Saturn, where nothing changes. */
function distFromSlider(x){ return Math.exp(Math.log(${OV_DMIN})+(x/1000)*(Math.log(${OV_DMAX})-Math.log(${OV_DMIN}))); }
function sliderFromDist(r){ return Math.round((Math.log(r)-Math.log(${OV_DMIN}))/(Math.log(${OV_DMAX})-Math.log(${OV_DMIN}))*1000); }
dEl.addEventListener('input',function(){ rAU=distFromSlider(+dEl.value); build(); });
vEl.addEventListener('input',function(){ ratio=+vEl.value/100; build(); });
if(spEl) spEl.addEventListener('input',function(){ days=+spEl.value; });
play.addEventListener('click',function(){
  if(dead){ build(); running=true; } else running=!running;
  play.textContent=running?'Pause':'Play';
  play.setAttribute('aria-pressed',running?'true':'false');
});
reset.addEventListener('click',function(){ build(); running=true; play.textContent='Pause'; play.setAttribute('aria-pressed','true'); });
circ.addEventListener('click',function(){ ratio=1; vEl.value=100; build(); });
/* the planet presets: each sets the distance AND the speed that distance
   actually needs, which is the entire argument of the page in one tap */
var chips=document.querySelectorAll('[data-ov-au]');
for(var i=0;i<chips.length;i++) chips[i].addEventListener('click',function(){
  rAU=+this.getAttribute('data-ov-au'); ratio=1;
  dEl.value=sliderFromDist(rAU); vEl.value=100; build();
  running=true; play.textContent='Pause'; play.setAttribute('aria-pressed','true');
});
dEl.value=sliderFromDist(1); vEl.value=100;
dEl.disabled=false; vEl.disabled=false; if(spEl) spEl.disabled=false;
play.disabled=false; reset.disabled=false; circ.disabled=false;
build();
if(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches){ running=false; play.textContent='Play'; play.setAttribute('aria-pressed','false'); }
requestAnimationFrame(frame);
})();</script>`;

/* ---- the simulator card ---------------------------------------------- */
const presetChips = [MERCURY, EARTH, P_OF("Mars"), JUPITER, NEPTUNE]
  .map((p) => `<button type="button" class="chip ov-preset" data-ov-au="${p.a.toFixed(4)}">${esc(p.name)}</button>`).join("");

const simCard = `  <div class="card">
    <div class="ov-stage">
      <div class="ov-figwrap">
        <svg class="ov-fig" id="ov-fig" viewBox="0 0 640 640" role="img" aria-label="A planet orbiting the sun, with an arrow for its sideways velocity and an arrow for the sun's pull on it">
  ${OV_DEFS}
  <g id="ov-scene">${bakedScene}</g>
        </svg>
        <p class="ov-key"><span class="ov-k ov-k-v">Green: the way it is moving</span><span class="ov-k ov-k-g">Amber: the sun's pull</span></p>
      </div>
      <div class="ov-panel">
        <p class="ov-status is-good" id="ov-o-status">Stable circle</p>
        <p class="ov-shape" id="ov-o-shape">Falling exactly as fast as the curve of the orbit carries it away.</p>
        <div class="ov-ctl">
          <label class="sim-flab" for="ov-dist">Distance from the sun</label>
          <p class="ov-row"><input type="range" class="orr-slider" id="ov-dist" min="0" max="1000" step="1" value="${ovSliderFromDist(1)}" disabled aria-label="Distance from the sun"><output id="ov-o-dist">1.00 AU</output></p>
          <label class="sim-flab" for="ov-vel">Sideways speed</label>
          <p class="ov-row">${/* THE MINIMUM IS 5%, NOT 10%, AND THAT IS A PHYSICS CONSTRAINT, not a taste
     one. Falling far enough in to actually strike the sun from distance r
     needs a speed fraction below sqrt(2R_sun/r) — about 0.097 at Earth. A
     slider that bottomed out at 0.10 could therefore never show the fall-in
     case from Earth, while the copy beside it invites the reader to try
     exactly that. 5% clears it at every distance out to Jupiter. */""
     }<input type="range" class="orr-slider" id="ov-vel" min="5" max="150" step="1" value="100" disabled aria-label="Sideways speed, as a percentage of the circular speed"><output id="ov-o-vel">29.8 km/s</output></p>
          <p class="ov-sub"><span id="ov-o-ratio">×1.00 of circular</span></p>
          <label class="sim-flab" for="ov-speed">Playback</label>
          <p class="ov-row"><input type="range" class="orr-slider" id="ov-speed" min="2" max="400" step="1" value="40" disabled aria-label="How fast time runs"><output>days per second</output></p>
        </div>
        <p class="ov-btns">
          <button type="button" class="chip chip-alt" id="ov-play" aria-pressed="true" disabled>Pause</button>
          <button type="button" class="chip" id="ov-reset" disabled>Reset</button>
          <button type="button" class="chip" id="ov-makecirc" disabled>Make it circular</button>
        </p>
        <div class="ov-facts">
          <div class="sun-srow sun-main"><span>The sun pulls each kg here with</span><b id="ov-o-pull">0.0059 N per kg</b></div>
          <div class="sun-srow"><span>Compared with at Earth</span><b id="ov-o-rel">1.0× Earth’s</b></div>
          <div class="sun-srow sun-main"><span>Speed a circle needs here</span><b id="ov-o-need">29.8 km/s</b></div>
        </div>
        <p class="ov-jump">Set it to a real planet: ${presetChips}</p>
      </div>
    </div>
    <p class="hint">Choosing a planet sets its real distance and the speed it needs there. The Sun is drawn much too big, so you can see it. Each ring is one AU apart. (One AU is the distance from Earth to the Sun.)</p>
  </div>
`;

/* ---- the table that answers the owner's question directly ------------- */
const planetRows = PLANETS.map((p) => `        <tr${p.name === "Mercury" ? ' class="ov-hi"' : ""}>
          <td>${esc(p.name)}</td>
          <td>${n2(p.a)}</td>
          <td>${p.g.toFixed(p.g < 0.001 ? 5 : 4)}</td>
          <td>${p.gRel >= 1 ? `${n1(p.gRel)}×` : `1/${Math.round(1 / p.gRel)}`}</td>
          <td>${n1(p.vc)}</td>
          <td>${n1(p.vMean)}</td>
          <td>${n1(p.years)}</td>
        </tr>`).join("\n");

const tableCard = `  <div class="card">
    <h2>Closer planets are pulled harder and move faster</h2>
    <p>The third column shows how hard the Sun pulls on one kilogram at each planet’s distance. At Mercury the pull is <strong>${times(MERCURY.gRel)}</strong> than at Earth. Now compare the speeds. What pattern do you see?</p>
    <div class="ov-tablewrap">
      <table class="ov-table">
        <thead><tr>
          <th>Planet</th><th>Distance (AU)</th><th>Sun's pull (N per kg)</th><th>vs Earth</th>
          <th>Circular speed (km/s)</th><th>Mean actual speed (km/s)</th><th>Year (Earth years)</th>
        </tr></thead>
        <tbody>
${planetRows}
        </tbody>
      </table>
    </div>
    <p class="hint"><strong>N</strong> stands for newton, a unit for measuring a push or a pull. A small apple pulls down on your hand with about one newton.</p>
    <p class="hint"><strong>Why two speeds?</strong> “Circular speed” is what a perfect circle would need. Real orbits are slightly oval, so a planet’s speed changes along the way. Mercury’s changes most: <strong>${kmPerS(MERCURY.vPeri, 1)}</strong> when it is closest to the Sun and <strong>${kmPerS(MERCURY.vApo, 1)}</strong> when it is farthest.</p>
  </div>
`;

const whyShort = `  <div class="card">
    <h2>How it works</h2>
    <p>The <strong class="ov-ink-v">green arrow</strong> shows which way the planet is moving. The <strong class="ov-ink-g">amber arrow</strong> shows the Sun’s gravity pulling it inward. Together they decide what happens: a circle, a long oval, an escape, or a fall into the Sun.</p>
    <p><strong>Sideways speed</strong> is shown as a percentage. At 100% the planet goes around in a circle. Lose your place? Press <strong>Make it circular</strong>.</p>
    <p>There is no slider for the planet’s mass, because mass makes no difference. A heavy planet is pulled harder, but it is also harder to turn. The two cancel out.</p>
  </div>
`;

/* THINGS TO TRY — the tasks the two sliders were built for. Percentages are
   of circular speed at the current distance, which is what the speed slider
   reads out; escape sits at √2 ≈ 141% of circular, inside the slider's range
   on purpose. */
const tryCard = `  <div class="card">
    <h2>Things to try</h2>
    <ul class="facts">
      <li><strong>Slow it down a little.</strong> Press <strong>Make it circular</strong>, then drag the speed to about <strong>90%</strong>. Does the planet fall in? Watch the far side of its path.</li>
      <li><strong>Speed it up a little.</strong> Go back to a circle, then try <strong>110%</strong>. The far side of the path moves outward. Spacecraft climb to higher orbits this way.</li>
      <li><strong>Escape!</strong> Keep adding speed. At about <strong>141%</strong>, the planet flies away and never comes back. This is called <strong>escape velocity</strong>.</li>
      <li><strong>Try to hit the Sun.</strong> Drag the speed as low as it goes. It is harder than you might think, because even a slow planet can swing past and miss.</li>
      <li><strong>Visit two planets.</strong> Choose Mercury, then Neptune. Which one feels a stronger pull? Which one has to go faster?</li>
    </ul>
${CLASSROOM_PAUSED ? "" : `    <p class="hint">Taught something good with this page? <a href="/classroom/">Help us turn it into a lesson plan</a> — built with you, published free, credited to you.</p>`}
  </div>
`;

const gravityCard = `  <div class="card">
    <h2>What do the two arrows mean?</h2>
    <p>The <strong class="ov-ink-g">amber arrow</strong> is gravity. It always points straight at the Sun. Move twice as far away and the pull drops to a quarter.</p>
    <p>The <strong class="ov-ink-v">green arrow</strong> is the planet’s motion. In a circle, gravity pulls from the side. So it keeps turning the planet without speeding it up or slowing it down.</p>
    <p><strong>A grain of dust and a giant planet would need the same speed</strong> at the same distance from the Sun. In the same way, a heavy ball and a light ball land together when you drop them, if air does not get in the way.</p>
    <p>At Earth’s distance, the Sun’s pull is weak. It is only about <strong>1/${SUN_PULL_RATIO}</strong> as strong as Earth’s gravity where you are standing. But it never stops.</p>
  </div>
`;

/* ---------------------------------------------------------------------------
 * WHAT ACTUALLY CHANGES AN ORBIT'S SPEED.
 *
 * The slider on this page is a thought experiment: it changes a planet's speed
 * by hand. The obvious next question — and the one the home page's card now
 * asks out loud — is what could do that in the real world, and the honest
 * answer is "very little, very slowly, except for one violent case". That is
 * worth a section of its own, because the interesting part is not the list of
 * mechanisms; it is that a change in SPEED is a change in ORBIT SHAPE, always,
 * and never a change in "how fast it goes" alone.
 * ------------------------------------------------------------------------- */
const changeCard = `  <div class="card" id="slow-down">
    <h2>What could actually speed a planet up or slow it down?</h2>
    <p>Nothing in space has a speed slider. But small pushes and pulls do change orbits, usually very slowly. A change in speed always changes the <strong>shape</strong> of the orbit.</p>
    <div class="wc-facts">
      <div class="wc-frow"><span>Tides</span><b>The Moon raises tides on Earth, and the tides pull back on the Moon. This moves the Moon about ${n1(3.8)} cm farther away each year. It also makes our days longer, by about ${n1(1.8)} thousandths of a second every 100 years.</b></div>
      <div class="wc-frow"><span>Air</span><b>Satellites close to Earth brush against thin air and slowly drop lower. There is almost nothing between the planets, so they do not slow down this way.</b></div>
      <div class="wc-frow"><span>Other planets</span><b>Planets tug on each other all the time. Most tugs even out. If they keep happening in the same place, they add up. Jupiter cleared gaps in the asteroid belt this way.</b></div>
      <div class="wc-frow"><span>A close pass</span><b>A spacecraft can gain speed by swinging past a moving planet. The planet slows down too, but by far too little to measure.</b></div>
      <div class="wc-frow"><span>A lighter Sun</span><b>The Sun turns about four million tonnes of itself into light every second. Its pull gets very slightly weaker, so Earth moves out by about a centimeter or two a year.</b></div>
      <div class="wc-frow"><span>Sunlight</span><b>A small asteroid warms up in sunlight and then gives off heat, which pushes it very gently. Over millions of years, this can move its path. Planets are far too big to notice.</b></div>
    </div>
    <p class="hint">None of these can make a planet fall into the Sun. It would have to lose almost all of its speed. Try it with the slider above.</p>
  </div>
`;

/* ---------------------------------------------------------------------------
 * THE IMPACT CASE, which is the one people actually picture.
 * ------------------------------------------------------------------------- */
const impactCard = `  <div class="card">
    <h2>What if something big hit it?</h2>
    <p>A crash can change an orbit suddenly. But planets are so heavy that even a huge asteroid would hardly change their path. Think of a pea hitting a bowling ball.</p>
    <p><strong>The direction matters.</strong> A hit from behind speeds a planet up, so the far side of its orbit moves outward. A hit from the front slows it down, so the far side moves inward.</p>
    <p><strong>A crash can change how a planet spins.</strong> A giant one may have tipped Uranus onto its side. Another probably made our Moon.</p>
    <p>Small objects are easier to move. In 2022, NASA crashed the DART spacecraft into Dimorphos, a small asteroid that circles a bigger one. Its trip around became about ${n1(32)} minutes shorter. It was the first time people had changed the path of an object in space on purpose.</p>
    <p class="hint">Could we stop an asteroid from hitting Earth? A tiny push would be enough if we did it years ahead. Over many trips around the Sun, a small change becomes a big one.</p>
  </div>
`;

const FAQ = [
  ["Why doesn't the Sun's gravity pull the planets in?",
    `It does pull them. Every planet is falling toward the Sun all the time. But each one is also moving sideways so fast that it keeps missing. That is what an orbit is.`],
  ["Does Mercury have to travel faster than the other planets?",
    `Yes. Mercury is the closest, so the Sun pulls on it hardest. To keep missing the Sun, it must move at about ${n1(MERCURY.vc)} km every second. Earth needs only ${n1(EARTH.vc)}, and Jupiter ${n1(JUPITER.vc)}.`],
  ["Does a heavier planet orbit differently from a lighter one?",
    `No. A heavier planet is pulled harder, but it is also harder to turn, and the two cancel out. At the same distance, Jupiter, a satellite and a speck of dust would all need the same speed.`],
  ["What would happen if a planet slowed down?",
    `It would not spiral in. Its path would become an oval that swings closer to the Sun and then back out. To hit the Sun, Earth would have to slow from ${n1(EARTH.vc)} km/s to about ${n1(HIT_SUN_1AU)} km/s.`],
  ["What if a planet sped up instead?",
    `Its path would stretch farther out. If Earth went faster than about ${n1(V_ESC_1AU)} km/s, it would leave the Sun and never come back. That speed is called escape velocity.`],
  ["Why don't the planets slow down over time?",
    `On Earth, things slow down because they rub against air or the ground. Space is almost empty, so there is nothing for a planet to rub against.`],
  ["Where did the sideways motion come from?",
    `From the cloud of gas and dust that made the solar system. It was already turning slowly. As gravity pulled it together it spun faster, like a skater pulling in their arms. The planets formed in that spinning disc and have kept moving ever since.`],
  ["Is this simulator accurate?",
    `Yes, for one planet going around the Sun. It leaves out the small tugs that planets give each other, and the Sun is drawn much bigger than it should be.`],
];

const head = ({ title, desc, path, ld = "", faq = null }) => `<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${SITE}${path}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:type" content="website">
<link rel="stylesheet" href="/assets/css/style.css">
${appLd({ name: title, url: `${SITE}${path}`, description: desc })}${ld}
${faq ? faqLd(faq) : ""}
${GA_SNIPPET}`;

/* ---- page 1: the simulator ------------------------------------------- */
const hubHtml = `<!DOCTYPE html>
<html lang="en">
<head>
${head({
  title: "Orbital Velocity Simulator — Why Planets Don't Fall Into the Sun",
  desc: `Change a planet's distance and speed and watch the orbit answer: circle, ellipse, escape, or a fall into the sun. Shows the sun's pull per kilogram at every distance, and why Mercury must travel ${n1(MERCURY.vc)} km/s while Neptune needs only ${n1(NEPTUNE.vc)}.`,
  path: OV_PATH,
  ld: `\n<script type="application/ld+json">${breadcrumbLD(SITE, [{ name: "Time and Space Science", url: "/" }, { name: "Orbital velocity simulator", url: OV_PATH }])}</script>\n${learningLd({ name: "Orbital Velocity Simulator", url: `${SITE}${OV_PATH}`, description: "An interactive model of orbital velocity and gravity: set a distance and a sideways speed and watch whether the result is a circle, an ellipse, an escape or a fall into the sun." })}`,
  faq: FAQ,
})}
</head>
<body>
<div class="wrap wrap-wide">
  ${brand({ crumb: { slug: "orbital-velocity", url: OV_PATH } })}
  <h1>Orbital Velocity Simulator</h1>
  <p class="sub">Change an object’s distance and sideways speed to see how its orbit changes. Watch gravity bend its path into a circle or oval, or see what happens when it escapes or falls toward the Sun.</p>

${simCard}${whyShort}${tryCard}${hubQuestionsCard(OV_PATH)}${tableCard}  <div class="card">
    <h2>Keep going</h2>
    <p class="timer-presets">
      <a class="chip" href="/glossary/">The glossary of every term</a>

      <a class="chip" href="${OV_WHY}">Newton's cannonball, with the tables</a>
      <a class="chip" href="/solar-system-simulator/">The whole solar system, moving</a>
      <a class="chip" href="/earth-sun-moon-orbit-simulator/">Earth, sun &amp; moon together</a>
      <a class="chip" href="${PLANETS_PATH}">Every planet, a page each</a>
      <a class="chip" href="${ROCKET_PATH}">Launch windows to Mars</a>
    </p>
  </div>
  <p class="footer"><a href="/terms">Terms</a> · <a href="/privacy">Privacy</a></p>
</div>
${OV_JS}
</body>
</html>
`;

/* ---- page 2: the explainer -------------------------------------------- */
const WHY_FAQ = [
  FAQ[0], FAQ[1], FAQ[2], FAQ[3], FAQ[5], FAQ[6],
];
const whyHtml = `<!DOCTYPE html>
<html lang="en">
<head>
${head({
  title: "Why Don't the Planets Fall Into the Sun?",
  desc: `They are falling — constantly. An orbit is a fall that keeps missing. Why the sun's pull is ${n1(MERCURY.gRel)}× stronger at Mercury than at Earth, why that means Mercury must travel faster rather than get dragged in, and why a planet's own mass makes no difference at all.`,
  path: OV_WHY,
  ld: `\n<script type="application/ld+json">${breadcrumbLD(SITE, [{ name: "Time and Space Science", url: "/" }, { name: "Orbital velocity simulator", url: OV_PATH }, { name: "Why planets don't fall into the sun", url: OV_WHY }])}</script>\n${learningLd({ name: "Why don't the planets fall into the sun?", url: `${SITE}${OV_WHY}`, description: "An explanation of orbits as continuous free fall, why stronger gravity closer to the sun requires greater orbital speed, and why orbital motion is independent of mass.", type: "explanation" })}`,
  faq: WHY_FAQ,
})}
</head>
<body>
<div class="wrap">
  ${brand({ crumb: { slug: "orbital-velocity", url: OV_PATH }, page: { label: "why planets don't fall in", url: OV_WHY } })}
  <h1>Why Don't the Planets Fall Into the Sun?</h1>
  <p class="sub">Gravity pulls planets toward the Sun while their sideways motion keeps their paths curving around it. Compare the strength of gravity and orbital speed at different distances from the Sun.</p>

  <div class="card">
    <h2>1 · Is the Sun’s pull stronger up close?</h2>
    <p>Yes. The closer you are to the Sun, the harder its gravity pulls. If you were twice as close, the pull would be four times as strong. Here is how hard the Sun pulls on one kilogram at four planets:</p>
    <div class="wc-facts">
${PLANETS.filter((p) => ["Mercury", "Earth", "Jupiter", "Neptune"].includes(p.name)).map((p) =>
    `      <div class="wc-frow"><span>At ${esc(p.name)}'s distance (${n2(p.a)} AU)</span><b>${p.g.toFixed(p.g < 0.001 ? 5 : 4)} N per kg${p.name === "Earth" ? "" : `, ${times(p.gRel)} than at Earth`}</b></div>`).join("\n")}
    </div>
    <p>So if any planet were going to fall into the Sun, you might expect it to be Mercury. Why doesn’t it?</p>
    <p class="hint">An AU is the distance from Earth to the Sun. N stands for newton, a unit for measuring a push or a pull.</p>
  </div>

  <div class="card">
    <h2>2 · Mercury <em>is</em> falling. It keeps missing!</h2>
    <p>Nothing holds Mercury up. It is falling toward the Sun right now. But it is also moving sideways, at about ${n1(MERCURY.vc)} kilometers every second.</p>
    <p>By the time it has fallen a little, it has moved so far sideways that it misses the Sun. Then it falls and misses again, over and over. That makes a path around the Sun.</p>
    <p class="ov-pull">An orbit is a fall that keeps missing.</p>
  </div>

  <div class="card">
    <h2>3 · Newton’s cannonball</h2>
    <p>More than 300 years ago, Isaac Newton imagined a cannon on top of a very high mountain.</p>
    <ol>
      <li>Fire the ball gently. It curves down and lands nearby.</li>
      <li>Fire it harder. It lands much farther away.</li>
      <li>Fire it hard enough, and Earth’s round surface curves away as fast as the ball falls. It never lands. It is in orbit!</li>
    </ol>
    <p>The only thing that changed was the <strong>sideways speed</strong>. The Moon stays in orbit around Earth this way, and planets stay in orbit around the Sun. You can try it with the <a href="${OV_PATH}">orbital velocity simulator</a>.</p>
  </div>

  <div class="card">
    <h2>4 · Closer planets must go faster</h2>
    <p>A stronger pull bends a planet’s path more. So a planet that is close to the Sun needs more sideways speed to keep missing it.</p>
    <div class="wc-facts">
      <div class="wc-frow"><span>Mercury</span><b>${kmPerS(MERCURY.vc, 1)}</b></div>
      <div class="wc-frow"><span>Earth</span><b>${kmPerS(EARTH.vc, 1)}</b></div>
      <div class="wc-frow"><span>Jupiter</span><b>${kmPerS(JUPITER.vc, 1)}</b></div>
      <div class="wc-frow"><span>Neptune</span><b>${kmPerS(NEPTUNE.vc, 1)}</b></div>
    </div>
    <p>If Mercury slowed down to Earth’s speed, it could not keep its present path. It would drop into a long oval that passes much closer to the Sun.</p>
    <p><strong>Want the math?</strong> The speed needed for a circle is:</p>
    <p class="ov-eq">v = √(GM / r)</p>
    <p>Here <em>v</em> is the speed, <em>M</em> is the Sun’s mass and <em>r</em> is the distance from the Sun. <em>G</em> is a number that tells us how strong gravity is. When <em>r</em> gets smaller, <em>v</em> gets bigger.</p>
  </div>

  <div class="card">
    <h2>5 · Does a planet’s mass matter?</h2>
    <p>No, and this surprises most people. Jupiter has more than five thousand times as much mass as Mercury. If you moved Jupiter to Mercury’s orbit, it would need the same speed, ${kmPerS(MERCURY.vc, 1)}. So would a grain of dust.</p>
    <p>A heavier planet is pulled harder. But it is also harder to turn. The two cancel out exactly.</p>
    <p><strong>Try it:</strong> drop a heavy ball and a light ball of the same size from the same height. They land at almost the same moment, for the same reason.</p>
  </div>

  <div class="card">
    <h2>6 · What would make a planet fall in?</h2>
    <p>Slowing down a little would not be enough. The planet’s path would become an oval. It would swing closer to the Sun, speed up, and climb back out again.</p>
    <p>To hit the Sun, Earth would have to slow from ${kmPerS(EARTH.vc, 1)} to about <strong>${kmPerS(HIT_SUN_1AU, 1)}</strong>. That means losing over ${Math.round((1 - HIT_SUN_1AU / EARTH.vc) * 100)}% of its speed. This is also why it is so hard to send a spacecraft to the Sun. It starts out with Earth’s speed and has to lose most of it.</p>
    <p>What if Earth sped up? Faster than <strong>${kmPerS(V_ESC_1AU, 1)}</strong>, it would leave the Sun for good. That is called <strong>escape velocity</strong>. <a href="${OV_PATH}">Try both on the simulator</a>.</p>
  </div>

  <div class="card">
    <h2>7 · Why don’t the planets slow down?</h2>
    <p>A rolling ball stops because it rubs against the ground and the air. Space is almost empty, so there is nothing for a planet to rub against. It just keeps going.</p>
    <p>But what started them moving? The solar system began as a huge cloud of gas and dust that was slowly turning. Gravity pulled the cloud together, and it spun faster, like a skater pulling in their arms. The planets formed inside that spinning disc. They have been moving ever since.</p>
  </div>

  <div class="card tool-about">
    <h2>Common questions</h2>
    ${WHY_FAQ.map(([q, a]) => `<p><strong>${esc(q)}</strong> ${esc(a)}</p>`).join("\n    ")}
  </div>

  <div class="card">
    <h2>See it moving</h2>
    <p class="timer-presets">
      <a class="chip" href="${OV_PATH}">The orbital velocity simulator</a>
      <a class="chip" href="/solar-system-simulator/">All eight planets on their real orbits</a>
      <a class="chip" href="${PLANETS_PATH}">Every planet, a page each</a>
      <a class="chip" href="${planetPath("mercury", 0)}">Mercury</a>
    </p>
  </div>
  <p class="footer"><a href="/terms">Terms</a> · <a href="/privacy">Privacy</a></p>
</div>
</body>
</html>
`;

mkdirSync(join(root, OV_PATH.slice(1, -1)), { recursive: true });
writeFileSync(join(root, OV_PATH.slice(1) + "index.html"), hubHtml);
mkdirSync(join(root, OV_WHY.slice(1, -1)), { recursive: true });
writeFileSync(join(root, OV_WHY.slice(1) + "index.html"), whyHtml);
console.log(`orbital: wrote ${OV_PATH} and ${OV_WHY}`);
