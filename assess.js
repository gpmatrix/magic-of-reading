// Magic of Reading: reading assessments (initial onboarding and quarterly). A tutor or admin sits with the
// student and marks answers; scores are saved to the student's profile (assessments table).
// The test itself is the DEFS entry below. To use the MOR assessment later, add a new entry with its own id
// (for example "mor-1"), keep the same section types, and set ASSESS.current to it. Old results keep their version.
window.ASSESS=(()=>{
  const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const GRADES=["PK","K","1","2","3","4","5","6","7","8","9+"];
  // MOR Level: the program's levels 1 to 5. (School grade is only asked for because the typical scores depend on it.)
  const MORS=[1,2,3,4,5],morName=n=>n?"MOR "+n:"Not set",morOpts=v=>MORS.map(n=>`<option value="${n}" ${+v===n?"selected":""}>MOR ${n}</option>`).join("");
  const gradeName=g=>g==="PK"?"Pre-K":g==="K"?"Kindergarten":g==="9+"?"Grade 9 or up":g?"Grade "+g:"Not set";
  const NEEDS={low:["Low","Mostly on grade level; light support"],moderate:["Moderate","Some gaps; weekly tutoring"],high:["High","Clear gaps; tutoring twice a week"],intensive:["Intensive","Far below grade level; intensive support"]};
  const PARTS=[["morning","Morning","8–12"],["midday","Midday","12–3"],["after","After school","3–6"],["evening","Evening","6–8"]];
  const DAYS=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];

  const DEFS={"std-1":{id:"std-1",name:"Standard reading screener",sections:[
    {key:"names",type:"grid",title:"Letter names",weight:.1,
      ask:"Point to each letter and ask: “What is the name of this letter?” Tap any letter the student misses, skips or takes more than 3 seconds on.",
      rows:[{items:"S a M t I f D r O g L h U c N b K v E w J p Y x Q z".split(" ")}]},
    {key:"sounds",type:"grid",title:"Letter sounds",weight:.15,
      ask:"Ask: “What sound does this letter make?” Accept the short vowel sound and the hard c and g. Tap any letter they get wrong.",
      rows:[{items:"m s a t p i f o d n c e h l u g r b k v w j y x q z".split(" ")}]},
    {key:"phon",type:"items",title:"Sound skills",weight:.15,
      ask:"Read each question aloud. The student answers out loud with no letters to look at. Mark each one right or wrong.",
      items:[["Rhyme","Do cat and hat rhyme?","yes"],["Rhyme","Do sun and sit rhyme?","no"],["Rhyme","Tell me a word that rhymes with bug.","rug, hug, mug…"],
        ["Blend","What word is /m/ /a/ /p/?","map"],["Blend","What word is /s/ /i/ /t/?","sit"],["Blend","What word is /f/ /r/ /o/ /g/?","frog"],
        ["Split","What sounds do you hear in dog?","/d/ /o/ /g/"],["Split","What sounds do you hear in fish?","/f/ /i/ /sh/"],
        ["Take away","Say cat without the /k/.","at"],["Take away","Say snail without the /s/.","nail"]]},
    {key:"sight",type:"grid",title:"Sight words",weight:.15,stopRule:true,
      ask:"Ask the student to read each word. Tap words read wrong or that take more than 3 seconds. If a level has more than half wrong, you can stop there.",
      rows:[{label:"Pre-Primer",items:["the","and","look","come","said","here","play","where","little","funny"]},
        {label:"Primer",items:["they","want","there","what","went","please","under","black","good","saw"]},
        {label:"First Grade",items:["could","once","know","thank","every","again","were","walk","think","from"]},
        {label:"Second Grade",items:["because","which","always","would","their","those","write","does","around","very"]},
        {label:"Third Grade",items:["together","laugh","myself","eight","carry","bring","only","shall","better","light"]}]},
    {key:"decode",type:"grid",title:"Decoding",weight:.15,
      ask:"Ask the student to sound out and read each word. The second row are made-up words, so they can't be known by sight. Tap any read wrong.",
      rows:[{label:"Real words",items:["sat","pig","mud","hop","web","ship","frog","lunch","stamp","cake"]},
        {label:"Made-up words",items:["lat","vog","mip","zub","hev","shom","blit","grap","chun","bame"]}]},
    {key:"fluency",type:"fluency",title:"One-minute read-aloud",weight:.2,
      ask:"Give the student the passage. Press Start when they read the first word. Tap any word they misread, skip or need help with. When the minute ends, tap the last word they read.",
      passages:{
        early:{title:"Sam's Red Cap",grades:["PK","K","1"],text:"Sam has a red cap. He likes to run in the sun. One day the wind came. It took the cap up, up, up! Sam ran and ran. The cap fell in the pond. A big frog sat on it. \"That is my cap,\" said Sam. The frog did a hop. Sam got his cap back. It was wet, but Sam did not mind. He put it on and went home to dry off.",
          q:[["What color was Sam's cap?","Red"],["What took the cap away?","The wind"],["Where did the cap land?","In the pond (on a frog)"],["How did Sam feel about the wet cap?","He did not mind / he was fine"]]},
        mid:{title:"The Kitten Under the Steps",grades:["2","3"],text:"Maya found a small gray kitten hiding under the porch steps. It was shaking, and its fur was wet from the rain. She ran inside to get an old towel and a bowl of warm milk. At first the kitten would not come out. Maya sat very still and waited. She hummed a soft song her grandmother used to sing. After a long time, the kitten crept forward and began to drink. When the bowl was empty, it climbed into her lap and fell asleep. Maya smiled. She knew she had made a new friend. That night she asked her parents if the kitten could stay, and they said yes.",
          q:[["Where was the kitten hiding?","Under the porch steps"],["Why was the kitten shaking?","It was wet / cold from the rain"],["What did Maya do to help the kitten come out?","Sat still, waited and hummed a song"],["How do you know the kitten trusted Maya at the end?","It climbed into her lap and fell asleep"]]},
        upper:{title:"Learning to Row",grades:["4","5","6","7","8","9+"],text:"Every summer, Leo's family drove to the lake where his grandfather kept a small wooden boat. This year, Grandpa said Leo was old enough to row it by himself. Leo felt proud but a little nervous. The first morning, the water was calm and smooth like glass. He pushed off from the dock and pulled the oars back slowly. The boat wobbled, then turned in a circle. Leo laughed and tried again. He learned to pull both oars at the same time and to look over his shoulder to steer. By the end of the week, he could row all the way to the island and back before breakfast. On the last day, Grandpa climbed in and let Leo do all the work. \"You have become a real sailor,\" Grandpa said. Leo knew he would remember that summer for the rest of his life.",
          q:[["Who owned the boat?","Leo's grandfather"],["Why did the boat turn in a circle at first?","He wasn't pulling both oars evenly"],["What two things did Leo learn to row well?","Pull both oars together and look over his shoulder to steer"],["How did Leo feel at the start, and how did that change?","Proud but nervous; then confident / proud"]]}}},
    {key:"comp",type:"comp",title:"Understanding",weight:.1,
      ask:"Ask these questions about the passage they just read. They can look back at it. Mark each answer right or wrong; close is fine."}
  ]},
  // the DCU initial assessment runs in live.js; this entry only names its totals for the dashboards
  "dcu-1":{id:"dcu-1",name:"DCU Informal Assessment",live:true,sections:[{key:"phon",title:"Phonemic awareness"},{key:"sounds",title:"Phonograms"},{key:"decode",title:"Nonsense words"},{key:"sight",title:"Sight words"}]}};
  let current="std-1";
  // typical mid-year words correct per minute (50th percentile) by grade
  const BENCH={"1":29,"2":72,"3":97,"4":120,"5":133,"6":146,"7":146,"8":150,"9+":150};
  const sightLevels=g=>({PK:1,K:2,"1":3,"2":4}[g]||5);
  const passageFor=(def,g)=>{const f=def.sections.find(s=>s.type==="fluency");return Object.entries(f.passages).find(([k,p])=>p.grades.includes(g))||Object.entries(f.passages)[0]};

  // ---------- scoring ----------
  function score(def,st){const g=st.grade,out={},pcts=[];
    def.sections.forEach(s=>{const r=st.res[s.key];if(!r||r.skipped)return;
      if(s.type==="grid"){const all=s.rows.flatMap((row,ri)=>row.items.map((w,i)=>({w,ri,i}))),miss=all.filter(x=>r.miss[x.ri+":"+x.i]).map(x=>x.w);
        const o={score:all.length-miss.length,max:all.length,missed:miss};
        if(s.key==="sight"){const per=s.rows.map((row,ri)=>({level:row.label,score:row.items.filter((w,i)=>!r.miss[ri+":"+i]&&!(r.stop!=null&&ri>r.stop)).length,max:row.items.length}));
          o.levels=per;o.score=per.reduce((a,b)=>a+b.score,0);if(r.stop!=null)o.stoppedAfter=s.rows[r.stop].label;
          const n=sightLevels(g),exp=per.slice(0,n);o.expected=exp.reduce((a,b)=>a+b.max,0);o.expScore=exp.reduce((a,b)=>a+b.score,0);o.pct=Math.min(1,o.expScore/o.expected);
          const best=per.filter(l=>l.score>=8).pop();o.level=best?best.level:"Below Pre-Primer"}
        if(s.key==="decode"){o.real=s.rows[0].items.filter((w,i)=>!r.miss["0:"+i]).length;o.nonsense=s.rows[1].items.filter((w,i)=>!r.miss["1:"+i]).length}
        out[s.key]=o;pcts.push([s.weight,o.pct!=null?o.pct:o.score/o.max])}
      else if(s.type==="items"||s.type==="comp"){const n=s.type==="comp"?(st.passage?st.passage[1].q.length:0):s.items.length;if(!n)return;
        const right=[...Array(n)].filter((_,i)=>r.ans[i]===true).length;out[s.key]={score:right,max:n,wrong:[...Array(n)].map((_,i)=>i).filter(i=>r.ans[i]===false)};pcts.push([s.weight,right/n])}
      else if(s.type==="fluency"&&r.last!=null&&r.secs){const read=r.last+1,err=Object.keys(r.err).filter(i=>+i<=r.last).length,wcpm=Math.max(0,Math.round((read-err)*60/r.secs));
        out.fluency={wcpm,read,errors:err,seconds:Math.round(r.secs),accuracy:read?Math.round((read-err)/read*100):0,passage:st.passage[0]};
        if(BENCH[g]){out.fluency.benchmark=BENCH[g];pcts.push([s.weight,Math.min(1,wcpm/BENCH[g])])}}});
    const w=pcts.reduce((a,p)=>a+p[0],0),comp=w?Math.round(pcts.reduce((a,p)=>a+p[0]*p[1],0)/w*100):null;
    const need=comp==null?null:comp>=85?"low":comp>=65?"moderate":comp>=45?"high":"intensive";
    return {scores:Object.assign(out,{composite:comp}),need,level:out.sight?out.sight.level:null}}

  // ---------- the runner ----------
  let host=null;
  function close(){if(host){host.remove();host=null;document.body.classList.remove("asxopen")}}
  // start({kid, kind:"initial"|"quarterly", sb, onSaved, last}) — last = previous assessment, for comparison
  function start({kid,kind="initial",sb,onSaved,last=null,toast=t=>alert(t)}){
    close();const def=DEFS[current];
    const st={grade:kid.grade||"",mor:kid.mor_level||"",res:{},passage:null,step:0,need:null,notes:"",progress:{lessons:"",reached:"",strengths:"",goals:""},prefs:{days:[],parts:[]}};
    def.sections.forEach(s=>st.res[s.key]={miss:{},ans:{},err:{},last:null,secs:0,stop:null,skipped:false});
    const steps=["intro",...def.sections.map(s=>s.key),"results"];
    host=document.createElement("div");host.className="asx";host.setAttribute("role","dialog");host.setAttribute("aria-modal","true");document.body.appendChild(host);document.body.classList.add("asxopen");
    let timer=null;const stopTimer=()=>{if(timer){clearInterval(timer);timer=null}};
    const sec=()=>def.sections.find(s=>s.key===steps[st.step]);
    function frame(inner,{next="Next",canSkip=true}={}){const i=st.step,n=steps.length;
      host.innerHTML=`<div class="asxin"><header class="asxhead"><div><p class="tag">${kind==="initial"?"Initial assessment":"Quarterly assessment"} · ${esc(kid.name)}</p><h2>${esc(i===0?"Before you start":i===n-1?"Results":sec().title)}</h2></div>
        <button class="btn ghost asxx" data-x>Close</button></header>
        <ol class="asxsteps" aria-label="Progress">${steps.map((k,j)=>`<li class="${j<i?"done":j===i?"on":""}" title="${esc(j===0?"Start":j===n-1?"Results":def.sections[j-1].title)}"></li>`).join("")}</ol>
        <div class="asxbody">${inner}</div>
        <footer class="asxfoot">${i>0?`<button class="btn ghost" data-back>Back</button>`:"<span></span>"}<span class="asxgap"></span>${canSkip&&i>0&&i<n-1?`<button class="btn ghost" data-finish>Mark complete now</button><button class="btn ghost" data-skip>Skip this part</button>`:""}${next?`<button class="btn" data-next>${esc(next)}</button>`:""}</footer></div>`;
      host.querySelector("[data-x]").addEventListener("click",()=>{if(st.step>0&&st.step<n-1){const b=host.querySelector("[data-x]");if(!b.classList.contains("armed")){b.classList.add("armed");b.textContent="Close without saving?";return}}stopTimer();close()});
      const resetRun=()=>{const r=st.res[steps[st.step]];if(r&&r.mode==="run"){Object.assign(r,{mode:"ready",secs:0,err:{}})}};
      const bk=host.querySelector("[data-back]");if(bk)bk.addEventListener("click",()=>{stopTimer();resetRun();st.step--;draw()});
      const sk=host.querySelector("[data-skip]");if(sk)sk.addEventListener("click",()=>{stopTimer();resetRun();st.res[steps[st.step]].skipped=true;st.step++;draw()});
      // finish early: this part and any part not reached yet are left out
      const fn=host.querySelector("[data-finish]");if(fn)fn.addEventListener("click",()=>{if(!fn.classList.contains("armed")){fn.classList.add("armed");fn.textContent="Leave out the rest and finish?";return}stopTimer();resetRun();def.sections.forEach((s,j)=>{if(j+1===st.step||!st.res[s.key].seen)st.res[s.key].skipped=true});st.step=n-1;draw()});
      const nx=host.querySelector("[data-next]");if(nx)nx.addEventListener("click",()=>{if(st.step===0&&!st.grade){host.querySelector(".asxmsg").textContent="Choose the student's grade first.";return}stopTimer();if(st.res[steps[st.step]]){st.res[steps[st.step]].skipped=false;st.res[steps[st.step]].seen=true}st.step++;draw()});
      host.querySelector(".asxin").scrollTop=0}
    function draw(){const k=steps[st.step];
      if(k==="intro")return intro();if(k==="results")return results();const s=sec();
      if(s.type==="grid")grid(s);else if(s.type==="items")items(s,s.items);else if(s.type==="fluency")fluency(s);else if(s.type==="comp")items(s,st.passage[1].q.map(([q,a])=>["",q,a]))}
    function intro(){frame(`<p>This takes about 15 minutes. Sit next to ${esc(kid.name)} with this screen facing you. ${esc(kid.name)} reads from the screen or a printed copy while you mark the answers. You can skip any part.</p>
      <label class="pfield">Grade in school <small>(sets the typical scores)</small><select id="axGrade"><option value="">Choose…</option>${GRADES.map(g=>`<option value="${g}" ${st.grade===g?"selected":""}>${gradeName(g)}</option>`).join("")}</select></label>
      <p class="asxmsg acctMsg"></p>
      <ul class="asxlist">${def.sections.map(s=>`<li><b>${esc(s.title)}</b></li>`).join("")}</ul>
      ${last?`<p class="tag">Last assessment: ${esc(new Date(last.given_at).toLocaleDateString())}${last.scores&&last.scores.composite!=null?`, overall ${last.scores.composite}%`:""}. The results page compares the two.</p>`:""}`,{next:"Start"});
      host.querySelector("#axGrade").addEventListener("change",e=>{st.grade=e.target.value;st.passage=passageFor(def,st.grade)})}
    function grid(s){const r=st.res[s.key];
      frame(`<p class="asxask">${esc(s.ask)}</p>${s.rows.map((row,ri)=>`${row.label?`<h3>${esc(row.label)}${s.stopRule?` <button class="linkbtn" data-stop="${ri}">${r.stop===ri?"Undo stop":"Stop after this level"}</button>`:""}</h3>`:""}
        <div class="asxgrid ${s.key==="names"||s.key==="sounds"?"letters":""} ${s.stopRule&&r.stop!=null&&ri>r.stop?"off":""}">${row.items.map((w,i)=>`<button class="asxcell ${r.miss[ri+":"+i]?"miss":""}" data-c="${ri}:${i}" aria-pressed="${!!r.miss[ri+":"+i]}">${esc(w)}</button>`).join("")}</div>`).join("")}
        <p class="tag asxcount"></p>`);
      const count=()=>{const all=s.rows.reduce((a,row)=>a+row.items.length,0),m=Object.values(r.miss).filter(Boolean).length;host.querySelector(".asxcount").textContent=`${all-m} of ${all} right so far (tap a word again to undo).`};count();
      host.querySelectorAll("[data-c]").forEach(b=>b.addEventListener("click",()=>{r.miss[b.dataset.c]=!r.miss[b.dataset.c];b.classList.toggle("miss",r.miss[b.dataset.c]);b.setAttribute("aria-pressed",r.miss[b.dataset.c]);count()}));
      host.querySelectorAll("[data-stop]").forEach(b=>b.addEventListener("click",()=>{const v=+b.dataset.stop;r.stop=r.stop===v?null:v;grid(s)}))}
    function items(s,list){const r=st.res[s.key];
      frame(`<p class="asxask">${esc(s.ask)}</p>${s.type==="comp"&&st.passage?`<details class="asxpass"><summary>Show the passage</summary><p>${esc(st.passage[1].text)}</p></details>`:""}
        <ol class="asxitems">${list.map(([tag,q,a],i)=>`<li><div>${tag?`<span class="asxtag">${esc(tag)}</span>`:""}<b>${esc(q)}</b><small>Answer: ${esc(a)}</small></div>
          <div class="asxyn"><button data-a="${i}" data-v="1" class="${r.ans[i]===true?"on yes":""}" aria-label="Right">✓</button><button data-a="${i}" data-v="0" class="${r.ans[i]===false?"on no":""}" aria-label="Wrong">✗</button></div></li>`).join("")}</ol>`);
      host.querySelectorAll("[data-a]").forEach(b=>b.addEventListener("click",()=>{const i=+b.dataset.a,v=b.dataset.v==="1";r.ans[i]=r.ans[i]===v?undefined:v;items(s,list)}))}
    function fluency(s){const r=st.res[s.key];if(!st.passage)st.passage=passageFor(def,st.grade);const [pk,p]=st.passage,words=p.text.split(/\s+/);
      if(!r.mode)r.mode=r.last!=null?"done":"ready";
      frame(`<p class="asxask">${esc(s.ask)}</p>
        <div class="asxtimer"><b id="axT">${r.secs?Math.round(60-Math.min(60,r.secs))+"s":"60s"}</b><button class="btn" id="axGo">${r.mode==="ready"?"Start the minute":"Restart"}</button><button class="btn ghost" id="axEnd" ${r.mode!=="run"?"hidden":""}>They finished early</button>
          <select id="axPass" aria-label="Passage">${Object.entries(s.passages).map(([k,x])=>`<option value="${k}" ${k===pk?"selected":""}>${esc(x.title)} (${x.grades[0]}–${x.grades[x.grades.length-1]})</option>`).join("")}</select></div>
        <p class="tag" id="axHint"></p>
        <h3 class="asxptitle">${esc(p.title)}</h3><p class="asxpassage ${r.mode==="pick"?"pick":""}">${words.map((w,i)=>`<span data-w="${i}" class="${r.err[i]?"err":""} ${r.last!=null&&i>r.last?"after":""} ${r.last===i?"last":""}">${esc(w)}</span>`).join(" ")}</p>
        <p class="asxres" id="axRes"></p>`,{next:r.last!=null?"Next":"",canSkip:true});
      const T=host.querySelector("#axT"),hint=host.querySelector("#axHint"),res=host.querySelector("#axRes");
      const show=()=>{const mode=r.mode;hint.textContent=mode==="ready"?"Press Start when the student reads the first word.":mode==="run"?"Tap any word misread or skipped. Tap again to undo.":mode==="pick"?"Time! Now tap the last word the student read.":"Tap words to fix errors, or Restart.";
        if(r.last!=null){const sc=score(def,st).scores.fluency;res.innerHTML=`<b>${sc.wcpm}</b> words correct per minute · ${sc.read} words read · ${sc.errors} error${sc.errors===1?"":"s"} · ${sc.accuracy}% accurate${sc.benchmark?` · grade goal about ${sc.benchmark}`:""}`}else res.textContent=""};
      show();
      host.querySelector("#axPass").addEventListener("change",e=>{stopTimer();st.passage=[e.target.value,s.passages[e.target.value]];Object.assign(r,{err:{},last:null,secs:0,mode:"ready"});fluency(s)});
      host.querySelector("#axGo").addEventListener("click",()=>{stopTimer();Object.assign(r,{err:{},last:null,secs:0,mode:"run",t0:performance.now()});fluency(s);
        timer=setInterval(()=>{const e=(performance.now()-r.t0)/1000;r.secs=Math.min(60,e);const t=host&&host.querySelector("#axT");if(t)t.textContent=Math.max(0,Math.ceil(60-e))+"s";if(e>=60){stopTimer();r.mode="pick";fluency(s)}},200)});
      host.querySelector("#axEnd").addEventListener("click",()=>{if(r.mode!=="run")return;stopTimer();r.secs=Math.max(1,(performance.now()-r.t0)/1000);r.mode="pick";fluency(s)});
      host.querySelectorAll("[data-w]").forEach(el=>el.addEventListener("click",()=>{const i=+el.dataset.w;
        if(r.mode==="pick"){r.last=i;r.mode="done";fluency(s);return}
        if(r.mode==="run"||r.mode==="done"){r.err[i]=!r.err[i];el.classList.toggle("err",r.err[i]);show()}}))}
    function results(){const sc=score(def,st),S=sc.scores,left=def.sections.filter(s=>st.res[s.key].skipped);if(left.length)sc.need=null;if(!st.need)st.need=sc.need;
      const bar=(label,o,key)=>o?`<div class="asxbar" ${key?`data-metric="${key}"`:""}><span>${esc(label)}</span><i><b style="width:${Math.round((o.pct!=null?o.pct:o.score/o.max)*100)}%"></b></i><em>${o.expected?`${o.expScore} / ${o.expected} for grade`:`${o.score} / ${o.max}`}${o.level?` · ${esc(o.level)}`:""}</em></div>`:`<div class="asxbar skip"><span>${esc(label)}</span><em>skipped</em></div>`;
      const prev=last&&last.scores?last.scores:null,cmp=(k,v)=>prev&&prev[k]&&v!=null?(()=>{const a=prev[k].max?Math.round(prev[k].score/prev[k].max*100):prev[k],b=v;return ` <small class="${b>=a?"up":"down"}">${b>=a?"▲":"▼"} ${Math.abs(b-a)} since last</small>`})():"";
      frame(`${left.length?`<p class="pnote warn">Not done: ${left.map(s=>esc(s.title)).join(", ")}. You can still save this assessment as complete.</p>`:""}<div class="asxsum"><div class="asxbig"><span>Overall</span><b>${S.composite==null?"–":S.composite+"%"}</b><small>${left.length?"only the parts that were done":`of what's expected for ${esc(gradeName(st.grade))}`}</small>${!left.length&&!prev?.incomplete&&prev&&prev.composite!=null&&S.composite!=null?`<small class="${S.composite>=prev.composite?"up":"down"}">${S.composite>=prev.composite?"▲":"▼"} ${Math.abs(S.composite-prev.composite)} since last time</small>`:""}</div>
          ${S.fluency?`<div class="asxbig"><span>Words correct per minute</span><b>${S.fluency.wcpm}</b><small>${S.fluency.benchmark?`grade goal about ${S.fluency.benchmark}`:"no grade goal before 1st grade"}</small>${prev&&prev.fluency?`<small class="${S.fluency.wcpm>=prev.fluency.wcpm?"up":"down"}">${S.fluency.wcpm>=prev.fluency.wcpm?"▲":"▼"} ${Math.abs(S.fluency.wcpm-prev.fluency.wcpm)} since last time</small>`:""}</div>`:""}
          <div class="asxbig"><span>Sight-word level</span><b class="sm">${esc(sc.level||"–")}</b></div></div>
        <div class="asxbars">${def.sections.filter(s=>s.type!=="fluency").map(s=>bar(s.title,S[s.key])).join("")}</div>
        ${S.sight&&S.sight.levels?`<p class="tag">Sight words by level: ${S.sight.levels.map(l=>`${esc(l.level)} ${l.score}/${l.max}`).join(" · ")}</p>`:""}
        ${S.decode?`<p class="tag">Decoding: ${S.decode.real}/10 real words, ${S.decode.nonsense}/10 made-up words.</p>`:""}
        <fieldset class="pfield"><legend>Level of need ${sc.need?`<small>(suggested: ${esc(NEEDS[sc.need][0])})</small>`:""}</legend><div class="asxneeds">${Object.entries(NEEDS).map(([k,[n,d]])=>`<label class="${st.need===k?"on":""}"><input type="radio" name="axNeed" value="${k}" ${st.need===k?"checked":""}><b>${n}</b><small>${d}</small></label>`).join("")}</div></fieldset>
        <label class="pfield">MOR Level <small>(the level the student is working in)</small><select id="axMor"><option value="">Not set</option>${morOpts(st.mor)}</select></label>
        ${kind==="quarterly"?`<h3>Progress in lessons this quarter</h3><div class="pgrid2 tight"><label class="pfield">Lessons held<input id="axLes" type="number" min="0" max="200" value="${esc(st.progress.lessons)}"></label><label class="pfield">Lesson or level reached<input id="axReach" maxlength="120" value="${esc(st.progress.reached)}" placeholder="For example: MOR 2, lesson 14"></label></div>
          <label class="pfield">Progress and strengths the family will see<textarea id="axStr" rows="3" maxlength="1500">${esc(st.progress.strengths)}</textarea></label>
          <label class="pfield">Goals for next quarter<textarea id="axGoal" rows="3" maxlength="1500">${esc(st.progress.goals)}</textarea></label>`
        :`<fieldset class="pfield"><legend>When can the family do lessons? <small>(used to match a tutor)</small></legend><div class="asxdays">${DAYS.map((d,i)=>`<label><input type="checkbox" name="axDay" value="${i}" ${st.prefs.days.includes(i)?"checked":""}>${d}</label>`).join("")}</div>
          <div class="asxdays">${PARTS.map(([k,n,h])=>`<label><input type="checkbox" name="axPart" value="${k}" ${st.prefs.parts.includes(k)?"checked":""}>${n} <small>${h}</small></label>`).join("")}</div></fieldset>`}
        <label class="pfield">Notes <small>(seen by the admin, tutor and family)</small><textarea id="axNotes" rows="3" maxlength="4000">${esc(st.notes)}</textarea></label>
        <p class="acctMsg" id="axMsg"></p>`,{next:left.length?"Mark complete":"Save assessment",canSkip:false});
      host.querySelectorAll("[name=axNeed]").forEach(x=>x.addEventListener("change",()=>{st.need=x.value;host.querySelectorAll(".asxneeds label").forEach(l=>l.classList.toggle("on",l.contains(x)))}));
      const nx=host.querySelector("[data-next]"),clone=nx.cloneNode(true);nx.replaceWith(clone);
      clone.addEventListener("click",async()=>{const v=id=>{const e=host.querySelector(id);return e?e.value.trim():""},msg=host.querySelector("#axMsg");
        st.notes=v("#axNotes");st.mor=+v("#axMor")||"";if(st.mor)sc.scores.mor=st.mor;if(left.length)sc.scores.incomplete=left.map(s=>[s.title,"not done"]);if(kind==="quarterly")st.progress={lessons:v("#axLes"),reached:v("#axReach"),strengths:v("#axStr"),goals:v("#axGoal")};
        else st.prefs={days:[...host.querySelectorAll("[name=axDay]:checked")].map(x=>+x.value),parts:[...host.querySelectorAll("[name=axPart]:checked")].map(x=>x.value)};
        if(!st.need){msg.textContent="Choose a level of need.";return}
        if(kind==="initial"&&(!st.prefs.days.length||!st.prefs.parts.length)&&!clone.classList.contains("armed")){clone.classList.add("armed");clone.textContent="Save without lesson times?";msg.textContent="Lesson times help match a tutor. Add them, or save anyway.";return}
        clone.disabled=true;msg.textContent="Saving…";
        const row={kid_id:kid.id,kind,version:def.id,grade:st.grade||null,scores:sc.scores,level:sc.level,need:st.need,notes:st.notes||null,
          progress:kind==="quarterly"?Object.assign({},st.progress,{lessons:st.progress.lessons===""?null:+st.progress.lessons}):null,preferences:kind==="initial"?st.prefs:null};
        const {data,error}=await sb.from("assessments").insert(row).select().single();
        if(error){clone.disabled=false;msg.textContent=/assessments/.test(error.message)&&/exist|schema/.test(error.message)?"Assessments need the database update. Run supabase/orgs.sql in Supabase first.":"Could not save: "+error.message;return}
        if(st.grade&&st.grade!==kid.grade){try{await sb.rpc("set_grade",{kid:kid.id,g:st.grade})}catch(e){}}
        if(st.mor&&st.mor!==kid.mor_level){try{await sb.rpc("set_mor_level",{kid:kid.id,lvl:st.mor})}catch(e){}}
        close();toast(kind==="initial"?`Saved. ${kid.name}'s assessment is waiting for an admin to approve it.`:`Saved. ${kid.name}'s family can see this quarter's progress now.`);onSaved&&onSaved(data)})}
    draw()}

  // ---------- read-only summary used in dashboards ----------
  function summaryHTML(a,{full=false,family=false}={}){const S=a.scores||{},def=DEFS[a.version]||DEFS[current];
    // DCU gives families no written report of the initial assessment, so their card only says it was done
    if(def.live&&family)return `<div class="asxcard"><header><b>Initial assessment</b><span class="tag">${esc(new Date(a.given_at).toLocaleDateString())}</span>${statusTag(a)}</header><p>The assessment is done. ${a.status==="approved"?"The center will talk with you about lessons.":"The center is looking over the results."}</p>${a.review_note?`<p class="asxnote">${esc(a.review_note)}</p>`:""}</div>`;
    const pc=o=>o&&o.max?Math.round((o.pct!=null?o.pct:o.score/o.max)*100):null;
    const tiles=[["composite",S.incomplete?"Overall (partial)":"Overall",S.composite!=null?S.composite+"%":"–"],["wcpm","Words per minute",S.fluency?S.fluency.wcpm:"–"],["sight","Sight words",pc(S.sight)!=null?pc(S.sight)+"%":"–"],["sounds",def.live?"Phonograms":"Letter sounds",pc(S.sounds)!=null?pc(S.sounds)+"%":"–"]];
    return `<div class="asxcard"><header><b>${a.kind==="initial"?"Initial assessment":"Quarterly assessment"}</b><span class="tag">${esc(new Date(a.given_at).toLocaleDateString())}${S.mor?` · MOR Level ${+S.mor}`:""}</span>${statusTag(a)}</header>
      <div class="pkpis">${tiles.map(([k,l,v])=>`<button class="pkpi" data-metric="${k}"><span>${l}</span><b>${v}</b><small>see progress ›</small></button>`).join("")}</div>
      ${a.need?`<p class="tag">Level of need: <b>${esc(NEEDS[a.need][0])}</b> · Reading level: <b>${esc(a.level||"–")}</b></p>`:""}
      ${def.live&&full?`<div class="pbtnsrow"><button class="btn ghost" data-lview="${esc(a.id)}">See every answer and recording</button></div>`:""}
      ${full?`${S.incomplete&&S.incomplete.length?`<details class="pmore"><summary>Marked complete with ${S.incomplete.length} part${S.incomplete.length===1?"":"s"} not finished</summary><ul>${S.incomplete.map(([t,x])=>`<li>${esc(t)}: ${esc(x)}</li>`).join("")}</ul></details>`:""}`:""}
      ${full?`<div class="asxbars">${def.sections.filter(s=>s.type!=="fluency").map(s=>{const o=S[s.key];return o?`<div class="asxbar" data-metric="${s.key}"><span>${esc(s.title)}</span><i><b style="width:${pc(o)}%"></b></i><em>${o.expected?`${o.expScore} / ${o.expected} for grade`:`${o.score} / ${o.max}`}</em></div>`:""}).join("")}</div>`:""}
      ${a.progress&&(a.progress.strengths||a.progress.goals||a.progress.reached)?`<div class="asxprog">${a.progress.reached?`<p><b>Lessons:</b> ${a.progress.lessons!=null?esc(a.progress.lessons)+" held, ":""}reached ${esc(a.progress.reached)}</p>`:""}${a.progress.strengths?`<p><b>Progress:</b> ${esc(a.progress.strengths)}</p>`:""}${a.progress.goals?`<p><b>Next goals:</b> ${esc(a.progress.goals)}</p>`:""}</div>`:""}
      ${a.notes?`<p class="asxnote">${esc(a.notes)}</p>`:""}${a.review_note?`<p class="asxnote">Admin: ${esc(a.review_note)}</p>`:""}</div>`}
  const statusTag=a=>a.kind!=="initial"?"":a.status==="approved"?`<span class="pstatus good">Approved</span>`:a.status==="returned"?`<span class="pstatus bad">Returned</span>`:`<span class="pstatus warn">Waiting for approval</span>`;
  // a quarterly assessment is due when the student's last one was in an earlier calendar quarter
  const quarterOf=t=>{const d=new Date(t);return d.getFullYear()*4+Math.floor(d.getMonth()/3)};
  const dueQuarterly=list=>{const ok=(list||[]).filter(a=>a.status!=="returned");if(!ok.length)return false;return quarterOf(ok[0].given_at)<quarterOf(Date.now())};
  return {start,summaryHTML,DEFS,get current(){return current},set current(v){if(DEFS[v]&&!DEFS[v].live)current=v},NEEDS,PARTS,DAYS,GRADES,gradeName,morName,morOpts,dueQuarterly,quarterOf,BENCH};
})();
