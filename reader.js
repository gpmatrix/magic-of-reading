// Magic of Reading: the end-of-level home reader. A short story unlocks when a quest land is complete (or a tutor
// assigns one). The child reads aloud; the browser's speech recognition follows along, highlights each word,
// and helps when the child gets stuck. The reading is recorded and shared with the tutor and parent, and a
// parent signs off. Works without listening (a grown-up taps tricky words) and for guests (practice only).
window.READER=(()=>{
  const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  // land keys match LANDS in index.html (f, p, s, r)
  const STORIES=[
    {id:"f1",land:"f",title:"The Big Red Ball",text:"I see a big red ball. It can go up. It can go down. Look! The ball is in the tree. Come and help me. We can jump and get it. Here it is! My little dog said, \"Woof!\" and ran away with the ball. Funny dog! Come back here!"},
    {id:"p1",land:"p",title:"Fox in the Mud",text:"A red fox sat on a log. The sun was hot. Fox got up and ran to the pond. Splash! Fox fell in the mud. Fox was a mess. A duck swam past and said, \"Quack! You must get a bath!\" Fox did a big jump into the pond. Now Fox is wet, but Fox is not a mess. Fox sat on the log in the sun and had a nap."},
    {id:"s1",land:"s",title:"The Snow Day",text:"Jake woke up and saw snow on the ground. He ran to tell his mom. \"Can we play outside?\" he asked. Mom smiled and said yes. Jake put on his coat, his boots and his green hat. He made a snowman with a long stick nose and a wide grin. Then he rode his sled down the hill. It was fast! At the end of the day, Jake came home with cold cheeks and a big smile."},
    {id:"r1",land:"r",title:"The Night Garden",text:"When the moon came up, Grandma took Lily out to the garden. \"Some flowers only open at night,\" she whispered. They sat on a bench and waited. The air was cool and smelled sweet. Soon a white flower began to unfold, one petal at a time. Then another opened, and another. A moth floated down and landed softly on the brightest bloom. Lily held her breath. \"It's like magic,\" she said. Grandma smiled and squeezed her hand. \"The best magic is the kind you wait for.\" They stayed until the whole garden glowed in the moonlight."}
  ];
  const story=id=>STORIES.find(s=>s.id===id);
  const LANDKEYS=["f","p","s","r"];
  const norm=w=>w.toLowerCase().replace(/[’']/g,"").replace(/[^a-z0-9]/g,"");
  const NUM={one:"1",two:"2",three:"3",four:"4",five:"5",six:"6",seven:"7",eight:"8",nine:"9",ten:"10"};
  const SAME=[["to","two","too","2"],["for","four","4"],["there","their","theyre"],["see","sea"],["no","know"],["eye","i"],["hear","here"],["red","read"],["won","one","1"],["sun","son"],["by","buy","bye"],["dear","deer"],["its","its"],["woof","wolf","woo"],["quack","quak"]];
  function lev(a,b){if(a===b)return 0;const m=a.length,n=b.length;if(!m||!n)return m||n;let p=[...Array(n+1).keys()];for(let i=1;i<=m;i++){const c=[i];for(let j=1;j<=n;j++)c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));p=c}return p[n]}
  function match(heard,want){if(!heard||!want)return false;if(heard===want)return true;if(NUM[want]===heard||NUM[heard]===want)return true;
    if(SAME.some(g=>g.includes(heard)&&g.includes(want)))return true;
    if(want.length>=4&&heard.length>=3)return lev(heard,want)<=(want.length>=7?2:1);
    return false}
  const canListen=()=>!!(window.SpeechRecognition||window.webkitSpeechRecognition);
  const canRecord=()=>!!(navigator.mediaDevices&&navigator.mediaDevices.getUserMedia&&window.MediaRecorder);
  const P=()=>typeof prog!=="undefined"?prog:null,NN=()=>typeof J!=="undefined"?J.N:12;
  const done=()=>(P()&&P().readers)||{};

  // stories this child can read: every land they've filled, plus any their tutor assigned
  function available(p,tasks=[]){const lands=(p&&p.lands)||{},out=[];
    STORIES.forEach(s=>{const full=Object.keys(lands[s.land]||{}).length>=NN();const t=tasks.find(x=>x.story_id===s.id&&!x.done_reading);if(full||t)out.push({s,task:t||null,unlocked:full})});
    tasks.filter(t=>!t.done_reading&&!story(t.story_id)).forEach(()=>{});
    return out}
  function nextLocked(p){const lands=(p&&p.lands)||{};return STORIES.find(s=>Object.keys(lands[s.land]||{}).length<NN())}

  // ---------- the games-hub card ----------
  let hubTasks=[];
  function hubHTML(){const p=P()||{},av=available(p,hubTasks),lock=nextLocked(p),dn=done();
    if(!av.length&&!lock)return "";
    const landName=k=>{const l=(typeof LANDS!=="undefined"?LANDS:[]).find(x=>x.key===k);return l?l.name:""},count=k=>Object.keys(((p.lands||{})[k])||{}).length;
    return `<section class="rdhub" id="rdHub"><div class="rdhubhead"><span class="rdbook" aria-hidden="true">📖</span><div><h2>Home reader</h2><p class="tag">${av.length?"Read your story out loud. Kyle listens and helps, and your tutor hears it too.":"Finish a land on the quest to unlock a story to read at home."}</p></div></div>
      <div class="rdlist">${av.map(({s,task})=>`<button class="rdstory ${dn[s.id]?"read":"new"}" data-story="${s.id}" ${task?`data-task="${esc(task.id)}"`:""}><b>${esc(s.title)}</b><small>${task?"From your tutor":esc(landName(s.land))}</small><em>${dn[s.id]?"★".repeat(dn[s.id].stars||1)+" read":"New!"}</em></button>`).join("")}
        ${lock?`<div class="rdstory locked" aria-label="Locked"><b>🔒 ${esc(lock.title)}</b><small>${esc(landName(lock.land))}: ${count(lock.land)} of ${NN()} words</small></div>`:""}</div></section>`}
  function wireHub(root){const box=root.querySelector("#rdHub");if(!box)return;
    box.querySelectorAll("[data-story]").forEach(b=>b.addEventListener("click",()=>{const t=hubTasks.find(x=>x.id===b.dataset.task);open({storyId:b.dataset.story,kid:window.CLOUD&&CLOUD.kid(),task:t||null})}));
    // tutor-assigned stories need the network; repaint when they arrive
    const C=window.CLOUD,k=C&&C.kid();if(!C||!C.sb||!k||refreshing)return;refreshing=true;
    C.sb.from("reading_tasks").select("*").eq("kid_id",k.id).is("done_reading",null).then(({data,error})=>{refreshing=false;if(error||!data)return;const ch=JSON.stringify(data.map(t=>t.id))!==JSON.stringify(hubTasks.map(t=>t.id));hubTasks=data;
      const cur=document.getElementById("rdHub");if(ch&&cur){const tmp=document.createElement("div");tmp.innerHTML=hubHTML();if(tmp.firstChild){cur.replaceWith(tmp.firstChild);wireHub(document)}}},()=>{refreshing=false})}
  let refreshing=false;

  // ---------- the reader ----------
  let host=null,stopAll=()=>{};
  function close(){stopAll();if(host){host.remove();host=null;document.body.classList.remove("asxopen")}}
  function open({storyId,kid=null,task=null,onSaved=null}){close();const s=story(storyId);if(!s)return;
    const words=s.text.split(/\s+/),want=words.map(norm);
    const st={i:0,read:{},skip:{},help:{},tries:{},heard:[],interim:[],t0:0,t1:0,last:0,listening:false,manual:!canListen(),blob:null,type:"",hinted:-1};
    host=document.createElement("div");host.className="asx rdx";host.setAttribute("role","dialog");host.setAttribute("aria-modal","true");document.body.appendChild(host);document.body.classList.add("asxopen");
    const say=t=>{try{window.speak&&speak(t)}catch(e){}};
    const kname=kid?kid.name:"you";
    host.innerHTML=`<div class="asxin rdin"><header class="asxhead"><div><p class="tag">Home reader${kid?" · "+esc(kid.name):""}</p><h2>${esc(s.title)}</h2></div><button class="btn ghost" data-x>Close</button></header>
      <div class="rdbar"><button class="btn rdgo" id="rdGo">🎤 Start reading</button><button class="btn ghost" id="rdDone" hidden>I'm done</button><span class="rdstat" id="rdStat"></span></div>
      <p class="rdtip" id="rdTip">${st.manual?"This device can't listen along, so a grown-up taps any word that was tricky. Press Start, read the story out loud, then press I'm done.":"Press Start and read the story out loud. Kyle follows along and lights up each word. Stuck? Tap a word to hear it."}</p>
      <div class="rdtext" id="rdText">${words.map((w,i)=>`<span data-w="${i}">${esc(w)}</span>`).join(" ")}</div>
      <div class="rdbuddy" id="rdBuddy" hidden></div></div>`;
    const $=q=>host.querySelector(q),text=$("#rdText"),stat=$("#rdStat"),tip=$("#rdTip"),buddy=$("#rdBuddy");
    const span=i=>text.querySelector(`[data-w="${i}"]`);
    $("[data-x]").addEventListener("click",()=>{if(st.t0&&!st.t1){const b=$("[data-x]");if(!b.classList.contains("armed")){b.classList.add("armed");b.textContent="Stop and close?";return}}close()});
    let rec=null,media=null,stream=null,tick=null,chunks=[];
    stopAll=()=>{if(tick){clearInterval(tick);tick=null}st.listening=false;try{rec&&rec.abort()}catch(e){}try{media&&media.state!=="inactive"&&media.stop()}catch(e){}try{stream&&stream.getTracks().forEach(t=>t.stop())}catch(e){}};
    function paint(){words.forEach((_,i)=>{const e=span(i);e.className=(st.read[i]?"ok ":"")+(st.skip[i]?"skip ":"")+(st.help[i]?"help ":"")+(i===st.i&&st.t0&&!st.t1?"cur":"")});
      const c=Object.keys(st.read).length;stat.textContent=st.t0?`${c} of ${words.length} words`:"";
      const cur=span(st.i);if(cur&&st.t0&&!st.t1){const r=cur.getBoundingClientRect(),hr=text.getBoundingClientRect();if(r.bottom>hr.bottom-20||r.top<hr.top)cur.scrollIntoView({block:"center",behavior:"smooth"})}}
    function cheer(t){buddy.hidden=false;buddy.innerHTML=`<span class="rdkyle" aria-hidden="true">${typeof HEROES!=="undefined"?HEROES.kyle.svg:""}</span><p>${t}</p>`;clearTimeout(cheer.t);cheer.t=setTimeout(()=>{buddy.hidden=true},3500)}
    // line the heard words up with the story, allowing skipped words and small mistakes
    function align(){const heard=st.heard.concat(st.interim);let i=st.base||0;const read={},skip={};
      Object.keys(st.lockRead||{}).forEach(k=>read[k]=1);Object.keys(st.lockSkip||{}).forEach(k=>skip[k]=1);
      for(const h of heard){if(i>=want.length)break;let hit=-1;for(let j=i;j<Math.min(want.length,i+4);j++){if(match(h,want[j])){hit=j;break}}
        if(hit<0){st.tries[i]=(st.tries[i]||0);continue}for(let j=i;j<hit;j++)skip[j]=1;read[hit]=1;delete skip[hit];i=hit+1}
      const moved=i!==st.i;st.read=read;st.skip=skip;st.i=i;if(moved){st.last=performance.now();st.hinted=-1}
      // a sentence finished
      if(moved&&i>0&&/[.!?]["”]?$/.test(words[i-1])&&!st.cheered?.[i]){st.cheered=st.cheered||{};st.cheered[i]=1;if(Math.random()<.45)cheer(["Great reading!","You've got it!","Nice and smooth!","Keep going!","Wonderful!"][Math.floor(Math.random()*5)])}
      paint();if(i>=want.length)finish()}
    function hint(){const i=st.i,w=want[i];if(i>=want.length||st.hinted===i)return;st.hinted=i;st.help[i]=1;
      const sp=span(i);sp&&sp.classList.add("help","pulse");
      if(/^[^aeiou][aeiou][^aeiouwyrx]$/.test(w)&&window.sayLetter){cheer(`Let's sound it out: <b>${esc(words[i].replace(/[^A-Za-z']/g,""))}</b>`);[...w].forEach((L,k)=>setTimeout(()=>{try{sayLetter(L)}catch(e){}},400+k*650));setTimeout(()=>say(w),600+w.length*650)}
      else{cheer(`This word is <b>${esc(words[i].replace(/[^A-Za-z']/g,""))}</b>. Say it with me!`);say(w)}
      paint()}
    text.addEventListener("click",e=>{const sp=e.target.closest("[data-w]");if(!sp)return;const i=+sp.dataset.w;
      if(st.manual&&st.t0&&!st.t1){st.help[i]=!st.help[i];paint();return}
      st.help[i]=1;say(norm(words[i])||words[i]);paint()});
    async function begin(){$("#rdGo").disabled=true;
      if(canRecord()){try{stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}});
        const types=["audio/webm;codecs=opus","audio/webm","audio/mp4","audio/ogg;codecs=opus"];st.type=types.find(t=>MediaRecorder.isTypeSupported&&MediaRecorder.isTypeSupported(t))||"";
        media=new MediaRecorder(stream,st.type?{mimeType:st.type}:undefined);st.type=media.mimeType||st.type||"audio/webm";chunks=[];media.ondataavailable=e=>{if(e.data&&e.data.size)chunks.push(e.data)};media.start(1000)}
        catch(e){tip.textContent="The microphone is off, so this reading won't be recorded. You can still read along. To record, allow the microphone for this site and try again."}}
      st.t0=performance.now();st.last=st.t0;$("#rdGo").hidden=true;$("#rdDone").hidden=false;
      if(!st.manual){const SR=window.SpeechRecognition||window.webkitSpeechRecognition;rec=new SR();rec.lang="en-US";rec.continuous=true;rec.interimResults=true;rec.maxAlternatives=1;st.listening=true;
        rec.onresult=e=>{const fin=[],inter=[];for(let k=e.resultIndex;k<e.results.length;k++){const t=e.results[k][0].transcript.split(/\s+/).map(norm).filter(Boolean);(e.results[k].isFinal?fin:inter).push(...t)}
          st.heard.push(...fin);st.interim=inter;align()};
        rec.onerror=e=>{if(e.error==="not-allowed"||e.error==="service-not-allowed"){st.manual=true;st.listening=false;tip.textContent="Kyle can't listen on this device, so a grown-up taps any tricky word. Press I'm done at the end."}};
        // Chrome stops listening after a pause; keep going. Lock in what was matched so far.
        rec.onend=()=>{st.lockRead=Object.assign({},st.read);st.lockSkip=Object.assign({},st.skip);st.base=st.i;st.heard=[];st.interim=[];if(st.listening&&!st.t1){try{rec.start()}catch(e){}}};
        try{rec.start()}catch(e){st.manual=true}
        tip.textContent="Kyle is listening. Read out loud, nice and clear.";
        tick=setInterval(()=>{if(!st.listening||st.t1)return;const idle=performance.now()-st.last;if(idle>6000)hint();if(idle>14000&&st.i<want.length){st.skip[st.i]=1;st.lockSkip=Object.assign(st.lockSkip||{},{[st.i]:1});st.base=st.i+1;st.lockRead=Object.assign({},st.read);st.heard=[];st.interim=[];st.i++;st.last=performance.now();paint()}},500)}
      paint()}
    $("#rdGo").addEventListener("click",begin);
    $("#rdDone").addEventListener("click",()=>{if(st.manual){words.forEach((_,i)=>{if(!st.help[i])st.read[i]=1})}else{for(let j=st.i;j<words.length;j++)st.skip[j]=1}finish()});
    let finished=false;
    async function finish(){if(finished)return;finished=true;st.t1=performance.now();st.listening=false;if(tick){clearInterval(tick);tick=null}try{rec&&rec.stop()}catch(e){}
      const blob=await new Promise(res=>{if(!media||media.state==="inactive")return res(chunks.length?new Blob(chunks,{type:st.type}):null);media.onstop=()=>res(chunks.length?new Blob(chunks,{type:st.type}):null);try{media.stop()}catch(e){res(null)}});
      try{stream&&stream.getTracks().forEach(t=>t.stop())}catch(e){}
      const total=words.length,correct=words.filter((_,i)=>st.read[i]&&!st.help[i]).length,secs=Math.max(1,(st.t1-st.t0)/1000);
      const acc=correct/total,wcpm=correct/(secs/60),stars=acc>=.95?3:acc>=.85?2:1;
      const practise=[...new Set(words.map((w,i)=>(st.help[i]||st.skip[i])?w.replace(/[^A-Za-z']/g,""):"").filter(Boolean))].slice(0,12);
      const playing=!kid||(window.CLOUD&&CLOUD.kid()&&CLOUD.kid().id===kid.id);if(P()&&playing){const prog=P();prog.readers=prog.readers||{};const prev=prog.readers[s.id];prog.readers[s.id]={stars:Math.max(stars,prev?prev.stars:0),at:Date.now()};try{saveProg()}catch(e){}}
      try{typeof FX!=="undefined"&&(stars===3?FX.confetti():FX.sparkle())}catch(e){}
      results({total,correct,secs,acc,wcpm,stars,practise,blob})}
    async function results(r){const C=window.CLOUD,signed=C&&C.sb&&C.user&&C.user()&&kid&&kid.owner===C.user().id;
      const url=r.blob?URL.createObjectURL(r.blob):"";
      host.querySelector(".rdin").innerHTML=`<header class="asxhead"><div><p class="tag">Home reader${kid?" · "+esc(kid.name):""}</p><h2>${r.stars===3?"Super reading!":r.stars===2?"Great job!":"Good work!"}</h2></div><button class="btn ghost" data-x>Close</button></header>
        <div class="rdstars" aria-label="${r.stars} stars">${"★".repeat(r.stars)}<span>${"★".repeat(3-r.stars)}</span></div>
        <div class="pkpis"><div class="pkpi"><span>Words read correctly</span><b>${r.correct} / ${r.total}</b></div><div class="pkpi"><span>Accuracy</span><b>${Math.round(r.acc*100)}%</b></div><div class="pkpi"><span>Words per minute</span><b>${Math.round(r.wcpm)}</b></div><div class="pkpi"><span>Time</span><b>${Math.floor(r.secs/60)}:${String(Math.round(r.secs%60)).padStart(2,"0")}</b></div></div>
        ${r.practise.length?`<p class="rdprac"><b>Words to practise:</b> ${r.practise.map(w=>`<button class="rdword" data-say="${esc(w)}">${esc(w)} 🔊</button>`).join(" ")}</p>`:`<p class="rdprac"><b>Every word read on your own!</b></p>`}
        ${url?`<p><b>Listen to your reading</b></p><audio controls src="${url}"></audio>`:""}
        <p class="acctMsg" id="rdSend">${signed?(r.blob?"Sending to your tutor…":"Saving…"):"Practice reading. Sign in on this device to send readings to the tutor and the family's progress report."}</p>
        ${signed?`<form class="rdsign" id="rdSign" novalidate><h3>Grown-up sign-off</h3><p class="tag">Required for the end-of-level reader. You can also sign later on the Progress reports page.</p>
          <label class="rdcheck"><input type="checkbox" id="rdOk"> I listened to ${esc(kname)} read this story at home.</label>
          <label class="pfield">Your name<input id="rdName" maxlength="80" autocomplete="name"></label>
          <label class="pfield">Note for the tutor <small>(optional)</small><textarea id="rdNote" rows="2" maxlength="1000"></textarea></label>
          <div class="pbtns"><button class="btn" id="rdSignGo" disabled>Sign off</button><button type="button" class="btn ghost" data-x2>Sign later</button></div><p class="acctMsg" id="rdSignMsg"></p></form>`:""}
        <div class="pbtns"><button class="btn ghost" id="rdAgain">Read it again</button></div>`;
      host.querySelectorAll("[data-x],[data-x2]").forEach(b=>b.addEventListener("click",close));
      host.querySelector("#rdAgain").addEventListener("click",()=>open({storyId,kid,task,onSaved}));
      host.querySelectorAll("[data-say]").forEach(b=>b.addEventListener("click",()=>say(b.dataset.say)));
      if(!signed)return;
      const out=host.querySelector("#rdSend");let rid=null;
      try{let path=null;
        if(r.blob){const ext=/mp4|aac|m4a/.test(r.blob.type)?"m4a":/ogg/.test(r.blob.type)?"ogg":"webm",id=(crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2));
          path=`${kid.id}/${id}.${ext}`;const up=await C.sb.storage.from("readings").upload(path,r.blob,{contentType:r.blob.type.split(";")[0]||"audio/webm",upsert:false});if(up.error){path=null;console.warn(up.error)}}
        const row={kid_id:kid.id,story_id:s.id,task_id:task?task.id:null,audio_path:path,audio_type:r.blob?r.blob.type.split(";")[0]:null,seconds:Math.round(r.secs),words_total:r.total,words_correct:r.correct,wcpm:Math.round(r.wcpm*10)/10,accuracy:Math.round(r.acc*1000)/1000,listened:!st.manual,details:{practise:r.practise,helped:Object.keys(st.help).length,skipped:Object.keys(st.skip).length}};
        const {data,error}=await C.sb.from("readings").insert(row).select().single();
        if(error)throw error;rid=data.id;out.textContent=path?"Sent! Your tutor can listen to this reading.":r.blob?"Saved, but the recording could not be uploaded. Your scores were sent.":"Saved and shared with your tutor.";onSaved&&onSaved(data);
        hubTasks=hubTasks.filter(t=>!task||t.id!==task.id)}
      catch(e){out.textContent=/readings|relation|schema/.test(e.message||"")?"The home reader needs the database update (supabase/orgs.sql). This reading was not sent.":"Could not send this reading: "+(e.message||e);const f=host.querySelector("#rdSign");if(f)f.hidden=true;return}
      const f=host.querySelector("#rdSign"),ok=f.querySelector("#rdOk"),nm=f.querySelector("#rdName"),go=f.querySelector("#rdSignGo"),upd=()=>{go.disabled=!(ok.checked&&nm.value.trim().length>=2)};
      ok.addEventListener("change",upd);nm.addEventListener("input",upd);
      f.addEventListener("submit",async e=>{e.preventDefault();upd();if(go.disabled)return;go.disabled=true;const m=f.querySelector("#rdSignMsg");m.textContent="Signing…";
        const {error}=await C.sb.rpc("sign_reading",{rid,signer:nm.value.trim(),note:f.querySelector("#rdNote").value.trim()||null});
        if(error){go.disabled=false;m.textContent=error.message;return}f.innerHTML=`<p class="pnote good">Signed by ${esc(nm.value.trim())}. Thank you!</p>`})}
  }
  // sign-off form used on the Progress reports page
  function signForm(r,kidName){return `<form class="rdsign" data-sign="${esc(r.id)}" novalidate><label class="rdcheck"><input type="checkbox" class="rdOk"> I listened to ${esc(kidName)} read this story at home.</label>
    <label class="pfield">Your name<input class="rdName" maxlength="80" autocomplete="name"></label><label class="pfield">Note for the tutor <small>(optional)</small><textarea class="rdNote" rows="2" maxlength="1000"></textarea></label>
    <button class="btn" disabled>Sign off</button><p class="acctMsg"></p></form>`}
  return {STORIES,story,available,hubHTML,wireHub,open,signForm,canListen,landOf:id=>{const s=story(id);return s?LANDKEYS.indexOf(s.land):-1},close};
})();
