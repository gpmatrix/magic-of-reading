// Magic of Reading: dashboards for parents, tutors and admins, in-app messages, and app settings.
// Loaded before the main script; it only touches the app's globals ($, ALL, LANDS, HEROES, CLOUD...) when called.
window.PORTAL=(()=>{
  let me=null,unreadList=[],settings={},view="",tab="overview",cache=null,mapDays=30,filters={q:"",tutor:"",status:""};
  const C=()=>window.CLOUD,sb=()=>C().sb,esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const DAY=864e5,now=()=>Date.now(),ALLG=()=>typeof ALL!=="undefined"?ALL:[];
  const dayKey=t=>{const d=new Date(t);return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")};
  const ago=t=>{if(!t)return "never";const s=(now()-new Date(t))/1000;if(s<90)return "just now";if(s<3600)return Math.round(s/60)+" min ago";if(s<86400)return Math.round(s/3600)+" h ago";const d=Math.round(s/86400);return d===1?"yesterday":d<31?d+" days ago":new Date(t).toLocaleDateString()};
  const gname=id=>{const g=ALLG().find(x=>x.id===id);return g?g.name.replace("Magic of ",""):id};
  const ggroup=id=>{const g=ALLG().find(x=>x.id===id);return !g?"Other":g.group||"Sight words"};
  const roleName=r=>r==="admin"?"Admin":r==="tutor"?"Tutor":"Parent";
  const pname=p=>p?(p.display_name||(p.email||"").split("@")[0]||"Someone"):"Someone";
  const setting=(k,d)=>settings[k]!==undefined?settings[k]:d;
  const inactiveDays=()=>+setting("inactive_days",14)||14;

  // ---------- settings everyone uses ----------
  async function loadSettings(){if(!C()||!C().sb)return;try{const {data,error}=await sb().from("app_settings").select("key,value");if(error)return;settings={};(data||[]).forEach(r=>settings[r.key]=r.value);applySettings()}catch(e){}}
  function applySettings(){
    const url=setting("website_url","");const w=document.getElementById("goWebsite");if(w&&/^https:\/\//.test(url))w.href=url;
    let an=document.getElementById("announce");const msg=String(setting("announcement","")||"").trim();
    if(!an){an=document.createElement("p");an.id="announce";an.className="announce";const nav=document.querySelector("#landing .landing-menu");nav.parentNode.insertBefore(an,nav)}
    an.textContent=msg;an.hidden=!msg;
    const lv=setting("default_level","pp");let hasPlace=false;try{hasPlace=!!localStorage.getItem("mor_place")}catch(e){}
    if(!hasPlace&&WORDS[lv])$("#level").value=lv;
    const fg=(setting("focus_games",[])||[]).filter(id=>RUN[id]);if(fg.length)FOCUS.splice(0,FOCUS.length,...fg);
    const m=+setting("stars_to_mark",2);if(m===2||m===3)window.MARK_AT=m;
  }

  // ---------- messages ----------
  async function fetchUnread(){unreadList=[];if(!me)return;
    const {data,error}=await sb().from("messages").select("*").eq("to_user",me.id).is("read_at",null).order("created_at");
    if(error||!data)return;unreadList=data;await attachNames(unreadList)}
  async function attachNames(list){const ids=[...new Set(list.map(m=>m.from_user))],kids=[...new Set(list.map(m=>m.kid_id).filter(Boolean))];
    const people={},kn={};
    if(ids.length){const {data}=await sb().from("profiles").select("id,display_name,email,role").in("id",ids);(data||[]).forEach(p=>people[p.id]=p)}
    if(kids.length){const {data}=await sb().from("kids").select("id,name").in("id",kids);(data||[]).forEach(k=>kn[k.id]=k.name)}
    list.forEach(m=>{m._from=people[m.from_user];m._kid=kn[m.kid_id]})}
  function msgHTML(m){const n=pname(m._from),r=(m._from&&m._from.role)||"admin";
    return `<article class="pmsg ${m.read_at?"":"new"}"><span class="pmav ${esc(r)}" aria-hidden="true">${esc((n.trim()[0]||"?").toUpperCase())}</span><div class="pmmain">
      <header><b class="pmfrom">${esc(n)}</b><span class="prole ${esc(r)}">${esc(roleName(r))}</span>${m.read_at?"":`<span class="pmnew">New</span>`}<time datetime="${esc(m.created_at)}">${esc(ago(m.created_at))}</time></header>
      ${m._kid?`<p class="pabout">About <b>${esc(m._kid)}</b></p>`:""}<p class="pmtext">${esc(m.body)}</p></div></article>`}
  async function inbox(force){
    if(!me)return;if(!unreadList.length&&!force)return;
    let older=[];
    const box=modal(`<h2>${unreadList.length?`You have ${unreadList.length} new message${unreadList.length===1?"":"s"}`:"Messages"}</h2>
      <div class="pmsgs" id="pmNew">${unreadList.map(msgHTML).join("")||`<p class="tag">No new messages.</p>`}</div>
      <div class="pmsgs" id="pmOld" hidden></div>
      <div class="pbtns"><button class="btn" id="pmOk">${unreadList.length?"Got it":"Close"}</button><button class="btn ghost" id="pmMore">Show earlier messages</button></div>`);
    box.querySelector("#pmMore").addEventListener("click",async e=>{e.target.disabled=true;
      const {data}=await sb().from("messages").select("*").eq("to_user",me.id).not("read_at","is",null).order("created_at",{ascending:false}).limit(30);older=data||[];await attachNames(older);
      const o=box.querySelector("#pmOld");o.hidden=false;o.innerHTML=older.length?older.map(msgHTML).join(""):`<p class="tag">No earlier messages.</p>`;e.target.hidden=true});
    box.querySelector("#pmOk").addEventListener("click",async()=>{const ids=unreadList.map(m=>m.id);closeModal();
      if(ids.length){await sb().rpc("mark_read",{ids});unreadList=[];C().paintLanding();paintMailBtn()}})}
  // compose: recipients = [{id,name}], kid optional
  function compose(recipients,{kid=null,title="New message",note=""}={}){
    if(!recipients.length){toast("There is no one to send this to yet.");return}
    const box=modal(`<h2>${esc(title)}</h2><p class="tag">To: ${esc(recipients.length>3?`${recipients.slice(0,3).map(r=>r.name).join(", ")} and ${recipients.length-3} more`:recipients.map(r=>r.name).join(", "))}${kid?` · about ${esc(kid.name)}`:""}</p>${note?`<p class="tag small">${esc(note)}</p>`:""}
      <label class="pfield">Message<textarea id="pmBody" rows="6" maxlength="2000" placeholder="They will see this the next time they sign in."></textarea></label>
      <p class="acctMsg" id="pmMsg"></p><div class="pbtns"><button class="btn" id="pmSend">Send</button><button class="btn ghost" id="pmCancel">Cancel</button></div>`);
    box.querySelector("#pmCancel").addEventListener("click",closeModal);setTimeout(()=>box.querySelector("#pmBody").focus(),50);
    box.querySelector("#pmSend").addEventListener("click",async e=>{const body=box.querySelector("#pmBody").value.trim();if(!body){box.querySelector("#pmMsg").textContent="Write a message first.";return}
      e.target.disabled=true;box.querySelector("#pmMsg").textContent="Sending…";
      const rows=recipients.map(r=>({to_user:r.id,body,kid_id:kid?kid.id:null}));let err=null;
      for(let i=0;i<rows.length;i+=200){const {error}=await sb().from("messages").insert(rows.slice(i,i+200));if(error){err=error;break}}
      if(err){e.target.disabled=false;box.querySelector("#pmMsg").textContent="Could not send: "+err.message;return}
      closeModal();toast(`Sent to ${recipients.length} ${recipients.length===1?"person":"people"}. They'll see it next time they sign in.`);if(cache)cache.sent=null;if(tab==="messages")render()})}

  // ---------- modal and toast ----------
  function modal(html){closeModal();const w=document.createElement("div");w.className="pmodal";w.innerHTML=`<div class="pmodalin" role="dialog" aria-modal="true">${html}</div>`;
    w.addEventListener("click",e=>{if(e.target===w)closeModal()});document.addEventListener("keydown",escClose);document.body.appendChild(w);return w.firstChild}
  function escClose(e){if(e.key==="Escape")closeModal()}
  function closeModal(){document.querySelectorAll(".pmodal").forEach(m=>m.remove());document.removeEventListener("keydown",escClose)}
  function toast(t){const d=document.createElement("div");d.className="ptoast";d.textContent=t;document.body.appendChild(d);setTimeout(()=>d.remove(),3800)}

  // ---------- data ----------
  async function all(make){let out=[];for(let i=0;i<40;i++){const {data,error}=await make(i*1000,i*1000+999);if(error)throw error;out=out.concat(data||[]);if(!data||data.length<1000)break}return out}
  async function load(){
    const since=new Date(now()-91*DAY).toISOString(),role=view;
    const d={kids:[],plays:[],people:{},logins:[],sent:null};
    if(role==="parent")d.kids=await all((a,b)=>sb().from("kids").select("*").eq("owner",me.id).order("created_at").range(a,b));
    else if(role==="tutor")d.kids=await all((a,b)=>sb().from("kids").select("*").eq("tutor_id",me.id).order("name").range(a,b));
    else d.kids=await all((a,b)=>sb().from("kids").select("*").order("name").range(a,b));
    const ids=d.kids.map(k=>k.id);
    if(role==="admin")d.plays=await all((a,b)=>sb().from("plays").select("kid_id,game,stars,words,played_at").gte("played_at",since).order("played_at",{ascending:false}).range(a,b));
    else for(let i=0;i<ids.length;i+=100){const part=ids.slice(i,i+100);d.plays=d.plays.concat(await all((a,b)=>sb().from("plays").select("kid_id,game,stars,words,played_at").in("kid_id",part).gte("played_at",since).order("played_at",{ascending:false}).range(a,b)))}
    let people=[];
    if(role==="admin"){const iv=await sb().from("invites").select("*").order("created_at",{ascending:false}).limit(200);d.invites=iv.error?null:iv.data||[];people=await all((a,b)=>sb().from("profiles").select("*").order("created_at").range(a,b));d.logins=await all((a,b)=>sb().from("logins").select("user_id,role,tz,device,at").gte("at",since).order("at",{ascending:false}).range(a,b))}
    else{const pid=[...new Set(d.kids.map(k=>k.owner).concat(d.kids.map(k=>k.tutor_id)).filter(Boolean))];if(pid.length){const {data}=await sb().from("profiles").select("id,display_name,email,role,tutor_code,last_seen_at").in("id",pid);people=data||[]}}
    people.forEach(p=>d.people[p.id]=p);d.people[me.id]=Object.assign({},d.people[me.id]||{},me);
    const byKid={};d.plays.forEach(p=>(byKid[p.kid_id]=byKid[p.kid_id]||[]).push(p));
    d.stats=d.kids.map(k=>kidStats(k,byKid[k.id]||[]));d.byId={};d.stats.forEach(s=>d.byId[s.k.id]=s);
    return d}
  function kidStats(k,plays){
    const lands=(k.prog&&k.prog.lands)||{},landCounts=LANDS.map(l=>Object.keys(lands[l.key]||{}).length),N=J.N;
    const words=landCounts.reduce((a,b)=>a+b,0);let here=landCounts.findIndex(c=>c<N);if(here<0)here=4;
    const st=k.stars||{},starsTotal=Object.values(st).reduce((a,b)=>a+(+b||0),0),tried=Object.keys(st).length,mastered=Object.values(st).filter(v=>v>=3).length;
    const t=now(),age=p=>(t-new Date(p.played_at))/DAY;
    const last7=plays.filter(p=>age(p)<7),prev7=plays.filter(p=>age(p)>=7&&age(p)<14),last30=plays.filter(p=>age(p)<30);
    const activeDays30=new Set(last30.map(p=>dayKey(p.played_at))).size;
    const lastPlay=plays[0]?plays[0].played_at:null,lastActive=[lastPlay,k.updated_at].filter(Boolean).sort().pop()||null;
    const weeks=[...Array(8)].map((_,i)=>plays.filter(p=>{const a=age(p);return a>=(7-i)*7&&a<(8-i)*7}).length);
    const avgStars=last30.length?last30.reduce((a,p)=>a+p.stars,0)/last30.length:null;
    const groups={};last30.forEach(p=>{const g=ggroup(p.game);(groups[g]=groups[g]||[]).push(p.stars)});
    const groupAvg=Object.entries(groups).map(([g,a])=>[g,a.reduce((x,y)=>x+y,0)/a.length,a.length]).sort((a,b)=>b[1]-a[1]);
    const idle=lastActive?(t-new Date(lastActive))/DAY:Infinity;
    const status=idle>=inactiveDays()?"attention":last7.length&&(activeDays30>=6||last7.length>=3)?"ontrack":"slowing";
    const practiced30=last30.reduce((a,p)=>a+(p.words||0),0);
    return {k,landCounts,words,here,starsTotal,tried,mastered,last7:last7.length,prev7:prev7.length,last30:last30.length,activeDays30,lastActive,weeks,avgStars,groupAvg,status,practiced30,plays}}
  const STATUS={ontrack:["On track","good"],slowing:["Slowing down","warn"],attention:["Needs attention","bad"]};
  const statusPill=s=>`<span class="pstatus ${STATUS[s][1]}">${STATUS[s][0]}</span>`;
  function spark(a,w=84,h=26){const m=Math.max(1,...a),step=w/(a.length-1||1);const pts=a.map((v,i)=>`${(i*step).toFixed(1)},${(h-2-(v/m)*(h-6)).toFixed(1)}`).join(" ");
    return `<svg class="pspark" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" preserveAspectRatio="none" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="currentColor" stroke-width="2.5" vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-linecap="round"/></svg>`}
  const trend=(a,b)=>a===b?`<span class="ptrend">same as last week</span>`:`<span class="ptrend ${a>b?"up":"down"}">${a>b?"▲":"▼"} ${Math.abs(a-b)} vs last week</span>`;
  function landBars(s){return `<div class="plands">${LANDS.map((l,i)=>`<div class="pland" style="--c1:${l.c1};--c2:${l.c2};--ink:${l.ink}"><span>${esc(["Foundation","Phonics","Spelling","Fluency"][i])}</span><i><b style="width:${Math.min(100,s.landCounts[i]/J.N*100)}%"></b></i><em>${s.landCounts[i]}/${J.N}</em></div>`).join("")}</div>`}
  function kpi(label,value,sub=""){return `<div class="pkpi"><span>${esc(label)}</span><b>${value}</b>${sub?`<small>${sub}</small>`:""}</div>`}
  function dayBars(list,days,key,label){const t=now(),counts=[...Array(days)].map((_,i)=>dayKey(t-(days-1-i)*DAY)),m={};list.forEach(x=>{const d=dayKey(x[key]);m[d]=(m[d]||0)+1});
    const vals=counts.map(d=>m[d]||0),mx=Math.max(1,...vals);
    return `<div class="pchart"><div class="pchartbars">${vals.map((v,i)=>`<i style="height:${Math.max(2,v/mx*100)}%" title="${counts[i]}: ${v} ${label}"><span class="sr">${counts[i]}: ${v}</span></i>`).join("")}</div><div class="pchartx"><span>${days} days ago</span><span>today</span></div></div>`}

  // ---------- shell ----------
  async function open(v){if(!C()||!C().user()){C()&&C().showKids();return}
    me=C().profile()||me;if(!me){toast("Dashboards need the roles update in Supabase. Ask your admin to run supabase/roles.sql.");return}
    if(v==="admin"&&me.role!=="admin")v=me.role==="tutor"?"tutor":"parent";if(v==="tutor"&&me.role==="parent")v="parent";
    if(view!==v){cache=null;tab=v==="admin"?"overview":"main"}view=v;
    showScreen("dash");const root=$("#dash");
    const tabs=v==="admin"?[["overview","Overview"],["students","Students"],["tutors","Tutors"],["people","People & roles"],["messages","Messages"],["settings","Settings"],["preview","Device preview"]]:v==="tutor"?[["main","My students"],["messages","Messages"]]:[["main","My children"],["messages","Messages"]];
    root.innerHTML=`<header class="phead"><div class="ptitle"><div class="ring logo still" aria-hidden="true">${logoSVG()}</div><div><h1>${v==="admin"?"Admin portal":v==="tutor"?"Tutor dashboard":"Progress reports"}</h1><p class="tag">${esc(pname(me))} · ${esc(roleName(me.role))}</p></div></div>
      <div class="pactions"><button class="mailbtn" id="pMail"></button>${me.role!=="parent"&&v!=="parent"?`<button class="btn ghost" id="pMine">My children</button>`:""}${me.role==="admin"&&v!=="admin"?`<button class="btn ghost" id="pAdm">Admin portal</button>`:""}<button class="btn ghost" id="pGames">Play games</button><button class="btn ghost" id="pOut">Sign out</button></div></header>
      <nav class="ptabs" role="tablist">${tabs.map(([k,n])=>`<button role="tab" data-tab="${k}" class="${k===tab?"on":""}">${n}</button>`).join("")}</nav><div id="pbody" class="pbody"><p class="tag">Loading…</p></div>`;
    root.querySelectorAll(".ptabs button").forEach(b=>b.addEventListener("click",()=>{tab=b.dataset.tab;root.querySelectorAll(".ptabs button").forEach(x=>x.classList.toggle("on",x===b));render()}));
    $("#pGames").addEventListener("click",()=>{C().kid()?showScreen("app"):C().showKids()});
    $("#pOut").addEventListener("click",()=>C().signOut());
    const pm=$("#pMine");if(pm)pm.addEventListener("click",()=>open("parent"));const pa=$("#pAdm");if(pa)pa.addEventListener("click",()=>open("admin"));
    $("#pMail").addEventListener("click",()=>inbox(true));paintMailBtn();
    await render(true)}
  function paintMailBtn(){const b=document.getElementById("pMail");if(!b)return;b.innerHTML=`✉ Inbox${unreadList.length?` <b>${unreadList.length}</b>`:""}`}
  async function render(reload){const body=$("#pbody");if(!body)return;
    if(!cache||reload){body.innerHTML=`<p class="tag">Loading…</p>`;try{cache=await load()}catch(e){body.innerHTML=`<p class="tag">Could not load the reports: ${esc(e.message||e)}. Check your connection, then try again.</p>`;return}}
    const f={main:view==="tutor"?tutorMain:parentMain,overview:adminOverview,students:adminStudents,tutors:adminTutors,people:adminPeople,messages:messagesTab,settings:adminSettings,preview:adminPreview}[tab]||parentMain;
    body.innerHTML=f();wire(body)}
  const wires=[];function later(fn){wires.push(fn)}
  function wire(body){body.querySelectorAll("[data-kid]").forEach(el=>{el.addEventListener("click",e=>{if(e.target.closest("button,select,input,a")&&!e.target.closest("[data-open]"))return;detail(el.dataset.kid)});el.addEventListener("keydown",e=>{if((e.key==="Enter"||e.key===" ")&&e.target===el){e.preventDefault();detail(el.dataset.kid)}})});
    body.querySelectorAll("[data-msgparent]").forEach(b=>b.addEventListener("click",e=>{e.stopPropagation();const s=cache.byId[b.dataset.msgparent];msgParent(s)}));
    while(wires.length)wires.shift()(body)}
  function msgParent(s){const p=cache.people[s.k.owner];compose([{id:s.k.owner,name:pname(p)}],{kid:s.k,title:`Message ${s.k.name}'s family`})}

  // ---------- parent ----------
  function parentMain(){const list=cache.stats;
    if(!list.length)return `<div class="pempty"><h2>No children yet</h2><p class="tag">Add your children on the "Who's playing?" screen, then their progress shows up here.</p><button class="btn" id="pAddKid">Add a child</button></div>`+(later(b=>b.querySelector("#pAddKid").addEventListener("click",()=>C().showKids())),"");
    later(b=>b.querySelectorAll("[data-link]").forEach(f=>f.addEventListener("submit",async e=>{e.preventDefault();const code=f.querySelector("input").value.trim(),out=f.querySelector(".acctMsg");if(!code){out.textContent="Type the tutor's code.";return}
      out.textContent="Connecting…";const {data,error}=await sb().rpc("link_tutor",{kid:f.dataset.link,code});if(error){out.textContent=/No tutor/.test(error.message)?"No tutor has that code. Check it with your tutor.":error.message;return}
      toast(`Connected to ${data}.`);render(true)})));
    later(b=>b.querySelectorAll("[data-unlink]").forEach(x=>x.addEventListener("click",async()=>{if(!x.classList.contains("armed")){x.classList.add("armed");x.textContent="Tap again to disconnect";return}await sb().rpc("unlink_tutor",{kid:x.dataset.unlink});render(true)})));
    return `<div class="pcards">${list.map(s=>{const k=s.k,tut=cache.people[k.tutor_id],hero=HEROES[(k.prog&&k.prog.hero)||k.avatar]||HEROES.kyle;
      const best=Object.entries(k.stars||{}).sort((a,b)=>b[1]-a[1]).slice(0,3),weak=s.groupAvg.length>1?s.groupAvg[s.groupAvg.length-1]:null;
      return `<article class="pcard"><header data-kid="${esc(k.id)}" data-open="1" class="pcardhead"><span class="pavatar">${hero.svg}</span><div><h2>${esc(k.name)}</h2><p class="tag">Last played ${esc(ago(s.lastActive))}</p></div>${statusPill(s.status)}</header>
        <div class="pkpis">${kpi("Stars",`★ ${s.starsTotal}`,`${s.tried} games tried`)}${kpi("Words marked",s.words,s.here<4?`in ${esc(LANDS[s.here].name)}`:"reached the castle")}${kpi("Games this week",s.last7,trend(s.last7,s.prev7))}${kpi("Days played",s.activeDays30,"in the last 30 days")}</div>
        <h3>Quest progress</h3>${landBars(s)}
        <h3>Games played each week</h3><div class="pweek">${spark(s.weeks,240,46)}<small>8 weeks ago → this week</small></div>
        <div class="pcols"><div><h3>Best games</h3>${best.length?`<ul class="plist">${best.map(([g,n])=>`<li>${icon(g)}<span>${esc(gname(g))}</span><b>${"★".repeat(n)}</b></li>`).join("")}</ul>`:`<p class="tag">No games finished yet.</p>`}</div>
          <div><h3>Practice next</h3>${weak?`<p class="tag"><b>${esc(weak[0])}</b> is the hardest area right now (about ${weak[1].toFixed(1)} stars a game). A few more games there will help.</p>`:`<p class="tag">Play a few different games to see strengths here.</p>`}</div></div>
        <footer class="ptutor">${tut?`<span>Tutor: <b>${esc(pname(tut))}</b></span><button class="linkbtn" data-unlink="${esc(k.id)}">Disconnect</button>`
          :`<form data-link="${esc(k.id)}" class="plink" novalidate><label>Connect ${esc(k.name)} to a tutor<input maxlength="8" placeholder="Tutor code, like K7M2QP" autocomplete="off"></label><button class="btn">Connect</button><p class="acctMsg"></p></form>`}</footer></article>`}).join("")}</div>`}

  // ---------- student table + detail (tutor and admin) ----------
  function studentTable(list,{showTutor=false,showParent=true}={}){if(!list.length)return `<p class="tag">No students here yet.</p>`;
    return `<div class="ptable scroll"><table class="stack"><thead><tr><th>Student</th>${showParent?"<th>Parent</th>":""}${showTutor?"<th>Tutor</th>":""}<th>Status</th><th>Stars</th><th>Words marked</th><th>Games this week</th><th>8-week trend</th><th>Last active</th><th></th></tr></thead><tbody>${list.map(s=>`<tr data-kid="${esc(s.k.id)}" tabindex="0"><td><span class="pwho">${(HEROES[s.k.avatar]||HEROES.kyle).svg}<b>${esc(s.k.name)}</b></span></td>${showParent?`<td data-l="Parent">${esc(pname(cache.people[s.k.owner]))}</td>`:""}${showTutor?`<td data-l="Tutor">${s.k.tutor_id?esc(pname(cache.people[s.k.tutor_id])):`<span class="tag">None yet</span>`}</td>`:""}<td>${statusPill(s.status)}</td><td data-l="Stars">★ ${s.starsTotal}</td><td data-l="Words marked">${s.words}</td><td data-l="This week">${s.last7} ${s.last7!==s.prev7?`<span class="ptrend ${s.last7>s.prev7?"up":"down"}">${s.last7>s.prev7?"▲":"▼"}</span>`:""}</td><td class="pspk">${spark(s.weeks)}</td><td data-l="Last active">${esc(ago(s.lastActive))}</td><td><button class="linkbtn" data-msgparent="${esc(s.k.id)}" aria-label="Message ${esc(s.k.name)}'s parent">Message</button></td></tr>`).join("")}</tbody></table></div>`}
  function detail(id){const s=cache.byId[id];if(!s)return;const k=s.k,par=cache.people[k.owner],tut=cache.people[k.tutor_id];
    const games=ALLG().filter(g=>g.id!=="quest");
    const tutors=Object.values(cache.people).filter(p=>p.role==="tutor");
    const box=modal(`<div class="pdetail"><header class="pcardhead"><span class="pavatar">${(HEROES[(k.prog&&k.prog.hero)||k.avatar]||HEROES.kyle).svg}</span><div><h2>${esc(k.name)}</h2><p class="tag">Parent: ${esc(pname(par))}${par&&par.email&&view==="admin"?` (${esc(par.email)})`:""} · Tutor: ${tut?esc(pname(tut)):"none"}</p></div>${statusPill(s.status)}</header>
      <div class="pkpis">${kpi("Stars",`★ ${s.starsTotal}`,`${s.mastered} games at 3 stars`)}${kpi("Words marked",s.words,s.here<4?esc(LANDS[s.here].name):"At the castle")}${kpi("Games this week",s.last7,trend(s.last7,s.prev7))}${kpi("Days played",s.activeDays30,"last 30 days")}${kpi("Average stars",s.avgStars==null?"–":s.avgStars.toFixed(1),"per game, last 30 days")}${kpi("Words practiced",s.practiced30,"last 30 days")}</div>
      <h3>Quest progress</h3>${landBars(s)}
      <h3>Games each week</h3><div class="pweek">${spark(s.weeks,300,50)}<small>8 weeks ago → this week</small></div>
      <h3>Strengths by area</h3>${s.groupAvg.length?`<div class="pgroups">${s.groupAvg.map(([g,a,n])=>`<div><span>${esc(g)}</span><i><b style="width:${a/3*100}%"></b></i><em>${a.toFixed(1)}★ · ${n} games</em></div>`).join("")}</div>`:`<p class="tag">No games in the last 30 days.</p>`}
      <h3>Best stars in every game</h3><div class="pgamegrid">${games.map(g=>{const n=(k.stars||{})[g.id]||0;return `<div class="${n?"":"none"}" title="${esc(g.name)}">${icon(g.id)}<span>${esc(gname(g.id))}</span><b>${n?"★".repeat(n):"not yet"}</b></div>`}).join("")}</div>
      <h3>Recent games</h3>${s.plays.length?`<ul class="precent">${s.plays.slice(0,12).map(p=>`<li><span>${esc(gname(p.game))}</span><b>${"★".repeat(p.stars)}${"☆".repeat(3-p.stars)}</b><time>${esc(ago(p.played_at))}</time></li>`).join("")}</ul>`:`<p class="tag">No games recorded yet.</p>`}
      ${view==="admin"?`<h3>Tutor</h3><div class="prow"><select id="pAssign"><option value="">No tutor</option>${tutors.map(t=>`<option value="${esc(t.id)}" ${t.id===k.tutor_id?"selected":""}>${esc(pname(t))}</option>`).join("")}</select><button class="btn ghost" id="pAssignGo">Save tutor</button></div>`:""}
      <div class="pbtns">${view!=="parent"?`<button class="btn" id="pDMsg">Message ${esc(k.name)}'s family</button>`:""}<button class="btn ghost" id="pDClose">Close</button></div></div>`);
    box.classList.add("wide");box.querySelector("#pDClose").addEventListener("click",closeModal);
    const m=box.querySelector("#pDMsg");if(m)m.addEventListener("click",()=>msgParent(s));
    const a=box.querySelector("#pAssignGo");if(a)a.addEventListener("click",async()=>{const v=box.querySelector("#pAssign").value||null;const {error}=await sb().rpc("admin_assign_tutor",{kid:k.id,tutor:v});if(error){toast(error.message);return}closeModal();toast("Tutor saved.");render(true)})}

  // ---------- tutor ----------
  function tutorMain(){const list=cache.stats,me2=cache.people[me.id]||me,code=me2.tutor_code||me.tutor_code;
    const active=list.filter(s=>s.last7>0).length,att=list.filter(s=>s.status==="attention");
    later(b=>{const c=b.querySelector("#pAll");if(c)c.addEventListener("click",()=>{const fam=[...new Set(list.map(s=>s.k.owner))].map(id=>({id,name:pname(cache.people[id])}));compose(fam,{title:"Message all my families"})});
      const ivf=b.querySelector("#pInvFam");if(ivf)ivf.addEventListener("click",()=>inviteForm({tutorMode:true}));
      const cp=b.querySelector("#pCopy");if(cp)cp.addEventListener("click",()=>{navigator.clipboard&&navigator.clipboard.writeText(code).then(()=>toast("Code copied."),()=>{})})});
    return `<section class="pcode"><div><h2>Your tutor code</h2><p class="tag">Families type this code on their Progress reports page to connect a child to you.</p></div><div class="pcodebox"><b>${esc(code||"–")}</b><button class="btn ghost" id="pCopy">Copy</button><button class="btn ghost" id="pInvFam">Invite a family</button></div></section>
      <div class="pkpis big">${kpi("Students",list.length)}${kpi("Active this week",`${active}`,list.length?`${Math.round(active/list.length*100)}% of students`:"")}${kpi("Games this week",list.reduce((a,s)=>a+s.last7,0),trend(list.reduce((a,s)=>a+s.last7,0),list.reduce((a,s)=>a+s.prev7,0)))}${kpi("Words marked",list.reduce((a,s)=>a+s.words,0),"all students")}${kpi("Need attention",att.length,`no games in ${inactiveDays()}+ days`)}</div>
      ${att.length?`<section class="pnote bad"><b>Needs attention:</b> ${att.map(s=>esc(s.k.name)).join(", ")}</section>`:""}
      <div class="psecthead"><h2>My students</h2>${list.length?`<button class="btn ghost" id="pAll">Message all my families</button>`:""}</div>
      ${list.length?studentTable(list):`<p class="tag">No students yet. Share your code with families to connect their children.</p>`}`}

  // ---------- admin ----------
  function weekCounts(arr,key){const t=now();return [arr.filter(x=>t-new Date(x[key])<7*DAY).length,arr.filter(x=>{const a=t-new Date(x[key]);return a>=7*DAY&&a<14*DAY}).length]}
  function adminOverview(){const d=cache,people=Object.values(d.people),parents=people.filter(p=>p.role==="parent").length,tutors=people.filter(p=>p.role==="tutor").length;
    const [p7,pp7]=weekCounts(d.plays,"played_at"),[l7,lp7]=weekCounts(d.logins,"at"),active=d.stats.filter(s=>s.last7>0).length;
    const att=d.stats.filter(s=>s.status==="attention").sort((a,b)=>(new Date(a.lastActive||0))-(new Date(b.lastActive||0)));
    const dev={};d.logins.filter(x=>now()-new Date(x.at)<30*DAY).forEach(x=>dev[x.device||"computer"]=(dev[x.device||"computer"]||0)+1);const devT=Object.values(dev).reduce((a,b)=>a+b,0)||1;
    const top=Object.entries(d.plays.filter(p=>now()-new Date(p.played_at)<30*DAY).reduce((m,p)=>(m[p.game]=(m[p.game]||0)+1,m),{})).sort((a,b)=>b[1]-a[1]).slice(0,6),topM=top.length?top[0][1]:1;
    later(b=>b.querySelectorAll("[data-mapdays]").forEach(x=>x.addEventListener("click",()=>{mapDays=+x.dataset.mapdays;render()})));
    return `<div class="pkpis big">${kpi("Students",d.kids.length,`${active} active this week`)}${kpi("Games played",p7,trend(p7,pp7))}${kpi("Sign-ins",l7,trend(l7,lp7))}${kpi("Parents",parents)}${kpi("Tutors",tutors)}${kpi("Need attention",att.length,`no games in ${inactiveDays()}+ days`)}</div>
      <section class="ppanel"><div class="psecthead"><h2>Where people sign in</h2><div class="pseg">${[7,30,90].map(n=>`<button data-mapdays="${n}" class="${n===mapDays?"on":""}">${n} days</button>`).join("")}</div></div>${loginMap(d.logins.filter(x=>now()-new Date(x.at)<mapDays*DAY))}</section>
      <div class="pgrid2"><section class="ppanel"><h2>Games played per day</h2>${dayBars(d.plays.filter(p=>now()-new Date(p.played_at)<30*DAY),30,"played_at","games")}</section>
        <section class="ppanel"><h2>Sign-ins per day</h2>${dayBars(d.logins.filter(p=>now()-new Date(p.at)<30*DAY),30,"at","sign-ins")}</section></div>
      <div class="pgrid2"><section class="ppanel"><h2>Most played games (30 days)</h2>${top.length?`<div class="pgroups">${top.map(([g,n])=>`<div><span>${esc(gname(g))}</span><i><b style="width:${n/topM*100}%"></b></i><em>${n}</em></div>`).join("")}</div>`:`<p class="tag">No games yet.</p>`}</section>
        <section class="ppanel"><h2>Devices (30 days)</h2><div class="pgroups">${["phone","tablet","computer"].map(k=>`<div><span>${k[0].toUpperCase()+k.slice(1)}s</span><i><b style="width:${(dev[k]||0)/devT*100}%"></b></i><em>${dev[k]||0}</em></div>`).join("")}</div></section></div>
      <div class="pgrid2"><section class="ppanel"><h2>Needs attention</h2>${att.length?`<ul class="patt">${att.slice(0,10).map(s=>`<li data-kid="${esc(s.k.id)}" tabindex="0"><b>${esc(s.k.name)}</b><span>${s.k.tutor_id?esc(pname(d.people[s.k.tutor_id])):"no tutor"}</span><time>${esc(ago(s.lastActive))}</time></li>`).join("")}</ul>`:`<p class="tag">Everyone has played recently.</p>`}</section>
        <section class="ppanel"><h2>Latest activity</h2>${d.plays.length?`<ul class="precent">${d.plays.slice(0,10).map(p=>{const s=d.byId[p.kid_id];return `<li ${s?`data-kid="${esc(p.kid_id)}" tabindex="0"`:""}><span><b>${esc(s?s.k.name:"A student")}</b> · ${esc(gname(p.game))}</span><b>${"★".repeat(p.stars)}${"☆".repeat(3-p.stars)}</b><time>${esc(ago(p.played_at))}</time></li>`}).join("")}</ul>`:`<p class="tag">No games yet.</p>`}</section></div>`}
  function filtered(){const q=filters.q.trim().toLowerCase();return cache.stats.filter(s=>(!q||s.k.name.toLowerCase().includes(q)||pname(cache.people[s.k.owner]).toLowerCase().includes(q))&&(!filters.tutor||(filters.tutor==="none"?!s.k.tutor_id:s.k.tutor_id===filters.tutor))&&(!filters.status||s.status===filters.status))}
  function adminStudents(){const tutors=Object.values(cache.people).filter(p=>p.role==="tutor");
    later(b=>{const q=b.querySelector("#pfQ");q.addEventListener("input",()=>{filters.q=q.value;b.querySelector("#pStu").innerHTML=groupedStudents();wire(b.querySelector("#pStu"))});
      ["pfT","pfS"].forEach(id=>b.querySelector("#"+id).addEventListener("change",e=>{filters[id==="pfT"?"tutor":"status"]=e.target.value;b.querySelector("#pStu").innerHTML=groupedStudents();wire(b.querySelector("#pStu"))}));
      b.querySelector("#pCsv").addEventListener("click",csv)});
    return `<div class="pfilters"><label>Search<input id="pfQ" value="${esc(filters.q)}" placeholder="Student or parent name"></label>
      <label>Tutor<select id="pfT"><option value="">All tutors</option><option value="none" ${filters.tutor==="none"?"selected":""}>No tutor</option>${tutors.map(t=>`<option value="${esc(t.id)}" ${filters.tutor===t.id?"selected":""}>${esc(pname(t))}</option>`).join("")}</select></label>
      <label>Status<select id="pfS"><option value="">Any status</option>${Object.entries(STATUS).map(([k,v])=>`<option value="${k}" ${filters.status===k?"selected":""}>${v[0]}</option>`).join("")}</select></label><button class="btn ghost" id="pCsv">Download CSV</button></div>
      <div id="pStu">${groupedStudents()}</div>`}
  function groupedStudents(){const list=filtered(),groups={};list.forEach(s=>{const k=s.k.tutor_id||"none";(groups[k]=groups[k]||[]).push(s)});
    const keys=Object.keys(groups).sort((a,b)=>a==="none"?1:b==="none"?-1:pname(cache.people[a]).localeCompare(pname(cache.people[b])));
    if(!keys.length)return `<p class="tag">No students match.</p>`;
    return keys.map(k=>`<section class="ppanel"><h2>${k==="none"?"No tutor yet":esc(pname(cache.people[k]))} <small>${groups[k].length} student${groups[k].length===1?"":"s"}</small></h2>${studentTable(groups[k],{showTutor:true})}</section>`).join("")}
  function csv(){const rows=[["Student","Parent","Parent email","Tutor","Status","Stars","Games tried","Games at 3 stars","Words marked","Current land","Games this week","Games last week","Days played (30d)","Average stars (30d)","Last active"]];
    filtered().forEach(s=>{const p=cache.people[s.k.owner],t=cache.people[s.k.tutor_id];rows.push([s.k.name,pname(p),p&&p.email||"",t?pname(t):"",STATUS[s.status][0],s.starsTotal,s.tried,s.mastered,s.words,s.here<4?LANDS[s.here].name:"Castle",s.last7,s.prev7,s.activeDays30,s.avgStars==null?"":s.avgStars.toFixed(2),s.lastActive||""])});
    const text=rows.map(r=>r.map(v=>{v=String(v);if(/^[=+\-@]/.test(v))v="'"+v;return /[",\n]/.test(v)?`"${v.replace(/"/g,'""')}"`:v}).join(",")).join("\n");
    const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([text],{type:"text/csv"}));a.download=`magic-of-reading-students-${dayKey(now())}.csv`;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500)}
  function adminTutors(){const tutors=Object.values(cache.people).filter(p=>p.role==="tutor");
    const rows=tutors.map(t=>{const st=cache.stats.filter(s=>s.k.tutor_id===t.id),n=st.length,active=st.filter(s=>s.last7>0).length,g7=st.reduce((a,s)=>a+s.last7,0),gp=st.reduce((a,s)=>a+s.prev7,0),words=st.reduce((a,s)=>a+s.words,0),att=st.filter(s=>s.status==="attention").length;
      const pl=st.flatMap(s=>s.plays.filter(p=>now()-new Date(p.played_at)<30*DAY)),avg=pl.length?pl.reduce((a,p)=>a+p.stars,0)/pl.length:null;
      const weeks=[...Array(8)].map((_,i)=>st.reduce((a,s)=>a+s.weeks[i],0));
      const score=n?Math.round((active/n)*50+Math.min(1,g7/(n*4))*30+(avg||0)/3*20):0;
      return {t,n,active,g7,gp,words,att,avg,weeks,score,st}}).sort((a,b)=>b.score-a.score);
    later(b=>{b.querySelectorAll("[data-msgtutor]").forEach(x=>x.addEventListener("click",e=>{e.stopPropagation();const t=cache.people[x.dataset.msgtutor];compose([{id:t.id,name:pname(t)}],{title:`Message ${pname(t)}`})}));
      b.querySelectorAll("[data-msgfams]").forEach(x=>x.addEventListener("click",e=>{e.stopPropagation();const r=rows.find(r=>r.t.id===x.dataset.msgfams);compose([...new Set(r.st.map(s=>s.k.owner))].map(id=>({id,name:pname(cache.people[id])})),{title:`Message ${pname(r.t)}'s families`})}));
      b.querySelectorAll("[data-tut]").forEach(x=>x.addEventListener("click",e=>{if(e.target.closest("button"))return;const d=b.querySelector(`#tut-${x.dataset.tut}`);d.hidden=!d.hidden;x.classList.toggle("open",!d.hidden)}));
      const all=b.querySelector("#pAllTut");if(all)all.addEventListener("click",()=>compose(tutors.map(t=>({id:t.id,name:pname(t)})),{title:"Message all tutors"}))});
    if(!tutors.length)return `<div class="pempty"><h2>No tutors yet</h2><p class="tag">Make someone a tutor on the People &amp; roles tab. They get a code that families use to connect their children.</p></div>`;
    return `<div class="psecthead"><p class="tag">Ranked by engagement score: share of students active this week (50%), games per student this week (30%) and average stars (20%). Tap a tutor to see their students.</p><button class="btn ghost" id="pAllTut">Message all tutors</button></div>
      ${rows.map(r=>`<section class="ppanel ptut" data-tut="${esc(r.t.id)}"><div class="ptuthead"><div class="pscore" style="--p:${r.score}"><b>${r.score}</b><small>score</small></div><div><h2>${esc(pname(r.t))}</h2><p class="tag">${esc(r.t.email||"")} · code ${esc(r.t.tutor_code||"–")} · last seen ${esc(ago(r.t.last_seen_at))}</p></div><div class="pbtnsrow"><button class="btn ghost" data-msgtutor="${esc(r.t.id)}">Message tutor</button>${r.n?`<button class="btn ghost" data-msgfams="${esc(r.t.id)}">Message their families</button>`:""}</div></div>
        <div class="pkpis">${kpi("Students",r.n)}${kpi("Active this week",r.n?`${Math.round(r.active/r.n*100)}%`:"–",`${r.active} of ${r.n}`)}${kpi("Games this week",r.g7,trend(r.g7,r.gp))}${kpi("Average stars",r.avg==null?"–":r.avg.toFixed(1),"last 30 days")}${kpi("Words marked",r.words)}${kpi("Need attention",r.att)}<div class="pkpi"><span>8-week games</span>${spark(r.weeks,120,34)}</div></div>
        <div id="tut-${esc(r.t.id)}" hidden>${studentTable(r.st)}</div></section>`).join("")}`}
  function adminPeople(){const people=Object.values(cache.people).sort((a,b)=>({admin:0,tutor:1,parent:2}[a.role]-{admin:0,tutor:1,parent:2}[b.role])||pname(a).localeCompare(pname(b)));
    const kidsOf=id=>cache.kids.filter(k=>k.owner===id).length,studentsOf=id=>cache.kids.filter(k=>k.tutor_id===id).length;
    later(b=>{b.querySelectorAll("[data-role]").forEach(sel=>sel.addEventListener("change",async()=>{const p=cache.people[sel.dataset.role],r=sel.value;
        if(r===p.role)return;let ok=true;try{ok=confirm(`Make ${pname(p)} ${r==="admin"?"an admin":"a "+r}?`)}catch(e){}if(!ok){sel.value=p.role;return}
        const {error}=await sb().rpc("admin_set_role",{person:p.id,new_role:r});if(error){toast(error.message);sel.value=p.role;return}toast(`${pname(p)} is now ${r==="admin"?"an admin":"a "+r}.`);render(true)}));
      const q=b.querySelector("#ppQ");q.addEventListener("input",()=>{const v=q.value.toLowerCase();b.querySelectorAll("tbody tr").forEach(tr=>tr.hidden=!tr.dataset.s.includes(v))});
      b.querySelectorAll("[data-name]").forEach(x=>x.addEventListener("click",async()=>{const p=cache.people[x.dataset.name];const box=modal(`<h2>Display name</h2><p class="tag">Shown to families and tutors in messages and reports.</p><label class="pfield">Name<input id="pnIn" maxlength="60" value="${esc(p.display_name||"")}"></label><div class="pbtns"><button class="btn" id="pnGo">Save</button><button class="btn ghost" id="pnX">Cancel</button></div>`);
        box.querySelector("#pnX").addEventListener("click",closeModal);box.querySelector("#pnGo").addEventListener("click",async()=>{const v=box.querySelector("#pnIn").value.trim();const {error}=await sb().from("profiles").update({display_name:v||null}).eq("id",p.id);if(error){toast(error.message);return}closeModal();render(true)})}))});
    return invitesPanel()+`<div class="pfilters"><label>Search<input id="ppQ" placeholder="Name or email"></label><p class="tag">Everyone signs up as a parent. Change a role here. A new tutor gets a code to share with families.</p></div>
      <div class="ptable scroll"><table class="stack"><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Children</th><th>Students</th><th>Tutor code</th><th>Joined</th><th>Last seen</th></tr></thead><tbody>${people.map(p=>`<tr data-s="${esc((pname(p)+" "+(p.email||"")).toLowerCase())}"><td><button class="linkbtn" data-name="${esc(p.id)}">${esc(pname(p))}</button></td><td>${esc(p.email||"")}</td><td><select data-role="${esc(p.id)}" ${p.id===me.id?"disabled title=\"You can't change your own role\"":""}>${["parent","tutor","admin"].map(r=>`<option value="${r}" ${p.role===r?"selected":""}>${roleName(r)}</option>`).join("")}</select></td><td>${kidsOf(p.id)}</td><td>${p.role==="tutor"?studentsOf(p.id):""}</td><td>${esc(p.tutor_code||"")}</td><td>${esc(p.created_at?new Date(p.created_at).toLocaleDateString():"")}</td><td>${esc(ago(p.last_seen_at))}</td></tr>`).join("")}</tbody></table></div>`}
  function messagesTab(){
    const people=Object.values(cache.people),isAdmin=view==="admin";
    const parents=isAdmin?people.filter(p=>p.role==="parent"):[...new Set(cache.kids.map(k=>k.owner))].map(id=>cache.people[id]).filter(Boolean);
    const tutors=isAdmin?people.filter(p=>p.role==="tutor"):[];
    later(async b=>{const go=b.querySelector("#pmGo");if(go)go.addEventListener("click",()=>{const v=b.querySelector("#pmTo").value;let rec=[],title="New message";
        if(v==="allp"){rec=parents;title=isAdmin?"Message all parents":"Message all my families"}else if(v==="allt"){rec=tutors;title="Message all tutors"}else if(v.startsWith("fam:")){const tid=v.slice(4);rec=[...new Set(cache.kids.filter(k=>k.tutor_id===tid).map(k=>k.owner))].map(id=>cache.people[id]).filter(Boolean);title=`Message ${pname(cache.people[tid])}'s families`}else if(v){rec=[cache.people[v]]}
        if(!v){toast("Choose who to send to.");return}compose(rec.map(p=>({id:p.id,name:pname(p)})),{title})});
      const list=b.querySelector("#pmSent");if(!cache.sent){const {data}=await sb().from("messages").select("*").eq("from_user",me.id).order("created_at",{ascending:false}).limit(60);cache.sent=data||[]}
      list.innerHTML=cache.sent.length?`<ul class="psent">${cache.sent.map(m=>`<li><header><b>To ${esc(pname(cache.people[m.to_user]))}</b>${m.kid_id&&cache.byId[m.kid_id]?`<span class="pabout">about ${esc(cache.byId[m.kid_id].k.name)}</span>`:""}<time>${esc(ago(m.created_at))}</time><span class="pread ${m.read_at?"yes":""}">${m.read_at?"Read":"Not read yet"}</span></header><p>${esc(m.body)}</p></li>`).join("")}</ul>`:`<p class="tag">You haven't sent any messages yet.</p>`});
    if(view==="parent")return `<section class="ppanel"><h2>Your messages</h2><p class="tag">Messages from your child's tutor and the Magic of Reading team appear here and when you sign in.</p><button class="btn" id="pmIn">Open inbox</button></section>`+(later(b=>b.querySelector("#pmIn").addEventListener("click",()=>inbox(true))),"");
    return `<section class="ppanel"><h2>Send a message</h2><p class="tag">${isAdmin?"Parents and tutors":"Families"} see it the next time they sign in.</p><div class="prow"><select id="pmTo"><option value="">Choose who to send to…</option>
      <option value="allp">${isAdmin?`All parents (${parents.length})`:`All my families (${parents.length})`}</option>${isAdmin?`<option value="allt">All tutors (${tutors.length})</option><optgroup label="A tutor's families">${tutors.map(t=>`<option value="fam:${esc(t.id)}">${esc(pname(t))}'s families</option>`).join("")}</optgroup><optgroup label="Tutors">${tutors.map(t=>`<option value="${esc(t.id)}">${esc(pname(t))}</option>`).join("")}</optgroup>`:""}
      <optgroup label="Parents">${parents.map(p=>`<option value="${esc(p.id)}">${esc(pname(p))}</option>`).join("")}</optgroup></select><button class="btn" id="pmGo">Write message</button></div></section>
      <section class="ppanel"><h2>Sent</h2><div id="pmSent"><p class="tag">Loading…</p></div></section>`}
  function adminSettings(){const games=ALLG().filter(g=>g.id!=="quest"),fg=setting("focus_games",[]).length?setting("focus_games",[]):FOCUS;
    const people=Object.values(cache.people);
    later(b=>{b.querySelector("#psSave").addEventListener("click",async e=>{const out=b.querySelector("#psMsg");
      const url=b.querySelector("#psUrl").value.trim();if(url&&!/^https:\/\/\S+$/.test(url)){out.textContent="The website address must start with https://";return}
      const focus=[...b.querySelectorAll("[name=psFocus]:checked")].map(x=>x.value);if(focus.length<1||focus.length>8){out.textContent="Pick between 1 and 8 focus games.";return}
      const vals={website_url:url,announcement:b.querySelector("#psAnn").value.trim().slice(0,300),default_level:b.querySelector("#psLv").value,focus_games:focus,stars_to_mark:+b.querySelector("#psMark").value,inactive_days:Math.max(3,Math.min(60,+b.querySelector("#psIdle").value||14))};
      e.target.disabled=true;out.textContent="Saving…";
      const {error}=await sb().from("app_settings").upsert(Object.entries(vals).map(([key,value])=>({key,value,updated_at:new Date().toISOString(),updated_by:me.id})));
      e.target.disabled=false;if(error){out.textContent="Could not save: "+error.message;return}settings=Object.assign(settings,vals);applySettings();out.textContent="Saved. Everyone gets these settings the next time they open the app.";cache.stats=cache.kids.map(k=>kidStats(k,cache.stats.find(s=>s.k.id===k.id).plays))})});
    return `<div class="pgrid2"><section class="ppanel"><h2>App settings</h2>
      <label class="pfield">Website button address<input id="psUrl" value="${esc(setting("website_url",""))}" placeholder="https://"></label>
      <label class="pfield">Announcement on the home screen<textarea id="psAnn" rows="3" maxlength="300" placeholder="Leave empty for none">${esc(setting("announcement",""))}</textarea></label>
      <label class="pfield">Starting word list on a new device<select id="psLv">${[["pp","Pre-Primer (starter)"],["pr","Primer (kindergarten)"],["g1","First Grade"],["g2","Second Grade"]].map(([v,n])=>`<option value="${v}" ${setting("default_level","pp")===v?"selected":""}>${n}</option>`).join("")}</select></label>
      <label class="pfield">Stars needed to mark words on the quest trail<select id="psMark">${[2,3].map(n=>`<option value="${n}" ${+setting("stars_to_mark",2)===n?"selected":""}>${n} stars</option>`).join("")}</select></label>
      <label class="pfield">A student "needs attention" after this many days without a game<input id="psIdle" type="number" min="3" max="60" value="${inactiveDays()}"></label>
      <fieldset class="pfield"><legend>Focus set games (shown when "Focus set" is on)</legend><div class="pfocus">${games.map(g=>`<label><input type="checkbox" name="psFocus" value="${g.id}" ${fg.includes(g.id)?"checked":""}>${esc(gname(g.id))}</label>`).join("")}</div></fieldset>
      <div class="pbtns"><button class="btn" id="psSave">Save settings</button></div><p class="acctMsg" id="psMsg"></p></section>
      <section class="ppanel"><h2>System</h2><dl class="pdl">
        <dt>Accounts</dt><dd>${people.filter(p=>p.role==="admin").length} admins · ${people.filter(p=>p.role==="tutor").length} tutors · ${people.filter(p=>p.role==="parent").length} parents</dd>
        <dt>Students</dt><dd>${cache.kids.length}</dd>
        <dt>Games recorded</dt><dd>${cache.plays.length} in the last 90 days</dd>
        <dt>Sign-ins recorded</dt><dd>${cache.logins.length} in the last 90 days</dd>
        <dt>Database</dt><dd>Supabase (${esc((SUPABASE_URL||"").replace("https://",""))})</dd>
        <dt>Hosting</dt><dd>${esc(location.host)}</dd>
        <dt>Location data</dt><dd>Only each device's time zone is stored. No IP addresses or GPS.</dd>
        <dt>Children's data</dt><dd>A nickname, a hero and game progress. Parents can delete a child at any time.</dd>
        <dt>Email sign-in</dt><dd>Managed in Supabase under Authentication. Set up your own email sender (SMTP) before launch.</dd></dl></section></div>`}

  // ---------- invites ----------
  const inviteLink=code=>`${location.origin}${location.pathname}?invite=${encodeURIComponent(code)}`;
  function inviteMail(inv){const role=inv.role==="admin"?"an admin":inv.role==="tutor"?"a tutor":"a parent";
    const sub="You're invited to Magic of Reading",body=`Hi${inv.name?" "+inv.name:""},\n\nYou're invited to join Magic of Reading as ${role}${inv.role==="parent"&&view==="tutor"?`. I'm your child's tutor, and this link connects your children to me so I can follow their progress`:""}.\n\nCreate your account with this link:\n${inviteLink(inv.code)}\n\nThe link works for 30 days.`;
    return `mailto:${encodeURIComponent(inv.email||"")}?subject=${encodeURIComponent(sub)}&body=${encodeURIComponent(body)}`}
  function inviteForm({tutorMode=false}={}){
    const box=modal(`<h2>${tutorMode?"Invite a family":"Invite someone"}</h2><p class="tag">${tutorMode?"They create an account with your link, and the children they add are connected to you.":"They create an account with the link and get the role you choose. Nothing is sent until you copy or email the link."}</p>
      <label class="pfield">Name <small>(optional)</small><input id="ivName" maxlength="60" autocomplete="off"></label>
      <label class="pfield">Email <small>(optional: only this address can use the invite)</small><input id="ivEmail" type="email" maxlength="200" autocomplete="off"></label>
      ${tutorMode?"":`<label class="pfield">Role<select id="ivRole"><option value="parent">Parent</option><option value="tutor" selected>Tutor</option><option value="admin">Admin</option></select></label>`}
      <p class="acctMsg" id="ivMsg"></p><div class="pbtns"><button class="btn" id="ivGo">Create invite link</button><button class="btn ghost" id="ivX">Cancel</button></div>`);
    box.querySelector("#ivX").addEventListener("click",closeModal);setTimeout(()=>box.querySelector("#ivName").focus(),50);
    box.querySelector("#ivGo").addEventListener("click",async e=>{const email=box.querySelector("#ivEmail").value.trim(),name=box.querySelector("#ivName").value.trim(),out=box.querySelector("#ivMsg");
      if(email&&!/^\S+@\S+\.\S+$/.test(email)){out.textContent="Check the email address.";return}
      const row={role:tutorMode?"parent":box.querySelector("#ivRole").value,email:email||null,name:name||null};if(tutorMode)row.tutor_id=me.id;
      e.target.disabled=true;out.textContent="Creating…";
      const {data,error}=await sb().from("invites").insert(row).select().single();
      if(error){e.target.disabled=false;out.textContent=/invites/.test(error.message)?"Invites need the database update. Run supabase/invites.sql in Supabase first.":"Could not create the invite: "+error.message;return}
      if(cache&&cache.invites)cache.invites.unshift(data);showInvite(data)})}
  function showInvite(inv){const link=inviteLink(inv.code);
    const box=modal(`<h2>Invite ready</h2><p class="tag">Send this link to ${esc(inv.name||inv.email||"them")}. It works once, for 30 days${inv.email?`, and only for ${esc(inv.email)}`:""}.</p>
      <div class="pvlink"><input id="ivLink" readonly value="${esc(link)}"><button class="btn" id="ivCopy">Copy link</button></div>
      <div class="pbtns"><a class="btn ghost" id="ivMail" href="${esc(inviteMail(inv))}">Email it from my email app</a><button class="btn ghost" id="ivDone">Done</button></div>`);
    box.querySelector("#ivLink").addEventListener("focus",e=>e.target.select());
    box.querySelector("#ivCopy").addEventListener("click",()=>{const i=box.querySelector("#ivLink");i.select();(navigator.clipboard?navigator.clipboard.writeText(link):Promise.reject()).then(()=>toast("Link copied."),()=>{try{document.execCommand("copy");toast("Link copied.")}catch(e){}})});
    box.querySelector("#ivDone").addEventListener("click",()=>{closeModal();if(tab==="people"||tab==="main")render()})}
  function invitesPanel(){const list=cache.invites||[];if(cache.invites===null)return `<section class="ppanel"><h2>Invites</h2><p class="tag">Invites need the database update: run <b>supabase/invites.sql</b> in the Supabase SQL Editor.</p></section>`;
    later(b=>{b.querySelector("#pInvite").addEventListener("click",()=>inviteForm());
      b.querySelectorAll("[data-ivcopy]").forEach(x=>x.addEventListener("click",()=>showInvite(list.find(i=>i.code===x.dataset.ivcopy))));
      b.querySelectorAll("[data-ivdel]").forEach(x=>x.addEventListener("click",async()=>{if(!x.classList.contains("armed")){x.classList.add("armed");x.textContent="Tap again to cancel";return}
        const {error}=await sb().from("invites").delete().eq("code",x.dataset.ivdel);if(error){toast(error.message);return}cache.invites=list.filter(i=>i.code!==x.dataset.ivdel);render()}))});
    const st=i=>i.used_by?`<span class="pstatus good">Joined${cache.people[i.used_by]?" as "+esc(pname(cache.people[i.used_by])):""}</span>`:new Date(i.expires_at)<new Date()?`<span class="pstatus bad">Expired</span>`:`<span class="pstatus warn">Waiting</span>`;
    return `<section class="ppanel"><div class="psecthead"><div><h2>Invites</h2><p class="tag">Invite tutors, parents or other admins. They get the role when they sign up with the link.</p></div><button class="btn" id="pInvite">+ Invite someone</button></div>
      ${list.length?`<div class="ptable scroll"><table class="stack"><thead><tr><th>Invited</th><th>Role</th><th>From</th><th>Status</th><th>Sent</th><th></th></tr></thead><tbody>${list.slice(0,60).map(i=>`<tr><td><b>${esc(i.name||i.email||"Anyone with the link")}</b>${i.name&&i.email?`<br><small class="tag">${esc(i.email)}</small>`:""}</td><td>${esc(roleName(i.role))}${i.tutor_id&&cache.people[i.tutor_id]?` <small class="tag">for ${esc(pname(cache.people[i.tutor_id]))}</small>`:""}</td><td>${esc(pname(cache.people[i.created_by]))}</td><td>${st(i)}</td><td data-l="Sent">${esc(ago(i.created_at))}</td><td>${!i.used_by&&new Date(i.expires_at)>new Date()?`<button class="linkbtn" data-ivcopy="${esc(i.code)}">Link</button> <button class="linkbtn" data-ivdel="${esc(i.code)}">Cancel</button>`:""}</td></tr>`).join("")}</tbody></table></div>`:`<p class="tag">No invites yet.</p>`}</section>`}

  // ---------- device preview: the real app inside a phone or tablet frame ----------
  const DEVICES=[["iphone","iPhone 15",393,852,"phone"],["iphonese","iPhone SE",375,667,"phonehome"],["android","Android phone",412,915,"phone"],["ipadmini","iPad mini",744,1133,"tablet"],["ipad","iPad",820,1180,"tablet"],["ipadpro","iPad Pro 13\"",1032,1376,"tablet"]];
  const PSCREENS=[["landing","Home screen"],["app","Games"],["journey","Quest map"],["certs","Certifications"]];
  let pv={dev:"iphone",land:false,screen:"landing",game:"",lv:"pp"},pvResize=null;
  function adminPreview(){
    const games=ALLG().filter(g=>RUN[g.id]);
    later(b=>{const frame=b.querySelector("#pvFrame"),wrap=b.querySelector("#pvWrap"),dev=b.querySelector("#pvDevice");
      const size=()=>{const d=DEVICES.find(x=>x[0]===pv.dev);return pv.land?[d[3],d[2]]:[d[2],d[3]]};
      const url=()=>{const place=JSON.stringify({s:pv.game?"app":pv.screen,g:pv.game||null,lv:pv.lv,t:Date.now()});return `${location.pathname}?preview=1&place=${encodeURIComponent(place)}`};
      const fit=()=>{const [w,h]=size(),pad=dev.classList.contains("tablet")?52:30,avail=wrap.clientWidth-8,availH=Math.max(420,innerHeight-150);
        const k=Math.min(1,avail/(w+pad),availH/(h+pad));dev.style.transform=`scale(${k})`;wrap.style.height=((h+pad)*k+8)+"px";b.querySelector("#pvScale").textContent=k<1?`shown at ${Math.round(k*100)}%`:"actual size"};
      const paint=()=>{const d=DEVICES.find(x=>x[0]===pv.dev),[w,h]=size();
        dev.className=`pvdevice ${d[4]==="tablet"?"tablet":"phone"} ${d[4]==="phonehome"?"homebtn":""} ${pv.land?"land":""}`;
        const ins=d[4]==="phone"?(d[0]==="android"?[24,0,24,0]:pv.land?[0,47,21,47]:[47,0,34,0]):d[4]==="phonehome"?(pv.land?[0,0,0,0]:[20,0,0,0]):[24,0,20,0];
        const scr=b.querySelector(".pvscreen");scr.style.padding=ins.map(v=>v+"px").join(" ");scr.style.width=w+"px";scr.style.height=h+"px";scr.querySelector(".pvstatus").hidden=!ins[0];
        frame.style.width=(w-ins[1]-ins[3])+"px";frame.style.height=(h-ins[0]-ins[2])+"px";
        b.querySelector("#pvSize").textContent=`${d[1]} · ${w} × ${h}`;b.querySelectorAll("[data-dev]").forEach(x=>x.classList.toggle("on",x.dataset.dev===pv.dev));fit()};
      const load=()=>{frame.src=url()};
      b.querySelectorAll("[data-dev]").forEach(x=>x.addEventListener("click",()=>{pv.dev=x.dataset.dev;paint()}));
      b.querySelector("#pvRot").addEventListener("click",()=>{pv.land=!pv.land;paint()});
      b.querySelector("#pvScreen").addEventListener("change",e=>{pv.screen=e.target.value;pv.game="";b.querySelector("#pvGame").value="";load()});
      b.querySelector("#pvGame").addEventListener("change",e=>{pv.game=e.target.value;load()});
      b.querySelector("#pvLv").addEventListener("change",e=>{pv.lv=e.target.value;load()});
      b.querySelector("#pvReload").addEventListener("click",load);
      b.querySelector("#pvNew").addEventListener("click",()=>window.open(url(),"_blank","noopener"));
      if(pvResize)removeEventListener("resize",pvResize);pvResize=()=>{if(document.body.contains(dev))fit()};addEventListener("resize",pvResize);
      paint();load()});
    return `<section class="ppanel"><div class="psecthead"><div><h2>Device preview</h2><p class="tag">The live app as a child sees it on a phone or tablet. It runs as a guest with its own memory, so playing here never changes anyone's progress or your sign-in.</p></div></div>
      <div class="pvbar"><div class="pseg pvdevs">${DEVICES.map(d=>`<button data-dev="${d[0]}">${esc(d[1])}</button>`).join("")}</div>
        <button class="btn ghost" id="pvRot">⟳ Rotate</button></div>
      <div class="pfilters"><label>Start on<select id="pvScreen">${PSCREENS.map(([k,n])=>`<option value="${k}" ${pv.screen===k?"selected":""}>${n}</option>`).join("")}</select></label>
        <label>Or open a game<select id="pvGame"><option value="">No game</option>${games.map(g=>`<option value="${g.id}" ${pv.game===g.id?"selected":""}>${esc(gname(g.id))}</option>`).join("")}</select></label>
        <label>Word list<select id="pvLv">${[["pp","Pre-Primer"],["pr","Primer"],["g1","First Grade"],["g2","Second Grade"]].map(([v,n])=>`<option value="${v}" ${pv.lv===v?"selected":""}>${n}</option>`).join("")}</select></label>
        <button class="btn ghost" id="pvReload">Restart</button><button class="btn ghost" id="pvNew">Open in a new tab</button></div>
      <p class="tag"><b id="pvSize"></b> · <span id="pvScale"></span> · Sound starts muted; tap the speaker in the preview to turn it on.</p>
      <div class="pvwrap" id="pvWrap"><div class="pvdevice" id="pvDevice"><div class="pvscreen"><div class="pvstatus"><b>9:41</b><span>▂▄▆ ◔ ▮</span></div><iframe id="pvFrame" title="App preview" loading="lazy"></iframe></div></div></div></section>`}

  // ---------- the login map, in the style of the Quest for the Magic of Reading ----------
  const TZ={ "America/Los_Angeles":[34.05,-118.24],"America/Vancouver":[49.28,-123.12],"America/Tijuana":[32.5,-117.0],"America/Denver":[39.74,-104.99],"America/Boise":[43.62,-116.2],"America/Phoenix":[33.45,-112.07],"America/Edmonton":[53.55,-113.49],
    "America/Chicago":[41.88,-87.63],"America/Winnipeg":[49.9,-97.14],"America/Mexico_City":[19.43,-99.13],"America/Indiana/Knox":[41.3,-86.6],"America/Menominee":[45.1,-87.6],"America/North_Dakota/Center":[47.1,-101.3],
    "America/New_York":[40.71,-74.0],"America/Detroit":[42.33,-83.05],"America/Toronto":[43.65,-79.38],"America/Indiana/Indianapolis":[39.77,-86.16],"America/Kentucky/Louisville":[38.25,-85.76],"America/Halifax":[44.65,-63.57],"America/Puerto_Rico":[18.47,-66.1],
    "America/Anchorage":[61.22,-149.9],"America/Juneau":[58.3,-134.42],"Pacific/Honolulu":[21.31,-157.86],"America/Adak":[51.88,-176.66]};
  const US=[[-124.7,48.4],[-124,46.2],[-124.1,43],[-124.2,41.9],[-123.8,39.8],[-122.5,37.8],[-120.6,34.6],[-118.5,34],[-117.1,32.5],[-114.7,32.7],[-111.1,31.3],[-108.2,31.3],[-106.5,31.8],[-104.9,30.6],[-103,29],[-101.4,29.8],[-99.5,27.5],[-97.4,25.9],[-97.4,27.8],[-95,29.3],[-93.8,29.7],[-91,29.2],[-89.4,29],[-89.6,30.2],[-88,30.4],[-86.5,30.4],[-84.9,29.7],[-83.6,29.9],[-82.7,28],[-81.8,26.1],[-80.9,25.1],[-80.1,25.8],[-80.4,27.5],[-81.3,30],[-81,31.9],[-79,33.5],[-77.9,34],[-75.5,35.2],[-76,37],[-75.9,38],[-74.9,38.9],[-74,40.5],[-71.9,41.3],[-70,41.7],[-70.6,42.6],[-70.7,43.1],[-69,44.1],[-67,44.8],[-67.8,47.1],[-69.2,47.4],[-71.5,45],[-74.9,45],[-76.4,44.2],[-79.1,43.3],[-79,42.9],[-82.4,41.7],[-83.1,42],[-82.5,43],[-82.4,45.3],[-84.5,46.5],[-88.4,48.3],[-89.6,48],[-95.2,49],[-123,49]];
  const MX=55,MY=40,MW=890,MH=430,px=lon=>MX+(lon+125)/59*MW,py=lat=>MY+(50-lat)/26*MH;
  function loginMap(list){
    const groups={},away={};list.forEach(x=>{const z=x.tz||"Unknown";if(TZ[z])(groups[z]=groups[z]||{n:0,users:new Set()}),groups[z].n++,groups[z].users.add(x.user_id);else{(away[z]=away[z]||{n:0,users:new Set()}),away[z].n++,away[z].users.add(x.user_id)}});
    const place=z=>{const [lat,lon]=TZ[z];if(z==="America/Anchorage"||z==="America/Juneau"||z==="America/Adak")return [95+(lon+176)*2.6,500-(lat-51)*4.2];if(z==="Pacific/Honolulu")return [352,474];return [px(Math.max(-124,Math.min(-67,lon))),py(Math.max(25,Math.min(49,lat)))]};
    const label=z=>z.split("/").pop().replace(/_/g," ");
    const mx=Math.max(1,...Object.values(groups).map(g=>g.n));
    const d="M"+US.map(([lo,la])=>`${px(lo).toFixed(1)} ${py(la).toFixed(1)}`).join("L")+"Z";
    const bands=[[-125,-114.6,0],[-114.6,-101.5,1],[-101.5,-86.8,2],[-86.8,-66,3]];
    const spark=(x,y,s,dl)=>`<path class="jspark" style="animation-delay:${dl}s" transform="translate(${x} ${y}) scale(${s})" d="M0-8L2-2 8 0 2 2 0 8-2 2-8 0-2-2z" fill="#fff"/>`;
    const cloud=(x,y,s)=>`<g class="jcloud" transform="translate(${x} ${y}) scale(${s})"><circle r="14" fill="#fff"/><circle cx="16" cy="-6" r="18" fill="#fff"/><circle cx="34" r="14" fill="#fff"/><rect x="-14" width="62" height="14" rx="7" fill="#fff"/></g>`;
    const tree=(x,y,c)=>`<g transform="translate(${x} ${y}) scale(.55)"><rect x="-4" y="-6" width="8" height="18" rx="2" fill="#8b5a2b"/><circle cy="-22" r="18" fill="${c}"/><circle cx="-12" cy="-12" r="12" fill="${c}"/><circle cx="12" cy="-12" r="12" fill="${c}"/></g>`;
    const ZN=["Pacific","Mountain","Central","Eastern"];
    const placed=[];const pins=Object.entries(groups).sort((a,b)=>a[1].n-b[1].n).map(([z,g],i)=>{const [x,y]=place(z),r=9+Math.sqrt(g.n/mx)*16,hw=(label(z).length+String(g.n).length+3)*4.6+14;let ly=y-r-16;if(placed.some(p=>Math.abs(p.x-x)<p.hw+hw&&Math.abs(p.y-ly)<28)&&y+r+18<505)ly=y+r+18;placed.push({x,y:ly,hw});
      return `<g class="mpin" style="--d:${(i*.15).toFixed(2)}s" tabindex="0"><title>${esc(label(z))}: ${g.n} sign-in${g.n===1?"":"s"} by ${g.users.size} ${g.users.size===1?"person":"people"}</title><circle class="mglow" cx="${x}" cy="${y}" r="${r+8}" fill="#ffe36b" opacity=".35"/><circle cx="${x}" cy="${y}" r="${r}" fill="#ffc93c" stroke="#c98a00" stroke-width="3"/><path transform="translate(${x} ${y}) scale(${(r/15).toFixed(2)})" d="M0-9l2.700 5.800 6.300.8-4.700 4.300 1.300 6.300L0 4.300l-5.600 2.900 1.300-6.300-4.700-4.300 6.300-.8z" fill="#fff"/><g transform="translate(${x} ${ly})"><rect x="${-hw}" y="-13" width="${hw*2}" height="24" rx="12" fill="#fff"/><text y="4" text-anchor="middle" font-family="Fredoka,sans-serif" font-weight="700" font-size="14" fill="#4a2a86">${esc(label(z))} · ${g.n}</text></g></g>`}).join("");
    const total=list.length,people=new Set(list.map(x=>x.user_id)).size;
    return `<div class="pmap"><svg viewBox="0 0 1000 520" role="img" aria-label="Map of sign-ins by region">
      <defs><linearGradient id="msky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5b4bc4"/><stop offset=".6" stop-color="#9a6fd6"/><stop offset="1" stop-color="#f4b8d4"/></linearGradient>
        ${LANDS.map((l,i)=>`<linearGradient id="mland${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${l.c1}"/><stop offset="1" stop-color="${l.c2}"/></linearGradient>`).join("")}<clipPath id="mclip"><path d="${d}"/></clipPath></defs>
      <rect width="1000" height="520" fill="url(#msky)"/>
      <g opacity=".55">${["#e2473f","#f28a1c","#ffc93c","#3fae4a","#2f8fd1","#8b47c9"].map((c,i)=>`<path d="M${150+i*12} 520 A${350-i*12} ${350-i*12} 0 0 1 ${850-i*12} 520" stroke="${c}" stroke-width="12" fill="none"/>`).join("")}</g>
      ${[...Array(26)].map((_,i)=>spark((i*137+40)%1000,(i*61+20)%160,.5+(i%3)*.25,(i%7)*.4)).join("")}
      ${cloud(30,80,1)}${cloud(880,70,1.2)}${cloud(560,470,.8)}
      <path d="${d}" fill="#000" opacity=".12" transform="translate(6 9)"/>
      <g clip-path="url(#mclip)">${bands.map(([a,b,i])=>`<rect x="${px(a)}" y="0" width="${px(b)-px(a)}" height="520" fill="url(#mland${i})"/>`).join("")}
        ${bands.slice(1).map(([a])=>`<path d="M${px(a)} 0V520" stroke="#fff" stroke-width="3" stroke-dasharray="2 10" stroke-linecap="round" opacity=".8"/>`).join("")}
        ${[[-120,44],[-111,46],[-105,35],[-98,44],[-92,34],[-85,40],[-78,37],[-90,46],[-116,38],[-101,31]].map(([lo,la],i)=>tree(px(lo),py(la),["#3e9a4c","#2b8a7c","#7a5ac9","#e3a611"][Math.min(3,Math.floor((lo+125)/14.75))])).join("")}</g>
      <path d="${d}" fill="none" stroke="#fff" stroke-width="4" stroke-linejoin="round"/>
      ${bands.map(([a,b,i])=>`<g transform="translate(${(px(a)+px(b))/2} 22)"><rect x="-62" y="-14" width="124" height="26" rx="13" fill="${LANDS[i].c1}" stroke="#fff" stroke-width="2"/><text y="5" text-anchor="middle" font-family="Fredoka,sans-serif" font-weight="700" font-size="14" fill="${LANDS[i].ink}">${ZN[i]} time</text></g>`).join("")}
      <g transform="translate(60 418)"><rect width="190" height="92" rx="16" fill="#fff" opacity=".25"/><text x="10" y="84" font-family="Fredoka,sans-serif" font-size="12" font-weight="600" fill="#fff">Alaska</text></g>
      <g transform="translate(310 432)"><rect width="84" height="78" rx="16" fill="#fff" opacity=".25"/><text x="10" y="70" font-family="Fredoka,sans-serif" font-size="12" font-weight="600" fill="#fff">Hawaii</text></g>
      <g transform="translate(930 120) scale(.9)"><rect x="-40" y="-60" width="80" height="60" fill="#fdf3ff"/><rect x="-52" y="-84" width="24" height="84" fill="#fff"/><rect x="28" y="-84" width="24" height="84" fill="#fff"/><rect x="-14" y="-100" width="28" height="100" fill="#fff"/><path d="M-56-84l16-26 16 26zM24-84l16-26 16 26z" fill="#4d7fe0"/><path d="M-18-100l18-30 18 30z" fill="#e2473f"/><path d="M-10 0v-22a10 10 0 0 1 20 0V0z" fill="#8b5a2b"/></g>
      ${pins}
      ${!total?`<text x="500" y="260" text-anchor="middle" font-family="Fredoka,sans-serif" font-weight="700" font-size="22" fill="#4a2a86">No sign-ins yet in this period</text>`:""}
    </svg>
    <div class="pmapfoot"><span><b>${total}</b> sign-in${total===1?"":"s"} by <b>${people}</b> ${people===1?"person":"people"}</span>${Object.keys(away).length?`<span class="paway">Faraway lands: ${Object.entries(away).map(([z,g])=>`<b>${esc(label(z))}</b> ${g.n}`).join(" · ")}</span>`:""}<span class="tag small">Placed by each device's time zone, so a marker covers a whole region.</span></div></div>`}

  return {
    loadSettings,
    async onSignIn(profile,{interactive,resumingKid}={}){me=profile;cache=null;if(!me)return;try{await fetchUnread()}catch(e){}if(unreadList.length&&!resumingKid)inbox();if(!$("#landing").hidden)C().paintLanding()},
    unread:()=>unreadList.length,inbox,open,toast,
    reset(){me=null;unreadList=[];cache=null;view="";closeModal()}
  };
})();
