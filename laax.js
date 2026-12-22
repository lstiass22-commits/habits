/* Laax / Flims / Falera – Pistenplan als Schema + Routenplaner.
   Daten: offizielle Lift- und Pistenlisten (laax.com) und Stationshöhen aus dem LAAX-Pistenplan.
   Regeln: Lifte fahren nur bergauf, Pisten nur bergab (Richtung ist in den Daten fest). */
(function(){
'use strict';

/* ---------- Daten ---------- */
/* [id, Name, Höhe m, x (Schema, West→Ost), geschätzt?] */
var NODES=[
  ['falera','Falera (Talstation)',1220,0],
  ['curnius','Curnius',1644,1.2],
  ['muletg','Muletg Grond',1800,2.0,1],
  ['laax','Laax Murschetg (Talstation)',1100,2.4],
  ['alp_dado','Alp Dado',1948,3.0],
  ['larnags','Larnags',1160,3.7],
  ['treis_palas','Treis Palas',2121,4.2],
  ['crap_masegn','Crap Masegn',2477,4.7],
  ['crap_lift_tal','Crap Lift Tal',2126,5.3],
  ['lavadinas','Lavadinas',1904,5.8],
  ['fuorcla_sagogn','Fuorcla da Sagogn',2528,6.1],
  ['crap_lift_top','Crap Lift Berg',2227,6.3],
  ['fuorcla','Fuorcla',2118,6.9],
  ['crap_sogn_gion','Crap Sogn Gion',2252,7.6],
  ['sogn_martin','Sogn Martin',1950,7.4],
  ['crest_la_siala','Crest la Siala',2317,8.1],
  ['plaun','Plaun',1630,8.0],
  ['vorab','Vorab',2570,8.7],
  ['scansinas','Scansinas',1899,9.2],
  ['vorab_gletscher','Vorab Gletscher',3018,9.6],
  ['nagens','Nagens',2127,10.3],
  ['la_siala','La Siala',2810,10.8],
  ['flims','Flims Dorf (Talstation)',1100,11.0],
  ['mutta_rodunda','Mutta Rodunda',2420,11.9],
  ['flims_waldhaus','Flims Waldhaus',1130,12.3],
  ['grauberg','Grauberg',2228,13.0],
  ['startgels','Startgels / Punt Desch',1590,13.0],
  ['punt_gronda','Punt Gronda',1300,12.8,1],
  ['foppa','Foppa',1420,13.8],
  ['spalegna_base','Spalegna Tal',1334,14.7],
  ['spalegna_top','Spalegna Berg',1560,14.7],
  ['naraus','Naraus',1842,15.6]
];

/* Lifte (nur bergauf): [id, Name, von, nach, Typ, Länge m]; Typ pb=Pendelbahn, eub=Gondel, ksb=Sessel, sl=Schlepplift */
var LIFTS=[
  ['l_laax_csg','Laax – Crap Sogn Gion (Pendelbahn)','laax','crap_sogn_gion','pb',4156],
  ['l_csg_cm','Crap Sogn Gion – Crap Masegn (Pendelbahn)','crap_sogn_gion','crap_masegn','pb',2810],
  ['l_laax_larnags','Laax – Larnags (Gondel)','laax','larnags','eub',585],
  ['l_larnags_curnius','Larnags – Curnius (Gondel)','larnags','curnius','eub',1812],
  ['l_falera_curnius','Falera – Curnius (Sessel)','falera','curnius','ksb',1984],
  ['l_curnius_csg','Curnius – Crap Sogn Gion (Sessel)','curnius','crap_sogn_gion','ksb',2103],
  ['l_flims_plaun','Flims – Plaun (Arena Express 1)','flims','plaun','eub',3945],
  ['l_plaun_scansinas','Plaun – Scansinas (Arena Express 2)','plaun','scansinas','eub',818],
  ['l_scansinas_nagens','Scansinas – Nagens (Arena Express 3)','scansinas','nagens','eub',1068],
  ['l_plaun_csg','Plaun – Crap Sogn Gion (Sessel)','plaun','crap_sogn_gion','ksb',1780],
  ['l_flims_foppa','Flims – Foppa (FlemXpress)','flims','foppa','eub',1685],
  ['l_foppa_naraus','Foppa – Naraus (Sessel)','foppa','naraus','ksb',1580],
  ['l_spalegna','Spalegna (Schlepplift)','spalegna_base','spalegna_top','sl',1138],
  ['l_sm_siala','Sogn Martin – La Siala (Gondel)','sogn_martin','la_siala','eub',3366],
  ['l_alp_crest','Alp Dado – Crest la Siala (Sessel)','alp_dado','crest_la_siala','ksb',1576],
  ['l_scansinas_mr','Scansinas – Mutta Rodunda (Sessel)','scansinas','mutta_rodunda','ksb',2008],
  ['l_treis_cm','Treis Palas – Crap Masegn (Sessel)','treis_palas','crap_masegn','ksb',1448],
  ['l_fuorcla_cm','Fuorcla – Crap Masegn (Gondel)','fuorcla','crap_masegn','eub',1160],
  ['l_fuorcla_vorab','Fuorcla – Vorab (Gondel)','fuorcla','vorab','eub',2509],
  ['l_vorab_gl','Vorab Gletscher (Schlepplifte)','vorab','vorab_gletscher','sl',1985],
  ['l_lav_fs','Lavadinas – Fuorcla da Sagogn (Porsche-Sessel)','lavadinas','fuorcla_sagogn','ksb',2143],
  ['l_grauberg','Startgels – Grauberg (Pendelbahn)','startgels','grauberg','pb',2168],
  ['l_crap','Crap Lift (Schlepplift)','crap_lift_tal','crap_lift_top','sl',498]
];

/* Pisten (nur bergab): [id, Nummer, von, nach] – Varianten mit gleichem Start/Ziel sind zusammengefasst */
var PISTES=[
  ['p4_1','4.1','spalegna_top','spalegna_base'],
  ['p4_2','4.2','spalegna_top','foppa'],
  ['p4_3','4.3–4.5','foppa','spalegna_base'],
  ['p4_6','4.6','foppa','flims'],
  ['p71','71','naraus','foppa'],
  ['p18','18 Stretg','plaun','flims'],
  ['p6','6','punt_gronda','flims_waldhaus'],
  ['p10_4','10.4','grauberg','startgels'],
  ['p10_6','10.6','startgels','punt_gronda'],
  ['p10_7','10.7–10.8','punt_gronda','flims'],
  ['p10_1','10.1–10.3','la_siala','grauberg'],
  ['p81','81','la_siala','grauberg'],
  ['p76','76','la_siala','sogn_martin'],
  ['p12_1','12.1','la_siala','mutta_rodunda'],
  ['p12_2','12.2','mutta_rodunda','grauberg'],
  ['p14','14','mutta_rodunda','grauberg'],
  ['p12_3','12.3–12.5/15','grauberg','nagens'],
  ['p12_8','12.7–12.9','nagens','scansinas'],
  ['p13','13/16/73','mutta_rodunda','scansinas'],
  ['p22','22','vorab','nagens'],
  ['p23','23','mutta_rodunda','sogn_martin'],
  ['p25','25','nagens','sogn_martin'],
  ['p27','26/27','la_siala','fuorcla'],
  ['p28','28','la_siala','vorab'],
  ['p29','29','vorab','scansinas'],
  ['p30','30/34','vorab','sogn_martin'],
  ['p31','31/77','vorab','fuorcla'],
  ['p33','33','vorab_gletscher','vorab'],
  ['p35','35','vorab','lavadinas'],
  ['p36','36','fuorcla_sagogn','fuorcla'],
  ['p38','38.1–38.6','fuorcla_sagogn','sogn_martin'],
  ['p38_7','38.7–38.8','sogn_martin','plaun'],
  ['p86','86','fuorcla_sagogn','lavadinas'],
  ['p40','40','crap_masegn','plaun'],
  ['p41','41','crap_masegn','fuorcla'],
  ['p44','44','crap_masegn','lavadinas'],
  ['p45_1','45.1/85','crap_masegn','treis_palas'],
  ['p84','84','crap_masegn','falera'],
  ['p45_2','45.2','treis_palas','alp_dado'],
  ['p42','42/82','crest_la_siala','plaun'],
  ['p43','43','crest_la_siala','fuorcla'],
  ['p49','49','crest_la_siala','crap_sogn_gion'],
  ['p51','51/55','crest_la_siala','alp_dado'],
  ['p52_1','52.1','crap_sogn_gion','crap_lift_top'],
  ['p52_2','52.2','crap_lift_top','crap_lift_tal'],
  ['p52_3','52.3–52.4','crap_lift_tal','alp_dado'],
  ['p52_5','52.5','alp_dado','curnius'],
  ['p53','53 Talabfahrt','curnius','falera'],
  ['p64_1','64.1','crap_sogn_gion','muletg'],
  ['p64_2','64.2','muletg','curnius'],
  ['p64_5','64.5','curnius','laax'],
  ['p65','65 Talabfahrt','muletg','laax'],
  ['p66','66/83','crap_sogn_gion','plaun']
];

/* Skibus zwischen den Talstationen (in beide Richtungen): [von, nach, Minuten] */
var BUS=[['laax','flims',12],['laax','falera',8],['flims','flims_waldhaus',6]];

var SPEED={pb:8,eub:6,ksb:5,sl:3}, WAIT={pb:3.5,eub:2,ksb:1.5,sl:1};
var KY=0.62, KX=122;
var MAJOR={laax:1,flims:1,falera:1,crap_sogn_gion:1,crap_masegn:1,vorab:1,vorab_gletscher:1,la_siala:1,plaun:1,nagens:1,foppa:1,curnius:1,mutta_rodunda:1,sogn_martin:1,scansinas:1,fuorcla:1};

/* ---------- Graph ---------- */
var NODE={},EDGES=[],EB={};
NODES.forEach(function(n){NODE[n[0]]={id:n[0],name:n[1],elev:n[2],x:n[3]*KX+40,y:(3060-n[2])*KY+30,est:!!n[4]};NODE[n[0]].x0=NODE[n[0]].x;NODE[n[0]].y0=NODE[n[0]].y;});
/* Lage der Stationen im Panorama-Bild (Pixel im 1200x788-Bild, abgeglichen mit der LAAX-App-Ansicht) */
var PANO={"falera":[281,612],"curnius":[433,538],"muletg":[520,514],"laax":[600,605],"alp_dado":[252,470],"larnags":[591,583],"treis_palas":[261,402],"crap_masegn":[258,345],"crap_lift_tal":[348,439],"crap_lift_top":[378,427],"lavadinas":[153,382],"fuorcla_sagogn":[282,287],"fuorcla":[390,354],"crap_sogn_gion":[423,426],"sogn_martin":[508,372],"crest_la_siala":[353,389],"plaun":[569,456],"vorab":[469,288],"scansinas":[595,412],"vorab_gletscher":[318,238],"nagens":[709,366],"la_siala":[604,249],"flims":[806,576],"mutta_rodunda":[640,304],"flims_waldhaus":[713,613],"grauberg":[760,361],"startgels":[759,447],"punt_gronda":[720,586],"foppa":[792,503],"spalegna_base":[775,550],"spalegna_top":[744,520],"naraus":[838,486]};
var PK=2;
Object.keys(PANO).forEach(function(i){if(NODE[i]){NODE[i].px=PANO[i][0]*PK;NODE[i].py=PANO[i][1]*PK;}});
function usePano(){return !!(BG&&S.bgOn);}
function applyLayout(){
  var pn=usePano();
  Object.keys(NODE).forEach(function(i){var n=NODE[i],q=pn?(S.pos[i]||[n.px,n.py]):[n.x0,n.y0];n.x=q[0];n.y=q[1];});
}
function pushE(e){EDGES.push(e);EB[e.id]=e;}
LIFTS.forEach(function(l){
  pushE({id:l[0],kind:'lift',name:l[1],from:l[2],to:l[3],type:l[4],len:l[5],cost:l[5]/SPEED[l[4]]/60+WAIT[l[4]]});
});
PISTES.forEach(function(p){
  var a=NODE[p[2]],b=NODE[p[3]],drop=a.elev-b.elev;
  pushE({id:p[0],kind:'piste',name:'Piste '+p[1],num:p[1],from:p[2],to:p[3],drop:drop,cost:Math.max(1.5,drop/55)});
});
BUS.forEach(function(b){
  pushE({id:'b_'+b[0]+'_'+b[1],kind:'bus',name:'Skibus',from:b[0],to:b[1],cost:b[2]});
  pushE({id:'b_'+b[1]+'_'+b[0],kind:'bus',name:'Skibus',from:b[1],to:b[0],cost:b[2]});
});

/* Dijkstra von einem Knoten; opt.bus=false schließt den Skibus aus */
function dijkstra(src,opt){
  var dist={},prev={},done={},ids=Object.keys(NODE),i;
  ids.forEach(function(k){dist[k]=Infinity;});
  dist[src]=0;
  for(;;){
    var u=null,best=Infinity;
    for(i=0;i<ids.length;i++){var k=ids[i];if(!done[k]&&dist[k]<best){best=dist[k];u=k;}}
    if(u===null)break;
    done[u]=1;
    for(i=0;i<EDGES.length;i++){
      var e=EDGES[i];
      if(e.from!==u)continue;
      if(e.kind==='bus'&&opt&&opt.bus===false)continue;
      var nd=dist[u]+e.cost;
      if(nd<dist[e.to]){dist[e.to]=nd;prev[e.to]=e;}
    }
  }
  return {dist:dist,prev:prev};
}
function pathEdges(d,src,dst){
  var out=[],cur=dst,g=0;
  while(cur!==src&&g++<200){var e=d.prev[cur];if(!e)return null;out.unshift(e);cur=e.from;}
  return out;
}

/* Wegpunkte: {t:'e',id} = diese Piste fahren, {t:'n',id} = diesen Ort erreichen */
function startOf(w){return w.t==='e'?EB[w.id].from:w.id;}
function endOf(w){return w.t==='e'?EB[w.id].to:w.id;}
function plan(loc,wps,opt){
  var steps=[],total=0,cur=loc,ok=true,fail=null,cache={};
  function D(s){return cache[s]||(cache[s]=dijkstra(s,opt));}
  wps.forEach(function(w){
    if(!ok)return;
    var st=startOf(w),p=pathEdges(D(cur),cur,st);
    if(p===null){ok=false;fail={from:cur,to:st,w:w};return;}
    p.forEach(function(e){steps.push({e:e,mark:false});total+=e.cost;});
    if(w.t==='e'){var pe=EB[w.id];steps.push({e:pe,mark:true});total+=pe.cost;cur=pe.to;}
    else cur=st;
  });
  return {ok:ok,steps:steps,total:total,fail:fail,end:cur};
}
function optimize(loc,wps,opt){
  if(wps.length<2||wps.length>7)return wps;
  var cache={};
  function D(s){return cache[s]||(cache[s]=dijkstra(s,opt));}
  var best=null,bestC=Infinity;
  function cost(order){
    var cur=loc,c=0;
    for(var i=0;i<order.length;i++){
      var w=order[i],d=D(cur),st=startOf(w);
      if(d.dist[st]===Infinity)return Infinity;
      c+=d.dist[st];
      if(w.t==='e'){c+=EB[w.id].cost;cur=EB[w.id].to;}else cur=st;
    }
    return c;
  }
  (function perm(a,k){
    if(k===a.length){var c=cost(a);if(c<bestC){bestC=c;best=a.slice();}return;}
    for(var i=k;i<a.length;i++){var t=a[k];a[k]=a[i];a[i]=t;perm(a,k+1);t=a[k];a[k]=a[i];a[i]=t;}
  })(wps.slice(),0);
  return best||wps;
}

/* ---------- UI ---------- */
var S={loc:null,wps:[],bus:true,pos:{},bgOn:true},sel=null,open=false,H=null,BG=null,AL=false;
var view={s:1,tx:0,ty:0},svg,gRoot,els={},pts={},gest={};
function esc(s){return String(s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function $(q){return document.querySelector(q);}
function fmtMin(m){m=Math.round(m);return m<60?m+' Min.':Math.floor(m/60)+' Std. '+(m%60?(m%60)+' Min.':'');}
function persist(){if(H&&H.save)H.save({loc:S.loc,wps:S.wps,bus:S.bus,pp:S.pos,bg:S.bgOn});}
/* Landschaftsbild (vom Nutzer geladen, bleibt nur auf dem Gerät in IndexedDB) */
function idb(mode,fn){return new Promise(function(res,rej){try{var q=indexedDB.open('laax-bg',1);q.onupgradeneeded=function(){q.result.createObjectStore('k');};q.onerror=function(){rej(q.error);};q.onsuccess=function(){var tx=q.result.transaction('k',mode),st=tx.objectStore('k'),r=fn(st);tx.oncomplete=function(){res(r&&r.result);};tx.onerror=function(){rej(tx.error);};};}catch(x){rej(x);}});}
function bgLoad(){return idb('readonly',function(st){return st.get('bg');}).then(function(v){BG=v&&v.url?v:null;}).catch(function(){BG=null;});}
function bgFile(f){
  return new Promise(function(res,rej){
    var u=URL.createObjectURL(f),im=new Image();
    im.onload=function(){var m=1800,k=Math.min(1,m/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);c.getContext('2d').drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);res({url:c.toDataURL('image/jpeg',.86),w:c.width,h:c.height});};
    im.onerror=function(){URL.revokeObjectURL(u);rej(new Error('img'));};im.src=u;
  });
}
function bgRect(){
  if(!BG)return null;
  var w=1200*PK;return {x:0,y:0,w:w,h:w*BG.h/BG.w};
}
function nodeName(id){return NODE[id].name;}
function wpName(w){return w.t==='e'?EB[w.id].name+' · '+nodeName(EB[w.id].from).replace(/ \(Talstation\)/,'')+' → '+nodeName(EB[w.id].to).replace(/ \(Talstation\)/,''):'Ziel: '+nodeName(w.id);}

var CSS='.lx{position:fixed;inset:0;z-index:80;background:#090d0f;display:flex;flex-direction:column;color:var(--text,#f3f7f9)}.lx[hidden]{display:none}'
+'.lxh{flex:none;display:flex;align-items:center;gap:10px;padding:calc(env(safe-area-inset-top,0px) + 10px) 14px 10px;border-bottom:1px solid var(--hair,rgba(255,255,255,.08))}'
+'.lxh h2{flex:1;margin:0;font:700 22px var(--font-display,inherit);letter-spacing:.03em;text-transform:uppercase}.lxh small{display:block;font:500 11.5px var(--font-body,inherit);color:var(--muted,#8aa1ad);text-transform:none;letter-spacing:0}'
+'.lxx{width:40px;height:40px;border-radius:50%;border:0;background:rgba(255,255,255,.08);color:inherit;display:grid;place-items:center;padding:0}'
+'.lxm{position:relative;flex:1 1 58%;min-height:220px;background:radial-gradient(120% 90% at 50% 0%,#1b2830,#0b1115)}'
+'.lxm svg{width:100%;height:100%;display:block;touch-action:none;-webkit-user-select:none;user-select:none}'
+'.lxc{position:absolute;right:10px;top:10px;display:grid;gap:8px}.lxc button{width:40px;height:40px;border-radius:12px;border:1px solid var(--hair,rgba(255,255,255,.1));background:rgba(9,13,15,.72);color:inherit;font:600 20px/1 var(--font-body,inherit);padding:0;display:grid;place-items:center;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}'
+'.lxl{position:absolute;left:10px;bottom:10px;display:flex;gap:12px;flex-wrap:wrap;font-size:10.5px;color:var(--muted,#8aa1ad);background:rgba(9,13,15,.68);padding:6px 10px;border-radius:10px}.lxl i{display:inline-block;width:16px;height:0;border-top:3px solid;vertical-align:middle;margin-right:5px}'
+'.lxp{flex:1 1 42%;min-height:0;overflow:auto;padding:12px 14px calc(env(safe-area-inset-bottom,0px) + 20px);display:grid;gap:12px;align-content:start;-webkit-overflow-scrolling:touch}'
+'.lxcard{background:linear-gradient(180deg,rgba(255,255,255,.07),rgba(255,255,255,.03));border:1px solid var(--hair,rgba(255,255,255,.08));border-radius:18px;padding:12px 14px;display:grid;gap:8px}'
+'.lxcard .label{font:700 10px var(--font-display,inherit);letter-spacing:.14em;text-transform:uppercase;color:var(--muted,#8aa1ad)}'
+'.lxloc{display:flex;align-items:center;gap:10px}.lxloc select{flex:1;min-width:0;height:44px;border-radius:12px;border:1px solid var(--hair,rgba(255,255,255,.1));background:rgba(0,0,0,.3);color:inherit;font:500 15px var(--font-body,inherit);padding:0 10px}'
+'.lxsel b{font-size:16px}.lxsel .m{font-size:12.5px;color:var(--muted,#8aa1ad)}'
+'.lxb{display:flex;gap:8px;flex-wrap:wrap}.lxb button{height:40px;padding:0 14px;border-radius:999px;border:1px solid var(--hair,rgba(255,255,255,.14));background:rgba(255,255,255,.07);color:inherit;font:600 13.5px var(--font-body,inherit)}.lxb button.pri{background:var(--teal,#00f19f);border-color:transparent;color:#03150e}'
+'.lxchips{display:grid;gap:6px}.lxchip{display:flex;align-items:center;gap:8px;font-size:13.5px;padding:6px 6px 6px 10px;border-radius:12px;background:rgba(0,241,159,.09)}.lxchip span{flex:1;min-width:0;overflow-wrap:anywhere}.lxchip b{font:700 12px var(--font-display,inherit);color:var(--teal,#00f19f)}.lxchip button{flex:none;width:30px;height:30px;border:0;border-radius:50%;background:none;color:var(--muted,#8aa1ad);font-size:18px;padding:0}'
+'.lxst{list-style:none;padding:0;display:grid;gap:0}.lxst li{display:flex;gap:10px;align-items:flex-start;padding:9px 0;border-top:1px solid var(--hair,rgba(255,255,255,.07));font-size:14px}.lxst li:first-child{border-top:0}'
+'.lxst .ic{flex:none;width:26px;height:26px;border-radius:50%;display:grid;place-items:center;font-size:14px;font-weight:700}.lxst .up{background:rgba(255,222,0,.16);color:#ffde00}.lxst .dn{background:rgba(111,183,233,.18);color:#8fd0ff}.lxst .bs{background:rgba(255,255,255,.1)}.lxst .mk .ic{background:var(--teal,#00f19f);color:#03150e}'
+'.lxst .t{flex:1;min-width:0}.lxst .t small{display:block;color:var(--muted,#8aa1ad);font-size:12px;margin-top:1px}'
+'.lxtot{font:700 15px var(--font-display,inherit);letter-spacing:.02em}.lxwarn{font-size:13px;color:#ffb37a;line-height:1.4}.lxnote{font-size:11.5px;color:var(--faint,#5c717c);line-height:1.45}'
+'.lxfl{display:inline-flex;align-items:center;height:40px;padding:0 14px;border-radius:999px;border:1px solid var(--hair,rgba(255,255,255,.14));background:rgba(255,255,255,.07);font:600 13.5px var(--font-body,inherit)}.lxal .lxm{box-shadow:inset 0 0 0 3px #ff9f43}'
+'.lxsw{display:flex;align-items:center;gap:10px;font-size:13.5px}.lxsw input{width:20px;height:20px;accent-color:#00f19f}';

function build(){
  if($('#lx'))return;
  var st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);
  var d=document.createElement('div');d.id='lx';d.className='lx';d.hidden=true;d.setAttribute('role','dialog');d.setAttribute('aria-label','Pistenplan Laax');
  d.innerHTML='<div class="lxh"><h2>Laax Pistenplan<small>Schema · Lifte nur bergauf, Pisten nur bergab</small></h2><button type="button" class="lxx" data-lxclose aria-label="Schließen"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>'
   +'<div class="lxm" id="lxm"><svg id="lxsvg" xmlns="http://www.w3.org/2000/svg"><g id="lxg"></g></svg>'
   +'<div class="lxc"><button type="button" data-lxz="1" aria-label="Vergrößern">+</button><button type="button" data-lxz="-1" aria-label="Verkleinern">−</button><button type="button" data-lxfit aria-label="Alles zeigen">⌂</button></div>'
   +'<div class="lxl"><span><i style="border-color:#ffde00;border-top-style:dashed"></i>Lift ↑</span><span><i style="border-color:#6fb7e9"></i>Piste ↓</span><span><i style="border-color:#00f19f"></i>Deine Wahl</span></div></div>'
   +'<div class="lxp" id="lxp"></div>';
  document.body.appendChild(d);
  svg=$('#lxsvg');gRoot=$('#lxg');
  drawMap();bind();
}

/* Kartenobjekte einmal zeichnen */
function drawMap(){
  var ns='http://www.w3.org/2000/svg',h='';
  var groups={};
  EDGES.forEach(function(e){if(e.kind==='bus')return;var k=[e.from,e.to].sort().join('|');(groups[k]=groups[k]||[]).push(e);});
  var lines='',marks='',hits='';
  Object.keys(groups).forEach(function(k){
    var g=groups[k];
    g.forEach(function(e,i){
      var a=NODE[e.from],b=NODE[e.to],off=(i-(g.length-1)/2)*(usePano()?40:26);
      var dx=b.x-a.x,dy=b.y-a.y,len=Math.sqrt(dx*dx+dy*dy)||1,nx=-dy/len,ny=dx/len;
      var cx=(a.x+b.x)/2+nx*off,cy=(a.y+b.y)/2+ny*off;
      var d='M'+a.x.toFixed(1)+' '+a.y.toFixed(1)+' Q'+cx.toFixed(1)+' '+cy.toFixed(1)+' '+b.x.toFixed(1)+' '+b.y.toFixed(1);
      /* Mittelpunkt der Kurve (t=.5) und Richtung */
      var mx=.25*a.x+.5*cx+.25*b.x,my=.25*a.y+.5*cy+.25*b.y,tx=b.x-a.x,ty=b.y-a.y;
      var ang=Math.atan2(ty,tx)*180/Math.PI;
      e._d=d;e._m=[mx,my,ang];e._pts=[];for(var q=0;q<=12;q++){var u=q/12,w1=(1-u)*(1-u),w2=2*u*(1-u),w3=u*u;e._pts.push([w1*a.x+w2*cx+w3*b.x,w1*a.y+w2*cy+w3*b.y]);}
      lines+='<path class="lxe '+e.kind+'" data-e="'+e.id+'" d="'+d+'" fill="none" vector-effect="non-scaling-stroke"/>';
      hits+='<path class="lxh2" data-lxe="'+e.id+'" d="'+d+'" fill="none" stroke="transparent" stroke-width="18" vector-effect="non-scaling-stroke"/>';
      var lab=e.kind==='piste'?e.num.split(/[–\/ ]/)[0]:'';
      marks+='<g class="lxmk" data-mk="'+e.id+'"><path d="M-5 -4.5L5 0L-5 4.5z" transform="rotate('+ang.toFixed(1)+')" class="lxar '+e.kind+'"/>'+(lab?'<text y="-8" text-anchor="middle" class="lxel">'+esc(lab)+'</text>':'')+'</g>';
    });
  });
  var nodes='';
  NODES.forEach(function(n){
    var o=NODE[n[0]];
    nodes+='<g class="lxn" data-n="'+o.id+'"><circle r="7" class="lxc0"/><text x="11" y="4" class="lxnt" data-mj="'+(MAJOR[o.id]?1:0)+'">'+esc(o.name.replace(' (Talstation)',''))+'<tspan class="lxne" dx="4">'+o.elev+(o.est?'*':'')+'</tspan></text><circle r="15" fill="transparent" data-lxn="'+o.id+'"/></g>';
  });
  var br=(BG&&S.bgOn)?bgRect():null,bgh=br?'<image href="'+BG.url+'" x="'+br.x.toFixed(1)+'" y="'+br.y.toFixed(1)+'" width="'+br.w.toFixed(1)+'" height="'+br.h.toFixed(1)+'" preserveAspectRatio="none" class="lxbg"/>':'';
  gRoot.innerHTML='<style>.lxe{stroke-linecap:round}.lxe.piste{stroke:#6fb7e9;stroke-width:2.4;opacity:.8}.lxe.lift{stroke:#ffde00;stroke-width:2.2;stroke-dasharray:7 5;opacity:.9}'
    +'.lxe.mk{stroke:#00f19f!important;stroke-width:5!important;opacity:1!important;stroke-dasharray:none!important}.lxe.rt{stroke:#fff!important;stroke-width:6!important;opacity:.95!important}.lxe.sl{filter:drop-shadow(0 0 3px #fff)}'
    +'.lxar.piste{fill:#6fb7e9}.lxar.lift{fill:#ffde00}.lxel{font:600 10px system-ui,sans-serif;fill:#cfe6f5;paint-order:stroke;stroke:#0b1115;stroke-width:3px}'
    +'.lxc0{fill:#0b1115;stroke:#cfd9de;stroke-width:2}.lxn.loc .lxc0{fill:#ff4d6d;stroke:#fff}.lxn.dst .lxc0{fill:#00f19f;stroke:#fff}.lxn.sl .lxc0{stroke:#00f19f;stroke-width:3}.lxbg{filter:brightness(.8) saturate(.95)}.lxal .lxc0{fill:#ff9f43}'
    +'.lxnt{font:600 11px system-ui,sans-serif;fill:#f3f7f9;paint-order:stroke;stroke:#0b1115;stroke-width:3.5px}.lxne{font-weight:500;fill:#8aa1ad}</style>'
    +''+bgh+'<g id="lxlines">'+lines+'</g><g id="lxmarks">'+marks+'</g><g id="lxhits">'+hits+'</g><g id="lxnodes">'+nodes+'</g>';
  /* Elemente merken */
  EDGES.forEach(function(e){els[e.id]=gRoot.querySelector('.lxe[data-e="'+e.id+'"]');});
  gRoot.querySelectorAll('.lxmk').forEach(function(g){var e=EB[g.dataset.mk];g._e=e;});
  gRoot.querySelectorAll('.lxn').forEach(function(g){pts[g.dataset.n]=g;});
}

function redraw(){drawMap();paint(true);}
function hitTest(px,py){
  var best=null,bd=15,i,k;
  Object.keys(NODE).forEach(function(id){var n=NODE[id],d=Math.hypot(n.x*view.s+view.tx-px,n.y*view.s+view.ty-py);if(d<bd){bd=d;best={k:'n',id:id};}});
  if(best)return best;
  bd=13;
  EDGES.forEach(function(e){
    if(!e._pts)return;
    for(i=0;i<e._pts.length-1;i++){
      var a=e._pts[i],b=e._pts[i+1],ax=a[0]*view.s+view.tx,ay=a[1]*view.s+view.ty,bx=b[0]*view.s+view.tx,by=b[1]*view.s+view.ty;
      var dx=bx-ax,dy=by-ay,l2=dx*dx+dy*dy,t=l2?Math.max(0,Math.min(1,((px-ax)*dx+(py-ay)*dy)/l2)):0;
      var d=Math.hypot(ax+t*dx-px,ay+t*dy-py);
      if(d<bd){bd=d;best={k:'e',id:e.id};}
    }
  });
  return best;
}
function applyView(){
  var s=view.s;
  gRoot.setAttribute('transform','translate('+view.tx.toFixed(2)+','+view.ty.toFixed(2)+') scale('+s.toFixed(4)+')');
  var k=1/s;
  gRoot.querySelectorAll('.lxmk').forEach(function(g){var m=g._e._m;g.setAttribute('transform','translate('+m[0].toFixed(1)+','+m[1].toFixed(1)+') scale('+k.toFixed(4)+')');g.style.display=(s<.42&&g._e.kind==='piste')?'none':'';});
  Object.keys(pts).forEach(function(id){var n=NODE[id],g=pts[id];g.setAttribute('transform','translate('+n.x.toFixed(1)+','+n.y.toFixed(1)+') scale('+k.toFixed(4)+')');var t=g.querySelector('text');if(t)t.style.display=(MAJOR[id]||s>=.5||(sel&&sel.k==='n'&&sel.id===id)||S.loc===id)?'':'none';});
}
function fit(){
  var r=svg.getBoundingClientRect(),minx=1e9,maxx=-1e9,miny=1e9,maxy=-1e9;
  Object.keys(NODE).forEach(function(i){var n=NODE[i];minx=Math.min(minx,n.x);maxx=Math.max(maxx,n.x);miny=Math.min(miny,n.y);maxy=Math.max(maxy,n.y);});
  var w=maxx-minx+320,h=maxy-miny+120,s=Math.min((r.width||360)/w,(r.height||300)/h);
  view.s=s;view.tx=(r.width-w*s)/2-(minx-30)*s;view.ty=(r.height-h*s)/2-(miny-40)*s;
  applyView();
}
function zoomAt(f,cx,cy){
  var ns=Math.max(.18,Math.min(5,view.s*f)),r=ns/view.s;
  view.tx=cx-(cx-view.tx)*r;view.ty=cy-(cy-view.ty)*r;view.s=ns;applyView();
}
function bind(){
  var root=$('#lx');
  root.addEventListener('click',function(e){
    var t=e.target.closest('[data-lxclose],[data-lxz],[data-lxfit],[data-lxset],[data-lxadd],[data-lxdel],[data-lxopt],[data-lxclr],[data-lxsel],[data-lxbus],[data-lxalign],[data-lxreset],[data-lxbgclr]');
    if(!t)return;
    if(t.hasAttribute('data-lxclose'))return close();
    if(t.dataset.lxz){var r=svg.getBoundingClientRect();return zoomAt(t.dataset.lxz==='1'?1.5:1/1.5,r.width/2,r.height/2);}
    if(t.hasAttribute('data-lxfit'))return fit();
    if(t.dataset.lxset){S.loc=t.dataset.lxset;persist();paint();return;}
    if(t.dataset.lxadd){var a=t.dataset.lxadd.split(':');S.wps.push({t:a[0],id:a[1]});persist();paint();return;}
    if(t.dataset.lxdel){S.wps.splice(parseInt(t.dataset.lxdel,10),1);persist();paint();return;}
    if(t.hasAttribute('data-lxopt')){S.wps=optimize(S.loc,S.wps,{bus:S.bus});persist();paint();return;}
    if(t.hasAttribute('data-lxclr')){S.wps=[];persist();paint();return;}
    if(t.hasAttribute('data-lxalign')){AL=!AL;paint();return;}
    if(t.hasAttribute('data-lxreset')){S.pos={};applyLayout();persist();redraw();paint();return;}
    if(t.hasAttribute('data-lxbgclr')){BG=null;AL=false;applyLayout();idb('readwrite',function(st){return st.delete('bg');}).catch(function(){});redraw();paint();fit();return;}
  });
  root.addEventListener('change',function(e){
    if(e.target.id==='lxloc'){S.loc=e.target.value;persist();paint();}
    if(e.target.id==='lxbus'){S.bus=e.target.checked;persist();paint();}
    if(e.target.id==='lxbgon'){S.bgOn=e.target.checked;if(!S.bgOn)AL=false;applyLayout();persist();redraw();paint();fit();}
    if(e.target.id==='lxfile'&&e.target.files&&e.target.files[0]){
      bgFile(e.target.files[0]).then(function(b){BG=b;S.bgOn=true;applyLayout();persist();return idb('readwrite',function(st){return st.put(b,'bg');}).catch(function(){});}).then(function(){redraw();paint();fit();}).catch(function(){});
      e.target.value='';
    }
  });
  /* Karte: Ziehen, Pinch, Mausrad, Tippen */
  svg.addEventListener('wheel',function(e){e.preventDefault();var r=svg.getBoundingClientRect();zoomAt(e.deltaY<0?1.18:1/1.18,e.clientX-r.left,e.clientY-r.top);},{passive:false});
  svg.addEventListener('pointerdown',function(e){
    try{svg.setPointerCapture(e.pointerId);}catch(x){}
    gest[e.pointerId]={x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,t:Date.now()};
    if(AL&&!gest.n){var rr=svg.getBoundingClientRect(),hh=hitTest(e.clientX-rr.left,e.clientY-rr.top);if(hh&&hh.k==='n'){gest.drag=hh.id;gest.dpid=e.pointerId;}}
    gest.n=(gest.n||0)+1;gest.moved=false;if(gest.n>1)gest.multi=true;
  });
  svg.addEventListener('pointermove',function(e){
    var p=gest[e.pointerId];if(!p)return;
    if(gest.drag&&gest.dpid===e.pointerId){
      var rr=svg.getBoundingClientRect(),n=NODE[gest.drag];
      if(Math.abs(e.clientX-p.x0)+Math.abs(e.clientY-p.y0)>6)gest.moved=true;
      if(gest.moved){n.x=(e.clientX-rr.left-view.tx)/view.s;n.y=(e.clientY-rr.top-view.ty)/view.s;redraw();}
      return;
    }
    var ids=Object.keys(gest).filter(function(k){return k!=='n'&&k!=='moved'&&k!=='multi'&&k!=='drag'&&k!=='dpid';});
    if(ids.length>=2){
      var a=gest[ids[0]],b=gest[ids[1]],od=Math.hypot(a.x-b.x,a.y-b.y),omx=(a.x+b.x)/2,omy=(a.y+b.y)/2;
      p.x=e.clientX;p.y=e.clientY;
      var nd=Math.hypot(a.x-b.x,a.y-b.y),nmx=(a.x+b.x)/2,nmy=(a.y+b.y)/2,r=svg.getBoundingClientRect();
      view.tx+=nmx-omx;view.ty+=nmy-omy;
      if(od>0)zoomAt(nd/od,nmx-r.left,nmy-r.top);else applyView();
      gest.moved=true;return;
    }
    var dx=e.clientX-p.x,dy=e.clientY-p.y;
    if(Math.abs(e.clientX-p.x0)+Math.abs(e.clientY-p.y0)>8)gest.moved=true;
    p.x=e.clientX;p.y=e.clientY;
    if(gest.moved){view.tx+=dx;view.ty+=dy;applyView();}
  });
  function up(e){
    var p=gest[e.pointerId];if(!p)return;
    delete gest[e.pointerId];gest.n=Math.max(0,(gest.n||1)-1);
    if(gest.drag&&gest.dpid===e.pointerId){var dn=NODE[gest.drag];if(gest.moved){S.pos[gest.drag]=[Math.round(dn.x),Math.round(dn.y)];persist();}else{sel={k:'n',id:gest.drag};paint();}gest.drag=null;if(gest.n===0){gest.multi=false;gest.moved=false;}return;}
    if(e.type==='pointerup'&&!gest.moved&&!gest.multi&&Date.now()-p.t<600){
      var r=svg.getBoundingClientRect();
      sel=hitTest(e.clientX-r.left,e.clientY-r.top);
      paint();
    }
    if(gest.n===0){gest.multi=false;gest.moved=false;}
  }
  svg.addEventListener('pointerup',up);svg.addEventListener('pointercancel',up);
}

/* Auswahl, Route und Panel zeichnen */
function paint(mapOnly){
  var lr=document.getElementById('lx');if(lr)lr.classList.toggle('lxal',AL);
  /* Markierungen auf der Karte */
  var res=plan(S.loc||'laax',S.wps,{bus:S.bus}),routeE={},markE={};
  if(S.loc&&res.ok)res.steps.forEach(function(s){routeE[s.e.id]=1;});
  S.wps.forEach(function(w){if(w.t==='e')markE[w.id]=1;});
  Object.keys(els).forEach(function(id){var c=els[id];if(!c)return;var e=EB[id];c.setAttribute('class','lxe '+e.kind+(markE[id]?' mk':routeE[id]?' rt':'')+(sel&&sel.k==='e'&&sel.id===id?' sl':''));});
  Object.keys(pts).forEach(function(id){
    var dst=S.wps.some(function(w){return w.t==='n'&&w.id===id;});
    pts[id].setAttribute('class','lxn'+(S.loc===id?' loc':dst?' dst':'')+(sel&&sel.k==='n'&&sel.id===id?' sl':''));
  });
  if(mapOnly){applyView();return;}
  var opts=Object.keys(NODE).sort(function(a,b){return NODE[a].name.localeCompare(NODE[b].name,'de');}).map(function(id){return '<option value="'+id+'"'+(S.loc===id?' selected':'')+'>'+esc(NODE[id].name)+' · '+NODE[id].elev+' m</option>';}).join('');
  var h='<div class="lxcard"><span class="label">Dein Standort</span><div class="lxloc"><select id="lxloc" aria-label="Standort">'+(S.loc?'':'<option value="" selected>Wo bist du?</option>')+opts+'</select></div></div>';
  /* Landschaftskarte */
  h+='<div class="lxcard"><span class="label">Landschaftskarte</span>';
  if(!BG)h+='<div class="lxnote">Lade ein Foto vom Panorama-Pistenplan als Hintergrund. Es bleibt nur auf deinem Gerät gespeichert.</div><div class="lxb"><label class="lxfl">Bild wählen<input type="file" id="lxfile" accept="image/*" hidden></label></div>';
  else{
    h+='<label class="lxsw"><input type="checkbox" id="lxbgon"'+(S.bgOn?' checked':'')+'>Hintergrundbild anzeigen</label>';
    h+='<div class="lxb"><button type="button" data-lxalign class="'+(AL?'pri':'')+'">'+(AL?'Fertig':'Orte ausrichten')+'</button>'+(Object.keys(S.pos).length?'<button type="button" data-lxreset>Orte zurücksetzen</button>':'')+'<label class="lxfl">Anderes Bild<input type="file" id="lxfile" accept="image/*" hidden></label><button type="button" data-lxbgclr>Bild entfernen</button></div>';
    if(AL)h+='<div class="lxnote">Ausrichten: Die Orte sind schon auf dem Bild platziert. Falls einer daneben liegt, ziehe ihn an die richtige Stelle. Die Pisten und Lifte folgen automatisch. Mit zwei Fingern zoomst du.</div>';
  }
  h+='</div>';
  /* Auswahl */
  if(sel){
    h+='<div class="lxcard lxsel">';
    if(sel.k==='n'){
      var n=NODE[sel.id];
      h+='<b>'+esc(n.name)+'</b><div class="m">'+n.elev+' m'+(n.est?' (ca.)':'')+'</div><div class="lxb"><button type="button" class="pri" data-lxset="'+n.id+'">Ich bin hier</button><button type="button" data-lxadd="n:'+n.id+'">Ziel hierhin</button></div>';
    }else{
      var e=EB[sel.id];
      h+='<b>'+esc(e.name)+'</b><div class="m">'+esc(nodeName(e.from))+' → '+esc(nodeName(e.to))+(e.kind==='lift'?' · '+(e.len/1000).toFixed(1).replace('.',',')+' km · nur bergauf':' · '+e.drop+' m bergab')+'</div>';
      if(e.kind==='piste')h+='<div class="lxb"><button type="button" class="pri" data-lxadd="e:'+e.id+'">Piste zur Route</button></div>';
      else h+='<div class="lxnote">Lifte sind nur Hilfsmittel: Die Route nutzt sie automatisch, wo sie nötig sind.</div>';
    }
    h+='</div>';
  }
  /* Route */
  h+='<div class="lxcard"><span class="label">Meine Route</span>';
  if(!S.wps.length)h+='<div class="lxnote">Tippe auf der Karte Pisten (blaue Linien) oder Orte an und füge sie hinzu. Dann rechne ich aus, wie du von deinem Standort dorthin kommst.</div>';
  else{
    h+='<div class="lxchips">'+S.wps.map(function(w,i){return '<div class="lxchip"><b>'+(i+1)+'</b><span>'+esc(wpName(w))+'</span><button type="button" data-lxdel="'+i+'" aria-label="Entfernen">×</button></div>';}).join('')+'</div>';
    h+='<div class="lxb">'+(S.wps.length>1?'<button type="button" data-lxopt>Reihenfolge optimieren</button>':'')+'<button type="button" data-lxclr>Alles löschen</button></div>';
  }
  h+='<label class="lxsw"><input type="checkbox" id="lxbus"'+(S.bus?' checked':'')+'>Skibus zwischen den Talstationen erlauben</label></div>';
  if(S.wps.length){
    h+='<div class="lxcard"><span class="label">So kommst du hin</span>';
    if(!S.loc)h+='<div class="lxwarn">Wähle oben deinen Standort.</div>';
    else if(!res.ok){
      var f=res.fail;
      h+='<div class="lxwarn">Von '+esc(nodeName(f.from))+' kommst du nicht zu „'+esc(nodeName(f.to))+'“. Pisten gehen nur bergab, Lifte nur bergauf. Wähle einen anderen Standort oder entferne den Punkt.</div>';
    }else{
      var up=0,dn=0,ms=0;
      res.steps.forEach(function(s){if(s.e.kind==='lift')up++;else if(s.e.kind==='piste')dn++;});
      h+='<div class="lxtot">ca. '+fmtMin(res.total)+' · '+up+' Lift'+(up===1?'':'e')+' · '+dn+' Piste'+(dn===1?'':'n')+'</div><ol class="lxst">';
      h+='<li><span class="ic bs">●</span><div class="t">Start: '+esc(nodeName(S.loc))+'<small>'+NODE[S.loc].elev+' m</small></div></li>';
      res.steps.forEach(function(s){
        var e=s.e,ic=e.kind==='lift'?'<span class="ic up">↑</span>':e.kind==='piste'?'<span class="ic dn">↓</span>':'<span class="ic bs">🚌</span>';
        var d=e.kind==='lift'?'Lift: '+e.name:e.kind==='piste'?(s.mark?'★ ':'')+e.name:'Skibus';
        h+='<li'+(s.mark?' class="mk"':'')+'>'+(s.mark?'<span class="ic">★</span>':ic)+'<div class="t">'+esc(d)+'<small>'+esc(nodeName(e.from).replace(' (Talstation)',''))+' → '+esc(nodeName(e.to).replace(' (Talstation)',''))+' · ca. '+fmtMin(e.cost)+'</small></div></li>';
      });
      h+='</ol>';
    }
    h+='</div>';
  }
  h+='<div class="lxnote">Schema aus den offiziellen Lift- und Pistenlisten von LAAX (nicht maßstabsgetreu). Pisten mit mehreren Varianten sind zusammengefasst. Zeiten sind grobe Schätzungen für gemütliches Tempo. Schwierigkeit, Öffnungen und Sperrungen bitte im offiziellen Pistenplan und in der LAAX-App prüfen. * = Höhe geschätzt.</div>';
  $('#lxp').innerHTML=h;
  applyView();
}

function openMap(){
  build();
  var r=$('#lx');r.hidden=false;open=true;document.body.style.overflow='hidden';
  paint();
  requestAnimationFrame(function(){fit();});
  bgLoad().then(function(){if(BG){applyLayout();redraw();paint();fit();}});
}
function close(){var r=$('#lx');if(r)r.hidden=true;open=false;document.body.style.overflow='';}

window.Laax={
  init:function(h){H=h;var o=(h&&h.load&&h.load())||{};S.loc=o.loc&&NODE[o.loc]?o.loc:null;S.wps=(o.wps||[]).filter(function(w){return w&&((w.t==='e'&&EB[w.id]&&EB[w.id].kind==='piste')||(w.t==='n'&&NODE[w.id]));});S.bus=o.bus!==false;S.bgOn=o.bg!==false;S.pos={};if(o.pp)Object.keys(o.pp).forEach(function(i){var q=o.pp[i];if(NODE[i]&&q&&isFinite(q[0])&&isFinite(q[1]))S.pos[i]=[q[0],q[1]];});applyLayout();},
  open:openMap,close:close,isOpen:function(){return open;},
  _data:{NODE:NODE,EDGES:EDGES,EB:EB,plan:plan,dijkstra:dijkstra,optimize:optimize},_view:function(){return view;}
};
})();
