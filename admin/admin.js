/* Shared by both admin pages: the key, and telling apart the ways a request can
   fail. The old pages turned every failure into a zero, so a wrong key, a
   missing setting and a blocked address all looked like "no visitors". */
(function(){
  /* the owner's own visits stay out of the report */
  try{ localStorage.setItem("ac_notrack","1"); }catch(_){}
  /* this address reaches the same data without passing the domain's firewall */
  var DIRECT="https://merged-time-and-space.pages.dev";
  function key(){ try{ return localStorage.getItem("ac_adminkey")||""; }catch(_){ return ""; } }
  function setKey(k){ try{ k?localStorage.setItem("ac_adminkey",k):localStorage.removeItem("ac_adminkey"); }catch(_){} }
  var HELP={
    blocked:"<h2>Cloudflare is blocking this page’s data</h2><p>The site’s own security settings are answering <code>/api/</code> requests with a “Just a moment” check, which a page cannot pass. Visitors’ browsers may be stopped the same way, and then nothing gets counted.</p>"+
      (location.origin===DIRECT?"":"<p><a href='"+DIRECT+location.pathname+"'>Open this page at its direct address</a> to see your data now. You will need to enter the key once there.</p>")+
      "<p>To fix it for good:</p><ol><li>In Cloudflare, choose <b>timeandspace.science</b>, then <b>Security</b>, then <b>Security rules</b>.</li><li>Open the rule that mentions <code>/api</code>. If you are not sure which one, <b>Security</b> then <b>Analytics</b> or <b>Events</b> names the rule that acted.</li><li>Turn that rule off, or change it so it leaves out <code>/api/visit</code> and <code>/api/geo</code>.</li><li>Come back here and reload.</li></ol>",
    key:"<h2>That key was not accepted</h2><p>It has to match the <code>MOD_LOG_KEY</code> setting exactly, including capitals. In Cloudflare: <b>Workers &amp; Pages</b>, <b>merged-time-and-space</b>, <b>Settings</b>, <b>Variables and secrets</b>. A saved secret cannot be read back, so if it is lost, set a new one and redeploy.</p>",
    unset:"<h2>The site has no admin key yet</h2><p>In Cloudflare: <b>Workers &amp; Pages</b>, <b>merged-time-and-space</b>, <b>Settings</b>, <b>Variables and secrets</b>. Add a secret named <code>MOD_LOG_KEY</code> with any long password, then redeploy and enter it here.</p>",
    down:"<h2>The data could not be loaded</h2><p>Check your connection and try again. If it keeps happening, the site’s storage in Cloudflare may be disconnected or over its daily limit.</p>"
  };
  function get(url){
    return fetch(url,{headers:{"X-Admin-Key":key()}}).then(function(r){
      var type=r.headers.get("content-type")||"";
      if(type.indexOf("json")<0) throw r.status===403||r.headers.get("cf-mitigated")?"blocked":"down";
      if(r.status===401) throw "key";
      return r.json().then(function(d){
        if(r.status===501&&/MOD_LOG_KEY/.test(d.error||"")) throw "unset";
        if(!r.ok) throw "down";
        return d;
      });
    },function(){ throw "down"; });
  }
  /* wires the key form; load() runs with a key and returns a promise */
  function start(load){
    var form=document.getElementById("keyform"),box=document.getElementById("problem"),body=document.getElementById("body"),out=document.getElementById("signout");
    function run(){
      box.hidden=true;
      if(!key()){ form.hidden=false; body.hidden=true; out.hidden=true; return; }
      load().then(function(){ form.hidden=true; body.hidden=false; out.hidden=false; },function(e){
        if(!HELP[e]){ console.error(e); e="down"; }
        body.hidden=true; out.hidden=false; form.hidden=e!=="key"&&e!=="unset"; box.innerHTML=HELP[e]; box.hidden=false;
        if(e==="key") setKey("");
      });
    }
    form.addEventListener("submit",function(ev){ ev.preventDefault(); var i=document.getElementById("key"),k=i.value.trim(); if(!k) return; setKey(k); i.value=""; run(); });
    out.addEventListener("click",function(){ setKey(""); run(); });
    run();
    return run;
  }
  window.Admin={get:get,start:start,esc:function(s){ return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;"); }};
})();
