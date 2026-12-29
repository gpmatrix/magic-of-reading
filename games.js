// The 27 games. Each is RUN.<id>(box, score) and returns a cleanup function; STAGE.game() (stage.js) supplies both.
// Loaded before the main script: word lists, speak(), pick(), PICS and so on are looked up when a game starts.
const {RUN,GAME_ART}=(()=>{
  const {RB,TOY,A,esc,isVowel,mv,shake,hop,pop,fly,burst,ask,MSG,SPK,letter,timer,game,heroSVG,POP,still}=STAGE;
  const RUN={},def=(id,fn)=>{RUN[id]=game(id,fn)};
  const INK='stroke="#28306a" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
  const V=(w,h,s,c="")=>`<svg class="${c}" viewBox="0 0 ${w} ${h}" aria-hidden="true">${s}</svg>`;
  const pic=w=>typeof PICS!=="undefined"&&PICS[w]?`<svg class="g-pic" viewBox="0 0 100 100" aria-hidden="true">${PICS[w]}</svg>`:"";
  // small cells: keep words short enough to read, unless the list would run out
  const short=(max,need)=>{const p=pool();for(let m=innerWidth<560?max-1:max;m<14;m++){const q=p.filter(w=>w.length<=m);if(q.length>=need)return q}return p};
  const stars=(n,three,two)=>n>=three?3:n>=two?2:1;
  const slots=w=>w.split("").map(()=>`<span class="g-slot"></span>`).join("");
  const eyes=(x1,x2,y,r=4)=>[x1,x2].map(x=>`<circle cx="${x}" cy="${y}" r="${r}" fill="#28306a"/><circle cx="${x+r*.35}" cy="${y-r*.4}" r="${r*.38}" fill="#fff"/>`).join("");
  const at=(x,y,w,h,s)=>s.replace(/<svg[^>]*?viewBox="([^"]+)"[^>]*>/,(m,b)=>`<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="${b}" overflow="visible">`);
  const blush=(x1,x2,y,r=4)=>[x1,x2].map(x=>`<circle cx="${x}" cy="${y}" r="${r}" fill="#ff8f9c" opacity=".7"/>`).join("");

  // ---------- 1. Word Match: a shelf of little storybooks ----------
  const COVERS=[HERO_ART.star(30,34,15,"#fff"),`<path d="M30 50C14 40 10 31 14 24C18 17 27 19 30 26C33 19 42 17 46 24C50 31 46 40 30 50Z" fill="#fff"/>`,`<path d="M36 16A19 19 0 1 0 46 46A16 16 0 0 1 36 16Z" fill="#fff"/>`,`<g fill="#fff">${[0,72,144,216,288].map(a=>`<ellipse cx="30" cy="22" rx="7.500" ry="10" transform="rotate(${a} 30 34)"/>`).join("")}</g><circle cx="30" cy="34" r="5.500" fill="#ffc93c"/>`,`<path d="M12 44Q8 30 22 32Q26 18 38 26Q52 26 48 44Z" fill="#fff"/>`,`<path d="M12 46V24L22 32L30 18L38 32L48 24V46Z" fill="#fff"/>`];
  def("match",G=>{
    const words=pick(pool(),6),deck=shuffle([...words,...words]);let up=[],got=0,moves=0;
    G.score("0 moves");
    G.render(ask("Open two books. Find the words that match, and read each one out loud.",null,false)+
      `<div class="g-books">${deck.map((w,i)=>`<button class="g-book" data-i="${i}" style="--bk:${RB[i%6]};--i:${i}" aria-label="Closed book ${i+1}"><span class="bk-in"><span class="bk-cover">${V(60,68,COVERS[(i*5+(i>5?2:0))%6])}</span><span class="bk-page"><b style="--n:${w.length}">${esc(w)}</b></span></span></button>`).join("")}</div>`+MSG);
    G.prog(0,6);
    G.$$(".g-book").forEach(c=>c.addEventListener("click",()=>{
      if(c.classList.contains("open")||up.length===2)return;
      const w=deck[c.dataset.i];c.classList.add("open");c.setAttribute("aria-label",w);speak(w);up.push(c);
      if(up.length<2)return;
      moves++;G.score(moves+(moves===1?" move":" moves"));const [a,b]=up;
      if(deck[a.dataset.i]===deck[b.dataset.i]){up=[];got++;G.wait(()=>{[a,b].forEach(x=>{x.classList.add("matched");hop(x,20);burst(x,["★","♥"],7)});G.msg(`A match! ${w}`,"good");G.prog(got,6)},380);
        if(got===6)G.wait(()=>G.end(moves<=10?3:moves<=15?2:1,`You matched every book in ${moves} moves!`),1500)}
      else G.wait(()=>{[a,b].forEach(x=>{x.classList.remove("open");x.setAttribute("aria-label","Closed book "+(+x.dataset.i+1))});up=[]},950)}));
  });

  // ---------- 2. Build the Word: load the letters onto the word train ----------
  const ENGINE=V(130,110,`<path d="M12 84V26H58V84Z" fill="#e8524a" ${INK}/><path d="M4 26Q35 8 66 26Z" fill="#ffc93c" ${INK}/><rect x="22" y="36" width="26" height="22" rx="4" fill="#cdeafd" ${INK}/><path d="M56 48H104Q116 48 116 62V84H56Z" fill="#3f6fd0" ${INK}/><path d="M80 48V30H76V22H100V30H96V48Z" fill="#ffc93c" ${INK}/><path d="M112 74L128 92H104Z" fill="#8a92b8" ${INK}/>${eyes(84,102,63,4.500)}${blush(77,108,72,4)}<path d="M87 72Q93 78 99 72" fill="none" ${INK}/><path d="M12 84H112" ${INK}/><g class="whl"><circle cx="30" cy="92" r="14" fill="#fff" ${INK}/><path d="M30 80V104M18 92H42" ${INK}/></g><g class="whl"><circle cx="66" cy="95" r="11" fill="#fff" ${INK}/><path d="M66 86V104M57 95H75" ${INK}/></g><g class="whl"><circle cx="94" cy="95" r="11" fill="#fff" ${INK}/><path d="M94 86V104M85 95H103" ${INK}/></g>`,"t-engine");
  const WHEELS=V(80,24,`<g class="whl"><circle cx="20" cy="12" r="10" fill="#fff" ${INK}/><path d="M20 4V20M12 12H28" ${INK}/></g><g class="whl"><circle cx="60" cy="12" r="10" fill="#fff" ${INK}/><path d="M60 4V20M52 12H68" ${INK}/></g>`,"t-wheels");
  def("build",G=>{
    let round=0,right=0;const words=pick(pool().filter(w=>w.length>=2&&w.length<=6),6),total=words.length;G.score(`0/${total}`);
    function next(){
      if(round===total)return G.end(stars(right,6,4),`You sent ${right} word trains on their way!`);
      const w=words[round];let typed=0,busy=false;const L=mixed(w.split("").map((ch,i)=>({ch,i})),w);
      G.render(ask("Load the letters in order.",w)+
        `<div class="g-rail"><div class="g-train" style="--n:${w.length}">${w.split("").map((c,i)=>`<span class="g-wagon" style="--w:${RB[i%6]}"><span class="g-slot"></span>${WHEELS}</span>`).join("")}${ENGINE}</div></div>
        <div class="g-letters">${L.map((l,k)=>letter(l.ch,k)).join("")}</div>`+MSG);
      G.prog(round,total);speak(w);G.hear(()=>speak(w));
      const train=G.$(".g-train"),S=G.$$(".g-slot");
      train.classList.add("roll");mv(train,[{transform:"translateX(-105vw)"},{transform:"translateX(2%)",offset:.85},{transform:"none"}],{duration:1000,easing:"cubic-bezier(.2,.7,.3,1)"}).then(()=>train.classList.remove("roll"));
      G.$$(".g-let").forEach(b=>b.addEventListener("click",()=>{
        if(busy)return;const ch=L[b.dataset.k].ch;
        if(w[typed].toLowerCase()!==ch.toLowerCase()){shake(b);G.msg("Not that one yet. Listen again.","bad");return}
        const s=S[typed++];sayName(ch);const f=fly(b,s);b.classList.add("used");
        f.then(()=>{s.textContent=ch;s.className="g-slot full"+(isVowel(ch)?" vow":"");hop(s.parentNode,10)});
        if(typed===w.length){busy=true;right++;round++;G.score(`${right}/${total}`);
          G.wait(()=>{G.msg(`All aboard! ${w}`,"good");G.prog(round,total);speak(w)},480);
          G.wait(()=>{train.classList.add("roll","steam");mv(train,[{transform:"none"},{transform:"translateX(-14px)",offset:.15},{transform:"translateX(115vw)"}],{duration:1100,easing:"cubic-bezier(.6,0,.9,.6)",fill:"forwards"})},1400);
          G.wait(next,still()?1700:2500)}
      }))}
    next();
  });

  // ---------- 3. Word Swat: tap the word fly and the frog snaps it up ----------
  const WINGS=V(120,50,`<g class="wing l"><ellipse cx="38" cy="26" rx="30" ry="16" transform="rotate(20 38 26)" fill="#d9f0ff" ${INK}/></g><g class="wing r"><ellipse cx="82" cy="26" rx="30" ry="16" transform="rotate(-20 82 26)" fill="#d9f0ff" ${INK}/></g><circle cx="60" cy="38" r="13" fill="#6a4bc9" ${INK}/><circle cx="54" cy="35" r="5" fill="#fff"/><circle cx="66" cy="35" r="5" fill="#fff"/><circle cx="55" cy="36" r="2.400" fill="#28306a"/><circle cx="65" cy="36" r="2.400" fill="#28306a"/>`,"wings");
  const FROG=V(160,130,`<path d="M80 100L150 88Q158 104 146 112Q118 128 78 127Q18 126 6 108Q4 88 60 82Q110 78 134 84Z" fill="#7fd377" ${INK}/><ellipse cx="80" cy="82" rx="50" ry="32" fill="#45b552" ${INK}/><ellipse cx="36" cy="106" rx="18" ry="9" fill="#5cc767" ${INK}/><ellipse cx="124" cy="106" rx="18" ry="9" fill="#5cc767" ${INK}/><ellipse cx="80" cy="94" rx="30" ry="17" fill="#c9f2b4"/><circle cx="54" cy="36" r="19" fill="#45b552" ${INK}/><circle cx="106" cy="36" r="19" fill="#45b552" ${INK}/><circle cx="54" cy="34" r="11.500" fill="#fff"/><circle cx="106" cy="34" r="11.500" fill="#fff"/><circle cx="55" cy="35" r="6.500" fill="#28306a"/><circle cx="105" cy="35" r="6.500" fill="#28306a"/><circle cx="57.500" cy="32" r="2.500" fill="#fff"/><circle cx="107.500" cy="32" r="2.500" fill="#fff"/>${blush(38,122,66,6)}<path class="mouth" d="M52 66Q80 88 108 66" fill="none" stroke="#28306a" stroke-width="4" stroke-linecap="round"/><ellipse class="gulp" cx="80" cy="74" rx="16" ry="12" fill="#a8323a" ${INK}/>`);
  def("swat",G=>{
    let hits=0,misses=0,time=45,target,busy=false;const words=pick(pool(),12);G.score("0 swats");
    G.render(ask("Swat the fly that says",words[0])+timer+`<div class="g-pond"><div class="g-flies"></div><div class="g-tongue"><i></i></div><div class="g-frog">${FROG}</div></div>`+MSG);
    G.prog(0,12);G.time(1);
    const area=G.$(".g-flies"),frog=G.$(".g-frog"),tongue=G.$(".g-tongue"),bar=G.$(".g-tongue i");
    function deal(){busy=false;let t;do t=words[Math.floor(Math.random()*words.length)];while(t===target);target=t;G.$("#word").textContent=target;pop(G.$("#word"));
      area.innerHTML=shuffle([target,...pick(words.filter(w=>w!==target),8)]).map((w,i)=>`<button class="g-fly" style="--i:${i};--x:${i%3};--y:${Math.floor(i/3)};--jx:${(Math.random()*14-7).toFixed(1)}px;--jy:${(Math.random()*16-8).toFixed(1)}px"><span class="fl-in">${WINGS}<b>${esc(w)}</b></span></button>`).join("")}
    G.hear(()=>speak(target));
    area.addEventListener("click",e=>{const b=e.target.closest(".g-fly");if(!b||busy)return;const w=b.textContent.trim();
      if(w!==target){misses++;shake(b);b.classList.add("miss");G.msg(`That fly says "${w}". Find "${target}".`,"bad");return}
      busy=true;hits++;G.score(hits+(hits===1?" swat":" swats"));
      const f=frog.getBoundingClientRect(),r=b.getBoundingClientRect(),mx=f.left+f.width/2,my=f.top+f.height*.57,dx=r.left+r.width/2-mx,dy=r.top+r.height/2-my,len=Math.hypot(dx,dy),ang=Math.atan2(dy,dx)*180/Math.PI,p=tongue.parentNode.getBoundingClientRect();
      tongue.style.cssText=`left:${mx-p.left}px;top:${my-p.top}px;width:${len}px;transform:rotate(${ang}deg)`;frog.classList.add("open");
      mv(bar,[{transform:"scaleX(0)"},{transform:"scaleX(1)",offset:.35},{transform:"scaleX(1)",offset:.5},{transform:"scaleX(0)"}],{duration:420});
      G.wait(()=>{mv(b,[{transform:"none"},{transform:`translate(${-dx}px,${-dy}px) scale(.12) rotate(40deg)`}],{duration:210,easing:"ease-in",fill:"forwards"})},still()?0:200);
      G.wait(()=>{b.style.visibility="hidden";frog.classList.remove("open");hop(frog,18);G.msg("Gulp! "+target,"good");G.prog(Math.min(12,hits),12)},still()?0:430);
      G.wait(deal,still()?300:680)});
    deal();
    G.every(()=>{time--;G.time(time/45);if(time<=0)G.end(stars(hits,12,7),`The frog ate ${hits} word ${hits===1?"fly":"flies"}!`)},1000);
  });

  // ---------- 4. Word Bingo: words pop out of the bubble machine ----------
  const MACHINE=V(150,190,`<path d="M34 128H116L128 178Q75 190 22 178Z" fill="#e8524a" ${INK}/><path d="M28 118H122V132H28Z" fill="#ffc93c" ${INK}/><circle cx="75" cy="68" r="56" fill="#dff3ff" ${INK}/><g class="mballs">${[[48,96,"#e8524a"],[75,102,"#ffc93c"],[102,95,"#45b552"],[60,78,"#3f6fd0"],[90,78,"#7a55d6"],[40,72,"#f08a24"],[110,72,"#ff8fb0"],[75,60,"#19a7b8"]].map(([x,y,c],i)=>`<circle style="--i:${i}" cx="${x}" cy="${y}" r="13" fill="${c}" stroke="#28306a" stroke-width="2.500"/>`).join("")}</g><path d="M36 40Q48 22 68 20" stroke="#fff" stroke-width="7" stroke-linecap="round" fill="none"/><path d="M58 142H92V166Q75 172 58 166Z" fill="#7d2424" ${INK}/><path d="M54 12Q75 -4 96 12Z" fill="#ffc93c" ${INK}/>`);
  def("bingo",G=>{
    const board=pick(short(7,30),16),extra=pick(short(7,30).filter(w=>!board.includes(w)),6);let queue=shuffle([...board,...extra]),called=[],cur=null,over=false;const marked=new Set();
    G.score("0 marked");
    G.render(ask("Call a word, then find it on your card. Four in a line wins!",null,false)+
      `<div class="g-bingo"><div class="g-caller"><div class="g-mach">${MACHINE}</div><div class="g-ball" aria-live="polite"><b>?</b></div><button class="g-btn sun" id="call">Call a word</button><button class="g-hear small" id="hear" aria-label="Hear it again">${SPK}</button><div class="g-called" id="list"></div></div>
      <div class="g-card5"><div class="b-head" aria-hidden="true">${"MOR1".split("").map((c,i)=>`<span style="color:${["#ff9a92","#ffd76a","#9be39f","#a9cdff"][i]}">${c}</span>`).join("")}</div><div class="b-grid">${board.map((w,i)=>`<button class="g-bc" data-i="${i}" style="--n:${w.length};--i:${i}">${esc(w)}</button>`).join("")}</div></div></div>`+MSG);
    G.prog(0,4);
    const lines=[[0,5,10,15],[3,6,9,12]];for(let r=0;r<4;r++)lines.push([0,1,2,3].map(c=>r*4+c),[0,1,2,3].map(c=>c*4+r));
    const ball=G.$(".g-ball");G.hear(()=>cur&&speak(cur));
    G.$("#call").addEventListener("click",()=>{if(!queue.length||over)return;cur=queue.pop();called.push(cur);speak(cur);
      ball.style.setProperty("--b",TOY[called.length%TOY.length]);ball.innerHTML=`<b style="--n:${cur.length}">${esc(cur)}</b>`;ball.classList.add("on");
      hop(G.$(".g-mach"),8);mv(ball,[{transform:"translateY(-40px) scale(.2)"},{transform:"translateY(6px) scale(1.12)",offset:.6},{transform:"none"}],{duration:560,easing:POP});
      G.$("#list").innerHTML=called.slice(0,-1).slice(-6).map(w=>`<span>${esc(w)}</span>`).join("");G.msg("Find it on your card.")});
    G.$$(".g-bc").forEach(b=>b.addEventListener("click",()=>{const i=+b.dataset.i;if(over||marked.has(i))return;
      if(!called.includes(board[i])){shake(b);G.msg(`"${board[i]}" has not been called yet.`,"bad");return}
      b.classList.add("marked");marked.add(i);G.score(marked.size+" marked");pop(b);G.msg(board[i]+"!","good");
      G.prog(Math.max(...lines.map(l=>l.filter(k=>marked.has(k)).length)),4);
      const win=lines.find(l=>l.every(k=>marked.has(k)));
      if(win){over=true;win.forEach((k,j)=>G.wait(()=>{const c=G.$$(".g-bc")[k];c.classList.add("win");hop(c,22);burst(c,["★"],6)},j*150));speak("Bingo!");G.wait(()=>G.end(called.length<=8?3:called.length<=12?2:1,`Bingo in ${called.length} calls!`),1700)}}));
  });

  // ---------- 5. Boom Cards: which eggs hold a word, and which go boom? ----------
  const egg=(c,k)=>{const dots=`<g fill="#fff" opacity=".75"><circle cx="34" cy="44" r="7"/><circle cx="64" cy="34" r="6"/><circle cx="56" cy="62" r="8"/><circle cx="28" cy="78" r="6"/><circle cx="70" cy="86" r="7"/><circle cx="46" cy="98" r="5"/></g>`,shape=`<path d="M50 8C74 8 90 44 90 74C90 100 72 116 50 116C28 116 10 100 10 74C10 44 26 8 50 8Z" fill="${c}" ${INK}/>${dots}`,zig="M0 62L14 74L28 62L42 74L56 62L70 74L84 62L100 74";
    return `<span class="eg-bot">${V(100,124,`<clipPath id="eb${k}"><path d="${zig}V124H0Z"/></clipPath><g clip-path="url(#eb${k})">${shape}</g><path d="${zig.replace("M0 62L14 74","M11 71.500L14 74").replace("L100 74","L89 66")}" fill="none" ${INK}/>`)}</span><span class="eg-top">${V(100,124,`<clipPath id="et${k}"><path d="${zig}V0H0Z"/></clipPath><g clip-path="url(#et${k})">${shape}</g>`)}</span>`};
  const BOOM=V(120,110,`<path d="M60 6L70 26L92 14L88 38L114 42L96 58L112 78L86 78L84 102L62 88L42 106L36 82L8 84L24 62L4 44L30 38L26 14L50 26Z" fill="#ffc93c" ${INK}/><path d="M60 26L66 40L82 34L78 50L94 54L80 64L86 78L68 74L60 86L50 72L34 78L40 62L26 54L42 48L38 34L54 40Z" fill="#f08a24"/>${eyes(52,70,54,4)}<circle cx="61" cy="67" r="5" fill="#28306a"/>`);
  const CHEST=V(110,90,`<path d="M10 40V84H100V40Z" fill="#b5743a" ${INK}/><path d="M10 40Q10 10 55 10Q100 10 100 40Z" fill="#c98a4b" ${INK}/><path d="M10 40H100M28 14V84M82 14V84" ${INK}/><rect x="45" y="34" width="20" height="20" rx="4" fill="#ffc93c" ${INK}/><circle cx="55" cy="43" r="3" fill="#28306a"/>`);
  def("boom",G=>{
    const words=pick(pool(),13),deck=shuffle([...words.map(w=>({w})),{boom:1},{boom:1},{boom:1}]);let pts=0,bank=0,flipped=0,busy=false;
    G.render(ask("Crack an egg and read the word for 10 points. A boom egg loses your pile, so save it often.",null,false)+
      `<div class="g-pile"><span class="pl-now"><small>My pile</small><b id="pts">0</b></span><button class="g-btn sun" id="bank">Save my points</button><span class="pl-safe">${CHEST}<span><small>Safe</small><b id="safe">0</b></span></span></div>
      <div class="g-eggs">${deck.map((c,i)=>`<button class="g-egg" data-i="${i}" style="--i:${i}" aria-label="Egg ${i+1}">${egg(RB[(i*5+2)%6],i)}<span class="eg-in">${c.boom?BOOM:`<b style="--n:${c.w.length}">${esc(c.w)}</b>`}</span></button>`).join("")}</div>`+MSG);
    const paint=()=>{G.$("#pts").textContent=pts;G.$("#safe").textContent=bank;G.score(`${bank+pts} points`)};paint();G.prog(0,16);
    const check=()=>{if(flipped===16){busy=true;const t=bank+pts;G.wait(()=>G.end(t>=100?3:t>=50?2:1,`You kept ${t} points!`),1100)}};
    G.$("#bank").addEventListener("click",()=>{if(!pts||busy)return;const c=G.$(".pl-safe");fly(G.$(".pl-now"),c,{scale:.3}).then(()=>hop(c,14));bank+=pts;pts=0;paint();G.msg("Your points are safe!","good")});
    G.$$(".g-egg").forEach(c=>c.addEventListener("click",()=>{
      if(c.classList.contains("open")||busy)return;const d=deck[c.dataset.i];
      mv(c,[{transform:"none"},{transform:"rotate(-9deg)"},{transform:"rotate(9deg)"},{transform:"rotate(-6deg)"},{transform:"none"}],{duration:260});
      flipped++;busy=true;
      G.wait(()=>{busy=false;c.classList.add("open");c.setAttribute("aria-label",d.boom?"Boom":d.w);
        if(d.boom){c.classList.add("boom");pts=0;speak("Boom!");burst(c,["✸","●"],12);mv(G.$(".g-eggs"),[{transform:"none"},{transform:"translate(-7px,4px)"},{transform:"translate(6px,-4px)"},{transform:"translate(-3px,2px)"},{transform:"none"}],{duration:320});pop(G.$("#pts"));G.msg("Boom! That pile is gone.","bad")}
        else{pts+=10;speak(d.w);pop(G.$("#pts"));G.msg(`${d.w}, 10 points`,"good")}
        paint();G.prog(flipped,16);check()},still()?0:240)}));
  });

  // ---------- 6. Word Connect: sunny tokens against ladybugs ----------
  const TOK={1:V(60,60,`<circle cx="30" cy="30" r="27" fill="#ffc93c" stroke="#b97a00" stroke-width="3"/><circle cx="30" cy="30" r="20" fill="#ffdf7d"/>${eyes(23,37,27,3.600)}${blush(16,44,34,3.500)}<path d="M23 35Q30 42 37 35" fill="none" ${INK}/>`),2:V(60,60,`<circle cx="30" cy="30" r="27" fill="#e8524a" stroke="#8f231d" stroke-width="3"/><path d="M30 14V57" stroke="#28306a" stroke-width="3"/><path d="M8 18Q30 34 52 18Q44 3 30 3Q16 3 8 18Z" fill="#28306a"/><circle cx="22" cy="14" r="4.500" fill="#fff"/><circle cx="38" cy="14" r="4.500" fill="#fff"/><circle cx="23" cy="15" r="2" fill="#28306a"/><circle cx="37" cy="15" r="2" fill="#28306a"/><g fill="#28306a"><circle cx="18" cy="35" r="4"/><circle cx="42" cy="35" r="4"/><circle cx="21" cy="48" r="3.500"/><circle cx="39" cy="48" r="3.500"/></g>`)};
  def("connect",G=>{
    const cols=pick(short(6,12),7),R=6,grid=Array.from({length:R},()=>Array(7).fill(0));let target,busy=false,moves=0;
    G.score("0 tokens");
    G.render(ask("Drop your sun under the word",cols[0])+`<div class="g-c4"><div class="c4-top">${cols.map((w,c)=>`<button class="c4-w" data-c="${c}" style="--n:${w.length}">${esc(w)}</button>`).join("")}</div><div class="c4-grid">${grid.map((r,ri)=>r.map((_,ci)=>`<span class="c4-h" data-k="${ri}_${ci}"></span>`).join("")).join("")}</div></div>`+MSG);
    G.prog(0,4);const cell=(r,c)=>G.$(`[data-k="${r}_${c}"]`);
    const aim=()=>{target=cols[Math.floor(Math.random()*7)];const w=G.$("#word");w.textContent=target;pop(w);speak(target)};
    function drop(c,p){for(let r=R-1;r>=0;r--)if(!grid[r][c]){grid[r][c]=p;const h=cell(r,c);h.innerHTML=TOK[p];const s=h.offsetHeight+6;mv(h.firstChild,[{transform:`translateY(${-(r+1)*s}px)`,easing:"cubic-bezier(.5,0,.9,.6)"},{transform:"none",offset:.62,easing:"ease-out"},{transform:`translateY(${-s*.28}px)`,offset:.8,easing:"ease-in"},{transform:"none"}],{duration:260+r*60});return r}return -1}
    function run(p,n){for(let r=0;r<R;r++)for(let c=0;c<7;c++)if(grid[r][c]===p)for(const[dr,dc]of [[0,1],[1,0],[1,1],[1,-1]]){let k=1;while(k<n&&grid[r+dr*k]&&grid[r+dr*k][c+dc*k]===p)k++;if(k===n)return Array.from({length:n},(_,i)=>cell(r+dr*i,c+dc*i))}return null}
    const cheer=l=>l.forEach((h,i)=>G.wait(()=>{h.classList.add("win");hop(h.firstChild,16)},i*110));
    G.hear(()=>speak(target));
    G.$(".c4-top").addEventListener("click",e=>{const b=e.target.closest(".c4-w");if(!b||busy)return;const c=+b.dataset.c;
      if(cols[c]!==target){shake(b);G.msg(`That column says "${cols[c]}". Find "${target}".`,"bad");return}
      if(drop(c,1)<0){G.msg("That column is full. Here is a new word.");aim();return}
      busy=true;moves++;G.score(moves+(moves===1?" token":" tokens"));G.msg("Nice reading!","good");G.prog(run(1,4)?4:run(1,3)?3:run(1,2)?2:1,4);
      const w=run(1,4);if(w){G.wait(()=>cheer(w),500);return G.wait(()=>G.end(moves<=6?3:moves<=9?2:1,"Four suns in a row. You win!"),1800)}
      G.wait(()=>{let free=[...Array(7).keys()].filter(c=>!grid[0][c]);if(free.length)drop(free[Math.floor(Math.random()*free.length)],2);
        const l=run(2,4);if(l){cheer(l);return G.wait(()=>G.end(1,"The ladybugs got four first. Try again!"),1500)}
        free=[...Array(7).keys()].filter(c=>!grid[0][c]);if(!free.length)return G.wait(()=>G.end(2,"The board is full. Good reading!"),800);
        G.wait(()=>{busy=false;aim()},450)},750)});
    aim();
  });

  // ---------- 7. Color by Word: dip the brush and paint the picture ----------
  const ART=[ // 1 = main color, 2 = second color, 0 = background
    {n:"a heart",m:["#e8524a","#2f9a41","#bfe0fb"],r:["00000000","01100110","11111111","11111111","01111110","00111100","00022000","00022000"]},
    {n:"a fish",m:["#f08a24","#ffc93c","#8fd0f5"],r:["00000000","00111002","01111122","11111222","11111222","01111122","00111002","00000000"]},
    {n:"a house",m:["#e8524a","#ffc93c","#bfe6b4"],r:["00011000","00111100","01111110","11111111","02222220","02200220","02200220","02200220"]},
    {n:"a flower",m:["#d6457f","#2f9a41","#cdeafd"],r:["00111100","01111110","01111110","00111100","00022000","02022020","00222200","00022000"]},
    {n:"a sailboat",m:["#ffc93c","#7a55d6","#a9dcf7"],r:["00010000","00011000","00011100","00011110","00010000","22222222","02222220","00222200"]},
    {n:"a mushroom",m:["#e8524a","#f3c58a","#c5ecc0"],r:["00111100","01111110","11111111","11111111","00022000","00022000","00022000","00222200"]}];
  def("color",G=>{
    const art=ART[Math.floor(Math.random()*ART.length)],w=pick(short(5,8),3),cells=art.r.join("").split("").map(v=>v==="1"?0:v==="2"?1:2),total=64;let sel=0,filled=0,painting=false,at=[0,0];
    const pot=c=>V(70,64,`<path d="M10 20H60L55 56Q35 64 15 56Z" fill="#fff" ${INK}/><ellipse cx="35" cy="20" rx="25" ry="9" fill="${c}" ${INK}/><path d="M18 26Q20 42 24 27Q28 36 31 28Q36 48 40 28" fill="${c}" stroke="${c}" stroke-width="5" stroke-linejoin="round"/>`);
    G.score(`0/${total}`);
    G.render(ask("Pick a paint pot, then paint every square with that word. You can drag!",null,false)+
      `<div class="g-paint"><div class="g-pots" role="radiogroup" aria-label="Paint pots">${w.map((x,i)=>`<button class="g-pot ${i?"":"on"}" role="radio" aria-checked="${!i}" data-i="${i}">${pot(art.m[i])}<b>${esc(x)}</b></button>`).join("")}</div>
      <div class="g-canvas">${cells.map((k,i)=>`<button data-i="${i}" style="--n:${w[k].length}">${esc(w[k])}</button>`).join("")}</div></div>`+MSG);
    G.prog(0,total);const pots=G.$$(".g-pot"),cv=G.$(".g-canvas");
    const choose=i=>{sel=i;pots.forEach((p,j)=>{p.classList.toggle("on",j===i);p.setAttribute("aria-checked",j===i)});hop(pots[i],10);speak(w[i])};
    pots.forEach((p,i)=>p.addEventListener("click",()=>choose(i)));
    function paint(b,drag){if(!b||b.classList.contains("full"))return;const k=cells[b.dataset.i];
      if(k!==sel){if(drag)return;shake(b);G.msg(`That says "${w[k]}". Your paint says "${w[sel]}".`,"bad");return}
      b.classList.add("full");b.style.setProperty("--p",art.m[k]);pop(b);filled++;G.score(`${filled}/${total}`);if(filled%8===0)G.prog(filled,total);
      if(cells.every((c,i)=>c!==sel||cv.children[i].classList.contains("full"))){pots[sel].classList.add("empty");
        if(filled===total){cv.classList.add("finished");G.msg(`It's ${art.n}!`,"good");speak(`It's ${art.n}!`);burst(cv,["★","♥","●"],16);hop(cv,16);G.wait(()=>G.end(3,`You painted ${art.n}!`),1900)}
        else{G.msg(`Every "${w[sel]}" is painted!`,"good");const n=[0,1,2].find(j=>!pots[j].classList.contains("empty"));G.wait(()=>choose(n),500)}}}
    cv.addEventListener("pointerdown",e=>{const b=e.target.closest("button");if(!b)return;if(b.hasPointerCapture&&b.hasPointerCapture(e.pointerId))b.releasePointerCapture(e.pointerId);painting=true;at=[e.clientX,e.clientY];paint(b)});
    cv.addEventListener("pointermove",e=>{if(!painting)return;const [x,y]=at,dx=e.clientX-x,dy=e.clientY-y,n=Math.max(1,Math.ceil(Math.hypot(dx,dy)/12));at=[e.clientX,e.clientY];
      for(let i=1;i<=n;i++){const el=document.elementFromPoint(x+dx*i/n,y+dy*i/n);if(el&&el.parentNode===cv)paint(el,true)}}); // a fast stroke still paints every square it crossed
    cv.addEventListener("click",e=>{if(e.detail===0)paint(e.target.closest("button"))}); // keyboard
    const up=()=>painting=false;addEventListener("pointerup",up);addEventListener("pointercancel",up);
    return ()=>{removeEventListener("pointerup",up);removeEventListener("pointercancel",up)};
  });

  // ---------- 8. Word Hunt: find the word lantern before the snail gets home ----------
  def("hunt",G=>{
    let round=0,found=0,tick=0;const rounds=shuffle(SENTENCES).slice(0,6);G.score("0/6");
    function next(){
      if(round===6)return G.end(stars(found,6,4),`You lit ${found} of 6 lanterns!`);
      const s=rounds[round],parts=s.split(" "),lv=pool().map(x=>x.toLowerCase()),c=parts.filter(p=>lv.includes(p.toLowerCase())),from=c.length?c:parts.filter(p=>p.length>2),target=from[Math.floor(Math.random()*from.length)]||parts[0];
      let time=100,done=false;sessionWords.push(target.toLowerCase());
      G.render(ask("Light the lantern that says",target)+timer+`<div class="g-lanterns">${parts.map((p,i)=>`<button class="g-lan" style="--i:${i};--l:${RB[i%6]}"><b>${esc(p)}</b></button>`).join("")}</div>`+MSG);
      G.prog(round,6);G.time(1);speak(target);G.hear(()=>speak(target));
      const L=G.$$(".g-lan"),is=b=>b.textContent.toLowerCase()===target.toLowerCase();
      const end=ok=>{done=true;G.stopEvery(tick);if(ok)found++;G.score(`${found}/6`);round++;G.prog(round,6);G.wait(next,ok?1900:2200)};
      L.forEach(b=>b.addEventListener("click",()=>{if(done)return;
        if(!is(b)){shake(b);G.msg(`That lantern says "${b.textContent}".`,"bad");return}
        b.classList.add("lit","hit");hop(b,18);burst(b,["★"],8);G.msg("You found it!","good");speak(s);L.forEach((x,i)=>G.wait(()=>x.classList.add("lit"),250+i*170));end(true)}));
      tick=G.every(()=>{if(done)return;time--;G.time(time/100);if(time<=0){L.filter(is).forEach(b=>b.classList.add("lit","hit"));G.msg(`The snail got home. The word was "${target}".`,"bad");end(false)}},140);
    }
    next();
  });

  // ---------- 9. Syllable Balloons: hot-air balloons drift up through the clouds ----------
  const balloon=(n,c,d)=>V(120,190,`<path d="M42 116L50 152M78 116L70 152" stroke="#28306a" stroke-width="2.500"/><path d="M60 6C96 6 116 32 114 60C112 88 88 102 80 122H40C32 102 8 88 6 60C4 32 24 6 60 6Z" fill="${c}" ${INK}/><path d="M40 10C20 26 20 86 46 121H54C36 82 36 34 50 7ZM80 10C100 26 100 86 74 121H66C84 82 84 34 70 7Z" fill="${d}"/><path d="M40 122H80L77 130H43Z" fill="#fff" ${INK}/><rect x="43" y="150" width="34" height="28" rx="6" fill="#c98a4b" ${INK}/><path d="M44 160H76" stroke="#8d5a2d" stroke-width="2.500"/><circle cx="60" cy="62" r="29" fill="#fff" stroke="#28306a" stroke-width="3"/><text x="60" y="77" text-anchor="middle" font-family="Fredoka,sans-serif" font-weight="700" font-size="42" fill="#28306a">${n}</text>`);
  def("balloons",G=>{
    const rounds=shuffle(SYL_WORDS).slice(0,8),C=[["#e8524a","#ff8d84"],["#3f6fd0","#7ea6f2"],["#ffc93c","#ffe08a"],["#45b552","#86dc8a"],["#8a4fd0","#b98cf0"],["#f08a24","#ffb869"]];let i=0,right=0,misses=0;G.score("0/8");
    function next(){
      if(i===8)return G.end(misses===0?3:misses<=3?2:1,`You popped the right balloon for ${right} words!`);
      const [w,n,emo]=rounds[i],parts=(SYL_SPLIT[w]||w).split("-");let done=false;sessionWords.push(w);
      G.render(ask("Say it and clap the parts. How many claps?",null)+`<div class="g-sky"><div class="g-wordcloud"><span class="wc-pic">${pic(w)||emo}</span><b class="wc-w">${esc(w)}</b></div>
        ${shuffle([1,2,3,4]).map((k,j)=>`<button class="g-bal" data-n="${k}" style="--j:${j};--y:${[[4,26,10,30],[24,6,30,8],[12,30,2,22]][i%3][j]}" aria-label="${k} ${k===1?"clap":"claps"}"><span class="bl-in">${balloon(k,...C[(j+i)%6])}</span></button>`).join("")}</div>`+MSG);
      G.prog(i,8);speak(w);G.hear(()=>speak(w));
      G.$(".g-sky").addEventListener("click",e=>{const b=e.target.closest(".g-bal");if(!b||done)return;const inn=b.firstElementChild;
        if(+b.dataset.n!==n){misses++;shake(inn);G.msg(`Not ${b.dataset.n}. Clap it again: ${w}.`,"bad");speak(w);return}
        done=true;right++;i++;G.score(`${right}/8`);G.$(".g-sky").classList.add("won");b.classList.add("yes");burst(b,["♥","★"],12);
        mv(inn,[{transform:"none"},{transform:"scale(1.2)",offset:.25},{transform:"translateY(-90vh) scale(.8)"}],{duration:1900,easing:"ease-in",fill:"forwards"});
        G.$(".wc-w").innerHTML=parts.map((p,k)=>`<span class="clap" style="--k:${k}">${esc(p)}</span>`).join("");
        G.msg(`${n} ${n===1?"clap":"claps"}! ${w}`,"good");speak(parts.join(", ")+". "+w);G.prog(i,8);G.wait(next,2500)});
    }
    next();
  });

  // ---------- 10. Word Ships ----------
  const FLAME=`<svg class="fx-f" viewBox="0 0 40 40" aria-hidden="true"><path d="M20 3Q32 14 31 26Q30 37 20 37Q10 37 9 26Q9 19 14 14Q16 20 19 19Q22 12 20 3Z" fill="#f08a24"/><path d="M20 17Q27 24 26 30Q24 36 20 36Q15 36 14 30Q14 26 17 23Q19 26 20 25Q22 22 20 17Z" fill="#ffc93c"/></svg>`;
  def("ships",G=>{
    const N=8,mk=()=>Array.from({length:N},()=>Array(N).fill(null));
    const wordsFor=()=>{const p=pool().filter(w=>w.length>=2&&w.length<=5&&!w.includes("'")),out=[];for(const l of [5,4,4,3,3])out.push(shuffle(p.filter(w=>w.length===l&&!out.includes(w)))[0]||shuffle(p.filter(w=>!out.includes(w)))[0]);return out};
    const mine=wordsFor(),theirs=wordsFor();sessionWords.push(...mine,...theirs);
    let my=mk(),foe=mk(),myShots=mk(),foeShots=mk(),myShips={},foeShips={},phase="place",sel=0,vert=false,shots=0,busy=false,hover=null,fresh="",targets=[];
    const cells=(r,c,l,v)=>Array.from({length:l},(_,i)=>[r+(v?i:0),c+(v?0:i)]),fits=(g,r,c,l,v)=>cells(r,c,l,v).every(([a,b])=>a<N&&b<N&&!g[a][b]);
    const put=(g,S,w,r,c,v)=>{const cs=cells(r,c,w.length,v);cs.forEach(([a,b],i)=>g[a][b]={w,ch:w[i],i,v});S[w]={cells:cs,hits:0}};
    const scatter=(g,S,ws)=>ws.forEach(w=>{for(let k=0;k<400;k++){const v=Math.random()<.5,r=Math.floor(Math.random()*N),c=Math.floor(Math.random()*N);if(fits(g,r,c,w.length,v)){put(g,S,w,r,c,v);break}}});
    const sunk=(S,w)=>S[w]&&S[w].hits===S[w].cells.length,allPlaced=()=>mine.every(w=>myShips[w]);
    scatter(foe,foeShips,theirs);
    G.render(`<div class="g-ask" id="tip"><p></p></div><div class="g-ships" data-ph="place"><section class="g-sea-b foe"><h3>Kyle's sea</h3><div class="g-sea" id="foe"></div></section><section class="g-sea-b mine"><h3>Your sea</h3><div class="g-sea" id="mine"></div></section></div><div class="g-dock" id="dock"></div>`+MSG);
    const mineEl=G.$("#mine"),foeEl=G.$("#foe"),dock=G.$("#dock"),tip=t=>{G.$("#tip p").textContent=t};
    const hull=g=>`ship ${g.v?"v":"h"} ${g.i===0?"bow":g.i===g.w.length-1?"stern":""}`;
    function cell(r,c,g,shot,ships,showAll,key){let k="g-cell",t="";const down=g&&sunk(ships,g.w);
      if(g&&(showAll||shot)){t=`<b>${esc(g.ch)}</b>`;k+=showAll||down?" "+hull(g):" bit";if(shot){k+=" hit";if(!down)t+=FLAME}if(down)k+=" sunk"}else if(shot)k+=" miss";
      if(fresh===key+r+"_"+c)k+=" fresh";return [k,t]}
    function drawMine(){let h="";for(let r=0;r<N;r++)for(let c=0;c<N;c++){let [k,t]=cell(r,c,my[r][c],foeShots[r][c],myShips,true,"m");
        if(phase==="place"&&hover){const j=hover.findIndex(([a,b])=>a===r&&b===c);if(j>=0&&!my[r][c]){k+=hover.ok?" preview":" nope";t=`<b>${esc(mine[sel][j])}</b>`}}
        h+=`<button class="${k}" data-r="${r}" data-c="${c}" aria-label="row ${r+1} column ${c+1}" ${phase==="place"?"":"tabindex=-1"}>${t}</button>`}mineEl.innerHTML=h}
    function drawFoe(){let h="";for(let r=0;r<N;r++)for(let c=0;c<N;c++){const s=myShots[r][c],[k,t]=cell(r,c,foe[r][c],s,foeShips,false,"f");h+=`<button class="${k}" data-r="${r}" data-c="${c}" aria-label="row ${r+1} column ${c+1}" ${s?"disabled":""}>${t}</button>`}foeEl.innerHTML=h}
    function drawDock(){
      if(phase==="place"){tip("Pick a word ship, then tap the sea to park it.");
        dock.innerHTML=`<div class="g-fleet">${mine.map((w,i)=>`<button class="g-boat ${myShips[w]?"parked":""} ${i===sel?"on":""}" data-i="${i}">${w.split("").map(c=>`<span>${esc(c)}</span>`).join("")}</button>`).join("")}</div><div class="g-row"><button class="g-btn" id="rot">${vert?"Turn sideways":"Turn up and down"}</button><button class="g-btn" id="auto">Park them for me</button><button class="g-btn sun" id="go" ${allPlaced()?"":"disabled"}>Set sail</button></div>`;
        dock.querySelectorAll(".g-boat").forEach(b=>b.addEventListener("click",()=>{sel=+b.dataset.i;speak(mine[sel]);drawDock()}));
        G.$("#rot").addEventListener("click",()=>{vert=!vert;drawDock()});
        G.$("#auto").addEventListener("click",()=>{my=mk();myShips={};scatter(my,myShips,mine);hover=null;drawMine();drawDock()});
        G.$("#go").addEventListener("click",()=>{phase="battle";hover=null;G.$(".g-ships").dataset.ph="battle";tip("Tap a square in Kyle's sea. A letter means you hit a word ship.");G.msg("");draw()})}
      else dock.innerHTML=`<div class="g-fleet small">${theirs.map(w=>`<span class="g-boat ${sunk(foeShips,w)?"down":""}">${w.split("").map((c,i)=>{const [a,b]=foeShips[w].cells[i];return `<span>${myShots[a][b]?esc(c):"?"}</span>`}).join("")}</span>`).join("")}</div>`}
    function draw(){drawMine();drawFoe();drawDock();const n=theirs.filter(w=>sunk(foeShips,w)).length;G.score(`${n}/5 found`);G.prog(n,5)}
    const at=e=>{const d=e.target.closest(".g-cell");return d&&[+d.dataset.r,+d.dataset.c,d]};
    mineEl.addEventListener("pointermove",e=>{if(phase!=="place"||e.pointerType==="touch")return;const p=at(e);if(!p)return;const w=mine[sel],h=cells(p[0],p[1],w.length,vert);if(myShips[w]){if(hover){hover=null;drawMine()}return}h.ok=fits(my,p[0],p[1],w.length,vert);if(!hover||hover[0][0]!==p[0]||hover[0][1]!==p[1]){hover=h;drawMine()}});
    mineEl.addEventListener("pointerleave",()=>{if(hover){hover=null;drawMine()}});
    // the board is redrawn under the pointer, so place on pointerup instead of click; keyboard still sends click with detail 0
    const place=p=>{const w=mine[sel];if(myShips[w])return G.msg(`"${w}" is already parked. Pick another ship.`,"bad");
      if(!fits(my,p[0],p[1],w.length,vert)){shake(p[2]);return G.msg("It doesn't fit there. Try another square, or turn it.","bad")}
      put(my,myShips,w,p[0],p[1],vert);fresh="";speak(w);G.msg(`${w} is parked.`,"good");const n=mine.findIndex(x=>!myShips[x]);if(n>=0)sel=n;hover=null;drawMine();drawDock()};
    mineEl.addEventListener("pointerup",e=>{if(phase!=="place")return;const p=at(e);if(p)place(p)});
    mineEl.addEventListener("click",e=>{if(phase==="place"&&e.detail===0){const p=at(e);if(p)place(p)}});
    function kyle(){let r,c;for(let k=0;k<900;k++){if(targets.length)[r,c]=targets.pop();else{r=Math.floor(Math.random()*N);c=Math.floor(Math.random()*N)}if(!foeShots[r][c])break}
      foeShots[r][c]=1;fresh=`m${r}_${c}`;const g=my[r][c];
      if(g){myShips[g.w].hits++;[[1,0],[-1,0],[0,1],[0,-1]].forEach(([a,b])=>{const y=r+a,x=c+b;if(y>=0&&x>=0&&y<N&&x<N&&!foeShots[y][x])targets.push([y,x])});
        if(sunk(myShips,g.w)){G.msg(`Kyle found your "${g.w}".`);speak("I found your "+g.w)}else G.msg(`Kyle hit the ${g.ch} in one of your words.`)}
      else G.msg("Kyle missed. Your turn!");
      drawMine();if(mine.every(w=>sunk(myShips,w))){phase="over";G.wait(()=>G.end(1,"Kyle found your whole fleet. Try again!"),900)}}
    foeEl.addEventListener("click",e=>{if(phase!=="battle"||busy)return;const p=at(e);if(!p||p[2].disabled)return;const [r,c]=p;myShots[r][c]=1;shots++;fresh=`f${r}_${c}`;busy=true;const g=foe[r][c];
      if(g){foeShips[g.w].hits++;sayLetter(g.ch);if(sunk(foeShips,g.w)){G.msg(`You found "${g.w}"! Read it out loud.`,"good");G.wait(()=>speak(g.w),600)}else G.msg(`A hit! The letter ${g.ch}. Which word could it be?`,"good")}
      else G.msg("Splash. Nothing there.");
      draw();if(theirs.every(w=>sunk(foeShips,w))){phase="over";return G.wait(()=>G.end(shots<=30?3:shots<=42?2:1,`You found all five word ships in ${shots} shots!`),1300)}
      G.wait(()=>{kyle();busy=false},950)});
    draw();
  });

  // ---------- 11. Living Flash Cards: turn the page and the word comes to life ----------
  def("living",G=>{
    const deck=shuffle(LIVE_WORDS);let i=0,seen=0,raf=0,open=false;const D=Math.min(2,window.devicePixelRatio||1),read=new Set();
    G.render(ask("Say the sound, then tap the page to bring the word to life.")+
      `<div class="g-popbook"><button class="pb-flip" id="lc" aria-label="Turn the page"><span class="pb-in"><span class="pb-front"><b id="ll"></b><i id="ls"></i></span><span class="pb-back"><canvas id="lcv" width="${800*D}" height="${440*D}"></canvas><b id="lw"></b><em id="lcap"></em></span></span></button></div>
      <div class="g-row"><button class="g-btn" id="prev">Back</button><button class="g-btn sun" id="next">Next card</button></div>`+MSG);
    const cv=G.$("#lcv"),k=cv.getContext("2d"),flip=G.$("#lc"),front=w=>LIVE[w].front||w[0];
    const say=w=>{const s=LIVE[w].letterSound;sayLetter(s?Object.keys(SOUND).find(x=>SOUND[x]===s)||front(w):front(w))};
    const paint=t=>{k.save();k.scale(D,D);LIVE[deck[i]].draw(k,t,800,440);k.restore()};
    function show(){cancelAnimationFrame(raf);open=false;const w=deck[i],L=LIVE[w];flip.classList.remove("open");G.$("#ll").textContent=front(w);G.$("#ls").textContent=L.sub||"";G.$("#lw").textContent=w;G.$("#lcap").textContent=L.caption||"";G.$(".pb-back").classList.toggle("cap",!!L.caption);
      G.$(".pb-front").style.background=`linear-gradient(160deg,${L.bg[0]},${L.bg[1]})`;G.score(`${i+1}/${deck.length}`);G.prog(i,deck.length);G.$("#prev").disabled=i===0;say(w)}
    flip.addEventListener("click",()=>{if(open)return;open=true;const w=deck[i];if(!read.has(w)){read.add(w);seen++}flip.classList.add("open");
      G.wait(()=>{if(!open)return;const t0=performance.now();speak(w);G.wait(()=>open&&speak(LIVE[w].sound),950);paint(0);if(still()){paint(2600);return}
        const loop=now=>{if(G.dead)return;paint(now-t0);raf=requestAnimationFrame(loop)};raf=requestAnimationFrame(loop)},still()?0:300)});
    G.hear(()=>open?speak(LIVE[deck[i]].caption||deck[i]):say(deck[i]));
    const turn=d=>{i+=d;show();mv(flip,[{transform:`translateX(${d*40}px) rotate(${d*2}deg)`,opacity:.2},{transform:"none",opacity:1}],{duration:320})};
    G.$("#next").addEventListener("click",()=>{if(i<deck.length-1)turn(1);else G.end(seen>=deck.length?3:seen>=deck.length/2?2:1,`You brought ${seen} words to life!`)});
    G.$("#prev").addEventListener("click",()=>{if(i>0)turn(-1)});
    sessionWords.push(...deck);show();
    return ()=>cancelAnimationFrame(raf);
  });

  // ---------- 12. Kyle's Trail: pick the right sign at every fork ----------
  const TENT=V(130,100,`<path d="M65 10L122 90H8Z" fill="#f08a24" ${INK}/><path d="M65 10L86 90H44Z" fill="#ffe0a3" ${INK}/><path d="M65 10V-2M65 0L84 6L65 12" fill="#e8524a" ${INK}/>`);
  def("trail",G=>{
    const rounds=shuffle(TRAIL_WORDS.filter((w,i,a)=>a.findIndex(x=>x[0]===w[0])===i)).slice(0,5);let ri=0,solved=0,misses=0;G.score("0/5");
    function next(){
      if(ri===5)return G.end(misses===0?3:misses<=3?2:1,`Kyle hiked ${solved} trails!`);
      const [w,clue]=rounds[ri];let typed=0,busy=false;sessionWords.push(w);
      G.render(ask(esc(clue[0].toUpperCase()+clue.slice(1))+".")+`<div class="g-hike" style="--n:${w.length}"><div class="hk-clue">${pic(w)?`<span class="hk-pic">${pic(w)}</span>`:""}</div><div class="hk-path"></div>
        ${w.split("").map((c,i)=>`<div class="hk-sign" style="--k:${i}"><span>?</span></div>`).join("")}<div class="hk-tent">${TENT}</div><div class="hk-kyle"><div>${HERO_ART.scout}</div></div></div>
        <p class="hk-q">Which sign comes next?</p><div class="g-signs"></div>`+MSG);
      G.prog(ri,5);speak(clue);G.hear(()=>speak(clue));
      const K=G.$(".hk-kyle"),S=G.$$(".hk-sign");
      const walk=k=>{K.style.setProperty("--k",k);mv(K.firstElementChild,[{transform:"none"},{transform:"translateY(-9px) rotate(-5deg)"},{transform:"none"},{transform:"translateY(-9px) rotate(5deg)"},{transform:"none"}],{duration:380,iterations:2})};
      function options(){const need=w[typed];S.forEach((s,i)=>s.classList.toggle("now",i===typed));busy=false;
        const o=shuffle([need,...shuffle("abcdefghijklmnopqrstuvwxyz".split("").filter(c=>c!==need)).slice(0,2)]);
        G.$(".g-signs").innerHTML=o.map((c,i)=>`<button class="g-sign ${isVowel(c)?"vow":""}" style="--i:${i}"><b>${c}</b></button>`).join("");
        G.$$(".g-sign").forEach(b=>b.addEventListener("click",()=>{if(busy)return;const c=b.textContent.trim();
          if(c!==need){misses++;shake(b);sayLetter(c);G.msg(`That sign says "${c}". Try another.`,"bad");return}
          busy=true;const s=S[typed];sayLetter(c);fly(b,s.firstElementChild).then(()=>{s.firstElementChild.textContent=c;s.classList.add("ok");if(isVowel(c))s.classList.add("vow");pop(s.firstElementChild)});walk(typed+1);typed++;
          if(typed<w.length)return G.wait(options,520);
          solved++;ri++;G.score(`${solved}/5`);G.$(".g-signs").innerHTML="";G.$(".hk-q").textContent="";G.$(".g-hike").classList.add("won");
          G.wait(()=>{walk(w.length+.6);G.msg(`Kyle spelled ${w}!`,"good");speak(w);G.prog(ri,5)},520);G.wait(next,2600)}))}
      options();
    }
    next();
  });

  // ---------- 13. Scrambled Letters: the alphabet arc over a rainbow ----------
  def("arch",G=>{
    const AZ="ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");let placed=0,misses=0,sel=null,drag=null;G.score("0/26");
    G.render(`<div class="g-ask"><p>Put each small letter under its big letter.</p><button class="g-btn" id="abc">Hear all the sounds</button></div>
      <div class="g-arc" id="arc"><svg class="arc-bow" aria-hidden="true"></svg>${AZ.map(L=>`<span class="arc-up ${isVowel(L)?"vow":""}" data-l="${L}">${L}</span><button class="arc-slot" data-l="${L}" aria-label="Spot under big ${L}"></button>`).join("")}<div class="arc-hero">${heroSVG()}</div><div class="arc-pool">${shuffle(AZ).map((L,i)=>`<button class="arc-t ${isVowel(L)?"vow":""}" data-l="${L}" style="--i:${i}">${L.toLowerCase()}</button>`).join("")}</div></div>`+MSG);
    G.prog(0,26);const arc=G.$("#arc"),up=L=>arc.querySelector(`.arc-up[data-l="${L}"]`),slot=L=>arc.querySelector(`.arc-slot[data-l="${L}"]`);
    function layout(){const W=arc.clientWidth,H=arc.clientHeight;if(!W)return;const tall=H>W*1.05,cx=W/2,cy=tall?H-158:H*.95;arc.classList.toggle("tall",tall);
      const place=(rx,ry)=>{const P=[];let s=0,px,py;for(let k=0;k<=600;k++){const t=Math.PI-k/600*Math.PI,x=cx+rx*Math.cos(t),y=cy-ry*Math.sin(t);if(k)s+=Math.hypot(x-px,y-py);P.push([s,x,y,t]);px=x;py=y}return AZ.map((_,i)=>P.find(p=>p[0]>=s*i/25-.01)||P[600])};
      const m=tall?W*.052:W*.04,rx=W/2-m*1.05,ry=cy-m*1.2,out=place(rx,ry),gap=Math.hypot(out[13][1]-out[12][1],out[13][2]-out[12][2]),fs=Math.min(gap*.98,tall?40:52),inn=place(rx-fs*1.25,ry-fs*1.25);
      arc.style.setProperty("--fs",fs+"px");
      AZ.forEach((L,i)=>{const [,x,y,t]=out[i],[,a,b]=inn[i],r=(Math.atan2(Math.cos(t)*rx,Math.sin(t)*ry)*180/Math.PI)*(tall?.45:.85);
        up(L).style.transform=`translate(${x}px,${y}px) translate(-50%,-50%) rotate(${r}deg)`;const s=slot(L);s.style.transform=`translate(${a}px,${b}px) translate(-50%,-50%)`;s.dataset.x=a;s.dataset.y=b});
      const bow=arc.querySelector(".arc-bow"),w=fs*(tall?.36:.24);bow.setAttribute("viewBox",`0 0 ${W} ${H}`);bow.innerHTML=RB.map((c,i)=>{const x=rx-fs*2.150-i*w,y=ry-fs*2.150-i*w;return x>10&&y>10?`<path d="M${cx-x} ${tall?cy+10:H}V${cy}A${x} ${y} 0 0 1 ${cx+x} ${cy}V${tall?cy+10:H}" fill="none" stroke="${c}" stroke-width="${w+.6}"/>`:""}).join("");
      const ix=rx-fs*2.300-6*w;arc.style.setProperty("--pw",(tall?W-14:Math.max(120,ix*1.620))+"px")}
    const ro=new ResizeObserver(layout);ro.observe(arc);layout();
    G.$("#abc").addEventListener("click",()=>AZ.forEach((L,i)=>G.wait(()=>{sayLetter(L);up(L).classList.add("sing");G.wait(()=>up(L).classList.remove("sing"),560)},i*650)));
    function put(t,s){const L=t.dataset.l;if(s.dataset.l!==L){misses++;shake(t);G.msg(`That is big ${s.dataset.l}. Find big ${L}.`,"bad");sayLetter(L);return false}
      fly(t,s,{arc:30}).then(()=>{s.textContent=L.toLowerCase();s.classList.add("full");if(isVowel(L))s.classList.add("vow");burst(s,["★"],5)});t.remove();placed++;sayNameThenSound(L);G.score(`${placed}/26`);G.prog(placed,26);G.msg(`${L} and ${L.toLowerCase()} go together.`,"good");
      if(placed===26)G.wait(()=>G.end(misses<=2?3:misses<=6?2:1,"You matched the whole alphabet!"),1300);return true}
    const pickT=t=>{arc.querySelectorAll(".sel").forEach(x=>x.classList.remove("sel"));sel=t;if(t){t.classList.add("sel");sayLetter(t.dataset.l)}};
    arc.addEventListener("click",e=>{const t=e.target.closest(".arc-t"),s=e.target.closest(".arc-slot");if(t&&!t.dataset.moved)return pickT(t);if(t)delete t.dataset.moved;if(s&&sel&&!s.classList.contains("full")&&put(sel,s))sel=null});
    const near=(x,y,d)=>{let b=null;arc.querySelectorAll(".arc-slot:not(.full)").forEach(s=>{const q=Math.hypot(s.dataset.x-x,s.dataset.y-y);if(q<d){d=q;b=s}});return b};
    arc.addEventListener("pointerdown",e=>{const t=e.target.closest(".arc-t");if(!t)return;drag={t,x:e.clientX,y:e.clientY,on:false};t.setPointerCapture(e.pointerId)});
    arc.addEventListener("pointermove",e=>{if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(!drag.on&&Math.hypot(dx,dy)<6)return;if(!drag.on){drag.on=true;drag.t.classList.add("drag")}
      drag.t.style.transform=`translate(${dx}px,${dy}px) scale(1.35)`;const r=arc.getBoundingClientRect(),n=near(e.clientX-r.left,e.clientY-r.top,46);arc.querySelectorAll(".near").forEach(s=>s!==n&&s.classList.remove("near"));if(n)n.classList.add("near")});
    const drop=e=>{if(!drag)return;const {t,on}=drag;drag=null;arc.querySelectorAll(".near").forEach(s=>s.classList.remove("near"));if(!on)return;t.dataset.moved="1";setTimeout(()=>delete t.dataset.moved,50);
      const r=arc.getBoundingClientRect(),s=e.type==="pointerup"&&near(e.clientX-r.left,e.clientY-r.top,46);if(!s||!put(t,s)){t.classList.remove("drag");t.style.transform="";if(!s)G.msg("Drop it right under a big letter.")}};
    arc.addEventListener("pointerup",drop);arc.addEventListener("pointercancel",drop);
    return ()=>ro.disconnect();
  });

  // ---------- 14. Sound Blend: the caterpillar squeezes the sounds together ----------
  const CATHEAD=V(90,100,`<path d="M34 26Q26 8 14 8M58 26Q64 8 76 8" fill="none" ${INK}/><circle cx="13" cy="8" r="5" fill="#ffc93c" ${INK}/><circle cx="77" cy="8" r="5" fill="#ffc93c" ${INK}/><circle cx="46" cy="58" r="36" fill="#5cc767" ${INK}/>${eyes(34,60,52,6.500)}${blush(24,70,66,6)}<path d="M36 68Q47 80 58 68" fill="none" ${INK}/>`);
  def("blend",G=>{
    let i=0,right=0;const words=pick(CVC,6);G.score("0/6");
    function next(){
      if(i===6)return G.end(stars(right,6,4),`You blended ${right} words!`);
      const w=words[i],ch=w.split("");let typed=0,busy=false;const L=mixed(ch.map((c,k)=>({ch:c,i:k})),w);
      G.render(ask("Listen to the sounds. Tap the letters in order.")+
        `<div class="g-sounds">${ch.map((c,k)=>`<button class="g-sound" data-c="${c}" style="--i:${k}" aria-label="Sound ${k+1}">${SPK}<b>${k+1}</b></button>`).join("")}</div>
        <div class="g-cat">${ch.map((_,k)=>`<span class="ct-seg" style="--k:${k}"><span class="g-slot"></span></span>`).join("")}<span class="ct-head">${CATHEAD}</span></div><div class="g-letters">${L.map((l,k)=>letter(l.ch,k)).join("")}</div>`+MSG);
      G.prog(i,6);const D=G.$$(".g-sound"),light=k=>{D[k].classList.add("on");G.wait(()=>D[k]&&D[k].classList.remove("on"),480)};
      const all=()=>ch.forEach((c,k)=>G.wait(()=>{sayLetter(c);light(k)},k*700));all();G.hear(all);D.forEach((b,k)=>b.addEventListener("click",()=>{sayLetter(ch[k]);light(k)}));
      const S=G.$$(".g-slot");
      G.$$(".g-let").forEach(b=>b.addEventListener("click",()=>{if(busy)return;const c=L[b.dataset.k].ch;
        if(ch[typed]!==c){shake(b);G.msg("Listen for the next sound.","bad");return}
        const s=S[typed++];sayLetter(c);b.classList.add("used");fly(b,s).then(()=>{s.textContent=c;s.className="g-slot full"+(isVowel(c)?" vow":"");hop(s.parentNode,12)});
        if(typed===3){busy=true;right++;i++;G.score(`${right}/6`);
          G.wait(()=>{const cat=G.$(".g-cat");cat.classList.add("squash");hop(cat,10);G.msg(`Squeeze it together: ${w}!`,"good");speak(w);G.prog(i,6);const p=pic(w);if(p)cat.insertAdjacentHTML("beforeend",`<span class="ct-pic">${p}</span>`)},800);
          G.wait(next,2900)}}))}
    next();
  });

  // ---------- 15. Word Families: real words move in, silly words feed the monster ----------
  const MONSTER=V(130,130,`<path d="M26 40L14 10L42 26ZM104 40L116 10L88 26Z" fill="#ffc93c" ${INK}/><path d="M14 122V66Q14 18 65 18Q116 18 116 66V122L99 110L82 122L65 110L48 122L31 110Z" fill="#8a5fe0" ${INK}/><circle cx="46" cy="52" r="14" fill="#fff" ${INK}/><circle cx="84" cy="52" r="14" fill="#fff" ${INK}/><circle cx="48" cy="54" r="6.500" fill="#28306a"/><circle cx="82" cy="54" r="6.500" fill="#28306a"/><circle cx="50" cy="51" r="2.500" fill="#fff"/><circle cx="84" cy="51" r="2.500" fill="#fff"/><g class="m-mouth"><path d="M38 76H92Q92 102 65 102Q38 102 38 76Z" fill="#7d2440" ${INK}/><path d="M44 77L50 86L56 77ZM74 77L80 86L86 77Z" fill="#fff"/><path d="M52 96Q65 88 78 96Q72 101 65 101Q58 101 52 96Z" fill="#ff8f9c"/></g>`);
  def("family",G=>{
    const fam=FAMILIES[Math.floor(Math.random()*FAMILIES.length)],items=shuffle([...shuffle(fam.ok.split("")).slice(0,5).map(o=>({o,real:true})),...shuffle(fam.bad.split("")).slice(0,3).map(o=>({o,real:false}))]);let i=0,right=0,busy=false;
    G.score("0/8");
    G.render(ask(`Real words live in the -${fam.rime} house. Feed the silly ones to the monster!`)+`<div class="g-town"><div class="g-house"><div class="hs-roof"><b>-${fam.rime}</b></div><div class="hs-wall">${[0,1,2,3,4].map(()=>`<span class="hs-win"></span>`).join("")}<span class="hs-door"></span></div></div><div class="g-mon">${MONSTER}</div></div>
      <div class="g-fam" aria-live="polite"></div><div class="g-row big"><button class="g-btn sun" data-a="1">Real word</button><button class="g-btn plum" data-a="0">Silly word</button></div>`+MSG);
    const W=G.$$(".hs-win"),card=G.$(".g-fam"),mon=G.$(".g-mon");let homes=0;const word=()=>items[i].o+fam.rime;
    function next(){if(i===8)return G.end(right>=8?3:right>=6?2:1,`You sorted ${right} of 8 words!`);busy=false;card.innerHTML=`<b class="fm-o">${items[i].o}</b><b class="fm-r">${fam.rime}</b>`;pop(card);G.prog(i,8);speak(word())}
    G.hear(()=>i<8&&speak(word()));
    G.$$("[data-a]").forEach(b=>b.addEventListener("click",()=>{if(busy)return;busy=true;const it=items[i],w=word(),ok=(b.dataset.a==="1")===it.real;if(ok)right++;if(it.real)sessionWords.push(w);G.score(`${right}/8`);
      G.msg(ok?(it.real?`Yes! ${w} is a real word.`:`Yum! "${w}" is a silly word.`):(it.real?`${w} is a real word, so it moves in.`:`"${w}" is a silly word, so the monster gets it.`),ok?"good":"bad");
      if(it.real){const h=W[homes++];fly(card,h,{scale:.4}).then(()=>{h.innerHTML=`<b>${w}</b>`;h.classList.add("on");pop(h)})}
      else{mon.classList.add("open");fly(card,mon.querySelector(".m-mouth"),{scale:.2}).then(()=>{mon.classList.remove("open");mv(mon,[{transform:"none"},{transform:"scale(1.08,.92)"},{transform:"scale(.95,1.06)"},{transform:"scale(1.06,.95)"},{transform:"none"}],{duration:600})})}
      card.innerHTML="";i++;G.prog(i,8);G.wait(next,ok?1500:2100)}));
    next();
  });

  // ---------- 16. Syllable Splitter: snap the word like a candy bar ----------
  def("syllable",G=>{
    let i=0,right=0;const words=pick(SYLL,6);sessionWords.length=0;G.score("0/6");
    function next(){
      if(i===6)return G.end(stars(right,6,4),`You snapped ${right} words into parts!`);
      const [a,b]=words[i].split("|"),w=a+b;let done=false;sessionWords.push(w);
      const sq=(c,k)=>`<span class="cb-sq ${isVowel(c)||c==="y"?"vow":""}">${c}</span>${k<w.length-1&&k!==a.length-1?`<button class="cb-gap" data-k="${k+1}" aria-label="Snap after ${w.slice(0,k+1)}"></button>`:""}`;
      G.render(ask("Where does the word break? Tap the gap to snap it.")+`<div class="g-candy" style="--n:${w.length}"><span class="cb-half l">${a.split("").map((c,k)=>sq(c,k)).join("")}</span><button class="cb-gap" data-k="${a.length}" aria-label="Snap after ${a}"></button><span class="cb-half r">${b.split("").map((c,k)=>sq(c,k+a.length)).join("")}</span></div><p class="g-hint">Clap it first. Every part has a blue vowel sound.</p>`+MSG);
      G.prog(i,6);speak(w);G.hear(()=>speak(w));const bar=G.$(".g-candy");
      G.$$(".cb-gap").forEach(g=>g.addEventListener("click",()=>{if(done)return;
        if(+g.dataset.k!==a.length){shake(bar);G.msg("It won't snap there. Clap it and try again.","bad");return}
        done=true;right++;i++;bar.classList.add("snap");burst(g,["●","▲","■"],12);G.msg(`${a} and ${b} make ${w}`,"good");speak(a);G.wait(()=>speak(b),800);G.wait(()=>speak(w),1600);G.score(`${right}/6`);G.prog(i,6);G.wait(next,2700)}))}
    next();
  });

  // ---------- 17. Vowel Hunt: five vowels and their picture friends ----------
  const EGG=`<path d="M50 10C70 10 84 40 84 62C84 82 69 92 50 92C31 92 16 82 16 62C16 40 30 10 50 10Z" fill="#fff6e0" ${INK}/><path d="M34 40Q38 28 46 24" stroke="#fff" stroke-width="6" stroke-linecap="round" fill="none"/>${eyes(40,60,58,4)}${blush(32,68,68,4)}<path d="M44 68Q50 74 56 68" fill="none" ${INK}/>`;
  const IGLOO=`<path d="M8 84Q8 26 50 26Q92 26 92 84Z" fill="#dff3ff" ${INK}/><path d="M12 62H88M20 44H80M36 28V44M64 28V44M28 44V62M50 44V62M72 44V62" fill="none" stroke="#8fb6d8" stroke-width="3"/><path d="M34 84V72a16 16 0 0 1 32 0V84Z" fill="#3f6fd0" ${INK}/>`;
  const FRIEND={a:()=>PICS.apple,e:()=>EGG,i:()=>IGLOO,o:()=>PICS.octopus,u:()=>PICS.umbrella},FNAME={a:"apple",e:"egg",i:"igloo",o:"octopus",u:"umbrella"};
  def("vowel",G=>{
    let i=0,right=0;const words=pick(CVC,8);G.score("0/8");
    function next(){
      if(i===8)return G.end(right>=8?3:right>=6?2:1,`You found ${right} vowel sounds!`);
      const w=words[i],v=w.match(/[aeiou]/)[0];let done=false,missed=false;
      G.render(ask("Which vowel sound is hiding in the middle?")+`<div class="g-peek">${pic(w)?`<span class="pk-pic">${pic(w)}</span>`:""}<div class="g-tiles3">${w.split("").map(c=>c===v?`<span class="g-slot hole">?</span>`:`<span class="g-slot full">${c}</span>`).join("")}</div></div>
        <div class="g-vowels">${"aeiou".split("").map((x,k)=>`<button class="g-vow" data-v="${x}" style="--i:${k}" aria-label="${x} as in ${FNAME[x]}"><b>${x}</b><svg viewBox="0 0 100 100" aria-hidden="true">${FRIEND[x]()}</svg></button>`).join("")}</div>`+MSG);
      G.prog(i,8);speak(w);G.hear(()=>speak(w));
      G.$$(".g-vow").forEach(b=>b.addEventListener("click",()=>{if(done)return;const x=b.dataset.v;
        if(x!==v){if(!missed)missed=true;shake(b);sayLetter(x);G.msg(`That is the sound in ${FNAME[x]}. Listen again.`,"bad");G.wait(()=>speak(w),900);return}
        done=true;right++;i++;const h=G.$(".hole");sayLetter(v);fly(b.querySelector("b"),h).then(()=>{h.textContent=v;h.className="g-slot full vow";pop(h)});hop(b,20);
        G.wait(()=>{G.msg(`${w}, like ${FNAME[v]}!`,"good");speak(w);G.score(`${right}/8`);G.prog(i,8)},620);G.wait(next,2300)}))}
    next();
  });

  // ---------- 18. Missing Letter: the mice borrowed a letter ----------
  const MOUSE=V(120,110,`<path d="M88 92Q116 96 112 70" fill="none" stroke="#28306a" stroke-width="7" stroke-linecap="round"/><path d="M88 92Q116 96 112 70" fill="none" stroke="#ff9fb0" stroke-width="3" stroke-linecap="round"/><ellipse cx="60" cy="84" rx="32" ry="22" fill="#b9c1d6" ${INK}/><circle cx="32" cy="26" r="18" fill="#b9c1d6" ${INK}/><circle cx="88" cy="26" r="18" fill="#b9c1d6" ${INK}/><circle cx="32" cy="26" r="10" fill="#ffb9c6"/><circle cx="88" cy="26" r="10" fill="#ffb9c6"/><ellipse cx="60" cy="52" rx="32" ry="28" fill="#cfd6e6" ${INK}/>${eyes(48,72,48,5)}${blush(38,82,60,5)}<ellipse cx="60" cy="59" rx="5" ry="4" fill="#ff7f96" ${INK}/><path d="M34 60L18 56M34 66L18 68M86 60L102 56M86 66L102 68" stroke="#28306a" stroke-width="2" stroke-linecap="round"/>`);
  def("missing",G=>{
    let i=0,right=0;const words=pick(pool().filter(w=>w.length>=3&&!w.includes("'")),8);G.score("0/8");
    function next(){
      if(i===8)return G.end(right>=8?3:right>=6?2:1,`You got ${right} letters back!`);
      const w=words[i],k=Math.floor(Math.random()*w.length),c=w[k].toLowerCase();let done=false;
      const like=shuffle((CONFUSE[c]||"").split("").filter(Boolean)).slice(0,1),rest=shuffle("abcdefghijklmnopqrstuvwxyz".split("").filter(x=>x!==c&&!like.includes(x))),o=shuffle([c,...like,...rest].slice(0,3));
      G.render(ask("A mouse borrowed a letter. Which one do we need?")+`<div class="g-tiles3" style="--n:${w.length}">${w.split("").map((x,j)=>j===k?`<span class="g-slot hole">?</span>`:`<span class="g-slot full ${isVowel(x)?"vow":""}">${x}</span>`).join("")}</div>
        <div class="g-mice">${o.map((x,j)=>`<button class="g-mouse" data-c="${x}" style="--i:${j}" aria-label="letter ${x}">${MOUSE}<b class="${isVowel(x)?"vow":""}">${x}</b></button>`).join("")}</div>`+MSG);
      G.prog(i,8);speak(w);G.hear(()=>speak(w));
      G.$$(".g-mouse").forEach(b=>b.addEventListener("click",()=>{if(done)return;const x=b.dataset.c;
        if(x!==c){shake(b);G.msg(`Not "${x}". Look closely and listen.`,"bad");speak(w);return}
        done=true;right++;i++;const h=G.$(".hole");b.classList.add("gave");fly(b.querySelector("b"),h).then(()=>{h.textContent=w[k];h.className="g-slot full"+(isVowel(c)?" vow":"");pop(h);hop(b,22)});
        G.wait(()=>{G.msg(`Thank you, mouse! ${w}`,"good");speak(w);G.score(`${right}/8`);G.prog(i,8)},480);G.wait(next,2000)}))}
    next();
  });

  // ---------- 19. Word Scramble: letters bubbling in Kyle's cauldron ----------
  const CAULDRON=V(220,150,`<path d="M28 52Q6 60 14 82M192 52Q214 60 206 82" fill="none" stroke="#28306a" stroke-width="8" stroke-linecap="round"/><path d="M22 44H198Q212 128 110 134Q8 128 22 44Z" fill="#4a4f86" ${INK}/><path d="M36 62Q34 100 60 116" stroke="#7c82bd" stroke-width="8" stroke-linecap="round" fill="none"/><ellipse cx="110" cy="42" rx="94" ry="20" fill="#2f3568" ${INK}/><ellipse cx="110" cy="42" rx="80" ry="13" fill="#6fdc84"/><g fill="#a8f0b0"><circle cx="76" cy="40" r="7"/><circle cx="138" cy="44" r="8"/><circle cx="108" cy="38" r="5"/></g><path d="M56 130L46 146M164 130L174 146" stroke="#28306a" stroke-width="10" stroke-linecap="round"/>${eyes(88,132,84,6)}${blush(74,146,96,6)}<path d="M98 98Q110 108 122 98" fill="none" stroke="#28306a" stroke-width="4" stroke-linecap="round"/>`);
  def("scramble",G=>{
    let i=0,right=0;const words=pick(pool().filter(w=>w.length>=3&&w.length<=6),6);G.score("0/6");
    function next(){
      if(i===6)return G.end(stars(right,6,4),`You unscrambled ${right} words!`);
      const w=words[i];let typed=0,busy=false,L=shuffle(w.split("").map((ch,k)=>({ch,k})));if(L.map(l=>l.ch).join("")===w)L.reverse();
      G.render(ask("The letters got mixed up in the pot. Tap them in order.")+`<div class="g-tiles3" style="--n:${w.length}">${slots(w)}</div>
        <div class="g-pot-area" style="--n:${w.length}"><div class="g-bubs">${L.map((l,k)=>`<button class="g-bub ${isVowel(l.ch)?"vow":""}" data-k="${k}" style="--i:${k};--c:${TOY[k%6]};--y:${[0,34,10,44,4,30][k]}%" aria-label="letter ${esc(l.ch)}"><b>${esc(l.ch)}</b></button>`).join("")}</div><div class="g-cauldron">${CAULDRON}</div></div>`+MSG);
      G.prog(i,6);speak(w);G.hear(()=>speak("The word is "+w));const S=G.$$(".g-slot");
      G.$$(".g-bub").forEach(b=>b.addEventListener("click",()=>{if(busy)return;const c=L[b.dataset.k].ch;
        if(w[typed]!==c){shake(b);G.msg("Try a different letter first.","bad");return}
        const s=S[typed++];fly(b,s);b.classList.add("used");sayName(c);G.wait(()=>{s.textContent=c;s.className="g-slot full"+(isVowel(c)?" vow":"");pop(s)},still()?0:370);
        if(typed===w.length){busy=true;right++;i++;G.wait(()=>{hop(G.$(".g-cauldron"),14);burst(G.$(".g-cauldron"),["★","●"],12);S.forEach((x,k)=>G.wait(()=>hop(x,14),k*70));G.msg(`Poof! ${w}`,"good");speak(w);G.score(`${right}/6`);G.prog(i,6)},480);G.wait(next,2300)}}))}
    next();
  });

  // ---------- 20. Spell It Out: write it on the big notebook ----------
  def("spell",G=>{
    let i=0,right=0;const rounds=shuffle(SENTENCES).slice(0,6);let onKey=null;G.score("0/6");
    function next(){
      if(i===6)return G.end(stars(right,6,4),`You spelled ${right} words!`);
      const s=rounds[i],parts=s.split(" "),lv=pool().map(x=>x.toLowerCase()),c=parts.filter(p=>lv.includes(p.toLowerCase())&&p.length>=2),t=(c.length?c:parts.filter(p=>p.length>2))[0].toLowerCase();let v="",done=false,used=false;sessionWords.push(t);
      G.render(ask("Listen, then spell the missing word.")+`<div class="g-note"><p>${parts.map(p=>{if(!used&&p.toLowerCase()===t){used=true;return `<span class="nt-line" id="inp" aria-live="polite"></span>`}return esc(p)}).join(" ")}</p></div>
        <div class="g-keys">${"abcdefghijklmnopqrstuvwxyz".split("").map(x=>`<button class="g-key ${isVowel(x)?"vow":""}" data-k="${x}">${x}</button>`).join("")}<button class="g-key wide" data-k="del" aria-label="Rub out">Rub out</button><button class="g-key wide go" data-k="ok">Check</button></div>`+MSG);
      G.prog(i,6);const line=G.$("#inp"),say=()=>speak(s+". The word is "+t);say();G.hear(say);
      const paint=mark=>{line.innerHTML=Array.from({length:Math.max(t.length,v.length)},(_,k)=>`<i class="${mark&&v[k]?(v[k]===t[k]?"ok":"no"):""}">${v[k]||""}</i>`).join("")};paint();
      onKey=k=>{if(done)return;
        if(k==="del"){v=v.slice(0,-1);return paint()}
        if(k==="ok"){if(!v)return;paint(true);if(v===t){done=true;right++;i++;line.classList.add("won");hop(line,12);burst(line,["★"],10);G.msg("Perfect spelling!","good");speak(t);G.score(`${right}/6`);G.prog(i,6);G.wait(next,1900)}else{shake(line);G.msg(v.length<t.length?`Good start. This word has ${t.length} letters.`:"Green letters are right. Fix the red ones.","bad")}return}
        if(v.length<t.length){v+=k;paint();pop(line.children[v.length-1])}else shake(line)};
      G.$$(".g-key").forEach(b=>b.addEventListener("click",()=>onKey(b.dataset.k)))}
    const key=e=>{if(!onKey||e.ctrlKey||e.metaKey||e.altKey||/^(SELECT|INPUT|TEXTAREA)$/.test(e.target.tagName))return;const k=e.key==="Backspace"?"del":e.key==="Enter"?"ok":/^[a-z]$/i.test(e.key)?e.key.toLowerCase():"";if(!k||(k==="ok"&&e.target.tagName==="BUTTON"))return;e.preventDefault();onKey(k);const b=G.$(`.g-key[data-k="${k}"]`);if(b)mv(b,[{transform:"none"},{transform:"translateY(5px)"},{transform:"none"}],{duration:140})};
    addEventListener("keydown",key);next();
    return ()=>removeEventListener("keydown",key);
  });

  // ---------- 21. Rhyme Time: put on a show with rhyming pictures ----------
  const art=([w,p])=>p[0]==="#"?`<span class="g-blot" style="--b:${p}">${V(100,100,`<path d="M50 8Q66 6 70 22Q90 20 90 40Q98 56 84 66Q84 88 62 84Q50 98 38 86Q16 90 16 68Q2 56 12 42Q10 20 32 22Q36 6 50 8Z" fill="${p}" ${INK}/><path d="M30 36Q36 28 44 28" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".5"/>`)}</span>`:pic(w)||`<span class="g-emo">${p}</span>`;
  def("rhyme",G=>{
    let i=0,right=0;const sets=shuffle(RHYMES).slice(0,8);G.score("0/8");
    function next(){
      if(i===8)return G.end(right>=8?3:right>=6?2:1,`You found ${right} rhymes!`);
      const set=sets[i],[w,ans]=shuffle(set);let done=false;sessionWords.push(w[0],ans[0]);
      const o=shuffle([ans,...shuffle(RHYMES.filter(s=>s!==set)).slice(0,2).map(s=>s[Math.floor(Math.random()*3)])]);
      G.render(ask("Which picture rhymes with",w[0])+`<div class="g-show"><div class="sh-star"><span>${art(w)}</span></div><div class="sh-row">${o.map((x,k)=>`<button class="g-act" data-k="${k}" style="--i:${k};--c:${["#e8524a","#7a55d6","#138a99"][k]}" aria-label="${esc(x[0])}"><span>${art(x)}</span><b></b></button>`).join("")}</div></div>`+MSG);
      G.prog(i,8);speak(w[0]);G.hear(()=>speak(w[0]));
      G.$$(".g-act").forEach(b=>b.addEventListener("click",()=>{if(done)return;const x=o[b.dataset.k];b.querySelector("b").textContent=x[0];
        if(x!==ans){shake(b);b.classList.add("no");G.msg(`${w[0]}, ${x[0]}. Listen to the endings.`,"bad");speak(`${w[0]}, ${x[0]}`);return}
        done=true;right++;i++;b.classList.add("yes");const a=G.$(".sh-star");[0,520,1040].forEach(t=>G.wait(()=>{hop(a,20);hop(b.firstElementChild,20)},t));burst(b,["♪","♫","♥"],10);burst(a,["♪","♫"],8);
        G.msg(`${w[0]} and ${x[0]} rhyme!`,"good");speak(`${w[0]}, ${x[0]}`);G.score(`${right}/8`);G.prog(i,8);G.wait(next,2200)}))}
    next();
  });

  // ---------- 22. Sentence Builder: lay the planks so the hero can cross ----------
  def("sentence",G=>{
    let i=0,right=0;const rounds=shuffle(SENTENCES.filter(s=>s.split(" ").length<=6)).slice(0,5),total=rounds.length;G.score(`0/${total}`);
    function next(){
      if(i===total)return G.end(stars(right,5,3),`You built ${right} word bridges!`);
      const s=rounds[i],parts=s.split(" "),n=parts.length;let order=[],busy=false,T=shuffle(parts.map((w,k)=>({w,k})));if(T.map(t=>t.w).join(" ")===s)T.reverse();sessionWords.push(...parts);
      G.render(ask("Listen. Lay the word planks in order to build the bridge.")+`<div class="g-bridge"><div class="br-bank l"></div><div class="br-water"><i></i><i></i></div><div class="br-deck" aria-live="polite"></div><div class="br-bank r"></div><div class="br-hero"><div>${heroSVG()}</div></div></div>
        <div class="g-planks">${T.map((t,k)=>`<button class="g-plank" data-k="${k}" style="--i:${k}">${esc(t.w)}</button>`).join("")}</div><div class="g-row"><button class="g-btn" id="undo">Take one back</button><button class="g-btn sun" id="check">Cross the bridge</button></div>`+MSG);
      G.prog(i,total);speak(s);G.hear(()=>speak(s));const deck=G.$(".br-deck"),hero=G.$(".br-hero");
      const paint=()=>{deck.innerHTML=Array.from({length:n},(_,j)=>j<order.length?`<span class="br-p on">${esc(T[order[j]].w)}</span>`:`<span class="br-p"></span>`).join("");G.$$(".g-plank").forEach((b,k)=>b.classList.toggle("used",order.includes(k)));G.$("#check").disabled=order.length<n;G.$("#undo").disabled=!order.length};paint();
      G.$$(".g-plank").forEach(b=>b.addEventListener("click",()=>{const k=+b.dataset.k;if(busy||order.includes(k))return;const to=deck.children[order.length];order.push(k);fly(b,to,{scale:.9,ms:280}).then(()=>{if(!G.dead&&deck.isConnected&&!busy){paint();const p=deck.children[order.length-1];if(p)mv(p,[{transform:"translateY(-8px)"},{transform:"translateY(3px)"},{transform:"none"}],{duration:260})}});b.classList.add("used");speak(T[k].w)}));
      G.$("#undo").addEventListener("click",()=>{if(busy)return;order.pop();paint()});
      G.$("#check").addEventListener("click",()=>{if(busy)return;const got=order.map(k=>T[k].w).join(" ");
        if(got!==s){const bad=order.findIndex((k,j)=>T[k].w!==parts[j]);paint();[...deck.children].forEach((p,j)=>j>=bad&&G.wait(()=>shake(p),(j-bad)*60));G.msg(bad?`The first ${bad===1?"plank is":bad+" planks are"} right. Listen and fix the rest.`:"Listen again. Which word comes first?","bad");speak(s);return}
        busy=true;paint();right++;i++;speak(s);G.msg(s+(/^(did|how|what|who|where|why|can|do|does|is|are|will|would|could|which)\b/i.test(s)?"?":"."),"good");const d=G.$(".g-bridge").clientWidth-hero.offsetWidth-8;
        [...deck.children].forEach((p,j)=>G.wait(()=>{p.classList.add("lit");mv(p,[{transform:"none"},{transform:"translateY(5px)"},{transform:"none"}],{duration:260})},300+j*(1500/n)));
        mv(hero,[{transform:"none"},{transform:`translateX(${d}px)`}],{duration:2000,easing:"linear",fill:"forwards"});mv(hero.firstElementChild,[{transform:"none"},{transform:"translateY(-9px) rotate(-4deg)"},{transform:"none"},{transform:"translateY(-9px) rotate(4deg)"},{transform:"none"}],{duration:500,iterations:4});
        G.score(`${right}/${total}`);G.wait(()=>G.prog(i,total),1900);G.wait(next,2700)})}
    next();
  });

  // ---------- 23. Story Fill: an illustrated storybook ----------
  const STORY_ART=["dog","cake","duck","hat","sun","box"];
  def("story",G=>{
    const si=Math.floor(Math.random()*STORIES.length),story=STORIES[si],blanks=[];story.forEach((l,li)=>[...l.matchAll(/\[(\w+)\]/g)].forEach(m=>blanks.push({li,w:m[1]})));
    let bi=0,right=0,missed=false,busy=false;const total=blanks.length;G.score(`0/${total}`);let k=0;
    G.render(ask("Read the story. Tap the word that fits.")+`<div class="g-story"><div class="st-art">${pic(STORY_ART[si])}<div class="st-floor"></div></div><div class="st-text">${story.map(l=>`<p>${esc(l).replace(/\[(\w+)\]/g,()=>`<span class="st-gap" data-b="${k++}"></span>`)}</p>`).join("")}</div></div><div class="g-stickers"></div>`+MSG);
    const text=()=>story.join(" ").replace(/\[(\w+)\]/g,(m,w)=>blanks.findIndex(b=>b.w===w)<bi?w:"blank");G.hear(()=>speak(text()));G.prog(0,total);
    function step(){busy=false;missed=false;const b=blanks[bi],gap=G.$(`[data-b="${bi}"]`);G.$$(".st-gap").forEach(g=>g.classList.toggle("now",g===gap));
      G.$(".g-stickers").innerHTML=shuffle([b.w,...pick(pool().filter(x=>x!==b.w&&x.length>1&&!blanks.some(y=>y.w===x)),2)]).map((w,j)=>`<button class="g-stick" style="--i:${j};--c:${["#e8524a","#7a55d6","#138a99"][j]}">${esc(w)}</button>`).join("");
      G.$$(".g-stick").forEach(c=>c.addEventListener("click",()=>{if(busy)return;const w=c.textContent;
        if(w!==b.w){missed=true;shake(c);G.msg(`"${w}" doesn't fit. Read the line again.`,"bad");return}
        busy=true;if(!missed)right++;bi++;G.score(`${bi}/${total}`);c.style.visibility="hidden";fly(c,gap,{scale:.8}).then(()=>{gap.textContent=w;gap.className="st-gap full";pop(gap)});
        G.wait(()=>{G.msg("It fits!","good");speak(story[b.li].replace(/[\[\]]/g,""));G.prog(bi,total);hop(G.$(".st-art .g-pic"),14)},450);
        if(bi<total)G.wait(step,1900);else{G.wait(()=>{G.$(".g-stickers").innerHTML="";speak(story.join(" ").replace(/[\[\]]/g,""));[0,700,1400,2100].forEach(t=>G.wait(()=>hop(G.$(".st-art .g-pic"),18),t))},2200);
          G.wait(()=>G.end(right===total?3:right>=total-1?2:1,`Your story is finished! ${right} of ${total} on the first try.`),5200)}}))}
    step();
  });

  // ---------- 24. Speed Read: words flash in the crystal ball ----------
  const BALL=V(260,250,`<path d="M66 208H194L212 240H48Z" fill="#ffc93c" ${INK}/><path d="M80 196H180V212H80Z" fill="#f08a24" ${INK}/><circle cx="130" cy="108" r="98" fill="#4a3fa8" ${INK}/><circle cx="130" cy="108" r="98" fill="url(#cbg)"/><g fill="#fff" class="cb-st"><path d="M70 60l3 7 7 3-7 3-3 7-3-7-7-3 7-3z"/><path d="M190 74l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/><path d="M176 156l3 7 7 3-7 3-3 7-3-7-7-3 7-3z"/><path d="M84 160l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/></g><path d="M58 76Q72 40 106 28" stroke="#fff" stroke-width="10" stroke-linecap="round" fill="none" opacity=".55"/><defs><radialGradient id="cbg" cx=".5" cy=".6" r=".6"><stop offset="0" stop-color="#c79bff"/><stop offset=".6" stop-color="#7a55d6"/><stop offset="1" stop-color="#4a3fa8"/></radialGradient></defs>`);
  def("speed",G=>{
    const words=pick(pool(),12),T0=Date.now();let i=0,got=0,first=true,ms=700,t=0;G.score("0/12");
    const spd=[["turtle","Slow",1200],["rabbit","Medium",700],["rocket","Fast",350]];
    G.render(ask("Watch the crystal ball. Read the word out loud.",null,false)+`<div class="g-crystal"><div class="cb-ball">${BALL}<b id="flash" aria-live="off"></b></div><div class="g-speeds" role="radiogroup" aria-label="How fast the word flashes">${spd.map(([p,n,v])=>`<button role="radio" aria-checked="${v===ms}" class="${v===ms?"on":""}" data-v="${v}">${pic(p)}<span>${n}</span></button>`).join("")}</div></div>
      <div class="g-row"><button class="g-btn" id="again1">Show it again</button><button class="g-btn" id="reveal">Tell me</button><button class="g-btn sun" id="gotit">I read it!</button></div>`+MSG);
    const F=G.$("#flash"),ball=G.$(".cb-ball");
    const on=(hold)=>{F.textContent=words[i];F.style.setProperty("--n",words[i].length);ball.classList.add("on");clearTimeout(t);if(!hold)t=G.wait(()=>{ball.classList.remove("on");F.textContent=""},ms)};
    const next=()=>{first=true;G.prog(i,12);ball.classList.remove("on");F.textContent="";t=G.wait(()=>on(),650)};
    G.$$(".g-speeds button").forEach(b=>b.addEventListener("click",()=>{ms=+b.dataset.v;G.$$(".g-speeds button").forEach(x=>{x.classList.toggle("on",x===b);x.setAttribute("aria-checked",x===b)});hop(b.querySelector("svg"),10)}));
    let lock=false;
    G.$("#again1").addEventListener("click",()=>{if(lock)return;first=false;on()});
    G.$("#reveal").addEventListener("click",()=>{if(lock)return;first=false;on(true);speak(words[i])});
    G.$("#gotit").addEventListener("click",()=>{if(lock)return;lock=true;if(first)got++;on(true);speak(words[i]);G.msg(words[i]+"!","good");i++;G.score(`${i}/12`);G.prog(i,12);
      if(i===12){const wpm=Math.max(1,Math.round(got/((Date.now()-T0)/60000)));return G.wait(()=>G.end(got>=11?3:got>=8?2:1,`${got} of 12 on the first flash, about ${wpm} words a minute!`),900)}
      G.wait(()=>{lock=false;G.msg("");next()},850)});
    next();
  });

  // ---------- 25. Word Ladder: the beanstalk grows a word at a time ----------
  def("ladder",G=>{
    const lad=LADDERS[Math.floor(Math.random()*LADDERS.length)],n=lad.length-1;let step=1,miss=0,busy=false;sessionWords.push(...lad);G.score(`0/${n}`);
    const diff=(a,b)=>[...a].filter((c,i)=>c!==b[i]).length;
    G.render(ask(`Change one letter at a time. Climb from ${lad[0]} up to ${lad[n]}.`)+`<div class="g-bean"><div class="bn-nest"><span><svg viewBox="0 0 100 100" aria-hidden="true">${PICS[lad[n]]||HERO_ART.star(50,52,40)}</svg></span></div><div class="bn-cloud">${A.cloud()}</div><div class="bn-stem"></div>${lad.map((w,k)=>`<div class="bn-leaf ${k%2?"r":"l"}" style="--k:${k/n}">${V(150,60,`<path d="M8 30Q40 -4 142 22Q120 62 60 56Q24 54 8 30Z" fill="currentColor" ${INK}/>`)}<b></b></div>`).join("")}<div class="bn-hero"><div>${heroSVG()}</div></div></div><div class="g-stickers"></div>`+MSG);
    const L=G.$$(".bn-leaf"),hero=G.$(".bn-hero"),bean=G.$(".g-bean");
    const mark=(w,p)=>w.split("").map((c,i)=>p&&p[i]!==c?`<u>${c}</u>`:c).join("");
    function paint(){L.forEach((l,k)=>{l.classList.toggle("on",k<step);l.classList.toggle("now",k===step);l.querySelector("b").innerHTML=k<step?mark(lad[k],k?lad[k-1]:null):k===n?lad[n]:"?"});hero.style.setProperty("--k",(step-1)/n);hero.classList.toggle("flip",(step-1)%2===1);bean.style.setProperty("--grow",Math.min(1,step/n))}
    function next(){busy=false;paint();G.prog(step-1,n);const cur=lad[step-1],ans=lad[step];speak(cur);G.msg(`You are on ${cur}. Which word changes just one letter?`);
      const fakes=shuffle([...new Set([...CVC,...pool()])].filter(w=>w.length===ans.length&&w!==ans&&/^[a-z]+$/.test(w)&&diff(w,cur)>=2)).slice(0,2);
      G.$(".g-stickers").innerHTML=shuffle([ans,...fakes]).map((w,j)=>`<button class="g-stick" style="--i:${j};--c:${["#e8524a","#7a55d6","#138a99"][j]}">${esc(w)}</button>`).join("");
      G.$$(".g-stick").forEach(b=>b.addEventListener("click",()=>{if(busy)return;const w=b.textContent;
        if(w!==ans){miss++;shake(b);G.msg(`${cur} to ${w} changes more than one letter.`,"bad");return}
        busy=true;b.style.visibility="hidden";fly(b,L[step],{scale:.8});step++;G.score(`${step-1}/${n}`);
        G.wait(()=>{paint();pop(L[step-1].querySelector("b"));hop(hero.firstElementChild,34);G.prog(step-1,n);G.msg(`${cur}, ${ans}!`,"good");speak(ans)},still()?0:380);
        if(step>n)G.wait(()=>G.end(miss===0?3:miss<=2?2:1,`You climbed from ${lad[0]} to ${lad[n]}!`),2200);else G.wait(next,1900)}))}
    G.hear(()=>speak(lad[Math.min(step,n+1)-1]));next();
  });

  // ---------- 26. Daily Quest: three stops on the way to the treasure ----------
  def("quest",G=>{
    const d=today(),seed=[...d].reduce((a,c)=>a+c.charCodeAt(0),0),play=ALL.filter(g=>g.id!=="quest"),quest=[0,1,2].map(k=>play[(seed*7+k*5)%play.length]);
    const done=prog.plays[d]||[],left=quest.filter(g=>!done.includes(g.id)).length,all=!left;if(all&&!prog.badges.includes(d)){prog.badges.push(d);saveProg()}
    let streak=0;const dt=new Date();for(;;){const k=dt.toISOString().slice(0,10);if(prog.plays[k]&&prog.plays[k].length){streak++;dt.setDate(dt.getDate()-1)}else if(k===d)dt.setDate(dt.getDate()-1);else break}
    G.score(`${streak} day streak`);
    const L=prog.badges.map((b,k)=>String.fromCharCode(65+k%26));
    G.render(ask(all?"You finished today's quest! Come back tomorrow for a new one.":`Play ${left===3?"these three games":left===1?"one more game":"two more games"} to open today's treasure.`,null,false)+
      `<div class="g-quest">${quest.map((g,k)=>`<button class="qs-stop ${done.includes(g.id)?"ok":""}" data-id="${g.id}" style="--i:${k};--c:${gcol(g)}"><span class="qs-ic">${icon(g.id)}</span><b>${g.name.replace("Magic of ","")}</b><small>${done.includes(g.id)?"Done!":"Tap to play"}</small></button>`).join("")}<div class="qs-chest ${all?"open":""}">${CHEST}${all?`<span class="qs-badge">${L[L.length-1]}</span>`:""}</div></div>
      <div class="g-shelf"><h3>Your letter badges</h3><div>${L.length?L.map((c,k)=>`<span class="${isVowel(c)?"vow":""}" style="--c:${TOY[k%6]}">${c}</span>`).join(""):`<p>Finish a quest to earn your first one.</p>`}</div></div>`+MSG);
    G.prog(3-left,3);G.$$(".qs-stop").forEach(b=>b.addEventListener("click",()=>open(b.dataset.id)));
    if(all)G.wait(()=>{burst(G.$(".qs-chest"),["★","♥"],14);hop(G.$(".qs-chest"),20)},500);
  });

  // ---------- 27. Sound Mahjong: tiles pair up when the letter AND its sound are the same ----------
  // Pictures only this game needs; everything else comes from PICS.
  const MJ_PICS={
    igloo:()=>IGLOO,unicorn:()=>at(4,-2,92,101,HERO_ART.murphy),
    rain:()=>`<g stroke="#2f8fd1" stroke-width="6" stroke-linecap="round"><path d="M30 64L25 76M50 64L45 76M70 64L65 76M40 80L35 92M60 80L55 92"/></g><path d="M24 56Q8 54 10 40Q12 28 26 29Q30 10 50 11Q68 12 71 28Q90 27 90 43Q89 56 74 56Z" fill="#c9d8ef" ${INK}/>`,
    cube:()=>`<path d="M50 10L88 28V70L50 90L12 70V28Z" fill="#f08a24" ${INK}/><path d="M50 10L88 28L50 48L12 28Z" fill="#ffc93c" ${INK}/><path d="M50 48L88 28V70L50 90Z" fill="#d86a10" ${INK}/>`,
    pencil:()=>`<g transform="rotate(42 50 50)"><path d="M38 14H62V70L50 94L38 70Z" fill="#ffc93c" ${INK}/><path d="M50 16V68" stroke="#d99a00" stroke-width="3"/><path d="M38 70H62L50 94Z" fill="#ffe6c2" ${INK}/><path d="M45.500 85L50 94L54.500 85Z" fill="#28306a"/><rect x="38" y="0" width="24" height="15" rx="6" fill="#ff8fa3" ${INK}/><rect x="38" y="13" width="24" height="7" fill="#c3c9e4" ${INK}/></g>`,
    gem:()=>`<path d="M26 18H74L92 42L50 90L8 42Z" fill="#19a7b8" ${INK}/><path d="M26 18L34 42H8ZM74 18L66 42H92ZM34 42H66L50 90Z" fill="#7fe0e8" ${INK}/><path d="M34 42L50 18L66 42Z" fill="#c9f5f8" ${INK}/>`,
    nest:()=>`<g fill="#9fd8f0" ${INK}><ellipse cx="32" cy="42" rx="13" ry="17"/><ellipse cx="68" cy="42" rx="13" ry="17"/><ellipse cx="50" cy="38" rx="13" ry="18"/></g><path d="M8 48Q50 64 92 48Q90 88 50 88Q10 88 8 48Z" fill="#b5743a" ${INK}/><path d="M16 60Q40 74 62 66M34 80Q60 82 82 62M20 72Q32 74 42 82M58 58Q74 60 88 54" fill="none" stroke="#7a4b22" stroke-width="3" stroke-linecap="round"/>`,
    van:()=>`<path d="M8 72V30Q8 22 16 22H62Q70 22 75 30L84 46Q94 48 94 58V72Z" fill="#45b552" ${INK}/><path d="M60 30H68L77 46H60Z" fill="#cdeafd" ${INK}/><rect x="18" y="30" width="32" height="16" rx="3" fill="#cdeafd" ${INK}/><path d="M8 58H94" stroke="#fff" stroke-width="4"/><g fill="#fff" ${INK}><circle cx="28" cy="74" r="11"/><circle cx="74" cy="74" r="11"/></g><circle cx="28" cy="74" r="3" fill="#28306a"/><circle cx="74" cy="74" r="3" fill="#28306a"/>`,
    "yo-yo":()=>`<path d="M50 40V10Q50 2 60 4Q68 8 60 14Q54 16 50 12" fill="none" ${INK}/><circle cx="50" cy="60" r="33" fill="#e8524a" ${INK}/><circle cx="50" cy="60" r="20" fill="#ffc93c" ${INK}/>`+HERO_ART.star(50,60,11,"#fff"),
    dice:()=>`<g transform="rotate(-10 34 60)"><rect x="8" y="36" width="48" height="48" rx="10" fill="#e8524a" ${INK}/><g fill="#fff"><circle cx="21" cy="49" r="5"/><circle cx="43" cy="49" r="5"/><circle cx="32" cy="60" r="5"/><circle cx="21" cy="71" r="5"/><circle cx="43" cy="71" r="5"/></g></g><g transform="rotate(12 70 36)"><rect x="50" y="12" width="42" height="42" rx="9" fill="#fff" ${INK}/><g fill="#28306a"><circle cx="61" cy="23" r="4.500"/><circle cx="71" cy="33" r="4.500"/><circle cx="81" cy="43" r="4.500"/></g></g>`,
    giraffe:()=>`<path d="M38 50H62L70 94H30Z" fill="#ffc93c" ${INK}/><g fill="#c9772b"><circle cx="43" cy="64" r="5"/><circle cx="57" cy="72" r="6"/><circle cx="43" cy="83" r="5"/></g><path d="M41 18V6M59 18V6" ${INK}/><circle cx="41" cy="6" r="4.500" fill="#c9772b" ${INK}/><circle cx="59" cy="6" r="4.500" fill="#c9772b" ${INK}/><path d="M30 26L10 20Q12 36 30 36ZM70 26L90 20Q88 36 70 36Z" fill="#ffc93c" ${INK}/><path d="M28 28Q28 14 50 14Q72 14 72 28L66 50Q62 60 50 60Q38 60 34 50Z" fill="#ffc93c" ${INK}/><path d="M34 46Q50 36 66 46Q66 61 50 61Q34 61 34 46Z" fill="#ffe6c2" ${INK}/>${eyes(40,60,31,4)}<circle cx="45" cy="48" r="2" fill="#28306a"/><circle cx="55" cy="48" r="2" fill="#28306a"/><path d="M45 54Q50 57 55 54" fill="none" ${INK}/>`,
    zebra:()=>`<path d="M30 26L22 4L42 16ZM70 26L78 4L58 16Z" fill="#fff" ${INK}/><path d="M42 14Q50 2 58 14V30H42Z" fill="#28306a"/><path d="M26 34Q26 14 50 14Q74 14 74 34L66 72Q64 92 50 92Q36 92 34 72Z" fill="#fff" ${INK}/><g fill="#28306a"><path d="M43 14H57L50 34Z"/><path d="M27 28L40 34L28 38ZM73 28L60 34L72 38ZM30 50L41 53L32 58ZM70 50L59 53L68 58Z"/></g><path d="M34 70Q50 60 66 70Q64 92 50 92Q36 92 34 70Z" fill="#8a92b8" ${INK}/>${eyes(39,61,45,4)}<circle cx="44" cy="77" r="2.500" fill="#28306a"/><circle cx="56" cy="77" r="2.500" fill="#28306a"/><path d="M44 84Q50 88 56 84" fill="none" ${INK}/>`};
  // letter, kind (short, long, soft or plain), then [spelling on the first tile, word]; the partner tile shows the letter by itself.
  // Long vowels play the recorded letter NAME, which is the long sound. Soft c and g play the recorded s and j.
  const MJ=[["a","short",["a","apple"]],["e","short",["e","bed"],["e","elephant"],["e","pen"]],["i","short",["i","igloo"],["i","fish"]],["o","short",["o","octopus"],["o","log"]],["u","short",["u","umbrella"],["u","truck"]],
    ["a","long",["ai","rain"],["a_e","cake"],["a_e","lake"]],["e","long",["ee","bee"],["ee","tree"],["ey","key"]],["i","long",["igh","light"],["i_e","kite"]],["o","long",["oa","boat"],["oa","coat"]],["u","long",["u_e","cube"],["u","unicorn"]],
    ["c","soft",["c","pencil"]],["g","soft",["g","gem"]],
    ...Object.entries({b:"bear book balloon",c:"cat car cookie",d:"dog duck",f:"fish fox",g:"goat",h:"hat house hen",j:"jar jug",k:"king kangaroo",l:"ladybug",m:"moon mouse monkey",n:"nest",p:"penguin pizza",q:"queen",r:"rabbit rocket ring",s:"sun socks",t:"tiger turtle",v:"van",w:"wing watermelon",x:"box",y:"yo-yo",z:"zebra"}).map(([l,w])=>[l,"",...w.split(" ").map(x=>[l,x])])];
  // Level 2: the two tiles of a pair show different words, so the picture no longer gives the match away. Extra words for sounds with only one above.
  const MJ_MORE={ashort:["a","cat hat"],csoft:["c","dice"],gsoft:["g","giraffe"],g:["g","dog bug log"],l:["l","lake log"],n:["n","hen pen"],v:["v","avocado"],x:["x","fox"]};
  const mjReplay=hard=>{try{localStorage.setItem("mor_mj",hard?"2":"1")}catch(e){}open("mahjong")};
  const MJ_BOARDS={small:{cols:6,rows:4,layers:[[4,6,6,4],[0,4,4,0],[0,2,0,0]]},big:{cols:8,rows:4,layers:[[6,8,8,6],[0,4,4,0],[0,2,0,0]]}};
  def("mahjong",G=>{
    let hard=false;try{hard=localStorage.getItem("mor_mj")==="2"}catch(e){}
    const words=([l,k,...o])=>{const m=hard&&MJ_MORE[l+k];return m?[...o,...m[1].split(" ").map(w=>[m[0],w])]:o};
    const wide=innerWidth>=700&&!["pp","p"].includes(level()),B=MJ_BOARDS[wide?"big":"small"],get=(l,k)=>MJ.find(m=>m[0]===l&&m[1]===k);
    const cells=B.layers.flatMap((rows,z)=>rows.flatMap((n,y)=>Array.from({length:n},(_,i)=>({x:(B.cols-n)/2+i,y,z})))),need=cells.length/2;
    // look-alikes first: the same letter with two different sounds, so listening matters
    const sets=shuffle("aeiou".split("")).slice(0,wide?4:3).flatMap(v=>[get(v,"short"),get(v,"long")]);
    (wide?["c","g"]:shuffle(["c","g"]).slice(0,1)).forEach(l=>sets.push(get(l,""),get(l,"soft")));
    sets.push(...shuffle(MJ.filter(m=>!m[1]&&!sets.includes(m)&&(!hard||words(m).length>1))).slice(0,need-sets.length));
    const faces=sets.map(m=>{const [l,k]=m,[a,b]=shuffle(words(m));return {l,k,w:a[1],w2:hard?b[1]:a[1],key:l+k,sp:a[0]}});
    const say=t=>t.k==="long"?sayName(t.l):sayLetter(t.k==="soft"?{c:"s",g:"j"}[t.l]:t.l);
    const free=(t,all)=>!all.some(o=>o!==t&&o.x===t.x&&o.y===t.y&&o.z>t.z)&&!(all.some(o=>o.y===t.y&&o.z===t.z&&o.x===t.x-1)&&all.some(o=>o.y===t.y&&o.z===t.z&&o.x===t.x+1));
    // deal by taking the board apart two open tiles at a time, so every board can be finished
    function deal(pos,pairs){for(let k=0;k<200;k++){let left=[...pos];const out=[];for(const p of shuffle(pairs)){const f=shuffle(left.filter(t=>free(t,left)));if(f.length<2)break;p.forEach((t,i)=>out.push([t,f[i]]));left=left.filter(c=>c!==f[0]&&c!==f[1])}if(!left.length)return out}return null}
    let tiles=[],sel=null,busy=false,done=0,miss=0;
    const pairs=faces.map(f=>[{...f,g:f.sp},{...f,g:f.l,w:f.w2}]);deal(cells,pairs).forEach(([t,c])=>tiles.push(Object.assign(t,{x:c.x,y:c.y,z:c.z})));
    const total=pairs.length;G.score(`0/${total}`);
    const art=w=>MJ_PICS[w]?MJ_PICS[w]():PICS[w],vow=t=>isVowel(t.l);
    G.render(`<div class="g-ask mj-ask"><p>${hard?"The pictures are different now! Listen, then match the same letter and the same sound.":"Tap a tile to hear it. Match tiles with the same letter and the same sound."}</p><span class="g-row"><button class="g-btn" id="hint">Hint</button><button class="g-btn" id="mix">Mix up</button><button class="g-btn" id="lvl">${hard?"Easier":"Harder"}</button></span></div>
      <div class="g-mj" style="--cols:${B.cols};--rows:${B.rows}">${tiles.map((t,i)=>`<button class="mj-t" data-i="${i}"><span class="mj-f"><b class="${vow(t)?"vow":""} n${t.g.length}">${t.g}</b><svg viewBox="0 0 100 100" aria-hidden="true">${art(t.w)}</svg></span></button>`).join("")}</div>`+MSG);
    G.$$(".mj-t").forEach(b=>{tiles[b.dataset.i].el=b});G.prog(0,total);
    function place(){tiles.forEach(t=>{const s=t.el.style,f=free(t,tiles);s.setProperty("--x",t.x);s.setProperty("--y",t.y);s.setProperty("--z",t.z);s.zIndex=t.z*100+t.y*10+Math.round(t.x);t.el.classList.toggle("stuck",!f);
      t.el.setAttribute("aria-label",`${t.g.replace("_"," blank ")} as in ${t.w}${f?"":", stuck"}`)})}
    place();tiles.forEach(t=>t.el.style.setProperty("--i",t.x+t.y+t.z*4));
    const open=()=>tiles.filter(t=>free(t,tiles)),move=()=>{const f=open();for(const a of f)for(const b of f)if(a!==b&&a.key===b.key)return [a,b];return null};
    const pick1=t=>{if(sel)sel.el.classList.remove("sel");sel=t;if(t)t.el.classList.add("sel")};
    function mix(text){pick1(null);const by={},pr=[];tiles.forEach(t=>{(by[t.key]=by[t.key]||[]).push(t);if(by[t.key].length===2){pr.push(by[t.key]);by[t.key]=[]}});
      // a tall pile can be impossible to finish; then lay the last tiles out flat
      const out=deal(tiles.map(t=>({x:t.x,y:t.y,z:t.z})),pr)||deal(cells.filter(c=>!c.z).slice(0,tiles.length),pr);
      out.forEach(([t,c])=>Object.assign(t,{x:c.x,y:c.y,z:c.z}));place();G.msg(text)}
    G.$("#lvl").addEventListener("click",()=>mjReplay(!hard));
    G.$("#mix").addEventListener("click",()=>{if(!busy&&tiles.length)mix("All mixed up!")});
    G.$("#hint").addEventListener("click",()=>{if(busy)return;const m=move();if(!m)return;miss++;pick1(null);m.forEach(t=>{t.el.classList.add("hint");hop(t.el.firstElementChild,14);G.wait(()=>t.el.classList.remove("hint"),1800)});say(m[0])});
    G.$(".g-mj").addEventListener("click",e=>{const b=e.target.closest(".mj-t");if(!b||busy)return;const t=tiles.find(x=>x.el===b);if(!t)return;say(t);
      if(!free(t,tiles)){shake(b.firstElementChild);return G.msg("That tile is stuck. Pick one with an open side.")}
      if(t===sel)return pick1(null);
      if(!sel){pick1(t);hop(b.firstElementChild,8);return G.msg(`${t.g} as in ${t.w}`)}
      const a=sel;busy=true;b.classList.add("sel");
      // let the recorded sound finish before anything else makes a noise
      G.wait(()=>{busy=false;sel=null;[a,t].forEach(x=>x.el.classList.remove("sel"));
        if(a.key!==t.key){miss++;[a,t].forEach(x=>shake(x.el.firstElementChild));
          const s=x=>x.k==="soft"?{c:"s",g:"j"}[x.l]:x.l+(x.k==="long"?"L":"");
          return G.msg(a.l===t.l?`Both have ${a.l}, but the sounds are different. Listen again.`:s(a)===s(t)||["ck","kc"].includes(s(a)+s(t))?"Same sound, but the letters are different.":"Those don't match. Listen for the same sound.","bad")}
        tiles=tiles.filter(x=>x!==a&&x!==t);done++;sessionWords.push(a.w,t.w);G.score(`${done}/${total}`);
        const p=a.el.getBoundingClientRect(),q=t.el.getBoundingClientRect(),mx=(p.left+q.left)/2,my=(p.top+q.top)/2;
        [[a,p],[t,q]].forEach(([x,r],i)=>{x.el.style.zIndex=900;x.el.classList.add("gone");mv(x.el.firstElementChild,[{transform:"none"},{transform:`translate(${mx-r.left+(i?1:-1)*r.width/2}px,${my-r.top}px) scale(1.15)`,offset:.55},{transform:`translate(${mx-r.left}px,${my-r.top}px) scale(0)`}],{duration:760,easing:"ease-in-out",fill:"forwards"}).then(()=>x.el.remove())});
        G.wait(()=>burst(a.el,["★","♥"],8),still()?0:380);
        place();G.prog(done,total);
        const as=a.w===t.w?a.w:`${a.w} and ${t.w}`;G.msg(a.g===t.g?`${a.g} and ${t.g} match, as in ${as}!`:`${a.g} and ${t.g} make the same sound, as in ${as}!`,"good");G.wait(()=>speak(a.w===t.w?a.w:a.w+", "+t.w),550);
        if(!tiles.length)return G.wait(()=>{const n=miss<=3?3:miss<=8?2:1;G.end(n,`You matched all ${total} pairs of sounds!`);
          const row=!hard&&n>1&&G.$(".g-done .g-row");if(row){const b=document.createElement("button");b.className="g-btn";b.id="harder";b.textContent="Try the harder level";b.addEventListener("click",()=>mjReplay(true));row.children[0].after(b)}},1900);
        if(!move()){busy=true;G.wait(()=>{busy=false;mix("No open matches, so the tiles got mixed up. Keep going!")},1500)}
      },650)});
  });

  // the picture on each game's tile in the games hub
  const bk=(x,y,r,c,k)=>`<g transform="translate(${x} ${y}) rotate(${r})"><rect width="52" height="62" rx="7" fill="${c}" ${INK}/><path d="M9 1V61" stroke="#28306a" stroke-width="2" opacity=".45"/><g transform="translate(3 0) scale(.86)">${COVERS[k]}</g></g>`;
  const tl=(x,y,c,t)=>`<g transform="translate(${x} ${y})"><rect width="34" height="36" rx="9" fill="${c}" stroke="#fff" stroke-width="3"/><text x="17" y="26" text-anchor="middle" font-family="Fredoka,sans-serif" font-weight="700" font-size="25" fill="#fff">${t}</text></g>`;
  const P=w=>typeof PICS!=="undefined"?PICS[w]:"";
  const GAME_ART={
    match:()=>V(130,86,bk(8,20,-10,"#f08a24",1)+bk(68,12,10,"#3f6fd0",0)),build:()=>ENGINE,swat:()=>FROG,bingo:()=>MACHINE,boom:()=>V(130,120,at(-4,12,72,90,V(100,124,`<path d="M50 8C74 8 90 44 90 74C90 100 72 116 50 116C28 116 10 100 10 74C10 44 26 8 50 8Z" fill="#7a55d6" ${INK}/><g fill="#fff" opacity=".75"><circle cx="34" cy="44" r="7"/><circle cx="64" cy="34" r="6"/><circle cx="56" cy="62" r="8"/><circle cx="28" cy="78" r="6"/><circle cx="70" cy="86" r="7"/></g>`))+at(56,26,76,76,BOOM)),
    connect:()=>V(120,80,at(4,8,62,62,TOK[1])+at(56,14,60,60,TOK[2])),color:()=>V(110,84,`<path d="M22 28H88L81 76Q55 86 29 76Z" fill="#fff" ${INK}/><ellipse cx="55" cy="28" rx="33" ry="11" fill="#e8524a" ${INK}/><path d="M32 36Q34 58 40 38Q46 50 50 40Q56 66 62 40" fill="#e8524a" stroke="#e8524a" stroke-width="6" stroke-linejoin="round"/><path d="M66 26L96 -4" stroke="#28306a" stroke-width="11" stroke-linecap="round"/><path d="M68 24L95 -3" stroke="#ffc93c" stroke-width="6" stroke-linecap="round"/>`),
    hunt:()=>V(110,90,`<path d="M55 0V14" ${INK}/><rect x="40" y="12" width="30" height="12" rx="5" fill="#28306a"/><rect x="12" y="22" width="86" height="60" rx="24" fill="#ffe48a" ${INK}/><path d="M24 26Q17 52 24 78M86 26Q93 52 86 78" stroke="#e8524a" stroke-width="7" fill="none"/><text x="55" y="62" text-anchor="middle" font-family="Fredoka,sans-serif" font-weight="700" font-size="28" fill="#28306a">the</text>`),
    balloons:()=>balloon(2,"#3f6fd0","#7ea6f2"),ships:()=>V(130,90,`<path d="M62 4V56" ${INK}/><path d="M66 6L104 52H66Z" fill="#fff" ${INK}/><path d="M58 16L30 52H58Z" fill="#ffc93c" ${INK}/><path d="M10 56H122L106 84H28Z" fill="#e8524a" ${INK}/><path d="M36 70H98" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-dasharray="1 14"/>`),
    living:()=>V(130,96,`<path d="M65 90Q36 76 6 84V46Q36 38 65 54Q94 38 124 46V84Q94 76 65 90Z" fill="#fff" ${INK}/><path d="M65 54V88" ${INK}/>`+at(34,-8,62,62,V(100,100,P("fish")||P("frog")))),trail:()=>HERO_ART.scout,
    arch:()=>V(140,90,RB.map((c,i)=>`<path d="M${12+i*8} 88V74A${58-i*8} ${58-i*8} 0 0 1 ${128-i*8} 74V88" fill="none" stroke="${c}" stroke-width="8.500"/>`).join("")+tl(20,50,"#28306a","b")+tl(53,46,"#2f72cf","a")+tl(86,50,"#28306a","c")),
    blend:()=>V(170,96,[["#7fd377",4],["#a5e69a",42]].map(([c,x])=>`<circle cx="${x+26}" cy="60" r="25" fill="${c}" ${INK}/>`).join("")+at(82,2,82,92,CATHEAD)),family:()=>MONSTER,
    syllable:()=>V(140,76,`<g transform="rotate(-8 40 40)"><rect x="4" y="16" width="60" height="48" rx="8" fill="#8f4a2a" ${INK}/><path d="M34 18V62" stroke="#6b3219" stroke-width="3"/><rect x="10" y="22" width="19" height="36" rx="4" fill="#a95d38"/><rect x="39" y="22" width="19" height="36" rx="4" fill="#a95d38"/></g><g transform="rotate(9 104 40)"><rect x="76" y="16" width="60" height="48" rx="8" fill="#8f4a2a" ${INK}/><path d="M106 18V62" stroke="#6b3219" stroke-width="3"/><rect x="82" y="22" width="19" height="36" rx="4" fill="#a95d38"/><rect x="111" y="22" width="19" height="36" rx="4" fill="#a95d38"/></g>`),
    vowel:()=>V(100,100,P("octopus")),missing:()=>MOUSE,scramble:()=>CAULDRON,spell:()=>V(120,96,`<rect x="10" y="14" width="80" height="78" rx="9" fill="#fff" ${INK}/><path d="M28 14V92" stroke="#e8524a" stroke-width="3"/><path d="M38 38H80M38 56H80M38 74H66" stroke="#a9c5ee" stroke-width="4" stroke-linecap="round"/><g transform="rotate(38 88 46)"><path d="M78 4H98V66L88 84L78 66Z" fill="#ffc93c" ${INK}/><path d="M78 66H98L88 84Z" fill="#ffe6c2" ${INK}/><rect x="78" y="-4" width="20" height="12" rx="4" fill="#ff8fa3" ${INK}/></g>`),
    rhyme:()=>V(130,92,at(4,26,62,62,V(100,100,P("cat")))+at(66,30,58,58,V(100,100,P("hat")))+`<g fill="#fff" stroke="#28306a" stroke-width="2.500"><path d="M58 26V4L78 0V20" fill="none" stroke-width="5"/><circle cx="53" cy="27" r="6"/><circle cx="73" cy="21" r="6"/></g>`),
    sentence:()=>V(140,84,`<path d="M0 84V40H24V84ZM116 84V40H140V84Z" fill="#5fbb62" ${INK}/><path d="M24 72H116V84H24Z" fill="#5bb4e6"/>`+[0,1,2].map(i=>`<rect x="${20+i*34}" y="40" width="33" height="17" rx="4" fill="#f3cf94" ${INK}/>`).join("")+at(48,-8,46,50,heroSVG())),
    mahjong:()=>V(130,100,[[8,16,-7,"oa"],[66,8,7,"o"]].map(([x,y,r,g])=>`<g transform="translate(${x} ${y}) rotate(${r})"><rect x="5" y="6" width="52" height="74" rx="9" fill="#2f9a41" ${INK}/><rect width="52" height="74" rx="9" fill="#fffaf0" ${INK}/><text x="26" y="27" text-anchor="middle" font-family="Fredoka,sans-serif" font-weight="700" font-size="27" fill="#2f72cf">${g}</text>${at(7,32,38,38,V(100,100,P("boat")))}</g>`).join("")),
    story:()=>V(130,96,`<path d="M65 90Q36 76 6 84V22Q36 14 65 30Q94 14 124 22V84Q94 76 65 90Z" fill="#fff" ${INK}/><path d="M65 30V88" ${INK}/><path d="M76 42Q94 34 112 38M76 56Q94 48 112 52M76 70Q94 62 104 65" stroke="#a9c5ee" stroke-width="4" stroke-linecap="round" fill="none"/>`+at(14,28,42,46,V(100,100,P("sun")))),speed:()=>BALL,
    ladder:()=>V(120,96,`<path d="M60 96Q46 70 60 48Q74 26 60 0" stroke="#28306a" stroke-width="14" fill="none"/><path d="M60 96Q46 70 60 48Q74 26 60 0" stroke="#45b552" stroke-width="8" fill="none"/>`+[[56,66,"l"],[63,42,"r"],[60,18,"l"]].map(([x,y,s])=>`<path transform="translate(${x} ${y}) scale(${s==="l"?-1:1} 1)" d="M0 6Q18 -16 50 -2Q42 22 18 20Q6 18 0 6Z" fill="#8fe08d" ${INK}/>`).join("")),quest:()=>CHEST};

  return {RUN,GAME_ART};
})();
