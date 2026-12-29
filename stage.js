// The game world: full-screen paper pop-up scenes, the heroes, the progress trail, the results page,
// and the small toolkit (G) every game in games.js is built with.
// Loaded before the main script; it only touches the app's globals ($, prog, HEROES, landOf, speak...) when called.

// ---------- Heroes (also used by the quest map, "Who's playing?" and the dashboards) ----------
const HERO_ART=(()=>{
  const eye=(x,y,r=4)=>`<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r*1.25}" fill="#2a2140"/><circle cx="${x+r*.35}" cy="${y-r*.5}" r="${r*.42}" fill="#fff"/><circle cx="${x-r*.4}" cy="${y+r*.5}" r="${r*.2}" fill="#fff" opacity=".8"/>`;
  const star=(x,y,r,c="#ffc93c",cls="")=>{let d="";for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,q=i%2?r*.48:r;d+=(i?"L":"M")+(x+Math.cos(a)*q).toFixed(1)+" "+(y+Math.sin(a)*q).toFixed(1)}return `<path ${cls?`class="${cls}"`:""} d="${d}Z" fill="${c}" stroke="${c}" stroke-width="${(r*.25).toFixed(1)}" stroke-linejoin="round"/>`};
  const shadow=`<ellipse cx="50" cy="105" rx="25" ry="4.500" fill="rgba(20,20,60,.2)"/>`;
  const svg=s=>`<svg viewBox="0 0 100 110" aria-hidden="true">${s}</svg>`;
  const kyle=(pack="")=>shadow+pack+
    `<ellipse cx="41" cy="102" rx="8" ry="4.500" fill="#3a2690"/><ellipse cx="59" cy="102" rx="8" ry="4.500" fill="#3a2690"/>
    <path d="M27 101Q27 76 42 70H58Q73 76 73 101Q50 107 27 101Z" fill="#6b4ed6"/><path d="M27 101Q27 82 36 73Q34 92 40 103.500Q33 103 27 101Z" fill="#5438b8"/>
    ${star(37,93,3)}${star(63,90,3)}${star(52,99,2.4)}
    <path d="M31 80Q21 82 18 74" stroke="#6b4ed6" stroke-width="9.500" fill="none" stroke-linecap="round"/><circle cx="17.500" cy="72" r="4.600" fill="#ffdcb8"/>
    <g class="h-arm"><path d="M69 80Q79 80 82 71" stroke="#6b4ed6" stroke-width="9.500" fill="none" stroke-linecap="round"/><path d="M82 74L89 48" stroke="#9a6536" stroke-width="3.600" stroke-linecap="round"/><circle cx="82.500" cy="69" r="4.600" fill="#ffdcb8"/>${star(90,42,8,"#ffc93c","hglow")}</g>
    <circle cx="50" cy="52" r="22" fill="#ffdcb8"/>
    <path d="M29 55Q27 78 41 85Q50 97 59 85Q73 78 71 55Q66 67 58 65Q50 61 42 65Q34 67 29 55Z" fill="#fff"/><path d="M41 85Q50 97 59 85Q55 88 50 86Q45 88 41 85Z" fill="#dcd8f2"/>
    <path d="M50 65Q43 71 36 66Q43 61 50 63Q57 61 64 66Q57 71 50 65Z" fill="#ecebfa"/><path d="M46.500 69.500Q50 73.500 53.500 69.500" stroke="#c4664a" stroke-width="2.200" fill="none" stroke-linecap="round"/>
    <g class="h-eyes">${eye(41.500,51)}${eye(58.500,51)}</g><circle cx="34.500" cy="58" r="3.800" fill="#ff9fa6" opacity=".65"/><circle cx="65.500" cy="58" r="3.800" fill="#ff9fa6" opacity=".65"/><ellipse cx="50" cy="57.500" rx="3.400" ry="2.700" fill="#ffb996"/>
    <path d="M27 37Q33 12 60 3Q69 1 70 7Q64 8 63 12Q72 20 74 37Q50 44 27 37Z" fill="#6b4ed6"/><path d="M27 37Q33 12 60 3Q42 16 41 40Q33 39 27 37Z" fill="#5438b8"/>
    <path d="M17 38Q50 27 83 38Q86 43 79 44Q50 35 21 44Q14 43 17 38Z" fill="#4a2fae"/><path d="M29 35Q50 28 72 35L72.500 38Q50 31.500 28 38Z" fill="#ffc93c"/>
    ${star(54,20,4.200)}${star(43,28,2.600)}${star(64,27,2.600)}<circle cx="70" cy="7" r="3.600" fill="#ffc93c"/>`;
  const rocky=shadow+
    `<path d="M68 92Q92 98 91 78Q90 72 84 74" stroke="#38a34c" stroke-width="10" fill="none" stroke-linecap="round"/><path d="M86 77L78 69L92 65Z" fill="#ffa53a" stroke="#ffa53a" stroke-width="2" stroke-linejoin="round"/>
    <path d="M33 74Q12 66 11 48Q19 53 22 50Q25 58 31 55Q32 62 38 62Z" fill="#ffa53a"/><path d="M67 74Q88 66 89 48Q81 53 78 50Q75 58 69 55Q68 62 62 62Z" fill="#ffa53a"/>
    <ellipse cx="38" cy="101" rx="10" ry="5" fill="#38a34c"/><ellipse cx="62" cy="101" rx="10" ry="5" fill="#38a34c"/>
    <ellipse cx="50" cy="82" rx="22" ry="21" fill="#4fbf63"/><ellipse cx="50" cy="86" rx="13.500" ry="15" fill="#ffeeb0"/><path d="M40 80h20M38.500 87h23M41 94h18" stroke="#f3cf6a" stroke-width="2.400" stroke-linecap="round"/>
    <path d="M31 78Q23 80 22 87" stroke="#4fbf63" stroke-width="8" fill="none" stroke-linecap="round"/><g class="h-arm"><path d="M69 78Q77 78 80 70" stroke="#4fbf63" stroke-width="8" fill="none" stroke-linecap="round"/></g>
    <path d="M36 22Q28 14 30 4Q40 8 43 18Z" fill="#ffeeb0"/><path d="M64 22Q72 14 70 4Q60 8 57 18Z" fill="#ffeeb0"/><path d="M50 4L56 16H44Z" fill="#ffa53a" stroke="#ffa53a" stroke-width="2.500" stroke-linejoin="round"/>
    <path d="M25 40Q25 14 50 14Q75 14 75 40Q80 46 76 54Q70 66 50 66Q30 66 24 54Q20 46 25 40Z" fill="#4fbf63"/><path d="M28 50Q34 42 50 42Q66 42 72 50Q72 63 50 63Q28 63 28 50Z" fill="#8fe08d"/>
    <circle cx="44" cy="48" r="1.800" fill="#2b7a3a"/><circle cx="56" cy="48" r="1.800" fill="#2b7a3a"/><path d="M40 54Q50 62 60 54" stroke="#2b7a3a" stroke-width="2.400" fill="none" stroke-linecap="round"/><path d="M43.500 56.200L46 60.500L48.300 58.200Z" fill="#fff"/>
    <g class="h-eyes">${eye(37.500,34,5)}${eye(62.500,34,5)}</g><circle cx="29.500" cy="45" r="4" fill="#ff9fa6" opacity=".6"/><circle cx="70.500" cy="45" r="4" fill="#ff9fa6" opacity=".6"/>
    <path class="hglow" d="M80 61Q86 60 87 52Q92 58 89 64Q85 69 79 66Q76 63 80 61Z" fill="#ffc93c"/>`;
  const murphy=shadow+
    `<path d="M27 84Q10 80 10 62" stroke="#e8524a" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M27 88Q9 90 6 74" stroke="#ffc93c" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M29 92Q14 99 7 88" stroke="#3f8fe0" stroke-width="6" fill="none" stroke-linecap="round"/>
    <g fill="#f3effc"><rect x="31" y="88" width="10" height="15" rx="5"/><rect x="59" y="88" width="10" height="15" rx="5"/></g><g fill="#fff"><rect x="41" y="89" width="10" height="15" rx="5"/><rect x="51" y="89" width="0" height="15"/></g><g fill="#a98be8"><path d="M31 98h10v1.500a5 4.500 0 0 1-10 0z"/><path d="M41 99h10v1.500a5 4.500 0 0 1-10 0z"/><path d="M59 98h10v1.500a5 4.500 0 0 1-10 0z"/></g>
    <ellipse cx="50" cy="82" rx="23" ry="16" fill="#fff"/><path d="M30 88Q50 102 70 88Q66 98 50 98Q34 98 30 88Z" fill="#e9e3f8"/>${star(38,83,4.500,"#a98be8")}
    <path d="M34 20Q28 10 32 4Q42 8 43 18Z" fill="#fff"/><path d="M35.500 17Q32 11 34 8Q39 11 40 17Z" fill="#ffc4d6"/><path d="M67 20Q73 10 69 4Q59 8 58 18Z" fill="#fff"/><path d="M65.500 17Q69 11 67 8Q62 11 61 17Z" fill="#ffc4d6"/>
    <path d="M26 40Q26 16 50 16Q74 16 74 40Q78 50 72 58Q64 67 50 67Q36 67 28 58Q22 50 26 40Z" fill="#fff"/><ellipse cx="50" cy="56" rx="17" ry="10" fill="#ffe3ec"/>
    <circle cx="44" cy="54" r="1.700" fill="#c77f9c"/><circle cx="56" cy="54" r="1.700" fill="#c77f9c"/><path d="M44 59.500Q50 64 56 59.500" stroke="#c77f9c" stroke-width="2.200" fill="none" stroke-linecap="round"/>
    <g class="h-eyes">${eye(36.500,40,4.800)}${eye(63.500,40,4.800)}</g><circle cx="29.500" cy="50" r="4" fill="#ff9fc0" opacity=".55"/><circle cx="70.500" cy="50" r="4" fill="#ff9fc0" opacity=".55"/>
    <path d="M41 22Q24 22 21 42Q20 56 27 66" stroke="#e8524a" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M44 21Q30 26 27 40" stroke="#ffc93c" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M48 20Q38 25 35 33" stroke="#45b552" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M52 19Q46 23 44 29" stroke="#3f8fe0" stroke-width="7" fill="none" stroke-linecap="round"/>
    <path class="hglow" d="M44.500 20L51 -2L56.500 19.500Q50 23 44.500 20Z" fill="#ffc93c"/><path d="M46.500 14.500L54.500 12M48.500 8L53 6.500" stroke="#e39a12" stroke-width="1.800" stroke-linecap="round"/>`;
  const pack=`<rect x="22" y="66" width="22" height="30" rx="8" fill="#e8524a"/><rect x="20" y="60" width="26" height="9" rx="4.500" fill="#ffc93c"/>`;
  return {kyle:svg(kyle()),rocky:svg(rocky),murphy:svg(murphy),scout:svg(kyle(pack)),head:`<svg viewBox="12 -2 82 90" aria-hidden="true">${kyle()}</svg>`,star};
})();

const STAGE=(()=>{
  const RB=["#e8524a","#f08a24","#ffc93c","#2f9a41","#3f6fd0","#7a55d6"];             // the logo's rainbow pages
  const TOY=["#e8524a","#e2730f","#2f9a41","#8a4fd0","#138a99","#d6457f"];             // darker set for white letters; blue is kept for vowels
  const q=(s,r=document)=>r.querySelector(s),qa=(s,r=document)=>[...r.querySelectorAll(s)];
  const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const RM=matchMedia("(prefers-reduced-motion: reduce)"),still=()=>RM.matches;
  const isVowel=c=>"aeiou".includes(c.toLowerCase());

  // ---------- motion helpers (Web Animations: transform and opacity only) ----------
  const POP="cubic-bezier(.34,1.56,.64,1)";
  function mv(el,frames,o={}){if(!el||still()||!el.animate)return Promise.resolve();return el.animate(frames,Object.assign({duration:400,easing:"ease-out"},o)).finished.catch(()=>{})}
  const shake=el=>mv(el,[{transform:"none"},{transform:"translateX(-9px) rotate(-4deg)"},{transform:"translateX(8px) rotate(4deg)"},{transform:"translateX(-5px) rotate(-2deg)"},{transform:"none"}],{duration:380});
  const hop=(el,h=26)=>mv(el,[{transform:"none"},{transform:"scale(1.1,.86)",offset:.16},{transform:`translateY(-${h}px) scale(.94,1.08)`,offset:.5},{transform:"scale(1.1,.88)",offset:.84},{transform:"none"}],{duration:560});
  const pop=el=>mv(el,[{transform:"scale(.4)"},{transform:"scale(1.14)",offset:.6},{transform:"none"}],{duration:420,easing:POP});
  // a copy of `el` flies in an arc to `to`; resolves when it lands
  function fly(el,to,o={}){
    if(!el||!to||still())return Promise.resolve();
    const a=el.getBoundingClientRect(),b=to.getBoundingClientRect();if(!a.width||!b.width)return Promise.resolve();
    const g=el.cloneNode(true);g.removeAttribute("id");g.classList.add("g-ghost");const fz=getComputedStyle(el).fontSize;g.style.cssText+=`;font-size:${fz};position:fixed;left:${a.left}px;top:${a.top}px;width:${a.width}px;height:${a.height}px;margin:0;z-index:75;pointer-events:none;animation:none`;
    document.body.appendChild(g);
    const dx=b.left+b.width/2-a.left-a.width/2,dy=b.top+b.height/2-a.top-a.height/2,up=o.arc==null?70:o.arc,s=o.scale==null?Math.min(1.1,b.height/a.height):o.scale;
    return mv(g,[{transform:"none"},{transform:`translate(${dx*.5}px,${Math.min(0,dy)*.5+Math.max(0,dy)*.5-up}px) scale(${(1+s)/2+.12}) rotate(${o.spin||8}deg)`,offset:.5},{transform:`translate(${dx}px,${dy}px) scale(${s}) rotate(0)`}],{duration:o.ms||380,easing:"cubic-bezier(.45,.05,.4,1)"}).then(()=>g.remove());
  }
  function burst(el,chars=["★"],n=8){ // paper bits that pop out of an element
    if(!el||still())return;const r=el.getBoundingClientRect();
    for(let i=0;i<n;i++){const s=document.createElement("span");s.className="g-bit";s.textContent=chars[i%chars.length];s.style.cssText=`left:${r.left+r.width/2}px;top:${r.top+r.height/2}px;color:${RB[i%6]}`;document.body.appendChild(s);
      const a=i/n*6.28+Math.random()*.5,d=50+Math.random()*50;mv(s,[{transform:"translate(-50%,-50%) scale(.3)",opacity:1},{transform:`translate(calc(-50% + ${Math.cos(a)*d}px),calc(-50% + ${Math.sin(a)*d-20}px)) scale(1.2) rotate(${a*60}deg)`,opacity:1,offset:.6},{transform:`translate(calc(-50% + ${Math.cos(a)*d*1.15}px),calc(-50% + ${Math.sin(a)*d+30}px)) scale(.6) rotate(${a*90}deg)`,opacity:0}],{duration:850}).then(()=>s.remove())}
  }

  // ---------- paper scenery ----------
  const E='stroke="#fff" stroke-width="4" stroke-linejoin="round" paint-order="stroke"';  // white cut-paper edge
  const S=(w,h,s)=>`<svg viewBox="0 0 ${w} ${h}" aria-hidden="true">${s}</svg>`;
  const A={
    tree:(c="#4fae57",d="#3d9448")=>S(120,150,`<path d="M52 142V96H68V142Z" fill="#a8713f" ${E}/><path d="M60 8C82 8 92 24 90 36C108 40 112 64 98 76C94 98 70 104 60 96C50 104 26 98 22 76C8 64 12 40 30 36C28 24 38 8 60 8Z" fill="${c}" ${E}/><path d="M60 96C70 104 94 98 98 76C108 67 108 52 100 43C100 70 78 86 44 88C48 94 54 99 60 96Z" fill="${d}"/><circle cx="46" cy="42" r="5" fill="#fff" opacity=".28"/><circle cx="62" cy="30" r="4" fill="#fff" opacity=".28"/>`),
    pine:(c="#2f9384",d="#237567")=>S(110,170,`<path d="M48 162V132H62V162Z" fill="#8d6038" ${E}/><path d="M55 8L84 58H71L95 98H80L103 138H7L30 98H15L39 58H26Z" fill="${c}" ${E}/><path d="M55 8L84 58H71L95 98H80L103 138H60Z" fill="${d}"/>`),
    bush:(c="#5cbf60")=>S(140,70,`<path d="M8 66Q4 40 28 38Q34 14 62 20Q86 2 104 26Q134 28 132 66Z" fill="${c}" ${E}/><circle cx="44" cy="46" r="5" fill="#ff8fa3"/><circle cx="84" cy="38" r="5" fill="#ff8fa3"/><circle cx="108" cy="52" r="5" fill="#ff8fa3"/>`),
    blocks:()=>S(150,130,[["A",10,66,"#e8524a",-4],["B",74,68,"#3f6fd0",3],["C",42,8,"#ffc93c",-3]].map(([l,x,y,c,r])=>`<g transform="rotate(${r} ${x+30} ${y+30})"><rect x="${x}" y="${y}" width="58" height="58" rx="10" fill="${c}" ${E}/><rect x="${x+9}" y="${y+9}" width="40" height="40" rx="6" fill="#fff" opacity=".9"/><text x="${x+29}" y="${y+41}" text-anchor="middle" font-family="Fredoka,sans-serif" font-weight="700" font-size="35" fill="${c==="#ffc93c"?"#c98500":c}">${l}</text></g>`).join("")),
    flower:(c="#ff8fa3")=>S(50,80,`<path d="M25 34V76" stroke="#3d9448" stroke-width="5" stroke-linecap="round"/><path d="M25 62Q10 58 8 48Q22 48 25 60Z" fill="#4fae57"/>${[0,72,144,216,288].map(a=>`<ellipse cx="25" cy="14" rx="8" ry="11" fill="${c}" transform="rotate(${a} 25 27)" stroke="#fff" stroke-width="2"/>`).join("")}<circle cx="25" cy="27" r="7" fill="#ffc93c"/>`),
    mushroom:(c="#e8524a")=>S(100,90,`<path d="M38 84Q42 60 38 46H62Q58 60 62 84Z" fill="#fff3df" ${E}/><path d="M6 52Q8 10 50 8Q92 10 94 52Q50 62 6 52Z" fill="${c}" ${E}/><g fill="#fff"><circle cx="30" cy="34" r="7"/><circle cx="56" cy="22" r="6"/><circle cx="72" cy="42" r="8"/><circle cx="46" cy="46" r="4"/></g>`),
    bubble:(t,c="#138a99")=>S(130,100,`<path d="M20 8H110Q124 8 124 22V56Q124 70 110 70H62L42 92L44 70H20Q6 70 6 56V22Q6 8 20 8Z" fill="#fff"/><text x="65" y="53" text-anchor="middle" font-family="Fredoka,sans-serif" font-weight="700" font-size="40" fill="${c}">${t}</text>`),
    crystal:(c="#9a7cf0",d="#7a55d6")=>S(120,150,`<path d="M60 8L84 52L74 144H46L36 52Z" fill="${c}" ${E}/><path d="M60 8L84 52L74 144H60Z" fill="${d}"/><path d="M24 66L38 92L36 144H12L8 92Z" fill="${c}" ${E}/><path d="M24 66L38 92L36 144H24Z" fill="${d}"/><path d="M98 80L112 102L108 144H86L84 102Z" fill="${c}" ${E}/><path d="M98 80L112 102L108 144H98Z" fill="${d}"/><path d="M50 40L46 58" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".7"/>`),
    pencil:(c="#ffc93c",d="#e6a414")=>S(60,190,`<path d="M12 186V52L30 10L48 52V186Z" fill="${c}" ${E}/><path d="M12 52L30 10L48 52Q39 46 30 52Q21 46 12 52Z" fill="#ffe3b8"/><path d="M23 26L30 10L37 26Q30 30 23 26Z" fill="#3a3560"/><path d="M36 50V186H48V52Q42 48 36 50Z" fill="${d}"/><rect x="12" y="160" width="36" height="10" fill="#c9cfe0"/><rect x="12" y="170" width="36" height="16" fill="#ff9fb0"/>`),
    books:()=>S(170,110,`<rect x="14" y="78" width="140" height="28" rx="6" fill="#e8524a" ${E}/><rect x="24" y="83" width="126" height="18" fill="#fff" opacity=".9"/><rect x="26" y="50" width="122" height="28" rx="6" fill="#3f6fd0" ${E}/><rect x="26" y="55" width="110" height="18" fill="#fff" opacity=".9"/><rect x="18" y="22" width="112" height="28" rx="6" fill="#2f9a41" ${E}/><rect x="28" y="27" width="98" height="18" fill="#fff" opacity=".9"/><path d="M112 22V44L118 38L124 44V22Z" fill="#ffc93c"/>`),
    openbook:()=>S(200,110,`<path d="M100 100Q52 78 10 92V30Q52 16 100 38Q148 16 190 30V92Q148 78 100 100Z" fill="#fff" ${E}/>${RB.map((c,i)=>`<path d="M100 ${98-i*3}Q54 ${76-i*3} 14 ${88-i*3}M100 ${98-i*3}Q146 ${76-i*3} 186 ${88-i*3}" stroke="${c}" stroke-width="3" fill="none"/>`).join("")}<path d="M100 38V84" stroke="#cfd6ea" stroke-width="3"/><g stroke="#cfd6ea" stroke-width="4" stroke-linecap="round"><path d="M28 42Q56 34 84 46M28 54Q56 46 84 58M116 46Q144 34 172 42M116 58Q144 46 172 54"/></g>`),
    castle:()=>S(260,240,`<g fill="#f6efff" ${E}><path d="M38 236V120H222V236Z"/><path d="M14 236V96H70V236Z"/><path d="M190 236V96H246V236Z"/><path d="M96 150V66H164V150Z"/></g><g fill="#e4d6fa"><path d="M52 96H70V236H52Z"/><path d="M228 96H246V236H228Z"/><path d="M146 66H164V120H146Z"/></g><path d="M6 98L42 32L78 98Z" fill="#3f6fd0" ${E}/><path d="M182 98L218 32L254 98Z" fill="#3f6fd0" ${E}/><path d="M86 68L130 -2L174 68Z" fill="#e8524a" ${E}/><path d="M100 236V196a30 30 0 0 1 60 0V236Z" fill="#a8713f"/><path d="M130 168V236" stroke="#8d5a2d" stroke-width="4"/><g fill="#ffc93c"><path d="M32 156v-18a10 10 0 0 1 20 0v18z"/><path d="M208 156v-18a10 10 0 0 1 20 0v18z"/><path d="M120 118v-18a10 10 0 0 1 20 0v18z"/></g>`),
    cloud:()=>S(180,80,`<path d="M30 72Q4 70 8 50Q12 34 32 38Q38 10 70 16Q92 0 114 20Q144 14 148 40Q174 42 170 60Q166 74 146 72Z" fill="#fff"/><path d="M30 72H146Q166 74 170 60Q150 66 120 60Q80 70 40 58Q18 62 9 56Q12 71 30 72Z" fill="var(--cl,#dcebfa)"/>`),
    hotair:()=>S(110,170,`<path d="M34 100L44 134M76 100L66 134" stroke="#8d5a2d" stroke-width="3"/><path d="M55 6C88 6 106 30 104 56C102 82 82 92 74 108H36C28 92 8 82 6 56C4 30 22 6 55 6Z" fill="#fff" stroke="#3f6fd0" stroke-width="3"/><path d="M34 11C16 24 14 78 40 107H48C30 70 32 30 46 7Z" fill="#5d9be8"/><path d="M76 11C94 24 96 78 70 107H62C80 70 78 30 64 7Z" fill="#7cc242"/><rect x="40" y="132" width="30" height="24" rx="5" fill="#c98a4b" stroke="#8d5a2d" stroke-width="3"/><path d="M40 143H70" stroke="#8d5a2d" stroke-width="2"/>`),
    sun:()=>S(160,160,`<g class="w-rays" fill="#ffd95c">${Array.from({length:12},(_,i)=>`<path d="M72 26L80 4L88 26Z" transform="rotate(${i*30} 80 80)"/>`).join("")}</g><circle cx="80" cy="80" r="46" fill="#ffc93c" ${E}/><ellipse cx="64" cy="76" rx="5" ry="6.500" fill="#7a4b00"/><ellipse cx="96" cy="76" rx="5" ry="6.500" fill="#7a4b00"/><path d="M66 92Q80 104 94 92" stroke="#7a4b00" stroke-width="4.500" fill="none" stroke-linecap="round"/><circle cx="53" cy="90" r="6" fill="#ff9a6b" opacity=".7"/><circle cx="107" cy="90" r="6" fill="#ff9a6b" opacity=".7"/>`),
    moon:()=>S(160,160,`<path d="M96 24A58 58 0 1 0 136 104A48 48 0 0 1 96 24Z" fill="#ffe9a3" ${E}/><path d="M52 84Q59 90 66 84M84 96Q91 102 98 96" stroke="#a37a20" stroke-width="4.500" fill="none" stroke-linecap="round"/><circle cx="58" cy="100" r="6" fill="#ffb98a" opacity=".7"/>`),
    lily:()=>S(150,60,`<path d="M75 30L140 18Q150 30 138 42Q112 58 75 57Q20 56 8 36Q4 12 60 6Q104 2 128 10Z" fill="#5cbf60" ${E}/><path d="M75 30L20 22M75 30L36 48M75 30L84 54M75 30L74 8" stroke="#3d9448" stroke-width="3" stroke-linecap="round"/>`),
    reeds:()=>S(80,170,`<g stroke="#3d9448" stroke-width="6" stroke-linecap="round" fill="none"><path d="M22 166Q24 90 18 34"/><path d="M42 166Q44 80 46 20"/><path d="M58 166Q60 110 70 60"/></g><g fill="#a8713f" stroke="#fff" stroke-width="3"><rect x="11" y="18" width="14" height="40" rx="7"/><rect x="39" y="6" width="14" height="44" rx="7"/></g>`),
    island:()=>S(220,120,`<path d="M10 116Q40 74 112 74Q186 74 212 116Z" fill="#ffe0a3" ${E}/><path d="M112 78Q106 50 122 22" stroke="#a8713f" stroke-width="9" fill="none" stroke-linecap="round"/><g fill="#4fae57" stroke="#fff" stroke-width="2.500"><path d="M122 24Q96 4 76 26Q104 22 122 28Z"/><path d="M122 24Q150 2 172 26Q144 22 122 28Z"/><path d="M122 24Q92 26 88 52Q108 32 124 28Z"/><path d="M122 24Q152 26 156 52Q138 32 120 28Z"/></g>`)
  };
  // [art, css: left/right, bottom, width]; `bottom` is measured in the hill the prop stands on
  const LANDS_ART={
    f:{far:[[A.tree(),"left:16%;width:64px"],[A.tree("#6cc06a","#56ab58"),"left:72%;width:74px"]],near:[[A.tree(),"left:-1%;width:clamp(96px,14vw,190px)"],[A.blocks(),"right:1%;width:clamp(84px,12vw,160px)"],[A.flower(),"left:17%;width:34px"],[A.flower("#ffc93c"),"left:20.500%;width:26px"],[A.bush(),"right:16%;width:clamp(70px,9vw,130px)"]]},
    p:{far:[[A.pine(),"left:12%;width:58px"],[A.pine("#3da595","#2f9384"),"left:20%;width:44px"],[A.pine(),"left:76%;width:62px"]],near:[[A.pine(),"left:0;width:clamp(86px,12vw,170px)"],[A.pine("#3da595","#2f9384"),"right:0;width:clamp(76px,11vw,150px)"],[A.mushroom(),"right:15%;width:clamp(44px,6vw,84px)"],[A.mushroom("#f08a24"),"left:15%;width:clamp(32px,4vw,56px)"]],sky:[[A.bubble("sh"),"left:7%;top:24%;width:clamp(56px,7vw,104px)"],[A.bubble("ch","#8a4fd0"),"right:7%;top:34%;width:clamp(52px,6.500vw,96px)"]]},
    s:{far:[[A.crystal("#b7a0f5","#9a7cf0"),"left:18%;width:48px"],[A.castle(),"right:14%;width:120px"]],near:[[A.crystal(),"left:0;width:clamp(80px,11vw,150px)"],[A.pencil(),"right:3%;width:clamp(38px,5vw,66px)"],[A.pencil("#e8524a","#c23c35"),"right:9%;width:clamp(30px,4vw,52px)"],[A.crystal("#ff9fc4","#e87aa8"),"left:14%;width:clamp(44px,5vw,76px)"]]},
    r:{far:[[A.castle(),"left:12%;width:130px"],[A.tree("#f2b035","#dd9a22"),"left:76%;width:66px"]],near:[[A.books(),"left:0;width:clamp(100px,13vw,190px)"],[A.tree("#f29a35","#dd8322"),"right:-1%;width:clamp(96px,13vw,180px)"],[A.openbook(),"right:15%;width:clamp(76px,10vw,140px)"]]},
    q:{far:[[A.castle(),"left:calc(50% - 90px);width:180px"]],near:[[A.tree(),"left:0;width:clamp(90px,12vw,170px)"],[A.crystal(),"right:0;width:clamp(76px,10vw,140px)"],[A.books(),"right:14%;width:clamp(80px,10vw,140px)"]]},
    pond:{far:[[A.tree(),"left:14%;width:64px"],[A.pine(),"left:78%;width:54px"]],near:[[A.reeds(),"left:1%;width:clamp(54px,7vw,100px)"],[A.reeds(),"right:2%;width:clamp(46px,6vw,86px)"],[A.lily(),"left:16%;bottom:16%;width:clamp(70px,9vw,130px)"],[A.lily(),"right:14%;bottom:8%;width:clamp(80px,10vw,150px)"]]},
    sea:{far:[[A.island(),"left:9%;width:150px"]],near:[]},
    sky:{far:[],near:[]}
  };
  const WORLD={swat:"pond",ships:"sea",balloons:"sky"};
  let built="",world=null;
  const props=a=>a.map(([s,c],i)=>`<div class="w-prop" style="${c};--i:${i}">${s}</div>`).join("");
  function build(w){
    if(!world){world=document.createElement("div");world.id="world";world.setAttribute("aria-hidden","true");document.body.prepend(world)}
    if(built===w)return;built=w;const L=LANDS_ART[w];world.dataset.w=w;
    const hill=(cls,d,art)=>`<div class="w-hill ${cls}"><svg viewBox="0 0 1000 300" preserveAspectRatio="none"><path d="${d}"/></svg>${props(art)}</div>`;
    const wave=cls=>`<div class="w-hill w-wave ${cls}"><svg viewBox="0 0 1200 120" preserveAspectRatio="none"><path d="M0 40${Array.from({length:12},(_,i)=>`Q${i*100+50} ${i%2?64:12} ${i*100+100} 40`).join("")}V120H0Z"/></svg></div>`;
    const water=w==="sea",air=w==="sky";
    world.innerHTML=`<div class="w-stars"></div><div class="w-sun">${A.sun()}</div><div class="w-moon">${A.moon()}</div>
      <div class="w-cloud c1">${A.cloud()}</div><div class="w-cloud c2">${A.cloud()}</div><div class="w-cloud c3">${A.cloud()}</div>${air?"":`<div class="w-air">${A.hotair()}</div>`}
      ${(L.sky||[]).map(([s,c],i)=>`<div class="w-float" style="${c};--i:${i}">${s}</div>`).join("")}
      ${water?hill("far","M0 300V200Q500 180 1000 200V300Z",L.far)+wave("mid")+wave("near"):air?`<div class="w-hill w-puffs">${A.cloud()+A.cloud()+A.cloud()+A.cloud()+A.cloud()}</div>`:
        hill("far","M0 120Q160 10 330 90T640 70T1000 60V300H0Z",L.far)+hill("mid","M0 60Q240 190 520 90T1000 90V300H0Z",[])+hill("near","M0 110Q220 20 470 96T1000 50V300H0Z",L.near)}`;
  }
  function enter(id){const w=WORLD[id]||(id==="quest"?"q":(typeof landOf==="function"&&landOf(id))||"f"),fresh=built!==w||!document.body.classList.contains("playing");build(w);
    document.body.classList.add("playing");if(fresh){world.classList.remove("rise");void world.offsetWidth;world.classList.add("rise")}}
  function show(on){document.body.classList.toggle("playing",!!on)}
  const leave=()=>show(false);

  // ---------- the trail: the child's hero walks to the castle as they get answers right ----------
  const heroKey=()=>{const h=typeof prog!=="undefined"&&prog.hero;return HERO_ART[h]?h:"rocky"};
  const heroSVG=()=>HERO_ART[heroKey()];
  let tr=null;
  const trailHTML=()=>`<div class="g-trail" id="gTrail" role="img" aria-label="Progress"><div class="t-path"></div><div class="t-dots"></div><div class="t-castle">${A.castle()}</div><div class="t-hero"><div class="t-in">${heroSVG()}</div></div></div>`;
  function trailReset(){tr={n:-1,p:0};document.body.dataset.hero=heroKey()}
  function progress(done,total){
    const el=q("#gTrail");if(!el||!tr)return;
    const n=Math.min(12,total);if(tr.n!==n){tr.n=n;q(".t-dots",el).innerHTML=Array.from({length:n},(_,i)=>`<i style="--x:${(i+1)/n}"></i>`).join("")}
    const p=Math.max(0,Math.min(1,done/total));qa(".t-dots i",el).forEach((d,i)=>d.classList.toggle("on",(i+1)/n<=p+.001));
    el.setAttribute("aria-label",`${Math.round(p*100)} percent of the way to the castle`);
    if(p!==tr.p){q(".t-hero",el).style.setProperty("--p",p);if(p>tr.p){const h=q(".t-in",el);mv(h,[{transform:"none"},{transform:"translateY(-18px) rotate(-5deg)",offset:.25},{transform:"none",offset:.5},{transform:"translateY(-18px) rotate(5deg)",offset:.75},{transform:"none"}],{duration:760})}tr.p=p}
  }
  function heroReact(kind){const h=q("#gTrail .t-in");if(!h)return;if(kind==="bad")mv(h,[{transform:"none"},{transform:"rotate(-9deg)"},{transform:"rotate(7deg)"},{transform:"none"}],{duration:480})}

  // ---------- the results page: the rainbow book opens ----------
  function bookHTML(n){
    const fly="MAGICBOOKSREAD".split("").map((c,i)=>{const a=-160+i*(140/13);return `<span class="d-let" style="--a:${a}deg;--d:${(.55+((i*5)%7)*.09).toFixed(2)}s;--l:${(8.500+((i*7)%5)*1.500).toFixed(1)}em;color:${RB[(i*5)%6]}">${c}</span>`}).join("");
    const pages=side=>RB.map((c,i)=>`<path d="M100 ${112-i*4.500}Q${side<0?56:144} ${88-i*4.500} ${side<0?10:190} ${100-i*4.500}V${108-i*4.500}Q${side<0?56:144} ${97-i*4.500} 100 ${121-i*4.500}Z" fill="${c}"/>`).join("");
    return `<div class="d-book"><div class="d-lets" aria-hidden="true">${fly}</div><svg viewBox="0 0 200 130" aria-hidden="true"><path d="M4 104Q56 92 100 122Q144 92 196 104V114Q144 102 100 130Q56 102 4 114Z" fill="#b5312a"/><g class="d-l">${pages(-1)}<path d="M100 88Q56 62 12 74V30Q56 18 100 44Z" fill="#fff"/><g stroke="#d4dbee" stroke-width="3.500" stroke-linecap="round" fill="none"><path d="M24 40Q56 32 88 48M24 50Q56 42 88 58M24 60Q56 52 88 68"/></g></g><g class="d-r">${pages(1)}<path d="M100 88Q144 62 188 74V30Q144 18 100 44Z" fill="#fff"/><g stroke="#d4dbee" stroke-width="3.500" stroke-linecap="round" fill="none"><path d="M176 40Q144 32 112 48M176 50Q144 42 112 58M176 60Q144 52 112 68"/></g></g></svg>
      <div class="d-stars" role="img" aria-label="${n} of 3 stars">${[0,1,2].map(i=>`<svg class="dstar ${i<n?"on":""}" style="--d:${(.45+i*.35).toFixed(2)}s" viewBox="0 0 48 48"><path d="M24 3l6.200 13.300 14.600 1.700-10.800 10 2.900 14.400L24 35.200 11.100 42.400 14 28 3.200 18l14.600-1.700z"/></svg>`).join("")}</div><div class="d-hero n${n}">${heroSVG()}</div></div>`;
  }

  // ---------- shared pieces of markup ----------
  const SPK=`<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M6 15H13L23 7V33L13 25H6Z" fill="currentColor" stroke="currentColor" stroke-width="2.500" stroke-linejoin="round"/><path class="hw1" d="M28 14Q32 20 28 26" stroke="currentColor" stroke-width="3.500" fill="none" stroke-linecap="round"/><path class="hw2" d="M32.500 9.500Q39 20 32.500 30.500" stroke="currentColor" stroke-width="3.500" fill="none" stroke-linecap="round"/></svg>`;
  const ask=(text,word,hear=true)=>`<div class="g-ask">${hear?`<button class="g-hear" id="hear" aria-label="Hear it again">${SPK}</button>`:""}<p>${text}</p>${word!=null?`<b class="g-word" id="word">${esc(word)}</b>`:""}</div>`;
  const MSG=`<div class="msg" id="m" role="status"></div>`;
  const letter=(ch,k,extra="")=>`<button class="g-let ${isVowel(ch)?"vow":""}" data-k="${k}" style="--c:${TOY[k%TOY.length]};--i:${k}" aria-label="letter ${esc(ch)}" ${extra}>${esc(ch)}</button>`;
  const snail=`<svg viewBox="0 0 80 50" aria-hidden="true"><path d="M8 44Q10 36 24 36H56Q64 36 64 26Q64 18 70 18Q78 20 76 32Q74 44 60 44Z" fill="#ffd9a0" stroke="#28306a" stroke-width="3" stroke-linejoin="round"/><path d="M68 18L66 8M74 19L77 9" stroke="#28306a" stroke-width="3" stroke-linecap="round"/><circle cx="66" cy="7" r="3" fill="#28306a"/><circle cx="77" cy="8" r="3" fill="#28306a"/><circle cx="36" cy="24" r="18" fill="#e8524a" stroke="#28306a" stroke-width="3"/><path d="M36 24Q42 20 40 28Q34 34 28 26Q28 14 40 14" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/><circle cx="70" cy="27" r="1.800" fill="#28306a"/></svg>`;
  const timer=`<div class="g-timer" id="tm" aria-hidden="true"><i></i><span>${snail}</span></div>`;

  // ---------- the toolkit handed to every game ----------
  function game(id,fn){return (box,score)=>{
    const T=new Set(),I=new Set();let dead=false,off=null;
    const stop=()=>{dead=true;T.forEach(clearTimeout);I.forEach(clearInterval);if(off){const f=off;off=null;f()}};
    const G={id,box,$:s=>q(s,box),$$:s=>qa(s,box),get dead(){return dead},
      score:t=>{if(!dead)score.textContent=t},prog:progress,
      wait:(f,ms)=>{const t=setTimeout(()=>{T.delete(t);if(!dead)f()},ms);T.add(t);return t},
      every:(f,ms)=>{const t=setInterval(()=>{if(!dead)f()},ms);I.add(t);return t},stopEvery:t=>{clearInterval(t);I.delete(t)},
      msg:(t,c)=>{const m=q("#m",box);if(m){m.textContent=t;m.className="msg "+(c||"");if(c==="bad")heroReact("bad")}},
      render:h=>{box.innerHTML=h},
      hear:f=>{const b=q("#hear",box);if(b)b.addEventListener("click",()=>{f();b.classList.remove("ring");void b.offsetWidth;b.classList.add("ring")})},
      time:p=>{const t=q("#tm",box);if(t){t.style.setProperty("--t",Math.max(0,p));t.classList.toggle("low",p<.25)}},
      end:(n,text)=>{if(dead)return;progress(1,1);stop();finish(box,id,n,text,()=>open(id))}};
    trailReset();off=fn(G)||null;
    return stop}}

  return {RB,TOY,A,S,q,qa,esc,still,isVowel,mv,shake,hop,pop,fly,burst,ask,MSG,SPK,letter,timer,snail,game,enter,leave,show,trailHTML,progress,heroSVG,heroKey,bookHTML,POP};
})();
