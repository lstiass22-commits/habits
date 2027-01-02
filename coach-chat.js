/* Coach-Chat.
   1) lokal: versteht typische Fragen und Befehle mit festen Regeln, komplett auf dem Gerät.
   2) optional: echte KI (Claude von Anthropic) mit eigenem Schlüssel. Der Schlüssel liegt nur in localStorage dieses Geräts.
   Antwort: {text, acts:[…], chips:[…], intent, ref}. text ist einfacher Text mit **fett** und „- “-Listen.
   acts: {t:'add',per,text,n,year} | {t:'do',kind,id,name} | {t:'off',k} | {t:'set',f,v} | {t:'skip',ids,k} | {t:'plan',tom}; auto = gleich ausführen */
(function(root){
  'use strict';
  function md(html){return String(html).replace(/<\/?b>/g,'**').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&amp;/g,'&');}
  function B(s){return '**'+s+'**';}
  function pad(n){return (n<10?'0':'')+n;}
  function pick(a,d){return a[(d.getMinutes()+d.getSeconds())%a.length];}
  var PN={d:'Tagesziel',w:'Wochenziel',m:'Monatsziel',y:'Jahresziel',todo:'To-Do',habit:'Habit'};

  /* ---------- Aufgaben im Text erkennen („war laufen“, „hab gedehnt“) ---------- */
  var STOP=/^(und|oder|mit|ohne|für|von|vom|zum|zur|der|die|das|den|dem|ein|eine|einen|min|minuten|std|stunde|stunden|uhr|vor|nach|bis|mal|ins|auf|aus|pro|tag|woche|monat|machen|mehr|jeden|mein|meine|heute|morgen|noch|ich|hab|habe|bin|war|ist|alles|ziel|neue?s?|keine?|keinen|nicht)$/;
  function words(s){return String(s).toLowerCase().replace(/[^a-zäöüß0-9]+/g,' ').split(' ').filter(Boolean);}
  function stem(w){var x=w.replace(/(ern|eln|en|em|er|es|e|n|t)$/,'');return x.length>=3?x:w;}
  function hit(w,st){return w===st||w.indexOf(st)===0||w.indexOf('ge'+st)===0||(st.length>=5&&w.indexOf(st)>-1)||(st.length>=4&&/^(ab|an|auf|aus|ein|ge)/.test(w)&&w.indexOf(st)>-1);}
  function match(text,list){
    var W=words(text),best=null;
    list.forEach(function(t){
      var S=words(t.name||t.text).filter(function(w){return w.length>2&&!STOP.test(w)&&!/^\d/.test(w);}).map(stem);
      if(!S.length)return;
      var H=S.filter(function(st){return W.some(function(w){return hit(w,st);});}),n=H.length,v=n/S.length;
      if(v<0.5&&H.some(function(x){return x.length>=6;}))v=0.5;   /* ein langes Wort wie „Referat“ reicht */
      if(n&&(!best||v>best.v||(v===best.v&&n>best.n)))best={t:t,v:v,n:n};
    });
    return best&&(best.v>=0.5||best.n>=2)?best.t:null;
  }
  function minutes(s){
    var m;
    if(/dreiviertelstunde/.test(s))return 45;if(/viertelstunde/.test(s))return 15;if(/halbe stunde/.test(s))return 30;if(/(eine|1) ?stunde/.test(s))return 60;
    if((m=/(\d+(?:[.,]\d+)?)\s*(?:std|stunden|h\b)/.exec(s)))return Math.round(parseFloat(m[1].replace(',','.'))*60);
    if((m=/(\d+)\s*(?:min\b|min\.|minuten|minute)/.exec(s)))return +m[1];
    if(/(wenig|kaum|kurz) zeit|nur kurz|kleine pause/.test(s))return 10;
    return 0;
  }
  function timeIn(s){var m=/(?:um|gegen|ab|auf)\s+(halb\s+)?(\d{1,2})(?:[:.](\d{2}))?/.exec(s);if(!m||+m[2]>24)return null;var h=+m[2],mi=+(m[3]||0);if(m[1]){h-=1;mi=30;}return {h:h,m:mi};}
  function isTom(s){return /\bmorgen\b/.test(s.replace(/(guten|heute) morgen|morgens|am morgen/g,''));}

  /* ---------- Jahresziel in kleine Ziele zerlegen ---------- */
  function ideas(text){
    var c=root.Coach.cat(text),s=text.toLowerCase(),l=(/englisch|französisch|spanisch|italienisch|deutsch|latein/.exec(s)||[])[0];
    function o(per,n,t){return {t:'add',per:per,n:n,text:t};}
    if(l){l=l.charAt(0).toUpperCase()+l.slice(1);return [o('d',1,'10 Vokabeln '+l+' lernen'),o('w',2,'20 Min '+l+' lesen oder hören'),o('m',1,'1 Film auf '+l+' schauen')];}
    if(/abi|noten|schnitt|schule|klausur/.test(s))return [o('w',3,'45 Min lernen ohne Handy'),o('w',1,'Stoff der Woche zusammenfassen'),o('m',1,'Eine Probeklausur schreiben')];
    if(c==='lauf')return [o('w',2,'30 Min locker laufen'),o('w',1,'Langer Lauf, 60 Min'),o('m',1,'Strecke testen und Zeit notieren')];
    if(c==='kraft')return [o('w',3,'Krafttraining'),o('d',1,'20 Liegestütze'),o('m',1,'Gewichte und Wiederholungen vergleichen')];
    if(c==='lesen')return [o('d',1,'10 Seiten lesen'),o('m',1,'1 Buch beenden')];
    if(c==='geld')return [o('w',1,'Ausgaben der Woche aufschreiben'),o('m',1,'Festen Betrag zur Seite legen')];
    if(c==='projekt')return [o('w',2,'60 Min am Projekt arbeiten'),o('w',1,'Jemandem den Stand zeigen und fragen'),o('m',1,'Etwas Fertiges veröffentlichen')];
    if(c==='musik')return [o('d',1,'15 Min üben'),o('m',1,'1 neues Stück lernen')];
    if(c==='lernen')return [o('w',3,'45 Min lernen ohne Handy'),o('m',1,'Gelerntes jemandem erklären')];
    if(c==='verzicht')return [o('d',1,'Handy nachts außerhalb des Zimmers laden'),o('w',1,'Bildschirmzeit der Woche anschauen')];
    if(c==='bett'||c==='frueh')return [o('d',1,'Vor 22:30 Uhr ins Bett'),o('d',1,'Gleich nach dem Wecker aufstehen')];
    if(c==='sozial')return [o('w',1,'Jemanden anrufen, den ich mag'),o('m',1,'Ein Treffen ausmachen')];
    return [o('w',2,'30 Min für „'+short(text)+'“'),o('m',1,'Zurückblicken: Was hat bei „'+short(text)+'“ geklappt?')];
  }
  function short(t){t=String(t);return t.length>34?t.slice(0,33).trim()+'…':t;}

  /* ---------- kleine Wissensbasis ---------- */
  var KB=[
    [/konzentr|fokus|ablenk|handy ?(weg|sucht)|am handy/,'So bleibst du eher dran:\n- Handy in einen anderen Raum, nicht nur umdrehen.\n- 25 Min. arbeiten, 5 Min. Pause, dreimal.\n- Vorher in einem Satz aufschreiben, was am Ende fertig sein soll.'],
    [/vokabel|auswendig/,'Vokabeln bleiben besser hängen, wenn du dich abfragst statt nur zu lesen:\n- Kleine Portionen, 10 bis 15 am Tag.\n- Nach 1, 3 und 7 Tagen wiederholen.\n- Zu schweren Wörtern einen eigenen Satz bilden.'],
    [/klausur|prüfung|\babi\b|test schreiben/,'Für eine Klausur hilft Rückwärtsplanen:\n- Themen auflisten und auf die Tage bis dahin verteilen.\n- Jeden Tag erst das vom Vortag abfragen, dann Neues.\n- Zwei Tage vorher eine alte Aufgabe unter Zeit lösen.\n- Am Abend davor nur noch überfliegen und schlafen.'],
    [/(besser|richtig|effektiv|schneller|effizient)( zu)? lern|lerntipp|tipps? .{0,12}lern|lernen.{0,12}tipp|wie lerne? ich( am besten| besser| richtig)*[ ?]*$|wie lerne? ich .{0,24}(klausur|prüfung|abi|test)/,'Lernen klappt am besten aktiv:\n- Buch zu und aus dem Kopf aufschreiben, was du noch weißt.\n- In Blöcken von 25 bis 45 Min., dazwischen kurz bewegen.\n- Den Stoff jemandem in einfachen Worten erklären.'],
    [/einschlaf|schlafe? (nur|zu wenig|kaum|so wenig)|zu wenig schlaf|schlecht schlaf|besser schlaf|schlaftipp/,'Was beim Einschlafen oft hilft:\n- Jeden Tag ungefähr zur gleichen Zeit aufstehen, auch am Wochenende.\n- 45 Min. vorher Handy weg und Licht runter.\n- Was im Kopf kreist, kurz aufschreiben.\nWenn es über Wochen nicht besser wird, sprich mit einer Ärztin oder einem Arzt.'],
    [/früh(er)? (aufsteh|raus|wach)|aufsteh.{0,10}(tipp|schwer|schaff)/,'Früher aufstehen geht in kleinen Schritten:\n- Alle paar Tage 15 Min. früher, nicht gleich eine Stunde.\n- Wecker ans andere Ende des Zimmers.\n- Abends etwas bereitlegen, auf das du dich morgens freust.'],
    [/gewohnheit|disziplin|dranbleib|durchhalt|konsequent/,'Dranbleiben hängt selten am Willen, eher am Aufbau:\n- Häng Neues an etwas, das du sowieso machst, etwa Dehnen nach dem Zähneputzen.\n- Mach die kleinste Version so leicht, dass du sie auch an schlechten Tagen schaffst.\n- Einen Tag auslassen ist egal, zwei hintereinander vermeiden.'],
    [/ziel(e)? (setz|formulier|richtig|finden)|gute ziele/,'Ein gutes Ziel ist klein genug, dass du weißt, was du heute tust:\n- „3× pro Woche 30 Min. laufen“ statt „fitter werden“.\n- Lieber drei Ziele, die du schaffst, als zehn auf der Liste.\n- Jedes Wochenziel sollte zu einem Jahresziel gehören.'],
    [/abnehm|kalorien|diät|gewicht verlier/,'Bei Ernährung und Gewicht gebe ich dir keine Vorgaben, das kann ich nicht seriös. Gute Anlaufstellen sind deine Arztpraxis oder eine Ernährungsberatung. Bei Schlaf, Bewegung und Tagesplanung helfe ich dir gern.']
  ];
  var CRISIS=/umbring|umzubring|leben nehmen|nicht mehr aufwachen|suizid|selbstmord|nicht mehr leben|leben beenden|will sterben|sterben will|lieber tot|tot sein|ritz(e|en) mich|mich ritz|selbst ?verletz|mir (et)?was antun|will nicht mehr da sein/;
  var EAT=/erbrech|absichtlich .{0,12}kotz|finger in den hals|hunger(e|n)? mich|nichts mehr essen|fressatta|essanf(a|ä)ll|nach dem essen (kotz|übergeb)/;
  var OKAY='Mir geht es okay, zurück zum Plan';
  function crisis(){return {intent:'crisis',text:'Das klingt richtig schwer. Gut, dass du es aufschreibst.\n\nIch bin nur ein Planungs-Helfer und reiche dafür nicht aus. Bitte sprich jetzt mit einem Menschen: mit jemandem, dem du vertraust, oder mit der Telefonseelsorge unter 0800 1110111 oder 116 123. Das ist kostenlos und geht Tag und Nacht.\n\nWenn du in Gefahr bist, ruf die 112 an.\n\nIst gerade jemand in deiner Nähe?',acts:[],chips:[OKAY]};}

  /* ---------- lokale Antworten ---------- */
  function local(text,E){
    var C=root.Coach,s=' '+String(text).toLowerCase().replace(/[!…]+/g,'').replace(/\s+/g,' ').trim()+' ',q=/\?\s*$/.test(s)||/^ (was|wie|wann|wo|warum|wieso|welche|wer|kann|soll|hab(e)? ich|bin ich)\b/.test(s),d=E.now,L=E.last||{},tom=isTom(s)&&!/übermorgen/.test(s);
    var T=E.tasks(E.todayKey),open=T.filter(function(t){return t.rem>0;}),n=words(s).length,m,r;
    function out(t,o){o=o||{};return {text:String(t).replace(/(Min|Std)\.\./g,'$1.'),acts:o.acts||[],chips:o.chips||[],intent:o.intent||'',ref:o.ref||null,direct:!!o.direct};}
    function now(excl,intro){
      var R=C.rank(open.filter(function(t){return excl.indexOf(t.id)<0;}),E.set,d).filter(function(x){return x.cat!=='verzicht'&&x.cat!=='bett';});
      if(!open.length)return out('Es ist gerade nichts offen. Genieß die freie Zeit oder nimm dir etwas für eins deiner Jahresziele vor.',{intent:'now',chips:['Plan für morgen','Wie läuft meine Woche?']});
      var tp=C.tips(open.filter(function(t){return excl.indexOf(t.id)<0;}),E.set,d),id=tp.pick,x=R.filter(function(y){return y.id===id;})[0];
      if(excl.length&&!R.length)return out('Mehr ist gerade nicht offen. Dann war das die ganze Liste.',{intent:'now'});
      var t=(intro||'')+md(tp.main)+(tp.more.length&&!excl.length?'\n\n'+tp.more.map(function(z){return z[0].replace(/\?$/,'')+': '+md(z[1]);}).join('\n'):'');
      return out(t,{intent:'now',ref:{id:id,seen:excl.concat(id||[])},acts:x&&tp.mode==='ok'?[{t:'do',kind:x.t.kind,id:x.id,name:x.name}]:[],chips:['Was anderes','Warum?','Ich hab nur 15 Min.']});
    }
    function planText(tm){
      var k=tm?E.tomorrowKey:E.todayKey,p=C.plan(E.tasks(k),E.set,d,tm),rows=p.rows.slice(0,8);
      if(!rows.length)return out(tm?'Für morgen ist noch nichts offen.':'Für heute ist nichts mehr mit fester Zeit offen.',{intent:'plan',chips:tm?[]:['Plan für morgen']});
      return out((tm?'So könnte morgen aussehen:':'So könnte dein Tag weitergehen:')+'\n'+rows.map(function(x){return '- '+B(C.hm(x.from))+' '+(x.busy?x.label+' bis '+C.hm(x.to):x.t.name+(x.to>x.from?', '+C.dur(x.t.est):''));}).join('\n')+(p.tips[0]?'\n\n'+md(p.tips[0]):''),{intent:'plan',acts:[{t:'plan',tom:tm}],chips:tm?['Wie läuft meine Woche?']:['Und morgen?','Ich hab heute frei']});
    }
    function stats(){
      var S=E.stats(),a=[];
      a.push(S.total?'Heute hast du '+B(S.done+' von '+S.total)+' Habits geschafft.':'Heute sind keine Habits geplant.');
      if(S.quote!==null)a.push('In den letzten 7 Tagen waren es '+B(S.quote+' %')+'.'+(S.quote>=75?' Das ist stark.':S.quote>=45?' Solide, da geht noch was.':' Da ist Luft, nimm dir lieber weniger vor und schaff das sicher.'));
      if(S.streak>1)a.push('Deine Tages-Serie steht bei '+S.streak+' Tagen.');
      if(S.best&&S.worst&&S.best.name!==S.worst.name)a.push('Am besten läuft '+B(S.best.name)+' ('+S.best.q+' %), am meisten hakt '+B(S.worst.name)+' ('+S.worst.q+' %).');
      var W=T.filter(function(t){return t.kind==='goal'&&t.per==='w';});
      if(W.length)a.push('\nWochenziele:\n'+W.map(function(t){return '- '+t.name+': '+(t.target-t.rem)+' von '+t.target;}).join('\n'));
      return out(a.join(' ').replace(/ \n/g,'\n'),{intent:'stats',chips:['Was soll ich jetzt machen?','Wie schaffe ich meine Jahresziele?']});
    }
    function doneOf(t){
      return out(t.rem>1?B(t.name)+' plus eins. Dann sind es '+(t.target-t.rem+1)+' von '+t.target+'.':pick(['Stark, '+B(t.name)+' ist abgehakt.','Sauber. '+B(t.name)+' ist drin.',B(t.name)+' ist erledigt. Weiter so.'],d),{acts:[{t:'do',kind:t.kind,id:t.id,name:t.name,auto:true}],intent:'do',chips:['Was soll ich jetzt machen?']});
    }
    function yearHelp(y){
      var I=ideas(y.text).map(function(a){a.year=y.id;return a;}),have=E.items.filter(function(i){return i.year===y.id;});
      return out((have.length?'Auf '+B(y.text)+' zahlen schon ein: '+have.map(function(i){return i.text;}).join(', ')+'. Diese Ideen könnten noch passen:':'Für '+B(y.text)+' würde ich klein anfangen. Tipp an, was du übernehmen willst:'),{intent:'year',acts:I,ref:{year:y.id},chips:['Was soll ich jetzt machen?']});
    }

    if(CRISIS.test(s))return crisis();
    if(s.indexOf(OKAY.toLowerCase())>-1)return out('Gut. Wenn sich das ändert, such dir bitte jemanden zum Reden. Ich bin hier für deinen Tag da.',{direct:true,chips:['Was soll ich jetzt machen?','Plan für heute']});
    /* nach so einer Nachricht nicht einfach zum Alltag übergehen */
    if(L.intent==='crisis')return {intent:'crisis',text:'Danke, dass du weiter schreibst. Ich kann dir dabei aber nicht so helfen, wie du es verdienst.\n\nRuf bitte jetzt jemanden an, dem du vertraust, oder die Telefonseelsorge: 0800 1110111 oder 116 123, kostenlos und rund um die Uhr. Bist du in Gefahr, wähl die 112.',acts:[],chips:[OKAY]};
    if(EAT.test(s))return out('Danke, dass du das schreibst. Das klingt belastend, und damit musst du nicht allein klarkommen.\n\nBitte sprich mit jemandem, dem du vertraust, und mit deiner Arztpraxis. Die können dir wirklich helfen, ich als Planungs-Helfer nicht. Gibt es jemanden, dem du das heute sagen könntest?',{intent:'care',direct:true});

    /* ---- Anschlussfragen ---- */
    var fst=(L.acts||[]).filter(function(a){return !a.done;})[0],L1=L.ref&&L.ref.id&&open.filter(function(t){return t.id===L.ref.id;})[0];
    if(/^ (ok(ay)?|ja|jo|jap|klar|gut|mach ich|gerne|alles klar|passt)( mach ich)?[ .]*$/.test(s)&&(L1||(fst&&fst.t==='do')))return out('Los geht’s. Schreib „fertig“, wenn du durch bist.',{intent:'now',ref:L.ref,acts:fst&&fst.t==='do'?[fst]:[]});
    if(/^ (bin |schon |so )?(fertig|erledigt|geschafft|gemacht|done|hab ich( schon)?( gemacht)?)[ .]*$/.test(s)&&L1)return doneOf(L1);
    if(/^ (ja|jo|jap|klar|gerne|ok mach|mach( das| mal)?|bitte) (bitte )?$/.test(s)&&fst){var a0={};Object.keys(fst).forEach(function(k){a0[k]=fst[k];});a0.auto=true;return out('Mach ich.',{acts:[a0]});}
    if(/^ (nein|nö|ne|nee|lieber nicht|egal) $/.test(s))return out('Alles klar. Sag einfach, was du stattdessen brauchst.',{chips:['Was soll ich jetzt machen?','Plan für heute']});
    if(/^ und (für )?morgen/.test(s)||(L.intent==='plan'&&/^ morgen \??/.test(s)))return planText(true);
    if(/was ander(e)?s|etwas ander|noch was|was noch|nächste idee|nicht das/.test(s)&&(L.intent==='now'||L.intent==='time'))return now((L.ref&&L.ref.seen)||[]);
    if(/^ (warum|wieso|weshalb)\b/.test(s)&&L.ref&&L.ref.id){
      r=C.rank(T,E.set,d).filter(function(x){return x.id===L.ref.id;})[0];
      if(r){var w=C.when(r.t,E.set,d),y0=r.t.year;return out('Drei Gründe:\n- Uhrzeit: '+(w.nowOk?'Jetzt ist eine gute Zeit dafür.':'Heute passt es um '+(w.today?C.clock(w.today.t):'später')+' am besten.')+(w.med!==null?' Meistens machst du es gegen '+C.clock(w.med)+'.':'')+'\n- Dauer: etwa '+C.dur(r.est)+'.\n- Dringlichkeit: '+(r.press||(y0?'':'Es ist heute noch offen.'))+(y0?' Es zahlt auf „'+y0+'“ ein.':''),{intent:'now',ref:L.ref,chips:['Was anderes']});}
    }

    /* ---- Smalltalk ---- */
    if(n<=4&&/^ (hi|hey|hallo|moin|servus|yo|na|guten (morgen|tag|abend))\b/.test(s)){var h=d.getHours();return now([],(h<11?'Guten Morgen! ':h<18?'Hey! ':'Guten Abend! '));}
    if(n<=5&&/\b(danke|dankeschön|merci|thx)\b/.test(s))return out(pick(['Gern. Meld dich, wenn du hängst.','Kein Ding. Und jetzt los.','Immer gern.'],d));
    if(/bist du (eine |ein )?(echte |richtige )?(ki|ai|mensch|bot|chatgpt|claude)|wer bist du|was bist du/.test(s))return out('Ich bin der Coach in deiner App. Im Moment antworte ich mit festen Regeln, also ohne echte KI. Dafür kenne ich deine Habits und Ziele, und nichts verlässt dein Handy.\n\nOben kannst du eine echte KI verbinden, dann beantworte ich auch freie Fragen.',{chips:['Was kannst du?']});
    if(/was kannst du|^ hilfe|wie funktionier/.test(s))return out('Frag oder schreib mir zum Beispiel:\n- Was soll ich jetzt machen?\n- Ich hab 20 Minuten\n- Plan für morgen\n- Wann soll ich laufen?\n- Wie läuft meine Woche?\n- Neues To-Do: Oma anrufen\n- Wochenziel: 2x schwimmen\n- Hab gedehnt\n- Ich bin müde',{chips:['Was soll ich jetzt machen?','Plan für morgen','Wie läuft meine Woche?']});

    /* ---- Anlegen ---- */
    var tdv=/^ (notiere?|erinnere?|schreibe?|merke?) |auf (die|meine) liste/.test(s);
    var per=/jahresziel|vorsatz|dieses jahr|\b20\d\d\b/.test(s)?'y':/monatsziel|(pro|jeden|im) monat/.test(s)?'m':/wochenziel|(pro|jede|in der|die) woche|wöchentlich/.test(s)?'w':/\bhabit|gewohnheit/.test(s)?'habit':/tagesziel|jeden tag|täglich|(pro|am) tag/.test(s)?'d':tdv||/to.?do|aufgabe|nicht vergessen/.test(s)?'todo':'';
    var cmd=/^ (neue[rs]?|füge?|erstelle?|lege?|trage?|schreibe?|notiere?|erinnere?|merke?|speicher[en]?|add|mach mir) /.test(s)||/(hinzufügen|anlegen|eintragen|erstellen|notieren|auf die liste) ?$/.test(s)||/^ (to.?do|aufgabe|habit|tagesziel|wochenziel|monatsziel|jahresziel|vorsatz) ?:/.test(s);
    var wish=!q&&/^ (ich )?(will|möchte|würde gern|hätte gern)\b/.test(s)&&!/(nicht|schlafen|wissen|frei|pause)/.test(s);
    if((cmd||wish)&&!(q&&!cmd)){
      var raw=String(text).replace(/\s+/g,' ').trim(),c=raw.indexOf(':'),body=c>-1&&!/\d:\d/.test(raw)?raw.slice(c+1):raw;
      var num=/(\d+)\s*(?:x|×|mal)\b/i.exec(body);
      body=body.replace(/^(bitte |mal )?(neue[rs]?|füge?|erstelle?|lege?|trage?|schreibe?|notiere?|erinnere?|merke?|speicher[en]?|add|mach)\b( mir| mich| bitte)?( daran| dran)?,?/i,'').replace(/^\s*(ich )?(will|möchte|würde gerne?|hätte gerne?)\b/i,'')
        .replace(/(^|\s)(ein|eine|einen|als|das|den|die|meine[nr]?|neue[ns]?)?\s*(to-?do|todo|aufgabe|habit|gewohnheit|tagesziel|wochenziel|monatsziel|jahresziel|vorsatz|ziel)(?=\s|$|:)/ig,' ')
        .replace(/\b(dieses jahr|diesen monat|diese woche|(jeden|pro|am) tag|täglich|(pro|jede|in der|die) woche|(pro|jeden|im) monat|wöchentlich|hinzufügen|hinzu|anlegen|an|eintragen|ein|erstellen|auf die liste|auf meine liste)\s*$/ig,'').replace(/\b(dieses jahr|jeden tag|täglich|(pro|jede|in der) woche|(pro|jeden|im) monat)\b/ig,' ')
        .replace(/(\d+)\s*(x|×|mal)(?=\s|$)/i,' ').replace(/\s+/g,' ').replace(/^[\s,:\-]+|[\s,:\-.]+$/g,'').replace(/^(zu|an|dir|mir|dran|daran|dass ich),? /i,'').replace(/ als$/i,'');
      if(wish&&/ (zu|können)$/.test(body))body=body.replace(/ (zu|können)$/,'');
      if(body.length<2)return out('Was genau soll ich eintragen? Schreib zum Beispiel: „Wochenziel: 2x schwimmen“.');
      body=body.charAt(0).toUpperCase()+body.slice(1);
      var N=Math.max(1,Math.min(31,num?+num[1]:1));
      if(per&&!wish){
        var A={t:'add',per:per,text:body,n:per==='y'||per==='todo'?1:N,auto:true};
        return out(per==='y'?'Steht ganz oben in 1 % Better. Soll ich dir dafür kleinere Ziele vorschlagen?':'Ist eingetragen'+(per==='todo'?'.':', ich rechne mit etwa '+C.dur(C.guess(body))+(per==='d'||per==='habit'?' am Tag.':' pro Mal.')),{acts:[A],intent:'add',ref:per==='y'?{yearText:body}:null,chips:per==='y'?['Ja, hilf mir dabei']:['Was soll ich jetzt machen?']});
      }
      if(wish&&/^[dwm]$/.test(per))return out('Gute Idee. Ich kann es direkt als '+PN[per]+' eintragen, dann hakst du es ab. Oder als Jahresziel, das wir erst herunterbrechen.',{acts:[{t:'add',per:per,text:body,n:N},{t:'add',per:'y',text:body,n:1}],intent:'add',ref:{yearText:body}});
      if(wish)return out('Gute Idee. Als Jahresziel steht es oben und du brichst es herunter, als Wochenziel hakst du es direkt ab. Was passt besser?',{acts:[{t:'add',per:'y',text:body,n:1},{t:'add',per:'w',text:body,n:N},{t:'add',per:'d',text:body,n:1}],intent:'add',ref:{yearText:body}});
      return out('Als was soll ich „'+body+'“ eintragen?',{acts:[{t:'add',per:'todo',text:body,n:1},{t:'add',per:'d',text:body,n:1},{t:'add',per:'w',text:body,n:N}],intent:'add'});
    }

    /* ---- Jahresziele herunterbrechen ---- */
    if(/hilf mir dabei|ja,? hilf/.test(s)&&L.ref&&(L.ref.yearText||L.ref.year)){var y1=E.years.filter(function(y){return y.id===L.ref.year||y.text===L.ref.yearText;})[0];if(y1)return yearHelp(y1);}
    if(/jahresziel|vorsatz|vorsätz|aufteil|runterbrech|herunterbrech|unterziel|kleinere ziele/.test(s)||(/^ (wie (schaffe|erreiche|komme)|hilf mir)/.test(s)&&match(s,E.years))){
      if(!E.years.length)return out('Du hast noch kein Jahresziel. Schreib mir zum Beispiel: „Jahresziel: Halbmarathon laufen“.',{intent:'year'});
      var ym=match(s,E.years)||E.years.filter(function(y){return !E.items.some(function(i){return i.year===y.id;});})[0];
      if(ym)return yearHelp(ym);
      return out('Deine Jahresziele haben alle schon kleinere Ziele:\n'+E.years.map(function(y){return '- '+B(y.text)+': '+E.items.filter(function(i){return i.year===y.id;}).map(function(i){return i.text;}).join(', ');}).join('\n')+'\n\nFrag mich nach einem davon, dann gebe ich dir weitere Ideen.',{intent:'year',chips:E.years.slice(0,2).map(function(y){return 'Hilf mir bei „'+short(y.text)+'“';})});
    }

    /* ---- Einstellungen ---- */
    if(!q&&/(hab|habe|ist|bin|sind|heute|morgen).*(\bfrei\b|schulfrei)|keine schule|\bferien\b/.test(s)&&!/stunde|minute|zeit/.test(s))return out((tom?'Morgen':'Heute')+' plane ich ohne Schule.'+(/ferien/.test(s)?' Für die ganzen Ferien schaltest du die Schule unten im Plan unter „Mein Tag“ aus.':''),{acts:[{t:'off',k:tom?E.tomorrowKey:E.todayKey,auto:true},{t:'plan',tom:tom}],intent:'set',chips:[tom?'Plan für morgen':'Plan für heute']});
    if(!q&&(m=timeIn(s))&&/(steh|aufsteh|weck)/.test(s)&&m.h<13)return out('Gut, ich plane ab jetzt mit Aufstehen um '+pad(m.h)+':'+pad(m.m)+' Uhr.',{acts:[{t:'set',f:'wake',v:pad(m.h)+':'+pad(m.m),auto:true}],intent:'set'});
    if(!q&&(m=timeIn(s))&&/(schlaf|ins bett|penn)/.test(s)){var sh=m.h<=11&&m.h>=7?m.h+12:m.h%24;return out('Gut, ich plane bis '+pad(sh)+':'+pad(m.m)+' Uhr.',{acts:[{t:'set',f:'sleep',v:pad(sh)+':'+pad(m.m),auto:true}],intent:'set'});}

    /* ---- Abhaken ---- */
    if(!q&&(/\b(erledigt|geschafft|fertig|gemacht|abgehakt|abhaken|hake?|war|hab|habe|bin)\b/.test(s)||/\b(ist|sind) ([a-zäöüß]+ )?[a-zäöüß]*ge[a-zäöüß]+(t|en) ?$/.test(s))&&!/kein|nicht|müde|krank|stress|zeit|minute|stunde|frei\b/.test(s)){
      var dm=match(s,open);
      if(dm)return doneOf(dm);
      var dd=match(s,T);if(dd)return out(B(dd.name)+' ist schon abgehakt.',{chips:['Was soll ich jetzt machen?']});
      if(/\b(erledigt|geschafft|fertig|abhaken)\b/.test(s))return out(open.length?'Was davon soll ich abhaken?':'Dann ist für heute alles geschafft. Stark.',{acts:open.slice(0,4).map(function(t){return {t:'do',kind:t.kind,id:t.id,name:t.name};})});
    }

    /* ---- Heute nicht, löschen, vergleichen ---- */
    if(!q&&/verschieb|auf morgen|erst morgen|heute (nicht|kein)|nicht heute|kein .* heute|überspring|weglass|auslass|ausblend/.test(s)){
      var sk=match(s,open);
      if(sk)return out(B(sk.name)+' ist für heute aus dem Plan.'+(sk.kind==='habit'&&sk.streak>1?' Deine Serie von '+sk.streak+' Tagen endet damit, wenn du es heute nicht doch noch machst.':''),{acts:[{t:'skip',ids:[sk.id],k:E.todayKey,name:sk.name,auto:true}],intent:'skip',chips:['Plan für heute']});
    }
    if(/\b(lösch|entfern)/.test(s))return out('Löschen mache ich nicht aus dem Chat, damit nichts aus Versehen verschwindet. Tipp in der Liste auf „Bearbeiten“, dort geht es.');
    if(/ oder /.test(s)){
      var hs=s.split(/ oder /).map(function(x){return match(x,open);}).filter(Boolean);
      if(hs.length>1&&hs[0].id!==hs[1].id){var rk=C.rank(hs,E.set,d),o1=rk[0],o2=rk[1];return out('Erst '+B(o1.name)+', dann '+B(o2.name)+'. '+(o1.f>=0.7?'Das passt jetzt besser zur Uhrzeit':'Das drängt mehr')+' und dauert etwa '+C.dur(o1.est)+'.',{intent:'now',ref:{id:o1.id,seen:[o1.id]},acts:[{t:'do',kind:o1.t.kind,id:o1.id,name:o1.name}],chips:['Warum?']});}
    }

    /* ---- Wie geht es dir ---- */
    function light(max){return C.rank(open,E.set,d).filter(function(x){return x.est<=max&&x.cat!=='bett'&&x.cat!=='verzicht';});}
    if(/krank|fieber|erkält|grippe|kopfschmerz|verletzt|schmerzen/.test(s)){
      var sp=open.filter(function(t){return /^(lauf|kraft|schwimm|ski|sauna|dusche)$/.test(C.cat(t.name));});
      return out('Gute Besserung. Dann ist heute Pause dran, das ist wichtiger als jede Serie.'+(sp.length?' Ich kann '+sp.map(function(t){return B(t.name);}).join(' und ')+' für heute ausblenden.':'')+' Trink genug und schlaf. Wird es schlimmer oder nicht besser, geh zum Arzt.',{acts:sp.length?[{t:'skip',ids:sp.map(function(t){return t.id;}),k:E.todayKey,label:'Sport heute ausblenden'}]:[],intent:'sick'});
    }
    if(/müde|erschöpft|kaputt|platt|schlapp|k\.? ?o\.?\b|ausgelaugt/.test(s)){
      r=light(15)[0];
      return out('Dann mach es dir heute leicht.'+(r?' Eine kleine Sache reicht: '+B(r.name)+', '+C.dur(r.est)+'. Danach darf Schluss sein.':' Es ist nichts Kleines offen, also gönn dir die Pause.')+' Und geh heute eher etwas früher ins Bett als '+E.set.sleep+' Uhr.',{acts:r?[{t:'do',kind:r.t.kind,id:r.id,name:r.name}]:[],intent:'mood'});
    }
    if(/keine? (lust|motivation|bock|antrieb)|unmotiviert|\bfaul\b|prokrast|aufschieb|nicht anfangen|aufraffen|motivier/.test(s)){
      r=light(25)[0]||C.rank(open,E.set,d)[0];
      return out('Die Lust kommt oft erst beim Machen.'+(r?' Nimm dir nur 5 Min. für '+B(r.name)+' vor. Wenn du danach aufhören willst, ist das okay.':' Gerade ist aber gar nichts offen, also alles gut.')+(E.years.length?' Du machst das auch für „'+E.years[0].text+'“.':''),{acts:r?[{t:'do',kind:r.t.kind,id:r.id,name:r.name}]:[],intent:'mood',ref:r?{id:r.id,seen:[r.id]}:null,chips:['Was anderes']});
    }
    if(/stress|überforder|zu ?viel|schaff(e)? (ich |das )?(alles )?nicht|druck|panik|angst vor/.test(s)){
      var top=C.rank(open.filter(function(t){return !t.optional;}),E.set,d).filter(function(x){return !x.spread&&x.cat!=='bett'&&x.cat!=='verzicht';}),keep=top.slice(0,2),rest=top.slice(2);
      return out('Einmal durchatmen. Du musst heute nicht alles schaffen.'+(keep.length?' Wichtig '+(keep.length>1?'sind':'ist')+' nur '+keep.map(function(x){return B(x.name);}).join(' und ')+', zusammen etwa '+C.dur(keep.reduce(function(a,x){return a+x.est;},0))+'.':'')+(rest.length?' Den Rest kann ich für heute ausblenden.':'')+' Wenn dich der Druck länger begleitet, sprich mit jemandem, dem du vertraust.',{acts:rest.length?[{t:'skip',ids:rest.map(function(x){return x.id;}),k:E.todayKey,label:'Rest heute ausblenden ('+rest.length+')'}]:[],intent:'mood'});
    }
    if(/traurig|einsam|schlecht drauf|geht.{0,8}(nicht gut|schlecht|mies)|\bdown\b|deprimiert/.test(s))return out('Tut mir leid, dass es dir gerade nicht gut geht. Die Liste kann heute warten.\n\nMagst du jemandem schreiben, der dir guttut, oder kurz rausgehen? Wenn es öfter so ist, rede mit jemandem darüber. Ich bin nur eine App und ersetze das nicht.',{intent:'mood'});

    /* ---- Dauer, Zeit, Zeitbudget ---- */
    if(/wie ?lange|wie ?viel zeit/.test(s)){
      var wm=match(s,T),nm=wm?wm.name:String(text).replace(/^.*?\b(brauche ich|dauert|dauern)\b/i,'').replace(/^\s*(für|zum|zur)\s+/i,'').replace(/^\s*(das|die|den|der|ein|eine|einen|mein|meine|meinen)\s+/i,'').replace(/[?.]/g,'').trim();
      if(nm.length>2)return out('Für '+B(nm)+' rechne ich mit etwa '+C.dur(C.guess(nm,wm&&wm.min))+'.'+(wm&&wm.kind==='goal'?' Stimmt das nicht, stellst du die Dauer beim Ziel selbst ein.':''),{intent:'dur',ref:wm?{id:wm.id}:null});
    }
    if(/wie ?viel uhr|wie spät|welcher tag|welches datum/.test(s))return out('Es ist '+C.WD[(d.getDay()+6)%7]+', '+d.getDate()+'.'+(d.getMonth()+1)+'., '+pad(d.getHours())+':'+pad(d.getMinutes())+' Uhr.');
    if(/^ wann |beste (uhr)?zeit|um wie ?viel uhr|welche uhrzeit|^ (kann|soll|schaffe?) ich (heute |jetzt |noch )/.test(s)){
      if(/schlaf|ins bett/.test(s))return out('Du hast '+E.set.sleep+' Uhr eingestellt, Aufstehen ist um '+E.set.wake+' Uhr. Fang am besten 45 Min. vorher an runterzufahren.');
      if(/aufsteh/.test(s))return out('Eingestellt ist '+E.set.wake+' Uhr. Schreib „Ich stehe um 6:30 auf“, wenn ich das ändern soll.');
      var tm=match(s,T),xn=tm||{id:'x',kind:'todo',per:'x',name:String(text).replace(/^(wann )?(soll|kann|könnte|muss|sollte|schaffe?) ich( am besten| heute| jetzt| noch)*/i,'').replace(/beste (uhr)?zeit (für|zum|um)?/i,'').replace(/[?.]/g,'').trim(),target:1,rem:1,left:1,streak:0,hist:[]};
      if(xn.name.length>2){var ww=C.when(xn,E.set,d);return out(ww.nowOk?'Jetzt passt gut für '+B(xn.name)+', etwa '+C.dur(ww.est)+'.':(ww.today&&ww.today.f>=0.6?B(xn.name)+' passt heute um '+C.clock(ww.today.t)+' am besten, etwa '+C.dur(ww.est)+'.':ww.next?'Heute nicht mehr. '+B(xn.name)+' geht am besten '+ww.next.day+' um '+C.clock(ww.next.t)+'.':'Dafür finde ich in den nächsten Tagen keine gute Zeit.'),{intent:'when',ref:tm?{id:tm.id,seen:[tm.id]}:null,chips:['Warum?']});}
    }
    var mi=minutes(s);
    if(mi&&/hab|zeit|übrig|frei|jetzt|lücke|pause|was (kann|soll|geht)|nur|schaff|bis|min/.test(s)&&!/schlaf/.test(s)){
      var left=mi,P=[];
      C.rank(open,E.set,d).forEach(function(x){if(x.cat==='bett'||x.cat==='verzicht'||x.f<0.25)return;var e=x.spread?2:x.est;if(e<=left&&P.length<(mi>=60?4:3)){P.push(x);left-=e+(e>10?5:0);}});
      if(!P.length){var sm=C.rank(open,E.set,d).filter(function(x){return x.cat!=='bett'&&x.cat!=='verzicht';})[0];return out(sm?'In '+C.dur(mi)+' wird nichts ganz fertig. Fang trotzdem mit '+B(sm.name)+' an, ein Anfang zählt.':'Für '+C.dur(mi)+' ist gerade nichts offen. Mach eine echte Pause ohne Handy.',{intent:'time'});}
      return out('In '+C.dur(mi)+' schaffst du:\n'+P.map(function(x){return '- '+B(x.name)+', '+(x.spread?'1 von '+x.t.rem+' offenen':C.dur(x.est)+(x.part?' davon':''));}).join('\n'),{intent:'time',ref:{id:P[0].id,seen:P.map(function(x){return x.id;})},acts:P.map(function(x){return {t:'do',kind:x.t.kind,id:x.id,name:x.name};}),chips:['Was anderes']});
    }

    /* ---- Stand, Plan, Jetzt ---- */
    if(/wie (läuft|lief|war|steht|stehe|gut|viel)|statistik|fortschritt|serie|streak|bilanz|auswert|rückblick|was hab(e)? ich .*(geschafft|gemacht)|meine? woche/.test(s)){
      var hm=match(s,T.filter(function(t){return t.kind==='habit';})),S0=hm&&E.stats().per.filter(function(x){return x.id===hm.id;})[0];
      if(S0)return out(B(hm.name)+': in den letzten 30 Tagen '+S0.q30+' % geschafft'+(hm.streak>1?', aktuelle Serie '+hm.streak+' Tage':'')+'.'+(hm.rem>0?' Heute ist es noch offen.':' Heute ist es erledigt.'),{intent:'stats',ref:{id:hm.id,seen:[hm.id]},acts:hm.rem>0?[{t:'do',kind:'habit',id:hm.id,name:hm.name}]:[],chips:['Wie läuft meine Woche?']});
      return stats();
    }
    for(var i=0;i<KB.length;i++)if(KB[i][0].test(s))return out(KB[i][1],{intent:'kb',chips:['Was soll ich jetzt machen?']});
    if(/plan|ablauf|struktur|was steht|liegt.*an|was muss ich|was hab(e)? ich .*(vor|offen)|aufgaben|noch offen|meinen? tag/.test(s))return planText(tom);
    if(/^ (und )?(jetzt|nun|was nun)[ ?]*$|was (ich )?(soll|kann|könnte|machen|muss|mach)|was jetzt|womit|als nächstes|langweil|vorschlag|idee|tipp|gut drauf|motiviert|energie/.test(s))return tom?planText(true):now([]);
    var lone=/^ (wie|warum|wieso|was|wer|wo|welche[rs]?|erklär|erzähl)\b/.test(s)?null:match(s,T);
    if(lone){var lw=C.when(lone,E.set,d);return out(B(lone.name)+(lone.rem>0?' ist noch offen'+(lone.target>1?' ('+(lone.target-lone.rem)+' von '+lone.target+')':'')+', '+(C.cat(lone.name)==='verzicht'?'hak es am Abend ab, wenn du durchgehalten hast.':'etwa '+C.dur(lw.est)+'. ')+(C.cat(lone.name)==='verzicht'?'':lw.nowOk?'Jetzt wäre eine gute Zeit.':lw.today?'Am besten um '+C.clock(lw.today.t)+'.':''):' ist schon erledigt.'),{intent:'task',ref:{id:lone.id,seen:[lone.id]},acts:lone.rem>0?[{t:'do',kind:lone.kind,id:lone.id,name:lone.name}]:[]});}
    return out('Das verstehe ich ohne echte KI leider nicht. Bei deinem Tag, deinen Zielen und Habits kann ich dir aber helfen.'+(E.ai?'':' Für freie Fragen kannst du oben eine echte KI verbinden.'),{intent:'none',chips:['Was soll ich jetzt machen?','Was kannst du?','Plan für heute']});
  }

  /* ---------- Echte KI: Claude über den eigenen Schlüssel ---------- */
  var KEY='habits-ai',MODEL='claude-haiku-5-5',URL='https://api.anthropic.com/v1/messages';
  function getKey(){try{return localStorage.getItem(KEY)||'';}catch(e){return '';}}
  function call(key,body){
    return fetch(URL,{method:'POST',headers:{'content-type':'application/json','x-api-key':key,'anthropic-version':'2023-06-01','anthropic-dangerous-direct-browser-access':'true'},body:JSON.stringify(body)}).then(function(r){
      return r.json().catch(function(){return {};}).then(function(j){
        if(r.ok)return j;
        var m=(j.error&&j.error.message)||'',t=r.status===401?'Der Schlüssel ist ungültig.':/credit|billing/i.test(m)?'Dein Guthaben bei Anthropic ist leer.':/workspace/i.test(m)?'Der Schlüssel gehört zu keinem Workspace. Erstell ihn neu und wähl dabei einen Workspace aus.':r.status===403?'Der Schlüssel darf das nicht.':r.status===429?'Gerade zu viele Anfragen. Versuch es gleich nochmal.':r.status>=500?'Die KI ist gerade überlastet.':'Die KI meldet einen Fehler ('+r.status+').';
        var e=new Error(t);e.code=r.status;throw e;
      });
    },function(){throw new Error('Keine Verbindung zur KI.');});
  }
  function connect(k){
    k=String(k||'').trim();
    if(!/^sk-ant-[\x21-\x7e]{10,}$/.test(k))return Promise.reject(new Error('Der Schlüssel beginnt mit „sk-ant-“. Kopier ihn nochmal ganz.'));
    return call(k,{model:MODEL,max_tokens:20,thinking:{type:'disabled'},messages:[{role:'user',content:'Antworte nur mit: ok'}]}).then(function(){try{localStorage.setItem(KEY,k);}catch(e){throw new Error('Der Schlüssel konnte nicht gespeichert werden.');}});
  }
  function system(E){
    var C=root.Coach,d=E.now,T=E.tasks(E.todayKey),p=C.plan(T,E.set,d,false),S=E.stats();
    var per={d:'heute',w:'diese Woche',m:'diesen Monat',x:'To-Do'};
    return 'Du bist der Coach in einer persönlichen Habit- und Ziele-App. Du hilfst beim Planen des Tages, beim Dranbleiben und beantwortest auch andere Fragen.\n'
      +'Stil: Deutsch, du, freundlich und direkt. Kurz: meist 2 bis 5 Sätze oder eine kurze Liste mit „- “. Nur **fett** als Formatierung, keine Überschriften, keine Tabellen, keine Emojis.\n'
      +'Beachte Uhrzeit, Wochentag, Dauer und Schlafenszeit. Erfinde keine Daten über die Person. Sag offen, wenn du etwas nicht weißt; du hast kein Internet und keinen Zugriff auf Kalender oder Wetter.\n'
      +'Du bist kein Arzt: bei Beschwerden nur allgemeine Hinweise und an eine Praxis verweisen. Keine Diät-, Kalorien- oder Gewichtsvorgaben. Klingt jemand nach Krise oder Selbstverletzung, geh nur darauf ein, warmherzig, und nenne Telefonseelsorge 0800 1110111 oder 116 123 und bei Gefahr 112.\n'
      +'Du kannst Aktionen vorschlagen. Die App zeigt sie als Knopf, ausgeführt wird erst beim Antippen. Behaupte also nie, du hättest etwas eingetragen. Schreib sie ans Ende, jede in eine eigene Zeile, höchstens 4, nur wenn sie wirklich helfen:\n'
      +'[[NEU|todo|1|Text]] oder [[NEU|tag|1|Text|Jahresziel]], [[NEU|woche|3|Text|Jahresziel]], [[NEU|monat|1|Text|Jahresziel]], [[NEU|jahr|1|Text]], [[NEU|habit|1|Text]] (Zahl = wie oft, Jahresziel nur falls passend und wörtlich aus der Liste)\n[[HAKEN|Kürzel]] hakt eine offene Aufgabe ab (Kürzel aus der Liste, nur wenn die Person sagt, dass sie erledigt ist)\n[[FREI|heute]] oder [[FREI|morgen]] plant ohne Schule\n[[PLAN|heute]] oder [[PLAN|morgen]] öffnet den Tagesplan\n\n'
      +'Jetzt: '+C.WD[(d.getDay()+6)%7]+', '+d.getDate()+'.'+(d.getMonth()+1)+'.'+d.getFullYear()+', '+pad(d.getHours())+':'+pad(d.getMinutes())+' Uhr. Aufstehen '+E.set.wake+', schlafen '+E.set.sleep+(E.set.busy.on?', Schule '+E.set.busy.from+' bis '+E.set.busy.to+' an '+E.set.busy.days.map(function(i){return C.WD[i];}).join(', ')+(E.set.off&&E.set.off[E.todayKey]?' (heute frei)':''):'')+'.\n'
      +'Jahresziele: '+(E.years.length?E.years.map(function(y){return y.text;}).join('; '):'keine')+'\n'
      +'Aufgaben (Kürzel: Name, Zeitraum, Stand, geschätzte Dauer):\n'+(T.length?T.slice(0,40).map(function(t,i){return 'A'+(i+1)+': '+t.name+', '+(t.kind==='habit'?'Habit heute':per[t.per])+', '+(t.rem?(t.target-t.rem)+' von '+t.target+' geschafft':'erledigt')+', '+C.dur(C.guess(t.name,t.min))+(t.streak>1?', Serie '+t.streak+' Tage':'')+(t.year?', für „'+t.year+'“':'');}).join('\n'):'keine')+'\n'
      +'Aktueller Planvorschlag der App: '+(p.rows.length?p.rows.map(function(r){return C.hm(r.from)+' '+(r.busy?r.label:r.t.name);}).join('; '):'leer')+'\n'
      +'Statistik: heute '+S.done+' von '+S.total+' Habits'+(S.quote!==null?', letzte 7 Tage '+S.quote+' %':'')+', Tages-Serie '+S.streak+'.';
  }
  function parse(txt,E){
    var acts=[],T=E.tasks(E.todayKey),P={todo:'todo',tag:'d',woche:'w',monat:'m',jahr:'y',habit:'habit'};
    var t=String(txt).replace(/\[\[([^\]]{1,240})\]\]/g,function(_,x){
      var a=x.split('|').map(function(v){return v.trim();});
      if(a[0]==='NEU'&&P[a[1]]&&a[3]){var y=a[4]&&E.years.filter(function(q){return q.text===a[4];})[0];acts.push({t:'add',per:P[a[1]],n:Math.max(1,Math.min(31,parseInt(a[2],10)||1)),text:a[3].slice(0,120),year:y?y.id:''});}
      else if(a[0]==='HAKEN'){var i=/^A(\d+)$/.exec(a[1]||''),k=i&&T[+i[1]-1];if(k&&k.rem>0)acts.push({t:'do',kind:k.kind,id:k.id,name:k.name});}
      else if(a[0]==='FREI')acts.push({t:'off',k:a[1]==='morgen'?E.tomorrowKey:E.todayKey,tom:a[1]==='morgen'});
      else if(a[0]==='PLAN')acts.push({t:'plan',tom:a[1]==='morgen'});
      return '';
    }).replace(/\n{3,}/g,'\n\n').trim();
    return {text:t,acts:acts.slice(0,4),chips:[],intent:'ai'};
  }
  function ask(text,hist,E){
    if(CRISIS.test(' '+String(text).toLowerCase()+' '))return Promise.resolve(crisis());   /* diese erste Antwort kommt immer fest aus der App */
    var msgs=[];
    hist.slice(-12).forEach(function(h){var role=h.r==='u'?'user':'assistant',l=msgs[msgs.length-1];if(!h.t)return;if(l&&l.role===role)l.content+='\n\n'+h.t;else msgs.push({role:role,content:h.t});});
    while(msgs.length&&msgs[0].role!=='user')msgs.shift();
    var l=msgs[msgs.length-1];if(l&&l.role==='user')l.content+='\n\n'+text;else msgs.push({role:'user',content:text});
    return call(getKey(),{model:MODEL,max_tokens:3000,output_config:{effort:'low'},system:system(E),messages:msgs}).then(function(j){
      if(j.stop_reason==='refusal')return {text:'Dabei kann ich dir nicht helfen. Frag mich gern etwas anderes.',acts:[],chips:[],intent:'ai'};
      var t=(j.content||[]).filter(function(b){return b.type==='text';}).map(function(b){return b.text;}).join('\n').trim();
      if(!t)throw new Error('Die KI hat keine Antwort geschickt.');
      return parse(t,E);
    });
  }
  root.CoachChat={local:local,ask:ask,connect:connect,connected:function(){return !!getKey();},disconnect:function(){try{localStorage.removeItem(KEY);}catch(e){}},label:function(a){
    return a.label||(a.t==='skip'?(a.name?a.name+' heute weglassen':'Heute ausblenden'):a.t==='add'?PN[a.per]+': '+a.text+(a.n>1?' ('+a.n+'×)':''):a.t==='do'?a.name+' abhaken':a.t==='off'?(a.tom?'Morgen':'Heute')+' ohne Schule':a.t==='plan'?(a.tom?'Plan für morgen öffnen':'Plan öffnen'):'Übernehmen');}};
})(typeof window!=='undefined'?window:globalThis);
