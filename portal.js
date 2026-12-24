// Magic of Reading: dashboards for parents, tutors and admins, in-app messages, and app settings.
// Loaded before the main script; it only touches the app's globals ($, ALL, LANDS, HEROES, CLOUD...) when called.
window.PORTAL=(()=>{
  let me=null,unreadList=[],settings={},view="",tab="overview",cache=null,mapDays=30,filters={q:"",tutor:"",status:""},orgFilter="";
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

  // ---------- how the admin portal looks: style and light/dark, remembered on this device ----------
  const lsGet=(k,d)=>{try{return localStorage.getItem(k)||d}catch(e){return d}},lsSet=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}};
  const LOOK={style:lsGet("mor_pstyle","play")==="pro"?"pro":"play",theme:lsGet("mor_ptheme","auto"),before:undefined,darkQ:window.matchMedia?matchMedia("(prefers-color-scheme: dark)"):null};
  // on = the admin portal is showing; anywhere else the app goes back to how it was
  function look(on){const h=document.documentElement;
    if(!on){if(LOOK.before!==undefined){delete h.dataset.pstyle;if(LOOK.before)h.dataset.theme=LOOK.before;else delete h.dataset.theme;LOOK.before=undefined}return}
    if(LOOK.before===undefined)LOOK.before=h.dataset.theme||null;
    h.dataset.theme=LOOK.theme==="light"||LOOK.theme==="dark"?LOOK.theme:LOOK.before||(LOOK.darkQ&&LOOK.darkQ.matches?"dark":"light");
    if(LOOK.style==="pro"){h.dataset.pstyle="pro";if(!document.getElementById("proFont")){const l=document.createElement("link");l.id="proFont";l.rel="stylesheet";l.href="https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible+Next:wght@400..700&display=swap";document.head.appendChild(l)}}else delete h.dataset.pstyle;
    showTab()}
  if(LOOK.darkQ&&LOOK.darkQ.addEventListener)LOOK.darkQ.addEventListener("change",()=>{if(LOOK.before!==undefined)look(true)});
  // on narrow screens the Professional tabs scroll sideways: keep the open one in view
  function showTab(){const n=document.querySelector("#dash .ptabs"),b=n&&n.querySelector(".on");if(b&&n.scrollWidth>n.clientWidth)n.scrollLeft=b.offsetLeft-(n.clientWidth-b.offsetWidth)/2}
  const lookHTML=()=>{const o=(v,n,c)=>`<option value="${v}" ${v===c?"selected":""}>${n}</option>`;
    return `<div class="plook"><label>Style <select id="pStyle">${o("play","Playful",LOOK.style)}${o("pro","Professional",LOOK.style)}</select></label><label>Colors <select id="pTheme">${o("auto","Match device",LOOK.theme)}${o("light","Light",LOOK.theme)}${o("dark","Dark",LOOK.theme)}</select></label></div>`};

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
  function modal(html,stack){if(!stack)closeAll();const w=document.createElement("div");w.className="pmodal"+(stack?" stack":"");w.innerHTML=`<div class="pmodalin" role="dialog" aria-modal="true">${html}</div>`;
    w.addEventListener("click",e=>{if(e.target===w)closeModal()});document.removeEventListener("keydown",escClose);document.addEventListener("keydown",escClose);document.body.appendChild(w);return w.firstChild}
  function escClose(e){if(e.key==="Escape")closeModal()}
  function closeModal(){const all=[...document.querySelectorAll(".pmodal")],top=all[all.length-1];if(top&&top.classList.contains("stack")&&all.length>1){top.remove();return}closeAll()}
  function closeAll(){document.querySelectorAll(".pmodal").forEach(m=>m.remove());document.removeEventListener("keydown",escClose)}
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
    // organizations, assessments, schedules and home readings (supabase/orgs.sql); null = not set up yet
    const tryAll=async f=>{try{return await all(f)}catch(e){return null}};
    const byIds=async(table,cols,order)=>{if(role==="admin")return tryAll((a,b)=>sb().from(table).select(cols).order(order,{ascending:false}).range(a,b));let out=[];
      for(let i=0;i<ids.length;i+=100){const part=ids.slice(i,i+100),r=await tryAll((a,b)=>sb().from(table).select(cols).in("kid_id",part).order(order,{ascending:false}).range(a,b));if(r===null)return null;out=out.concat(r)}return out};
    d.orgs=await tryAll((a,b)=>sb().from("orgs").select("*").order("created_at").range(a,b));d.v2=d.orgs!==null;
    if(d.v2){d.assess=await byIds("assessments","*","given_at");d.readings=await byIds("readings","*","created_at");d.tasks=await byIds("reading_tasks","*","created_at");
      d.lessons=await tryAll((a,b)=>sb().from("lessons").select("*").eq("active",true).range(a,b));
      d.sess=role==="parent"?[]:await byIds("assess_sessions","id,kid_id,status,started_at,updated_at","started_at");
      d.plans=await byIds("assess_plans","*","due_on");d.tinfo={};const ti=role==="parent"?[]:await tryAll((a,b)=>sb().from("tutor_info").select("*").range(a,b));(ti||[]).forEach(t=>d.tinfo[t.tutor_id]=t)}
    if(me.is_super&&orgFilter&&role==="admin"){const ok=x=>x.org_id===orgFilter;d.kids=d.kids.filter(ok);const ks=new Set(d.kids.map(k=>k.id));d.plays=d.plays.filter(p=>ks.has(p.kid_id));d.logins=d.logins.filter(ok);if(d.invites)d.invites=d.invites.filter(ok);
      Object.keys(d.people).forEach(id=>{if(d.people[id].org_id!==orgFilter&&id!==me.id)delete d.people[id]});["assess","readings","tasks","lessons","plans","sess"].forEach(k=>{if(d[k])d[k]=d[k].filter(x=>ks.has(x.kid_id))})}
    const desc=k=>(a,b)=>String(b[k]).localeCompare(String(a[k]));if(d.assess)d.assess.sort(desc("given_at"));if(d.readings)d.readings.sort(desc("created_at"));
    const group=(list,key="kid_id")=>{const m={};(list||[]).forEach(x=>(m[x[key]]=m[x[key]]||[]).push(x));return m};
    d.assessBy=group(d.assess);d.readBy=group(d.readings);d.taskBy=group(d.tasks);d.lessonBy=group(d.lessons);d.openBy=group((d.sess||[]).filter(x=>x.status==="open"));d.planBy=group((d.plans||[]).filter(p=>!p.done_at).sort((a,b)=>a.due_on.localeCompare(b.due_on)||(a.start_min||0)-(b.start_min||0)));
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
  function kpi(label,value,sub="",metric=""){return metric&&window.CHARTS?`<button class="pkpi pmet" data-metric="${metric}" aria-label="${esc(label)}: show progress chart"><span>${esc(label)}</span><b>${value}</b>${sub?`<small>${sub}</small>`:""}<i class="pmeti" aria-hidden="true">📈</i></button>`:`<div class="pkpi"><span>${esc(label)}</span><b>${value}</b>${sub?`<small>${sub}</small>`:""}</div>`}
  function dayBars(list,days,key,label){const t=now(),counts=[...Array(days)].map((_,i)=>dayKey(t-(days-1-i)*DAY)),m={};list.forEach(x=>{const d=dayKey(x[key]);m[d]=(m[d]||0)+1});
    const vals=counts.map(d=>m[d]||0),mx=Math.max(1,...vals);
    return `<div class="pchart"><div class="pchartbars">${vals.map((v,i)=>`<i style="height:${Math.max(2,v/mx*100)}%" title="${counts[i]}: ${v} ${label}"><span class="sr">${counts[i]}: ${v}</span></i>`).join("")}</div><div class="pchartx"><span>${days} days ago</span><span>today</span></div></div>`}

  // ---------- shell ----------
  async function open(v){if(!C()||!C().user()){C()&&C().showKids();return}
    me=C().profile()||me;if(!me){toast("Dashboards need the roles update in Supabase. Ask your admin to run supabase/roles.sql.");return}
    if(v==="admin"&&me.role!=="admin")v=me.role==="tutor"?"tutor":"parent";if(v==="tutor"&&me.role==="parent")v="parent";
    if(view!==v){cache=null;tab=v==="admin"?"overview":"main"}view=v;
    showScreen("dash");look(v==="admin");const root=$("#dash");
    const tabs=v==="admin"?[["overview","Overview"],["ask","Ask"],...(me.is_super?[["orgs","Organizations"]]:[]),["students","Students"],["assess","Assessments"],["schedule","Scheduling"],["tutors","Tutors"],["people","People & roles"],["messages","Messages"],["settings","Settings"],["preview","Device preview"]]:v==="tutor"?[["main","My students"],["assess","Assessments"],["readings","Home readings"],["schedule","My schedule"],["messages","Messages"]]:[["main","My children"],["messages","Messages"]];
    if(!tabs.some(t=>t[0]===tab))tab=tabs[0][0];
    root.innerHTML=`<header class="phead"><div class="ptitle"><div class="ring logo still" aria-hidden="true">${logoSVG()}</div><div><h1>${v==="admin"?"Admin portal":v==="tutor"?"Tutor dashboard":"Progress reports"}</h1><p class="tag">${esc(pname(me))} · ${esc(me.is_super?"MOR super admin":roleName(me.role))}<span id="pOrgName"></span></p></div></div>${v==="admin"?lookHTML():""}
      <div class="pactions"><button class="mailbtn" id="pMail"></button>${me.role!=="parent"&&v!=="parent"?`<button class="btn ghost" id="pMine">My children</button>`:""}${me.role==="admin"&&v!=="admin"?`<button class="btn ghost" id="pAdm">Admin portal</button>`:""}<button class="btn ghost" id="pGames">Play games</button><button class="btn ghost" id="pOut">Sign out</button></div></header>
      <nav class="ptabs" role="tablist">${tabs.map(([k,n])=>`<button role="tab" data-tab="${k}" class="${k===tab?"on":""}">${n}</button>`).join("")}</nav>${v==="admin"&&me.is_super?`<div class="porgbar"><label>Organization<select id="pOrgSel"><option value="">All organizations</option></select></label><span class="tag small">You see every organization as the MOR super admin.</span></div>`:""}<div id="pbody" class="pbody"><p class="tag">Loading…</p></div>`;
    root.querySelectorAll(".ptabs button").forEach(b=>b.addEventListener("click",()=>{tab=b.dataset.tab;root.querySelectorAll(".ptabs button").forEach(x=>x.classList.toggle("on",x===b));showTab();render()}));
    if(v==="admin"){$("#pStyle").addEventListener("change",e=>{LOOK.style=e.target.value;lsSet("mor_pstyle",LOOK.style);look(true)});$("#pTheme").addEventListener("change",e=>{LOOK.theme=e.target.value;lsSet("mor_ptheme",LOOK.theme);look(true)});showTab()}
    $("#pGames").addEventListener("click",()=>{C().kid()?showScreen("app"):C().showKids()});
    $("#pOut").addEventListener("click",()=>C().signOut());
    const pm=$("#pMine");if(pm)pm.addEventListener("click",()=>open("parent"));const pa=$("#pAdm");if(pa)pa.addEventListener("click",()=>open("admin"));
    $("#pMail").addEventListener("click",()=>inbox(true));paintMailBtn();
    const os=$("#pOrgSel");if(os)os.addEventListener("change",()=>{orgFilter=os.value;render(true)});
    await render(true)}
  function paintOrgs(){if(!cache)return;const os=document.getElementById("pOrgSel"),orgs=cache.orgs||[];
    if(os){os.innerHTML=`<option value="">All organizations (${orgs.length})</option>${orgs.map(o=>`<option value="${esc(o.id)}" ${o.id===orgFilter?"selected":""}>${esc(o.name)}</option>`).join("")}`;os.closest(".porgbar").hidden=!cache.v2}
    const n=document.getElementById("pOrgName"),mine=orgs.find(o=>o.id===me.org_id);if(n)n.textContent=mine&&!me.is_super?" · "+mine.name:""}
  function paintMailBtn(){const b=document.getElementById("pMail");if(!b)return;b.innerHTML=`✉ Inbox${unreadList.length?` <b>${unreadList.length}</b>`:""}`}
  async function render(reload){const body=$("#pbody");if(!body)return;
    if(!cache||reload){body.innerHTML=`<p class="tag">Loading…</p>`;try{cache=await load()}catch(e){body.innerHTML=`<p class="tag">Could not load the reports: ${esc(e.message||e)}. Check your connection, then try again.</p>`;return}}
    paintOrgs();
    const f={main:view==="tutor"?tutorMain:parentMain,overview:adminOverview,orgs:adminOrgs,students:adminStudents,assess:assessTab,schedule:view==="tutor"?tutorSchedule:adminSchedule,readings:readingsTab,tutors:adminTutors,people:adminPeople,messages:messagesTab,settings:adminSettings,preview:adminPreview,ask:askTab}[tab]||parentMain;
    const needV2=["orgs","assess","schedule","readings"].includes(tab)&&!cache.v2;
    body.innerHTML=needV2?v2Missing():f();wire(body)}
  const v2Missing=()=>`<section class="pempty"><h2>One more database update</h2><p class="tag">Organizations, assessments, scheduling and the home reader need <b>supabase/orgs.sql</b>. ${me.role==="admin"?"Run it in the Supabase SQL Editor, then reload this page.":"Ask your admin to run it."}</p></section>`;
  const wires=[];function later(fn){wires.push(fn)}
  function wire(body){body.querySelectorAll("[data-kid]").forEach(el=>{el.addEventListener("click",e=>{if(e.target.closest("button,select,input,a,textarea,audio,form,[data-metric]")&&!e.target.closest("[data-open]"))return;detail(el.dataset.kid)});el.addEventListener("keydown",e=>{if((e.key==="Enter"||e.key===" ")&&e.target===el){e.preventDefault();detail(el.dataset.kid)}})});
    wireExtras(body);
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
      return `<article class="pcard" data-mkid="${esc(k.id)}"><header data-kid="${esc(k.id)}" data-open="1" class="pcardhead"><span class="pavatar">${hero.svg}</span><div><h2>${esc(k.name)}</h2><p class="tag">Last played ${esc(ago(s.lastActive))}</p></div>${statusPill(s.status)}</header>
        <div class="pkpis">${kpi("Stars",`★ ${s.starsTotal}`,`${s.tried} games tried`,"stars")}${kpi("Words marked",s.words,s.here<4?`in ${esc(LANDS[s.here].name)}`:"reached the castle","marked")}${kpi("Games this week",s.last7,trend(s.last7,s.prev7),"games")}${kpi("Days played",s.activeDays30,"in the last 30 days","days")}</div>
        <p class="tag small ptip">Tap any number to see a chart of the progress and what it means.</p>
        <h3>Quest progress</h3>${landBars(s)}
        <h3>Games played each week</h3><div class="pweek pmet" data-metric="games">${spark(s.weeks,240,46)}<small>8 weeks ago → this week</small></div>
        ${parentExtras(s)}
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
    const box=modal(`<div class="pdetail" data-mkid="${esc(k.id)}"><header class="pcardhead"><span class="pavatar">${(HEROES[(k.prog&&k.prog.hero)||k.avatar]||HEROES.kyle).svg}</span><div><h2>${esc(k.name)}</h2><p class="tag">Parent: ${esc(pname(par))}${par&&par.email&&view==="admin"?` (${esc(par.email)})`:""} · Tutor: ${tut?esc(pname(tut)):"none"}</p></div>${statusPill(s.status)}</header>
      <div class="pkpis">${kpi("Stars",`★ ${s.starsTotal}`,`${s.mastered} games at 3 stars`,"stars")}${kpi("Words marked",s.words,s.here<4?esc(LANDS[s.here].name):"At the castle","marked")}${kpi("Games this week",s.last7,trend(s.last7,s.prev7),"games")}${kpi("Days played",s.activeDays30,"last 30 days","days")}${kpi("Average stars",s.avgStars==null?"–":s.avgStars.toFixed(1),"per game, last 30 days","stars")}${kpi("Words practiced",s.practiced30,"last 30 days","words")}</div>
      ${detailExtras(s)}
      <h3>Quest progress</h3>${landBars(s)}
      <h3>Games each week</h3><div class="pweek">${spark(s.weeks,300,50)}<small>8 weeks ago → this week</small></div>
      <h3>Strengths by area</h3>${s.groupAvg.length?`<div class="pgroups">${s.groupAvg.map(([g,a,n])=>`<div><span>${esc(g)}</span><i><b style="width:${a/3*100}%"></b></i><em>${a.toFixed(1)}★ · ${n} games</em></div>`).join("")}</div>`:`<p class="tag">No games in the last 30 days.</p>`}
      <h3>Best stars in every game</h3><div class="pgamegrid">${games.map(g=>{const n=(k.stars||{})[g.id]||0;return `<div class="${n?"":"none"}" title="${esc(g.name)}">${icon(g.id)}<span>${esc(gname(g.id))}</span><b>${n?"★".repeat(n):"not yet"}</b></div>`}).join("")}</div>
      <h3>Recent games</h3>${s.plays.length?`<ul class="precent">${s.plays.slice(0,12).map(p=>`<li><span>${esc(gname(p.game))}</span><b>${"★".repeat(p.stars)}${"☆".repeat(3-p.stars)}</b><time>${esc(ago(p.played_at))}</time></li>`).join("")}</ul>`:`<p class="tag">No games recorded yet.</p>`}
      ${view==="admin"?`<h3>Tutor</h3><div class="prow"><select id="pAssign"><option value="">No tutor</option>${tutors.map(t=>`<option value="${esc(t.id)}" ${t.id===k.tutor_id?"selected":""}>${esc(pname(t))}</option>`).join("")}</select><button class="btn ghost" id="pAssignGo">Save tutor</button></div>`:""}
      <div class="pbtns">${view!=="parent"?`<button class="btn" id="pDMsg">Message ${esc(k.name)}'s family</button>`:""}<button class="btn ghost" id="pDClose">Close</button></div></div>`);
    box.classList.add("wide");wireExtras(box);box.querySelector("#pDClose").addEventListener("click",closeModal);
    const m=box.querySelector("#pDMsg");if(m)m.addEventListener("click",()=>msgParent(s));
    const a=box.querySelector("#pAssignGo");if(a)a.addEventListener("click",async()=>{const v=box.querySelector("#pAssign").value||null;const {error}=await sb().rpc("admin_assign_tutor",{kid:k.id,tutor:v});if(error){toast(error.message);return}closeModal();toast("Tutor saved.");render(true)})}

  // ---------- tutor ----------
  function tutorMain(){const list=cache.stats,me2=cache.people[me.id]||me,code=me2.tutor_code||me.tutor_code;
    const active=list.filter(s=>s.last7>0).length,att=list.filter(s=>s.status==="attention");
    later(b=>{const c=b.querySelector("#pAll");if(c)c.addEventListener("click",()=>{const fam=[...new Set(list.map(s=>s.k.owner))].map(id=>({id,name:pname(cache.people[id])}));compose(fam,{title:"Message all my families"})});
      const ivf=b.querySelector("#pInvFam");if(ivf)ivf.addEventListener("click",()=>inviteForm({tutorMode:true}));
      const cp=b.querySelector("#pCopy");if(cp)cp.addEventListener("click",()=>{navigator.clipboard&&navigator.clipboard.writeText(code).then(()=>toast("Code copied."),()=>{})})});
    return `<section class="pcode"><div><h2>Your tutor code</h2><p class="tag">Families type this code on their Progress reports page to connect a child to you.</p></div><div class="pcodebox"><b>${esc(code||"–")}</b><button class="btn ghost" id="pCopy">Copy</button><button class="btn ghost" id="pInvFam">Invite a family</button></div></section>
      ${tutorDue(list)}<div class="pkpis big">${kpi("Students",list.length)}${kpi("Active this week",`${active}`,list.length?`${Math.round(active/list.length*100)}% of students`:"","agg_active")}${kpi("Games this week",list.reduce((a,s)=>a+s.last7,0),trend(list.reduce((a,s)=>a+s.last7,0),list.reduce((a,s)=>a+s.prev7,0)),"agg_games")}${kpi("Words marked",list.reduce((a,s)=>a+s.words,0),"all students")}${kpi("Need attention",att.length,`no games in ${inactiveDays()}+ days`)}</div>
      ${att.length?`<section class="pnote bad"><b>Needs attention:</b> ${att.map(s=>esc(s.k.name)).join(", ")}</section>`:""}
      <div class="psecthead"><h2>My students</h2>${list.length?`<button class="btn ghost" id="pAll">Message all my families</button>`:""}</div>
      ${list.length?studentTable(list):`<p class="tag">No students yet. Share your code with families to connect their children.</p>`}`}

  function tutorDue(list){if(!cache.v2||!window.ASSESS)return "";const due=list.filter(s=>assessState(s)[0]==="due"),none=list.filter(s=>["none","redo"].includes(assessState(s)[0])),fb=(cache.readings||[]).filter(r=>!r.tutor_reviewed_at).length;
    if(!due.length&&!none.length&&!fb)return "";
    later(b=>b.querySelectorAll("[data-gotab]").forEach(x=>x.addEventListener("click",()=>{tab=x.dataset.gotab;document.querySelectorAll(".ptabs button").forEach(y=>y.classList.toggle("on",y.dataset.tab===tab));render()})));
    return `<section class="pnote warn pdue">${due.length?`<p><b>Quarterly assessment due</b> for ${due.map(s=>esc(s.k.name)).join(", ")}. Record this quarter's progress so families can see it.</p>`:""}${none.length?`<p><b>Initial assessment needed</b> for ${none.map(s=>esc(s.k.name)).join(", ")}.</p>`:""}${fb?`<p><b>${fb} home reading${fb===1?"":"s"}</b> waiting for your feedback.</p>`:""}
      <div class="pbtnsrow">${due.length||none.length?`<button class="btn" data-gotab="assess">Open assessments</button>`:""}${fb?`<button class="btn ghost" data-gotab="readings">Open home readings</button>`:""}</div></section>`}
  // ---------- admin ----------
  function weekCounts(arr,key){const t=now();return [arr.filter(x=>t-new Date(x[key])<7*DAY).length,arr.filter(x=>{const a=t-new Date(x[key]);return a>=7*DAY&&a<14*DAY}).length]}
  function adminOverview(){const d=cache,people=Object.values(d.people),parents=people.filter(p=>p.role==="parent").length,tutors=people.filter(p=>p.role==="tutor").length;
    const [p7,pp7]=weekCounts(d.plays,"played_at"),[l7,lp7]=weekCounts(d.logins,"at"),active=d.stats.filter(s=>s.last7>0).length;
    const att=d.stats.filter(s=>s.status==="attention").sort((a,b)=>(new Date(a.lastActive||0))-(new Date(b.lastActive||0)));
    const dev={};d.logins.filter(x=>now()-new Date(x.at)<30*DAY).forEach(x=>dev[x.device||"computer"]=(dev[x.device||"computer"]||0)+1);const devT=Object.values(dev).reduce((a,b)=>a+b,0)||1;
    const top=Object.entries(d.plays.filter(p=>now()-new Date(p.played_at)<30*DAY).reduce((m,p)=>(m[p.game]=(m[p.game]||0)+1,m),{})).sort((a,b)=>b[1]-a[1]).slice(0,6),topM=top.length?top[0][1]:1;
    later(b=>b.querySelectorAll("[data-mapdays]").forEach(x=>x.addEventListener("click",()=>{mapDays=+x.dataset.mapdays;render()})));
    return `<div class="pkpis big">${kpi("Students",d.kids.length,`${active} active this week`,"agg_active")}${kpi("Games played",p7,trend(p7,pp7),"agg_games")}${kpi("Sign-ins",l7,trend(l7,lp7),"agg_logins")}${kpi("Parents",parents)}${kpi("Tutors",tutors)}${kpi("Need attention",att.length,`no games in ${inactiveDays()}+ days`)}</div>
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
      b.querySelectorAll("[data-org]").forEach(sel=>sel.addEventListener("change",async()=>{const p=cache.people[sel.dataset.org],o=(cache.orgs||[]).find(x=>x.id===sel.value);let ok=true;try{ok=confirm(`Move ${pname(p)} and their children to ${o.name}? Their tutor links are removed.`)}catch(e){}if(!ok){sel.value=p.org_id||"";return}
        const {error}=await sb().rpc("super_move_person",{person:p.id,new_org:sel.value});if(error){toast(error.message);sel.value=p.org_id||"";return}toast(`${pname(p)} moved to ${o.name}.`);render(true)}));
      const q=b.querySelector("#ppQ");q.addEventListener("input",()=>{const v=q.value.toLowerCase();b.querySelectorAll("tbody tr").forEach(tr=>tr.hidden=!tr.dataset.s.includes(v))});
      b.querySelectorAll("[data-name]").forEach(x=>x.addEventListener("click",async()=>{const p=cache.people[x.dataset.name];const box=modal(`<h2>Display name</h2><p class="tag">Shown to families and tutors in messages and reports.</p><label class="pfield">Name<input id="pnIn" maxlength="60" value="${esc(p.display_name||"")}"></label><div class="pbtns"><button class="btn" id="pnGo">Save</button><button class="btn ghost" id="pnX">Cancel</button></div>`);
        box.querySelector("#pnX").addEventListener("click",closeModal);box.querySelector("#pnGo").addEventListener("click",async()=>{const v=box.querySelector("#pnIn").value.trim();const {error}=await sb().from("profiles").update({display_name:v||null}).eq("id",p.id);if(error){toast(error.message);return}closeModal();render(true)})}))});
    return invitesPanel()+`<div class="pfilters"><label>Search<input id="ppQ" placeholder="Name or email"></label><p class="tag">Everyone signs up as a parent. Change a role here. A new tutor gets a code to share with families.</p></div>
      <div class="ptable scroll"><table class="stack"><thead><tr><th>Name</th><th>Email</th>${superOrgs()?"<th>Organization</th>":""}<th>Role</th><th>Children</th><th>Students</th><th>Tutor code</th><th>Joined</th><th>Last seen</th></tr></thead><tbody>${people.map(p=>`<tr data-s="${esc((pname(p)+" "+(p.email||"")).toLowerCase())}"><td><button class="linkbtn" data-name="${esc(p.id)}">${esc(pname(p))}</button></td><td>${esc(p.email||"")}</td>${superOrgs()?`<td data-l="Organization"><select data-org="${esc(p.id)}" aria-label="Organization" ${p.id===me.id?"disabled":""}>${(cache.orgs||[]).map(o=>`<option value="${esc(o.id)}" ${o.id===p.org_id?"selected":""}>${esc(o.name)}</option>`).join("")}</select></td>`:""}<td><select data-role="${esc(p.id)}" ${p.id===me.id?"disabled title=\"You can't change your own role\"":""}>${["parent","tutor","admin"].map(r=>`<option value="${r}" ${p.role===r?"selected":""}>${roleName(r)}</option>`).join("")}</select></td><td>${kidsOf(p.id)}</td><td>${p.role==="tutor"?studentsOf(p.id):""}</td><td>${esc(p.tutor_code||"")}</td><td>${esc(p.created_at?new Date(p.created_at).toLocaleDateString():"")}</td><td>${esc(ago(p.last_seen_at))}</td></tr>`).join("")}</tbody></table></div>`}
  const superOrgs=()=>me.is_super&&cache&&cache.v2&&(cache.orgs||[]).length>0;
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
  function adminSettings(){if(cache.v2&&!me.is_super)return `<section class="ppanel"><h2>App settings</h2><p class="tag">App settings (website address, announcement, focus games and more) apply to every organization, so only the MOR super admin can change them. Message them if something needs to change.</p></section>`;
    return adminSettingsForm()}
  function adminSettingsForm(){const games=ALLG().filter(g=>g.id!=="quest"),fg=setting("focus_games",[]).length?setting("focus_games",[]):FOCUS;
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

  // ---------- clickable metrics ----------
  function wireMetrics(root){root.querySelectorAll("[data-metric]").forEach(el=>{if(el._m)return;el._m=1;el.classList.add("pmet");if(el.tagName!=="BUTTON"){el.tabIndex=0;el.setAttribute("role","button")}
    const go=e=>{e.stopPropagation();const k=el.closest("[data-mkid]");openMetric(el.dataset.metric,k?k.dataset.mkid:null)};
    el.addEventListener("click",go);el.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();go(e)}})})}
  function kidCtx(id){const s=cache.byId[id];if(!s)return null;const as=(cache.assessBy?cache.assessBy[id]||[]:[]).filter(a=>view!=="parent"||a.version!=="dcu-1");
    return {name:s.k.name,stat:s,plays:s.plays,assessments:as,readings:(cache.readBy&&cache.readBy[id]||[]).map(r=>Object.assign({story_title:storyName(r.story_id)},r)),grade:s.k.grade||(as[0]&&as[0].grade)||""}}
  function openMetric(key,kidId){if(!window.CHARTS||!CHARTS.has(key))return;
    const org=(cache.orgs||[]).find(o=>o.id===orgFilter);
    const ctx=kidId?kidCtx(kidId):{name:view==="tutor"?"My students":org?org.name:me.is_super?"All organizations":"All students",plays:cache.plays,logins:cache.logins};if(!ctx)return;
    const box=modal(CHARTS.view(key,ctx)+`<div class="pbtns"><button class="btn" data-cx>Close</button></div>`,true);box.classList.add("wide");box.querySelector("[data-cx]").addEventListener("click",closeModal)}

  // ---------- shared bits ----------
  const tm=m=>{const h=Math.floor(m/60),mm=m%60,ap=h>=12?"pm":"am";return `${(h%12)||12}${mm?":"+String(mm).padStart(2,"0"):""} ${ap}`};
  const DAYN=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
  const nextOn=wd=>{const d=new Date();d.setHours(12,0,0,0);d.setDate(d.getDate()+((wd-d.getDay()+7)%7||7));return d};
  const isoDay=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
  const assessOf=id=>(cache.assessBy&&cache.assessBy[id]||[]).filter(a=>a.status!=="returned");
  const initialOf=id=>(cache.assessBy&&cache.assessBy[id]||[]).find(a=>a.kind==="initial");
  const lessonsOf=id=>((cache.lessonBy&&cache.lessonBy[id])||[]).slice().sort((a,b)=>a.weekday-b.weekday||a.start_min-b.start_min);
  const lessonsTextPlain=ls=>ls.map(l=>`${DAYN[l.weekday]}s at ${tm(l.start_min)}`).join(" and ");
  const lessonsText=ls=>{const by={};ls.forEach(l=>(by[l.tutor_id]=by[l.tutor_id]||[]).push(l));return Object.entries(by).map(([t,g])=>`${lessonsTextPlain(g)} (${g[0].minutes} min) with ${esc(pname(cache.people[t]))}`).join("; ")};
  const needTag=n=>n&&window.ASSESS&&ASSESS.NEEDS[n]?`<span class="pneed ${esc(n)}">${esc(ASSESS.NEEDS[n][0])}</span>`:"";
  const prefText=p=>!p||(!p.days||!p.days.length)&&(!p.parts||!p.parts.length)?"No times given":`${(p.days||[]).map(d=>ASSESS.DAYS[d]).join(", ")||"Any day"} · ${(p.parts||[]).map(k=>(ASSESS.PARTS.find(x=>x[0]===k)||[k,k])[1]).join(", ")||"any time"}`;
  const lessonText=l=>l?`${DAYN[l.weekday]}s at ${tm(l.start_min)} (${l.minutes} min) with ${esc(pname(cache.people[l.tutor_id]))}`:"";
  const storyName=id=>window.READER&&READER.story(id)?READER.story(id).title:id;
  // initial = the DCU assessment with two windows (live.js); quarterly = the standard screener (assess.js)
  function startAssess(k0,kind){if(!window.ASSESS)return;const k=Object.assign({},k0,{mor_level:morOf(k0)});const last=assessOf(k.id).find(a=>a.version===ASSESS.current)||null,onSaved=async a=>{closeAll();await render(true);if(a&&a.id)openReport(a.id)};
    const std=()=>ASSESS.start({kid:k,kind,sb:sb(),last,toast,onSaved});
    if(kind==="initial"&&window.LIVEASSESS)LIVEASSESS.start({kid:k,sb:sb(),toast,onSaved,me:me&&me.display_name||"",fallback:std});else std()}
  function viewLive(id){const a=(cache.assess||[]).find(x=>x.id===id),s=a&&cache.byId[a.kid_id];if(s&&window.LIVEASSESS)LIVEASSESS.review({kid:s.k,assessmentId:id,sb:sb(),toast})}
  // the staff-only summary report of a finished assessment (report.js)
  function openReport(id){const a=(cache&&cache.assess||[]).find(x=>x.id===id),s=a&&cache.byId[a.kid_id];if(!s||!window.REPORT||view==="parent")return;
    REPORT.open({kid:s.k,list:cache.assessBy[a.kid_id]||[],id,sb:sb(),people:cache.people,tutor:s.k.tutor_id&&cache.people[s.k.tutor_id]?pname(cache.people[s.k.tutor_id]):"",org:((cache.orgs||[]).find(o=>o.id===s.k.org_id)||{}).name,onLive:viewLive})}
  // MOR Level: kids.mor_level (supabase/mor_level.sql); before that is set up, the level saved with the last assessment
  const morOf=k=>k.mor_level!==undefined?k.mor_level:((assessOf(k.id).find(a=>a.scores&&a.scores.mor)||{scores:{}}).scores.mor||null);
  const morSel=k=>`<select class="morsel" data-mor="${esc(k.id)}" aria-label="MOR Level for ${esc(k.name)}"><option value="">Not set</option>${ASSESS.morOpts(morOf(k))}</select>`;
  async function setMor(el){const s=cache.byId[el.dataset.mor],v=+el.value||null;el.disabled=true;const {error}=await sb().rpc("set_mor_level",{kid:s.k.id,lvl:v});el.disabled=false;
    if(!error)s.k.mor_level=v;else toast(/set_mor_level|schema cache/.test(error.message)?"MOR Level needs one more database update: run supabase/mor_level.sql.":error.message);
    document.querySelectorAll(`[data-mor="${CSS.escape(s.k.id)}"]`).forEach(x=>x.value=morOf(s.k)||"");if(!error)toast(`${s.k.name}: ${v?"MOR Level "+v:"MOR Level cleared"}.`)}
  // a live initial assessment that was started and not finished (newer than the last finished one)
  const inProgress=id=>{const o=((cache.openBy&&cache.openBy[id])||[])[0],a=assessOf(id)[0];return o&&(!a||o.started_at>a.given_at)?o:null};
  const progTag=id=>{const o=inProgress(id);return o?`<span class="pstatus prog">In progress</span> <small class="tag">Initial · started ${esc(new Date(o.started_at).toLocaleDateString())}</small>`:""};
  function assessState(s){const as=assessOf(s.k.id),ini=initialOf(s.k.id);
    if(!as.length&&inProgress(s.k.id))return ["none","Initial assessment started","warn"];
    if(!as.length)return ini&&ini.status==="returned"?["redo","Initial returned: give it again","bad"]:["none","Needs initial assessment","warn"];
    if(ini&&ini.status==="submitted")return ["wait","Waiting for approval","warn"];
    if(window.ASSESS&&ASSESS.dueQuarterly(as))return ["due","Quarterly assessment due","bad"];
    return ["ok","Up to date","good"]}
  function readingItem(r,{who=false,review=false,sign=false}={}){const k=cache.byId[r.kid_id]?cache.byId[r.kid_id].k:null,d=r.details||{};
    return `<li class="prd"><header><b>${esc(storyName(r.story_id))}</b>${who&&k?`<span>${esc(k.name)}</span>`:""}<time>${esc(ago(r.created_at))}</time>${r.parent_signed_at?`<span class="pstatus good">Signed by ${esc(r.parent_signed_name||"parent")}</span>`:`<span class="pstatus warn">Needs parent sign-off</span>`}</header>
      <div class="prdstats" data-mkid="${esc(r.kid_id)}"><button class="linkbtn" data-metric="rd_acc">${r.accuracy!=null?Math.round(r.accuracy*100)+"% accurate":"–"}</button>${r.wcpm!=null?`<button class="linkbtn" data-metric="rd_wcpm">${Math.round(r.wcpm)} words per minute</button>`:""}<span class="tag small">${r.listened?"Kyle listened along":"Marked by a grown-up"} · ${r.words_correct||0} of ${r.words_total||0} words</span></div>
      ${d.practise&&d.practise.length?`<p class="tag small">Words to practise: ${d.practise.map(esc).join(", ")}</p>`:""}
      ${r.audio_path?`<div class="prdaudio" data-play="${esc(r.audio_path)}"><button class="btn ghost">▶ Listen to the reading</button></div>`:`<p class="tag small">No recording for this reading.</p>`}
      ${r.parent_note?`<p class="prdnote"><b>Parent:</b> ${esc(r.parent_note)}</p>`:""}${r.tutor_note?`<p class="prdnote tutor"><b>Tutor feedback:</b> ${esc(r.tutor_note)}</p>`:""}
      ${sign&&!r.parent_signed_at&&window.READER?READER.signForm(r,k?k.name:"my child"):""}
      ${review&&!r.tutor_reviewed_at?`<form class="prdrev" data-review="${esc(r.id)}"><label class="pfield">Feedback for the family<textarea rows="2" maxlength="2000" placeholder="What went well, and what to practise next"></textarea></label><button class="btn ghost">Send feedback</button></form>`:""}</li>`}
  function wireExtras(root){
    root.querySelectorAll("[data-aplan]").forEach(b=>{if(b._w)return;b._w=1;b.addEventListener("click",e=>{e.stopPropagation();planModal(b.dataset.aplan)})});
    root.querySelectorAll("[data-play]").forEach(el=>{const b=el.querySelector("button");if(!b||b._w)return;b._w=1;b.addEventListener("click",async e=>{e.stopPropagation();b.disabled=true;b.textContent="Loading…";
      const {data,error}=await sb().storage.from("readings").createSignedUrl(el.dataset.play,3600);if(error||!data){b.disabled=false;b.textContent="Could not load the recording";return}
      el.innerHTML=`<audio controls autoplay src="${esc(data.signedUrl)}"></audio>`})});
    root.querySelectorAll("form[data-sign]").forEach(f=>{if(f._w)return;f._w=1;const ok=f.querySelector(".rdOk"),nm=f.querySelector(".rdName"),go=f.querySelector("button"),upd=()=>{go.disabled=!(ok.checked&&nm.value.trim().length>=2)};
      ok.addEventListener("change",upd);nm.addEventListener("input",upd);
      f.addEventListener("submit",async e=>{e.preventDefault();upd();if(go.disabled)return;go.disabled=true;const m=f.querySelector(".acctMsg");m.textContent="Signing…";
        const {error}=await sb().rpc("sign_reading",{rid:f.dataset.sign,signer:nm.value.trim(),note:f.querySelector(".rdNote").value.trim()||null});if(error){go.disabled=false;m.textContent=error.message;return}toast("Signed. Thank you!");render(true)})});
    root.querySelectorAll("form[data-review]").forEach(f=>{if(f._w)return;f._w=1;f.addEventListener("submit",async e=>{e.preventDefault();const t=f.querySelector("textarea").value.trim();if(!t){toast("Write some feedback first.");return}
      const {error}=await sb().rpc("review_reading",{rid:f.dataset.review,note:t});if(error){toast(error.message);return}toast("Feedback sent. The family sees it on their Progress reports page.");closeAll();render(true)})});
    root.querySelectorAll("[data-read]").forEach(b=>{if(b._w)return;b._w=1;b.addEventListener("click",e=>{e.stopPropagation();const s=cache.byId[b.dataset.kidr],t=(cache.taskBy[b.dataset.kidr]||[]).find(x=>x.id===b.dataset.task);
      READER.open({storyId:b.dataset.read,kid:s.k,task:t||null,onSaved:()=>{cache=null}});
      const obs=new MutationObserver(()=>{if(!document.querySelector(".rdx")){obs.disconnect();if(!cache)render(true)}});obs.observe(document.body,{childList:true})})});
    root.querySelectorAll("[data-assess]").forEach(b=>{if(b._w)return;b._w=1;b.addEventListener("click",e=>{e.stopPropagation();const s=cache.byId[b.dataset.assess];startAssess(s.k,b.dataset.kind)})});
    root.querySelectorAll("[data-mor]").forEach(b=>{if(b._w)return;b._w=1;["click","keydown"].forEach(x=>b.addEventListener(x,e=>e.stopPropagation()));b.addEventListener("change",()=>setMor(b))});
    root.querySelectorAll("[data-report]").forEach(b=>{if(b._w)return;b._w=1;b.addEventListener("click",e=>{e.stopPropagation();openReport(b.dataset.report)})});
    root.querySelectorAll("[data-areview]").forEach(b=>{if(b._w)return;b._w=1;b.addEventListener("click",e=>{e.stopPropagation();reviewAssess((cache.assess||[]).find(a=>a.id===b.dataset.areview))})});
    root.querySelectorAll("[data-match]").forEach(b=>{if(b._w)return;b._w=1;b.addEventListener("click",e=>{e.stopPropagation();matchTutors(cache.byId[b.dataset.match])})});
    root.querySelectorAll("[data-assign]").forEach(b=>{if(b._w)return;b._w=1;b.addEventListener("click",e=>{e.stopPropagation();assignReader(b.dataset.assign||null)})});
    root.querySelectorAll("[data-untask]").forEach(b=>{if(b._w)return;b._w=1;b.addEventListener("click",async e=>{e.stopPropagation();const {error}=await sb().from("reading_tasks").delete().eq("id",b.dataset.untask);if(error){toast(error.message);return}closeAll();render(true)})});
    wireMetrics(root)}

  // ---------- planned assessments (supabase/assess_plans.sql) ----------
  const plansOn=()=>Array.isArray(cache.plans);
  const planOf=id=>((cache.planBy&&cache.planBy[id])||[])[0];
  const qStart=t=>{const d=new Date(t);return new Date(d.getFullYear(),Math.floor(d.getMonth()/3)*3,1,12)};
  function nextDue(id){const as=assessOf(id);if(!as.length)return null;const q=qStart(as[0].given_at);q.setMonth(q.getMonth()+3);return q}
  const shortDate=iso=>new Date(iso+"T12:00").toLocaleDateString(undefined,{weekday:"short",month:"short",day:"numeric"});
  const planText=p=>`${p.kind==="initial"?"Initial":"Quarterly"} assessment ${esc(shortDate(p.due_on))}${p.start_min!=null?" at "+tm(p.start_min):""}${p.tutor_id&&cache.people[p.tutor_id]?" with "+esc(pname(cache.people[p.tutor_id])):""}`;
  function planLine(k,canEdit){if(!plansOn())return "";const p=planOf(k.id),due=nextDue(k.id),late=due&&due<=new Date();
    return `<p class="tag pplan">📝 ${p?`Next: <b>${planText(p)}</b>`:due?`Next quarterly assessment ${late?"was due":"is due"} by <b>${esc(due.toLocaleDateString(undefined,{month:"short",day:"numeric",year:"numeric"}))}</b>. Not scheduled yet.`:`Initial assessment not scheduled yet.`}${canEdit?` <button class="linkbtn" data-aplan="${esc(k.id)}">${p?"Change":"Schedule it"}</button>`:""}</p>`}
  function planModal(kidId,planId){const s=cache.byId[kidId];if(!s)return;const k=s.k,p=(planId&&(cache.plans||[]).find(x=>x.id===planId))||planOf(kidId),st=assessState(s),due=nextDue(kidId);
    const tutors=Object.values(cache.people).filter(x=>x.role==="tutor"&&(!k.org_id||!x.org_id||x.org_id===k.org_id)).sort((a,b)=>pname(a).localeCompare(pname(b)));
    const def=p?p.due_on:isoDay(due&&due>new Date()?due:nextOn(((new Date().getDay())%5)+1)),who=p?p.tutor_id:(k.tutor_id||(view==="tutor"?me.id:""));
    const box=modal(`<h2>${p?"Change":"Schedule"} ${esc(k.name)}'s assessment</h2><p class="tag">${due?`The next quarterly assessment is due by ${esc(due.toLocaleDateString())}.`:"No assessment yet, so this is the initial assessment."}</p>
      <div class="pgrid2 tight"><label class="pfield">Kind<select id="apKind"><option value="initial" ${(p?p.kind:st[0]==="none"||st[0]==="redo"?"initial":"quarterly")==="initial"?"selected":""}>Initial</option><option value="quarterly" ${(p?p.kind:st[0]==="none"||st[0]==="redo"?"initial":"quarterly")==="quarterly"?"selected":""}>Quarterly</option></select></label>
        <label class="pfield">Given by<select id="apTutor"><option value="">Not decided</option>${tutors.map(t=>`<option value="${esc(t.id)}" ${t.id===who?"selected":""}>${esc(pname(t))}</option>`).join("")}</select></label>
        <label class="pfield">Date<input type="date" id="apDate" value="${def}"></label><label class="pfield">Time <small>(optional)</small><input type="time" id="apTime" step="900" value="${p&&p.start_min!=null?String(Math.floor(p.start_min/60)).padStart(2,"0")+":"+String(p.start_min%60).padStart(2,"0"):""}"></label></div>
      <label class="pfield">Note <small>(optional)</small><input id="apNote" maxlength="300" value="${esc(p&&p.note||"")}" placeholder="For example: during the usual lesson"></label>
      <p class="acctMsg" id="apMsg"></p><div class="pbtns"><button class="btn" id="apGo">Save</button>${p?`<button class="btn ghost" id="apDel">Remove</button>`:""}<button class="btn ghost" data-cx>Cancel</button></div>`,true);
    box.querySelector("[data-cx]").addEventListener("click",closeModal);
    box.querySelector("#apGo").addEventListener("click",async e=>{const date=box.querySelector("#apDate").value,tv=box.querySelector("#apTime").value,m=/^(\d\d):(\d\d)/.exec(tv);if(!date){box.querySelector("#apMsg").textContent="Choose a date.";return}
      const row={kid_id:kidId,kind:box.querySelector("#apKind").value,due_on:date,start_min:m?+m[1]*60+ +m[2]:null,tutor_id:box.querySelector("#apTutor").value||null,note:box.querySelector("#apNote").value.trim()||null};
      e.target.disabled=true;const {error}=p?await sb().from("assess_plans").update(row).eq("id",p.id):await sb().from("assess_plans").insert(row);
      if(error){e.target.disabled=false;box.querySelector("#apMsg").textContent=error.message;return}closeAll();toast(`Scheduled: ${k.name}, ${shortDate(date)}. It's on the calendar.`);cal.day=fromIso(date);if(view==="admin"&&cal.tutor!=="all"&&cal.tutor!==(row.tutor_id||k.tutor_id))cal.tutor="all";if(!["all",row.kind].includes(cal.show))cal.show="all";render(true)});
    const del=box.querySelector("#apDel");if(del)del.addEventListener("click",async()=>{const {error}=await sb().from("assess_plans").delete().eq("id",p.id);if(error){toast(error.message);return}closeAll();toast("Removed.");render(true)})}

  // ---------- parent: assessments, lessons and home reading on each child's card ----------
  function parentExtras(s){if(!cache.v2||!window.ASSESS)return "";const k=s.k,as=assessOf(k.id),rd=cache.readBy[k.id]||[],tasks=(cache.taskBy[k.id]||[]).filter(t=>!t.done_reading),ls=lessonsOf(k.id);
    const av=window.READER?READER.available(k.prog,tasks):[],unsigned=rd.filter(r=>!r.parent_signed_at);
    return `${morOf(k)?`<p class="tag">MOR Level: <b>${esc(ASSESS.morName(+morOf(k)))}</b></p>`:""}${ls.length?`<p class="plesson">📅 Weekly lesson${ls.length>1?"s":""}: <b>${lessonsText(ls)}</b></p>`:""}
      <h3>Reading assessments</h3>${planOf(k.id)?planLine(k,false):""}${as.length?ASSESS.summaryHTML(as[0],{family:true})+(as.length>1?`<details class="pmore"><summary>Earlier assessments (${as.length-1})</summary>${as.slice(1).map(a=>ASSESS.summaryHTML(a,{family:true})).join("")}</details>`:""):`<p class="tag">No assessment yet. ${k.tutor_id?"Your tutor":"The reading center"} does a short reading assessment to plan lessons, then one every quarter to show progress.</p>`}
      <h3>Home reading</h3>
      ${unsigned.length?`<p class="pnote warn"><b>${unsigned.length} reading${unsigned.length===1?" needs":"s need"} your sign-off.</b> Listen to the recording, then sign below.</p>`:""}
      ${av.length?`<div class="rdlist">${av.map(({s:st,task})=>`<button class="rdstory ${rd.some(r=>r.story_id===st.id)?"read":"new"}" data-read="${st.id}" data-kidr="${esc(k.id)}" ${task?`data-task="${esc(task.id)}"`:""}><b>${esc(st.title)}</b><small>${task?`Assigned by the tutor${task.note?": "+esc(task.note):""}`:"Unlocked on the quest"}</small><em>Read now ›</em></button>`).join("")}</div>`
        :`<p class="tag">${esc(k.name)} unlocks a story to read at home each time a land on the quest is finished.</p>`}
      ${rd.length?`<ul class="prds">${rd.slice(0,5).map(r=>readingItem(r,{sign:true})).join("")}</ul>`:""}`}

  // ---------- detail extras for tutors and admins ----------
  function detailExtras(s){if(!cache.v2||!window.ASSESS)return "";const k=s.k,as=cache.assessBy[k.id]||[],ok=assessOf(k.id),rd=cache.readBy[k.id]||[],tasks=(cache.taskBy[k.id]||[]).filter(t=>!t.done_reading),ls=lessonsOf(k.id),st=assessState(s),sub=as.find(a=>a.status==="submitted"&&a.kind==="initial");
    return `<div class="morline"><b>MOR Level</b> ${morSel(k)}</div><h3>Weekly lessons</h3><p class="tag">${ls.length?lessonsText(ls):"Not scheduled yet."}${view==="admin"&&(ls.length||initialOf(k.id)&&initialOf(k.id).status==="approved")?` <button class="linkbtn" data-match="${esc(k.id)}">${ls.length?"Book another time":"Find a tutor and time"}</button>`:""}</p>
      <h3>Reading assessments <span class="pstatus ${st[2]}">${esc(st[1])}</span></h3>
      <div class="pbtnsrow">${!ok.length?`<button class="btn" data-assess="${esc(k.id)}" data-kind="initial">${inProgress(k.id)?"Continue":"Start"} initial assessment</button>`:`<button class="btn ${st[0]==="due"?"":"ghost"}" data-assess="${esc(k.id)}" data-kind="quarterly">Start quarterly assessment</button>`}
        ${view==="admin"&&sub?`<button class="btn ghost" data-areview="${esc(sub.id)}">Review and approve</button>`:""}</div>${inProgress(k.id)?`<p>${progTag(k.id)}</p>`:""}${planLine(k,true)}
      ${as.length?ASSESS.summaryHTML(as[0],{full:true})+(window.REPORT?REPORT.history(as,cache.people):""):""}
      <h3>Home readings</h3><div class="pbtnsrow"><button class="btn ghost" data-assign="${esc(k.id)}">Assign a home reader</button></div>
      ${tasks.length?`<p class="tag">Assigned: ${tasks.map(t=>`${esc(storyName(t.story_id))} <button class="linkbtn" data-untask="${esc(t.id)}">cancel</button>`).join(" · ")}</p>`:""}
      ${rd.length?`<ul class="prds">${rd.slice(0,8).map(r=>readingItem(r,{review:true})).join("")}</ul>`:`<p class="tag">No home readings yet.</p>`}`}

  // ---------- assessments tab ----------
  function assessTab(){const rows=cache.stats.map(s=>({s,st:assessState(s),last:assessOf(s.k.id)[0]}));
    const row=r=>`<tr data-kid="${esc(r.s.k.id)}" data-mkid="${esc(r.s.k.id)}" tabindex="0"><td><span class="pwho">${(HEROES[r.s.k.avatar]||HEROES.kyle).svg}<b>${esc(r.s.k.name)}</b></span></td><td data-l="MOR Level">${morSel(r.s.k)}</td>
      <td data-l="Last">${r.last?`${esc(r.last.kind==="initial"?"Initial":"Quarterly")} · ${esc(new Date(r.last.given_at).toLocaleDateString())} <button class="linkbtn" data-report="${esc(r.last.id)}">Report</button>`:inProgress(r.s.k.id)?"":"–"}${progTag(r.s.k.id)}</td><td data-l="Overall">${r.last&&r.last.scores&&r.last.scores.composite!=null?`<button class="linkbtn" data-metric="composite">${r.last.scores.composite}%</button>${r.last.scores.incomplete?` <small class="tag">partial</small>`:""}`:"–"}</td>
      <td data-l="Need">${r.last?needTag(r.last.need):""}</td><td><span class="pstatus ${r.st[2]}">${esc(r.st[1])}</span></td>${plansOn()?`<td data-l="Scheduled">${planOf(r.s.k.id)?`<button class="linkbtn" data-aplan="${esc(r.s.k.id)}">${esc(shortDate(planOf(r.s.k.id).due_on))}</button>`:`<button class="linkbtn" data-aplan="${esc(r.s.k.id)}">Schedule</button>`}</td>`:""}
      <td>${r.st[0]==="none"||r.st[0]==="redo"?`<button class="btn" data-assess="${esc(r.s.k.id)}" data-kind="initial">${inProgress(r.s.k.id)?"Continue":"Start initial"}</button>`:r.st[0]==="wait"?(view==="admin"?`<button class="btn" data-areview="${esc(initialOf(r.s.k.id).id)}">Review</button>`:""):`<button class="btn ${r.st[0]==="due"?"":"ghost"}" data-assess="${esc(r.s.k.id)}" data-kind="quarterly">Quarterly</button>`}</td></tr>`;
    const table=rs=>rs.length?`<div class="ptable scroll"><table class="stack"><thead><tr><th>Student</th><th>MOR Level</th><th>Last assessment</th><th>Overall</th><th>Need</th><th>Status</th>${plansOn()?"<th>Scheduled</th>":""}<th></th></tr></thead><tbody>${rs.map(row).join("")}</tbody></table></div>`:`<p class="tag">None.</p>`;
    const g=k=>rows.filter(r=>k.includes(r.st[0])),q=Math.floor(new Date().getMonth()/3)+1;
    const sect=(t,k)=>`<section class="ppanel"><h2>${t} <small>${g(k).length}</small></h2>${table(g(k))}</section>`;
    return `<section class="ppanel"><h2>Reading assessments</h2><p class="tag">An initial assessment when a student starts${view==="admin"?" (an admin approves it before scheduling)":", which an admin approves"}, then one each quarter so families can see the progress. It is Q${q} now. Initial: ${esc(ASSESS.DEFS["dcu-1"].name)}. Quarterly: ${esc(ASSESS.DEFS[ASSESS.current].name)}. Tap a student for their full history.</p></section>
      ${view==="admin"?sect("Waiting for approval",["wait"]):""}${sect("Needs an initial assessment",["none","redo"])}${sect("Quarterly assessment due",["due"])}${plansOn()?(()=>{const soon=rows.filter(r=>r.st[0]==="ok"&&!planOf(r.s.k.id)&&nextDue(r.s.k.id)&&nextDue(r.s.k.id)-new Date()<45*DAY);return soon.length?`<section class="ppanel"><h2>Coming due, not scheduled <small>${soon.length}</small></h2><p class="tag">Due by ${esc(nextDue(soon[0].s.k.id).toLocaleDateString())} for the new quarter. Tap Schedule to put each on a date.</p>${table(soon)}</section>`:""})():""}${view!=="admin"?sect("Waiting for approval",["wait"]):""}${sect("Up to date",["ok"])}`}
  function reviewAssess(a){if(!a)return;const s=cache.byId[a.kid_id];
    const box=modal(`<h2>Review ${esc(s?s.k.name:"student")}'s assessment</h2><p class="tag">Given by ${esc(pname(cache.people[a.given_by]))} · ${esc(new Date(a.given_at).toLocaleString())}</p>
      <div data-mkid="${esc(a.kid_id)}">${ASSESS.summaryHTML(a,{full:true})}</div><p class="tag">Lesson times the family can do: <b>${esc(prefText(a.preferences))}</b></p>
      <label class="pfield">Note <small>(optional; the tutor and family see it)</small><textarea id="arNote" rows="2" maxlength="1000"></textarea></label>
      <div class="pbtns"><button class="btn" id="arOk">Approve</button><button class="btn ghost" id="arNo">Return for changes</button><button class="btn ghost" id="arX">Close</button></div>`,true);
    box.classList.add("wide");wireMetrics(box);wireExtras(box);box.querySelector("#arX").addEventListener("click",closeModal);
    const go=async ok=>{const {error}=await sb().rpc("review_assessment",{aid:a.id,approve:ok,note:box.querySelector("#arNote").value.trim()||null});if(error){toast(error.message);return}closeAll();toast(ok?"Approved. The student is ready on the Scheduling tab.":"Returned. The tutor can give the assessment again.");render(true)};
    box.querySelector("#arOk").addEventListener("click",()=>go(true));box.querySelector("#arNo").addEventListener("click",()=>go(false))}

  // ---------- home readings tab (tutor) ----------
  function readingsTab(){const rd=(cache.readings||[]).filter(r=>cache.byId[r.kid_id]),todo=rd.filter(r=>!r.tutor_reviewed_at);
    return `<section class="ppanel"><div class="psecthead"><div><h2>Home readings</h2><p class="tag">Stories your students read aloud at home. Listen, leave feedback for the family, and check that a parent signed off.</p></div><button class="btn" data-assign="">Assign a home reader</button></div></section>
      <section class="ppanel"><h2>Needs your feedback <small>${todo.length}</small></h2>${todo.length?`<ul class="prds">${todo.map(r=>readingItem(r,{who:true,review:true})).join("")}</ul>`:`<p class="tag">All caught up.</p>`}</section>
      <section class="ppanel"><h2>All readings <small>${rd.length}</small></h2>${rd.length?`<ul class="prds">${rd.slice(0,60).map(r=>readingItem(r,{who:true})).join("")}</ul>`:`<p class="tag">No home readings yet. Students unlock a story by finishing a land on the quest, or you can assign one.</p>`}</section>`}
  function assignReader(kidId){const list=cache.stats;if(!list.length){toast("No students yet.");return}
    const box=modal(`<h2>Assign a home reader</h2><p class="tag">The story shows on the student's games screen and on their family's Progress reports page.</p>
      <label class="pfield">Student<select id="asKid">${list.map(s=>`<option value="${esc(s.k.id)}" ${s.k.id===kidId?"selected":""}>${esc(s.k.name)}</option>`).join("")}</select></label>
      <label class="pfield">Story<select id="asStory">${READER.STORIES.map(st=>`<option value="${st.id}">${esc(st.title)} (${esc((LANDS.find(l=>l.key===st.land)||{}).name||"")})</option>`).join("")}</select></label>
      <label class="pfield">Note <small>(optional)</small><input id="asNote" maxlength="500" placeholder="For example: read it twice this week"></label>
      <p class="acctMsg" id="asMsg"></p><div class="pbtns"><button class="btn" id="asGo">Assign</button><button class="btn ghost" id="asX">Cancel</button></div>`,!!kidId);
    box.querySelector("#asX").addEventListener("click",closeModal);
    box.querySelector("#asGo").addEventListener("click",async e=>{e.target.disabled=true;const {error}=await sb().from("reading_tasks").insert({kid_id:box.querySelector("#asKid").value,story_id:box.querySelector("#asStory").value,note:box.querySelector("#asNote").value.trim()||null});
      if(error){e.target.disabled=false;box.querySelector("#asMsg").textContent=error.message;return}closeAll();toast("Assigned.");render(true)})}

  // ---------- schedules and tutor calendars ----------
  const TDEF={availability:[],blocks:[],needs:["low","moderate","high","intensive"],max_students:15,lesson_min:45,about:""};
  const kidName=id=>cache.byId[id]?cache.byId[id].k.name:"Student";
  const toMin=v=>{const m=/^(\d{1,2}):(\d{2})/.exec(v||"");return m?+m[1]*60+ +m[2]:null},toTime=m=>String(Math.floor(m/60)).padStart(2,"0")+":"+String(m%60).padStart(2,"0");
  const tinfo=id=>Object.assign({},TDEF,cache.tinfo[id]||{});
  const tlessons=id=>(cache.lessons||[]).filter(l=>l.tutor_id===id);
  const ovl=(a,b,c,d)=>a<d&&c<b;
  const mondayOf=d=>{const x=new Date(d);x.setHours(12,0,0,0);x.setDate(x.getDate()-((x.getDay()+6)%7));return x};
  const addDays=(d,n)=>{const x=new Date(d);x.setHours(12,0,0,0);x.setDate(x.getDate()+n);return x};
  const fromIso=s=>new Date(s+"T12:00");
  const longDate=d=>d.toLocaleDateString(undefined,{weekday:"long",month:"long",day:"numeric"});
  const blockText=b=>`${b.date?fromIso(b.date).toLocaleDateString(undefined,{weekday:"short",month:"short",day:"numeric"}):"Every "+DAYN[b.d]}${b.s==null?" · all day":` · ${tm(b.s)} to ${tm(b.e)}`}`;
  // cal.tutor is a tutor's id, or "all" (admins) for a list of everyone
  let cal={tutor:null,view:"week",day:null,show:"all"},calTutors=[];
  const SHOW=[["all","Everything"],["initial","Initial assessments"],["quarterly","Quarterly assessments"],["training","Staff trainings"],["sessions","Tutor sessions"]];
  const isTraining=b=>b.type==="training"||!b.type&&/training/i.test(b.note||"");
  const blockName=b=>isTraining(b)?(b.note||"Staff training"):(b.note||"Blocked");
  const shows=k=>cal.show==="all"||cal.show===k,showBlock=b=>isTraining(b)?shows("training"):cal.show==="all";
  const planTid=p=>p.tutor_id||(cache.byId[p.kid_id]||{k:{}}).k.tutor_id||null;   // no tutor chosen: it sits on the student's own tutor's calendar
  const kindName=p=>p.kind==="initial"?"Initial":"Quarterly";
  // everything on one tutor's calendar for one date
  function dayInfo(tid,date){const d=date.getDay(),iso=isoDay(date),ti=tinfo(tid);
    const hours=(ti.availability||[]).filter(a=>a.d===d),blocks=(ti.blocks||[]).filter(b=>b.d===d||b.date===iso),allDay=blocks.some(b=>b.s==null);
    const lessons=tlessons(tid).filter(l=>l.weekday===d&&(!l.starts_on||l.starts_on<=iso)).sort((a,b)=>a.start_min-b.start_min)
      .map(l=>({l,off:allDay||blocks.some(b=>b.s!=null&&ovl(l.start_min,l.start_min+l.minutes,b.s,b.e))}));
    const plans=(cache.plans||[]).filter(p=>!p.done_at&&planTid(p)===tid&&p.due_on===iso).sort((a,b)=>(a.start_min??-1)-(b.start_min??-1));
    return {d,iso,hours,blocks,lessons,plans}}
  // what the filter lets through on one day (the unfiltered day is still used for clashes and totals)
  function shownDay(tid,date){const x=dayInfo(tid,date);return Object.assign({},x,{lessons:shows("sessions")?x.lessons:[],plans:x.plans.filter(p=>shows(p.kind)),blocks:x.blocks.filter(showBlock)})}
  function calBounds(tid){const ti=tinfo(tid);let a=8*60,b=17*60;(cache.plans||[]).forEach(p=>{if(!p.done_at&&planTid(p)===tid&&p.start_min!=null){a=Math.min(a,p.start_min);b=Math.max(b,Math.min(1440,p.start_min+45))}});(ti.blocks||[]).forEach(x=>{if(x.s!=null&&isTraining(x)){a=Math.min(a,x.s);b=Math.max(b,x.e)}});(ti.availability||[]).forEach(x=>{a=Math.min(a,x.s);b=Math.max(b,x.e)});tlessons(tid).forEach(l=>{a=Math.min(a,l.start_min);b=Math.max(b,l.start_min+l.minutes)});return [Math.floor(a/60)*60,Math.ceil(b/60)*60]}
  const canEditT=tid=>tid===me.id||view==="admin";
  const PX=1.15;
  function calBody(tid){const [H0,H1]=calBounds(tid),ht=(H1-H0)*PX,y=m=>((m-H0)*PX).toFixed(1),today=isoDay(new Date());
    let days=cal.view==="week"?[...Array(7)].map((_,i)=>addDays(mondayOf(cal.day),i)):[cal.day];
    if(cal.view==="week")days=days.filter(dt=>{const x=dayInfo(tid,dt);return dt.getDay()%6!==0||x.hours.length||x.lessons.length||x.plans.length||x.blocks.some(b=>b.date)});
    const hrs=[];for(let m=H0;m<=H1;m+=60)hrs.push(m);
    const now=new Date(),nm=now.getHours()*60+now.getMinutes();
    return `<div class="tcal ${cal.view}"><div class="tcaltimes" style="height:${ht}px">${hrs.map(m=>`<span style="top:${y(m)}px">${tm(m)}</span>`).join("")}</div>
      ${days.map(dt=>{const x=shownDay(tid,dt);return `<div class="tcalday ${x.iso===today?"today":""}"><header><b>${esc(dt.toLocaleDateString(undefined,{weekday:"short"}))}</b><span>${esc(dt.toLocaleDateString(undefined,{month:"short",day:"numeric"}))}</span></header>
        <div class="tcalcol" data-date="${x.iso}" data-h0="${H0}" style="height:${ht}px;background-size:100% ${60*PX}px" title="Tap an open time">
          ${x.hours.map(a=>`<i class="tcfree" style="top:${y(a.s)}px;height:${((a.e-a.s)*PX).toFixed(1)}px"></i>`).join("")}
          ${x.blocks.map(b=>`<button class="tcblock ${isTraining(b)?"train":""}" data-block="${esc(b.id)}" style="top:${b.s==null?0:y(b.s)}px;height:${b.s==null?ht.toFixed(1):((b.e-b.s)*PX).toFixed(1)}px"><span>${isTraining(b)?"🎓 ":""}${esc(blockName(b))}${b.d!=null?" ↻":""}</span></button>`).join("")}
          ${x.lessons.map(({l,off})=>`<button class="tclesson ${off?"off":""} ${cache.byId[l.kid_id]&&assessOf(l.kid_id)[0]?"n-"+esc(assessOf(l.kid_id)[0].need||""):""}" data-lesson="${esc(l.id)}" data-date="${x.iso}" style="top:${y(l.start_min)}px;height:${(l.minutes*PX-2).toFixed(1)}px" title="${esc(kidName(l.kid_id))}, ${tm(l.start_min)}${off?" (off: blocked)":""}"><b>${tm(l.start_min)}</b> <span>${esc(kidName(l.kid_id))}</span></button>`).join("")}
          ${x.plans.map((p,i)=>`<button class="tcplan ${p.kind==="initial"?"ini":""} ${p.start_min!=null&&x.lessons.some(({l})=>ovl(p.start_min,p.start_min+45,l.start_min,l.start_min+l.minutes))?"half":""}" data-aplan="${esc(p.kid_id)}" data-pid="${esc(p.id)}" style="top:${p.start_min!=null?y(p.start_min):(i*20)}px;height:${p.start_min!=null?(45*PX-2).toFixed(1):18}px" title="${kindName(p)} assessment: ${esc(kidName(p.kid_id))}">📝 ${p.start_min!=null?`<b>${tm(p.start_min)}</b> `:""}${esc(kidName(p.kid_id))}</button>`).join("")}
          ${x.iso===today&&nm>=H0&&nm<=H1?`<i class="tcnow" style="top:${y(nm)}px"></i>`:""}
        </div></div>`}).join("")}</div>`}
  function agenda(tid){const x=shownDay(tid,cal.day),full=dayInfo(tid,cal.day);
    const items=x.lessons.map(({l,off})=>({s:l.start_min,html:`<li class="${off?"off":""}" data-lesson="${esc(l.id)}" data-date="${x.iso}"><b>${tm(l.start_min)}–${tm(l.start_min+l.minutes)}</b><span>${esc(kidName(l.kid_id))}${off?" · off (blocked)":""}</span>${cache.byId[l.kid_id]&&assessOf(l.kid_id)[0]?needTag(assessOf(l.kid_id)[0].need):""}</li>`}))
      .concat(x.plans.map(p=>({s:p.start_min??-1,html:`<li class="pln ${p.kind==="initial"?"ini":""}" data-aplan="${esc(p.kid_id)}" data-pid="${esc(p.id)}"><b>${p.start_min!=null?tm(p.start_min):"Any time"}</b><span>📝 ${p.kind==="initial"?"Initial":"Quarterly"} assessment: ${esc(kidName(p.kid_id))}</span></li>`})))
      .concat(x.blocks.map(b=>({s:b.s==null?-1:b.s,html:`<li class="blk ${isTraining(b)?"train":""}" data-block="${esc(b.id)}"><b>${b.s==null?"All day":`${tm(b.s)}–${tm(b.e)}`}</b><span>${isTraining(b)?"🎓 "+esc(blockName(b)):`Blocked${b.note?": "+esc(b.note):""}`}${b.d!=null?" (every week)":""}</span></li>`}))).sort((a,b)=>a.s-b.s);
    const free=x.hours.reduce((a,h)=>a+(h.e-h.s),0)-full.lessons.reduce((a,o)=>a+o.l.minutes,0);
    return `<aside class="tcagenda"><h3>${esc(longDate(cal.day))}</h3><p class="tag">${x.hours.length?`Working ${x.hours.map(h=>`${tm(h.s)}–${tm(h.e)}`).join(", ")} · ${full.lessons.length} lesson${full.lessons.length===1?"":"s"}`:"Not a working day"}</p>
      ${items.length?`<ul>${items.map(i=>i.html).join("")}</ul>`:`<p class="tag">${cal.show==="all"?"Nothing booked.":"Nothing of this kind on this day."}</p>`}${x.hours.length?`<p class="tag small">About ${Math.max(0,Math.round(free/6)/10)} hours open.</p>`:""}</aside>`}
  // every tutor's day in one list: assessments (also those with no tutor yet) and trainings first, sessions folded
  function allDays(){const days=cal.view==="week"?[...Array(7)].map((_,i)=>addDays(mondayOf(cal.day),i)):[cal.day],orgOf=id=>me.is_super&&!orgFilter?((cache.orgs||[]).find(o=>o.id===id)||{}).name:"",today=isoDay(new Date());
    const html=days.map(dt=>{const iso=isoDay(dt),infos=calTutors.map(id=>[id,shownDay(id,dt)]),who=id=>esc([pname(cache.people[id]),orgOf(cache.people[id].org_id)].filter(Boolean).join(" · "));
      const plans=(cache.plans||[]).filter(p=>!p.done_at&&p.due_on===iso&&shows(p.kind)&&cache.byId[p.kid_id]).map(p=>({s:p.start_min??-1,html:`<li class="pln ${p.kind==="initial"?"ini":""}"><button data-aplan="${esc(p.kid_id)}" data-pid="${esc(p.id)}"><b>${p.start_min!=null?tm(p.start_min):"Any time"}</b><span>📝 ${kindName(p)} assessment: <strong>${esc(kidName(p.kid_id))}</strong></span><small>${p.tutor_id&&cache.people[p.tutor_id]?who(p.tutor_id):"No tutor chosen yet"}</small></button></li>`}));
      const tr={},off=[];infos.forEach(([id,x])=>x.blocks.forEach(b=>{if(isTraining(b)){const k=[blockName(b).toLowerCase(),b.s,b.e,b.d!=null].join("|");(tr[k]=tr[k]||[]).push([id,b])}else off.push([id,b])}));
      const span=b=>b.s==null?"All day":`${tm(b.s)}–${tm(b.e)}`;
      const trains=Object.values(tr).map(g=>{const [id,b]=g[0];return {s:b.s??-1,html:`<li class="blk train"><button data-train="${esc(g.map(x=>x[0]+":"+x[1].id).join(","))}"><b>${span(b)}</b><span>🎓 <strong>${esc(blockName(b))}</strong>${b.d!=null?" (every week)":""}</span><small>${g.length===1?who(id):g.length+" tutors"}</small></button></li>`}});
      const les=infos.flatMap(([id,x])=>x.lessons.map(o=>({id,...o}))).sort((a,b)=>a.l.start_min-b.l.start_min||pname(cache.people[a.id]).localeCompare(pname(cache.people[b.id])));
      const items=plans.concat(trains).sort((a,b)=>a.s-b.s);if(!items.length&&!les.length&&!off.length)return dt.getDay()%6===0||cal.show!=="all"&&cal.view==="week"?"":`<section class="tcd"><h3>${esc(longDate(dt))}</h3><p class="tag">${cal.show==="all"?"Nothing booked.":"Nothing of this kind on this day."}</p></section>`;
      return `<section class="tcd ${iso===today?"today":""}"><h3>${esc(longDate(dt))}${iso===today?" <small>Today</small>":""}</h3>${items.length?`<ul>${items.map(i=>i.html).join("")}</ul>`:""}
        ${les.length?`<details class="pmore" ${cal.show==="sessions"&&cal.view==="day"?"open":""}><summary>${les.length} tutor session${les.length===1?"":"s"}</summary><ul>${les.map(({id,l,off})=>`<li class="${off?"off":""}"><button data-lesson="${esc(l.id)}" data-date="${iso}"><b>${tm(l.start_min)}</b><span>${esc(kidName(l.kid_id))}${off?" (off: blocked)":""}</span><small>${who(id)}</small></button></li>`).join("")}</ul></details>`:""}
        ${off.length?`<details class="pmore"><summary>${off.length} blocked time${off.length===1?"":"s"}</summary><ul>${off.map(([id,b])=>`<li class="blk"><button data-train="${esc(id+":"+b.id)}"><b>${span(b)}</b><span>${esc(blockName(b))}</span><small>${who(id)}</small></button></li>`).join("")}</ul></details>`:""}</section>`}).join("");
    return `<div class="tcalllist">${html||`<p class="tag">No ${esc(SHOW.find(x=>x[0]===cal.show)[1].toLowerCase())} ${cal.view==="week"?"this week":"on this day"}. ${nextShown()}</p>`}</div>`}
  // where the next matching thing is, when this week has none
  function nextShown(){if(!["initial","quarterly"].includes(cal.show))return "";const end=isoDay(cal.view==="week"?addDays(mondayOf(cal.day),6):cal.day),p=(cache.plans||[]).filter(p=>!p.done_at&&p.kind===cal.show&&p.due_on>end).sort((a,b)=>a.due_on.localeCompare(b.due_on))[0];
    return p?`<button class="linkbtn" data-cgo="${p.due_on}">Go to the next one, ${esc(shortDate(p.due_on))}</button>`:"Schedule one from the Assessments tab."}
  // one training for several tutors at once
  function trainingModal(){const ts=calTutors.map(id=>cache.people[id]),orgs=(cache.orgs||[]).filter(o=>ts.some(t=>t.org_id===o.id)),grp=orgs.length?orgs.map(o=>[o.name,ts.filter(t=>t.org_id===o.id)]):[["Tutors",ts]];
    const box=modal(`<h2>Add a staff training</h2><section class="tcmenu" id="trForm">${blockFormHTML(cal.day.getDay(),isoDay(cal.day),540,true)}</section>
      <fieldset class="pfield"><legend>Who is it for?</legend><div class="trwho">${grp.map(([n,l],i)=>`<div><label class="rdcheck"><input type="checkbox" data-trall="${i}"> <b>${esc(n)}</b> <small>all ${l.length}</small></label><div>${l.map(t=>`<label class="rdcheck"><input type="checkbox" data-trt="${esc(t.id)}" data-g="${i}"> ${esc(pname(t))}</label>`).join("")}</div></div>`).join("")}</div></fieldset>
      <p class="acctMsg" id="trMsg" role="alert"></p><div class="pbtns"><button class="btn" id="trGo">Add training</button><button class="btn ghost" data-cx>Cancel</button></div>`,true);box.classList.add("wide");
    box.querySelector("[data-cx]").addEventListener("click",closeModal);const read=wireBlockForm(box.querySelector("#trForm")),msg=t=>box.querySelector("#trMsg").textContent=t;
    box.querySelectorAll("[data-trall]").forEach(a=>a.addEventListener("change",()=>box.querySelectorAll(`[data-g="${a.dataset.trall}"]`).forEach(x=>x.checked=a.checked)));
    box.querySelectorAll("[data-trt]").forEach(x=>x.addEventListener("change",()=>{const g=[...box.querySelectorAll(`[data-g="${x.dataset.g}"]`)];box.querySelector(`[data-trall="${x.dataset.g}"]`).checked=g.every(y=>y.checked)}));
    box.querySelector("#trGo").addEventListener("click",async e=>{const b=read(),ids=[...box.querySelectorAll("[data-trt]:checked")].map(x=>x.dataset.trt);if(typeof b==="string"){msg(b);return}if(!ids.length){msg("Choose at least one tutor.");return}
      e.target.disabled=true;let n=0;for(const id of ids){msg(`Saving ${n+1} of ${ids.length}…`);if((tinfo(id).blocks||[]).some(x=>x.id===b.id)||await saveTI(id,{blocks:(tinfo(id).blocks||[]).concat(b)}))n++;else break}
      if(n<ids.length){e.target.disabled=false;msg(`Saved for ${n} of ${ids.length} tutors. Press Add training to try the rest again.`);repaintCal();return}
      closeAll();if(b.date)cal.day=fromIso(b.date);if(!shows("training"))cal.show="all";toast(`Training added for ${n} tutor${n===1?"":"s"}.`);repaintCal()})}
  function trainMenu(ref){const list=ref.split(",").map(x=>{const i=x.lastIndexOf(":");return [x.slice(0,i),x.slice(i+1)]});if(list.length===1)return blockMenu(list[0][0],list[0][1]);
    const b=(tinfo(list[0][0]).blocks||[]).find(x=>x.id===list[0][1]);if(!b)return;
    const box=modal(`<h2>${esc(blockName(b))}</h2><p>${esc(blockText(b))}</p><p class="tag">${list.map(([t])=>esc(pname(cache.people[t]))).join(", ")}</p><p class="acctMsg" id="tmMsg"></p><div class="pbtns"><button class="btn ghost" id="tmDel">Remove for all ${list.length} tutors</button><button class="btn ghost" data-cx>Close</button></div>`,true);box.querySelector("[data-cx]").addEventListener("click",closeModal);
    const del=box.querySelector("#tmDel");del.addEventListener("click",async()=>{if(!del.classList.contains("armed")){del.classList.add("armed");del.textContent="Tap again to remove it";return}del.disabled=true;let n=0;for(const [t,id] of list){box.querySelector("#tmMsg").textContent=`Removing ${++n} of ${list.length}…`;if(!await saveTI(t,{blocks:(tinfo(t).blocks||[]).filter(x=>x.id!==id)}))break}closeAll();repaintCal()})}
  const showBar=()=>`<div class="tcshow" role="group" aria-label="Show on the calendar">${SHOW.map(([k,n])=>`<button data-show="${k}" class="${cal.show===k?"on":""}" aria-pressed="${cal.show===k}">${n}</button>`).join("")}</div>`;
  function calInner(){const tid=cal.tutor,every=tid==="all",t=cache.people[tid],ti=tinfo(tid),ls=every?(cache.lessons||[]).filter(l=>calTutors.includes(l.tutor_id)):tlessons(tid);
    const ws=mondayOf(cal.day),we=addDays(ws,6),label=cal.view==="week"?`${ws.toLocaleDateString(undefined,{month:"short",day:"numeric"})} – ${we.toLocaleDateString(undefined,{month:"short",day:"numeric",year:"numeric"})}`:longDate(cal.day);
    const hrs=(ti.availability||[]).reduce((a,x)=>a+(x.e-x.s),0)/60,booked=ls.reduce((a,l)=>a+l.minutes,0)/60,students=new Set(ls.map(l=>l.kid_id)).size;
    const orgs=cache.orgs||[],grouped=me.is_super&&orgs.length>1&&!orgFilter;
    const opt=id=>`<option value="${esc(id)}" ${id===tid?"selected":""}>${esc(pname(cache.people[id]))}</option>`;
    const picker=view==="admin"?`<select id="tcTutor" aria-label="Tutor"><option value="all" ${every?"selected":""}>All tutors</option>${grouped?orgs.map(o=>{const ids=calTutors.filter(id=>cache.people[id].org_id===o.id);return ids.length?`<optgroup label="${esc(o.name)}">${ids.map(opt).join("")}</optgroup>`:""}).join("")+calTutors.filter(id=>!orgs.some(o=>o.id===cache.people[id].org_id)).map(opt).join(""):calTutors.map(opt).join("")}</select>`:"";
    return `<div class="psecthead"><div><h2>${view==="tutor"?"My calendar":"Calendar"}</h2><p class="tag">${every?`${calTutors.length} tutor${calTutors.length===1?"":"s"}`:esc(pname(t))}${view==="admin"&&me.is_super&&t&&orgs.find(o=>o.id===t.org_id)?" · "+esc(orgs.find(o=>o.id===t.org_id).name):""} · ${ls.length} lesson${ls.length===1?"":"s"} a week · ${students} student${students===1?"":"s"}${every?"":` · ${Math.round(booked*10)/10} of ${Math.round(hrs*10)/10} hours booked`}</p></div>
      <div class="tcalbar">${picker}<div class="pseg">${[["week","Week"],["day","Day"]].map(([k,n])=>`<button data-cv="${k}" class="${cal.view===k?"on":""}">${n}</button>`).join("")}</div>
        <button class="btn ghost tcnav" data-cnav="-1" aria-label="Back">‹</button><button class="btn ghost" data-cnav="0">Today</button><button class="btn ghost tcnav" data-cnav="1" aria-label="Forward">›</button>${view!=="admin"?"":every?`<button class="btn ghost" id="tcTrain">Add staff training</button>`:`<button class="btn ghost" id="tcHours">Edit hours</button>`}</div></div>${showBar()}
      <p class="tclabel"><b>${esc(label)}</b> <span class="tag small">${every?"Tap an item to see or change it. Choose one tutor to book lessons.":view==="admin"?"Tap an open time to book a student or block it. Tap a lesson to see or end it.":"Tap a time to block it off. Tap a block to remove it."}</span></p>
      ${every?allDays():`<div class="tcalwrap ${cal.view}">${calBody(tid)}${cal.view==="day"?agenda(tid):""}</div>
      <p class="tag small tckey"><i class="k free"></i> working hours <i class="k les"></i> lesson <i class="k off"></i> lesson off that day <i class="k blk"></i> blocked (↻ every week) <i class="k ini"></i> initial assessment <i class="k qua"></i> quarterly assessment <i class="k trn"></i> staff training</p>`}`}
  function calendarPanel(){if(!cal.day)cal.day=addDays(new Date(),0);if(!calTutors.includes(cal.tutor)&&!(cal.tutor==="all"&&view==="admin"))cal.tutor=view==="admin"&&calTutors.length?"all":calTutors[0]||null;if(!cal.tutor)return "";
    later(b=>wireCal(b.querySelector("#tcalPanel")));return `<section class="ppanel tcalpanel" id="tcalPanel">${calInner()}</section>`}
  function repaintCal(){const box=document.getElementById("tcalPanel");if(box){box.innerHTML=calInner();wireCal(box)}}
  function wireCal(box){if(!box)return;
    const sel=box.querySelector("#tcTutor");if(sel)sel.addEventListener("change",()=>{cal.tutor=sel.value;repaintCal()});
    box.querySelectorAll("[data-show]").forEach(b=>b.addEventListener("click",()=>{cal.show=b.dataset.show;repaintCal();const f=document.querySelector(`#tcalPanel [data-show="${cal.show}"]`);if(f)f.focus()}));
    box.querySelectorAll("[data-cgo]").forEach(b=>b.addEventListener("click",()=>{cal.day=fromIso(b.dataset.cgo);repaintCal()}));
    box.querySelectorAll("[data-train]").forEach(b=>b.addEventListener("click",()=>trainMenu(b.dataset.train)));const tr=box.querySelector("#tcTrain");if(tr)tr.addEventListener("click",trainingModal);
    box.querySelectorAll("[data-cv]").forEach(b=>b.addEventListener("click",()=>{cal.view=b.dataset.cv;repaintCal()}));
    box.querySelectorAll("[data-cnav]").forEach(b=>b.addEventListener("click",()=>{const n=+b.dataset.cnav;cal.day=n?addDays(cal.day,n*(cal.view==="week"?7:1)):addDays(new Date(),0);repaintCal()}));
    const hb=box.querySelector("#tcHours");if(hb)hb.addEventListener("click",()=>hoursModal(cal.tutor));
    box.querySelectorAll(".tcalday header").forEach((h,i)=>h.addEventListener("click",()=>{cal.day=fromIso(h.nextElementSibling.dataset.date);cal.view="day";repaintCal()}));
    box.querySelectorAll(".tcalcol").forEach(c=>c.addEventListener("click",e=>{if(e.target.closest("button"))return;const r=c.getBoundingClientRect(),m=+c.dataset.h0+Math.floor((e.clientY-r.top)/PX/15)*15;slotMenu(cal.tutor,c.dataset.date,m)}));
    box.querySelectorAll("[data-lesson]").forEach(b=>b.addEventListener("click",e=>{e.stopPropagation();lessonMenu(b.dataset.lesson,b.dataset.date)}));
    box.querySelectorAll("[data-block]").forEach(b=>b.addEventListener("click",e=>{e.stopPropagation();blockMenu(cal.tutor,b.dataset.block)}));
    box.querySelectorAll("[data-aplan]").forEach(b=>b.addEventListener("click",e=>{e.stopPropagation();planModal(b.dataset.aplan,b.dataset.pid)}))}
  async function saveTI(tid,patch){const row=Object.assign({},TDEF,cache.tinfo[tid]||{},patch,{tutor_id:tid,updated_at:new Date().toISOString()});
    const clean={tutor_id:tid,availability:row.availability,blocks:row.blocks,needs:row.needs,max_students:row.max_students,lesson_min:row.lesson_min,about:row.about||null,updated_at:row.updated_at};
    const {error}=await sb().from("tutor_info").upsert(clean);if(error){toast(/blocks/.test(error.message)?"Blocked times need the latest database update (run supabase/orgs.sql again).":"Could not save: "+error.message);return false}
    cache.tinfo[tid]=clean;return true}
  // what's wrong with booking this student at this time? [{t, hard}]
  function conflicts(tid,kid,d,iso,at,len){const out=[],ti=tinfo(tid);if(at==null)return out;
    if(tlessons(tid).some(l=>l.weekday===d&&ovl(at,at+len,l.start_min,l.start_min+l.minutes)))out.push({t:"The tutor already has a lesson then.",hard:true});
    if((ti.blocks||[]).some(b=>b.d===d&&(b.s==null||ovl(at,at+len,b.s,b.e))))out.push({t:"The tutor blocks this time every week.",hard:true});
    if(kid&&lessonsOf(kid).some(l=>l.weekday===d&&ovl(at,at+len,l.start_min,l.start_min+l.minutes)))out.push({t:"This student already has a lesson then.",hard:true});
    if(!(ti.availability||[]).some(a=>a.d===d&&at>=a.s&&at+len<=a.e))out.push({t:"This is outside the tutor's working hours.",hard:false});
    if((ti.blocks||[]).some(b=>b.date===iso&&(b.s==null||ovl(at,at+len,b.s,b.e))))out.push({t:"The tutor is off on this date, so the first lesson will be skipped.",hard:false});
    const s=kid&&cache.byId[kid];if(s&&s.k.tutor_id&&s.k.tutor_id!==tid)out.push({t:`${s.k.name}'s tutor will change from ${pname(cache.people[s.k.tutor_id])} to ${pname(cache.people[tid])}.`,hard:false});
    if(s&&!s.k.tutor_id||s&&s.k.tutor_id!==tid){const n=cache.kids.filter(k=>k.tutor_id===tid).length;if(n>=ti.max_students)out.push({t:`The tutor already has ${n} students (their limit is ${ti.max_students}).`,hard:false})}
    return out}
  function blockFormHTML(d,iso,min,training){return `<div class="tcblk">${training?`<input type="hidden" class="blType" value="training">`:`<label class="pfield">What is it?<select class="blType"><option value="off">Time off or busy</option><option value="training">Staff training</option></select></label>`}<div class="pseg"><label><input type="radio" name="blKind" value="date" checked> One day</label><label><input type="radio" name="blKind" value="week"> Every week</label></div>
      <div class="pgrid2 tight"><label class="pfield" data-bk="date">Date<input type="date" class="blDate" value="${iso}"></label><label class="pfield" data-bk="week" hidden>Day<select class="blDay">${[1,2,3,4,5,6,0].map(x=>`<option value="${x}" ${x===d?"selected":""}>${DAYN[x]}</option>`).join("")}</select></label></div>
      <label class="rdcheck"><input type="checkbox" class="blAll"> All day</label>
      <div class="pgrid2 tight blTimes"><label class="pfield">From<input type="time" step="900" class="blS" value="${toTime(min)}"></label><label class="pfield">To<input type="time" step="900" class="blE" value="${toTime(Math.min(1439,min+60))}"></label></div>
      <label class="pfield">Note <small>(optional)</small><input class="blNote" maxlength="60" placeholder="${training?"Name of the training":"Lunch, holiday, appointment…"}"></label><p class="acctMsg blMsg"></p></div>`}
  function wireBlockForm(f){const kind=()=>f.querySelector("[name=blKind]:checked").value;
    f.querySelectorAll("[name=blKind]").forEach(r=>r.addEventListener("change",()=>f.querySelectorAll("[data-bk]").forEach(x=>x.hidden=x.dataset.bk!==kind())));
    f.querySelector(".blAll").addEventListener("change",e=>f.querySelector(".blTimes").hidden=e.target.checked);
    return ()=>{const b={id:Math.random().toString(36).slice(2,10)},note=f.querySelector(".blNote").value.trim();if(note)b.note=note;b.type=f.querySelector(".blType").value;
      if(kind()==="date"){const v=f.querySelector(".blDate").value;if(!v)return "Choose a date.";b.date=v}else b.d=+f.querySelector(".blDay").value;
      if(!f.querySelector(".blAll").checked){const s=toMin(f.querySelector(".blS").value),e=toMin(f.querySelector(".blE").value);if(s==null||e==null||e<=s)return "The end time must be after the start time.";b.s=s;b.e=e}
      return b}}
  async function addBlock(tid,b){const ok=await saveTI(tid,{blocks:(tinfo(tid).blocks||[]).concat(b)});if(ok){const hit=tlessons(tid).filter(l=>(b.d!=null?l.weekday===b.d:l.weekday===fromIso(b.date).getDay())&&(b.s==null||ovl(l.start_min,l.start_min+l.minutes,b.s,b.e))).length;
      toast(hit?`Blocked. ${hit} lesson${hit===1?" falls":"s fall"} in that time and show${hit===1?"s":""} as off.`:"Blocked.")}return ok}
  function slotMenu(tid,iso,min){const date=fromIso(iso),d=date.getDay(),ti=tinfo(tid),t=cache.people[tid],canBook=view==="admin";
    const kids=cache.stats.filter(s=>!t||!t.org_id||!s.k.org_id||s.k.org_id===t.org_id).sort((a,b)=>lessonsOf(a.k.id).length-lessonsOf(b.k.id).length||a.k.name.localeCompare(b.k.name));
    const mine=kids.filter(s=>s.k.tutor_id===tid),other=kids.filter(s=>s.k.tutor_id!==tid),lc=id=>lessonsOf(id).length;
    const opt=s=>`<option value="${esc(s.k.id)}">${esc(s.k.name)} · ${lc(s.k.id)} lesson${lc(s.k.id)===1?"":"s"} a week</option>`;
    const box=modal(`<h2>${esc(longDate(date))}</h2><p class="tag">${esc(pname(t))} · ${tm(min)}</p>
      ${canBook?`<section class="tcmenu" id="bkSec"><h3>Book a weekly lesson</h3>
        <label class="pfield">Student<select id="bkKid"><option value="">Choose a student…</option>${mine.length?`<optgroup label="${esc(pname(t))}'s students">${mine.map(opt).join("")}</optgroup>`:""}${other.length?`<optgroup label="Other students">${other.map(opt).join("")}</optgroup>`:""}</select></label>
        <div class="pgrid2 tight"><label class="pfield">Starts at<input type="time" id="bkAt" step="900" value="${toTime(min)}"></label><label class="pfield">Length<select id="bkLen">${[30,45,60,90].map(n=>`<option value="${n}" ${n===ti.lesson_min?"selected":""}>${n} minutes</option>`).join("")}</select></label></div>
        <p class="tag">Every ${DAYN[d]}, starting ${esc(date.toLocaleDateString())}.</p><ul class="tcwarn" id="bkWarn"></ul>
        <div class="pbtns"><button class="btn" id="bkGo">Book lesson</button></div></section>`:""}
      ${canEditT(tid)?`<section class="tcmenu" id="blSec"><h3>Block this time</h3>${blockFormHTML(d,iso,min)}<div class="pbtns"><button class="btn ghost" id="blGo">Block it</button></div></section>`:""}
      <div class="pbtns"><button class="btn ghost" data-cx>Close</button></div>`,true);
    box.querySelector("[data-cx]").addEventListener("click",closeModal);
    if(canBook){const vals=()=>({k:box.querySelector("#bkKid").value,at:toMin(box.querySelector("#bkAt").value),len:+box.querySelector("#bkLen").value});
      const warn=()=>{const v=vals(),c=conflicts(tid,v.k,d,iso,v.at,v.len);box.querySelector("#bkWarn").innerHTML=c.map(x=>`<li class="${x.hard?"hard":""}">${esc(x.t)}</li>`).join("");return c};warn();
      ["#bkKid","#bkAt","#bkLen"].forEach(q=>box.querySelector(q).addEventListener("change",warn));
      box.querySelector("#bkGo").addEventListener("click",async e=>{const v=vals(),c=warn();if(!v.k){box.querySelector("#bkWarn").innerHTML=`<li class="hard">Choose a student.</li>`;return}if(v.at==null||c.some(x=>x.hard))return;
        e.target.disabled=true;const {error}=await sb().rpc("schedule_lesson",{kid:v.k,tutor:tid,wd:d,start_at:v.at,mins:v.len,first_day:iso});
        if(error){e.target.disabled=false;box.querySelector("#bkWarn").innerHTML=`<li class="hard">${esc(error.message)}</li>`;return}
        closeAll();toast(`Booked ${kidName(v.k)} on ${DAYN[d]}s at ${tm(v.at)}.`);await render(true)})}
    if(canEditT(tid)){const read=wireBlockForm(box.querySelector("#blSec"));box.querySelector("#blGo").addEventListener("click",async()=>{const b=read();if(typeof b==="string"){box.querySelector("#blSec .blMsg").textContent=b;return}if(await addBlock(tid,b)){closeAll();repaintCal();paintBlocks()}})}}
  function lessonMenu(id,iso){const l=(cache.lessons||[]).find(x=>x.id===id);if(!l)return;const s=cache.byId[l.kid_id],x=iso?dayInfo(l.tutor_id,fromIso(iso)):null,off=x&&x.lessons.find(o=>o.l.id===id&&o.off);
    const box=modal(`<h2>${esc(kidName(l.kid_id))}</h2><p class="tag">Every ${DAYN[l.weekday]} at ${tm(l.start_min)}–${tm(l.start_min+l.minutes)} with ${esc(pname(cache.people[l.tutor_id]))}${l.starts_on?` · since ${esc(fromIso(l.starts_on).toLocaleDateString())}`:""}</p>
      ${off?`<p class="pnote warn">Off on ${esc(longDate(fromIso(iso)))}: the tutor blocked this time.</p>`:""}
      ${s?`<p class="tag">${morOf(s.k)?`MOR Level ${+morOf(s.k)} ·`:""} ${assessOf(l.kid_id)[0]?needTag(assessOf(l.kid_id)[0].need)+" need":""} · all lessons: ${lessonsOf(l.kid_id).map(x=>`${DAYN[x.weekday].slice(0,3)} ${tm(x.start_min)}`).join(", ")}</p>`:""}
      <div class="pbtns">${s?`<button class="btn" id="lmOpen">Open student</button>`:""}${view==="admin"?`<button class="btn ghost" id="lmEnd">End this weekly lesson</button>`:""}<button class="btn ghost" data-cx>Close</button></div>`,true);
    box.querySelector("[data-cx]").addEventListener("click",closeModal);const o=box.querySelector("#lmOpen");if(o)o.addEventListener("click",()=>detail(l.kid_id));
    const en=box.querySelector("#lmEnd");if(en)en.addEventListener("click",async()=>{if(!en.classList.contains("armed")){en.classList.add("armed");en.textContent="Tap again to end it";return}
      const {error}=await sb().from("lessons").update({active:false}).eq("id",l.id);if(error){toast(error.message);return}closeAll();toast("Lesson ended.");await render(true)})}
  function blockMenu(tid,id){const b=(tinfo(tid).blocks||[]).find(x=>x.id===id);if(!b)return;
    const box=modal(`<h2>${isTraining(b)?"Staff training":"Blocked time"}</h2><p>${esc(blockText(b))}${b.note?`<br><b>${esc(b.note)}</b>`:""}</p><div class="pbtns">${canEditT(tid)?`<button class="btn" id="bmDel">Remove block</button>`:""}<button class="btn ghost" data-cx>Close</button></div>`,true);
    box.querySelector("[data-cx]").addEventListener("click",closeModal);const del=box.querySelector("#bmDel");
    if(del)del.addEventListener("click",async()=>{if(await saveTI(tid,{blocks:(tinfo(tid).blocks||[]).filter(x=>x.id!==id)})){closeModal();repaintCal();paintBlocks()}})}
  // weekly hours: one range per working day (breaks go in blocked times)
  function hoursHTML(ti){return `<div class="thours">${[1,2,3,4,5,6,0].map(d=>{const r=(ti.availability||[]).filter(a=>a.d===d),s=r.length?Math.min(...r.map(a=>a.s)):480,e=r.length?Math.max(...r.map(a=>a.e)):1020;
    return `<div class="throw ${r.length?"":"offday"}"><label class="thday"><input type="checkbox" data-hd="${d}" ${r.length?"checked":""}> ${DAYN[d]}</label><label>from <input type="time" step="900" data-hs="${d}" value="${toTime(s)}"></label><label>to <input type="time" step="900" data-he="${d}" value="${toTime(e)}"></label></div>`}).join("")}</div>`}
  function wireHours(root){root.querySelectorAll("[data-hd]").forEach(c=>c.addEventListener("change",()=>c.closest(".throw").classList.toggle("offday",!c.checked)))}
  function readHours(root){const out=[];for(const c of root.querySelectorAll("[data-hd]:checked")){const d=+c.dataset.hd,s=toMin(root.querySelector(`[data-hs="${d}"]`).value),e=toMin(root.querySelector(`[data-he="${d}"]`).value);if(s==null||e==null||e<=s)return `Check the hours on ${DAYN[d]}: the end must be after the start.`;out.push({d,s,e})}return out}
  function hoursModal(tid){const box=modal(`<h2>${esc(pname(cache.people[tid]))}'s working hours</h2><p class="tag">One range a day. Breaks and days off go in blocked times on the calendar.</p>${hoursHTML(tinfo(tid))}<p class="acctMsg" id="hmMsg"></p><div class="pbtns"><button class="btn" id="hmGo">Save hours</button><button class="btn ghost" data-cx>Cancel</button></div>`,true);
    wireHours(box);box.querySelector("[data-cx]").addEventListener("click",closeModal);
    box.querySelector("#hmGo").addEventListener("click",async()=>{const a=readHours(box);if(typeof a==="string"){box.querySelector("#hmMsg").textContent=a;return}if(await saveTI(tid,{availability:a})){closeModal();toast("Hours saved.");repaintCal()}})}
  function blocksListHTML(tid){const today=isoDay(new Date()),bl=(tinfo(tid).blocks||[]).filter(b=>!b.date||b.date>=today).sort((a,b)=>(a.date?1:0)-(b.date?1:0)||String(a.date||a.d).localeCompare(String(b.date||b.d))||(a.s||0)-(b.s||0));
    return bl.length?`<ul class="tcblocks">${bl.map(b=>`<li><span class="tcbk ${b.d!=null?"week":""}">${b.d!=null?"↻":"📅"}</span><span><b>${esc(blockText(b))}</b>${b.note?`<small>${esc(b.note)}</small>`:""}</span><button class="linkbtn" data-rmblock="${esc(b.id)}">Remove</button></li>`).join("")}</ul>`:`<p class="tag">Nothing blocked yet.</p>`}
  function paintBlocks(){const box=document.getElementById("thBlocks");if(!box)return;const tid=box.dataset.tid;box.innerHTML=blocksListHTML(tid);
    box.querySelectorAll("[data-rmblock]").forEach(x=>x.addEventListener("click",async()=>{if(await saveTI(tid,{blocks:(tinfo(tid).blocks||[]).filter(b=>b.id!==x.dataset.rmblock)})){paintBlocks();repaintCal()}}))}
  function tutorSchedule(){const ti=tinfo(me.id);calTutors=[me.id];cal.tutor=me.id;
    later(b=>{paintBlocks();wireHours(b.querySelector("#thHours"));
      const read=wireBlockForm(b.querySelector("#thBlockForm"));b.querySelector("#thBlockGo").addEventListener("click",async()=>{const x=read();if(typeof x==="string"){b.querySelector("#thBlockForm .blMsg").textContent=x;return}if(await addBlock(me.id,x)){b.querySelector("#thBlockForm .blNote").value="";b.querySelector("#thBlockForm .blMsg").textContent="";paintBlocks();repaintCal()}});
      b.querySelector("#tsSave").addEventListener("click",async e=>{const out=b.querySelector("#tsMsg"),a=readHours(b.querySelector("#thHours"));if(typeof a==="string"){out.textContent=a;return}
        const needs=[...b.querySelectorAll("[name=tsNeed]:checked")].map(x=>x.value);if(!needs.length){out.textContent="Pick at least one level of need you can teach.";return}
        e.target.disabled=true;out.textContent="Saving…";const ok=await saveTI(me.id,{availability:a,needs,max_students:Math.max(1,Math.min(200,+b.querySelector("#tsMax").value||15)),lesson_min:+b.querySelector("#tsLen").value||45,about:b.querySelector("#tsAbout").value.trim()||null});
        e.target.disabled=false;out.textContent=ok?"Saved. Admins see these hours when they book your students.":"";if(ok)repaintCal()})});
    return calendarPanel()+`<div class="pgrid2"><section class="ppanel"><h2>Weekly hours</h2><p class="tag">The hours you teach on each day of the week. Untick a day to take it off every week.</p><div id="thHours">${hoursHTML(ti)}</div>
        <h3>My teaching</h3><fieldset class="pfield"><legend>Levels of need I can teach</legend><div class="pneeds">${Object.entries(ASSESS.NEEDS).map(([k,[n,d]])=>`<label><input type="checkbox" name="tsNeed" value="${k}" ${ti.needs.includes(k)?"checked":""}><span><b>${n}</b><small>${d}</small></span></label>`).join("")}</div></fieldset>
        <div class="pgrid2 tight"><label class="pfield">Most students at once<input id="tsMax" type="number" min="1" max="200" value="${ti.max_students}"></label><label class="pfield">Usual lesson length<select id="tsLen">${[30,45,60,90].map(n=>`<option value="${n}" ${ti.lesson_min===n?"selected":""}>${n} minutes</option>`).join("")}</select></label></div>
        <label class="pfield">About me <small>(training and experience; admins see this)</small><textarea id="tsAbout" rows="3" maxlength="600">${esc(ti.about||"")}</textarea></label>
        <div class="pbtns"><button class="btn" id="tsSave">Save hours and teaching</button></div><p class="acctMsg" id="tsMsg"></p></section>
      <section class="ppanel"><h2>Blocked times</h2><p class="tag">Nothing can be booked in a blocked time. Block one day (a holiday or appointment) or the same time every week (like lunch). You can also tap the calendar.</p>
        <div id="thBlocks" data-tid="${esc(me.id)}"></div><h3>Block a time</h3><div id="thBlockForm">${blockFormHTML(1,isoDay(addDays(new Date(),1)),720)}</div><div class="pbtns"><button class="btn ghost" id="thBlockGo">Add block</button></div></section></div>`}
  // open lesson times for a tutor: working hours minus lessons and weekly blocks, starting every 15 minutes
  function freeSlots(t){const ti=tinfo(t.id),len=ti.lesson_min,booked=tlessons(t.id),blk=(ti.blocks||[]).filter(b=>b.d!=null),out=[];
    (ti.availability||[]).forEach(a=>{for(let m=a.s;m+len<=a.e;m+=15){if(booked.some(l=>l.weekday===a.d&&ovl(m,m+len,l.start_min,l.start_min+l.minutes)))continue;if(blk.some(b=>b.d===a.d&&(b.s==null||ovl(m,m+len,b.s,b.e))))continue;out.push({d:a.d,s:m,len})}});return out}
  const spread=sl=>{const out=[];sl.forEach(x=>{if(!out.some(o=>o.d===x.d&&Math.abs(o.s-x.s)<x.len))out.push(x)});return out};
  const PARTW={morning:[480,720],midday:[720,900],after:[900,1080],evening:[1080,1260]};
  const fitsPref=(sl,p)=>{if(!p)return true;const dOk=!p.days||!p.days.length||p.days.includes(sl.d),pOk=!p.parts||!p.parts.length||p.parts.some(k=>PARTW[k]&&sl.s>=PARTW[k][0]&&sl.s<PARTW[k][1]);return dOk&&pOk};
  function rankTutors(s){const ini=initialOf(s.k.id),need=(assessOf(s.k.id)[0]||ini||{}).need,pref=ini&&ini.preferences,taken=lessonsOf(s.k.id);
    return Object.values(cache.people).filter(p=>p.role==="tutor"&&(!s.k.org_id||!p.org_id||p.org_id===s.k.org_id)).map(t=>{const has=!!cache.tinfo[t.id],ti=tinfo(t.id);
      const n=cache.kids.filter(k=>k.tutor_id===t.id&&k.id!==s.k.id).length,open=ti.max_students-n,skill=!!need&&ti.needs.includes(need);
      const slots=spread(freeSlots(t).filter(x=>!taken.some(l=>l.weekday===x.d&&ovl(x.s,x.s+x.len,l.start_min,l.start_min+l.minutes)))),newDay=slots.filter(x=>!taken.some(l=>l.weekday===x.d)),pool=newDay.length?newDay:slots,fit=pool.filter(x=>fitsPref(x,pref));
      const score=has?Math.round((skill?40:0)+Math.min(30,fit.length*5)+(open>0?20*Math.min(1,open/5):0)+10*Math.max(0,1-n/ti.max_students)):0;
      const why=[need?(skill?`teaches ${ASSESS.NEEDS[need][0].toLowerCase()} need`:`not set up for ${ASSESS.NEEDS[need][0].toLowerCase()} need`):"",fit.length?`${fit.length} open time${fit.length===1?"":"s"} that suit the family`:slots.length?"open times, but none the family asked for":"no open times",open>0?`${open} place${open===1?"":"s"} free`:"full"].filter(Boolean);
      return {t,ti,has,n,open,slots:pool,fit,skill,score,why}}).sort((a,b)=>b.score-a.score)}
  function matchTutors(s){if(!s)return;const ini=initialOf(s.k.id),need=(assessOf(s.k.id)[0]||ini||{}).need,ranked=rankTutors(s),have=lessonsOf(s.k.id);
    const box=modal(`<h2>${have.length?`Book another lesson for ${esc(s.k.name)}`:`Match ${esc(s.k.name)} with a tutor`}</h2><p class="tag">${needTag(need)} need · Family's times: <b>${esc(prefText(ini&&ini.preferences))}</b>${have.length?` · Booked: ${esc(lessonsTextPlain(have))}`:""}</p>
      <p class="tag small">Ranked by: teaches this level of need (40 points), open times that suit the family (30), free places (20) and a lighter load (10). Pick a time to book a weekly lesson.${have.length?" Days the student already has a lesson are left out when there are other choices.":""}</p>
      ${ranked.length?ranked.map((r,i)=>`<section class="pmatch ${i===0&&r.score?"best":""}"><div class="pmatchhead"><div class="pscore" style="--p:${r.score}"><b>${r.score}</b><small>match</small></div><div><h3>${esc(pname(r.t))}${i===0&&r.score?` <span class="pstatus good">Best match</span>`:""}</h3><p class="tag">${r.has?esc(r.why.join(" · ")):"Hasn't set up a schedule yet"} · ${r.n} student${r.n===1?"":"s"}</p>${r.ti.about?`<p class="tag small">${esc(r.ti.about)}</p>`:""}</div></div>
        ${r.has?`<div class="pslots">${(r.fit.length?r.fit:r.slots).slice(0,10).map(x=>`<button class="pslot ${r.fit.length?"fit":""}" data-t="${esc(r.t.id)}" data-d="${x.d}" data-s="${x.s}" data-len="${x.len}">${ASSESS.DAYS[x.d]} ${tm(x.s)}</button>`).join("")||`<span class="tag">No open times.</span>`}</div>`:""}</section>`).join(""):`<p class="tag">No tutors in this organization yet.</p>`}
      <div class="pbtns"><button class="btn ghost" id="mtX">Close</button></div>`,true);
    box.classList.add("wide");box.querySelector("#mtX").addEventListener("click",closeModal);
    box.querySelectorAll(".pslot").forEach(b=>b.addEventListener("click",()=>{const t=cache.people[b.dataset.t],d=+b.dataset.d,m=+b.dataset.s,len=+b.dataset.len,first=nextOn(d);
      const c=modal(`<h2>Book a weekly lesson?</h2><p><b>${esc(s.k.name)}</b> with <b>${esc(pname(t))}</b>, ${DAYN[d]}s at ${tm(m)} for ${len} minutes.</p>
        <label class="pfield">First lesson<input type="date" id="bkFirst" value="${isoDay(first)}"></label><p class="tag">${s.k.tutor_id===t.id?"":`${esc(pname(t))} becomes ${esc(s.k.name)}'s tutor. `}You can message the family with the details next.</p>
        <p class="acctMsg" id="bkMsg"></p><div class="pbtns"><button class="btn" id="bkGo">Book it</button><button class="btn ghost" id="bkX">Back</button></div>`,true);
      c.querySelector("#bkX").addEventListener("click",closeModal);
      c.querySelector("#bkGo").addEventListener("click",async e=>{e.target.disabled=true;const day=c.querySelector("#bkFirst").value||isoDay(first);
        const {error}=await sb().rpc("schedule_lesson",{kid:s.k.id,tutor:t.id,wd:d,start_at:m,mins:len,first_day:day});
        if(error){e.target.disabled=false;c.querySelector("#bkMsg").textContent=error.message;return}closeAll();toast(`Booked: ${s.k.name} with ${pname(t)}, ${DAYN[d]}s at ${tm(m)}.`);await render(true);
        compose([{id:s.k.owner,name:pname(cache.people[s.k.owner])}],{kid:s.k,title:`Tell ${s.k.name}'s family`,note:"A suggested message is below. Change it as you like."});
        const ta=document.getElementById("pmBody");if(ta)ta.value=`Hi! ${s.k.name} has a weekly reading lesson with ${pname(t)} on ${DAYN[d]}s at ${tm(m)} (${len} minutes), starting ${new Date(day+"T12:00").toLocaleDateString()}.`})}))}
  function adminSchedule(){const orgName=id=>((cache.orgs||[]).find(o=>o.id===id)||{}).name||"";
    const tutors=Object.values(cache.people).filter(p=>p.role==="tutor").sort((a,b)=>orgName(a.org_id).localeCompare(orgName(b.org_id))||pname(a).localeCompare(pname(b)));calTutors=tutors.map(t=>t.id);
    const ready=cache.stats.filter(s=>{const i=initialOf(s.k.id);return i&&i.status==="approved"&&!lessonsOf(s.k.id).length}),waiting=cache.stats.filter(s=>{const i=initialOf(s.k.id);return i&&i.status==="submitted"}).length,noAssess=cache.stats.filter(s=>!assessOf(s.k.id).length).length;
    const one=cache.stats.filter(s=>lessonsOf(s.k.id).length===1).length,two=cache.stats.filter(s=>lessonsOf(s.k.id).length>=2).length;
    later(b=>b.querySelectorAll("[data-tcal]").forEach(x=>x.addEventListener("click",()=>{cal.tutor=x.dataset.tcal;repaintCal();document.getElementById("tcalPanel").scrollIntoView({behavior:"smooth",block:"start"})})));
    return `${calendarPanel()||`<section class="ppanel"><h2>Tutor calendars</h2><p class="tag">No tutors yet.</p></section>`}
      <section class="ppanel"><h2>Ready to schedule <small>${ready.length}</small></h2><p class="tag">Students whose initial assessment is approved and who have no weekly lesson yet. ${two} student${two===1?" has":"s have"} two or more lessons a week and ${one} ${one===1?"has":"have"} one.${waiting?` ${waiting} waiting for approval on the Assessments tab.`:""}${noAssess?` ${noAssess} still need${noAssess===1?"s":""} an initial assessment.`:""}</p>
        ${ready.length?`<div class="ptable scroll"><table class="stack"><thead><tr><th>Student</th><th>Need</th><th>Family's times</th><th>Best match</th><th></th></tr></thead><tbody>${ready.map(s=>{const i=initialOf(s.k.id),best=rankTutors(s)[0];return `<tr data-kid="${esc(s.k.id)}" tabindex="0"><td><span class="pwho">${(HEROES[s.k.avatar]||HEROES.kyle).svg}<b>${esc(s.k.name)}</b></span></td><td data-l="Need">${needTag(i.need)}</td><td data-l="Times">${esc(prefText(i.preferences))}</td><td data-l="Best match">${best&&best.score?`${esc(pname(best.t))} <small class="tag">(${best.score})</small>`:`<span class="tag">No tutor with open times</span>`}</td><td><button class="btn" data-match="${esc(s.k.id)}">Find a tutor</button></td></tr>`}).join("")}</tbody></table></div>`:`<p class="tag">Nobody is waiting.</p>`}</section>
      <section class="ppanel"><h2>Tutor availability <small>${tutors.length}</small></h2>${tutors.length?`<div class="ptable scroll"><table class="stack"><thead><tr><th>Tutor</th>${me.is_super&&!orgFilter?"<th>Organization</th>":""}<th>Teaches</th><th>Students</th><th>Lessons a week</th><th>Hours booked</th><th>Open lesson times</th><th></th></tr></thead><tbody>${tutors.map(t=>{const ti=cache.tinfo[t.id],n=cache.kids.filter(k=>k.tutor_id===t.id).length,ls=tlessons(t.id),free=ti?(ti.availability||[]).reduce((a,x)=>a+(x.e-x.s),0)/60:0,bk=ls.reduce((a,l)=>a+l.minutes,0)/60;
          return `<tr><td><b>${esc(pname(t))}</b></td>${me.is_super&&!orgFilter?`<td data-l="Organization">${esc(orgName(t.org_id))}</td>`:""}<td data-l="Teaches">${ti?ti.needs.map(needTag).join(" "):`<span class="tag">Not set up yet</span>`}</td><td data-l="Students">${n}${ti?` of ${ti.max_students}`:""}</td><td data-l="Lessons a week">${ls.length}</td><td data-l="Hours booked">${ti?`${Math.round(bk*10)/10} of ${Math.round(free*10)/10}`:"–"}</td><td data-l="Open times">${ti?spread(freeSlots(t)).length:"–"}</td><td><button class="linkbtn" data-tcal="${esc(t.id)}">Calendar</button></td></tr>`}).join("")}</tbody></table></div><p class="tag small">Tutors set their own hours and blocked times on their My schedule tab. You can change them here with Edit hours or by tapping the calendar.</p>`:`<p class="tag">No tutors yet.</p>`}</section>`}

  // ---------- Ask: questions about the data (chat.js) ----------
  function askTab(){if(!window.ASKBOT)return `<section class="pempty"><h2>Ask is loading</h2><p class="tag">Reload the page if this stays.</p></section>`;
    later(b=>ASKBOT.wire(b.querySelector("#askPanel"),askCtx()));return `<section class="ppanel askpanel" id="askPanel">${ASKBOT.html(askCtx())}</section>`}
  function askCtx(){return {cache,me,view,orgFilter,DAY,
    H:{esc,pname,tm,DAYN,isoDay,assessOf,initialOf,assessState,lessonsOf,tinfo,needTag,nextDue,planOf,morOf,inProgress,plansOn,shortDate,ago,STATUS,
      detail,planModal,matchTutors:id=>matchTutors(cache.byId[id]),
      openCal(tid,iso){tab="schedule";document.querySelectorAll("#dash .ptabs button").forEach(x=>x.classList.toggle("on",x.dataset.tab==="schedule"));cal.tutor=tid;if(iso){cal.day=new Date(iso+"T12:00");cal.view="day"}render();setTimeout(()=>{const p=document.getElementById("tcalPanel");if(p)p.scrollIntoView({behavior:"smooth",block:"start"})},50)}}}}

  // ---------- organizations (MOR super admin) ----------
  function adminOrgs(){const orgs=cache.orgs||[],people=Object.values(cache.people),t7=now()-7*DAY;
    later(b=>{b.querySelector("#orgNew").addEventListener("submit",async e=>{e.preventDefault();const n=b.querySelector("#orgName").value.trim();if(!n)return;const {error}=await sb().from("orgs").insert({name:n});if(error){toast(error.message);return}toast(`Created ${n}. Invite its first admin from People & roles.`);render(true)});
      b.querySelectorAll("[data-orgren]").forEach(x=>x.addEventListener("click",()=>{const o=orgs.find(o=>o.id===x.dataset.orgren);const box=modal(`<h2>Rename organization</h2><label class="pfield">Name<input id="orIn" maxlength="80" value="${esc(o.name)}"></label><div class="pbtns"><button class="btn" id="orGo">Save</button><button class="btn ghost" id="orX">Cancel</button></div>`);
        box.querySelector("#orX").addEventListener("click",closeModal);box.querySelector("#orGo").addEventListener("click",async()=>{const v=box.querySelector("#orIn").value.trim();if(!v)return;const {error}=await sb().from("orgs").update({name:v}).eq("id",o.id);if(error){toast(error.message);return}closeModal();render(true)})}));
      b.querySelectorAll("[data-orgdef]").forEach(x=>x.addEventListener("click",async()=>{await sb().from("orgs").update({is_default:false}).eq("is_default",true);const {error}=await sb().from("orgs").update({is_default:true}).eq("id",x.dataset.orgdef);if(error)toast(error.message);render(true)}));
      b.querySelectorAll("[data-orgview]").forEach(x=>x.addEventListener("click",()=>{orgFilter=x.dataset.orgview;tab="overview";open("admin")}))});
    return `<section class="ppanel"><div class="psecthead"><div><h2>Organizations <small>${orgs.length}</small></h2><p class="tag">Each organization has its own admins, tutors, families and students. Its admins only see their own organization. You see them all.${orgFilter?" One organization is selected above: choose All organizations to compare them.":""}</p></div>
      <form id="orgNew" class="prow"><input id="orgName" maxlength="80" placeholder="New organization name" aria-label="New organization name"><button class="btn">+ Create</button></form></div></section>
      <div class="porgs">${orgs.map(o=>{const ps=people.filter(p=>p.org_id===o.id),ks=cache.kids.filter(k=>k.org_id===o.id),ids=new Set(ks.map(k=>k.id)),wk=cache.plays.filter(p=>ids.has(p.kid_id)&&new Date(p.played_at)>t7),act=new Set(wk.map(p=>p.kid_id)).size;
        return `<section class="ppanel porg"><div class="psecthead"><div><h2>${esc(o.name)} ${o.is_default?`<span class="pstatus good">New sign-ups join here</span>`:""}</h2><p class="tag">Since ${esc(new Date(o.created_at).toLocaleDateString())}</p></div><div class="pbtnsrow"><button class="btn ghost" data-orgview="${esc(o.id)}">Open its dashboard</button><button class="linkbtn" data-orgren="${esc(o.id)}">Rename</button>${o.is_default?"":`<button class="linkbtn" data-orgdef="${esc(o.id)}">Make default</button>`}</div></div>
          <div class="pkpis">${kpi("Admins",ps.filter(p=>p.role==="admin").length)}${kpi("Tutors",ps.filter(p=>p.role==="tutor").length)}${kpi("Parents",ps.filter(p=>p.role==="parent").length)}${kpi("Students",ks.length,`${act} active this week`)}${kpi("Games this week",wk.length)}${kpi("Assessments",(cache.assess||[]).filter(a=>ids.has(a.kid_id)).length)}</div></section>`}).join("")}</div>`}

  // ---------- invites ----------
  const inviteLink=code=>`${location.origin}${location.pathname}?invite=${encodeURIComponent(code)}`;
  function inviteMail(inv){const role=inv.role==="admin"?"an admin":inv.role==="tutor"?"a tutor":"a parent";
    const sub="You're invited to Magic of Reading",body=`Hi${inv.name?" "+inv.name:""},\n\nYou're invited to join Magic of Reading as ${role}${inv.role==="parent"&&view==="tutor"?`. I'm your child's tutor, and this link connects your children to me so I can follow their progress`:""}.\n\nCreate your account with this link:\n${inviteLink(inv.code)}\n\nThe link works for 30 days.`;
    return `mailto:${encodeURIComponent(inv.email||"")}?subject=${encodeURIComponent(sub)}&body=${encodeURIComponent(body)}`}
  function inviteForm({tutorMode=false}={}){
    const box=modal(`<h2>${tutorMode?"Invite a family":"Invite someone"}</h2><p class="tag">${tutorMode?"They create an account with your link, and the children they add are connected to you.":"They create an account with the link and get the role you choose. Nothing is sent until you copy or email the link."}</p>
      <label class="pfield">Name <small>(optional)</small><input id="ivName" maxlength="60" autocomplete="off"></label>
      <label class="pfield">Email <small>(optional: only this address can use the invite)</small><input id="ivEmail" type="email" maxlength="200" autocomplete="off"></label>
      ${!tutorMode&&superOrgs()?`<label class="pfield">Organization<select id="ivOrg">${cache.orgs.map(o=>`<option value="${esc(o.id)}" ${o.id===(orgFilter||me.org_id)?"selected":""}>${esc(o.name)}</option>`).join("")}</select></label>`:""}
      ${tutorMode?"":`<label class="pfield">Role<select id="ivRole"><option value="parent">Parent</option><option value="tutor" selected>Tutor</option><option value="admin">Admin</option></select></label>`}
      <p class="acctMsg" id="ivMsg"></p><div class="pbtns"><button class="btn" id="ivGo">Create invite link</button><button class="btn ghost" id="ivX">Cancel</button></div>`);
    box.querySelector("#ivX").addEventListener("click",closeModal);setTimeout(()=>box.querySelector("#ivName").focus(),50);
    box.querySelector("#ivGo").addEventListener("click",async e=>{const email=box.querySelector("#ivEmail").value.trim(),name=box.querySelector("#ivName").value.trim(),out=box.querySelector("#ivMsg");
      if(email&&!/^\S+@\S+\.\S+$/.test(email)){out.textContent="Check the email address.";return}
      const row={role:tutorMode?"parent":box.querySelector("#ivRole").value,email:email||null,name:name||null};if(tutorMode)row.tutor_id=me.id;const io=box.querySelector("#ivOrg");if(io)row.org_id=io.value;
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
    const tree=(x,y,c)=>`<g class="mdeco" transform="translate(${x} ${y}) scale(.55)"><rect x="-4" y="-6" width="8" height="18" rx="2" fill="#8b5a2b"/><circle cy="-22" r="18" fill="${c}"/><circle cx="-12" cy="-12" r="12" fill="${c}"/><circle cx="12" cy="-12" r="12" fill="${c}"/></g>`;
    const ZN=["Pacific","Mountain","Central","Eastern"];
    const placed=[];const pins=Object.entries(groups).sort((a,b)=>a[1].n-b[1].n).map(([z,g],i)=>{const [x,y]=place(z),r=9+Math.sqrt(g.n/mx)*16,hw=(label(z).length+String(g.n).length+3)*4.6+14;let ly=y-r-16;if(placed.some(p=>Math.abs(p.x-x)<p.hw+hw&&Math.abs(p.y-ly)<28)&&y+r+18<505)ly=y+r+18;placed.push({x,y:ly,hw});
      return `<g class="mpin" style="--d:${(i*.15).toFixed(2)}s" tabindex="0"><title>${esc(label(z))}: ${g.n} sign-in${g.n===1?"":"s"} by ${g.users.size} ${g.users.size===1?"person":"people"}</title><circle class="mglow" cx="${x}" cy="${y}" r="${r+8}" fill="#ffe36b" opacity=".35"/><circle class="mdot" cx="${x}" cy="${y}" r="${r}" fill="#ffc93c" stroke="#c98a00" stroke-width="3"/><path class="mstar" transform="translate(${x} ${y}) scale(${(r/15).toFixed(2)})" d="M0-9l2.700 5.800 6.300.8-4.700 4.300 1.300 6.300L0 4.300l-5.600 2.900 1.300-6.300-4.700-4.300 6.300-.8z" fill="#fff"/><g transform="translate(${x} ${ly})"><rect class="mlab" x="${-hw}" y="-13" width="${hw*2}" height="24" rx="12" fill="#fff"/><text y="4" text-anchor="middle" font-family="Fredoka,sans-serif" font-weight="700" font-size="14" fill="#4a2a86">${esc(label(z))} · ${g.n}</text></g></g>`}).join("");
    const total=list.length,people=new Set(list.map(x=>x.user_id)).size;
    return `<div class="pmap"><svg viewBox="0 0 1000 520" role="img" aria-label="Map of sign-ins by region">
      <defs><linearGradient id="msky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5b4bc4"/><stop offset=".6" stop-color="#9a6fd6"/><stop offset="1" stop-color="#f4b8d4"/></linearGradient>
        ${LANDS.map((l,i)=>`<linearGradient id="mland${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${l.c1}"/><stop offset="1" stop-color="${l.c2}"/></linearGradient>`).join("")}<clipPath id="mclip"><path d="${d}"/></clipPath></defs>
      <rect class="msky" width="1000" height="520" fill="url(#msky)"/>
      <g class="mdeco" opacity=".55">${["#e2473f","#f28a1c","#ffc93c","#3fae4a","#2f8fd1","#8b47c9"].map((c,i)=>`<path d="M${150+i*12} 520 A${350-i*12} ${350-i*12} 0 0 1 ${850-i*12} 520" stroke="${c}" stroke-width="12" fill="none"/>`).join("")}</g>
      ${[...Array(26)].map((_,i)=>spark((i*137+40)%1000,(i*61+20)%160,.5+(i%3)*.25,(i%7)*.4)).join("")}
      ${cloud(30,80,1)}${cloud(880,70,1.2)}${cloud(560,470,.8)}
      <path class="mdeco" d="${d}" fill="#000" opacity=".12" transform="translate(6 9)"/>
      <g clip-path="url(#mclip)">${bands.map(([a,b,i])=>`<rect class="mband ${i%2?"odd":""}" x="${px(a)}" y="0" width="${px(b)-px(a)}" height="520" fill="url(#mland${i})"/>`).join("")}
        ${bands.slice(1).map(([a])=>`<path class="mline" d="M${px(a)} 0V520" stroke="#fff" stroke-width="3" stroke-dasharray="2 10" stroke-linecap="round" opacity=".8"/>`).join("")}
        ${[[-120,44],[-111,46],[-105,35],[-98,44],[-92,34],[-85,40],[-78,37],[-90,46],[-116,38],[-101,31]].map(([lo,la],i)=>tree(px(lo),py(la),["#3e9a4c","#2b8a7c","#7a5ac9","#e3a611"][Math.min(3,Math.floor((lo+125)/14.75))])).join("")}</g>
      <path class="mout" d="${d}" fill="none" stroke="#fff" stroke-width="4" stroke-linejoin="round"/>
      ${bands.map(([a,b,i])=>`<g class="mzone" transform="translate(${(px(a)+px(b))/2} 22)"><rect x="-62" y="-14" width="124" height="26" rx="13" fill="${LANDS[i].c1}" stroke="#fff" stroke-width="2"/><text y="5" text-anchor="middle" font-family="Fredoka,sans-serif" font-weight="700" font-size="14" fill="${LANDS[i].ink}">${ZN[i]} time</text></g>`).join("")}
      <g class="minset" transform="translate(60 418)"><rect width="190" height="92" rx="16" fill="#fff" opacity=".25"/><text x="10" y="84" font-family="Fredoka,sans-serif" font-size="12" font-weight="600" fill="#fff">Alaska</text></g>
      <g class="minset" transform="translate(310 432)"><rect width="84" height="78" rx="16" fill="#fff" opacity=".25"/><text x="10" y="70" font-family="Fredoka,sans-serif" font-size="12" font-weight="600" fill="#fff">Hawaii</text></g>
      <g class="mdeco" transform="translate(930 120) scale(.9)"><rect x="-40" y="-60" width="80" height="60" fill="#fdf3ff"/><rect x="-52" y="-84" width="24" height="84" fill="#fff"/><rect x="28" y="-84" width="24" height="84" fill="#fff"/><rect x="-14" y="-100" width="28" height="100" fill="#fff"/><path d="M-56-84l16-26 16 26zM24-84l16-26 16 26z" fill="#4d7fe0"/><path d="M-18-100l18-30 18 30z" fill="#e2473f"/><path d="M-10 0v-22a10 10 0 0 1 20 0V0z" fill="#8b5a2b"/></g>
      ${pins}
      ${!total?`<text x="500" y="260" text-anchor="middle" font-family="Fredoka,sans-serif" font-weight="700" font-size="22" fill="#4a2a86">No sign-ins yet in this period</text>`:""}
    </svg>
    <div class="pmapfoot"><span><b>${total}</b> sign-in${total===1?"":"s"} by <b>${people}</b> ${people===1?"person":"people"}</span>${Object.keys(away).length?`<span class="paway"><span class="onlyplay">Faraway lands</span><span class="onlypro">Other time zones</span>: ${Object.entries(away).map(([z,g])=>`<b>${esc(label(z))}</b> ${g.n}`).join(" · ")}</span>`:""}<span class="tag small">Placed by each device's time zone, so a marker covers a whole region.</span></div></div>`}

  return {
    look,loadSettings,
    async onSignIn(profile,{interactive,resumingKid}={}){me=profile;cache=null;if(!me)return;try{await fetchUnread()}catch(e){}if(unreadList.length&&!resumingKid)inbox();if(!$("#landing").hidden)C().paintLanding()},
    unread:()=>unreadList.length,inbox,open,toast,
    reset(){me=null;unreadList=[];cache=null;view="";closeModal()}
  };
})();
