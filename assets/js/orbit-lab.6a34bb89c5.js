var PL_RAD=Math.PI/180, PL_DAY=86400000, PL_J2000=2451545, PL_J1970=2440588;
/* [name, a, e, I, L, longPeri, longNode] at J2000, then the same six per
   Julian century. a in AU, angles in degrees. */
var PL_EL=[
 ['Mercury',0.38709927,0.20563593,7.00497902,252.25032350,77.45779628,48.33076593,
            0.00000037,0.00001906,-0.00594749,149472.67411175,0.16047689,-0.12534081],
 ['Venus',  0.72333566,0.00677672,3.39467605,181.97909950,131.60246718,76.67984255,
            0.00000390,-0.00004107,-0.00078890,58517.81538729,0.00268329,-0.27769418],
 ['Earth',  1.00000261,0.01671123,-0.00001531,100.46457166,102.93768193,0.0,
            0.00000562,-0.00004392,-0.01294668,35999.37244981,0.32327364,0.0],
 ['Mars',   1.52371034,0.09339410,1.84969142,-4.55343205,-23.94362959,49.55953891,
            0.00001847,0.00007882,-0.00813131,19140.30268499,0.44441088,-0.29257343],
 ['Jupiter',5.20288700,0.04838624,1.30439695,34.39644051,14.72847983,100.47390909,
            -0.00011607,-0.00013253,-0.00183714,3034.74612775,0.21252668,0.20469106],
 ['Saturn', 9.53667594,0.05386179,2.48599187,49.95424423,92.59887831,113.66242448,
            -0.00125060,-0.00050991,0.00193609,1222.49362201,-0.41897216,-0.28867794],
 ['Uranus', 19.18916464,0.04725744,0.77263783,313.23810451,170.95427630,74.01692503,
            -0.00196176,-0.00004397,-0.00242939,428.48202785,0.40805281,0.04240589],
 ['Neptune',30.06992276,0.00859048,1.77004347,-55.12002969,44.96476227,131.78422574,
            0.00026291,0.00005105,0.00035372,218.45945325,-0.32241464,-0.00508664],
 /* PLUTO IS A DWARF PLANET and the page says so wherever it appears. It is here
    because it is the one body whose orbit makes two things visible that nothing
    else on this page can: a 17-degree inclination, against the 0.8-to-7 of
    everything else, and an eccentricity that carries it inside Neptune's orbit
    for twenty years of every 248. Same JPL approximate-elements table and the
    same rates as the eight above, so check-planets proves it the same way. */
 ['Pluto',  39.48211675,0.24882730,17.14001206,238.92903833,224.06891629,110.30393684,
            -0.00031596,0.00005170,0.00004818,145.20780515,-0.04062942,-0.01183482]
];
/* mean diameters in km, for the size disclaimer and the to-scale rungs */
var PL_DIA={ Sun:1391400, Mercury:4879, Venus:12104, Earth:12742, Mars:6779,
             Jupiter:139820, Saturn:116460, Uranus:50724, Neptune:49244, Pluto:2377, Moon:3474 };
var PL_AU=149597870;

function plCent(ms){ return (ms/PL_DAY - 0.5 + PL_J1970 - PL_J2000)/36525; }
function plWrap(d){ return ((d%360)+360)%360; }

/* Kepler's equation, Newton–Raphson. The eccentricities here top out at Mercury's
   0.206, where six iterations are already past double precision. */
function plKepler(M,e){
  var E=M+e*Math.sin(M), i, dE;
  for(i=0;i<8;i++){
    dE=(E-e*Math.sin(E)-M)/(1-e*Math.cos(E));
    E-=dE; if(Math.abs(dE)<1e-12) break;
  }
  return E;
}

/* Heliocentric ecliptic position of one planet, in AU: {x,y,z,lon,lat,r}.
   x points at the March equinox, z at the north ecliptic pole. */
function plPos(idx,ms){
  var p=PL_EL[idx], T=plCent(ms);
  var a=p[1]+p[7]*T, e=p[2]+p[8]*T, I=(p[3]+p[9]*T)*PL_RAD;
  var L=p[4]+p[10]*T, w=p[5]+p[11]*T, O=(p[6]+p[12]*T)*PL_RAD;
  var argPeri=(w-p[6]-p[12]*T)*PL_RAD;               /* omega = long.peri - node */
  var M=plWrap(L-w); if(M>180) M-=360; M*=PL_RAD;
  var E=plKepler(M,e);
  /* position in the orbital plane, perifocal coordinates */
  var xo=a*(Math.cos(E)-e), yo=a*Math.sqrt(1-e*e)*Math.sin(E);
  var cw=Math.cos(argPeri), sw=Math.sin(argPeri), cO=Math.cos(O), sO=Math.sin(O),
      cI=Math.cos(I), sI=Math.sin(I);
  var x=(cw*cO-sw*sO*cI)*xo+(-sw*cO-cw*sO*cI)*yo;
  var y=(cw*sO+sw*cO*cI)*xo+(-sw*sO+cw*cO*cI)*yo;
  var z=(sw*sI)*xo+(cw*sI)*yo;
  var r=Math.sqrt(x*x+y*y+z*z);
  return { x:x, y:y, z:z, r:r, a:a, e:e,
           lon:plWrap(Math.atan2(y,x)/PL_RAD), lat:Math.asin(z/r)/PL_RAD };
}
function plName(idx){ return PL_EL[idx][0]; }
/* Kepler's third law: the period falls out of the axis, so the "how far does it
   get in a decade" copy cannot disagree with the drawing. */
function plPeriodDays(idx){ var a=PL_EL[idx][1]; return 365.256898*Math.pow(a,1.5); }

var OB_D=864e5, OB_R=Math.PI/180, OB_K=0.01720209895, OB_W=720, OB_H=560;
var OB_PL=[['Mercury','#b9a999'],['Venus','#e6c88a'],['Earth','#7cb8ff'],['Mars','#e2885f'],['Jupiter','#d9a878'],
 ['Saturn','#e3cd9a'],['Uranus','#8fd0da'],['Neptune','#8aa6ee'],['Pluto','#c9b7a8']];
function obF(n){ return (Math.round(n*10)/10).toString(); }
/* a pass is [ms, q, e, i, node, argPeri] */
function obAt(b,ms){
  var P=b.passes,n=P.length,k,f,j,o,a;
  for(k=0;k<n-1;k++) if(ms>=P[k][0]&&ms<P[k+1][0]){
    f=(ms-P[k][0])/(P[k+1][0]-P[k][0]); o=[];
    for(j=1;j<6;j++) o.push(P[k][j]+(P[k+1][j]-P[k][j])*f);
    a=o[0]/(1-o[1]);
    return { q:o[0], e:o[1], i:o[2], O:o[3], w:o[4], a:a, M:2*Math.PI*f };
  }
  o=ms<P[0][0]?P[0]:P[n-1]; a=o[1]/(1-o[2]);
  return { q:o[1], e:o[2], i:o[3], O:o[4], w:o[5], a:a, M:OB_K*Math.pow(Math.abs(a),-1.5)*(ms-o[0])/OB_D };
}
/* a point in the orbit's own plane, turned into the planets' frame */
function obTurn(o,x,y){
  var cw=Math.cos(o.w*OB_R),sw=Math.sin(o.w*OB_R),cO=Math.cos(o.O*OB_R),sO=Math.sin(o.O*OB_R),cI=Math.cos(o.i*OB_R),sI=Math.sin(o.i*OB_R);
  return [(cw*cO-sw*sO*cI)*x+(-sw*cO-cw*sO*cI)*y,(cw*sO+sw*cO*cI)*x+(-sw*sO+cw*cO*cI)*y,sw*sI*x+cw*sI*y];
}
function obLen(p){ return Math.sqrt(p[0]*p[0]+p[1]*p[1]+p[2]*p[2]); }
function obPos(b,ms){
  var o=obAt(b,ms),M=o.M,e=o.e,E,i,d,s;
  if(e<1){
    M=((M+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI; E=M+0.85*e*(M<0?-1:1);
    for(i=0;i<60;i++){ d=(E-e*Math.sin(E)-M)/(1-e*Math.cos(E)); E-=d; if(Math.abs(d)<1e-13) break; }
    return obTurn(o,o.a*(Math.cos(E)-e),o.a*Math.sqrt(1-e*e)*Math.sin(E));
  }
  s=M<0?-1:1; M=Math.abs(M); E=Math.pow(6*M,1/3);   /* always at or above the root, so Newton walks straight down */
  for(i=0;i<200;i++){ d=(e*Math.sinh(E)-E-M)/(e*Math.cosh(E)-1); E-=d; if(!(Math.abs(d)>1e-14)) break; }
  return obTurn(o,o.a*(Math.cosh(E)-e),-o.a*Math.sqrt(e*e-1)*s*Math.sinh(E));
}
/* km/s, from distance and orbit size alone */
function obSpeed(b,ms){ var o=obAt(b,ms); return 29.7847*Math.sqrt(2/obLen(obPos(b,ms))-1/o.a); }
/* everything about a view that does not change while it plays */
/* how tall the path is, so a flat one can fill a wide picture */
function obThick(v){ var i,z=0; for(i=0;i<v.pts.length;i++){ if(obLen(v.pts[i])<2*v.R) z=Math.max(z,Math.abs(v.pts[i][2]-v.c[2])); } v.z=Math.min(1,z/v.R+.06); return v; }
/* which lap a date is on; a planet can shift the path between two laps */
function obLap(b,ms){ var k,n=b.passes.length; for(k=n-2;k>0;k--) if(ms>=b.passes[k][0]) return k; return 0; }
function obView(b,near,pass,ms){
  var v={near:near,lap:obLap(b,ms)},p,i,t,o,n=near?260:420,lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9],pts=[],pad;
  if(near){ p=b.passes[pass][0]; v.t0=p-b.nearDays*OB_D; v.t1=p+b.nearDays*OB_D; v.at=p; }
  else { v.t0=b.span[0]; v.t1=b.span[1]; v.at=v.t1; }
  v.step=near?b.nearStep:b.step; v.pts=pts;
  o=obAt(b,near?v.at:b.passes[v.lap][0]+1);
  if(o.e<1&&!b.open) for(i=0;i<=n;i++){ t=i/n*2*Math.PI; pts.push(obTurn(o,o.a*(Math.cos(t)-o.e),o.a*Math.sqrt(1-o.e*o.e)*Math.sin(t))); }
  else for(i=0;i<=n;i++){ t=2*i/n-1; t=t*t*t*0.985+t*0.015;       /* crowd the samples where it turns */
    p=b.passes[0][0]; pts.push(obPos(b,t<0?p+(p-v.t0)*t:p+(v.t1-p)*t)); }
  v.dots=[]; var d0=v.t0,d1=v.t1; if(!near&&b.passes.length>1){ d0=b.passes[v.lap][0]; d1=b.passes[v.lap+1][0]; }
  for(t=Math.ceil(d0/(v.step*OB_D))*v.step*OB_D;t<=d1&&v.dots.length<400;t+=v.step*OB_D) v.dots.push(obPos(b,t));
  if(near||b.round){ v.c=[0,0,0]; v.R=near?b.near:b.round; return obThick(v); }
  for(i=0;i<pts.length;i++) for(p=0;p<3;p++){ lo[p]=Math.min(lo[p],pts[i][p],0); hi[p]=Math.max(hi[p],pts[i][p],0); }
  v.c=[(lo[0]+hi[0])/2,(lo[1]+hi[1])/2,(lo[2]+hi[2])/2];
  pad=Math.min(5.6,0.35*obLen([hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2]])); v.R=obLen(v.c)+pad;
  for(i=0;i<pts.length;i++) v.R=Math.max(v.R,1.05*obLen([pts[i][0]-v.c[0],pts[i][1]-v.c[1],pts[i][2]-v.c[2]]));
  return obThick(v);
}
function obSvg(b,v,ms,cam){
  var cy=Math.cos(cam.yaw*OB_R),sy=Math.sin(cam.yaw*OB_R),ct=Math.cos(cam.tilt*OB_R),st=Math.sin(cam.tilt*OB_R),out='',i,j,s,boxes=[],
    k=Math.min((OB_W/2-24)/v.R,(OB_H/2-26)/(v.R*Math.min(1,ct+v.z*st)));
  function pr(p){ var x=p[0]-v.c[0],y=p[1]-v.c[1],z=p[2]-v.c[2]; return [OB_W/2+k*(x*cy-y*sy),OB_H/2-k*((x*sy+y*cy)*ct+z*st)]; }
  function on(q){ return q[0]>4&&q[0]<OB_W-4&&q[1]>4&&q[1]<OB_H-4; }
  /* a label that would land on another is left out; the dot still shows */
  function free(q,t,dy){ var w=t.length*7+4,x=q[0],y=q[1]+dy,i,o; for(i=0;i<boxes.length;i++){ o=boxes[i]; if(Math.abs(o[0]-x)<o[2]+w&&Math.abs(o[1]-y)<24) return false; } boxes.push([x,y,w]); return true; }
  function lab(q,t,c,dy){ return on(q)&&free(q,t,dy)?'<text x="'+obF(Math.min(OB_W-50,Math.max(50,q[0])))+'" y="'+obF(q[1]+dy)+'" text-anchor="middle" fill="'+c+'">'+t+'</text>':''; }
  var sun=pr([0,0,0]),me=obPos(b,ms),m=pr(me),labs='',reach=v.R*1.3+obLen(v.c);
  if(on(m)) free(m,b.short+'  ',m[1]>OB_H-44?-18:30);
  labs+=lab(sun,'Sun','#ffd54a',30);
  for(i=0;i<9;i++){
    var a=PL_EL[i][1],px=a*k; if((i===8&&!b.pluto)||px<13||a>reach) continue;
    s=''; var per=plPeriodDays(i)*OB_D;
    for(j=0;j<=90;j++){ var w=plPos(i,ms+per*j/90),q=pr([w.x,w.y,w.z]); s+=(j?' ':'')+obF(q[0])+','+obF(q[1]); }
    out+='<polyline points="'+s+'" fill="none" stroke="'+OB_PL[i][1]+'" stroke-opacity=".45" stroke-width="1.3"/>';
    w=plPos(i,ms); q=pr([w.x,w.y,w.z]);
    if(on(q)) out+='<circle cx="'+obF(q[0])+'" cy="'+obF(q[1])+'" r="'+(i===2?5.5:i>3&&i<8?6:4.5)+'" fill="'+OB_PL[i][1]+'"/>';
    if(px>38) labs+=lab(q,OB_PL[i][0],OB_PL[i][1],-11);
  }
  /* the path: solid above the planets' level, dashed below it */
  var run=[],side=null;
  function flush(){ if(run.length>1) out+='<polyline points="'+run.join(' ')+'" fill="none" stroke="#7dd3fc" stroke-width="'+(side?2.6:2)+'" stroke-opacity="'+(side?.95:.7)+'"'+(side?'':' stroke-dasharray="7 6"')+'/>'; }
  for(i=0;i<v.pts.length;i++){
    q=pr(v.pts[i]); var up=v.pts[i][2]>=0, far=Math.abs(q[0])>4e3||Math.abs(q[1])>4e3, xy=obF(q[0])+','+obF(q[1]);
    if(far){ flush(); run=[]; side=null; continue; }
    if(side!==null&&up!==side){ run.push(xy); flush(); run=[]; }
    side=up; run.push(xy);
  }
  flush();
  for(i=0;i<v.dots.length;i++){ q=pr(v.dots[i]); if(on(q)) out+='<circle cx="'+obF(q[0])+'" cy="'+obF(q[1])+'" r="2.6" fill="#e0f2fe"/>'; }
  out+='<circle cx="'+obF(sun[0])+'" cy="'+obF(sun[1])+'" r="17" fill="#ffd54a" fill-opacity=".2"/><circle cx="'+obF(sun[0])+'" cy="'+obF(sun[1])+'" r="9" fill="#ffd54a"/>';
  if(on(m)){
    var foot=pr([me[0],me[1],0]),r=obLen(me);
    if(Math.abs(foot[1]-m[1])>14) out+='<line x1="'+obF(m[0])+'" y1="'+obF(m[1])+'" x2="'+obF(foot[0])+'" y2="'+obF(foot[1])+'" stroke="#94a3b8" stroke-width="1.4" stroke-dasharray="2 5"/><circle cx="'+obF(foot[0])+'" cy="'+obF(foot[1])+'" r="2.5" fill="#94a3b8"/>';
    if(b.tail&&r<4.2){
      /* both tails lead away from the Sun; the dust one bends back along the path */
      var L=88*Math.pow(Math.min(1,0.6/r),0.75),was=obPos(b,ms-OB_D),bk=[was[0]-me[0],was[1]-me[1],was[2]-me[2]],bl=obLen(bk)||1,u=[],d=[];
      for(j=0;j<3;j++){ u.push(me[j]+me[j]/r*L/k); d.push(me[j]+(me[j]/r*0.78+bk[j]/bl*0.42)*L/k); }
      var g=pr(u),e=pr(d),h=[m[0]+(g[0]-m[0])*.5,m[1]+(g[1]-m[1])*.5];
      out+='<path d="M'+obF(m[0])+' '+obF(m[1])+'Q'+obF(h[0])+' '+obF(h[1])+' '+obF(e[0])+' '+obF(e[1])+'" fill="none" stroke="#fde9c0" stroke-opacity=".75" stroke-width="7" stroke-linecap="round"/>';
      out+='<line x1="'+obF(m[0])+'" y1="'+obF(m[1])+'" x2="'+obF(g[0])+'" y2="'+obF(g[1])+'" stroke="#7dd3fc" stroke-width="3.5" stroke-linecap="round"/>';
    }
    out+='<circle cx="'+obF(m[0])+'" cy="'+obF(m[1])+'" r="8" fill="#fff" stroke="#0a1020" stroke-width="2"/>';
    labs+='<text class="ob-me" x="'+obF(Math.min(OB_W-90,Math.max(90,m[0])))+'" y="'+obF(m[1]>OB_H-44?m[1]-18:m[1]+30)+'" text-anchor="middle" fill="#fff">'+b.short+'</text>';
  }
  return '<rect width="'+OB_W+'" height="'+OB_H+'" fill="#080d1a"/>'+out+labs;
}
/* where it is, in words */
function obWhere(b,ms){
  var r=obLen(obPos(b,ms)),i,s,mv=obLen(obPos(b,ms+OB_D))-r;
  for(i=0;i<8&&PL_EL[i][1]<r;i++);
  s=i===0?'closer to the Sun than Mercury':i===8?'farther out than Neptune':'about as far from the Sun as the space between '+OB_PL[i-1][0]+' and '+OB_PL[i][0];
  return b.short+' is '+s+', and it is '+(Math.abs(mv)<1e-5?'at a turning point':mv<0?'falling in toward the Sun, speeding up':'climbing away from the Sun, slowing down')+'.';
}
function obDate(ms){ return new Date(ms).toLocaleDateString('en-US',{year:'numeric',month:'long',day:'numeric',timeZone:'UTC'}); }
function obNum(n){ return n>=100?Math.round(n).toLocaleString('en-US'):n>=10?n.toFixed(1):n.toFixed(2); }
function obFar(au,mi){ var n=au*149.5978707*(mi?0.62137119:1); return (n>=1000?(n/1000).toFixed(n>=1e4?1:2)+' billion ':Math.round(n)+' million ')+(mi?'miles':'km'); }
function obLight(au){ var m=au*499.004784/60; return m<90?Math.round(m)+' minutes':(m/60).toFixed(1)+' hours'; }
function obRows(b,ms){
  var p=obPos(b,ms),e=plPos(2,ms),d=obLen([p[0]-e.x,p[1]-e.y,p[2]-e.z]);
  return { sun:obLen(p), earth:d, speed:obSpeed(b,ms), light:obLight(d) };
}

(function(){
  [].forEach.call(document.querySelectorAll('.ob-lab'),function(box){
    var b=JSON.parse(box.querySelector('.ob-data').textContent),svg=box.querySelector('svg'),$=function(n){ return box.querySelector('[data-ob="'+n+'"]'); };
    var view=obView(b,false,0,Date.now()),cam={yaw:b.yaw,tilt:b.tilt},ms=Date.now(),raf=0,last=0,due=0,sl=$('slide'),dt=$('date');
    function big(au){ return obNum(au)+' AU <small>('+obFar(au,window.acUnitFt&&acUnitFt()==='ft')+')</small>'; }
    function clamp(t){ return Math.min(view.t1,Math.max(view.t0,t)); }
    function draw(){
      due=0; if(!view.near&&!b.open&&obLap(b,ms)!==view.lap) view=obView(b,false,0,ms); svg.innerHTML=obSvg(b,view,ms,cam);
      var r=obRows(b,ms);
      $('when').textContent=obDate(ms); $('sun').innerHTML=big(r.sun); $('earth').innerHTML=big(r.earth);
      $('speed').textContent=window.acFmt?acFmt(r.speed,'km/s',-1):r.speed.toFixed(1)+' km/s';
      $('light').textContent=r.light; if(!raf) $('where').textContent=obWhere(b,ms);
      sl.value=Math.round((ms-view.t0)/(view.t1-view.t0)*2000); sl.setAttribute('aria-valuetext',obDate(ms));
      if(document.activeElement!==dt) dt.value=new Date(ms).toISOString().slice(0,10);
    }
    function ask(){ if(!due) due=requestAnimationFrame(draw); }
    function stop(){ if(raf) cancelAnimationFrame(raf); raf=0; $('play').textContent='Play'; ask(); }
    function set(near,pass){ view=obView(b,near,pass,ms); [].forEach.call(box.querySelectorAll('[data-view]'),function(x){ x.setAttribute('aria-pressed',(x.getAttribute('data-view')==='near')===near?'true':'false'); }); }
    function nearest(){ var i,k=0; for(i=1;i<b.passes.length;i++) if(Math.abs(b.passes[i][0]-ms)<Math.abs(b.passes[k][0]-ms)) k=i; return k; }
    function frame(t){
      if(!raf) return; var d=last?Math.min(80,t-last):16; last=t;
      ms+=(view.t1-view.t0)*d/(view.near?22000:34000); if(ms>=view.t1) ms=view.t0;
      draw(); raf=requestAnimationFrame(frame);
    }
    box.addEventListener('click',function(ev){
      var t=ev.target.closest('button'); if(!t) return; var a;
      if((a=t.getAttribute('data-view'))){ stop(); if(a==='near'){ var k=nearest(); set(true,k); if(ms<view.t0||ms>view.t1) ms=view.at; } else set(false,0); ask(); }
      else if((a=t.getAttribute('data-pass'))){ stop(); set(true,+a); ms=view.at; ask(); }
      else if((a=t.getAttribute('data-date'))){ stop(); set(false,0); ms=clamp(+a); ask(); }
      else if((a=t.getAttribute('data-tilt'))){ cam.tilt=+a; ask(); }
      else if((a=t.getAttribute('data-turn'))){ cam.yaw+=+a; ask(); }
      else if(t===$('now')){ stop(); ms=Date.now(); if(ms<view.t0||ms>view.t1) set(false,0); ask(); }
      else if(t===$('play')){ if(raf) stop(); else { if(ms>=view.t1) ms=view.t0; last=0; t.textContent='Pause'; raf=requestAnimationFrame(frame); } }
    });
    sl.addEventListener('input',function(){ if(raf) stop(); ms=view.t0+(view.t1-view.t0)*sl.value/2000; ask(); });
    dt.addEventListener('change',function(){ var t=Date.parse(dt.value+'T12:00Z'); if(isNaN(t)) return; stop(); if(t<view.t0||t>view.t1) set(false,0); ms=clamp(t); ask(); });
    /* drag to look round it; a finger moving up or down still scrolls the page */
    var g=null; svg.addEventListener('pointerdown',function(e){ g=[e.clientX,e.clientY]; svg.setPointerCapture(e.pointerId); });
    svg.addEventListener('pointermove',function(e){ if(!g) return; cam.yaw-=(e.clientX-g[0])*.4; if(e.pointerType!=='touch') cam.tilt=Math.min(90,Math.max(0,cam.tilt-(e.clientY-g[1])*.4)); g=[e.clientX,e.clientY]; ask(); });
    ['pointerup','pointercancel'].forEach(function(n){ svg.addEventListener(n,function(){ g=null; }); });
    [].forEach.call(box.querySelectorAll('button,input'),function(x){ x.disabled=false; });
    document.addEventListener('ac:units',ask); draw();
  });
  var y=document.getElementById('ob-born');
  if(y){ var out=document.getElementById('ob-ages'),list=JSON.parse(y.getAttribute('data-passes')); y.disabled=false;
    y.addEventListener('input',function(){ var n=+y.value; out.textContent='';
      if(!/^\d{4}$/.test(y.value)||n<1900||n>new Date().getFullYear()) return;
      list.forEach(function(p){ var a=p[0]-n,li=document.createElement('li'),past=p[0]<=new Date().getFullYear();
        li.textContent=p[0]+': '+(a<0?'before you were born':a>110?'a visit for people who are not born yet':past?'you were about '+a:'you will be about '+a); out.appendChild(li); }); }); }
})();
