/* Habit-Stand für Claude: schreibt status.json in den Branch "status" des Repos.
   Der Zugriffsschlüssel wird nur auf diesem Gerät gespeichert (localStorage) und steht nie im Code. */
(function(){
  var API='https://api.github.com/repos/lstiass22-commits/habits/contents/status.json',BRANCH='status';
  var K='habits-gh';                       /* {token, sha, sig, at, err} */
  var c=null,get=null,onChange=function(){},timer=0,busy=false,again=false;
  function read(){try{return JSON.parse(localStorage.getItem(K))||null;}catch(e){return null;}}
  function write(){try{if(c)localStorage.setItem(K,JSON.stringify(c));else localStorage.removeItem(K);}catch(e){}}
  function p2(n){return (n<10?'0':'')+n;}
  function iso(d){
    var o=-d.getTimezoneOffset(),a=Math.abs(o);
    return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate())+'T'+p2(d.getHours())+':'+p2(d.getMinutes())+':'+p2(d.getSeconds())+(o<0?'-':'+')+p2(Math.floor(a/60))+':'+p2(a%60);
  }
  function b64(s){var u=new TextEncoder().encode(s),r='';u.forEach(function(x){r+=String.fromCharCode(x);});return btoa(r);}
  function body(data){return JSON.stringify({updated:iso(new Date()),date:data.date,habits:data.habits},null,2)+'\n';}
  function fail(st){
    var m={401:'Schlüssel ungültig oder abgelaufen.',403:'Schlüssel darf nicht schreiben. Er braucht „Contents: Read and write“.',404:'Schlüssel hat keinen Zugriff auf das Repo „habits“.'}[st];
    var e=new Error(m||'GitHub antwortet mit Fehler '+st+'.');e.code=st;return e;
  }
  function head(tok){return {Authorization:'Bearer '+tok,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'};}
  function getSha(tok){
    return fetch(API+'?ref='+BRANCH+'&t='+Date.now(),{headers:head(tok),cache:'no-store'}).then(function(r){
      if(r.status===404)return null;if(!r.ok)throw fail(r.status);return r.json().then(function(j){return j.sha;});
    });
  }
  function put(tok,data,sha,last){
    var b={message:'Habit-Stand',branch:BRANCH,content:b64(body(data))};if(sha)b.sha=sha;
    return fetch(API,{method:'PUT',headers:Object.assign({'Content-Type':'application/json'},head(tok)),body:JSON.stringify(b),keepalive:true}).then(function(r){
      if(r.ok)return r.json().then(function(j){return j.content.sha;});
      /* Stand auf GitHub ist neuer: sha neu holen und einmal wiederholen */
      if((r.status===409||r.status===422)&&!last)return getSha(tok).then(function(s){return put(tok,data,s,true);});
      throw fail(r.status);
    });
  }
  function send(){
    clearTimeout(timer);timer=0;
    if(!c||!get)return Promise.resolve();
    if(busy){again=true;return Promise.resolve();}
    var data=get(),sig=JSON.stringify(data),me=c;
    if(sig===me.sig)return Promise.resolve();
    busy=true;
    return (me.sha?Promise.resolve(me.sha):getSha(me.token)).then(function(s){return put(me.token,data,s);}).then(function(s){
      me.sha=s;me.sig=sig;me.at=Date.now();me.err='';
    },function(e){me.err=e.code?e.message:'Keine Verbindung. Wird später nachgeholt.';}).then(function(){
      busy=false;if(c===me){write();onChange();}
      if(again){again=false;check();}
    });
  }
  function check(){
    if(!c||!get)return;
    if(JSON.stringify(get())===c.sig){clearTimeout(timer);timer=0;return;}
    clearTimeout(timer);timer=setTimeout(send,3000);   /* mehrere Tipper zusammenfassen */
  }
  function connect(tok){
    tok=String(tok||'').trim();
    if(!tok)return Promise.reject(new Error('Bitte den Schlüssel einfügen.'));
    if(!/^[\x21-\x7e]+$/.test(tok))return Promise.reject(new Error('Schlüssel enthält ungültige Zeichen.'));
    var data=get();
    return getSha(tok).then(function(s){return put(tok,data,s);}).then(function(s){
      c={token:tok,sha:s,sig:JSON.stringify(data),at:Date.now(),err:''};write();onChange();
    },function(e){throw e.code?e:new Error('Keine Verbindung zu GitHub.');});
  }
  function disconnect(){   /* Datei leeren, dann Schlüssel vergessen */
    var me=c;c=null;clearTimeout(timer);timer=0;write();onChange();
    if(!me)return Promise.resolve(true);
    return getSha(me.token).then(function(s){return put(me.token,{date:null,habits:[]},s);}).then(function(){return true;},function(){return false;});
  }
  c=read();
  document.addEventListener('visibilitychange',function(){if(document.hidden){if(timer)send();}else check();});
  window.addEventListener('pagehide',function(){if(timer)send();});
  window.addEventListener('online',check);
  window.StatusSync={init:function(g,f){get=g;onChange=f;check();},check:check,connect:connect,disconnect:disconnect,info:function(){return c?{at:c.at,err:c.err}:null;}};
})();
