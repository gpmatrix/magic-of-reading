// Magic of Reading: the live assessment, assessor's side. Shows what the student sees, the marks and notes only the
// assessor sees, the video call, and a sound clip of each answer. The test's words come from the assess_content table
// (staff only, never in this repository); each assessment is one assess_sessions row, saved as the assessor works.
window.LIVEASSESS=(()=>{
  const {esc,sym,plain,screenHTML}=LIVELINK,CONTENT="dcu-1",KEEP_DAYS=90;
  const SYMBOLS="ă ĕ ĭ ŏ ŭ ā ē ī ō ū / [ ]".split(" ");
  let host=null,shut=null,cache=null;
  const missing=e=>e&&(/assess_(content|sessions)/.test(e.message||"")&&/exist|schema|find/.test(e.message||"")||e.code==="42P01"||e.code==="PGRST205");
  async function content(sb){if(cache)return {body:cache};const {data,error}=await sb.from("assess_content").select("*").eq("id",CONTENT);
    if(error)return {error,missing:missing(error)};if(!data||!data.length)return {missing:true};cache=data[0].body;return {body:cache}}

  // ---------- marks and totals ----------
  // every mark an item can have: [key, label, right answer if it is a yes/no question]
  const marksOf=x=>x.m.flatMap((m,i)=>[[String(i),m.l,m.yn]].concat(m.sm?[[i+"s","Suffix meaning"]]:[]));
  const right=(mk,v)=>v==null?null:mk[2]?(v===mk[2]?1:0):v;
  // an item counts once: right when every mark given on it is right (repeat tries of sight words don't count against it)
  function itemScore(s,x,r){if(!r||!r.m)return null;const ms=s.key==="sight"?marksOf(x).slice(0,1):marksOf(x),v=ms.map(k=>right(k,r.m[k[0]])).filter(a=>a!=null);return v.length?(v.every(a=>a===1)?1:0):null}
  const itemsOf=s=>(s.groups||[]).flatMap(g=>g.items);
  function tally(s,list,st){let score=0,max=0;list.forEach(x=>{const v=itemScore(s,x,st.items[x.id]);if(v!=null){max++;score+=v}});return {score,max,total:list.length}}
  const errCount=(st,k,body)=>{let n=0;body.sections.filter(s=>s.err==="read").forEach(s=>itemsOf(s).forEach(x=>{const r=st.items[x.id];if(r&&r.e&&r.e[k])n++}));return n};
  const spellCount=(st,k)=>Object.values(st.spell).filter(r=>r&&r.e&&r.e[k]).length;
  const correct=f=>f.read===""||f.read==null?"":Math.max(0,(+f.read||0)-(+f.errors||0));
  function totals(body,st){const o={},by=k=>body.sections.find(s=>s.key===k),put=(k,ts)=>{const score=ts.reduce((a,t)=>a+t.score,0),max=ts.reduce((a,t)=>a+t.max,0);if(max)o[k]={score,max}};
    put("sounds",[tally(by("phono"),itemsOf(by("phono")),st)]);put("phon",body.sections.filter(s=>s.rate).map(s=>tally(s,itemsOf(s),st)));
    put("sight",[tally(by("sight"),itemsOf(by("sight")),st)]);put("decode",[tally(by("nonsense"),itemsOf(by("nonsense")),st)]);
    const f=st.flu.find(f=>correct(f)!=="");if(f){const w=correct(f);o.fluency={wcpm:w,read:+f.read,errors:+f.errors||0,seconds:60,accuracy:+f.read?Math.round(w/+f.read*100):0,passage:f.title||""};if(+f.wpmGrade)o.fluency.benchmark=+f.wpmGrade}
    const p=["sounds","phon","sight","decode"].filter(k=>o[k]).map(k=>o[k].score/o[k].max);o.composite=p.length?Math.round(p.reduce((a,b)=>a+b,0)/p.length*100):null;return o}

  // the part-by-part results for the summary report: names and totals only, never the test's words
  function detail(body,st0){const st=Object.assign(blank(),st0||{}),S=body.sections,by=k=>S.find(x=>x.key===k),groups=(k,pre)=>by(k).groups.map(g=>{const t=tally(by(k),g.items,st);return [g.label,t.score,t.max,"",pre+g.label]}).filter(r=>r[2]);
    const f=st.flu.find(x=>correct(x)!=="")||st.flu.find(x=>x&&(x.level||x.comp))||{};
    return {skills:S.filter(s=>s.rate).map(s=>{const t=tally(s,itemsOf(s),st),r=st.rate[s.key];return [s.title,t.score,t.max,r?((S.find(x=>x.scale)||{scale:[]}).scale[r-1]||""):"",s.title]}).filter(r=>r[2]||r[3]),
      phonograms:groups("phono","Phonograms "),nonsense:groups("nonsense",""),sight:groups("sight","Sight words "),
      readErrors:body.errors.map(e=>[e[1]+"s",errCount(st,e[0],body)]).filter(e=>e[1]),spellErrors:body.errors.map(e=>[e[1]+"s",spellCount(st,e[0])]).filter(e=>e[1]),
      writing:itemsOf(by("writing")).map(x=>{const r=st.items[x.id];if(!r)return null;const v=[r.m&&r.m[0]===1?"right":r.m&&r.m[0]===0?"needs work":"",r.n,(r.f||{}).Reversed&&"reversed "+r.f.Reversed].filter(Boolean).join(", ");return v?[x.c.replace(/^(Write|Say) (your |the )?/,"").replace(/^./,c=>c.toUpperCase())+(/^Say /.test(x.c)?", aloud":""),v]:null}).filter(Boolean),
      fluency:{level:f.level||"",comp:f.comp||""},notes:st.sum.notes||"",assessor:st.sum.assessor||""}}
  async function detailFor(sb,state){const c=await content(sb);return c.body?detail(c.body,state):null}

  const blank=()=>({items:{},rate:{},order:{},form:{},checks:{},flu:[{},{}],spell:{},read:{},sp:{},sum:{},notes:{},opts:{consent:false,rec:true},prefs:{days:[],parts:[]},need:null,pos:{s:0,i:0}});

  // ---------- open: continue, start new, or explain what is missing ----------
  async function start({kid,sb,toast=t=>alert(t),onSaved,me="",fallback}){
    close();shell(`<div class="lvbox"><p>Opening…</p></div>`);
    const c=await content(sb);if(!host)return;
    if(c.missing||c.error){host.innerHTML=`<div class="lvbox"><h2>${c.missing?"The DCU assessment isn't set up yet":"Couldn't open the assessment"}</h2><p>${c.missing?"The super admin needs to run the DCU assessment setup file once in the Supabase SQL Editor.":esc(c.error.message)}</p><div class="pbtnsrow"><button class="btn ghost" data-x>Close</button>${fallback?`<button class="btn" data-std>Use the standard screener</button>`:""}</div></div>`;
      host.querySelector("[data-x]").onclick=close;const f=host.querySelector("[data-std]");if(f)f.onclick=()=>{close();fallback()};return}
    const {data:open,error}=await sb.from("assess_sessions").select("*").eq("kid_id",kid.id).eq("status","open").order("started_at",{ascending:false});if(!host)return;
    if(error){host.innerHTML=`<div class="lvbox"><h2>Couldn't open the assessment</h2><p>${esc(error.message)}</p><button class="btn" data-x>Close</button></div>`;host.querySelector("[data-x]").onclick=close;return}
    const go=row=>run({kid,sb,toast,onSaved,me,body:c.body,row});
    const fresh=async()=>{const st=blank();st.form.name=kid.name||"";st.form.grade=kid.grade||"";st.form.date=today();const {data,error}=await sb.from("assess_sessions").insert({kid_id:kid.id,content_id:CONTENT,code:LIVELINK.code(),state:st}).select().single();if(error)return toast("Could not start: "+error.message);if(host)go(data)};
    if(!open||!open.length)return fresh();
    host.innerHTML=`<div class="lvbox"><h2>${esc(kid.name)} has an unfinished assessment</h2><p>Started ${esc(new Date(open[0].started_at).toLocaleString([],{dateStyle:"medium",timeStyle:"short"}))}. Your marks, notes and recordings are saved.</p><div class="pbtnsrow"><button class="btn" data-c>Continue it</button><button class="btn ghost" data-n>Start a new one</button><button class="btn ghost" data-x>Close</button></div></div>`;
    host.querySelector("[data-c]").onclick=()=>go(open[0]);host.querySelector("[data-n]").onclick=fresh;host.querySelector("[data-x]").onclick=close}
  // full results of a finished assessment, with every note and recording
  async function review({kid,assessmentId,sb,toast=t=>alert(t)}){close();shell(`<div class="lvbox"><p>Opening…</p></div>`);
    const c=await content(sb),{data,error}=await sb.from("assess_sessions").select("*").eq("assessment_id",assessmentId);if(!host)return;
    if(!c.body||error||!data||!data.length){host.innerHTML=`<div class="lvbox"><h2>No detailed results</h2><p>${esc(error?error.message:"The word-by-word notes for this assessment were deleted or can't be opened with this account.")}</p><button class="btn" data-x>Close</button></div>`;host.querySelector("[data-x]").onclick=close;return}
    run({kid,sb,toast,body:c.body,row:data[0],done:true})}
  const today=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`};
  function shell(html){host=document.createElement("div");host.className="lv";host.setAttribute("role","dialog");host.setAttribute("aria-modal","true");host.setAttribute("aria-label","Assessment");host.innerHTML=html;document.body.appendChild(host);document.body.classList.add("asxopen")}
  function close(){if(shut){const f=shut;shut=null;f()}if(host){host.remove();host=null;document.body.classList.remove("asxopen")}}

  // ---------- the assessor's screen ----------
  function run({kid,sb,toast,onSaved,me,body,row,done=false}){
    const st=Object.assign(blank(),row.state||{}),S=body.sections,name=kid.name||"The student",bk="mor_live_"+row.id;
    if(!done)try{const b=JSON.parse(localStorage.getItem(bk));if(b&&b.t>Date.parse(row.updated_at))Object.assign(st,b.st)}catch(e){}
    let pos=done?{s:S.length-1,i:0}:{s:Math.min(st.pos.s||0,S.length-1),i:st.pos.i||0},list=done,screen={v:"wait"},shown=true,showMarks=true,alive=true;
    const $=q=>host.querySelector(q),$$=q=>[...host.querySelectorAll(q)],sec=()=>S[pos.s];
    host.innerHTML=`<div class="lvin"><header class="lvhead"><div><p class="tag">${esc(body.name)} · ${esc(name)}${done?` · finished ${esc(new Date(row.finished_at||row.updated_at).toLocaleDateString())}`:""}</p><h2 id="lvTitle" tabindex="-1"></h2></div><span class="lvsave" id="lvSave" role="status"></span>${done?"":`<button class="btn" id="lvComplete">Mark complete</button>`}<button class="btn ghost" id="lvClose">${done?"Close":"Save and close"}</button></header>
      <nav class="lvnav" id="lvNav" aria-label="Parts of the assessment"></nav><main class="lvmain" id="lvMain"></main>${done?"":`<aside class="lvside" id="lvSide"></aside>`}</div>`;
    if(done)host.firstChild.classList.add("lvfin");

    // ----- saving -----
    let dirty=false,timer=0,saving=null;const saveMsg=t=>{const e=$("#lvSave");if(e)e.textContent=t};
    function touch(){dirty=true;st.pos={s:pos.s,i:pos.i};try{localStorage.setItem(bk,JSON.stringify({t:Date.now(),st}))}catch(e){}saveMsg("Saving…");clearTimeout(timer);timer=setTimeout(save,1000)}
    async function save(){clearTimeout(timer);if(saving)await saving;if(!dirty)return true;dirty=false;
      saving=(async()=>{let error;try{({error}=await sb.from("assess_sessions").update({state:JSON.parse(JSON.stringify(st)),updated_at:new Date().toISOString()}).eq("id",row.id))}catch(e){error=e}
        if(error){dirty=true;if(alive&&host){saveMsg("Not saved yet, trying again…");clearTimeout(timer);timer=setTimeout(save,5000)}return false}
        if(!dirty)try{localStorage.removeItem(bk)}catch(e){}if(host)saveMsg(dirty?"Saving…":"All changes saved");return true})();
      const ok=await saving;saving=null;return ok}

    // ----- the link to the student -----
    let link=null,student=null,waiting=null,cam=null,mic=null,win=null,callState="none",retry=0,note="";
    const student1=()=>student&&{to:student.id};
    const push=()=>{if(link&&student)link.send("screen",Object.assign({s:shown?screen:{v:"hidden"}},student1()))};
    function setScreen(s){screen=s;const m=$("#lvMirror");if(m)m.innerHTML=screenHTML(shown?screen:{v:"hidden"});push()}
    function connect(){link=LIVELINK.connect({sb,code:row.code,on:{
        open(ok){if(ok){note="";link.send("teacher")}else note="Connecting to the student link…";side()},
        message(m){if(m.t==="hello"){const h={id:m.from,here:!!m.here,cam:!!m.cam,mic:!!m.mic};
              if(student&&student.id===h.id){push();return}
              if(h.here&&win&&!win.closed){admit(h);return}
              link.send("wait",{to:h.id});if(!waiting||waiting.id!==h.id){waiting=h;side()}}
          else if(m.t==="bye"){if(student&&student.id===m.from){clipStop();student=null;callState="none";link.hangup();side();clipStart()}else if(waiting&&waiting.id===m.from){waiting=null;side()}}},
        stream(){attach()},
        call(s){callState=s;if(s==="connected"){retry=0;clipStart()}
          if(s==="failed"&&student&&!student.here&&retry<3){retry++;setTimeout(()=>{if(alive&&student&&callState==="failed")link.offer(student.id)},1500)}side()}}})}
    function admit(h){clipStop();student=h;waiting=null;retry=0;push();if(!h.here){callState="connecting";link.offer(h.id)}side();clipStart()}
    async function camera(){try{const s=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true},video:{width:{ideal:640},height:{ideal:480}}});if(!alive){s.getTracks().forEach(t=>t.stop());return}cam=s}
      catch(e){try{cam=await navigator.mediaDevices.getUserMedia({audio:true})}catch(e2){toast("Allow the camera and microphone for this site in the browser, then try again.");return}}
      link.setLocal(cam);if(student&&!student.here)link.offer(student.id);side()}
    async function sameRoom(){win=window.open(url(true),"mor_student","width=1100,height=800");if(!win){toast("The browser blocked the student window. Allow pop-ups for this site, then try again.");return}await roomMic();side();clipStart()}
    async function roomMic(){if(cam||mic)return;try{mic=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:true}})}catch(e){toast("The microphone is blocked, so answers won't be recorded.")}}
    const url=here=>new URL("student.html",location.href.split(/[?#]/)[0]).href+"#c="+row.code+(here?"&here=1":"");

    // ----- sound clips -----
    let rec=null,ctx=null,meter=null,queue=[],uploading=false,playing=null,dropped=0;
    function source(){if(student&&!student.here){const r=link&&link.remote;return callState==="connected"&&r?r.getAudioTracks()[0]:null}
      if(!student&&!(win&&!win.closed))return null;const s=mic||cam;return s?s.getAudioTracks()[0]:null}
    const clipKey=()=>{const s=sec();if(s.type==="items"){const x=item();return x&&x.id}if(s.type==="fluency")return "fluency-"+(fluForm+1);return null};
    function clipStart(){clipStop();if(done||!alive||!st.opts.consent||!st.opts.rec||list)return recTag();const key=clipKey(),t=key&&source();if(!t||t.readyState!=="live"||!window.MediaRecorder)return recTag();
      const type=["audio/webm;codecs=opus","audio/mp4","audio/ogg"].find(x=>MediaRecorder.isTypeSupported(x));let r;try{r=new MediaRecorder(new MediaStream([t]),{mimeType:type,audioBitsPerSecond:32000})}catch(e){console.warn("record",e);return recTag()}
      const parts=[],t0=Date.now();r.ondataavailable=e=>{if(e.data.size)parts.push(e.data)};
      r.onstop=()=>{const ms=Date.now()-t0;if(ms<900||!parts.length||r.discard)return;const mt=(type||r.mimeType||"audio/webm").split(";")[0];queue.push({key,ms,path:`${row.id}/${key}-${t0}.${mt==="audio/mp4"?"m4a":mt==="audio/ogg"?"ogg":"webm"}`,blob:new Blob(parts,{type:mt})});upload()};
      r.start();rec=r;recTag()}
    function clipStop(){if(rec&&rec.state!=="inactive"){try{rec.stop()}catch(e){}}rec=null}
    async function upload(){if(uploading)return;uploading=true;
      while(queue.length){const q=queue[0];let error;try{({error}=await sb.storage.from("assess-audio").upload(q.path,q.blob,{contentType:q.blob.type}))}catch(e){error=e}
        if(error&&q.tries&&/exist/i.test(error.message||""))error=null; // an earlier try got through
        if(error){q.tries=(q.tries||0)+1;if(q.tries>5){queue.shift();dropped++;recTag();continue}recTag();await new Promise(r=>setTimeout(r,3000));continue}
        queue.shift();const c=st.clips||(st.clips={});(c[q.key]||(c[q.key]=[])).push({p:q.path,s:Math.round(q.ms/1000)});touch();if(host&&alive){clipsBox(q.key);recTag()}}
      uploading=false}
    function recTag(){const e=$("#lvRec");if(!e)return;const on=!!rec;e.className="lvrec "+(on?"on":"");
      e.textContent=dropped?`${dropped} clip${dropped===1?"":"s"} could not be saved`:on?"Recording this answer":!st.opts.consent?"Recording is off until a parent agrees":!st.opts.rec?"Recording is off":list?"Recording pauses in the list view":source()?"Recording starts with the next word":"Recording starts when the student joins"}
    function clipsBox(key){const b=$(`[data-clips="${key}"]`);if(!b)return;const c=(st.clips||{})[key]||[];b.innerHTML=c.map((x,i)=>`<span class="lvclip"><button data-play="${esc(x.p)}" aria-label="Play recording ${i+1}">▶ ${x.s}s</button><button data-del="${i}" aria-label="Delete recording ${i+1}">✕</button></span>`).join("");
      b.querySelectorAll("[data-play]").forEach(p=>p.onclick=async()=>{const {data,error}=await sb.storage.from("assess-audio").createSignedUrl(p.dataset.play,600);if(error)return toast("Could not play it: "+error.message);if(playing)playing.pause();playing=new Audio(data.signedUrl);playing.play().catch(()=>toast("This browser can't play that recording."))});
      b.querySelectorAll("[data-del]").forEach(d=>d.onclick=async()=>{if(!d.classList.contains("armed")){d.classList.add("armed");d.textContent="Delete?";return}const x=c[+d.dataset.del],{error}=await sb.storage.from("assess-audio").remove([x.p]);if(error)return toast("Could not delete it: "+error.message);c.splice(c.indexOf(x),1);touch();clipsBox(key)})}

    // ----- right column: the call -----
    function side(){const a=$("#lvSide");if(!a||!alive)return;const far=student&&!student.here,live=student||win&&!win.closed;
      a.innerHTML=`<section class="lvcard">${far?`<video id="lvVid" autoplay playsinline></video>`:""}${cam?`<video id="lvMe" class="lvme" autoplay playsinline muted></video>`:""}
        <p class="lvstate ${student&&(student.here||callState==="connected")?"good":""}">${note||(waiting?"":!student?live?"Student window is open":`Waiting for ${esc(name)} to open the link`:student.here?"Student window connected":callState==="connected"?`${esc(name)} is connected${student.mic?"":" (no microphone)"}`:callState==="failed"?"The video call can't connect. The words still work.":"Connecting the video…")}</p>
        ${waiting?`<div class="lvwait"><b>Someone opened the student link</b><button class="btn" id="lvLet">Let them in</button></div>`:""}
        <div class="lvbtns">${!cam?`<button class="btn" id="lvCam">Turn on my camera and mic</button>`:`<button class="btn ghost" id="lvMute">${cam.getAudioTracks().some(t=>t.enabled)?"Mute me":"Unmute me"}</button>`}${far&&callState!=="connected"&&callState!=="connecting"?`<button class="btn ghost" id="lvRe">Try the call again</button>`:""}</div></section>
        ${student?"":`<section class="lvcard"><h3>Student on another device</h3><p>Send this link to the family. They open it on a laptop or tablet; no sign-in needed.</p><button class="btn" id="lvCopy">Copy student link</button></section>
        <section class="lvcard"><h3>Same room or screen share</h3><p>Opens the student's window on this computer. Drag it to a second screen, or share it in a call.</p><button class="btn ghost" id="lvRoom">Open student window</button></section>`}
        <section class="lvcard"><h3>Sound recording</h3><label class="lvcheck"><input type="checkbox" id="lvConsent" ${st.opts.consent?"checked":""}><span>A parent agreed to recording the student's voice</span></label><label class="lvcheck"><input type="checkbox" id="lvAuto" ${st.opts.rec?"checked":""} ${st.opts.consent?"":"disabled"}><span>Record each answer automatically</span></label><p class="lvrec" id="lvRec"></p></section>`;
      attach();recTag();const on=(q,f)=>{const e=$(q);if(e)e.onclick=f};
      on("#lvLet",()=>admit(waiting));on("#lvCam",camera);on("#lvRe",()=>{retry=0;link.offer(student.id)});on("#lvRoom",sameRoom);
      on("#lvMute",()=>{cam.getAudioTracks().forEach(t=>t.enabled=!t.enabled);side()});
      on("#lvCopy",async e=>{const b=e.currentTarget;st.opts.shared=true;touch();try{await navigator.clipboard.writeText(url());b.textContent="Copied";setTimeout(()=>{b.textContent="Copy student link"},1800)}catch(x){prompt("Copy this link:",url())}});
      $("#lvConsent").onchange=e=>{st.opts.consent=e.target.checked;if(st.opts.consent)st.opts.consentAt=new Date().toISOString();touch();if(!st.opts.consent&&rec){rec.discard=true}clipStop();side();clipStart()};
      $("#lvAuto").onchange=e=>{st.opts.rec=e.target.checked;touch();clipStop();clipStart()}}
    function attach(){const v=$("#lvVid"),m=$("#lvMe");if(v&&link&&link.remote&&v.srcObject!==link.remote){v.srcObject=link.remote;v.play().catch(()=>{})}if(m&&m.srcObject!==cam)m.srcObject=cam}

    // ----- navigation -----
    const order=s=>{const all=(s.groups||[]).flatMap((g,gi)=>g.items.map(x=>({x,g:gi}))),o=st.order[s.key];return o&&o.length===all.length?o.map(i=>all[i]):all};
    const item=()=>{const o=order(sec());return o[pos.i]&&o[pos.i].x};
    const doneIn=s=>s.type==="items"?itemsOf(s).filter(x=>itemScore(s,x,st.items[x.id])!=null).length:0;
    function nav(){let part="";$("#lvNav").innerHTML=S.map((s,i)=>{const h=s.part!==part?`<h4>${esc(part=s.part)}</h4>`:"";const n=itemsOf(s).length,d=doneIn(s);return `${h}<button data-s="${i}" class="${i===pos.s?"on":""} ${n&&d===n?"full":""}" ${i===pos.s?`aria-current="step"`:""}><span>${esc(s.title)}</span>${n?`<small>${d}/${n}</small>`:""}</button>`}).join("");
      $$("#lvNav [data-s]").forEach(b=>b.onclick=()=>go(+b.dataset.s,0));const on=$("#lvNav .on");if(on)on.scrollIntoView({block:"nearest",inline:"nearest"})}
    function go(s,i){clipStop();const moved=s!==pos.s;pos={s:Math.max(0,Math.min(S.length-1,s)),i};if(!done)touch();draw();if(moved){$("#lvMain").scrollTop=0;$("#lvTitle").focus({preventScroll:true})}clipStart()}
    const next=()=>pos.i+1<order(sec()).length&&sec().type==="items"&&!list?go(pos.s,pos.i+1):go(pos.s+1,0);
    const prev=()=>{if(sec().type==="items"&&pos.i>0&&!list)return go(pos.s,pos.i-1);const p=pos.s-1;if(p>=0)go(p,S[p].type==="items"&&!list?order(S[p]).length-1:0)};
    const foot=(label)=>`<footer class="lvfoot"><button class="btn ghost" data-prev ${pos.s===0&&pos.i===0?"disabled":""}>Back</button>${pos.s<S.length-1?`<button class="btn" data-next>${label||"Next part"}</button>`:""}</footer>`;
    function draw(){const s=sec();$("#lvTitle").textContent=s.title;nav();({form:formView,checks:checksView,items:list?listView:itemView,fluency:fluView,spelling:spellView,summary:sumView})[s.type](s);
      $$("[data-prev]").forEach(b=>b.onclick=prev);$$("[data-next]").forEach(b=>b.onclick=next);recTag()}
    const field=(o,[k,l,t],save=true)=>{const v=o[k]==null?"":o[k],a=`data-f="${k}"`;
      return `<label class="pfield ${t==="area"?"wide":""}">${esc(l)}${t==="area"?`<textarea ${a} rows="2" maxlength="2000">${esc(v)}</textarea>`:t==="yn"?`<select ${a}><option value=""></option>${["Yes","No"].map(x=>`<option ${v===x?"selected":""}>${x}</option>`).join("")}</select>`:t==="grade"?`<select ${a}><option value="">Choose…</option>${ASSESS.GRADES.map(g=>`<option value="${g}" ${v===g?"selected":""}>${ASSESS.gradeName(g)}</option>`).join("")}</select>`:`<input ${a} type="${t}" ${t==="number"?`min="0" max="999"`:`maxlength="300"`} autocomplete="off" value="${esc(v)}">`}</label>`};
    const bind=(root,o,f)=>root.querySelectorAll("[data-f]").forEach(e=>e.addEventListener("input",()=>{o[e.dataset.f]=e.value;touch();f&&f(e.dataset.f)}));

    // ----- information and warning signs -----
    function formView(s){setScreen({v:"wait"});$("#lvMain").innerHTML=`<div class="lvform">${s.fields.map(f=>field(st.form,f)).join("")}</div><section class="lvcard soft">${s.consent.map(t=>`<p>${esc(t)}</p>`).join("")}</section><div class="lvform">${s.fields2.map(f=>field(st.form,f)).join("")}</div>${foot()}`;bind($("#lvMain"),st.form)}
    function checksView(s){setScreen({v:"wait"});const n=()=>Object.values(st.checks).filter(Boolean).length;
      $("#lvMain").innerHTML=`<p class="tag">${esc(s.source)}</p><p class="asxask">${esc(s.ask)}</p><p class="lvcount" id="lvN"></p>${s.lists.map((l,li)=>{const sub=l.length>2?l[1]:"",items=l[l.length-1];return `<h3>${esc(l[0])}</h3>${sub?`<p><i>${esc(sub)}</i></p>`:""}<div class="lvsigns">${items.map((t,i)=>t[0]==="#"?`<p>${esc(t.slice(1))}</p>`:`<label class="lvcheck ${t[0]===">"?"sub":""}"><input type="checkbox" data-c="${li}:${i}" ${st.checks[li+":"+i]?"checked":""}><span>${esc(t.replace(/^>/,""))}</span></label>`).join("")}</div>`}).join("")}
        <details class="pmore"><summary>${esc(s.factsTitle)}</summary>${s.facts.map(([h,p,l])=>`<h4>${esc(h)}</h4>${p?`<p>${esc(p)}</p>`:""}${l.length?`<ul>${l.map(x=>`<li>${esc(x)}</li>`).join("")}</ul>`:""}`).join("")}</details>${foot()}`;
      const c=()=>{$("#lvN").textContent=`${n()} checked`};c();$$("[data-c]").forEach(e=>e.onchange=()=>{st.checks[e.dataset.c]=e.checked;touch();c()})}

    // ----- one item at a time -----
    const itemScreen=(s,x)=>s.screen==="listen"?{v:"listen"}:s.screen==="write"?{v:"task",kind:x.s==="say"?"say":"write",text:x.c}:{v:"card",text:s.marksToggle&&!showMarks?plain(x.c):x.c,ask:s.key==="phono"?"What sound does this make?":s.key==="nonsense"?"Read this made-up word.":"Read this word."};
    const R=id=>st.items[id]||(st.items[id]={m:{}});
    const tone=(s,x)=>{const v=itemScore(s,x,st.items[x.id]);return v==null?(st.items[x.id]&&st.items[x.id].n?"noted":""):v?"yes":"no"};
    const markBtns=(x,mk,r)=>{const v=r.m[mk[0]];return `<div class="lvmark"><span>${sym(mk[1])}${mk[2]?` <small>answer: ${mk[2]}</small>`:""}</span><div>${(mk[2]?[["yes","Yes"],["no","No"]]:[[1,"✓"],[0,"✗"]]).map(([k,l])=>{const on=v===k,good=mk[2]?k===mk[2]:k===1;return `<button data-m="${mk[0]}" data-v="${k}" class="${on?(good?"on yes":"on no"):""}" aria-pressed="${on}" aria-label="${mk[2]?l:k===1?"Right":"Missed"}: ${esc(mk[1].replace(/~/g,""))}">${l}</button>`}).join("")}</div></div>`};
    const errBtns=r=>`<div class="lverrs" role="group" aria-label="Type of error">${body.errors.map(([k,n,d])=>`<button data-e="${k}" class="${r.e&&r.e[k]?"on":""}" aria-pressed="${!!(r.e&&r.e[k])}" title="${esc(d)}"><b>${k}</b> ${esc(n)}</button>`).join("")}</div>`;
    const setMark=(x,k,v)=>{const r=R(x.id),val=v==="1"?1:v==="0"?0:v;if(r.m[k]===val)delete r.m[k];else r.m[k]=val;touch()};
    const rating=s=>s.rate?`<fieldset class="lvrate"><legend>Overall for ${esc(s.title)}</legend>${S[S.length-1].scale.map((t,i)=>`<button data-r="${i+1}" class="${st.rate[s.key]===i+1?"on":""}" aria-pressed="${st.rate[s.key]===i+1}"><b>${i+1}</b> ${esc(t)}</button>`).join("")}</fieldset>`:"";
    const bindRate=s=>$$("[data-r]").forEach(b=>b.onclick=()=>{const v=+b.dataset.r;st.rate[s.key]=st.rate[s.key]===v?null:v;touch();$$("[data-r]").forEach(y=>{const on=+y.dataset.r===st.rate[s.key];y.classList.toggle("on",on);y.setAttribute("aria-pressed",on)})});
    const tools=s=>`<div class="lvtools"><button class="linkbtn" id="lvList">${list?"One at a time":"See the whole list"}</button>${/mix up order/i.test(s.ask)&&!list?`<button class="linkbtn" id="lvMix">${st.order[s.key]?"Use the printed order":"Mix up the order"}</button>`:""}${s.marksToggle&&!list?`<button class="linkbtn" id="lvVow">${showMarks?"Hide vowel marks from the student":"Show vowel marks to the student"}</button>`:""}</div>`;
    const bindTools=s=>{const on=(q,f)=>{const e=$(q);if(e)e.onclick=f};on("#lvList",()=>{list=!list;clipStop();draw();clipStart()});
      on("#lvMix",()=>{if(st.order[s.key])delete st.order[s.key];else{const n=itemsOf(s).length,o=[...Array(n).keys()];for(let i=n-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[o[i],o[j]]=[o[j],o[i]]}st.order[s.key]=o}go(pos.s,0)});
      on("#lvVow",()=>{showMarks=!showMarks;draw()})};
    let watch=0,t0=0;
    function itemView(s){const o=order(s);pos.i=Math.min(pos.i,o.length-1);const x=item(),r=R(x.id),ms=marksOf(x),g=s.groups[o[pos.i].g],inG=o.filter(y=>y.g===o[pos.i].g);clearInterval(watch);
      const sight=s.key==="sight",one=ms.length===1&&!ms[0][2];
      $("#lvMain").innerHTML=`<div class="lvask"><p class="asxask">${esc(s.ask)}${s.example?` <span><b>Example:</b> ${esc(s.example)}</span>`:""}</p>${tools(s)}</div>
        ${s.groups.length>1?`<div class="lvgroups">${s.groups.map((y,gi)=>`<button data-g="${gi}" class="${gi===o[pos.i].g?"on":""}">${esc(y.label)}</button>`).join("")}</div>`:""}
        <div class="lvstrip">${inG.map(y=>{const i=o.indexOf(y);return `<button data-i="${i}" class="${tone(s,y.x)} ${i===pos.i?"on":""}" aria-label="Item ${i+1}">${s.screen==="card"?sym(y.x.p):i+1}</button>`}).join("")}</div>
        <div class="lvpair"><section class="lvsee"><header><b>${esc(name)} sees</b><button class="linkbtn" id="lvShow">${shown?"Hide their screen":"Show it again"}</button>${sight?`<button class="linkbtn" id="lvSpell">Hide the word for spelling</button>`:""}</header><div class="lvmirror" id="lvMirror"></div></section>
        <section class="lvyou"><header><b>Only you see</b><span class="tag">${pos.i+1} of ${o.length}${g.label?` · ${esc(g.label)}`:""}</span></header>
          ${s.screen==="listen"?`<p class="lvsay">${sym(x.p)}</p>`:`<p class="lvsay sm">${x.no?x.no+". ":""}${sym(x.p)}</p>`}${x.a?`<p class="lvans">Answer: <b>${sym(x.a)}</b></p>`:""}
          ${one?`<div class="lvbig"><button data-m="0" data-v="1" class="${r.m[0]===1?"on yes":""}" aria-pressed="${r.m[0]===1}">✓ Right</button><button data-m="0" data-v="0" class="${r.m[0]===0?"on no":""}" aria-pressed="${r.m[0]===0}">✗ Missed</button></div>`:`<div class="lvmarks ${sight?"six":""}">${ms.map(m=>markBtns(x,m,r)).join("")}</div>${ms.some(m=>m[2])||sight?"":`<button class="btn ghost" id="lvAll">✓ All right</button>`}`}
          <label class="lvnote">Pronunciation notes<input id="lvNote" maxlength="600" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(r.n||"")}" placeholder="What did they say?"></label>
          <div class="lvsyms" role="group" aria-label="Insert a symbol">${SYMBOLS.map(c=>`<button data-sym="${c}">${c}</button>`).join("")}</div>
          ${s.err?errBtns(r):""}
          ${(x.f||[]).length?`<div class="lvform">${x.f.map(f=>`<label class="pfield">${esc(f)}<input data-x="${esc(f)}" maxlength="120" value="${esc((r.f||{})[f]||"")}"></label>`).join("")}${x.f.includes("Time")?`<button class="btn ghost" id="lvWatch">Start the timer</button>`:""}</div>`:""}
          <div class="lvclips" data-clips="${x.id}"></div></section></div>
        <footer class="lvfoot"><button class="btn ghost" data-prev ${pos.s===0&&pos.i===0?"disabled":""}>Back</button><span class="tag lvkeys">Keys: 1 right, 0 missed, N notes, Enter next</span><button class="btn" data-next>${pos.i+1<o.length?"Next":"Next part"}</button></footer>${rating(s)}`;
      setScreen(itemScreen(s,x));clipsBox(x.id);bindTools(s);bindRate(s);
      $$("[data-g]").forEach(b=>b.onclick=()=>go(pos.s,o.findIndex(y=>y.g===+b.dataset.g)));$$("[data-i]").forEach(b=>b.onclick=()=>go(pos.s,+b.dataset.i));
      const mark=(k,v)=>{setMark(x,k,v);keep()};
      $$("[data-m]").forEach(b=>b.onclick=()=>mark(b.dataset.m,b.dataset.v));const all=$("#lvAll");if(all)all.onclick=()=>{ms.forEach(m=>{r.m[m[0]]=1});touch();keep()};
      const nt=$("#lvNote");nt.oninput=()=>{r.n=nt.value;touch()};nt.onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();next()}};
      $$("[data-sym]").forEach(b=>{b.onmousedown=e=>e.preventDefault();b.onclick=()=>{const a=nt.selectionStart,z=nt.selectionEnd;nt.setRangeText(b.dataset.sym,a,z,"end");nt.focus();r.n=nt.value;touch()}});
      $$("[data-e]").forEach(b=>b.onclick=()=>{r.e=r.e||{};r.e[b.dataset.e]=!r.e[b.dataset.e];touch();b.classList.toggle("on",r.e[b.dataset.e]);b.setAttribute("aria-pressed",r.e[b.dataset.e])});
      $$("[data-x]").forEach(e=>e.oninput=()=>{r.f=r.f||{};r.f[e.dataset.x]=e.value;touch()});
      const w=$("#lvWatch");if(w)w.onclick=()=>{const f=$(`[data-x="Time"]`);if(watch){clearInterval(watch);watch=0;w.textContent="Start the timer";f.dispatchEvent(new Event("input"));return}t0=Date.now();w.textContent="Stop the timer";watch=setInterval(()=>{const n=Math.floor((Date.now()-t0)/1000);f.value=`${Math.floor(n/60)}:${String(n%60).padStart(2,"0")}`},250)};watch=0;
      $("#lvShow").onclick=()=>{shown=!shown;$("#lvShow").textContent=shown?"Hide their screen":"Show it again";setScreen(screen)};
      const sp=$("#lvSpell");if(sp)sp.onclick=()=>setScreen({v:"hidden",text:"Listen, then spell the word."})}
    // redraw after a mark without losing the student's screen or the running recording
    function keep(){const s=screen,y=$("#lvMain").scrollTop,f=document.activeElement&&document.activeElement.dataset?document.activeElement.dataset.m+"|"+document.activeElement.dataset.v:"";itemView(sec());$$("[data-prev]").forEach(b=>b.onclick=prev);$$("[data-next]").forEach(b=>b.onclick=next);nav();if(JSON.stringify(s)!==JSON.stringify(screen))setScreen(s);$("#lvMain").scrollTop=y;const b=$$("[data-m]").find(b=>b.dataset.m+"|"+b.dataset.v===f);if(b)b.focus({preventScroll:true})}
    function listView(s){if(!done)setScreen({v:"wait"});
      $("#lvMain").innerHTML=`<div class="lvask"><p class="asxask">${esc(s.ask)}</p>${tools(s)}</div>${s.groups.map(g=>{const t=tally(s,g.items,st);return `<h3>${esc(g.label||"All items")} <small>${t.max?`${t.score} of ${t.max} right`:"not marked"}</small></h3><div class="lvlist">${g.items.map(x=>{const r=st.items[x.id]||{m:{}};return `<div class="lvrow ${tone(s,x)}"><div><b>${x.no?x.no+". ":""}${sym(x.p)}</b>${x.a?`<small>${sym(x.a)}</small>`:""}</div><div class="lvms">${marksOf(x).map(m=>{const v=r.m[m[0]],ok=right(m,v);return v==null?"":`<span class="${ok?"yes":"no"}">${marksOf(x).length>1?sym(m[1])+" ":""}${m[2]?esc(v):ok?"✓":"✗"}</span>`}).join("")}</div><div class="lvn">${esc(r.n||"")}${r.e?body.errors.filter(e=>r.e[e[0]]).map(e=>` <em>${esc(e[1])}</em>`).join(""):""}${r.f?Object.entries(r.f).filter(e=>e[1]).map(([k,v])=>` <em>${esc(k)}: ${esc(v)}</em>`).join(""):""}</div><div class="lvclips" data-clips="${x.id}"></div></div>`}).join("")}</div>`}).join("")}${rating(s)}${foot()}`;
      itemsOf(s).forEach(x=>{if(((st.clips||{})[x.id]||[]).length)clipsBox(x.id)});bindTools(s);bindRate(s)}

    // ----- one-minute reading -----
    let fluForm=0,minute=0,lastMode=false;
    function fluView(s){const f=st.flu[fluForm]||(st.flu[fluForm]={}),words=(f.text||"").trim().split(/\s+/).filter(Boolean);clearInterval(minute);minute=0;setScreen(words.length&&f.show?{v:"story",title:f.title||"",text:f.text}:{v:"hidden",text:"Get ready to read a story."});
      $("#lvMain").innerHTML=`<p class="asxask">${esc(s.ask)}</p><div class="lvgroups">${[...Array(s.forms)].map((_,i)=>`<button data-ff="${i}" class="${i===fluForm?"on":""}">Story ${i+1}</button>`).join("")}</div>
        <div class="lvform">${field(f,s.fields[0])}${field(f,s.fields[1])}${field(f,s.fields[2])}</div>
        <details class="pmore" ${words.length?"":"open"}><summary>Story text (optional)</summary><label class="pfield wide">Paste the story to show it on the student's screen and count words for you<textarea id="lvStory" rows="5" maxlength="12000">${esc(f.text||"")}</textarea></label><button class="btn ghost" id="lvUse">Use this text</button></details>
        <div class="lvtimer"><b id="lvT">60</b><button class="btn" id="lvGo">Start the minute</button>${words.length?`<button class="btn ghost" id="lvShowS">${f.show?"Hide the story":"Show the story to the student"}</button><button class="btn ghost ${lastMode?"on":""}" id="lvLast" aria-pressed="${lastMode}">Mark the last word read</button>`:""}</div>
        ${words.length?`<p class="tag">${lastMode?"Tap the last word the student read.":"Tap each word they misread. Tap again to undo."}</p><p class="asxpassage">${words.map((w,i)=>`<span data-w="${i}" class="${(f.err||{})[i]?"err":""} ${f.last===i?"last":f.last!=null&&i>f.last?"after":""}">${esc(w)}</span>`).join(" ")}</p>`:""}
        <div class="lvform">${s.fields.slice(3).map(x=>field(f,x)).join("")}</div><p class="asxres"><b id="lvC"></b> Words read correctly in 1 min.</p>
        <label class="pfield wide">Notes<textarea data-f="notes" rows="3" maxlength="2000">${esc(f.notes||"")}</textarea></label><div class="lvclips" data-clips="fluency-${fluForm+1}"></div>${foot()}`;
      const c=()=>{const v=correct(f);$("#lvC").textContent=v===""?"–":v};c();bind($("#lvMain"),f,c);clipsBox("fluency-"+(fluForm+1));
      const re=()=>{fluView(s);$$("[data-prev]").forEach(b=>b.onclick=prev);$$("[data-next]").forEach(b=>b.onclick=next)};
      $$("[data-ff]").forEach(b=>b.onclick=()=>{clipStop();fluForm=+b.dataset.ff;lastMode=false;re();clipStart()});
      $("#lvUse").onclick=()=>{const v=$("#lvStory").value.trim();if(v!==f.text){f.text=v;f.err={};f.last=null}f.show=!!v;touch();re()};
      const sh=$("#lvShowS");if(sh)sh.onclick=()=>{f.show=!f.show;touch();re()};const la=$("#lvLast");if(la)la.onclick=()=>{lastMode=!lastMode;re()};
      const sum=()=>{f.errors=Object.entries(f.err||{}).filter(([i,v])=>v&&(f.last==null||+i<=f.last)).length;if(f.last!=null)f.read=f.last+1;touch()};
      $$("[data-w]").forEach(w=>w.onclick=()=>{const i=+w.dataset.w;if(lastMode){f.last=i;lastMode=false;sum();re();return}f.err=f.err||{};f.err[i]=!f.err[i];w.classList.toggle("err",f.err[i]);sum();$(`[data-f="errors"]`).value=f.errors;c()});
      $("#lvGo").onclick=()=>{if(minute){clearInterval(minute);minute=0;$("#lvT").textContent="60";$("#lvGo").textContent="Start the minute";return}const b=Date.now();$("#lvGo").textContent="Stop";minute=setInterval(()=>{const t=$("#lvT");if(!t){clearInterval(minute);minute=0;return}const n=60-Math.floor((Date.now()-b)/1000);t.textContent=Math.max(0,n);if(n<=0){clearInterval(minute);minute=0;t.textContent="Time!";$("#lvGo").textContent="Start again";if(words.length){lastMode=true;re();$("#lvT").textContent="Time!"}}},200)}}

    // ----- spelling (written on paper today; a drawing pad can take the place of the "wrote" box later) -----
    function spellView(s){setScreen({v:"hidden",text:"Get your paper and pencil."});
      $("#lvMain").innerHTML=`<p class="asxask">${esc(s.ask)}</p>${s.lists.map(([l,n],li)=>`<h3>${esc(l)}</h3><div class="lvspell">${[...Array(n)].map((_,i)=>{const k=li+"-"+(i+1),r=st.spell[k]||{};return `<div class="lvsp" data-k="${k}" data-n="${i+1}"><b>${i+1}</b><input data-sw="w" maxlength="60" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Word ${i+1} you say" placeholder="Word you say" value="${esc(r.w||"")}"><input data-sw="t" maxlength="60" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Word ${i+1} they wrote" placeholder="They wrote" value="${esc(r.t||"")}"><div class="lvyn"><button data-ok="1" class="${r.ok===1?"on yes":""}" aria-label="Right">✓</button><button data-ok="0" class="${r.ok===0?"on no":""}" aria-label="Wrong">✗</button></div><div class="lvees">${body.errors.map(([e,nm])=>`<button data-se="${e}" class="${r.e&&r.e[e]?"on":""}" title="${esc(nm)}" aria-label="${esc(nm)}" aria-pressed="${!!(r.e&&r.e[e])}">${e}</button>`).join("")}</div></div>`}).join("")}</div>`).join("")}<p class="tag">${body.errors.map(e=>`${e[0]}=${e[1].toLowerCase()}`).join(", ")}</p>${foot()}`;
      $$(".lvsp").forEach(d=>{const get=()=>st.spell[d.dataset.k]||(st.spell[d.dataset.k]={});
        d.addEventListener("focusin",()=>{const w={v:"task",kind:"write",text:"Write word number "+d.dataset.n};if(JSON.stringify(w)!==JSON.stringify(screen))setScreen(w)});
        d.querySelectorAll("[data-sw]").forEach(e=>e.oninput=()=>{get()[e.dataset.sw]=e.value;touch()});
        d.querySelectorAll("[data-ok]").forEach(b=>b.onclick=()=>{const r=get(),v=+b.dataset.ok;r.ok=r.ok===v?null:v;touch();d.querySelectorAll("[data-ok]").forEach(y=>y.className=r.ok===+y.dataset.ok?(r.ok?"on yes":"on no"):"")});
        d.querySelectorAll("[data-se]").forEach(b=>b.onclick=()=>{const r=get();r.e=r.e||{};r.e[b.dataset.se]=!r.e[b.dataset.se];touch();b.classList.toggle("on",r.e[b.dataset.se]);b.setAttribute("aria-pressed",r.e[b.dataset.se])})})}

    // ----- the summary form, filled in from the marks -----
    function sumView(s){if(!done)setScreen({v:"wait"});const by=k=>S.find(x=>x.key===k),t=totals(body,st),flu=st.flu.find(f=>correct(f)!=="")||{},cardOf=c=>itemsOf(by("phono")).find(x=>x.p.toLowerCase()===c.toLowerCase());
      const line=(l,v)=>`<div class="lvline"><span>${esc(l)}</span><b>${v===""||v==null?"–":esc(v)}</b></div>`,W=k=>{const x=itemsOf(by("writing")).find(y=>y.p===k),r=st.items[x.id]||{m:{}};return [r.m[0]===1?"✓":r.m[0]===0?"✗":"",r.n,(r.f||{}).Reversed&&"reversed: "+r.f.Reversed,(r.f||{}).Time&&"time "+r.f.Time].filter(Boolean).join(" · ")};
      const concept=(set,m,c,i)=>{const k=m+":"+i,x=set==="read"&&cardOf(c),a=x?itemScore(by("phono"),x,st.items[x.id]):null,own=st[set][k],v=own!=null?own:a;return `<button data-k="${set}|${k}" class="${v===1?"yes":v===0?"no":""}" aria-label="${esc(c)}: ${v===1?"knows it":v===0?"needs work":"not marked"}">${esc(c)}${v===1?" ✓":v===0?" ✗":""}</button>`};
      const grid=set=>s.concepts.map(([m,cs])=>`<div class="lvconc"><b>${esc(m)}</b><div>${cs.map((c,i)=>concept(set,m,c,i)).join("")}</div></div>`).join("");
      $("#lvMain").innerHTML=`<div class="lvsum">
        <section class="lvcard"><h3>Student</h3>${line("Name",st.form.name)}${line("D.O.B",st.form.dob)}${line("Age",st.form.age)}${line("Grade",ASSESS.gradeName(st.form.grade))}${st.mor?line("MOR Level","MOR "+(+st.mor)):""}${line("School",st.form.school)}${line("IEP or 504",[st.form.iep&&"IEP: "+st.form.iep,st.form.s504&&"504: "+st.form.s504].filter(Boolean).join(", "))}${line("Homeschool",st.form.home)}${line("Warning signs checked",Object.values(st.checks).filter(Boolean).length)}</section>
        <section class="lvcard"><h3>Writing</h3>${line("Writing Name",W("NAME"))}${line("Writing Numbers",W("WRITE THE NUMBERS"))}${line("Writing Alphabet, uppercase",W("WRITE THE ALPHABET (UPPERCASE)"))}${line("Writing Alphabet, lowercase",W("WRITE THE ALPHABET (LOWERCASE)"))}${line("Alphabet Orally",W("ALPHABET ORALLY"))}${line("Days of Week Orally",W("DAYS OF THE WEEK ORALLY"))}${line("Months of Year Orally",W("MONTHS OF THE YEAR ORALLY"))}</section>
        <section class="lvcard"><h3>Phonemic Awareness/Auditory</h3><p class="tag">${s.scale.map((x,i)=>`${i+1}=${esc(x)}`).join("  ")}</p>${S.filter(x=>x.rate).map(x=>{const y=tally(x,itemsOf(x),st);return line(x.title,[st.rate[x.key],y.max?`${y.score} of ${y.max}`:""].filter(Boolean).join(" · "))}).join("")}</section>
        <section class="lvcard"><h3>Nonsense Word Reading</h3>${by("nonsense").groups.map(g=>{const y=tally(by("nonsense"),g.items,st);return line(g.label,y.max?`${y.score} of ${y.max}`:"")}).join("")}<h3>Sight Words</h3>${by("sight").groups.map(g=>{const y=tally(by("sight"),g.items,st);return line(g.label,y.max?`${y.score} of ${y.max}`:"")}).join("")}</section>
        <section class="lvcard"><h3>Common Reading Error Patterns</h3>${body.errors.map(e=>line(e[1]+"s",errCount(st,e[0],body)||"")).join("")}<h3>Common Spelling Error Patterns</h3>${body.errors.map(e=>line(e[1]+"s",spellCount(st,e[0])||"")).join("")}</section>
        <section class="lvcard"><h3>Fluency</h3>${line("A-Z Level",flu.level)}${line("Words Per Min",correct(flu))}${line("Grade Level",flu.grade)}${line("Comprehension",flu.comp)}<div class="lvform one">${field(st.sum,["dibels","DIBELS","text"])}${field(st.sum,["sight","MOR Sight Word Level","text"])}</div></section></div>
        <h3>Phoneme/Grapheme Knowledge (Visual Card Deck)</h3><p class="tag">Filled in from the cards where they match. Tap to change: right, needs work, blank.</p><div id="lvK1">${line("Consonants",(()=>{const c=itemsOf(by("phono")).slice(0,41).filter(x=>/^[bcdfghjklmnpqrstvwxyz]$/.test(x.p)),y=tally(by("phono"),c,st);return y.max?`${y.score} of ${y.max}`:""})())}${grid("read")}</div>
        <h3>Spelling</h3><div id="lvK2">${grid("sp")}</div>
        <label class="pfield wide">Assessment Notes<textarea data-f="notes" rows="6" maxlength="8000">${esc(st.sum.notes||"")}</textarea></label><div class="lvform">${field(st.sum,["assessor","DCU Assessor Name","text"])}</div>
        ${done?retention():`<section class="lvcard soft"><h3>For the student's profile</h3><p class="tag">These help match a tutor.</p><fieldset class="pfield"><legend>Level of need</legend><div class="asxneeds">${Object.entries(ASSESS.NEEDS).map(([k,[n,d]])=>`<label class="${st.need===k?"on":""}"><input type="radio" name="lvNeed" value="${k}" ${st.need===k?"checked":""}><b>${n}</b><small>${d}</small></label>`).join("")}</div></fieldset>
          <fieldset class="pfield"><legend>When can the family do lessons?</legend><div class="asxdays">${ASSESS.DAYS.map((d,i)=>`<label><input type="checkbox" data-pd="${i}" ${st.prefs.days.includes(i)?"checked":""}>${d}</label>`).join("")}</div><div class="asxdays">${ASSESS.PARTS.map(([k,n,h])=>`<label><input type="checkbox" data-pp="${k}" ${st.prefs.parts.includes(k)?"checked":""}>${n} <small>${h}</small></label>`).join("")}</div></fieldset>
          <p>${t.composite==null?"Nothing is marked yet.":`Overall: <b>${t.composite}%</b> right, averaged over phonemic awareness, phonograms, nonsense words and sight words (only what you marked). The dashboards use this number; it isn't on the DCU form.`}</p></section>`}
        <p class="tag">**${esc(body.disclaimer)}</p>${done?foot():`<footer class="lvfoot"><button class="btn ghost" data-prev>Back</button><button class="btn" id="lvFinish">Mark complete</button></footer>`}`;
      bind($("#lvMain"),st.sum);
      $$("[data-k]").forEach(b=>b.onclick=()=>{const [set,k]=b.dataset.k.split("|"),cur=b.classList.contains("yes")?1:b.classList.contains("no")?0:null;st[set][k]=cur===1?0:cur===0?2:1;touch();const m=$("#lvMain"),y=m.scrollTop;sumView(s);$$("[data-prev]").forEach(b=>b.onclick=prev);$$("[data-next]").forEach(b=>b.onclick=next);m.scrollTop=y});
      $$("[name=lvNeed]").forEach(x=>x.onchange=()=>{st.need=x.value;touch();$$(".asxneeds label").forEach(l=>l.classList.toggle("on",l.contains(x)))});
      $$("[data-pd]").forEach(x=>x.onchange=()=>{st.prefs.days=$$("[data-pd]:checked").map(y=>+y.dataset.pd);touch()});$$("[data-pp]").forEach(x=>x.onchange=()=>{st.prefs.parts=$$("[data-pp]:checked").map(y=>y.dataset.pp);touch()});
      const fin=$("#lvFinish");if(fin)fin.onclick=complete;const wipe=$("#lvWipe");if(wipe)wipe.onclick=()=>wipeClips(wipe)}
    const clipCount=()=>Object.values(st.clips||{}).reduce((a,c)=>a+c.length,0);
    function retention(){const end=new Date(Date.parse(row.started_at)+KEEP_DAYS*864e5),n=clipCount();return n?`<section class="lvcard soft"><h3>Recordings</h3><p>${n} sound clip${n===1?"":"s"}. The DCU form says the assessment is kept for 3 months, which ${end<new Date()?"ended":"ends"} ${esc(end.toLocaleDateString())}.</p><button class="btn ghost" id="lvWipe">Delete all recordings</button></section>`:""}
    async function wipeClips(b){if(!b.classList.contains("armed")){b.classList.add("armed");b.textContent="Delete them for good?";return}b.disabled=true;const ps=Object.values(st.clips||{}).flat().map(c=>c.p);
      for(let i=0;i<ps.length;i+=100){const {error}=await sb.storage.from("assess-audio").remove(ps.slice(i,i+100));if(error){b.disabled=false;return toast("Could not delete them: "+error.message)}}st.clips={};touch();await save();draw();toast("Recordings deleted.")}
    // parts with something left to do: [title, what is left]
    const undone=()=>S.map(s=>{if(s.type==="items"){const n=itemsOf(s).length,d=doneIn(s);return d<n?[s.title,d?`${d} of ${n} marked`:"not started"]:null}
      if(s.type==="fluency")return st.flu.some(f=>correct(f)!=="")?null:[s.title,"not started"];if(s.type==="spelling")return Object.values(st.spell).some(r=>r&&(r.w||r.t||r.ok!=null))?null:[s.title,"not started"];return null}).filter(Boolean);
    // ask before finishing: what is left, and the level of need
    function complete(){const left=undone(),d=document.createElement("div");d.className="lvask2";d.innerHTML=`<div class="lvbox" role="alertdialog" aria-modal="true" aria-labelledby="lvCT"><h2 id="lvCT">Mark ${esc(name)}'s assessment complete?</h2>
        ${left.length?`<p>${left.length} part${left.length===1?" isn't":"s aren't"} finished. You can still mark it complete; the admin will see this list.</p><ul class="lvleft">${left.map(([a,b])=>`<li><span>${esc(a)}</span><small>${esc(b)}</small></li>`).join("")}</ul>`:`<p>Every part is done.</p>`}
        <fieldset class="pfield"><legend>Level of need</legend><div class="asxneeds">${Object.entries(ASSESS.NEEDS).map(([k,[n,x]])=>`<label class="${st.need===k?"on":""}"><input type="radio" name="lvNeed2" value="${k}" ${st.need===k?"checked":""}><b>${n}</b><small>${x}</small></label>`).join("")}</div></fieldset>
        <label class="pfield">MOR Level <small>(the level the student is working in)</small><select id="lvMor"><option value="">Not set</option>${ASSESS.morOpts(st.mor||kid.mor_level)}</select></label>
        <p class="acctMsg" id="lvMsg" role="alert"></p><div class="pbtnsrow"><button class="btn" id="lvYes">${left.length?"Mark complete anyway":"Mark complete"}</button><button class="btn ghost" id="lvNo">Keep working</button></div></div>`;
      host.appendChild(d);const q=x=>d.querySelector(x);q("#lvNo").onclick=()=>{d.remove();draw()};q("#lvNo").focus();
      d.querySelectorAll("[name=lvNeed2]").forEach(x=>x.onchange=()=>{st.need=x.value;touch();d.querySelectorAll(".asxneeds label").forEach(l=>l.classList.toggle("on",l.contains(x)))});
      q("#lvYes").onclick=()=>{const t=totals(body,st);st.mor=+q("#lvMor").value||null;touch();if(st.mor)t.mor=st.mor;if(left.length)t.incomplete=left;finish(q("#lvYes"),t)}}
    async function finish(b,t){const msg=$("#lvMsg");if(!st.need){msg.textContent="Choose a level of need.";return}
      b.disabled=true;msg.textContent="Saving…";clipStop();await new Promise(r=>setTimeout(r,200));for(let i=0;i<40&&(queue.length||uploading);i++){msg.textContent="Saving the last recordings…";await new Promise(r=>setTimeout(r,500))}
      if(!await save()){b.disabled=false;msg.textContent="Could not save. Check the internet connection and try again.";return}
      const grade=st.form.grade||null;let id=row.assessment_id;
      if(!id){const {data,error}=await sb.from("assessments").insert({kid_id:kid.id,kind:"initial",version:CONTENT,grade,scores:t,level:st.sum.sight||null,need:st.need,notes:null,progress:null,preferences:st.prefs}).select().single();if(error){b.disabled=false;msg.textContent="Could not save: "+error.message;return}id=row.assessment_id=data.id}
      const {error}=await sb.from("assess_sessions").update({status:"done",assessment_id:id,finished_at:new Date().toISOString()}).eq("id",row.id);if(error){b.disabled=false;msg.textContent="Could not finish: "+error.message+". Try again.";return}
      try{await sb.from("assess_reports").update({data:detail(body,st)}).eq("assessment_id",id)}catch(e){}
      if(grade&&grade!==kid.grade){try{await sb.rpc("set_grade",{kid:kid.id,g:grade})}catch(e){}}
      if(st.mor&&st.mor!==kid.mor_level){try{await sb.rpc("set_mor_level",{kid:kid.id,lvl:st.mor})}catch(e){}}
      setScreen({v:"done"});await new Promise(r=>setTimeout(r,400));close();toast(`Saved. ${name}'s assessment is waiting for an admin to approve it.`);onSaved&&onSaved({id,kid_id:kid.id})}

    // ----- open and close -----
    function keys(e){if(!host||host.querySelector(".lvask2")||e.ctrlKey||e.metaKey||e.altKey||/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName))return;if(sec().type!=="items"||list)return;
      if(e.key==="1"||e.key==="0"){const x=item(),r=R(x.id),ms=marksOf(x);if(ms.some(m=>m[2]))return;(sec().key==="sight"?ms.slice(0,1):ms).forEach(m=>{r.m[m[0]]=+e.key});touch();keep();e.preventDefault()}
      else if(e.key==="ArrowRight"||e.key==="Enter"&&e.target.tagName!=="BUTTON"){next();e.preventDefault()}else if(e.key==="ArrowLeft"){prev();e.preventDefault()}else if(e.key==="n"||e.key==="N"){$("#lvNote").focus();e.preventDefault()}}
    const leave=e=>{if(dirty||queue.length||rec){clipStop();save();e.preventDefault();e.returnValue=""}};
    document.addEventListener("keydown",keys);addEventListener("beforeunload",leave);
    shut=()=>{alive=false;clipStop();clearInterval(watch);clearInterval(minute);if(dirty)save();document.removeEventListener("keydown",keys);removeEventListener("beforeunload",leave);if(playing)playing.pause();if(link)link.close();[cam,mic].forEach(s=>s&&s.getTracks().forEach(t=>t.stop()));if(win&&!win.closed)setTimeout(()=>{try{win.close()}catch(e){}},2500)};
    const cb=$("#lvComplete");if(cb)cb.onclick=complete;
    // opened by mistake: nothing marked or typed and the link never shared
    const untouched=()=>!Object.values(st.items).some(r=>Object.keys(r.m||{}).length||r.n||r.e||r.f)&&!Object.values(st.checks).some(Boolean)&&!Object.keys(st.rate).length&&!Object.keys(st.spell).length&&!Object.keys(st.read).length&&!Object.keys(st.sp).length&&!st.sum.notes&&!st.need&&!st.opts.shared&&!st.opts.consent&&!clipCount()&&!st.flu.some(f=>f&&Object.values(f).some(v=>v&&typeof v==="string"))&&!Object.entries(st.form).some(([k,v])=>v&&!["name","grade","date"].includes(k));
    $("#lvClose").onclick=async()=>{if(!done&&untouched()){dirty=false;clearTimeout(timer);clipStop();if(saving)await saving;await sb.from("assess_sessions").delete().eq("id",row.id);try{localStorage.removeItem(bk)}catch(e){}close();if(onSaved)onSaved();return}const b=$("#lvClose");clipStop();b.disabled=true;await new Promise(r=>setTimeout(r,150));for(let i=0;i<20&&(queue.length||uploading);i++)await new Promise(r=>setTimeout(r,300));const ok=done&&!dirty||await save();if(!ok&&!b.classList.contains("armed")){b.disabled=false;b.classList.add("armed");b.textContent="Not saved online. Close anyway?";return}close();if(!done&&onSaved)onSaved()};
    if(!done){if(!st.sum.assessor&&me)st.sum.assessor=me;connect();side()}draw();if(done)saveMsg("")}
  return {start,review,totals,detailFor,ID:CONTENT};
})();
