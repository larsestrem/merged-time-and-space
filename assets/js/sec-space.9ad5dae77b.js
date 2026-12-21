(function(){
  var boards=[].slice.call(document.querySelectorAll('.home-board'));
  if(!boards.length||!window.matchMedia) return;
  var mq=window.matchMedia('(min-width:700px)'), queued=false;
  function pack(b){
    b.classList.add('hb-mas');
    var cs=getComputedStyle(b);
    var rowH=parseFloat(cs.gridAutoRows), gap=parseFloat(cs.columnGap)||14;
    if(!rowH){ clear(b); return; } /* stylesheet absent or overridden */
    var kids=[].slice.call(b.children), h=[], i;
    for(i=0;i<kids.length;i++) h[i]=kids[i].hidden?0:kids[i].getBoundingClientRect().height;
    for(i=0;i<kids.length;i++)
      kids[i].style.gridRowEnd=kids[i].hidden?'':'span '+Math.max(1,Math.ceil((h[i]+gap)/rowH));
  }
  function clear(b){
    b.classList.remove('hb-mas');
    for(var i=0;i<b.children.length;i++) b.children[i].style.gridRowEnd='';
  }
  function layout(){
    queued=false;
    for(var i=0;i<boards.length;i++) mq.matches?pack(boards[i]):clear(boards[i]);
  }
  function queue(){ if(!queued){ queued=true; requestAnimationFrame(layout); } }
  window.addEventListener('resize',queue);
  if(mq.addEventListener) mq.addEventListener('change',queue);
  var i,j;
  if(window.ResizeObserver){
    var ro=new ResizeObserver(queue);
    for(i=0;i<boards.length;i++) for(j=0;j<boards[i].children.length;j++) ro.observe(boards[i].children[j]);
  }
  if(window.MutationObserver){
    var mo=new MutationObserver(queue);
    for(i=0;i<boards.length;i++) mo.observe(boards[i],{attributes:true,attributeFilter:['hidden'],subtree:true});
  }
  layout();
})();

(function(){
  [].slice.call(document.querySelectorAll('.tc[data-href]')).forEach(function(c){ c.addEventListener('click',function(e){ if(e.target.closest('a,button')) return; location.href=c.getAttribute('data-href'); }); });
  /* Sunrise & Sunset card: the dials AND the rise/set times are baked at
     build time (static SVG, see homeDial/homeSunTimes), so there's nothing
     to draw here on load — the home card needs no JS for sun. */
  var t=new Date(); t=Date.UTC(t.getUTCFullYear(),t.getUTCMonth(),t.getUTCDate());
  [].slice.call(document.querySelectorAll('.cd-days[data-date]')).forEach(function(c){ var p=c.getAttribute('data-date').split('-'); var d=Date.UTC(+p[0],+p[1]-1,+p[2]); var n=Math.round((d-t)/86400000); c.textContent=n<=0?'today':n===1?'tomorrow':'in '+n+'d'; });
})();
