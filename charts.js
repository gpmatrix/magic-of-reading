// Magic of Reading: clickable metrics. Every number on a dashboard that has data-metric opens a chart of that
// metric over time, what it means, and how the student (or group) is doing. Used by portal.js.
window.CHARTS=(()=>{
  const DAY=864e5,WEEKS=13,esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const md=t=>new Date(t).toLocaleDateString(undefined,{month:"short",day:"numeric"});
  const qlabel=t=>{const d=new Date(t);return `Q${Math.floor(d.getMonth()/3)+1} ${String(d.getFullYear()).slice(2)}`};
  const r1=v=>Math.round(v*10)/10,pct=v=>Math.round(v*100);
  // weekly buckets ending today: [{t:start,label,items:[]}]
  function weeks(list,key){const end=Date.now(),out=[...Array(WEEKS)].map((_,i)=>{const t=end-(WEEKS-i)*7*DAY;return {t,label:md(t),items:[]}});
    (list||[]).forEach(x=>{const a=(end-new Date(x[key]))/DAY;if(a<0||a>=WEEKS*7)return;out[WEEKS-1-Math.floor(a/7)].items.push(x)});return out}
  const dayKey=t=>new Date(t).toDateString();

  // ---------- the metrics ----------
  // each: name, unit, kind (bar|line), good ("up"), about (what it means), points(ctx) -> [{label,v,note}]
  const weekly=(fn)=>ctx=>weeks(ctx.plays,"played_at").map(w=>({label:w.label,v:fn(w.items)}));
  // only results of the same test as the newest one are compared: two different tests don't share a scale
  const fromAssess=(fn)=>ctx=>(ctx.assessments||[]).filter(a=>a.status!=="returned").slice().sort((a,b)=>new Date(a.given_at)-new Date(b.given_at)).filter((a,i,l)=>a.version===l[l.length-1].version).map(a=>({label:md(a.given_at),v:fn(a),note:a.kind==="initial"?"Initial":qlabel(a.given_at)})).filter(p=>p.v!=null);
  const sec=(k)=>a=>{const s=a.scores&&a.scores[k];return s&&s.max?pct(s.pct!=null?s.pct:s.score/s.max):null};
  const fromReads=(fn)=>ctx=>(ctx.readings||[]).slice().sort((a,b)=>new Date(a.created_at)-new Date(b.created_at)).map(r=>({label:md(r.created_at),v:fn(r),note:r.story_title||r.story_id})).filter(p=>p.v!=null);
  const M={
    games:{name:"Games played",unit:"games",kind:"bar",about:"How many games were finished each week. Short, regular practice (3 to 5 games on most days) builds reading skills faster than one long session.",points:weekly(a=>a.length)},
    days:{name:"Days played",unit:"days",kind:"bar",about:"How many different days of the week had at least one game. This shows the habit: four or more days a week is a strong routine.",points:weekly(a=>new Set(a.map(p=>dayKey(p.played_at))).size)},
    stars:{name:"Average stars",unit:"stars",kind:"line",max:3,about:"The average stars per finished game (1 to 3). Stars reward accuracy, so a rising line means fewer mistakes. A dip often just means a harder game or word list was started.",points:weekly(a=>a.length?r1(a.reduce((x,p)=>x+p.stars,0)/a.length):null)},
    words:{name:"Words practiced",unit:"words",kind:"bar",about:"How many words were read, built or spelled in games each week. More words practiced means more chances to see each word until it is known by sight.",points:weekly(a=>a.reduce((x,p)=>x+(p.words||0),0))},
    marked:{name:"Words marked on the quest",unit:"words",kind:"land",about:"Words earn a stone on the quest trail when a game is finished with enough stars. Each land has 12 stones; filling a land unlocks its end-of-level home reader story."},
    wcpm:{name:"Words correct per minute",unit:"WCPM",kind:"line",bench:true,about:"From the one-minute read-aloud in each assessment: how many words were read correctly in one minute. It is the best single measure of reading fluency. The dashed line is the typical score for the student's grade in the middle of the year.",points:fromAssess(a=>a.scores&&a.scores.fluency?a.scores.fluency.wcpm:null)},
    composite:{name:"Overall reading score",unit:"%",kind:"line",max:100,about:"All parts of the assessment combined, as a percent of what is expected for the student's grade. 85% or more means little extra help is needed; under 45% means intensive support. Assessments finished with parts left out are not on this chart.",points:fromAssess(a=>a.scores&&a.scores.incomplete?null:a.composite!=null?a.composite:a.scores&&a.scores.composite)},
    names:{name:"Letter names",unit:"%",kind:"line",max:100,about:"Share of the 26 letters the student could name. Knowing letter names quickly is an early sign of reading readiness.",points:fromAssess(sec("names"))},
    sounds:{name:"Letter sounds",unit:"%",kind:"line",max:100,about:"Share of the 26 letters the student could give the sound for. Letter sounds are the base for sounding out new words.",points:fromAssess(sec("sounds"))},
    phon:{name:"Sound skills (rhyme, blend, split)",unit:"%",kind:"line",max:100,about:"Hearing and moving sounds in spoken words: rhyming, blending sounds into a word, and splitting a word into its sounds. These are often the hardest skills for children with dyslexia.",points:fromAssess(sec("phon"))},
    sight:{name:"Sight words",unit:"%",kind:"line",max:100,about:"Share of Dolch sight words read correctly across the levels tried. Sight words are common words that should be read instantly without sounding out.",points:fromAssess(sec("sight"))},
    decode:{name:"Decoding",unit:"%",kind:"line",max:100,about:"Reading real and made-up words by sounding them out. Made-up words show whether the student can use phonics on words they have never seen.",points:fromAssess(sec("decode"))},
    comp:{name:"Understanding",unit:"%",kind:"line",max:100,about:"Questions about the passage the student read aloud. It shows whether they understood what they read, not just said the words.",points:fromAssess(sec("comp"))},
    rd_acc:{name:"Home reader accuracy",unit:"%",kind:"line",max:100,about:"Share of the story's words read correctly without help in each home reading. 95% or more means the story is easy; 90 to 95% is the right level for practice; under 90% means it is still hard.",points:fromReads(r=>r.accuracy==null?null:pct(r.accuracy))},
    rd_wcpm:{name:"Home reader speed",unit:"WCPM",kind:"line",about:"Words read correctly per minute in each home reading. It grows as reading becomes smoother.",points:fromReads(r=>r.wcpm==null?null:Math.round(r.wcpm))},
    agg_games:{name:"Games played (all students)",unit:"games",kind:"bar",about:"Games finished each week by all the students in this view.",points:weekly(a=>a.length)},
    agg_active:{name:"Active students",unit:"students",kind:"bar",about:"How many students finished at least one game each week.",points:ctx=>weeks(ctx.plays,"played_at").map(w=>({label:w.label,v:new Set(w.items.map(p=>p.kid_id)).size}))},
    agg_logins:{name:"Sign-ins",unit:"sign-ins",kind:"bar",about:"How many times parents, tutors and admins signed in each week.",points:ctx=>weeks(ctx.logins,"at").map(w=>({label:w.label,v:w.items.length}))},
    agg_stars:{name:"Average stars (all students)",unit:"stars",kind:"line",max:3,about:"Average stars per finished game across all students in this view.",points:weekly(a=>a.length?r1(a.reduce((x,p)=>x+p.stars,0)/a.length):null)}
  };
  // mid-year typical words correct per minute by grade (50th percentile, oral reading fluency norms)
  const BENCH={"1":29,"2":72,"3":97,"4":120,"5":133,"6":146,"7":146,"8":150,"9+":150};

  // ---------- drawing ----------
  function chart(pts,m,bench){const W=640,H=250,L=44,R=14,T=16,B=40,iw=W-L-R,ih=H-T-B,vals=pts.map(p=>p.v).filter(v=>v!=null);
    if(!vals.length)return `<p class="tag cempty">No data yet for this period.</p>`;
    let top=m.max||Math.max(1,...vals,bench||0);if(!m.max){const step=Math.pow(10,Math.floor(Math.log10(top)));top=Math.ceil(top/step*1.1)*step/1;if(top<4)top=4}
    const y=v=>T+ih-(v/top)*ih,n=pts.length,bw=iw/n,x=i=>L+bw*i+bw/2,ticks=[0,top/2,top].map(v=>m.max===3?v:Math.round(v));
    const every=Math.ceil(n/7);
    const grid=ticks.map(v=>`<line x1="${L}" x2="${W-R}" y1="${y(v)}" y2="${y(v)}" class="cgrid"/><text x="${L-8}" y="${y(v)+4}" text-anchor="end" class="caxis">${v}</text>`).join("");
    const xl=pts.map((p,i)=>i%every===0||i===n-1?`<text x="${x(i)}" y="${H-B+18}" text-anchor="middle" class="caxis">${esc(p.label)}</text>${p.note&&m.kind!=="bar"?`<text x="${x(i)}" y="${H-B+32}" text-anchor="middle" class="caxis small">${esc(p.note)}</text>`:""}`:"").join("");
    let body="";
    if(m.kind==="bar")body=pts.map((p,i)=>{const v=p.v||0,h=Math.max(v?3:0,(v/top)*ih);return `<g class="cbar"><rect x="${x(i)-bw*.32}" y="${T+ih-h}" width="${bw*.64}" height="${h}" rx="4"/><title>${esc(p.label)}: ${v} ${esc(m.unit)}</title>${v&&n<=14?`<text x="${x(i)}" y="${T+ih-h-5}" text-anchor="middle" class="cval">${v}</text>`:""}</g>`}).join("");
    else{const seg=[];let cur=[];pts.forEach((p,i)=>{if(p.v==null){if(cur.length)seg.push(cur);cur=[]}else cur.push([x(i),y(p.v)])});if(cur.length)seg.push(cur);
      body=seg.map(s=>`<polyline class="cline" points="${s.map(q=>q.map(v=>v.toFixed(1)).join(",")).join(" ")}"/>`).join("")+pts.map((p,i)=>p.v==null?"":`<g class="cpt"><circle cx="${x(i)}" cy="${y(p.v)}" r="5"/><title>${esc(p.label)}${p.note?" ("+esc(p.note)+")":""}: ${p.v} ${esc(m.unit)}</title>${n<=10?`<text x="${x(i)}" y="${y(p.v)-10}" text-anchor="middle" class="cval">${p.v}</text>`:""}</g>`).join("")}
    const bl=bench?`<line x1="${L}" x2="${W-R}" y1="${y(bench)}" y2="${y(bench)}" class="cbench"/><text x="${W-R}" y="${y(bench)-6}" text-anchor="end" class="caxis">grade goal ${bench}</text>`:"";
    return `<svg class="cchart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(m.name)} over time">${grid}${bl}${body}${xl}</svg>`}
  function landChart(ctx){const s=ctx.stat;if(!s)return "";return `<div class="clands">${LANDS.map((l,i)=>`<div style="--c1:${l.c1};--c2:${l.c2};--ink:${l.ink}"><span>${esc(l.name)}</span><i><b style="width:${Math.min(100,s.landCounts[i]/J.N*100)}%"></b></i><em>${s.landCounts[i]} of ${J.N}${s.landCounts[i]>=J.N?" ✓ story unlocked":""}</em></div>`).join("")}</div>`}

  // ---------- the "how are they doing" sentence ----------
  function story(key,m,pts,ctx){const who=ctx.name||"This group",v=pts.map(p=>p.v),has=v.filter(x=>x!=null);
    if(m.kind==="land"){const s=ctx.stat,done=s.landCounts.filter(c=>c>=J.N).length;return s.here>=4?`${who} has filled every land and reached the castle.`:`${who} has ${s.words} words marked and is working through ${LANDS[s.here].name} (${s.landCounts[s.here]} of ${J.N}).${done?` ${done} land${done===1?"":"s"} complete.`:""}`}
    if(!has.length)return `There is no ${m.name.toLowerCase()} data for ${who==="This group"?"this group":who} yet.`;
    if(m.kind==="bar"||key==="stars"||key==="agg_stars"){const sum=a=>a.reduce((x,y)=>x+(y||0),0),avg=a=>{const b=a.filter(x=>x!=null);return b.length?sum(b)/b.length:null};
      const last=v.slice(-4),prev=v.slice(-8,-4),isAvg=m.kind==="line";const a=isAvg?avg(last):sum(last),b=isAvg?avg(prev):sum(prev);
      if(a==null||b==null)return `Recently: ${isAvg?r1(a||b):a||b} ${m.unit} recently.`;
      const fmt=n=>isAvg?r1(n):Math.round(n),diff=b?(a-b)/b:a?1:0;
      const word=Math.abs(diff)<.1?"holding steady":diff>0?"going up":"going down";
      return `${word[0].toUpperCase()+word.slice(1)}: ${fmt(a)} ${m.unit} ${isAvg?"on average ":""}in the last 4 weeks, ${Math.abs(diff)<.1?"about the same as":diff>0?"up from":"down from"} ${fmt(b)} in the 4 weeks before.${diff<-.1&&!isAvg?" A short daily routine can help get back on track.":""}`}
    const first=has[0],last=has[has.length-1],prev=has.length>1?has[has.length-2]:null;
    let t=`Latest: <b>${last}${m.unit==="%"?"%":" "+m.unit}</b>.`;
    if(prev!=null){const d=r1(last-prev);t+=d===0?" The same as last time.":` ${d>0?"Up":"Down"} ${Math.abs(d)}${m.unit==="%"?" points":""} since the last one.`}
    if(has.length>2)t+=` Since the first (${first}), ${last>=first?"a gain of "+r1(last-first):"a drop of "+r1(first-last)}${m.unit==="%"?" points":""}.`;
    if(key==="wcpm"&&ctx.grade&&BENCH[ctx.grade])t+=last>=BENCH[ctx.grade]?` That meets the typical mid-year score for grade ${ctx.grade} (${BENCH[ctx.grade]}).`:` The typical mid-year score for grade ${ctx.grade} is ${BENCH[ctx.grade]}, so ${who} is ${BENCH[ctx.grade]-last} words per minute from it.`;
    if(key==="rd_acc")t+=last>=95?" The stories are easy now: try the next one.":last>=90?" Just right for practice.":" The stories are still hard: read them together first.";
    return t}

  // view(key, ctx) -> html for a modal. ctx: {name, stat, plays, assessments, readings, logins, grade}
  function view(key,ctx){const m=M[key];if(!m)return "";
    const pts=m.points?m.points(ctx):[],bench=m.bench&&ctx.grade?BENCH[ctx.grade]:null;
    const has=pts.filter(p=>p.v!=null),cur=has.length?has[has.length-1].v:null;
    const range=m.kind==="bar"||key==="stars"||key==="agg_stars"?`Each ${m.kind==="bar"?"bar":"point"} is one week, for the last ${WEEKS} weeks.`:key.startsWith("rd_")?"Each point is one home reading.":m.kind==="land"?"":"Each point is one assessment.";
    return `<div class="cview"><header><p class="tag">${esc(ctx.name||"All students")}</p><h2>${esc(m.name)}</h2>${cur!=null&&m.kind!=="bar"?`<b class="cbig">${cur}${m.unit==="%"?"%":` <small>${esc(m.unit)}</small>`}</b>`:""}</header>
      ${m.kind==="land"?landChart(ctx):chart(pts,m,bench)}
      ${range?`<p class="tag small">${range}</p>`:""}
      <section class="cnote how"><h3>How it's going</h3><p>${story(key,m,pts,ctx)}</p></section>
      <section class="cnote"><h3>What this means</h3><p>${esc(m.about)}</p></section></div>`}
  return {M,view,BENCH,has:k=>!!M[k]};
})();
