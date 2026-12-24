// Magic of Reading: the summary report of each finished assessment. Opened from the student's profile by the student's
// tutor and by admins; never shown to families. Scores come from the assessments row; the part-by-part results and the
// staff notes come from assess_reports (supabase/reports.sql), which only staff can read. Used by portal.js.
window.REPORT=(()=>{
  const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const date=t=>new Date(t).toLocaleDateString(undefined,{year:"numeric",month:"long",day:"numeric"});
  const quarter=t=>{const d=new Date(t);return `Q${Math.floor(d.getMonth()/3)+1} ${d.getFullYear()}`};
  const pc=o=>o&&o.max?Math.round((o.pct!=null?o.pct:o.score/o.max)*100):null;
  const SKILLS=[["names","Letter names"],["sounds","Letter sounds"],["phon","Sound skills"],["sight","Sight words"],["decode","Decoding"],["comp","Understanding"]];
  const LIVE=[["phon","Phonemic awareness"],["sounds","Phonograms"],["decode","Nonsense words"],["sight","Sight words"]];
  const isLive=a=>a.version==="dcu-1",skillsOf=a=>isLive(a)?LIVE:SKILLS;
  const title=a=>a.kind==="initial"?"Initial assessment summary":`Quarterly progress report, ${quarter(a.given_at)}`;
  const shortTitle=a=>a.kind==="initial"?"Initial assessment":`Quarterly, ${quarter(a.given_at)}`;
  const overall=a=>{const s=a.scores||{};return s.incomplete||s.composite==null?null:s.composite};
  const wcpm=a=>a.scores&&a.scores.fluency?a.scores.fluency.wcpm:null;
  const val=(a,k)=>k==="composite"?overall(a):k==="wcpm"?wcpm(a):pc((a.scores||{})[k]);
  // this assessment and the ones before it that used the same test, oldest first (two different tests don't share a scale)
  const seriesFor=(list,a)=>list.filter(x=>x.version===a.version&&(x.id===a.id||x.status!=="returned"&&x.given_at<a.given_at)).sort((x,y)=>x.given_at.localeCompare(y.given_at)).slice(-8);
  const before=(ser,a,k)=>{for(let i=ser.findIndex(x=>x.id===a.id)-1;i>=0;i--){const v=val(ser[i],k);if(v!=null)return {v,a:ser[i]}}return null};
  const label=a=>a.kind==="initial"?"Initial":quarter(a.given_at);
  const and=l=>l.length<2?l.join(""):l.slice(0,-1).join(", ")+" and "+l[l.length-1];

  // ---------- charts: one line each, a value on every point, a change in the tooltip ----------
  function line(ser,k,{name,unit="%",max=100,small=false,goal=null,goalName=""}){
    const pts=ser.map(a=>({a,v:val(a,k),g:goal?goal(a):null})),vals=pts.map(p=>p.v).filter(v=>v!=null);if(!vals.length)return `<p class="tag">Not tested yet.</p>`;
    const W=small?300:410,H=small?150:225,L=small?10:38,R=small?10:14,T=26,B=small?24:30,iw=W-L-R,ih=H-T-B;
    let top=max;if(!top){top=Math.max(10,...vals,...pts.map(p=>p.g||0));top=Math.ceil(top*1.12/20)*20}
    const n=pts.length,pad=small?22:26,x=i=>n===1?L+iw/2:L+pad+(iw-2*pad)*i/(n-1),y=v=>T+ih-v/top*ih,f=v=>v.toFixed(1);
    const seg=[];let cur=[];pts.forEach((p,i)=>{if(p.v==null){if(cur.length)seg.push(cur);cur=[]}else cur.push(f(x(i))+","+f(y(p.v)))});if(cur.length)seg.push(cur);
    const grid=(small?[0]:[0,top/2,top]).map(v=>`<line class="rgrid" x1="${L}" x2="${W-R}" y1="${f(y(v))}" y2="${f(y(v))}"/>${small?"":`<text class="raxis" x="${L-7}" y="${f(y(v)+4)}" text-anchor="end">${Math.round(v)}</text>`}`).join("");
    const gp=pts.map((p,i)=>p.g?[x(i),y(p.g),p.g]:null).filter(Boolean),gl=gp[gp.length-1];
    const goalLine=gp.length?`<polyline class="rgoal" points="${gp.length===1?`${L},${f(gl[1])} ${W-R},${f(gl[1])}`:gp.map(q=>f(q[0])+","+f(q[1])).join(" ")}"/>`:"";
    const every=Math.ceil(n/(small?4:8)),show=i=>small?(i===0||i===n-1):(n-1-i)%every===0;let prev=null;
    const marks=pts.map((p,i)=>{if(p.v==null)return "";const d=prev==null?null:p.v-prev;prev=p.v;const u=unit==="%"?"%":" "+unit,now=i===n-1;
      const tip=`${label(p.a)}: ${p.v}${u}${d==null?"":d===0?", no change":`, ${d>0?"up":"down"} ${Math.abs(d)}${unit==="%"?" points":""}`}${p.g?`. ${goalName}: ${p.g}${unit==="%"?"%":""}`:""}`;
      const near=p.g&&p.g>p.v&&y(p.v)-y(p.g)<20,ty=near?y(p.v)+20:y(p.v)-11;
      return `<g class="rpt ${now?"now":""}" data-tip="${esc(tip)}" ${small?"":'tabindex="0"'} role="img" aria-label="${esc(tip)}"><rect x="${f(x(i)-(n>1?iw/(n-1)/2:iw/2))}" y="0" width="${f(n>1?iw/(n-1):iw)}" height="${H-B}" fill="transparent"/><circle cx="${f(x(i))}" cy="${f(y(p.v))}" r="${small?4:5}"/>${!small||i===0||now?`<text class="rval" x="${f(x(i))}" y="${f(ty)}" text-anchor="middle">${p.v}${unit==="%"?"%":""}</text>`:""}</g>`}).join("");
    const xl=pts.map((p,i)=>show(i)?`<text class="raxis" x="${f(x(i))}" y="${H-8}" text-anchor="${small&&n>1?(i===0?"start":"end"):"middle"}" ${small&&n>1?`dx="${i===0?-18:18}"`:""}>${esc(label(p.a))}</text>`:"").join("");
    return `<svg class="rchart" viewBox="0 0 ${W} ${H}" role="group" aria-label="${esc(name)} by quarter">${grid}${goalLine}${seg.map(s=>`<polyline class="rline" points="${s.join(" ")}"/>`).join("")}${marks}${xl}</svg>`}
  const change=(ser,a,k,unit)=>{const b=before(ser,a,k),v=val(a,k);if(!b||v==null)return "";const d=v-b.v;return `<small class="rchg ${d>0?"up":d<0?"down":""}">${d>0?"▲":d<0?"▼":"–"} ${d===0?"no change":Math.abs(d)+unit} since ${esc(label(b.a))}</small>`};
  const bars=rows=>`<div class="rbars">${rows.map(([n,s,m,note])=>`<div><span>${esc(n)}</span><i aria-hidden="true"><b style="width:${m?Math.round(s/m*100):0}%"></b></i><em>${m?`${esc(s)} of ${esc(m)}`:"–"}</em>${note?`<small>${esc(note)}</small>`:""}</div>`).join("")}</div>`;

  // ---------- the written summary, from the numbers ----------
  function strongWeak(a,d){let l;
    if(isLive(a)&&d&&d.skills){const upTo=Math.max(2,+(a.scores||{}).mor||0),now=r=>!(+(/MOR (\d)/.exec(r[0])||[])[1]>upTo);l=d.skills.concat((d.phonograms||[]).filter(now),d.nonsense||[],(d.sight||[]).filter(now)).filter(r=>r[2]>=5).map(r=>[r[4]||r[0],Math.round(r[1]/r[2]*100)])}
    else l=skillsOf(a).map(([k,n])=>[n,pc((a.scores||{})[k])]).filter(x=>x[1]!=null);
    const s=l.slice().sort((x,y)=>y[1]-x[1]);return {strong:s.filter(x=>x[1]>=75).slice(0,3),weak:s.slice().reverse().filter(x=>x[1]<75).slice(0,3)}}
  function words(a,ser,name,d){const S=a.scores||{},o=overall(a),out=[],need=a.need&&ASSESS.NEEDS[a.need],sw=strongWeak(a,d),low=l=>l.map(x=>`${x[0].toLowerCase().replace(/\bmor\b/,"MOR")} (${x[1]}%)`);
    if(a.kind==="initial")out.push(`${name} finished the initial assessment on ${date(a.given_at)}${o!=null?`, with ${o}% right overall`:""}.${need?` The level of need is ${need[0].toLowerCase()}: ${need[1].toLowerCase()}.`:""}`);
    else{const b=before(ser,a,"composite"),f=ser.map(x=>[x,overall(x)]).find(x=>x[1]!=null);
      if(o==null)out.push(`Some parts were left out of this assessment, so its overall score covers only the parts that were done and isn't compared with other quarters.`);
      else if(!b)out.push(`${name} scored ${o}% overall. This is the first quarterly result, so later quarters will be compared with it.`);
      else{const df=o-b.v;out.push(`${name} scored ${o}% overall, ${df===0?`the same as in ${label(b.a)}`:`${df>0?"up":"down"} ${Math.abs(df)} point${Math.abs(df)===1?"":"s"} from ${label(b.a)}`}${f&&f[0].id!==b.a.id&&f[0].id!==a.id?` and ${o>=f[1]?"up":"down"} ${Math.abs(o-f[1])} since ${label(f[0])}`:""}.`)}
      const ch=skillsOf(a).map(([k,n])=>{const p=before(ser,a,k),v=val(a,k);return p&&v!=null?[n.toLowerCase(),v-p.v]:null}).filter(Boolean).sort((x,y)=>y[1]-x[1]);
      if(ch.length&&ch[0][1]>0)out.push(`The biggest gain was in ${ch[0][0]} (up ${ch[0][1]} points).`);const dn=ch.filter(c=>c[1]<=-5);if(dn.length)out.push(`Watch ${and(dn.map(c=>`${c[0]} (down ${-c[1]})`))}.`)}
    const fl=S.fluency;if(fl&&fl.wcpm!=null)out.push(`${name} reads ${fl.wcpm} words correctly in a minute${fl.benchmark?fl.wcpm>=fl.benchmark?`, which meets the typical ${fl.benchmark} for the grade`:`; the typical score for the grade is ${fl.benchmark}`:""}.`);
    if(sw.strong.length)out.push(`Strongest: ${and(low(sw.strong))}.`);if(sw.weak.length)out.push(`Work on next: ${and(low(sw.weak))}.`);return out.join(" ")}

  // ---------- parts of the page ----------
  function tiles(a,ser){const S=a.scores||{},q=a.kind==="quarterly",t=[["Overall",S.composite!=null?S.composite+"%":"–",S.incomplete?`<small>only the parts done</small>`:q?change(ser,a,"composite"," points"):""],
      ["Words per minute",wcpm(a)==null?"–":wcpm(a),q?change(ser,a,"wcpm",""):S.fluency&&S.fluency.benchmark?`<small>typical for grade: ${esc(S.fluency.benchmark)}</small>`:""],
      ["Level of need",a.need?esc(ASSESS.NEEDS[a.need][0]):"–",a.need?`<small>${esc(ASSESS.NEEDS[a.need][1])}</small>`:""],["MOR Level",S.mor?+S.mor:"–",a.level?`<small>sight words: ${esc(a.level)}</small>`:""]];
    return `<div class="rtiles">${t.map(([l,v,x])=>`<div><span>${l}</span><b>${v}</b>${x||""}</div>`).join("")}</div>`}
  function progress(a,ser){const many=ser.length>1,sk=skillsOf(a).filter(([k])=>ser.some(x=>val(x,k)!=null)),hasG=ser.some(x=>x.scores&&x.scores.fluency&&x.scores.fluency.benchmark);
    const rows=[["Overall","composite","%"],["Words per minute","wcpm",""],...sk.map(([k,n])=>[n,k,"%"])];
    return `<section><h2>Progress by quarter</h2>${many?"":`<p class="tag">This is the first result with this test. The lines start growing with the next one.</p>`}
      <div class="rtwo"><figure><figcaption><b>Overall score</b><span>Percent of what is expected for the grade</span></figcaption>${line(ser,"composite",{name:"Overall score",goal:()=>85,goalName:"On grade level"})}<p class="rkey"><i></i>On grade level: 85%</p></figure>
      <figure><figcaption><b>Words per minute</b><span>Read correctly in the one-minute read-aloud</span></figcaption>${line(ser,"wcpm",{name:"Words correct per minute",unit:"words",max:0,goal:x=>x.scores&&x.scores.fluency&&x.scores.fluency.benchmark||null,goalName:"Typical for grade"})}${hasG?`<p class="rkey"><i></i>Typical for the student's grade</p>`:""}</figure></div>
      <h3>Each skill</h3><div class="rmini">${sk.map(([k,n])=>`<figure><figcaption><b>${n}</b>${change(ser,a,k," points")}</figcaption>${line(ser,k,{name:n,small:true})}</figure>`).join("")}</div>
      <h3>All the numbers</h3><div class="rtable"><table><thead><tr><th scope="col">Measure</th>${ser.map(x=>`<th scope="col">${esc(label(x))}</th>`).join("")}</tr></thead><tbody>
        ${rows.map(([n,k,u])=>`<tr><th scope="row">${n}</th>${ser.map(x=>{const v=val(x,k);return `<td>${v==null?(k==="composite"&&x.scores&&x.scores.incomplete?"partial":"–"):v+u}</td>`}).join("")}</tr>`).join("")}
        <tr><th scope="row">Level of need</th>${ser.map(x=>`<td>${x.need?esc(ASSESS.NEEDS[x.need][0]):"–"}</td>`).join("")}</tr><tr><th scope="row">MOR Level</th>${ser.map(x=>`<td>${x.scores&&x.scores.mor?+x.scores.mor:"–"}</td>`).join("")}</tr><tr><th scope="row">Lessons held</th>${ser.map(x=>`<td>${x.progress&&x.progress.lessons!=null?esc(x.progress.lessons):"–"}</td>`).join("")}</tr></tbody></table></div></section>`}
  function detailHTML(a,d){const S=a.scores||{};
    if(isLive(a)){if(!d||!d.skills)return `<section><h2>Results by area</h2>${bars(LIVE.map(([k,n])=>[n,(S[k]||{}).score,(S[k]||{}).max]))}</section>`;
      const cnt=l=>(l||[]).filter(e=>e[1]),err=(t,l)=>cnt(l).length?`<div><h3>${t}</h3><p>${cnt(l).map(e=>`${esc(e[0])}: <b>${esc(e[1])}</b>`).join(", ")}</p></div>`:"";
      return `<section><h2>Results by area</h2>${bars(LIVE.map(([k,n])=>[n,(S[k]||{}).score,(S[k]||{}).max]))}</section>
        <section><h2>Phonemic awareness</h2>${bars(d.skills)}</section>
        <section class="rtwo"><div><h2>Phonograms</h2>${bars(d.phonograms||[])}<h2>Sight words</h2>${bars(d.sight||[])}</div><div><h2>Nonsense words</h2>${bars(d.nonsense||[])}${d.fluency&&(d.fluency.level||d.fluency.comp)?`<h2>Reading passage</h2><p>${[d.fluency.level&&`A–Z level ${esc(d.fluency.level)}`,d.fluency.comp&&`Comprehension: ${esc(d.fluency.comp)}`].filter(Boolean).join(". ")}</p>`:""}</div></section>
        ${cnt(d.readErrors).length||cnt(d.spellErrors).length||(d.writing||[]).length?`<section><h2>Error patterns and writing</h2><div class="rtwo">${err("Reading",d.readErrors)}${err("Spelling",d.spellErrors)}</div>${(d.writing||[]).length?`<h3>Writing and saying in order</h3><ul class="rlist">${d.writing.map(([n,v])=>`<li><b>${esc(n)}:</b> ${esc(v)}</li>`).join("")}</ul>`:""}</section>`:""}
        ${d.notes?`<section><h2>Assessment notes</h2><p class="rtext">${esc(d.notes)}</p></section>`:""}`}
    const miss=[["Letter names",S.names],["Letter sounds",S.sounds],["Sight words",S.sight],["Decoding",S.decode]].filter(([n,o])=>o&&o.missed&&o.missed.length);
    return `<section><h2>Results this time</h2>${bars(SKILLS.filter(([k])=>S[k]).map(([k,n])=>{const o=S[k];return [n,o.expected?o.expScore:o.score,o.expected||o.max,o.expected?"levels expected for the grade":""]}))}
      ${S.sight&&S.sight.levels?`<p class="tag">Sight words by level: ${S.sight.levels.map(l=>`${esc(l.level)} ${esc(l.score)} of ${esc(l.max)}`).join(", ")}.</p>`:""}</section>
      ${miss.length?`<section><h2>Still to learn</h2><p class="tag">Missed in this assessment.</p><dl class="rmiss">${miss.map(([n,o])=>`<dt>${n}</dt><dd>${o.missed.slice(0,30).map(w=>`<span>${esc(w)}</span>`).join("")}${o.missed.length>30?` and ${o.missed.length-30} more`:""}</dd>`).join("")}</dl></section>`:""}`}
  const lessons=a=>{const p=a.progress||{};return p.lessons!=null||p.reached||p.strengths||p.goals?`<section><h2>Lessons this quarter</h2>${p.lessons!=null||p.reached?`<p>${p.lessons!=null?`<b>${esc(p.lessons)}</b> lessons held. `:""}${p.reached?`Reached <b>${esc(p.reached)}</b>.`:""}</p>`:""}${p.strengths?`<h3>Progress and strengths</h3><p class="rtext">${esc(p.strengths)}</p>`:""}${p.goals?`<h3>Goals for next quarter</h3><p class="rtext">${esc(p.goals)}</p>`:""}</section>`:""};

  // ---------- open ----------
  let host=null,dirty=false,ret=null,run=0;
  function close(){if(!host)return;run++;host.remove();host=null;dirty=false;document.body.classList.remove("repopen");document.removeEventListener("keydown",onKey,true);removeEventListener("beforeunload",leave);if(ret&&ret.isConnected)ret.focus()}
  function askClose(then){if(!dirty)return then();const m=host.querySelector("#rpMsg");if(m&&!m.dataset.warned){m.dataset.warned=1;m.textContent="Your notes aren't saved. Save them, or do that again to leave without saving.";m.scrollIntoView({block:"center"});return false}dirty=false;then()}
  const leave=e=>{if(dirty){e.preventDefault();e.returnValue=""}};
  function onKey(e){if(!host||document.querySelector(".lv,.asx"))return;if(e.key==="Escape"){e.stopPropagation();askClose(close)}
    else if(e.key==="Tab"){const f=[...host.querySelectorAll("button,select,textarea,[tabindex='0']")].filter(x=>!x.disabled&&x.getClientRects().length),i=f.indexOf(document.activeElement);if(e.shiftKey&&i<=0){e.preventDefault();f[f.length-1].focus()}else if(!e.shiftKey&&(i<0||i===f.length-1)){e.preventDefault();f[0].focus()}}}
  // ctx: {kid, list (every assessment of the student), id, sb, people, tutor, org, toast, onLive(id)}
  async function open(ctx){if(!host){ret=document.activeElement;host=document.createElement("div");host.className="rep";host.setAttribute("role","dialog");host.setAttribute("aria-modal","true");host.setAttribute("aria-label","Assessment report");document.body.appendChild(host);document.body.classList.add("repopen");document.addEventListener("keydown",onKey,true);addEventListener("beforeunload",leave)}
    const my=++run,list=ctx.list.slice().sort((x,y)=>y.given_at.localeCompare(x.given_at)),a=list.find(x=>x.id===ctx.id);if(!a){close();return}
    dirty=false;host.innerHTML=`<div class="repbar"><p>Opening the report…</p><button class="btn ghost" data-rx>Close</button></div>`;host.querySelector("[data-rx]").onclick=close;
    const r=await ctx.sb.from("assess_reports").select("*").eq("assessment_id",a.id).maybeSingle();if(my!==run||!host)return;
    let rep=r.data||null,d=rep&&rep.data||{},sess=false;const missing=!!r.error;
    if(isLive(a)){const s=await ctx.sb.from("assess_sessions").select("id,state").eq("assessment_id",a.id).limit(1);if(my!==run||!host)return;const row=!s.error&&s.data&&s.data[0];sess=!!row;
      if(row&&window.LIVEASSESS){const x=await LIVEASSESS.detailFor(ctx.sb,row.state);if(my!==run||!host)return;if(x)d=Object.assign({},d,x)}}
    const ser=seriesFor(list,a),who=id=>ctx.people[id]?(ctx.people[id].display_name||ctx.people[id].email||""):"",name=ctx.kid.name,given=who(a.given_by)||d.assessor||"",S=a.scores||{},ini=list.find(x=>x.kind==="initial"&&x.version!==a.version&&x.given_at<a.given_at);
    host.innerHTML=`<div class="repbar"><label>Report<select id="rpPick">${list.map(x=>`<option value="${esc(x.id)}" ${x.id===a.id?"selected":""}>${esc(shortTitle(x))}, ${esc(new Date(x.given_at).toLocaleDateString())}</option>`).join("")}</select></label><span></span>${sess?`<button class="btn ghost" id="rpLive">See every answer and recording</button>`:""}<button class="btn ghost" id="rpPrint">Print or save as PDF</button><button class="btn" data-rx>Close</button></div>
      <article class="repdoc"><header><p class="rorg">${esc(ctx.org||"Magic of Reading")}</p><h1 tabindex="-1">${esc(title(a))}</h1><p class="rname">${esc(name)}</p>
        <dl><div><dt>Date</dt><dd>${esc(date(a.given_at))}</dd></div>${given?`<div><dt>Given by</dt><dd>${esc(given)}</dd></div>`:""}${ctx.tutor?`<div><dt>Tutor</dt><dd>${esc(ctx.tutor)}</dd></div>`:""}${a.grade?`<div><dt>School grade</dt><dd>${esc(ASSESS.gradeName(a.grade))}</dd></div>`:""}<div><dt>Test</dt><dd>${esc((ASSESS.DEFS[a.version]||{name:a.version}).name)}</dd></div></dl>
        <p class="rstaff">Staff only. Admins and ${esc(name)}'s tutor can see this report; the family can't.${d.demo?" <b>Demo report: the results are made up.</b>":""}${a.kind==="initial"&&a.status!=="approved"?` <b>${a.status==="returned"?"Returned by an admin.":"Waiting for an admin to approve it."}</b>`:""}</p></header>
        <section><h2>Summary</h2><p class="rlead">${esc(words(a,ser,name,d))}</p>${tiles(a,ser)}
          ${S.incomplete&&S.incomplete.length?`<p class="tag"><b>Not finished:</b> ${S.incomplete.map(([t,x])=>`${esc(t)} (${esc(x)})`).join(", ")}.</p>`:""}</section>
        ${a.kind==="quarterly"?progress(a,ser)+(ini?`<p class="tag rini">The initial assessment on ${esc(date(ini.given_at))} was a different test, so it isn't on these charts. Choose it above to read it.</p>`:"")+lessons(a)+detailHTML(a,d):detailHTML(a,d)}
        ${a.kind==="quarterly"&&a.notes||a.review_note?`<section><h2>Shared notes</h2>${a.notes?`<p class="rtext">${esc(a.notes)}</p>`:""}${a.review_note?`<p class="rtext"><b>Admin:</b> ${esc(a.review_note)}</p>`:""}</section>`:""}
        <section class="rnotes"><h2>Staff notes</h2>${missing||!rep?`<p class="tag">${missing?"To keep staff notes, the super admin needs to run supabase/reports.sql once in the Supabase SQL Editor.":"Staff notes can't be opened for this report."}</p>`:`<label>What we saw<textarea id="rpC" rows="4" maxlength="6000">${esc(rep.comments||"")}</textarea></label><label>Recommendations<textarea id="rpR" rows="4" maxlength="6000">${esc(rep.recommendations||"")}</textarea></label>
          <div class="rprint"><h3>What we saw</h3><p class="rtext" data-p="rpC"></p><h3>Recommendations</h3><p class="rtext" data-p="rpR"></p></div>
          <div class="pbtnsrow"><button class="btn" id="rpSave">Save notes</button><span class="tag" id="rpMsg" role="status">${rep.updated_by&&who(rep.updated_by)?`Last changed by ${esc(who(rep.updated_by))} on ${esc(new Date(rep.updated_at).toLocaleDateString())}`:""}</span></div>`}</section></article><div class="rtip" hidden></div>`;
    host.scrollTop=0;const $=q=>host.querySelector(q);$("h1").focus({preventScroll:true});
    $("[data-rx]").onclick=()=>askClose(close);const pick=$("#rpPick");pick.onchange=()=>{const v=pick.value;pick.value=a.id;askClose(()=>open(Object.assign({},ctx,{id:v})))};
    const lv=$("#rpLive");if(lv)lv.onclick=()=>askClose(()=>{close();ctx.onLive(a.id)});
    const mirror=()=>host.querySelectorAll("[data-p]").forEach(p=>{const v=$("#"+p.dataset.p).value.trim();p.textContent=v||"–"});mirror();
    $("#rpPrint").onclick=()=>{mirror();print()};
    if(rep)["#rpC","#rpR"].forEach(q=>$(q).oninput=()=>{dirty=true;mirror();const m=$("#rpMsg");delete m.dataset.warned;m.textContent="Not saved yet"});
    if(rep)$("#rpSave").onclick=async()=>{const b=$("#rpSave"),m=$("#rpMsg"),c=$("#rpC").value.trim(),k=$("#rpR").value.trim();b.disabled=true;m.textContent="Saving…";
      const {data,error}=await ctx.sb.from("assess_reports").update({comments:c||null,recommendations:k||null}).eq("assessment_id",a.id).eq("updated_at",rep.updated_at).select().maybeSingle();if(my!==run||!host)return;b.disabled=false;
      if(error){m.textContent="Could not save: "+error.message;return}if(!data){m.textContent="Someone else changed these notes. Copy your text, then open the report again.";return}
      rep=data;dirty=$("#rpC").value.trim()!==c||$("#rpR").value.trim()!==k;m.textContent=dirty?"Not saved yet":"Saved"};
    const tip=$(".rtip"),hide=()=>{tip.hidden=true};host.querySelectorAll(".rpt").forEach(g=>{const show=()=>{const c=g.querySelector("circle").getBoundingClientRect();tip.textContent=g.dataset.tip;tip.hidden=false;const w=tip.offsetWidth;tip.style.left=Math.max(8,Math.min(innerWidth-w-8,c.left+c.width/2-w/2))+"px";tip.style.top=Math.max(8,c.top-tip.offsetHeight-26)+"px"};
      g.addEventListener("pointerenter",show);g.addEventListener("focus",show);g.addEventListener("click",show);g.addEventListener("pointerleave",hide);g.addEventListener("blur",hide)});host.onscroll=hide}

  // every assessment of a student, newest first, for the profile
  function history(list,people){const l=list.slice().sort((x,y)=>y.given_at.localeCompare(x.given_at));if(!l.length)return "";
    return `<h3>Assessment reports</h3><p class="tag">One report for each finished assessment. Families can't see these.</p><ul class="rhist">${l.map(a=>{const p=people[a.given_by],o=(a.scores||{}).composite,b=before(seriesFor(l,a),a,"composite"),v=overall(a);
      return `<li><div><b>${esc(shortTitle(a))}</b><span>${esc(date(a.given_at))}${p?`, by ${esc(p.display_name||p.email||"")}`:""}${a.status==="returned"?" (returned)":a.kind==="initial"&&a.status==="submitted"?" (waiting for approval)":""}</span></div><div class="rhs"><b>${o==null?"–":o+"%"}</b>${v!=null&&b?`<small class="rchg ${v>b.v?"up":v<b.v?"down":""}">${v>b.v?"▲ "+(v-b.v):v<b.v?"▼ "+(b.v-v):"no change"}</small>`:(a.scores||{}).incomplete?`<small>partial</small>`:""}</div><button class="btn ghost" data-report="${esc(a.id)}" aria-label="Open the report: ${esc(shortTitle(a))}">Open report</button></li>`}).join("")}</ul>`}
  return {open,close,history};
})();
