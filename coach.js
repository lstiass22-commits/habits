/* Coach: schätzt für jedes Ziel Dauer und passende Tageszeit und rechnet daraus Tipps und einen Tagesplan.
   Feste Regeln, läuft komplett auf dem Gerät. Keine KI, keine Daten verlassen die App.

   Aufgabe (kommt aus index.html):
   {id, kind:'habit'|'goal'|'todo', per:'d'|'w'|'m', name, target, rem, left, streak, optional, min, hist:[Minuten], year}
   rem = was noch fehlt, left = Tage bis Ende des Zeitraums (heute zählt mit), min = eigene Dauer, hist = Uhrzeiten, zu denen es sonst erledigt wurde */
(function(root){
  'use strict';
  var WD=['Montag','Dienstag','Mittwoch','Donnerstag','Freitag','Samstag','Sonntag'];
  /* ungefährer Sonnenuntergang in Deutschland je Monat, in Stunden */
  var SUN=[16.5,17.5,18.5,20.2,21,21.6,21.4,20.6,19.4,18.2,16.5,16];

  /* Reihenfolge = Vorrang. w = gute Zeiten, we = am Wochenende, hard = nur dann möglich, days = nur an diesen Wochentagen (0=Mo) */
  var CATS=[
    {id:'verzicht',re:/^(kein|keine|keinen|nicht|nie|weniger|ohne|maximal|max\.?|höchstens)\s|verzicht|handyfrei|bildschirmzeit|^handy|handy (weg|aus)/i,all:1,min:2,w:[[20,23.5]]},
    {id:'bett',re:/(ins|im) bett|schlafen gehen|früher schlafen|schlafenszeit|\bschlaf/i,min:10,w:[[21,23.5]],hard:[19,24],now:'Jetzt langsam runterfahren, Handy weg.'},
    {id:'frueh',re:/aufsteh|aufgestanden|früh raus|wecker/i,min:5,w:[[5.5,8.5]],hard:[4,11],now:'Direkt nach dem Wecker zählt es.'},
    {id:'schritte',re:/schritte/i,all:1,min:30,w:[[8,21]],now:'Ein Spaziergang von 30 Min. bringt etwa 3.000 Schritte.'},
    {id:'ski',re:/\bski(s|tag|tour|touren|kurs|fahren)?\b|snowboard|langlauf/i,min:240,w:[[9,11]],hard:[8.5,16.5],now:'Je früher du los bist, desto leerer sind die Pisten.'},
    {id:'lauf',re:/\blauf|lauf(en|training)\b|jogg|\brenn|marathon|intervall|\brad\s?(fahr|tour)|fahrrad|radfahr|spazier|wander/i,min:40,out:1,w:[[7,10],[15.5,19]],we:[[9,12],[14,18.5]],hard:[5.5,21.5],now:'Draußen ist jetzt eine gute Zeit dafür.'},
    {id:'schwimm',re:/schwimm/i,min:75,w:[[7,9],[15,20]],we:[[9,18]],hard:[7,21],now:'Plan Weg und Umziehen mit ein.'},
    {id:'kraft',re:/kraft|workout|training|trainier|liegest|kniebeug|klimmz|\bgym\b|plank|wall.?sit|bauch|hantel|sport/i,min:40,w:[[15,20]],we:[[10,13],[15,19]],hard:[6,22],now:'Jetzt ist eine gute Zeit zum Trainieren.'},
    {id:'dehnen',re:/dehn|stretch|yoga|mobility|faszien|blackroll/i,min:10,w:[[7,9],[19,22.5]],now:'Das geht gut nebenbei.'},
    {id:'atmen',re:/meditat|meditier|atem|atmen|achtsam/i,min:10,w:[[6,9],[20,23]],now:'Gerade ist eine ruhige Tageszeit dafür.'},
    {id:'tagebuch',re:/tagebuch|journal|dankbar|reflekt|rückblick/i,min:10,w:[[20,23.5]],now:'Abends ist der Tag noch frisch im Kopf.'},
    {id:'dusche',re:/dusch|eisbad/i,min:10,w:[[6,9],[17,20]],now:'Am besten direkt, bevor du lange überlegst.'},
    {id:'sauna',re:/sauna/i,min:120,w:[[16,20]],hard:[10,22],now:'Nimm dir danach nichts Anstrengendes mehr vor.'},
    {id:'kalender',re:/termin|\barzt|zahnarzt|fahrstunde|\bamt\b|behörde|bürgerbüro/i,min:60,w:[[9,16]],hard:[8,18],days:[0,1,2,3,4],now:'Jetzt sind Büros und Praxen offen.'},
    {id:'anruf',re:/anruf|telefon|zurückruf/i,min:10,w:[[10,13],[15,20]],hard:[9,21],now:'Um diese Zeit erreichst du die meisten.'},
    {id:'nachricht',re:/\bmails?\b|e-mail|nachricht|antworten|(an|mit)?schreiben an|\bmelden bei|bewerbung/i,min:15,w:[[9,20]],now:'Schreib es direkt fertig, dann ist es aus dem Kopf.'},
    {id:'einkauf',re:/einkauf|kaufen|besorg|abhol|abgeben|paket|\bpost\b|friseur|passfoto|apotheke|drogerie/i,min:40,w:[[10,18.5]],hard:[8.5,20],days:[0,1,2,3,4,5],now:'Die Läden sind jetzt offen.'},
    {id:'geld',re:/überweis|rechnung|steuer|konto|budget|sparen|\bgeld|finanz/i,min:10,w:[[9,20]],now:'Das ist am Handy schnell gemacht.'},
    {id:'musik',re:/gitarre|klavier|schlagzeug|instrument|singen|musik|\bdj\b/i,min:30,w:[[15,20]],we:[[11,20]],hard:[8,21.5],now:'Um diese Zeit störst du niemanden.'},
    {id:'projekt',re:/projekt|startup|business|programmier|\bapp\b|website|video|blog|schneiden|design/i,min:60,w:[[15,20]],we:[[10,13],[14,18]],now:'Nimm dir einen Block ohne Handy.'},
    {id:'lernen',re:/\blern|lernen|vokabel|hausaufg|klausur|referat|\babi|mathe|englisch|französisch|spanisch|deutsch|biologie|\bbio\b|physik|chemie|geschichte|philosophie|theorie|aufsatz|präsentation|karteikarten/i,min:45,w:[[15,18.5]],we:[[10,13],[15,18]],hard:[6,22],now:'Jetzt ist der Kopf meist noch wach genug dafür.'},
    {id:'lesen',re:/\bles(e|en)\b|gelesen|\bbuch|bücher|seiten|kapitel|roman|zeitung/i,min:20,w:[[19,23]],we:[[9,11],[19,23]],now:'Ein ruhiger Moment reicht, leg das Handy weg.'},
    {id:'planen',re:/\bplan|organisier|vorbereit|\bpack|wochenplan|to.?do/i,min:15,w:[[17,21.5]],now:'Kurz sortieren spart dir später Zeit.'},
    {id:'haushalt',re:/aufräum|putz|wäsche|saug|müll|spül|geschirr|zimmer|küche|\bbad\b|bett machen|bett bezieh/i,min:25,w:[[16,19.5]],we:[[10,13],[15,18]],hard:[8,21],now:'Musik an und einfach anfangen.'},
    {id:'kochen',re:/koch|\bback|meal|frühstück|mittagessen|abendessen|gesund ess|gemüse|obst/i,min:40,w:[[11.5,13],[17,19.5]],now:'Es ist gerade Essenszeit.'},
    {id:'sozial',re:/freund|familie|eltern|\boma\b|\bopa\b|treffen|besuch|mama|papa|bruder|schwester/i,min:90,w:[[16,21]],we:[[11,21]],now:'Schreib kurz, ob es heute passt.'},
    {id:'wasser',re:/wasser|trinken|glas|gläser/i,min:2,w:[[7,21]],now:'Ein Glas dauert keine Minute.'},
    {id:'sonst',re:/./,min:20,w:[[9,21]],now:'Dafür ist gerade Platz.'}
  ];

  function pad(n){return (n<10?'0':'')+n;}
  function clock(t){t=Math.round(t);return Math.floor(t/60)%24+(t%60?':'+pad(t%60):'')+'\u00a0Uhr';}
  function hm(t){t=Math.round(t);return pad(Math.floor(t/60)%24)+':'+pad(t%60);}
  function dur(n){n=Math.round(n);return n<60?n+'\u00a0Min.':Math.floor(n/60)+'\u00a0Std.'+(n%60?'\u00a0'+n%60:'');}
  function toMin(s,def){var m=/^(\d{1,2}):(\d{2})$/.exec(s||'');return m?+m[1]*60+ +m[2]:def;}
  function clamp(x,a,b){return Math.max(a,Math.min(b,x));}

  function catOf(name){
    var t=String(name||'').replace(/^nicht vergessen:?\s*/i,'');
    for(var i=0;i<CATS.length;i++)if(CATS[i].re.test(t))return CATS[i];
    return CATS[CATS.length-1];
  }
  /* „vor 23 Uhr“, „um 18:30 Uhr“, „ab 9 Uhr“ */
  function clockIn(name){
    var m=/\b(vor|bis|um|ab|gegen|nach)\s+(\d{1,2})(?:[:.](\d{2}))?\s*uhr/i.exec(name||'');
    if(!m||+m[2]>24)return null;
    return {how:m[1].toLowerCase(),t:+m[2]*60+(+m[3]||0)};
  }
  /* Dauer in Minuten: erst was im Text steht, dann Menge × Tempo, sonst der übliche Wert der Kategorie */
  function guess(name,own){
    if(own>0)return own;
    var s=String(name||'').toLowerCase(),c=catOf(name),m,n=function(x){return parseFloat(String(x).replace(/\.(?=\d{3}\b)/g,'').replace(',','.'));};
    if(/halbe stunde/.test(s))return 30;
    if(/(eine|1) ?stunde/.test(s))return 60;
    if((m=/(\d+(?:[.,]\d+)?)\s*(?:std|stunden|h\b)/.exec(s)))return clamp(Math.round(n(m[1])*60),5,600);
    if((m=/(\d+)\s*(?:min\b|min\.|minuten|minute)/.exec(s)))return clamp(+m[1],1,600);
    if(/\d+\s*(?:sek|sekunden)\b/.test(s))return 5;
    if((m=/(\d+(?:[.,]\d+)?)\s*(?:km|kilometer)/.exec(s))){
      var pace=/rad/.test(s)?3.2:/spazier|wander|gehen/.test(s)?13:/schwimm/.test(s)?28:6.2;
      return clamp(Math.round(n(m[1])*pace/5)*5+(/spazier/.test(s)?0:5),10,600);
    }
    if((m=/(\d[\d.]*)\s*schritte/.exec(s)))return clamp(Math.round(n(m[1])/110/5)*5,10,180);
    if((m=/(\d+)\s*seiten/.exec(s)))return clamp(Math.round(m[1]*1.8/5)*5,5,240);
    if((m=/(\d+)\s*(?:vokabeln|karteikarten|karten|wörter)/.exec(s)))return clamp(Math.round(m[1]*0.6/5)*5,5,120);
    if((m=/(\d+)\s*(?:liegest|kniebeug|klimmz|sit|burpee|wiederhol)/.exec(s)))return clamp(Math.round(m[1]/12/5)*5,5,60);
    if(/vokabel/.test(s))return 15;
    if(/spazier/.test(s))return 30;
    return c.min;
  }

  /* ---------- Tagesrahmen ---------- */
  function ctx(set,d,dayShift){
    var x=new Date(d);if(dayShift)x.setDate(x.getDate()+dayShift);
    var wd=(x.getDay()+6)%7,wake=toMin(set.wake,420),sleep=toMin(set.sleep,1350);
    if(sleep<=wake)sleep+=1440;
    var now=dayShift?wake:d.getHours()*60+d.getMinutes();
    if(!dayShift&&now<wake&&now+1440<=sleep)now+=1440;   /* nach Mitternacht, aber noch wach */
    var k=x.getFullYear()+'-'+pad(x.getMonth()+1)+'-'+pad(x.getDate()),b=set.busy||{},bz=null;
    if(b.on&&(b.days||[]).indexOf(wd)>-1&&!(set.off&&set.off[k])){
      var f=toMin(b.from,480),t=toMin(b.to,900);if(t>f)bz=[f,t];
    }
    return {now:now,wd:wd,we:wd>4,mon:x.getMonth(),wake:wake,sleep:sleep,busy:bz,key:k,label:b.label||'Schule'};
  }
  function lead(t){return t.cat.out||/^(kraft|schwimm|sauna)$/.test(t.cat.id)?60:25;}   /* Luft vor der Schule: Weg, nach Sport auch Duschen */
  function inBusy(c,a,b){return !!(c.busy&&a<c.busy[1]&&b>c.busy[0]);}

  function near(ws,t){
    var best=0;
    ws.forEach(function(w){var a=w[0]*60,b=w[1]*60,d=t<a?a-t:t>b?t-b:0;best=Math.max(best,1-d/150);});
    return Math.max(0,best);
  }
  function median(a){var s=a.slice().sort(function(x,y){return x-y;});return s[Math.floor(s.length/2)];}
  /* Wie gut passt Aufgabe t um Uhrzeit m? 0 = gar nicht, 1 = ideal */
  function fit(t,m,c){
    var cat=t.cat,e=t.est,ck=t.ck,w=c.we&&cat.we?cat.we:cat.w,hard=cat.hard;
    if(cat.days&&cat.days.indexOf(c.wd)<0)return 0;
    if(ck){
      if(ck.how==='vor'||ck.how==='bis'){w=[[(ck.t-120)/60,(ck.t-Math.min(e,60))/60]];hard=[0,ck.t/60];if(cat.id==='bett')w=[[(ck.t-45)/60,ck.t/60]];}
      else if(ck.how==='um'||ck.how==='gegen'){w=[[(ck.t-10)/60,(ck.t+20)/60]];}
      else{w=[[ck.t/60,ck.t/60+3]];hard=[ck.t/60,24];}
    }
    if(hard&&(m<hard[0]*60||m+(cat.id==='bett'?0:e)>hard[1]*60))return 0;
    var f=near(w,m);
    if(!ck&&t.med!==null)f=Math.max(f*0.8,near([[t.med/60-0.75,t.med/60+0.75]],m));
    if(cat.out&&m+e>SUN[c.mon]*60+20)f*=0.7;   /* draußen und schon dunkel */
    return f;
  }
  function prep(list){
    return list.map(function(x){
      var t={};Object.keys(x).forEach(function(k){t[k]=x[k];});
      t.cat=catOf(x.name);t.est=guess(x.name,x.min);t.ck=clockIn(x.name);
      /* Großes (ein ganzes Buch, ein Projekt) geht in Etappen statt an einem Stück */
      var big=/^(lesen|lernen|projekt|musik|planen|haushalt|nachricht|geld|sonst)$/.test(t.cat.id);
      t.part=big&&t.kind==='goal'&&t.per!=='d'&&(t.est>90||(t.per==='m'&&t.target===1&&/^(lesen|lernen|projekt|musik)$/.test(t.cat.id)));
      if(t.part)t.est=clamp(t.est,20,45);
      var h=(x.hist||[]).slice(-30);t.med=h.length>=4?median(h):null;
      t.spread=x.per==='d'&&x.rem>1&&t.est<=10;      /* über den Tag verteilt, z. B. Wasser */
      t.allday=!!t.cat.all||t.spread;
      return t;
    });
  }
  function press(t){return t.rem/Math.max(1,t.left);}
  function urgency(t,c){
    var p=press(t),day=clamp((c.now-c.wake)/(c.sleep-c.wake),0,1);
    if(t.kind==='todo')return 0.35;
    if(t.per==='d')return 0.5+0.5*day;
    if(t.per==='w')return Math.min(1,0.2+0.8*p);
    return Math.min(1,0.1+0.9*p);
  }
  function score(t,c){
    var f=fit(t,c.now,c);
    if(c.now+t.est>c.sleep&&t.cat.id!=='bett')f*=0.15;
    return {f:f,s:f*50+urgency(t,c)*35+(t.year?6:0)+Math.min(12,(t.streak||0))+(t.est<=10?4:0)-(t.optional?16:0)};
  }
  /* bester Start heute ab jetzt */
  function bestToday(t,c,from){
    var best=null;
    for(var m=Math.ceil((from||c.now)/15)*15;m+t.est<=c.sleep||(t.cat.id==='bett'&&m<=c.sleep);m+=15){
      if(inBusy(c,m,m+t.est+lead(t)))continue;
      var f=fit(t,m,c),v=f-(m-c.now)/1440*0.35;
      if(!best||v>best.v+0.001)best={t:m,f:f,v:v};
    }
    return best&&best.f>0.05?best:null;
  }
  /* nächster Tag, an dem es gut geht */
  function bestNext(t,set,d){
    for(var i=1;i<8;i++){
      var c=ctx(set,d,i),b=bestToday(t,c);
      if(b&&b.f>=0.75)return {i:i,t:b.t,day:i===1?'morgen':WD[c.wd]};
    }
    return null;
  }

  /* ---------- Sätze ---------- */
  function esc(s){return String(s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
  function B(t){return '<b>'+esc(t.name)+'</b>';}
  function pressText(t){
    if(t.kind==='habit')return t.streak>1?'Damit hältst du deine Serie von '+t.streak+' Tagen.':'';
    if(t.kind==='todo')return '';
    if(t.per==='w'){
      if(t.target>1){
        if(t.left===1&&t.rem>1)return 'Heute ist der letzte Tag der Woche, es fehlen noch '+t.rem+'. Eins davon ist besser als keins.';
        if(t.rem>t.left)return 'Bis Sonntag fehlen noch '+t.rem+', das wird knapp. Mach heute zwei.';
        if(t.rem===t.left)return t.left===1?'Heute ist der letzte Tag der Woche, es fehlt noch eins.':'Bis Sonntag fehlen noch '+t.rem+', also jeden Tag eins.';
        if(t.rem===t.target)return 'Diese Woche stehen '+t.rem+' an.';
        return 'Bis Sonntag '+(t.rem===1?'fehlt noch eins':'fehlen noch '+t.rem+' von '+t.target)+'.';
      }
      return t.left===1?'Heute ist der letzte Tag dieser Woche dafür.':'Die Woche hat noch '+t.left+' Tage.';
    }
    if(t.per==='m'){
      if(t.left===1)return 'Heute endet der Monat.';
      if(t.target>1)return 'Diesen Monat '+(t.rem===1?'fehlt noch eins':'fehlen noch '+t.rem+' von '+t.target)+'.';
      return t.left<=7?'Der Monat endet in '+t.left+' Tagen.':'';
    }
    return '';
  }
  function whyText(t,c){
    if(t.ck){var h=t.ck.how;return h==='vor'||h==='bis'?'Bis '+clock(t.ck.t)+' soll es erledigt sein.':'';}
    if(t.med!==null&&near([[t.med/60-1,t.med/60+1]],c.now)===1)return 'Um diese Zeit machst du das meistens.';
    if(t.cat.out&&c.now+t.est<=SUN[c.mon]*60&&c.now>SUN[c.mon]*60-210)return 'Gegen '+clock(Math.round(SUN[c.mon]*2)*30)+' wird es dunkel, also am besten bald los.';
    if(t.cat.out&&c.now+t.est>SUN[c.mon]*60)return 'Draußen ist es schon dunkel, nimm Licht mit.';
    return t.cat.now||'';
  }

  function lab(t){return dur(t.est)+(t.part?' davon':'');}
  function dd(x){return x.replace(/Min\.\./g,'Min.');}   /* „Min.“ am Satzende */
  function dots(o){o.main=dd(o.main).trim();if(o.short)o.short=dd(o.short);o.more.forEach(function(m){m[1]=dd(m[1]);});return o;}
  /* Das Herzstück für die Coach-Karten */
  function tips(list,set,d){
    var c=ctx(set,d),all=prep(list),open=all.filter(function(t){return t.rem>0;});
    var out={now:c.now,main:'',more:[],mode:'ok'};
    if(!all.length){out.mode='empty';return out;}
    if(!open.length){out.mode='done';return out;}
    var bett=open.filter(function(t){return t.cat.id==='bett';})[0];
    var verz=open.filter(function(t){return t.cat.id==='verzicht';});
    var work=open.filter(function(t){return t.cat.id!=='verzicht';});
    if(c.now>=c.sleep-15||c.now<c.wake-60){
      out.mode='night';
      var nx=null;
      work.forEach(function(t){if(t.cat.id==='bett'||t.optional)return;var c1=ctx(set,d,c.now<c.wake?0:1);if(c.now<c.wake)c1.now=c1.wake;var b=bestToday(t,c1);if(b&&(!nx||b.v+urgency(t,c)*0.3>nx.v)){nx={t:t,at:b.t,v:b.v+urgency(t,c)*0.3};}});
      out.main='Es ist spät. Jetzt bringt dir Schlaf am meisten.'+(bett?' '+B(bett)+' kannst du gleich abhaken.':'');
      if(nx)out.more.push([c.now<c.wake?'Später':'Morgen',B(nx.t)+' passt gut um '+clock(nx.at)+', etwa '+dur(nx.t.est)+'.']);
      return dots(out);
    }
    var R=work.map(function(t){var s=score(t,c);return {t:t,f:s.f,s:s.s};}).sort(function(a,b){return b.s-a.s;});
    var busy=inBusy(c,c.now,c.now+1),main=null,quick=null;
    R.forEach(function(r){
      if(main||r.f<0.5)return;
      if(busy&&r.t.est>10)return;
      if(c.busy&&!busy&&c.now<c.busy[0]&&c.now+r.t.est>c.busy[0]-lead(r.t))return;   /* vor der Schule reicht die Zeit nicht */
      if(c.now+r.t.est>c.sleep&&r.t.cat.id!=='bett')return;
      main=r;
    });
    if(main){
      var t=main.t,parts=[];
      out.pick=t.id;
      if(t.spread)parts.push(B(t)+': noch '+t.rem+' von '+t.target+'. Mach jetzt eins, das dauert keine '+Math.max(2,t.est)+' Min.');
      else if(t.est<=10)parts.push(B(t)+' geht jetzt schnell, etwa '+dur(t.est)+'.');
      else if(t.part)parts.push('Jetzt passt eine Etappe für '+B(t)+', etwa '+dur(t.est)+' reichen.');
      else parts.push('Jetzt passt '+B(t)+', rechne mit etwa '+dur(t.est)+'.');
      if(busy)parts.push('Das geht auch in einer Pause.');else if(!t.spread)parts.push(whyText(t,c));
      if(!t.spread)parts.push(pressText(t));
      out.short=B(t)+(t.spread?', noch '+t.rem+' von '+t.target:' passt jetzt, '+lab(t))+'.';
      if(t.year)parts.push('Zahlt auf „'+esc(t.year)+'“ ein.');
      out.main=parts.filter(Boolean).join(' ');
    }else{
      var nb=null;
      work.forEach(function(x){if(x.optional&&work.length>1)return;var b=bestToday(x,c,busy?c.busy[1]:c.now);if(b){var v=b.v+urgency(x,c)*0.25;if(!nb||v>nb.v)nb={t:x,at:b.t,v:v,f:b.f};}});
      if(busy)out.main='Bis '+clock(c.busy[1])+' ist '+esc(c.label)+' eingetragen.'+(nb?' Danach passt '+B(nb.t)+' um '+clock(nb.at)+', etwa '+dur(nb.t.est)+'.':'');
      else if(nb){out.main=(nb.at-c.now<20?'Am ehesten passt jetzt '+B(nb.t)+', etwa ':'Gerade drängt nichts. '+B(nb.t)+' passt um '+clock(nb.at)+' am besten, etwa ')+dur(nb.t.est)+'. '+(nb.t.cat.out&&nb.at+nb.t.est>SUN[c.mon]*60?'Draußen ist es dann dunkel, nimm Licht mit. ':'')+pressText(nb.t);}
      else if(work.length){
        var w0=R[0].t,n0=bestNext(w0,set,d);
        out.main='Heute passt das Offene nicht mehr gut rein.'+(n0?' '+B(w0)+' geht am besten '+n0.day+' um '+clock(n0.t)+'.':'');
      }else out.main=c.now>=1200?B(verz[0])+': Hat es heute geklappt? Dann hak es ab.':B(verz[0])+' gilt den ganzen Tag. Hak es heute Abend ab, wenn es geklappt hat.';
      if(nb){out.pick=nb.t.id;out.short=B(nb.t)+' um '+clock(nb.at)+', '+lab(nb.t)+'.';}
    }
    /* Zweitbeste Idee: etwas Kurzes, wenn die Hauptsache lang dauert */
    if(main&&main.t.est>15)R.forEach(function(r){if(!quick&&r!==main&&r.f>=0.35&&r.t.est<=15&&!r.t.optional)quick=r;});
    if(quick)out.more.push(['Wenig Zeit?',B(quick.t)+(quick.t.spread?', noch '+quick.t.rem+' von '+quick.t.target:', '+lab(quick.t))]);
    var late=null;
    R.forEach(function(r){
      if(r===main||r===quick||r.t.id===out.pick||r.t.spread||r.t.optional||r.t.cat.id==='bett')return;
      var b=bestToday(r.t,c,c.now+45);
      if(b&&b.f>=0.7&&b.f>r.f+0.15){var v=b.f+urgency(r.t,c);if(!late||v>late.v)late={t:r.t,at:b.t,v:v};}
    });
    if(late)out.more.push(['Später',B(late.t)+' ab '+clock(late.at)+', '+lab(late.t)]);
    if(!late&&!quick&&main){
      var r2=R.filter(function(r){return r!==main&&!r.t.optional&&!r.t.spread&&r.f>=0.5;})[0];
      if(r2)out.more.push(['Danach',B(r2.t)+', '+lab(r2.t)]);
    }
    if(verz.length&&work.length&&c.now>=1200)out.more.push(['Abhaken',B(verz[0])+': Hat es heute geklappt?']);
    /* Wochenziel, das heute laut Öffnungszeiten nicht geht */
    var no=work.filter(function(t){return t.per!=='d'&&t.cat.days&&t.cat.days.indexOf(c.wd)<0&&t.left<=3;})[0];
    if(no&&out.more.length<2){var nn=bestNext(no,set,d);if(nn)out.more.push(['Heute nicht',B(no)+' geht erst '+nn.day+' wieder.']);}
    out.more=out.more.slice(0,2);
    return dots(out);
  }

  /* ---------- Tagesplan ---------- */
  function plan(list,set,d,tomorrow){
    var c=ctx(set,d,tomorrow?1:0),T=prep(list).filter(function(t){return t.rem>0;});
    var start=tomorrow?c.wake+30:Math.max(Math.ceil((c.now+5)/5)*5,c.wake),end=c.sleep-20;
    var out={rows:[],all:[],rest:[],start:start,end:end,sleep:c.sleep,wd:c.wd,used:0,free:0,ctx:c};
    var occ=[];
    if(c.busy&&c.busy[1]>start){occ.push([c.busy[0],c.busy[1],15,1]);out.rows.push({busy:1,from:Math.max(c.busy[0],tomorrow?c.busy[0]:start),to:c.busy[1],label:c.label});}
    out.free=Math.max(0,end-start-(c.busy?Math.max(0,c.busy[1]-Math.max(start,c.busy[0])):0));
    var budget=out.free*0.65,main=[],bonus=[];
    T.forEach(function(t){
      if(t.cat.id==='bett'){var b=t.ck&&(t.ck.how==='vor'||t.ck.how==='bis')?Math.min(t.ck.t-15,c.sleep):c.sleep-10;if(b>=start)out.rows.push({t:t,from:b,to:b,fix:1});else out.all.push({t:t,txt:'gleich noch möglich'});return;}
      if(t.cat.id==='frueh'){if(start<t.cat.hard[1]*60&&start<=c.wake+90){var fb=Math.max(start-25,c.wake);out.rows.push({t:t,from:fb,to:fb+t.est,fix:1});}else out.rest.push({t:t,txt:'Stell dir heute Abend den Wecker'});return;}
      if(t.cat.id==='verzicht'){out.all.push({t:t,txt:'gilt den ganzen Tag, abends abhaken'});return;}
      if(t.spread){var g=Math.max(1,(Math.min(end,1260)-start)/60/t.rem);out.all.push({t:t,txt:start>=end?'heute nicht mehr aufholen':'noch '+t.rem+'-mal, etwa '+(g<1.25?'jede Stunde':'alle '+Math.round(g)+' Std.')});return;}
      var p=press(t);
      if(t.kind==='habit'||t.per==='d'&&t.kind==='goal')t.pr=t.optional?0.6:3+Math.min(0.3,(t.streak||0)/50);
      else if(t.kind==='todo')t.pr=1.6;
      else if(t.per==='w')t.pr=p>=0.3||t.left<=2?1+2*Math.min(1,p):0;
      else t.pr=p>=0.15||t.left<=7?0.8+2*Math.min(1,p):0;
      if(t.pr)main.push(t);else{t.pr=0.5+p;bonus.push(t);}
    });
    function span(t){return (c.we&&t.cat.we?t.cat.we:t.cat.w).reduce(function(a,w){return a+w[1]-w[0];},0);}
    function place(t){
      var best=null,gap=t.est<=10?5:10;
      for(var m=start;m+t.est<=end;m+=5){
        var ok=occ.every(function(o){return m+t.est+Math.max(gap,o[3]?lead(t):o[2])<=o[0]||m>=o[1]+Math.max(gap,o[2]);});
        if(!ok)continue;
        var f=fit(t,m,c);if(f<0.15)continue;
        var v=f*100-(m-start)/60*1.5+(m%30===0?4:m%15===0?2:0);
        if(!best||v>best.v)best={m:m,v:v,f:f};
      }
      return best;
    }
    function put(t,min){
      if(out.used+t.est>budget&&out.used>0)return 'voll';
      var b=place(t);if(!b||b.f<(min||0))return 'zeit';
      occ.push([b.m,b.m+t.est,0]);out.used+=t.est;
      out.rows.push({t:t,from:b.m,to:b.m+t.est});return '';
    }
    main.sort(function(a,b){return b.pr-a.pr||span(a)-span(b);});
    main.forEach(function(t){
      var w=put(t);if(!w)return;
      var n=bestNext(t,set,tomorrow?ctxDate(d,1):d);
      out.rest.push({t:t,txt:(w==='voll'?'der Tag ist schon voll genug':tomorrow?'passt nicht in den Tag':'passt heute nicht mehr')+(t.per==='d'&&t.kind!=='todo'?'':n?', besser '+dayRel(n,tomorrow)+' um '+clock(n.t):'')});
    });
    bonus.sort(function(a,b){return b.pr-a.pr;});
    bonus.forEach(function(t){
      var n=out.rows.filter(function(r){return !r.busy&&!r.fix;}).length;
      if(n<4&&out.used+t.est<=budget*0.8&&!put(t,0.8))return;
      out.rest.push({t:t,txt:'hat noch Zeit bis '+(t.per==='w'?'Sonntag':'Monatsende')});
    });
    out.rows.sort(function(a,b){return a.from-b.from||(a.to-b.to);});
    out.tips=planTips(out,T,c,tomorrow);
    return out;
  }
  function ctxDate(d,n){var x=new Date(d);x.setDate(x.getDate()+n);x.setHours(0,0,0,0);return x;}
  function dayRel(n,tomorrow){return tomorrow&&n.day==='morgen'?'übermorgen':n.day;}
  function planTips(o,T,c,tomorrow){
    var a=[],R=o.rows.filter(function(r){return r.t&&!r.fix;}),S=R.filter(function(r){return r.t.est<=10;}),L=R.slice().sort(function(x,y){return y.t.est-x.t.est;})[0];
    var over=o.rest.filter(function(r){return r.txt.indexOf('genug')>-1||r.txt.indexOf('nicht mehr')>-1&&r.t.per!=='m';}).length;
    if(R.length&&o.free>0){
      var pc=Math.round(o.used/o.free*100);
      if(over)a.push('Es ist mehr offen, als heute gut reinpasst. Lass das Übrige bewusst liegen, statt alles halb zu machen.');
      else if(pc<=35)a.push('Verplant sind '+dur(o.used)+' von '+dur(o.free)+' freier Zeit. Das ist gut machbar, es bleibt Luft für Ungeplantes.');
      else a.push('Verplant sind '+dur(o.used)+' von '+dur(o.free)+' freier Zeit. Halte die Pausen dazwischen ein, sonst kippt der Plan.');
    }
    if(L&&L.t.est>=30&&R.length>1)a.push(B(L.t)+' dauert am längsten. Fang pünktlich um '+clock(L.from)+' an'+(/lernen|projekt|lesen/.test(L.t.cat.id)?' und leg das Handy solange in einen anderen Raum.':', dann ist das Größte geschafft.'));
    T.forEach(function(t){
      if(t.per!=='w'||t.kind!=='goal'||t.rem<2||t.left<2||a.length>3)return;
      if(t.rem>t.left){a.push(B(t)+': noch '+t.rem+'-mal in '+t.left+' Tagen. Nimm dir an einem Tag zwei vor oder senk das Ziel.');return;}
      var ds=[],i;for(i=0;i<t.rem;i++){var x=Math.round(i*(t.left-1)/Math.max(1,t.rem-1));ds.push(x===0&&!tomorrow?'heute':WD[(c.wd+x)%7]);}
      a.push(B(t)+' noch '+t.rem+'-mal bis Sonntag: zum Beispiel '+ds.slice(0,-1).join(', ')+' und '+ds[ds.length-1]+'.');
    });
    if(S.length>1&&S[1].from-S[0].to<=30)a.push('Mach '+B(S[0].t)+' und '+B(S[1].t)+' direkt hintereinander, zusammen sind das '+dur(S[0].t.est+S[1].t.est)+'.');
    if(c.wd===6)a.push('Sonntag ist ein guter Tag, um 10 Min. die neue Woche zu planen: Welches Wochenziel machst du an welchem Tag?');
    else if(c.wd===0)a.push('Die Woche ist frisch. Wer ein Wochenziel schon am Montag oder Dienstag schafft, hat am Wochenende frei.');
    else if(c.wd===4)a.push('Was du heute noch schaffst, liegt dir am Wochenende nicht im Weg.');
    if(!tomorrow&&c.now>=1170)a.push('Der Tag ist fast rum. Schau dir oben „Morgen“ an und leg bereit, was du als Erstes brauchst.');
    if(!a.length)a.push(R.length?'Ein Ding nach dem anderen. Nach jedem Punkt 10 Min. Pause.':'Heute ist nichts Festes offen. Gute Zeit, um an einem Jahresziel weiterzudenken.');
    return a.slice(0,3).map(dd);
  }

  /* für den Chat: offene Aufgaben nach „passt jetzt“ sortiert, und beste Zeit für eine einzelne */
  function rank(list,set,d){
    var c=ctx(set,d);
    return prep(list).filter(function(t){return t.rem>0;}).map(function(t){var x=score(t,c);return {id:t.id,t:t,name:t.name,est:t.est,f:x.f,s:x.s,cat:t.cat.id,part:t.part,spread:t.spread,why:whyText(t,c),press:pressText(t)};}).sort(function(a,b){return b.s-a.s;});
  }
  function when(x,set,d){
    var t=prep([x])[0],c=ctx(set,d),f=fit(t,c.now,c);
    return {est:t.est,cat:t.cat.id,nowOk:f>=0.7&&!inBusy(c,c.now,c.now+t.est)&&c.now+t.est<=c.sleep,today:bestToday(t,c),next:bestNext(t,set,d),med:t.med};
  }
  root.Coach={tips:tips,plan:plan,rank:rank,when:when,guess:guess,cat:function(n){return catOf(n).id;},dur:dur,clock:clock,hm:hm,WD:WD,
    defaults:function(){return {wake:'07:00',sleep:'22:30',busy:{on:true,label:'Schule',from:'08:00',to:'15:00',days:[0,1,2,3,4]},off:{},skip:{}};}};
})(typeof window!=='undefined'?window:globalThis);
