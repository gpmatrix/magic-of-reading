// Live assessment link: connects the assessor's screen (live.js) and the student's screen (student.html).
// What the student sees travels as Supabase Realtime broadcasts on a channel named with the session's long secret
// code. The video call is a direct WebRTC connection between the two devices; the assessor always makes the offer.
window.LIVELINK=(()=>{
  // To support networks that block direct calls, add a TURN relay here: {urls:"turn:…",username:"…",credential:"…"}
  const ICE=[{urls:["stun:stun.l.google.com:19302","stun:stun1.l.google.com:19302"]}];
  const uid=()=>[...crypto.getRandomValues(new Uint8Array(18))].map(b=>"abcdefghijkmnpqrstuvwxyz23456789"[b%32]).join("");
  // connect({sb, code, on:{open, message, stream, call}}) → {id, send, offer, answer, setLocal, hangup, close}
  function connect({sb,code,on={}}){const id=uid();let pc=null,peer=null,local=null,remote=null,closed=false,seq=0;
    const ch=sb.channel("assess:"+code,{config:{broadcast:{self:false,ack:false}}});
    const send=(t,data={})=>{if(!closed)ch.send({type:"broadcast",event:"m",payload:Object.assign({t,from:id},data)})};
    const state=s=>on.call&&on.call(s);
    function newPc(to){hangup();peer=to;const p=pc=new RTCPeerConnection({iceServers:ICE});remote=new MediaStream();
      p.ontrack=e=>{if(p!==pc)return;remote.addTrack(e.track);on.stream&&on.stream(remote)};
      p.onconnectionstatechange=()=>{if(p===pc)state(p.connectionState)};return p}
    // wait for the network details, then send everything in one message
    const gathered=p=>new Promise(r=>{if(p.iceGatheringState==="complete")return r();const t=setTimeout(r,3000);p.addEventListener("icegatheringstatechange",()=>{if(p.iceGatheringState==="complete"){clearTimeout(t);r()}})});
    async function offer(to){const p=newPc(to),n=++seq;state("connecting");["audio","video"].forEach(k=>{const tr=local&&local.getTracks().find(x=>x.kind===k);tr?p.addTransceiver(tr,{direction:"sendrecv",streams:[local]}):p.addTransceiver(k,{direction:"recvonly"})});
      await p.setLocalDescription(await p.createOffer());await gathered(p);if(p===pc)send("rtc",{to,n,sdp:p.localDescription.toJSON()})}
    async function onRtc(m){if(m.to!==id)return;
      if(m.sdp.type==="offer"){const p=newPc(m.from);await p.setRemoteDescription(m.sdp);
        for(const tr of p.getTransceivers()){const k=tr.receiver.track.kind,t=local&&local.getTracks().find(x=>x.kind===k);if(t){await tr.sender.replaceTrack(t);tr.direction="sendrecv"}}
        await p.setLocalDescription(await p.createAnswer());await gathered(p);if(p===pc)send("rtc",{to:m.from,n:m.n,sdp:p.localDescription.toJSON()})}
      else if(pc&&m.from===peer&&m.n===seq&&pc.signalingState==="have-local-offer")await pc.setRemoteDescription(m.sdp)}
    function hangup(){if(pc){const p=pc;pc=null;p.onconnectionstatechange=null;p.ontrack=null;try{p.close()}catch(e){}}peer=null}
    ch.on("broadcast",{event:"m"},({payload:m})=>{if(closed||!m||m.from===id)return;if(m.t==="rtc"){onRtc(m).catch(e=>{console.warn("call",e);state("failed")});return}on.message&&on.message(m)})
      .subscribe(s=>{if(!closed)on.open&&on.open(s==="SUBSCRIBED",s)});
    return {id,send,offer,hangup,setLocal(s){local=s},get remote(){return remote},get callState(){return pc?pc.connectionState:"none"},
      close(){if(closed)return;send("bye");closed=true;hangup();setTimeout(()=>sb.removeChannel(ch),300)}}}

  const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  // /~th~/ is the crossed-out th of the printed form
  const sym=s=>esc(s).replace(/~([^~]+)~/g,"<s>$1</s>");
  const plain=s=>String(s).normalize("NFD").replace(/[\u0304\u0306]/g,"").normalize("NFC");
  // draws what the student sees; the assessor's preview uses the same function, so the two always match
  function screenHTML(m){m=m||{v:"wait"};
    if(m.v==="card"){const n=[...m.text].length;return `<div class="stcard ${n>9?"long":n>5?"mid":""}">${sym(m.text)}</div>${m.ask?`<p class="stask">${esc(m.ask)}</p>`:""}`}
    if(m.v==="task")return `<div class="sttask"><span class="stico">${m.kind==="say"?"🗣️":"✏️"}</span><b>${esc(m.text)}</b><small>${m.kind==="say"?"Say it out loud":"Write it on your paper, then hold it up to the camera"}</small></div>`;
    if(m.v==="story")return `<div class="ststory"><h2>${esc(m.title||"")}</h2><p>${esc(m.text)}</p></div>`;
    if(m.v==="listen")return `<div class="sttask"><span class="stico">👂</span><b>Listen</b><small>Your teacher will say something. Answer out loud.</small></div>`;
    if(m.v==="hidden")return `<div class="sttask"><span class="stico">✨</span><b>${esc(m.text||"Listen to your teacher")}</b></div>`;
    if(m.v==="done")return `<div class="sttask"><span class="stico">🌟</span><b>All done. Great work!</b><small>You can close this page.</small></div>`;
    return `<div class="sttask"><span class="stico">👋</span><b>Hello!</b><small>Your teacher will start soon.</small></div>`}
  return {connect,screenHTML,sym,esc,plain,code:()=>uid()+uid().slice(0,8)}
})();
