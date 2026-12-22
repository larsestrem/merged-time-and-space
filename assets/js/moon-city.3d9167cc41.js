(function(){
var C=window.AC_MOON_C;

var MN_RAD=Math.PI/180, MN_DAY=86400000, MN_J1970=2440588, MN_J2000=2451545, MN_OBL=MN_RAD*23.4397;
function mnDays(ms){ return ms/MN_DAY - 0.5 + MN_J1970 - MN_J2000; }
function mnRa(l,b){ return Math.atan2(Math.sin(l)*Math.cos(MN_OBL)-Math.tan(b)*Math.sin(MN_OBL), Math.cos(l)); }
function mnDec(l,b){ return Math.asin(Math.sin(b)*Math.cos(MN_OBL)+Math.cos(b)*Math.sin(MN_OBL)*Math.sin(l)); }
function mnSidereal(d,lw){ return MN_RAD*(280.16+360.9856235*d)-lw; }
function mnAlt(H,phi,dec){ return Math.asin(Math.sin(phi)*Math.sin(dec)+Math.cos(phi)*Math.cos(dec)*Math.cos(H)); }

/* Sun's apparent equatorial position (same series SUN_JS uses). */
function mnSunPos(d){
  var M=MN_RAD*(357.5291+0.98560028*d);
  var C=MN_RAD*(1.9148*Math.sin(M)+0.02*Math.sin(2*M)+0.0003*Math.sin(3*M));
  var L=M+C+MN_RAD*102.9372+Math.PI;
  return { ra:mnRa(L,0), dec:mnDec(L,0) };
}

/* Moon's geocentric position and distance — Meeus ch. 47, truncated to the
 * leading terms. The distance series matters: the single-term version
 * (385001 - 20905*cos M') is off by up to ~2,000 km, which is more than the
 * margin the supermoon threshold is decided by. */
function mnMoonPos(d){
  var L=MN_RAD*(218.316+13.176396*d),   /* mean longitude   */
      M=MN_RAD*(134.963+13.064993*d),   /* mean anomaly     */
      F=MN_RAD*(93.272+13.229350*d),    /* argument of lat. */
      D=MN_RAD*(297.850+12.190749*d),   /* mean elongation  */
      Ms=MN_RAD*(357.529+0.98560028*d); /* sun mean anomaly */
  var l=L+MN_RAD*(6.289*Math.sin(M)+1.274*Math.sin(2*D-M)+0.658*Math.sin(2*D)
        +0.214*Math.sin(2*M)-0.186*Math.sin(Ms)-0.114*Math.sin(2*F));
  var b=MN_RAD*(5.128*Math.sin(F)+0.281*Math.sin(M+F)-0.278*Math.sin(F-M)
        -0.173*Math.sin(F-2*D));
  var dt=385000.56+(-20905355*Math.cos(M)-3699111*Math.cos(2*D-M)-2955968*Math.cos(2*D)
        -569925*Math.cos(2*M)+48888*Math.cos(Ms)-3149*Math.cos(2*F)
        +246158*Math.cos(2*D-2*M)-152138*Math.cos(2*D-Ms-M)-170733*Math.cos(2*D+M)
        -204586*Math.cos(2*D-Ms)-129620*Math.cos(Ms-M)+108743*Math.cos(D)
        +104755*Math.cos(Ms+M)+10321*Math.cos(2*D-2*F)+79661*Math.cos(M-2*F))/1000;
  return { ra:mnRa(l,b), dec:mnDec(l,b), dist:dt };
}
/* the one place the moon is straight overhead — same job as dnSub for the sun.
   Latitude is the moon's declination; longitude is RA minus Greenwich sidereal
   time, using THIS file's sidereal so a marker cannot disagree with mnPos. */
function mnSub(ms){
  var d=mnDays(ms), m=mnMoonPos(d);
  var lo=m.ra/MN_RAD-(280.16+360.9856235*d);
  lo=((lo%360)+540)%360-180;
  return {dec:m.dec/MN_RAD, lon:lo};
}

/* Illuminated fraction, cycle position and limb angle.
 *   fraction 0..1, phase 0=new .5=full (rises 0->1 across the cycle),
 *   waxing   true while the lit side is growing. */
function mnIllum(ms){
  var d=mnDays(ms), s=mnSunPos(d), m=mnMoonPos(d), SD=149598000;
  var phi=Math.acos(Math.sin(s.dec)*Math.sin(m.dec)+Math.cos(s.dec)*Math.cos(m.dec)*Math.cos(s.ra-m.ra));
  var inc=Math.atan2(SD*Math.sin(phi), m.dist-SD*Math.cos(phi));
  var ang=Math.atan2(Math.cos(s.dec)*Math.sin(s.ra-m.ra),
        Math.sin(s.dec)*Math.cos(m.dec)-Math.cos(s.dec)*Math.sin(m.dec)*Math.cos(s.ra-m.ra));
  var ph=0.5+0.5*inc*(ang<0?-1:1)/Math.PI;
  return { fraction:(1+Math.cos(inc))/2, phase:ph, waxing:ph<0.5, dist:m.dist, angle:ang };
}

/* ---- Meeus ch. 49: the exact instant of a primary phase ------------------
 * kind: 0 new, 1 first quarter, 2 full, 3 last quarter.
 * k must be an integer + kind/4. Returns epoch ms (UTC). */
function mnPhaseJde(k,kind){
  var T=k/1236.85, T2=T*T, T3=T2*T, T4=T3*T, R=MN_RAD;
  var jde=2451550.09766+29.530588861*k+0.00015437*T2-0.000000150*T3+0.00000000073*T4;
  var E=1-0.002516*T-0.0000074*T2;
  var M =R*(2.5534+29.10535670*k-0.0000014*T2-0.00000011*T3);
  var Mp=R*(201.5643+385.81693528*k+0.0107582*T2+0.00001238*T3-0.000000058*T4);
  var F =R*(160.7108+390.67050284*k-0.0016118*T2-0.00000227*T3+0.000000011*T4);
  var O =R*(124.7746-1.56375588*k+0.0020672*T2+0.00000215*T3);
  var s=Math.sin, c=Math.cos, corr=0;
  if(kind===0){
    corr=-0.40720*s(Mp)+0.17241*E*s(M)+0.01608*s(2*Mp)+0.01039*s(2*F)
      +0.00739*E*s(Mp-M)-0.00514*E*s(Mp+M)+0.00208*E*E*s(2*M)
      -0.00111*s(Mp-2*F)-0.00057*s(Mp+2*F)+0.00056*E*s(2*Mp+M)-0.00042*s(3*Mp)
      +0.00042*E*s(M+2*F)+0.00038*E*s(M-2*F)-0.00024*E*s(2*Mp-M)-0.00017*s(O)
      -0.00007*s(Mp+2*M)+0.00004*s(2*Mp-2*F)+0.00004*s(3*M)+0.00003*s(Mp+M-2*F)
      +0.00003*s(2*Mp+2*F)-0.00003*s(Mp+M+2*F)+0.00003*s(Mp-M+2*F)
      -0.00002*s(Mp-M-2*F)-0.00002*s(3*Mp+M)+0.00002*s(4*Mp);
  } else if(kind===2){
    corr=-0.40614*s(Mp)+0.17302*E*s(M)+0.01614*s(2*Mp)+0.01043*s(2*F)
      +0.00734*E*s(Mp-M)-0.00515*E*s(Mp+M)+0.00209*E*E*s(2*M)
      -0.00111*s(Mp-2*F)-0.00057*s(Mp+2*F)+0.00056*E*s(2*Mp+M)-0.00042*s(3*Mp)
      +0.00042*E*s(M+2*F)+0.00038*E*s(M-2*F)-0.00024*E*s(2*Mp-M)-0.00017*s(O)
      -0.00007*s(Mp+2*M)+0.00004*s(2*Mp-2*F)+0.00004*s(3*M)+0.00003*s(Mp+M-2*F)
      +0.00003*s(2*Mp+2*F)-0.00003*s(Mp+M+2*F)+0.00003*s(Mp-M+2*F)
      -0.00002*s(Mp-M-2*F)-0.00002*s(3*Mp+M)+0.00002*s(4*Mp);
  } else {
    corr=-0.62801*s(Mp)+0.17172*E*s(M)-0.01183*E*s(Mp+M)+0.00862*s(2*Mp)
      +0.00804*s(2*F)+0.00454*E*s(Mp-M)+0.00204*E*E*s(2*M)-0.00180*s(Mp-2*F)
      -0.00070*s(Mp+2*F)-0.00040*s(3*Mp)-0.00034*E*s(2*Mp-M)+0.00032*E*s(M+2*F)
      +0.00032*E*s(M-2*F)-0.00028*E*E*s(Mp+2*M)+0.00027*E*s(2*Mp+M)-0.00017*s(O)
      -0.00005*s(Mp-M-2*F)+0.00004*s(2*Mp+2*F)-0.00004*s(Mp+M+2*F)+0.00004*s(Mp-2*M)
      +0.00003*s(Mp+M-2*F)+0.00003*s(3*M)+0.00002*s(2*Mp-2*F)+0.00002*s(Mp-M+2*F)
      -0.00002*s(3*Mp+M);
    var W=0.00306-0.00038*E*c(M)+0.00026*c(Mp)-0.00002*c(Mp-M)+0.00002*c(Mp+M)+0.00002*c(2*F);
    corr+=(kind===1?W:-W);
  }
  /* the 14 planetary-argument corrections, identical for all four phases */
  var A=[299.77+0.107408*k-0.009173*T2, 251.88+0.016321*k, 251.83+26.651886*k,
    349.42+36.412478*k, 84.66+18.206239*k, 141.74+53.303771*k, 207.14+2.453732*k,
    154.84+7.306860*k, 34.52+27.261239*k, 207.19+0.121824*k, 291.34+1.844379*k,
    161.72+24.198154*k, 239.56+25.513099*k, 331.55+3.592518*k];
  var W2=[0.000325,0.000165,0.000164,0.000126,0.000110,0.000062,0.000060,
    0.000056,0.000047,0.000042,0.000040,0.000037,0.000035,0.000023];
  for(var i=0;i<14;i++) corr+=W2[i]*s(R*A[i]);
  jde+=corr;
  /* JDE is Terrestrial Time; shift to UTC (Espenak-Meeus, 2005-2050) */
  var yr=2000+(jde-2451545)/365.25, tt=yr-2000;
  var dT=62.92+0.32217*tt+0.005589*tt*tt;
  return (jde-2440587.5)*MN_DAY-dT*1000;
}
/* the lunation number bracketing an instant, so a search can start near it */
function mnK(ms){ return (( ms/MN_DAY+2440587.5 )-2451550.09766)/29.530588861; }

/* Next occurrence of phase "kind" at or after "ms". */
function mnNextPhase(ms,kind){
  var k=Math.floor(mnK(ms))-1+kind/4, t;
  for(var i=0;i<4;i++){ t=mnPhaseJde(k,kind); if(t>ms) return t; k+=1; }
  return t;
}
/* Most recent occurrence of phase "kind" at or before "ms". */
function mnPrevPhase(ms,kind){
  var k=Math.ceil(mnK(ms))+1+kind/4, t;
  for(var i=0;i<4;i++){ t=mnPhaseJde(k,kind); if(t<=ms) return t; k-=1; }
  return t;
}
/* Days since the last new moon — the real elapsed time, not a mean cycle. */
function mnAge(ms){ return (ms-mnPrevPhase(ms,0))/MN_DAY; }

/* ONE snapshot of the moon at an instant. Age, cycle position, waxing flag
 * and the phase name all come from the Meeus primary-phase instants. The
 * illuminated fraction still comes from the sun–moon elongation, because that
 * is the geometry of the lit disc. Mixing the two sources was how a page
 * could say "full, waxing, 15.1 days old, 49% through" at once. */
function mnSnap(ms){
  var lastNew=mnPrevPhase(ms,0), nextNew=mnNextPhase(ms,0);
  var nextFull=mnNextPhase(ms,2);
  var ill=mnIllum(ms);
  var lun=nextNew-lastNew;
  var age=(ms-lastNew)/MN_DAY;
  var cycle=lun>0?(ms-lastNew)/lun:ill.phase;
  var waxing=nextFull<nextNew;
  var name=mnNameFromInstants(ms, cycle);
  return { fraction:ill.fraction, phase:cycle, waxing:waxing, dist:ill.dist,
           angle:ill.angle, age:age, name:name, primary:mnNearestPrimary(ms) };
}
/* Within 12 hours of a primary instant, use that name so "full moon" means
 * the day of full moon. Otherwise name the cycle position. */
function mnNearestPrimary(ms){
  var best=null, bestAbs=12*3600000, i, prev, next, d;
  for(i=0;i<4;i++){
    prev=mnPrevPhase(ms,i); next=mnNextPhase(ms,i);
    d=Math.min(ms-prev, next-ms);
    if(d<bestAbs){ bestAbs=d; best=i; }
  }
  return best;
}
function mnNameFromInstants(ms, cycle){
  var k=mnNearestPrimary(ms);
  if(k!==null) return mnPrimaryName(k);
  return mnName(cycle);
}

/* Every primary phase whose instant falls inside [from,to). */
function mnPhasesBetween(from,to){
  var out=[], k=Math.floor(mnK(from))-1;
  while(k<mnK(to)+1){
    for(var kind=0;kind<4;kind++){
      var t=mnPhaseJde(k+kind/4,kind);
      if(t>=from&&t<to) out.push({ kind:kind, t:t });
    }
    k+=1;
  }
  return out.sort(function(a,b){ return a.t-b.t; });
}

var MN_NAMES=['New moon','Waxing crescent','First quarter','Waxing gibbous',
  'Full moon','Waning gibbous','Last quarter','Waning crescent'];
/* Phase name from cycle position. The four primary names are reserved for a
 * narrow window around the exact instant, so "first quarter" on the page means
 * roughly the day of first quarter, not four days of it. */
function mnName(p){
  if(p<0.02||p>=0.98) return MN_NAMES[0];
  if(p<0.23) return MN_NAMES[1];
  if(p<0.27) return MN_NAMES[2];
  if(p<0.48) return MN_NAMES[3];
  if(p<0.52) return MN_NAMES[4];
  if(p<0.73) return MN_NAMES[5];
  if(p<0.77) return MN_NAMES[6];
  return MN_NAMES[7];
}
function mnPrimaryName(kind){ return [MN_NAMES[0],MN_NAMES[2],MN_NAMES[4],MN_NAMES[6]][kind]; }

/* ---- moonrise / moonset -------------------------------------------------
 * start: epoch ms of the START of the local day being asked about (the caller
 * owns the time zone, so a city page can ask in the city's own zone). Samples
 * altitude hourly and interpolates the horizon crossings — the SunCalc method.
 * hc = 0.133° allows for the moon's semidiameter plus refraction. */
function mnTimes(start,lat,lon){
  var hc=0.133*MN_RAD, lw=MN_RAD*-lon, phi=MN_RAD*lat;
  function alt(hoursOn){
    var t=start+hoursOn*3600000, d=mnDays(t), m=mnMoonPos(d);
    return mnAlt(mnSidereal(d,lw)-m.ra, phi, m.dec)-hc;
  }
  var h0=alt(0), rise, set, ye=0;
  for(var i=1;i<=24;i+=2){
    var h1=alt(i), h2=alt(i+1);
    var a=(h0+h2)/2-h1, b=(h2-h0)/2, xe=-b/(2*a); ye=(a*xe+b)*xe+h1;
    var d0=b*b-4*a*h1, roots=0, x1=0, x2=0;
    if(d0>=0){
      var dx=Math.sqrt(d0)/(Math.abs(a)*2);
      x1=xe-dx; x2=xe+dx;
      if(Math.abs(x1)<=1) roots++;
      if(Math.abs(x2)<=1) roots++;
      if(x1<-1) x1=x2;
    }
    if(roots===1){ if(h0<0) rise=i+x1; else set=i+x1; }
    else if(roots===2){ rise=i+(ye<0?x2:x1); set=i+(ye<0?x1:x2); }
    if(rise!==undefined&&set!==undefined) break;
    h0=h2;
  }
  var out={};
  if(rise!==undefined) out.rise=start+rise*3600000;
  if(set!==undefined) out.set=start+set*3600000;
  if(rise===undefined&&set===undefined) out[ye>0?'alwaysUp':'alwaysDown']=true;
  return out;
}

/* ---- where in the sky ---------------------------------------------------
 * Altitude and compass bearing of the moon for an observer, epoch ms.
 * Azimuth comes out of the standard formula measured from south (positive
 * west); +180 converts it to a compass bearing (0 = N, 90 = E), which is the
 * form a "rises in the ESE" sentence needs. */
function mnPos(ms,lat,lon){
  var d=mnDays(ms), m=mnMoonPos(d), lw=MN_RAD*-lon, phi=MN_RAD*lat;
  var H=mnSidereal(d,lw)-m.ra;
  var az=Math.atan2(Math.sin(H), Math.cos(H)*Math.sin(phi)-Math.tan(m.dec)*Math.cos(phi));
  return { alt:mnAlt(H,phi,m.dec)/MN_RAD, az:((az/MN_RAD+180)%360+360)%360, dist:m.dist };
}
var MN_COMPASS=['north','NNE','NE','ENE','east','ESE','SE','SSE','south','SSW','SW','WSW','west','WNW','NW','NNW'];
function mnCompass(bearing){ return MN_COMPASS[Math.round(((bearing%360)+360)%360/22.5)%16]; }

/* ---- the moon glyph -----------------------------------------------------
 * The real lunar near side (the sprite in moon-face.mjs, referenced once with
 * <use>) with the UNLIT part covered by a shadow.
 *
 * The shadow is ONE path, not a mask or a clip: the unlit region is bounded by
 * the dark limb on one side and the terminator on the other, so it is an arc
 * out and an arc back. That matters — masks and clipPaths need a document-
 * unique id, and these glyphs are generated at build time AND regenerated in
 * the browser, on pages carrying thirty of them. No id, nothing to collide.
 *
 * Sweep flags do all the work:
 *   dark limb   away from the lit side
 *   terminator  bulges toward the LIT side when a crescent (shadow crosses the
 *               middle) and toward the DARK side when gibbous.
 * At f=0 the two arcs make the whole disc; at f=1 they cancel to nothing; at
 * f=0.5 the terminator's rx is 0 and it degenerates to the straight centre
 * line. So new, full and both quarters fall out of the same two arcs.
 *
 * `south` flips it: the phase is identical everywhere on Earth, but below the
 * equator the lit limb — and the whole face with it — appears rotated 180°. */
function mnGlyph(fraction,waxing,r,south,plain){
  var f=fraction<0?0:(fraction>1?1:fraction), d=2*r, cx=r, cy=r;
  var rx=(r*Math.abs(1-2*f)).toFixed(2), litRight=(waxing!==!!south);
  var s1=litRight?0:1, s2=litRight?(f<0.5?0:1):(f<0.5?1:0);
  var shadow='M'+cx+' '+(cy-r)+'A'+r+' '+r+' 0 0 '+s1+' '+cx+' '+(cy+r)
    +'A'+rx+' '+r+' 0 0 '+s2+' '+cx+' '+(cy-r)+'Z';
  return '<svg viewBox="0 0 '+d+' '+d+'" width="'+d+'" height="'+d+'" aria-hidden="true" class="mn-moon"'+(plain?' overflow="visible"':'')+'>'
    /* plain disc underneath: if the sprite is ever missing the glyph still
       reads as a moon in the right phase rather than vanishing */
    +'<circle cx="'+cx+'" cy="'+cy+'" r="'+r+'" fill="#efe3c2"/>'
    /* The face is the same picture in every glyph — only the terminator and the
       earthshine below change per day. At thumbnail size a <use> of the sprite
       is a bad deal: it is 828 vector elements behind two blur filters, and
       <use> rasterizes each reference independently, so a 31-day strip drew
       ~25,700 shapes to fill thirty 30px circles (407ms of style+layout+paint
       on the home page, vs ~60ms without it). Below 64px the glyph therefore
       places a build-time raster of that same sprite instead — identical pixels,
       one decode, shared by every thumbnail on the page. The big moon on a
       /moon/ city page is a single instance and keeps the vector, which stays
       crisp at any size. See make-moon-face-raster.mjs.
       "/assets/img/moon-face.a952fb5bbe.webp" is rewritten to the hashed .webp by build-inline, the
       same way "/assets/img/moon-face.b9e194850d.svg#ac-moon-face" is pointed at the hashed sprite.
       `plain` skips the face: the day/night map marker is too small to read it,
       and that page does not carry the sprite. */
    +(plain?'':(r<=32
      ? '<image href="/assets/img/moon-face.a952fb5bbe.webp" x="0" y="0" width="'+d+'" height="'+d+'"'+(south?' transform="rotate(180 '+cx+' '+cy+')"':'')+'/>'
      : '<g transform="scale('+(r/100)+')'+(south?' rotate(180 100 100)':'')+'"><use href="/assets/img/moon-face.b9e194850d.svg#ac-moon-face"/></g>'))
    /* Earthshine: the shadow is not equally opaque at every phase. Sunlight
       bounced off the Earth genuinely lights the moon's dark side, and it is
       most obvious on a thin crescent (a big, bright Earth in the moon's sky)
       and invisible next to a gibbous moon's glare — so the shadow lightens
       toward new and goes near-solid toward full. It also stops the sliver of
       shadow on a gibbous moon from looking like a smudge. */
    +(f>0.999?'':'<path d="'+shadow+'" fill="#0e0d08" fill-opacity="'+(0.91+0.075*f).toFixed(3)+'"/>')
    +'<circle cx="'+cx+'" cy="'+cy+'" r="'+r+'" fill="none" stroke="#57503a" stroke-width="1"/></svg>';
}


/* ---- geometry ---------------------------------------------------------- */
/* THE FRAME IS LANDSCAPE, 16:9. It was square, on the reasoning that this is a
   view of a plane — true, but the plane has a long axis: the sun is off one
   side and the Earth-and-moon system is on the other, and a square frame spent
   its height on nothing. Widening it buys the distance the picture most needs,
   which is the one between the sun and the Earth. It is also the shape a phone
   is held in when it is turned, which is what the full-screen view wants.

   THE SUN IS CENTRED ON THE LEFT EDGE, cut off on one side only. It used to sit
   in the top-left corner at an angle, which left the whole bottom-left of the
   frame empty and put the sun-Earth line at a 12-degree tilt. Centring it uses
   the left side's full height and makes that line exactly horizontal, so the
   day/night terminator is exactly vertical — which is easier to read and no
   less true.

   EVERYTHING IS SMALLER THAN IT COULD BE, ON PURPOSE. A picture that fills its
   frame with three big discs is the least realistic arrangement available: what
   is most wrong here is DISTANCE, and distance is measured in Earth-diameters,
   so shrinking the bodies while keeping the orbit wide improves every figure on
   the scale card at once. Against the previous, larger arrangement: the moon
   goes from 26x too close to 23x, the sun from 3,905x to 3,151x, and the clear
   sky between the sun's disc and the moon's from 63 units to 101. It is still
   enormously wrong — it has to be, at 11,740 Earth-diameters — but it is wrong
   by less, and it looks it.

   THE FLOOR ON THAT IS LEGIBILITY: the moon has to be big enough to show a lit
   half and a dark half on a phone. At 11.45 units in a 480-wide frame it is
   about 19px across on a 390px screen, which is the smallest that still reads.

   ORR_MR is not a free choice at all — the moon is 0.273 Earth diameters across
   and 11.45/42 is 0.2726, so the one ratio here that CAN be honest is, and the
   scale card prints both numbers side by side.

   THE MOON CLEARS THE SUN AT NEW MOON, its closest approach: 106 units of clear
   sky between the two discs, and the sun is then 1.9x further from the moon
   than the moon is from the Earth.

   ORR_RM ALSO HAS TO LEAVE ROOM FOR THE MOON'S LABEL BELOW IT. The label is
   pinned under the moon at every point on the orbit (see below), so the lowest
   the moon ever gets — ORR_CY+ORR_RM+ORR_MR — plus the label's own height has
   to stay inside ORR_H. At 107 the bottom of the moon is 253.5, the baseline
   lands at 264.5 and the frame ends at 270: the word clears the moon by about
   two units and the frame by five. This is why the orbit is not larger. */
/* THE HEIGHT IS FIXED AND THE WIDTH IS NOT. Every size in the picture — the
   Earth, the moon, the orbit, the sun — is set against ORR_H, which never
   changes; ORR_W is only the DEFAULT width, the one a card uses. The Earth sits
   a fixed distance in from the RIGHT edge and the sun a fixed distance in from
   the LEFT, so a wider frame does exactly one thing: it puts more space between
   them. That is the right thing for it to do, because the sun's distance is by
   far the most wrong figure in the picture, so every extra pixel of it makes
   the picture less wrong — and nothing about the bodies moves, so the drawing
   looks identical at any width.

   It is what lets full screen FILL the screen. A fixed-ratio picture in a box
   of some other ratio has to letterbox; this one is handed the box's own ratio
   and fills it exactly, at whatever height is left after the controls. On the
   smallest phone likely to be used that height is what sets the body sizes,
   which is the floor the sizes below were chosen against. */
var ORR_W=480, ORR_H=270,         /* 480 is the DEFAULT width, not the only one */
    ORR_RIGHT=135,                /* the Earth's centre, in from the right    */
    ORR_CY=135,                   /* ...and centred vertically               */
    ORR_R=42,                     /* the Earth's drawn radius                */
    ORR_RM=107,                   /* the moon's schematic orbit radius       */
    ORR_MR=11.45,                 /* the moon's drawn radius: see above      */
    ORR_SX=32, ORR_SY=135, ORR_RS=88;  /* the sun, centred on the left edge  */
var ORR_CX=ORR_W-ORR_RIGHT;       /* the default frame's Earth               */
/* the widest the frame is allowed to get. Past this the sun is so far from the
   Earth that the picture is mostly empty sky, which is realistic and useless. */
var ORR_WMAX=1100;
function orrFrameW(w){ return Math.max(ORR_W, Math.min(ORR_WMAX, Math.round(w||ORR_W))); }
/* WHERE THE SUN IS PINNED, DERIVED from where it is drawn rather than typed
   beside it. The scene is rotated so the real sun lands on this screen angle,
   and the day/night line is drawn square-on to it — so if this and the drawn
   position ever disagreed, the lit half of the Earth would not face the sun.
   It cannot now: both come from ORR_SX/ORR_SY. (Screen angle is measured the
   mathematical way, x right and y UP, hence CY-SY.) */
var ORR_SUNANG=Math.atan2(ORR_CY-ORR_SY, -1);   /* due left: SY === CY */
/* the day/night line is perpendicular to the sun, so its two ends are the sun
   angle turned a quarter turn either way. These replace the fixed 45-degree
   diagonal that only worked while the sun sat exactly on the corner diagonal. */
var ORR_TX=Math.sin(ORR_SUNANG), ORR_TY=Math.cos(ORR_SUNANG);
function orrF(n){ return Math.round(n*10)/10; }
/* Label boxes, so two labels never land on top of each other and none of them
   walks off the edge. Widths are estimated from the character count at the one
   font size used here — near enough for keeping text apart, and it costs no
   measuring pass (the build has no DOM at all). */
var ORR_PAD=4;                    /* how close a label may sit to the frame  */
function orrClampX(x,anch,w,W){
  W=W||ORR_W;
  if(anch==='start') return Math.min(Math.max(x,ORR_PAD),W-ORR_PAD-w);
  if(anch==='end') return Math.max(Math.min(x,W-ORR_PAD),ORR_PAD+w);
  return Math.min(Math.max(x,ORR_PAD+w/2),W-ORR_PAD-w/2);
}
function orrEsc(s){ return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }

/* equatorial right ascension/declination -> ecliptic longitude/latitude. The
   positions come out of MOON_CORE in equatorial coordinates because that is
   what rise/set and altitude need; this view is drawn in the plane the Earth
   orbits in, so it needs the other pair. Converting is three lines and keeps
   ONE solar/lunar series on the page. */
function orrEcl(ra,dec){
  var ce=Math.cos(MN_OBL), se=Math.sin(MN_OBL);
  return { lam:Math.atan2(Math.sin(ra)*ce+Math.tan(dec)*se, Math.cos(ra)),
           bet:Math.asin(Math.sin(dec)*ce-Math.cos(dec)*se*Math.sin(ra)) };
}
function orrUnit(lam,bet){ return [Math.cos(bet)*Math.cos(lam), Math.cos(bet)*Math.sin(lam), Math.sin(bet)]; }
/* a unit vector in Earth-equator coordinates -> the same vector in the orbit
   plane's coordinates (a single rotation by the axial tilt) */
function orrToEcl(v){ var ce=Math.cos(MN_OBL), se=Math.sin(MN_OBL);
  return [v[0], v[1]*ce+v[2]*se, -v[1]*se+v[2]*ce]; }

/* Everything the picture and its caption need for one instant and one place. */
function orrCalc(ms,lat,lon){
  var d=mnDays(ms), sp=mnSunPos(d), mp=mnMoonPos(d);
  var se=orrEcl(sp.ra,sp.dec), me=orrEcl(mp.ra,mp.dec);
  var S=orrUnit(se.lam,se.bet), M=orrUnit(me.lam,me.bet);
  /* the reader's own spot: their zenith direction. mnSidereal gives the right
     ascension of their meridian, so this is the same vector whose dot product
     with the sun is the altitude printed above the picture. */
  var phi=MN_RAD*lat, th=mnSidereal(d,MN_RAD*-lon);
  var O=orrToEcl([Math.cos(phi)*Math.cos(th), Math.cos(phi)*Math.sin(th), Math.sin(phi)]);
  /* Look down from the reader's OWN hemisphere: from above the north pole of
     the orbit for the northern half of the world, from below it for the
     southern. Otherwise every southern city would spend its day on the far
     side of the globe, hidden behind the Earth it is standing on. The flip
     mirrors the scene, which is why the Earth and moon turn the other way
     round below the equator — as they genuinely appear to from down there. */
  var flip=lat<0?-1:1;
  var rho=ORR_SUNANG-Math.atan2(flip*S[1],S[0]), cr=Math.cos(rho), sr=Math.sin(rho);
  function pr(v){ var a=v[0], b=flip*v[1];
    return { x:a*cr-b*sr, y:a*sr+b*cr, z:flip*v[2] }; }
  function clamp(v){ return v<-1?-1:(v>1?1:v); }
  return { pr:pr, obs:pr(O), moon:pr(M), pole:pr(orrToEcl([0,0,flip])), phi:phi,
    /* geometric, unrefracted — used only to say which side of the line the
       marker is on, never to print a number that would sit beside the
       refracted altitude in the card and disagree with it */
    sunAlt:Math.asin(clamp(S[0]*O[0]+S[1]*O[1]+S[2]*O[2]))/MN_RAD,
    elong:Math.acos(clamp(S[0]*M[0]+S[1]*M[1]+S[2]*M[2]))/MN_RAD };
}

/* ---- the picture ------------------------------------------------------- */
function orrSvg(ms,lat,lon,name,fw){
  var g=orrCalc(ms,lat,lon), i, k, s;
  var W=orrFrameW(fw), CX=W-ORR_RIGHT;
  var CY=ORR_CY, R=ORR_R, TX=ORR_TX, TY=ORR_TY;
  /* the ends of the day/night line, square-on to the sun and so at a fixed
     angle. There used to be a drawn beam as well — a tinted wedge plus two
     stroked lines running from the sun's edges to these two points. It was
     geometrically honest and it read badly: a hard-edged band lying across the
     picture, which looks like an object rather than like light, and which drew
     the eye away from the three things that actually move. The lit half of the
     Earth and the sun's own glow say the same thing without it. */
  /* the two ends of the day/night line: the sun's screen angle, turned a
     quarter turn each way. With the sun on the old corner diagonal these came
     out at exactly +/-45 degrees, which is why a constant used to do. */
  var ax=CX+R*TX, ay=CY+R*TY, bx=CX-R*TX, by=CY-R*TY;

  s='<svg viewBox="0 0 '+W+' '+ORR_H+'" width="'+W+'" height="'+ORR_H+'" aria-hidden="true">'
   + '<defs><radialGradient id="orr-glow" gradientUnits="userSpaceOnUse" cx="'+ORR_SX+'" cy="'+ORR_SY+'" r="'+(ORR_RS+26)+'">'
   + '<stop offset="'+orrF(ORR_RS/(ORR_RS+26))+'" stop-color="#fcd34d" stop-opacity=".34"/><stop offset="1" stop-color="#fcd34d" stop-opacity="0"/></radialGradient>'
   /* the sun runs off two edges, so the scene is clipped to the panel's own
      rounded rectangle rather than letting it spill */
   + '<clipPath id="orr-clip"><rect width="'+W+'" height="'+ORR_H+'" rx="16"/></clipPath></defs>'
   + '<g clip-path="url(#orr-clip)">'
   + '<rect width="'+W+'" height="'+ORR_H+'" rx="16" fill="#0a1020"/>'
   /* the sun. Drawn running off the corner rather than as a tidy disc: it is
      109 Earths wide and the picture cannot hold it. */
   + '<circle cx="'+ORR_SX+'" cy="'+ORR_SY+'" r="'+(ORR_RS+26)+'" fill="url(#orr-glow)"/>'
   + '<circle cx="'+ORR_SX+'" cy="'+ORR_SY+'" r="'+ORR_RS+'" fill="#fcd34d"/>'
   /* the centre is inside the frame now, so the label sits on it */
   + '<text x="'+ORR_SX+'" y="'+(ORR_SY+5)+'" text-anchor="middle" font-size="14" font-weight="700" fill="#4b3a05">Sun</text>'
   /* the moon's orbit, dotted because the radius is schematic */
   + '<circle cx="'+CX+'" cy="'+CY+'" r="'+ORR_RM+'" fill="none" stroke="#a8b6c8" stroke-opacity=".34" stroke-width="1" stroke-dasharray="2 4"/>'
   /* the Earth, lit side first */
   + '<circle cx="'+CX+'" cy="'+CY+'" r="'+R+'" fill="#2f74ad"/>';

  /* The reader's daily circle: where their spot goes as the Earth turns. The
     half of it on the lit side is their daylight, which is the day length
     printed further up the page — the same fact, drawn. The part on the far
     side of the globe is behind the Earth, so it is drawn as barely-there
     dots rather than as a line that would appear to be in front. */
  var near=[], far=[], seg=null, wasVis=null;
  for(k=0;k<=64;k++){
    var t=k/64*2*Math.PI;
    var p=g.pr(orrToEcl([Math.cos(g.phi)*Math.cos(t), Math.cos(g.phi)*Math.sin(t), Math.sin(g.phi)]));
    var vis=p.z>=0;
    if(vis!==wasVis){ seg=[]; (vis?near:far).push(seg); wasVis=vis; }
    seg.push(orrF(CX+R*p.x)+','+orrF(CY-R*p.y));
  }
  /* The part of the circle on the FAR side of the globe goes under the night
     shading — it is behind the Earth and should read that way. */
  for(i=0;i<far.length;i++) if(far[i].length>1)
    s+='<polyline points="'+far[i].join(' ')+'" fill="none" stroke="#e8eef7" stroke-opacity=".13" stroke-width="1" stroke-dasharray="1 3"/>';

  /* night: the half turned away from the sun, laid over the globe */
  s+='<path d="M'+orrF(ax)+' '+orrF(ay)+'A'+R+' '+R+' 0 0 1 '+orrF(bx)+' '+orrF(by)+'Z" fill="#050a16" fill-opacity=".84"/>';

  /* ...and the near half of the daily circle goes OVER it, at one strength the
     whole way round. It used to sit under the shading, which dimmed the half a
     reader most wants to follow — the night half, where their own spot is when
     the question is "am I in the dark yet". Same colour on both sides now: the
     day/night line it crosses already says which part is which. */
  for(i=0;i<near.length;i++) if(near[i].length>1)
    s+='<polyline points="'+near[i].join(' ')+'" fill="none" stroke="#e8eef7" stroke-opacity=".38" stroke-width="1.1" stroke-dasharray="3 3"/>';
  s+='<circle cx="'+CX+'" cy="'+CY+'" r="'+R+'" fill="none" stroke="#9dc2e0" stroke-opacity=".45" stroke-width="1"/>';

  /* The pole, which is the axial tilt made visible: it leans toward the sun in
     the reader's summer and away from it in their winter, and that lean is the
     whole reason the daily circle above sits where it does. */
  var pl=g.pole, plx=CX+R*pl.x, ply=CY-R*pl.y, pd=Math.sqrt(pl.x*pl.x+pl.y*pl.y)||1;
  s+='<path d="M'+CX+' '+CY+'L'+orrF(plx)+' '+orrF(ply)+'" stroke="#e8eef7" stroke-opacity=".33" stroke-width="1"/>'
   + '<circle cx="'+orrF(plx)+'" cy="'+orrF(ply)+'" r="1.8" fill="#e8eef7" fill-opacity=".65"/>'
   + '<text x="'+orrF(plx+pl.x/pd*8)+'" y="'+orrF(ply-pl.y/pd*8+3.5)+'" text-anchor="middle" font-size="10" fill="#e8eef7" fill-opacity=".6" paint-order="stroke" stroke="#0a1020" stroke-width="2.5">'+(lat<0?'S':'N')+'</text>';

  /* The reader. The tick runs straight up out of their spot — that is the
     direction they call "overhead", and how close it is to the day/night line
     is how low the sun is for them. A spot on the far side of the globe is
     drawn hollow rather than moved or dropped. */
  var o=g.obs, od=Math.sqrt(o.x*o.x+o.y*o.y), ux=od>0.02?o.x/od:0, uy=od>0.02?o.y/od:1;
  var oX=CX+R*o.x, oY=CY-R*o.y, vis2=o.z>=0;
  /* the label is the place name without its state or country suffix — the page
     it sits on has already said which one, and the picture has 320px total */
  var lab=String(name||'You').split(',')[0], lw=lab.length*6.4;
  var lx=orrClampX(CX+(R+13)*ux, (ux>0.25?'start':(ux<-0.25?'end':'middle')), lw, W);
  var anch=ux>0.25?'start':(ux<-0.25?'end':'middle');
  var ly=CY-(R+13)*uy+(uy<-0.5?9:(uy>0.5?-3:4));
  /* The tick and the name carry a class because they are the two things that
     have to GO while the picture is being played through a month. The name is
     anchored to a spot on a turning Earth, so at speed it swings round the
     globe dragging its leader line behind it, and that movement is louder than
     everything it is there to help you watch. The marker itself and its daily
     circle stay — they are the point. See ORR_SPIN below. */
  s+='<path class="orr-citytick" d="M'+orrF(oX)+' '+orrF(oY)+'L'+orrF(CX+(R+9)*ux)+' '+orrF(CY-(R+9)*uy)+'" stroke="#fcd34d" stroke-opacity="'+(vis2?'.75':'.35')+'" stroke-width="1.2"'+(vis2?'':' stroke-dasharray="2 2"')+'/>'
   + '<circle cx="'+orrF(oX)+'" cy="'+orrF(oY)+'" r="3.4" fill="'+(vis2?'#fcd34d':'none')+'" stroke="#fcd34d" stroke-opacity="'+(vis2?'.9':'.5')+'" stroke-width="1.2"/>'
   + '<text class="orr-cityname" x="'+orrF(lx)+'" y="'+orrF(ly)+'" text-anchor="'+anch+'" font-size="12" font-weight="600" fill="#fde68a" paint-order="stroke" stroke="#0a1020" stroke-width="3">'+orrEsc(lab)+'</text>';

  /* The moon, at its true direction from the Earth. Its lit half faces the sun
     like everything else here — from this vantage every moon looks half lit,
     and that is the point: the phase people see is not how much of the moon is
     lit but how much of the lit half faces them, which is the ANGLE in this
     picture. */
  var m=g.moon, md=Math.sqrt(m.x*m.x+m.y*m.y)||1, mx=CX+ORR_RM*m.x/md, my=CY-ORR_RM*m.y/md;
  var mr=ORR_MR;
  s+='<circle cx="'+orrF(mx)+'" cy="'+orrF(my)+'" r="'+mr+'" fill="#4b5563"/>'
   + '<path d="M'+orrF(mx+mr*TX)+' '+orrF(my+mr*TY)+'A'+mr+' '+mr+' 0 0 0 '+orrF(mx-mr*TX)+' '+orrF(my-mr*TY)+'Z" fill="#e8eef7"/>'
   + '<circle cx="'+orrF(mx)+'" cy="'+orrF(my)+'" r="'+mr+'" fill="none" stroke="#cbd5e1" stroke-opacity=".55" stroke-width="1"/>';
  /* THE LABEL IS ALWAYS DIRECTLY BELOW THE MOON. It used to pick from three
     offsets — beside, below, above — taking the first that cleared the city's
     name and the frame, which meant it hopped from one side of the moon to the
     other as the moon went round. That is fine on a still picture and awful on
     a moving one: with Play running, the one word on screen that is not moving
     smoothly jumps. One fixed offset costs a little clearance and buys a label
     the eye can stop tracking.

     It cannot collide with the city's name, and that is geometry rather than
     luck: the city label is anchored on the Earth's disc and cannot reach
     further than R + its own width from the Earth's centre, while the moon's
     label sits ORR_RM out plus its own drop. Nor can it leave the frame — see
     the note on ORR_RM above for the bottom, and orrClampX still holds the
     sides for the rare wide-frame case. */
  var mw=30, lby=my+mr+11;
  s+='<text x="'+orrF(orrClampX(mx,'middle',mw,W))+'" y="'+orrF(lby)+'" text-anchor="middle" font-size="12" fill="#e2e8f0" paint-order="stroke" stroke="#0a1020" stroke-width="3">Moon</text>';

  /* the phase as seen from Earth, sitting in the sun–earth gap, low in the
     frame. The moon on the ring is always half-lit from this vantage; this
     disc is the face a person on Earth actually sees, and it updates as the
     moon goes round. */
  var il=mnIllum(ms);
  var phR=14, gapL=ORR_SX+ORR_RS, gapR=CX-R;
  var phx=(gapL+gapR)/2, phy=ORR_H-42;
  s+='<g class="orr-phase" transform="translate('+orrF(phx-phR)+' '+orrF(phy-phR)+')">'
   +mnGlyph(il.fraction,il.waxing,phR,lat<0,1)
   +'</g>'
   +'<text class="orr-phase-lab" x="'+orrF(phx)+'" y="'+orrF(phy+phR+12)+'" text-anchor="middle" font-size="11" fill="#e2e8f0" paint-order="stroke" stroke="#0a1020" stroke-width="3">'+orrEsc(mnName(il.phase))+'</text>';

  return s+'</g></svg>';
}

/* ---- the caption -------------------------------------------------------
 * The picture is decorative markup (the SVG is aria-hidden); this sentence is
 * the part that has to carry it in words, so it says what the marker is doing
 * and what the moon's angle means rather than describing shapes. */
function orrNote(ms,lat,lon,name,live){
  var g=orrCalc(ms,lat,lon), il=mnIllum(ms), nm=mnName(il.phase);
  /* Every claim in here is about ONE instant, and that instant is only "now"
     while the control below the picture says so — otherwise this would tell a
     reader looking at next October what the sky is doing today. */
  var when=live===false?'at the time shown':'right now';
  /* the sentence opens with it, and /sun/anywhere/ hands over "your location" */
  var place=orrEsc(name||'Your location');
  place=place.charAt(0).toUpperCase()+place.slice(1);
  var lit=g.sunAlt>0;
  var edge=Math.abs(g.sunAlt)<8 ? ', close to the line where day meets night' : '';
  return '<b>'+place+'</b> is the marker on the globe \u2014 on the '+(lit?'daylit':'night')+' half '+when+edge
   + ', riding the dotted circle its spot traces as the Earth turns. '
   + 'The moon is <b>'+Math.round(g.elong)+'\u00b0</b> from the sun in the sky '+(live===false?'then':'now')+', and that angle is the phase: '
   + nm.charAt(0).toLowerCase()+nm.slice(1)+'. '
   + 'You are looking down on the Earth from far above its orbit, from the '+(lat<0?'south':'north')+' \u2014 the side you are on \u2014 '
   + 'with sunlight arriving from the top left, so the half of the Earth facing that way is the half having its day. '
   + 'Sizes and distances are not to scale; the directions are.';
}

/* ---- the instant being drawn -------------------------------------------
 * The picture started out as a read-out of NOW. It is worth more than that:
 * the geometry solves for an arbitrary instant, so letting the reader move the
 * instant turns the same picture into "where will the sun and moon be when I
 * get there" — the question a photographer actually has.
 *
 * ORR_AT is the whole of that state: null means live (the page's own tick keeps
 * the picture on the current minute), anything else freezes it on a chosen
 * instant. TWO controls write it, and the difference between them is what the
 * rest of the page does about it:
 *
 *   - the date+time field changes the DAY, and the host page follows: sunrise,
 *     the dial, the twilight bands, the 7-day table, the moon's rise and set.
 *     Those are all per-day facts and a page showing two different days at once
 *     would be worse than no control at all.
 *   - the slider scrubs the time WITHIN that day, and nothing else moves. The
 *     day's facts have not changed — only where the two bodies are in it — so
 *     it repaints this card and no more, which is what makes it cheap enough to
 *     drag.
 *
 * The field is a native datetime-local on purpose: its own date and time
 * pickers on every platform, one line wide, no library — and its value is a
 * naive wall-clock reading with no zone of its own, which is exactly right
 * here, because the clock this page must show is the PLACE's, never the
 * visitor's. */
var ORR_AT=null, ORR_LAST=null, ORR_ONCHANGE=null;
function orrLive(){ return ORR_AT==null; }
function orrAt(){ return ORR_AT; }                 /* null, or the chosen instant */
function orrWhen(){ return ORR_AT==null?Date.now():ORR_AT; }
function orrOnChange(fn){ ORR_ONCHANGE=fn; }       /* host repaints its own numbers */

/* epoch -> "YYYY-MM-DDTHH:mm" as the clock reads in tz (what the input wants) */
function orrLocalValue(ms,tz){
  try{
    var o={ year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', hourCycle:'h23' };
    if(tz) o.timeZone=tz;
    var ps=new Intl.DateTimeFormat('en-CA',o).formatToParts(new Date(ms));
    function g(t){ for(var i=0;i<ps.length;i++) if(ps[i].type===t) return ps[i].value; return '00'; }
    return g('year')+'-'+g('month')+'-'+g('day')+'T'+g('hour')+':'+g('minute');
  }catch(e){ return ''; }
}
function orrDayOf(ms,tz){ return orrLocalValue(ms,tz).slice(0,10); }
function orrMinOf(ms,tz){ var v=orrLocalValue(ms,tz); return (+v.slice(11,13))*60+(+v.slice(14,16)); }
function orrPad(n){ return (n<10?'0':'')+n; }
/* how far tz is from UTC at a given instant, in ms */
function orrOffset(ms,tz){
  try{
    var o={ year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', second:'2-digit', hourCycle:'h23' };
    if(tz) o.timeZone=tz;
    var ps=new Intl.DateTimeFormat('en-GB',o).formatToParts(new Date(ms));
    function g(t){ for(var i=0;i<ps.length;i++) if(ps[i].type===t) return +ps[i].value; return 0; }
    return Date.UTC(g('year'),g('month')-1,g('day'),g('hour'),g('minute'),g('second'))-ms;
  }catch(e){ return 0; }
}
/* "YYYY-MM-DDTHH:mm" read in tz -> epoch. Two passes, because the offset has to
   be measured somewhere and the first guess can land on the far side of a
   daylight-saving change from the answer (the technique lib.mjs uses for event
   dates). An hour that does not exist locally — the spring-forward gap — comes
   back as a real instant an hour to one side of it, because there is no such
   local time and so no sky to draw for it. */
function orrParse(v,tz){
  var m=/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(v||''); if(!m) return null;
  var guess=Date.UTC(+m[1],+m[2]-1,+m[3],+m[4],+m[5]);
  var o1=orrOffset(guess,tz), t=guess-o1, o2=orrOffset(t,tz);
  if(o2!==o1) t=guess-o2;
  return t;
}

/* ---- THE SLIDER'S SPAN: ONE LAP OF THE MOON -------------------------------
 * The bar used to cover a DAY, which is the wrong unit for this picture. What
 * it draws is the moon's angle from the sun — the phase — and that angle takes
 * a synodic month to come round. Across a day it moves 13 degrees, so the whole
 * length of the control bought a thirtieth of the one cycle it exists to show.
 * End to end is now exactly one revolution: drag from the left edge to the
 * right and the moon goes round the Earth once and comes back to the phase it
 * started in.
 *
 * The span is anchored at MIDNIGHT of the day the card is on, so the left edge
 * lines up with the day the rest of the page is about and the thumb starts
 * wherever in that day the reader is. Choosing another day — the field, Now,
 * the page's own date pickers — re-anchors it (orrSpanFix). */
var ORR_SYN=29.530588853;                          /* days, sun to sun */
var ORR_SPAN_MIN=Math.round(ORR_SYN*1440);         /* the slider's max, in minutes */
var ORR_SPAN0=null;                                /* epoch of the left edge */
function orrSpanStart(tz,ms){
  var t=orrParse(orrDayOf(ms,tz)+'T00:00',tz);
  return t==null?ms:t;
}
function orrSpanFix(ms,tz,force){
  if(force||ORR_SPAN0==null||ms<ORR_SPAN0||ms>=ORR_SPAN0+ORR_SPAN_MIN*60000)
    ORR_SPAN0=orrSpanStart(tz,ms);
  return ORR_SPAN0;
}
/* where the thumb sits for an instant, and what instant a thumb position is */
function orrSpanPos(ms,tz){ return Math.round((ms-orrSpanFix(ms,tz))/60000); }
function orrSpanAt(min,tz){ return orrSpanFix(orrWhen(),tz)+min*60000; }

/* ---- PLAY ----------------------------------------------------------------
 * The slider moves the instant WITHIN a day, and across a day the moon travels
 * 13 degrees — real, and too little to read as an orbit. So the picture drew a
 * city spinning on an Earth the moon appeared to be pinned to, which is the
 * opposite of what the card is for. Play runs the clock forward across days
 * instead, at a rate chosen so the LUNAR CYCLE is the thing you see.
 *
 * One drawn day every 1.4 seconds: a full cycle of the moon's phase takes about
 * 41 seconds, and the city marker comes round once every 1.4 — fast enough to
 * read as spin, slow enough to follow.
 *
 * WHILE IT RUNS, ONLY THIS CARD MOVES. Every frame calls orrSet with
 * dayChanged FALSE, so the host page repaints the picture and its live rows and
 * not the day's own facts — sunrise, the dial, the tables — which would be a
 * full re-render sixteen times a second. The page catches up in ONE re-render
 * when the picture stops, which is also the moment a reader looks at it. */
var ORR_PLAY=0, ORR_IV=0, ORR_ANCH=0, ORR_T0=0;
/* the day the HOST page was showing when a slider drag began. The drag's own
   'input' events move ORR_AT as they go, so by the time 'change' fires a
   comparison against orrWhen() can only ever answer "unchanged" — this is the
   value the comparison actually needs. '' means the drag interrupted Play,
   whose frames the host never follows, so the host's day is unknown and the
   catch-up has to be forced. */
var ORR_DRAGDAY=null;
var ORR_SPEED=86400000/1400;
function orrPlaying(){ return !!ORR_PLAY; }
function orrPlayBtn(){ return document.getElementById('orr-play'); }
function orrPlayStop(sync){
  if(!ORR_PLAY) return;
  ORR_PLAY=0;
  if(ORR_IV){ clearInterval(ORR_IV); ORR_IV=0; }
  var b=orrPlayBtn();
  if(b){ b.setAttribute('aria-pressed','false'); b.textContent='Play'; }
  /* the city's name and leader line come back the moment the picture stops */
  var f=document.getElementById('orr-fig'); if(f) f.classList.remove('orr-spin');
  var re=document.getElementById('orr-scrub-lab'); if(re) re.textContent=orrScrubLab();
  /* sync=false when the caller is about to move the instant itself (Now, the
     field, the slider): re-rendering the old day first would be a wasted pass */
  if(sync!==false) orrSet(orrWhen(), true);
}
function orrPlayStart(){
  if(ORR_PLAY) return;
  ORR_PLAY=1; ORR_ANCH=orrWhen(); ORR_T0=Date.now();
  var b=orrPlayBtn();
  if(b){ b.setAttribute('aria-pressed','true'); b.textContent='Pause'; }
  /* see .orr-spin in 20d2-orrery.css: the name is pinned to a spot on a turning
     Earth and swings round the globe dragging its line, which is louder than
     the thing the animation exists to show */
  var f=document.getElementById('orr-fig'); if(f) f.classList.add('orr-spin');
  var re=document.getElementById('orr-scrub-lab'); if(re) re.textContent=orrScrubLab();
  ORR_IV=setInterval(function(){
    if(!ORR_PLAY) return;
    var tz=(ORR_LAST||{}).tz;
    /* WRAPPED INSIDE THE SPAN, so Play and the slider are the same journey:
       one press takes the moon round the Earth once, the thumb crosses the bar
       once, and then it starts again rather than wandering off into next year. */
    var span=ORR_SPAN_MIN*60000, t0=orrSpanFix(ORR_ANCH,tz);
    var off=(ORR_ANCH-t0)+(Date.now()-ORR_T0)*ORR_SPEED;
    orrSet(t0+(off%span), false);
  },66);
}
function orrPlayToggle(){ if(ORR_PLAY) orrPlayStop(true); else orrPlayStart(); }

/* Move the instant and tell the host. dayChanged says whether the rest of the
   page has to follow, which is the whole difference between the field and the
   slider. */
function orrSet(t,dayChanged){
  ORR_AT=t;
  if(ORR_ONCHANGE) ORR_ONCHANGE(!!dayChanged);
  else { var L=ORR_LAST||{}; orrShow(L.lat,L.lon,L.name,L.tz); }
}

/* Paint for one instant. The DOM wiring lives here rather than in each
   generator so /sun/ and /moon/ fill the same markup the same way, and it does
   nothing at all on a page that does not render the figure. */
function orrPaint(ms,lat,lon,name,tz){
  var f=document.getElementById('orr-fig'); if(!f) return;
  ORR_LAST={ lat:lat, lon:lon, name:name, tz:tz };
  f.innerHTML=orrSvg(ms,lat,lon,name);
  var n=document.getElementById('orr-note'); if(n) n.innerHTML=orrNote(ms,lat,lon,name,orrLive());
  var inp=document.getElementById('orr-at');
  if(inp){
    /* never yank the value out from under someone mid-edit: the page's own
       30-second tick calls straight through here */
    if(document.activeElement!==inp){ var v=orrLocalValue(ms,tz); if(inp.value!==v) inp.value=v; }
    inp.disabled=false;                         /* it can only work with JS */
  }
  var sl=document.getElementById('orr-slider');
  if(sl){ if(document.activeElement!==sl){ var mn=orrSpanPos(ms,tz); if(+sl.value!==mn) sl.value=mn; }
    sl.disabled=false; }
  var re=document.getElementById('orr-scrub-lab');
  if(re) re.textContent=orrScrubLab();
  orrWire();
}

/* the line under the slider doubles as the card's state read-out */
function orrScrubLab(){
  return orrPlaying() ? 'Playing — a day every 1.4 seconds, and the whole bar is one lap of the moon'
    : 'Press Play, or drag: end to end is one full turn of the moon round the Earth — 29 days and 13 hours';
}

/* Everything the host page calls: paint for whatever instant is current. */
function orrShow(lat,lon,name,tz){ orrPaint(orrWhen(),lat,lon,name,tz); }

/* One-time listeners. The field moves the day (host follows), the slider moves
   the time inside it (host does not), Now hands the picture back to the clock. */
function orrWire(){
  var inp=document.getElementById('orr-at'), sl=document.getElementById('orr-slider'),
      nw=document.getElementById('orr-now'), L=function(){ return ORR_LAST||{}; };
  var pl=document.getElementById('orr-play');
  if(pl&&!pl.getAttribute('data-orr-wired')){
    pl.setAttribute('data-orr-wired','1');
    pl.hidden=false;                            /* useless without JS, ships hidden */
    pl.addEventListener('click',orrPlayToggle);
    /* a tab in the background gets no frames anyway, and coming back to a
       picture that has silently run three months on is not a feature */
    document.addEventListener('visibilitychange',function(){ if(document.hidden) orrPlayStop(true); });
  }
  if(inp&&!inp.getAttribute('data-orr-wired')){
    inp.setAttribute('data-orr-wired','1');
    inp.addEventListener('change',function(){
      /* interrupting Play leaves orrWhen() on a day the host never followed
         (its frames repaint only this card), so the day comparison below can
         miss — force the catch-up in that case, as orrPlayStop(true) would */
      var wasPlay=orrPlaying();
      orrPlayStop(false);
      var tz=L().tz, t=orrParse(inp.value,tz);
      /* a cleared field means "no particular time", which is the live clock */
      if(t==null){ orrSpanFix(Date.now(),tz,1); orrSet(null, wasPlay||orrDayOf(Date.now(),tz)!==orrDayOf(orrWhen(),tz)); return; }
      orrSpanFix(t,tz,1);                       /* the bar starts at the chosen day */
      orrSet(t, wasPlay||orrDayOf(t,tz)!==orrDayOf(orrWhen(),tz));
    });
  }
  if(sl&&!sl.getAttribute('data-orr-wired')){
    sl.setAttribute('data-orr-wired','1');
    /* 'input', not 'change': the picture follows the thumb as it is dragged.
       Each repaint is one solar and one lunar position and a string of SVG —
       cheap enough to run per frame, which is why the slider can be scoped to
       this card and skip the page's per-day work entirely. */
    /* DRAGGING CROSSES DAYS NOW, and that is the point — but the host page's
       per-day work (sunrise, the dial, the twilight bands, the 7-day table) is
       far too heavy to redo per frame. So 'input' moves the picture alone and
       'change' — which fires once, when the thumb is let go — hands the page
       the day it landed on. Smooth while dragging, correct when it stops. */
    sl.addEventListener('input',function(){
      /* capture the host's day BEFORE the first move (and before orrPlayStop,
         which must still see whether Play was running) — see ORR_DRAGDAY */
      if(ORR_DRAGDAY==null) ORR_DRAGDAY=orrPlaying()?'':orrDayOf(orrWhen(),L().tz);
      orrPlayStop(false);
      var t=orrSpanAt(+sl.value||0, L().tz);
      if(t!=null) orrSet(t,false);
    });
    sl.addEventListener('change',function(){
      var tz=L().tz, t=orrSpanAt(+sl.value||0, tz);
      /* compare the landing day against the day the drag STARTED from, not
         against orrWhen() — the input events above already moved that to the
         landing instant, which made this comparison a constant false and left
         the host's per-day facts (sunrise, the dial, the tables) on the old
         day after every drag */
      var d0=ORR_DRAGDAY; ORR_DRAGDAY=null;
      if(t==null) return;
      orrSet(t, d0==null ? orrDayOf(t,tz)!==orrDayOf(orrWhen(),tz) : orrDayOf(t,tz)!==d0);
    });
  }
  if(nw&&!nw.getAttribute('data-orr-wired')){
    nw.setAttribute('data-orr-wired','1');
    nw.hidden=false;                            /* useless without JS, ships hidden */
    nw.addEventListener('click',function(){
      /* orrPlaying(): same reason as the field above — a host that never saw
         Play's frames may be on another day even when orrWhen() is on today */
      var tz=L().tz, changed=orrPlaying()||orrDayOf(Date.now(),tz)!==orrDayOf(orrWhen(),tz);
      orrPlayStop(false);
      orrSpanFix(Date.now(),tz,1);              /* back to today, and the bar with it */
      orrSet(null, changed);
    });
  }
}



var MN_TZ=null;   /* city pages set this to their IANA zone */
var mnSel='';     /* '' = today, and today stays live; else 'YYYY-MM-DD' */

/* offset of MN_TZ at a given instant, in ms */
function mnOffAt(ms){
  if(!MN_TZ) return -new Date(ms).getTimezoneOffset()*60000;
  try{
    var p=new Intl.DateTimeFormat('en-US',{timeZone:MN_TZ,hour12:false,year:'numeric',month:'2-digit',
      day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'}).formatToParts(new Date(ms)), o={};
    for(var i=0;i<p.length;i++) o[p[i].type]=p[i].value;
    return Date.UTC(+o.year,+o.month-1,+o.day,(+o.hour)%24,+o.minute,+o.second)-ms;
  }catch(e){ return 0; }
}
/* the instant of y-mo-d h:00 in MN_TZ (resolve twice so DST shifts settle) */
function mnZoned(y,mo,d,h){
  var guess=Date.UTC(y,mo-1,d,h,0,0), t=guess-mnOffAt(guess);
  return guess-mnOffAt(t);
}
function mnPad(n){ return (n<10?'0':'')+n; }
/* 'YYYY-MM-DD' for an instant, read in MN_TZ */
function mnISOof(ms){
  var t=ms+mnOffAt(ms), d=new Date(t);
  return d.getUTCFullYear()+'-'+mnPad(d.getUTCMonth()+1)+'-'+mnPad(d.getUTCDate());
}
function mnTodayISO(){ return mnISOof(Date.now()); }
function mnIsToday(){ return !mnSel||mnSel===mnTodayISO(); }
/* the instant every card is computed from */
function mnRefMs(){
  if(mnIsToday()) return Date.now();
  var p=mnSel.split('-'); return mnZoned(+p[0],+p[1],+p[2],12);
}
/* midnight starting the reference day */
function mnRefDay0(){
  var iso=mnIsToday()?mnTodayISO():mnSel, p=iso.split('-');
  return mnZoned(+p[0],+p[1],+p[2],0);
}
/* format in the reference zone (the city's, or the visitor's on the hub) */
function mnFmtRef(ms,opt){
  try{ var o={}; for(var k in opt) o[k]=opt[k]; if(MN_TZ) o.timeZone=MN_TZ;
    return new Intl.DateTimeFormat('en-US',o).format(new Date(ms)); }catch(e){ return '—'; }
}

/* Every [data-mn-date] input on the page is the SAME control. The hero and the
   7-day header each carry one; changing either writes both and repaints once,
   so they can never disagree. */
function mnDateInputs(){ return document.querySelectorAll('[data-mn-date]'); }
function mnSyncDate(){
  var v=mnSel||mnTodayISO(), els=mnDateInputs();
  for(var i=0;i<els.length;i++) if(els[i].value!==v) els[i].value=v;
  var r=document.querySelectorAll('[data-mn-reset]');
  for(i=0;i<r.length;i++) r[i].hidden=mnIsToday();
}
/* Jumping to a nearby city keeps whatever date is showing, so you can compare
   the same night across locations without re-picking it. */
function mnInitNear(){
  var sel=document.getElementById('mn-near'); if(!sel) return;
  sel.addEventListener('change',function(){
    if(!sel.value) return;
    var url=sel.value+(mnIsToday()?'':'?date='+encodeURIComponent(mnSel));
    /* Snap back to the placeholder BEFORE navigating. A <select> only fires
       "change" when the value actually CHANGES, and both bfcache and the
       browser's form-state restoration bring the chosen option back with you
       when you press Back — so re-picking the city you just looked at fired
       nothing at all and the control looked broken. Leaving on index 0 means
       every pick is a change. */
    sel.selectedIndex=0;
    location.href=url;
  });
  /* belt and braces: a bfcache restore replays the DOM as it was, and some
     browsers re-apply the saved form state after that, so reset on show too */
  window.addEventListener('pageshow',function(){ sel.selectedIndex=0; });
}
/* The hub has no baked list, so it is filled from the resolved location.
   LIST is only the curated world cities: from Portland that yields Cannon
   Beach at 67 mi and Seattle at 145 mi while Beaverton sits 7 miles away. The
   census index has those, so pull it in (it otherwise loads only when someone
   types in the search box) and redo the list once it lands. */
var mnNearArgs=null;
function mnNearRefill(){ if(mnNearArgs) mnFillNear.apply(null,mnNearArgs); }
/* the distances in that list follow the reader's units, so a change rebuilds it */
document.addEventListener('ac:units',mnNearRefill);
function mnFillNear(lat,lon,exclude){
  var wrap=document.getElementById('mn-nearwrap'), sel=document.getElementById('mn-near');
  if(!wrap||!sel||typeof LIST==='undefined') return;
  mnNearArgs=[lat,lon,exclude];
  if(typeof ensureFull==='function') ensureFull();
  var src=(typeof FULL!=='undefined'&&FULL)?FULL:LIST, out=[];
  for(var i=0;i<src.length;i++){
    if(src[i][0]===exclude) continue;
    var t=Math.PI/180, dLa=(src[i][3]-lat)*t, dLo=(src[i][4]-lon)*t;
    var x=Math.sin(dLa/2)*Math.sin(dLa/2)+Math.cos(lat*t)*Math.cos(src[i][3]*t)*Math.sin(dLo/2)*Math.sin(dLo/2);
    out.push([src[i],2*3958.8*Math.asin(Math.sqrt(x))]);
  }
  out.sort(function(a,b){return a[1]-b[1];});
  var h='<option value="">Jump to a nearby city…</option>';
  /* an <option> can hold no markup, so the distance cannot be a span: acFmt
     (units.mjs) is the same conversion and rounding, as a function. The list is
     rebuilt when the reader changes units — see the listener below. */
  for(i=0;i<Math.min(12,out.length);i++){
    var kmv=out[i][1]/0.621371192237334;
    var d=(window.acFmt?window.acFmt(kmv,'km',0):Math.round(out[i][1])+' mi');
    h+='<option value="/moon/'+out[i][0][0]+'/">'+out[i][0][1]+' — '+d+'</option>';
  }
  sel.innerHTML=h; wrap.hidden=false;
}

function mnInitDate(repaint){
  /* ?date=YYYY-MM-DD lets another page link straight to a day — the homepage
     30-day strip does exactly that. Ignored unless it parses. */
  try{ var q=new URLSearchParams(location.search).get('date');
    if(q&&/^\d{4}-\d{2}-\d{2}$/.test(q)&&!isNaN(Date.parse(q))) mnSel=q; }catch(e){}
  var els=mnDateInputs();
  for(var i=0;i<els.length;i++) els[i].addEventListener('change',function(e){
    mnSel=e.target.value||''; mnSyncDate(); repaint(); });
  var r=document.querySelectorAll('[data-mn-reset]');
  for(i=0;i<r.length;i++) r[i].addEventListener('click',function(){ mnSel=''; mnSyncDate(); repaint(); });
  mnSyncDate();
}

/* the 30-day strip, from the reference day. Shared so the hub and every city
   page draw an identical strip rather than two implementations drifting. */
function mnStripHtml(day0,south){
  var prim={}, ps=mnPhasesBetween(day0-2*86400000,day0+32*86400000), i;
  for(i=0;i<ps.length;i++){ prim[mnISOof(ps[i].t)]=ps[i].kind; }
  var out='';
  for(i=0;i<30;i++){
    var t=day0+i*86400000+12*3600000, il=mnIllum(t), k=prim[mnISOof(t)];
    out+='<div class="mn-day'+(k!==undefined?' is-primary':'')+'"><span class="mn-day-g">'+mnGlyph(il.fraction,il.waxing,15,south)+'</span>'
      +'<span class="mn-day-d">'+mnFmtRef(t,{month:'short',day:'numeric'})+'</span>'
      +'<span class="mn-day-p">'+(k!==undefined?mnPrimaryName(k):Math.round(il.fraction*100)+'%')+'</span></div>';
  }
  return out;
}

function fmtT(ms){ return mnFmtRef(ms,{hour:'numeric',minute:'2-digit'}); }
function fmtD(ms){ return mnFmtRef(ms,{weekday:'short',month:'short',day:'numeric'}); }
function fmtL(ms){ return mnFmtRef(ms,{month:'long',day:'numeric',year:'numeric'}); }
function put(id,v){ var el=document.getElementById(id); if(el) el.innerHTML=v; }
function cell(t,key){ return t[key]?fmtT(t[key]):(t.alwaysUp?'Up all day':(t.alwaysDown?'Down all day':'—')); }
/* The view, its heading, and the two-way tie between its date-and-time control
   and the page's own date picker.
   orrView paints; orrDay pulls the picture onto whatever day the page is
   showing (keeping the time of day); the orrOnChange callback pushes the other
   way, so moving the day in the control moves the hero, the tables and the
   30-day strip with it. Moving only the TIME moves nothing but this card — the
   day's own facts have not changed. */
function orrView(){
  orrPaint(orrWhen(),C.lat,C.lon,C.city||'',C.tz);
  var h=document.getElementById('mn-orr-h2'); if(!h) return;
  h.textContent = orrLive() ? 'Where the moon is right now'
    : (orrWhen()>Date.now()+60000 ? 'Where the moon will be' : 'Where the moon was');
}
function orrDay(){
  var want=mnIsToday()?'':mnSel;
  if(!want){ if(!orrLive()) orrSet(null,false); return; }
  if(orrDayOf(orrWhen(),C.tz)===want) return;
  var t=orrParse(want+'T'+orrLocalValue(orrWhen(),C.tz).slice(11),C.tz);
  if(t!=null) orrSet(t,false);
}
orrOnChange(function(dayChanged){
  if(dayChanged){ var d=orrDayOf(orrWhen(),C.tz);
    mnSel=(d===mnTodayISO())?'':d; mnSyncDate(); paint(); return; }
  orrView();
});
function paint(){
  /* every card on the page hangs off these two: the reference instant and the
     reference day. Change the date and they all move together. */
  var ref=mnRefMs(), d0=mnRefDay0(), il=mnIllum(ref), t=mnTimes(d0,C.lat,C.lon);
  var g=document.getElementById('mn-glyph'); if(g) g.innerHTML=mnGlyph(il.fraction,il.waxing,68,C.south);
  put('mnc-phase',mnName(il.phase)); put('mnc-pct',Math.round(il.fraction*100)+'%');
  put('mnc-a-date',new Intl.DateTimeFormat('en-US',{timeZone:C.tz,dateStyle:'long'}).format(new Date(ref)));
  put('mnc-a-phase',mnName(il.phase).toLowerCase()); put('mnc-a-pct',Math.round(il.fraction*100)+'%');
  var rd=t.rise?mnCompass(mnPos(t.rise,C.lat,C.lon).az):null, sd=t.set?mnCompass(mnPos(t.set,C.lat,C.lon).az):null;
  put('mnc-rise',cell(t,'rise')+(rd?' <span class="mn-dir">'+rd+'</span>':''));
  put('mnc-set',cell(t,'set')+(sd?' <span class="mn-dir">'+sd+'</span>':''));
  if(t.rise){ put('mnc-a-rise',fmtT(t.rise)); if(rd) put('mnc-a-rdir',rd); }
  if(t.set){ put('mnc-a-set',fmtT(t.set)); if(sd) put('mnc-a-sdir',sd); }
  /* "up right now" only means anything on today; on another date report the
     altitude at midday instead of implying a live reading */
  var p=mnPos(ref,C.lat,C.lon);
  put('mnc-up', mnIsToday() ? (p.alt>0?('Yes — '+Math.round(p.alt)+'°'):'No')
                            : (p.alt>0?('Up at midday — '+Math.round(p.alt)+'°'):'Below the horizon at midday'));
  var a=document.getElementById('mnc-asof');
  if(a) a.textContent=mnIsToday()
    ? 'Times are local to this city, recomputed in your browser for '+fmtL(ref)+'.'
    : 'Times are local to this city, shown for '+fmtL(ref)+'. Pick Today to go back to live values.';

  /* the 7-day table, starting from the selected day */
  var tb=document.querySelector('#mnc-week tbody');
  if(tb){ var out='';
    for(var i=0;i<7;i++){ var ds=d0+i*86400000, td=mnTimes(ds,C.lat,C.lon);
      var ni=mnIllum(ds+12*3600000);
      var trd=td.rise?mnCompass(mnPos(td.rise,C.lat,C.lon).az):null, tsd=td.set?mnCompass(mnPos(td.set,C.lat,C.lon).az):null;
      out+='<tr><td>'+fmtD(ds+12*3600000)+'</td>'
        +'<td>'+cell(td,'rise')+(trd?'<span class="mn-t-time">'+trd+'</span>':'')+'</td>'
        +'<td>'+cell(td,'set')+(tsd?'<span class="mn-t-time">'+tsd+'</span>':'')+'</td>'
        +'<td class="mn-t-g">'+mnGlyph(ni.fraction,ni.waxing,11,C.south)+'</td>'
        +'<td class="mn-t-km">'+Math.round(ni.fraction*100)+'%</td></tr>'; }
    tb.innerHTML=out; }

  /* The Sun-Earth-Moon view, for whatever instant its own control holds. It is
     painted here so a place change on /moon/near-me/ and a date change in the
     hero both redraw it; the ticker below keeps it live while nothing moves. */
  orrDay(); orrView();

  /* the 30-day strip, same shared builder the hub uses */
  var strip=document.getElementById('mn-strip');
  if(strip) strip.innerHTML=mnStripHtml(d0,C.south);

  /* next phases AFTER the reference instant, re-sorted soonest-first */
  var tiles=document.querySelectorAll('[data-mn-kind]'), arr=[], j;
  for(j=0;j<tiles.length;j++) arr.push([tiles[j],+tiles[j].getAttribute('data-mn-kind'),mnNextPhase(ref,+tiles[j].getAttribute('data-mn-kind'))]);
  arr.sort(function(x,y){ return x[2]-y[2]; });
  for(j=0;j<arr.length;j++){
    var el=arr[j][0], pt=arr[j][2];
    el.style.order=j;
    var ico=el.querySelector('.mn-next-ico');
    if(ico) ico.innerHTML=mnGlyph([0.02,0.5,1,0.5][arr[j][1]],arr[j][1]<2,17,C.south);
    el.querySelector('.mn-next-d').textContent=fmtL(pt);
    el.querySelector('.mn-next-t').textContent=fmtT(pt);
    var cd=el.querySelector('.mn-next-c');
    if(cd){ var diff=pt-ref, dys=Math.floor(diff/86400000), hrs=Math.floor((diff%86400000)/3600000);
      cd.textContent=diff>0?('in '+dys+' day'+(dys===1?'':'s')+', '+hrs+' hour'+(hrs===1?'':'s')):''; }
  }
}

MN_TZ=C.tz; mnInitDate(paint); mnInitNear(); paint();
setInterval(function(){ if(mnIsToday()) paint(); },60000);
/* "right now" keeps moving even while the rest of the page is showing a date
   the visitor picked, so the view has its own tick */
setInterval(orrView,60000);


var acSrc=null, acKeys=null;
function acPrep(src){
  if(acSrc===src&&acKeys) return acKeys;
  acSrc=src; acKeys=new Array(src.length);
  for(var i=0;i<src.length;i++) acKeys[i]=src[i][1].toLowerCase();
  return acKeys;
}
/* miles between two [lat,lon] pairs — great circle, same haversine the nearby
   lists use, so "near" means the same thing everywhere on the site */
function acMiles(aLat,aLon,bLat,bLon){
  var t=Math.PI/180, dLa=(bLat-aLat)*t, dLo=(bLon-aLon)*t;
  var x=Math.sin(dLa/2)*Math.sin(dLa/2)+Math.cos(aLat*t)*Math.cos(bLat*t)*Math.sin(dLo/2)*Math.sin(dLo/2);
  return 2*3958.8*Math.asin(Math.sqrt(x));
}
/* rank matches for `v` in `src`. near = [lat,lon] or null. Returns rows. */
function acRank(src,v,near,limit){
  var keys=acPrep(src), out=[], i, k, score;
  v=v.trim().toLowerCase(); if(!v) return [];
  for(i=0;i<src.length;i++){
    k=keys[i];
    if(k.indexOf(v)===0) score=0;
    else {
      var at=k.indexOf(v);
      if(at<0) continue;
      /* a word-start match ("louis" in "St. Louis") reads as intentional;
         a match buried mid-word ("ort" in "Portland") barely does */
      score=(at>0&&/[ .,'-]/.test(k.charAt(at-1)))?1:2;
    }
    var w=i;
    if(near) { var mi=acMiles(near[0],near[1],src[i][3],src[i][4]); if(mi<100) w=i*0.1; }
    out.push([score,w,src[i]]);
  }
  out.sort(function(a,b){ return a[0]-b[0]||a[1]-b[1]; });
  return out.slice(0,limit||10).map(function(r){ return r[2]; });
}
/* the label with the matched run wrapped in <b> — built as nodes, never as
   innerHTML, because city labels are data and must not be able to inject */
function acMark(label,v){
  var frag=document.createDocumentFragment();
  v=(v||'').trim().toLowerCase();
  var at=v?label.toLowerCase().indexOf(v):-1;
  if(at<0||!v){ frag.appendChild(document.createTextNode(label)); return frag; }
  if(at>0) frag.appendChild(document.createTextNode(label.slice(0,at)));
  var b=document.createElement('b'); b.textContent=label.slice(at,at+v.length); frag.appendChild(b);
  if(at+v.length<label.length) frag.appendChild(document.createTextNode(label.slice(at+v.length)));
  return frag;
}
/* Google-style keyboard driving of an existing results <ul>: Down/Up move a
   highlight, Escape closes. Rows are read from the DOM each time rather than
   tracked in a parallel array, so a re-render can never leave the selection
   pointing at a row that no longer exists.
   Enter is deliberately NOT handled here — the pages already own Enter (it
   means "go to the best match" when nothing is highlighted), so they read
   acSelected(res) first and fall through to their own behaviour. Two Enter
   listeners on one input would have needed registration-order tricks. */
function acSelected(res){ return res&&!res.hidden?res.querySelector('li.is-sel a'):null; }
var acKeyboardReset=function(){};
function acKeyboard(input,res){
  if(!input||!res) return;
  var sel=-1;
  function rows(){ return res.hidden?[]:res.querySelectorAll('li:not(.td-none) a'); }
  function paint(){
    var r=rows(), i;
    for(i=0;i<r.length;i++){
      var li=r[i].parentNode;
      if(i===sel){ li.classList.add('is-sel');
        if(!r[i].id) r[i].id='ac-opt-'+i;
        input.setAttribute('aria-activedescendant',r[i].id);
        if(li.scrollIntoView) li.scrollIntoView({block:'nearest'}); }
      else li.classList.remove('is-sel');
    }
    if(sel<0) input.removeAttribute('aria-activedescendant');
  }
  /* any re-render invalidates the highlight */
  acKeyboardReset=function(){ sel=-1; input.removeAttribute('aria-activedescendant'); };
  input.addEventListener('keydown',function(e){
    if(e.key==='Escape'){ res.hidden=true; sel=-1; return; }
    if(e.key!=='ArrowDown'&&e.key!=='ArrowUp') return;
    var r=rows(); if(!r.length) return;
    e.preventDefault();
    sel=e.key==='ArrowDown'?(sel+1>=r.length?0:sel+1):(sel-1<0?r.length-1:sel-1);
    paint();
  });
}
var q=document.getElementById('mn-q'), res=document.getElementById('mn-results'), go=document.getElementById('mn-qgo');
var SEED=[["san-antonio-tx","San Antonio, TX","America/Chicago",29.4241,-98.4936],["san-jose-ca","San Jose, CA","America/Los_Angeles",37.3382,-121.8863],["indianapolis-in","Indianapolis, IN","America/Indiana/Indianapolis",39.7684,-86.1581],["jacksonville-fl","Jacksonville, FL","America/New_York",30.3322,-81.6557],["columbus-oh","Columbus, OH","America/New_York",39.9612,-82.9988],["charlotte-nc","Charlotte, NC","America/New_York",35.2271,-80.8431],["fort-worth-tx","Fort Worth, TX","America/Chicago",32.7555,-97.3308],["el-paso-tx","El Paso, TX","America/Denver",31.7776,-106.4425],["memphis-tn","Memphis, TN","America/Chicago",35.1495,-90.049],["baltimore-md","Baltimore, MD","America/New_York",39.2904,-76.6122],["oklahoma-city-ok","Oklahoma City, OK","America/Chicago",35.4676,-97.5164],["louisville-ky","Louisville, KY","America/Kentucky/Louisville",38.2527,-85.7585],["milwaukee-wi","Milwaukee, WI","America/Chicago",43.0389,-87.9065],["albuquerque-nm","Albuquerque, NM","America/Denver",35.0853,-106.6056],["tucson-az","Tucson, AZ","America/Phoenix",32.2217,-110.9265],["fresno-ca","Fresno, CA","America/Los_Angeles",36.7468,-119.7726],["sacramento-ca","Sacramento, CA","America/Los_Angeles",38.5816,-121.4944],["long-beach-ca","Long Beach, CA","America/Los_Angeles",33.7701,-118.1937],["kansas-city-mo","Kansas City, MO","America/Chicago",39.0997,-94.5786],["mesa-az","Mesa, AZ","America/Phoenix",33.4152,-111.8315],["virginia-beach-va","Virginia Beach, VA","America/New_York",36.8529,-75.978],["colorado-springs-co","Colorado Springs, CO","America/Denver",38.8339,-104.8214],["omaha-ne","Omaha, NE","America/Chicago",41.2524,-95.998],["raleigh-nc","Raleigh, NC","America/New_York",35.7796,-78.6382],["oakland-ca","Oakland, CA","America/Los_Angeles",37.8044,-122.2711],["tulsa-ok","Tulsa, OK","America/Chicago",36.154,-95.9928],["cleveland-oh","Cleveland, OH","America/New_York",41.4993,-81.6944],["wichita-ks","Wichita, KS","America/Chicago",37.6889,-97.3361],["arlington-tx","Arlington, TX","America/Chicago",32.7357,-97.1081],["bakersfield-ca","Bakersfield, CA","America/Los_Angeles",35.3733,-119.0187],["amsterdam","Amsterdam","Europe/Amsterdam",52.37,4.9],["athens","Athens","Europe/Athens",37.98,23.73],["atlanta","Atlanta, GA","America/New_York",33.75,-84.39],["auckland","Auckland","Pacific/Auckland",-36.85,174.76],["austin","Austin, TX","America/Chicago",30.27,-97.74],["baghdad","Baghdad","Asia/Baghdad",33.31,44.36],["bangkok","Bangkok","Asia/Bangkok",13.76,100.5],["barcelona","Barcelona","Europe/Madrid",41.39,2.17],["beijing","Beijing","Asia/Shanghai",39.9,116.41],["berlin","Berlin","Europe/Berlin",52.52,13.4],["bogota","Bogotá","America/Bogota",4.71,-74.07],["boston","Boston, MA","America/New_York",42.36,-71.06],["brisbane","Brisbane","Australia/Brisbane",-27.47,153.03],["brussels","Brussels","Europe/Brussels",50.85,4.35],["buenos-aires","Buenos Aires","America/Argentina/Buenos_Aires",-34.6,-58.38],["cairo","Cairo","Africa/Cairo",30.04,31.24],["calgary","Calgary","America/Edmonton",51.05,-114.07],["cape-town","Cape Town","Africa/Johannesburg",-33.92,18.42],["caracas","Caracas","America/Caracas",10.48,-66.9],["casablanca","Casablanca","Africa/Casablanca",33.57,-7.59],["chicago","Chicago, IL","America/Chicago",41.88,-87.63],["copenhagen","Copenhagen","Europe/Copenhagen",55.68,12.57],["dallas","Dallas, TX","America/Chicago",32.78,-96.8],["delhi","Delhi","Asia/Kolkata",28.61,77.21],["denver","Denver, CO","America/Denver",39.74,-104.99],["detroit","Detroit, MI","America/Detroit",42.33,-83.05],["dubai","Dubai","Asia/Dubai",25.2,55.27],["dublin","Dublin","Europe/Dublin",53.35,-6.26],["edinburgh","Edinburgh","Europe/London",55.95,-3.19],["frankfurt","Frankfurt","Europe/Berlin",50.11,8.68]], STATES={"Alabama":"AL","Alaska":"AK","Arizona":"AZ","Arkansas":"AR","California":"CA","Colorado":"CO","Connecticut":"CT","Delaware":"DE","District of Columbia":"DC","Florida":"FL","Georgia":"GA","Hawaii":"HI","Idaho":"ID","Illinois":"IL","Indiana":"IN","Iowa":"IA","Kansas":"KS","Kentucky":"KY","Louisiana":"LA","Maine":"ME","Maryland":"MD","Massachusetts":"MA","Michigan":"MI","Minnesota":"MN","Mississippi":"MS","Missouri":"MO","Montana":"MT","Nebraska":"NE","Nevada":"NV","New Hampshire":"NH","New Jersey":"NJ","New Mexico":"NM","New York":"NY","North Carolina":"NC","North Dakota":"ND","Ohio":"OH","Oklahoma":"OK","Oregon":"OR","Pennsylvania":"PA","Rhode Island":"RI","South Carolina":"SC","South Dakota":"SD","Tennessee":"TN","Texas":"TX","Utah":"UT","Vermont":"VT","Virginia":"VA","Washington":"WA","West Virginia":"WV","Wisconsin":"WI","Wyoming":"WY"};
var FULL=null, fetching=false;
var devTz=(function(){ try{ return Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC'; }catch(e){ return 'UTC'; } })();
function ensureFull(){ if(FULL||fetching) return; fetching=true;
  fetch('/sun/cities.json').then(function(r){return r.json();}).then(function(j){ FULL=j; renderRes();
    if(typeof mnNearRefill==='function') mnNearRefill();
    /* the edge may have resolved a position while only the curated world
       cities were loaded — redo that match now the real index is here */
    if(typeof mnEdgeRefill==='function') mnEdgeRefill(); })
    .catch(function(){ fetching=false; }); }
/* a two-letter code or a full state name -> the abbreviation */
function stateOf(v){ if(v.length===2){ var up=v.toUpperCase(); for(var k in STATES){ if(STATES[k]===up) return up; } }
  if(v.length>=4){ for(var k2 in STATES){ if(k2.toLowerCase().indexOf(v)===0) return STATES[k2]; } } return null; }
/* "canby oregon" -> {q:"canby", st:"OR"}; "salem, or" -> {q:"salem", st:"OR"} */
function splitPlace(v){ v=v.trim().replace(/  +/g,' ');
  var lo=v.toLowerCase(), k, kl;
  for(k in STATES){ kl=k.toLowerCase();
    if(lo.length>kl.length+1&&lo.slice(-kl.length)===kl){ var rest=v.slice(0,v.length-kl.length).replace(/[ ,]+$/,''); if(rest) return {q:rest, st:STATES[k], state:k}; } }
  var m=v.match(/^(.+?)[ ,]+([A-Za-z]{2})$/);
  if(m){ var up=m[2].toUpperCase(); for(k in STATES){ if(STATES[k]===up) return {q:m[1].replace(/[ ,]+$/,''), st:up, state:k}; } }
  return {q:v, st:null, state:null}; }
function matches(v){ var src=FULL||SEED; v=v.trim().toLowerCase(); if(!v) return [];
  var ab=stateOf(v), out=[], j;
  if(ab){ for(j=0;j<src.length;j++){ if(src[j][1].slice(-4)===', '+ab) out.push(src[j]); }
    if(out.length) return out.slice(0,12); }
  var sp=splitPlace(v);
  if(sp.st){ var out2=[], q2=sp.q.toLowerCase(), suf=(', '+sp.st).toLowerCase();
    for(j=0;j<src.length;j++){ var lb=src[j][1].toLowerCase();
      if(lb.slice(-4)===suf&&lb.indexOf(q2)===0) out2.push(src[j]); }
    if(out2.length) return out2.slice(0,10); }
  /* shared ranking (lib.mjs AC_JS) — the same matcher /sun/ uses, so the two
     searches over the same index can't drift. mnRiseArgs is where the page has
     decided the visitor is, so nearby towns come forward. */
  return acRank(src,v,(typeof mnRiseArgs!=='undefined'&&mnRiseArgs)?[mnRiseArgs[0],mnRiseArgs[1]]:null,10); }
/* towns the index doesn't carry resolve in the dropdown via Open-Meteo and
   land on /moon/near-me/ with the coordinates */
var omSeq=0, omTimer=null, omRows=[], omBusy=false, omDone=false;
function anywhereHref(lat,lon,tz,name){ return '/moon/near-me/?lat='+(+lat).toFixed(4)+'&lon='+(+lon).toFixed(4)
  +'&tz='+encodeURIComponent(tz||devTz)+'&name='+encodeURIComponent(name); }
function omSearch(v){ var seq=++omSeq; omBusy=true; omDone=false;
  var sp=splitPlace(v);
  fetch('https://geocoding-api.open-meteo.com/v1/search?name='+encodeURIComponent(sp.q)+'&count=10&language=en&format=json')
    .then(function(r){ return r.json(); })
    .then(function(j){ if(seq!==omSeq) return; omBusy=false; omDone=true;
      var rs=j.results||[];
      if(sp.st){ var f=rs.filter(function(r2){ return r2.country_code==='US'&&r2.admin1===sp.state; }); if(f.length) rs=f; }
      omRows=rs.slice(0,6).map(function(r2){
        var nm=r2.name+(r2.admin1?', '+r2.admin1:'');
        var lbl=nm+(r2.country_code&&r2.country_code!=='US'?' · '+r2.country_code:'');
        return ['@',lbl,r2.timezone||devTz,r2.latitude,r2.longitude,anywhereHref(r2.latitude,r2.longitude,r2.timezone,nm)]; });
      renderRes(); })
    .catch(function(){ if(seq!==omSeq) return; omBusy=false; omDone=true; renderRes(); }); }
function hrefFor(c){ return c[5]||'/moon/'+c[0]+'/'; }
function renderRes(){ var v=q.value.trim(), all=matches(v).concat(omRows); res.innerHTML='';
  acKeyboardReset();
  res.hidden=!(all.length||(v.length>=3&&(omBusy||omDone)));
  all.forEach(function(c){ var li=document.createElement('li'), a=document.createElement('a');
    a.href=hrefFor(c); a.appendChild(acMark(c[1],v)); li.appendChild(a); res.appendChild(li); });
  if(!all.length&&v.length>=3){ var li3=document.createElement('li'); li3.className='td-none';
    li3.textContent=omBusy?'Searching the map…':(omDone?'No location found for “'+v+'” — check the spelling or try a nearby town.':'Searching the map…');
    res.appendChild(li3); } }
function goFirst(){ var m=matches(q.value).concat(omRows);
  if(m.length) location.href=hrefFor(m[0]);
  else if(q.value.trim().length>=2){ omSearch(q.value.trim()); } }
if(q){ q.addEventListener('input',function(){ ensureFull(); omRows=[]; omDone=false;
  if(omTimer) clearTimeout(omTimer);
  var v=q.value.trim();
  if(v.length>=3) omTimer=setTimeout(function(){ if(!matches(q.value).length){ omSearch(q.value.trim()); renderRes(); } },350);
  renderRes(); });
  acKeyboard(q,res);
  q.addEventListener('keydown',function(e){ if(e.key!=='Enter') return; e.preventDefault();
    var hi=acSelected(res); if(hi){ location.href=hi.href; return; }
    goFirst(); });
  /* warm the index while the page is idle, so the first keystroke already has
     all ~1,090 cities instead of the small baked seed */
  if(window.requestIdleCallback) requestIdleCallback(function(){ ensureFull(); },{timeout:2500});
  else setTimeout(function(){ ensureFull(); },600);
  document.addEventListener('click',function(e){ if(document.contains(e.target)&&!e.target.closest('#mn-q,#mn-results,#mn-qgo')) res.hidden=true; }); }
if(go) go.addEventListener('click',function(){ if(q.value.trim()) goFirst(); else q.focus(); });

})();
