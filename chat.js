// Ask: a chat for admins that answers questions from the portal's data.
// Built in, no AI: it recognizes question types (openings, assessments, lessons, tutors, students, readings)
// and the details in them (days, times, organizations, tutors, students, need levels).
// ASKBOT.html(ctx) renders the panel; ASKBOT.wire(el, ctx) runs it. ctx comes from portal.js askCtx().
// To add AI later, answer() is the single place a question becomes a reply.
window.ASKBOT=(()=>{
  let X=null,history=[],last=null;const SCHED=["openings","tutorFree","tutorDay","lessonsAt"];   // last = {intent, p} for follow-ups like "what about Wednesday?"
  const H=()=>X.H,C=()=>X.cache,esc=s=>H().esc(s);
  const SUGGEST=["Which tutors have openings on Tuesday and Thursday at 11:00 AM?","Which students are due for their quarterly assessment but not scheduled?",
    "Which students don't have a lesson yet?","Who has openings Monday afternoon?","Which tutors have the most students?","Which students haven't played in two weeks?",
    "What assessments are scheduled next week?","Which assessments are waiting for approval?","Which students have only one lesson a week?","Which home readings need a parent's sign-off?"];

  // ---------- reading the question ----------
  const DAYW=[[0,/\bsun(day)?s?\b/],[1,/\bmon(day)?s?\b/],[2,/\btue(s|sday)?s?\b/],[3,/\bwed(nesday|s)?s?\b/],[4,/\bthu(r|rs|rsday)?s?\b/],[5,/\bfri(day)?s?\b/],[6,/\bsat(urday)?s?\b/]];
  const PARTS={morning:[480,720],midday:[660,840],lunch:[690,810],afternoon:[720,1020],"after school":[900,1080],evening:[1020,1260]};
  function days(q){const out=new Set();DAYW.forEach(([d,re])=>{if(re.test(q))out.add(d)});
    if(/\bweekdays?\b|\bmon(day)?\s*(-|–|to|through)\s*fri(day)?\b/.test(q))[1,2,3,4,5].forEach(d=>out.add(d));if(/\bweekends?\b/.test(q)){out.add(0);out.add(6)}
    if(/\bmwf\b/.test(q))[1,3,5].forEach(d=>out.add(d));if(/\btth\b|\btr\b/.test(q))[2,4].forEach(d=>out.add(d));
    if(/\btoday\b/.test(q))out.add(new Date().getDay());if(/\btomorrow\b/.test(q))out.add((new Date().getDay()+1)%7);return [...out].sort()}
  const toMin=(h,m,ap)=>{h=+h;m=+(m||0);if(h>23||m>59)return null;if(ap){ap=ap[0];if(ap==="p"&&h<12)h+=12;if(ap==="a"&&h===12)h=0}else if(h>=1&&h<=6)h+=12;return h*60+m};
  function times(q){q=q.replace(/\bnoon\b/g,"12:00 pm").replace(/\bmidnight\b/g,"12:00 am");
    const T="(\\d{1,2})(?::(\\d{2}))?\\s*(a\\.?m\\.?|p\\.?m\\.?)?";
    let m=new RegExp(`(?:between|from)\\s+${T}\\s*(?:and|to|-|–|until|till)\\s*${T}`).exec(q)||new RegExp(`\\b${T}\\s*(?:-|–|to)\\s*${T}\\b`).exec(q);
    if(m&&(m[3]||m[6]||m[2]||m[5]||/between|from/.test(m[0]))){let ap2=m[6]||m[3],ap1=m[3]||(m[6]&&+m[1]<=+m[4]?m[6]:null);const a=toMin(m[1],m[2],ap1),b=toMin(m[4],m[5],ap2);if(a!=null&&b!=null&&b>a)return {range:[a,b]}}
    m=new RegExp(`\\b(after|before|at|around|by|from)?\\s*${T}`,"g");let r;while((r=m.exec(q))){const has=r[4]||r[3]||r[1];if(!has)continue;if(/^\s*(min|minute|hour|day|week|month|student|tutor|lesson)/.test(q.slice(r.index+r[0].length)))continue;
      const t=toMin(r[2],r[3],r[4]);if(t==null)continue;if(r[1]==="after")return {range:[t,1260]};if(r[1]==="before")return {range:[420,t]};return {at:t}}
    for(const k of Object.keys(PARTS).sort((a,b)=>b.length-a.length))if(q.includes(k))return {range:PARTS[k],part:k};return {}}
  function length(q){const m=/(\d{2,3})\s*(?:-|\s)?min/.exec(q);if(m)return +m[1];if(/\b(an|one|1)\s*hour\b/.test(q))return 60;if(/\bhalf\s*(an\s*)?hour\b/.test(q))return 30;return null}
  function orgsIn(q){const os=C().orgs||[];return os.filter(o=>{const n=o.name.toLowerCase();if(q.includes(n))return true;const parts=n.split(/\s+/),tail=parts[parts.length-1];return parts.length>1&&tail.length>=2&&tail.length<=4&&new RegExp(`\\b${tail}\\b`).test(q)})}
  function peopleIn(q,role){const out=[];Object.values(C().people).filter(p=>p.role===role).forEach(p=>{const n=(H().pname(p)||"").toLowerCase().replace(/[^a-z0-9 ]/g," ").replace(/\s+/g," ").trim();if(!n)return;
      const toks=n.split(" ").filter(t=>t.length>=3&&!["mrs","mr","ms","miss","dr","the","family"].includes(t));if(q.includes(n)||toks.some(t=>new RegExp(`\\b${t}\\b`).test(q)))out.push(p)});return out}
  function kidsIn(q){const ks=C().stats.map(s=>s.k),rx=n=>n.toLowerCase().replace(/\.$/,"").replace(/[.*+?^${}()|[\]\\]/g,"\\$&"),full=ks.filter(k=>new RegExp(`(^|[^a-z0-9])${rx(k.name)}([^a-z0-9]|$)`).test(q));if(full.length)return full;
    return ks.filter(k=>{const f=k.name.toLowerCase().split(/\s+/)[0].replace(/[^a-z]/g,"");return f.length>=3&&new RegExp(`\\b${f}('s)?\\b`).test(q)&&!["the","and","who","has","are","with","not","for","all"].includes(f)})}
  function needsIn(q){return ["low","moderate","high","intensive"].filter(n=>new RegExp(`\\b${n}\\b`).test(q))}
  function rangeOfDays(q){const t=new Date();t.setHours(12,0,0,0);const iso=d=>H().isoDay(d),add=n=>{const x=new Date(t);x.setDate(x.getDate()+n);return x};
    if(/next week/.test(q)){const s=add(7-((t.getDay()+6)%7));return [iso(s),iso(new Date(s.getTime()+6*864e5)),"next week"]}
    if(/this week/.test(q)){const s=add(-((t.getDay()+6)%7));return [iso(s),iso(new Date(s.getTime()+6*864e5)),"this week"]}
    if(/next month/.test(q)){const s=new Date(t.getFullYear(),t.getMonth()+1,1,12),e=new Date(t.getFullYear(),t.getMonth()+2,0,12);return [iso(s),iso(e),"next month"]}
    if(/this month/.test(q)){const e=new Date(t.getFullYear(),t.getMonth()+1,0,12);return [iso(t),iso(e),"this month"]}
    if(/\btoday\b/.test(q))return [iso(t),iso(t),"today"];if(/\btomorrow\b/.test(q))return [iso(add(1)),iso(add(1)),"tomorrow"];
    const m=/next (\d+) days/.exec(q);if(m)return [iso(t),iso(add(+m[1])),`in the next ${m[1]} days`];return null}
  function nDays(q,def){const m=/(\d+)\s*(day|week|month)s?/.exec(q),w={one:1,two:2,three:3,four:4}[(/\b(one|two|three|four)\s+(week|month)s?/.exec(q)||[])[1]];
    if(m)return +m[1]*(m[2]==="week"?7:m[2]==="month"?30:1);if(w)return w*(/month/.test(q)?30:7);if(/a week/.test(q))return 7;if(/a month/.test(q))return 30;return def}

  // ---------- data helpers ----------
  const ovl=(a,b,c,d)=>a<d&&c<b;
  const scopeOrg=p=>{const os=p.orgs;return x=>!os||!os.length||os.some(o=>o.id===x.org_id)};
  const tutors=p=>p.only?p.only:Object.values(C().people).filter(t=>t.role==="tutor").filter(scopeOrg(p)).sort((a,b)=>H().pname(a).localeCompare(H().pname(b)));
  const kids=p=>C().stats.filter(s=>scopeOrg(p)(s.k));
  const tl=id=>(C().lessons||[]).filter(l=>l.tutor_id===id);
  const nStudents=id=>C().kids.filter(k=>k.tutor_id===id).length;
  function freeAt(t,d,s,e){const ti=H().tinfo(t.id);if(!(ti.availability||[]).some(a=>a.d===d&&s>=a.s&&e<=a.e))return false;
    if((ti.blocks||[]).some(b=>b.d===d&&(b.s==null||ovl(s,e,b.s,b.e))))return false;return !tl(t.id).some(l=>l.weekday===d&&ovl(s,e,l.start_min,l.start_min+l.minutes))}
  function freeStarts(t,d,r,len){const out=[];for(let m=r[0];m+len<=r[1];m+=15)if(freeAt(t,d,m,m+len))out.push(m);return out}
  const orgName=id=>((C().orgs||[]).find(o=>o.id===id)||{}).name||"";
  const multiOrg=p=>X.me.is_super&&!X.orgFilter&&(!p.orgs||p.orgs.length!==1)&&(C().orgs||[]).length>1;
  const dayList=ds=>ds.length===5&&ds.join()==="1,2,3,4,5"?"weekdays":ds.map(d=>H().DAYN[d]).join(ds.length===2?" and ":", ");
  const kidItem=(s,sub,extra)=>s?{kid:s.k.id,label:s.k.name,sub,extra}:null;
  const tutorItem=(t,sub,iso)=>({tutor:t.id,label:H().pname(t),sub,iso});

  // ---------- answers ----------
  const A={};
  A.help=()=>({text:"I answer questions about your students, tutors, lessons, assessments and home readings, using what's in the portal right now. Try one of these, or ask in your own words. You can name a day, time, organization, tutor, student or level of need.",chips:SUGGEST});
  A.openings=p=>{const ds=p.days.length?p.days:[1,2,3,4,5],len=p.len||45,ts=tutors(p);
    if(!ts.length)return {text:"There are no tutors here yet."};
    const tz=" Times are the tutors' local time (Mountain Time for the DCU centers).";
    if(p.at!=null){const all=[],some=[];ts.forEach(t=>{const ok=ds.filter(d=>freeAt(t,d,p.at,p.at+len));if(ok.length===ds.length)all.push(t);else if(ok.length)some.push([t,ok])});
      const when=`${dayList(ds)} at ${H().tm(p.at)}`;
      const sub=t=>{const ti=H().tinfo(t.id),open=ti.max_students-nStudents(t.id);return `${multiOrg(p)?orgName(t.org_id)+" · ":""}${open>0?`${open} place${open===1?"":"s"} free`:"full (at their student limit)"} · teaches ${(ti.needs||[]).join(", ")}`};
      return {text:p.only?`${H().pname(p.only[0])} is ${all.length?"":"not "}open on ${when} for ${len} minutes.${tz}`:all.length?`${all.length} tutor${all.length===1?" is":"s are"} open on ${when} for ${len} minutes${ds.length>1?" (every one of those days)":""}.${tz}`:`No tutor is open on ${when} for ${len} minutes.${tz}`,
        items:all.map(t=>tutorItem(t,sub(t))),
        more:some.length?{title:`Open on only some of those days (${some.length})`,items:some.map(([t,ok])=>tutorItem(t,`only ${ok.map(d=>H().DAYN[d]).join(", ")} · ${sub(t)}`))}:null,
        chips:[`Who has openings on ${dayList(ds)} after 3pm?`,`Which tutors have openings on ${dayList(ds)} morning?`]}}
    const r=p.range||[480,1020],res=[];ts.forEach(t=>{const per=ds.map(d=>[d,freeStarts(t,d,r,len)]).filter(x=>x[1].length);if(per.length)res.push([t,per,per.reduce((a,x)=>a+x[1].length,0)])});
    res.sort((a,b)=>b[1].length-a[1].length||b[2]-a[2]);
    const fmt=ms=>{const out=[];let st=ms[0],pv=ms[0];ms.slice(1).concat([null]).forEach(m=>{if(m!==pv+15){out.push(st===pv?H().tm(st):`${H().tm(st)}–${H().tm(pv)}`);st=m}pv=m});return out.slice(0,4).join(", ")+(out.length>4?"…":"")};
    return {text:`${p.only?H().pname(p.only[0])+(res.length?" has":" has no"):`${res.length} tutor${res.length===1?" has":"s have"}`} a ${len}-minute opening on ${dayList(ds)}${p.range?` between ${H().tm(r[0])} and ${H().tm(r[1])}`:""}. Start times are listed for each day.${tz}`,
      items:res.slice(0,60).map(([t,per])=>tutorItem(t,per.map(([d,ms])=>`${H().DAYN[d].slice(0,3)}: ${fmt(ms)}`).join(" · ")+(multiOrg(p)?" · "+orgName(t.org_id):""))),chips:[`Which tutors have openings on ${dayList(ds)} at 4pm?`]}};
  A.dueNotPlanned=p=>{const soon=nDays(p.q,45),cut=Date.now()+soon*864e5,list=kids(p).filter(s=>{const st=H().assessState(s)[0];if(st==="due")return !H().planOf(s.k.id);const nd=H().nextDue(s.k.id);return st==="ok"&&nd&&nd.getTime()<=cut&&!H().planOf(s.k.id)});
    if(!H().plansOn())return {text:"Assessment scheduling needs one more database update: run supabase/assess_plans.sql in Supabase. Until then I can list who is due: ask \"Which students are due for a quarterly assessment?\""};
    const overdue=list.filter(s=>H().assessState(s)[0]==="due");
    return {text:list.length?`${list.length} student${list.length===1?" is":"s are"} due for a quarterly assessment${overdue.length?` (${overdue.length} already overdue)`:""} in the next ${soon} days with no date scheduled. Tap one to open the student, or use Schedule.`:"Every student who is due has an assessment scheduled.",
      items:list.map(s=>{const nd=H().nextDue(s.k.id),t=C().people[s.k.tutor_id];return kidItem(s,`${H().assessState(s)[0]==="due"?"overdue":"due by "+nd.toLocaleDateString(undefined,{month:"short",day:"numeric"})} · ${t?"tutor "+H().pname(t):"no tutor"}${multiOrg(p)?" · "+orgName(s.k.org_id):""}`,{plan:s.k.id})}),chips:["What assessments are scheduled next week?","Which assessments are waiting for approval?"]}};
  A.due=p=>{const list=kids(p).filter(s=>H().assessState(s)[0]==="due");
    return {text:list.length?`${list.length} student${list.length===1?" is":"s are"} due for a quarterly assessment this quarter.`:"No student is due for a quarterly assessment right now. The next ones come due when the new quarter starts.",
      items:list.map(s=>kidItem(s,`last ${H().assessOf(s.k.id)[0]?new Date(H().assessOf(s.k.id)[0].given_at).toLocaleDateString():"–"}${H().planOf(s.k.id)?" · scheduled "+H().shortDate(H().planOf(s.k.id).due_on):" · not scheduled"}`,{plan:s.k.id})),chips:["Which students are due for their quarterly assessment but not scheduled?"]}};
  A.planned=p=>{if(!H().plansOn())return {text:"Assessment scheduling needs supabase/assess_plans.sql. Run it in Supabase, then reload."};
    const rg=rangeOfDays(p.q),ks=new Set(kids(p).map(s=>s.k.id)),ts=p.tutors.length?new Set(p.tutors.map(t=>t.id)):null;
    const list=(C().plans||[]).filter(x=>!x.done_at&&ks.has(x.kid_id)&&(!rg||x.due_on>=rg[0]&&x.due_on<=rg[1])&&(!ts||ts.has(x.tutor_id))).sort((a,b)=>a.due_on.localeCompare(b.due_on)||(a.start_min||0)-(b.start_min||0));
    return {text:list.length?`${list.length} assessment${list.length===1?" is":"s are"} scheduled${rg?" "+rg[2]:""}${ts?" with "+p.tutors.map(H().pname).join(", "):""}.`:`No assessments are scheduled${rg?" "+rg[2]:""}.`,
      items:list.map(x=>{const s=C().byId[x.kid_id],t=C().people[x.tutor_id];return kidItem(s,`${x.kind} · ${H().shortDate(x.due_on)}${x.start_min!=null?" at "+H().tm(x.start_min):""}${t?" · "+H().pname(t):""}`,{plan:x.kid_id})})}};
  A.waiting=p=>{const list=kids(p).filter(s=>H().assessState(s)[0]==="wait");
    return {text:list.length?`${list.length} initial assessment${list.length===1?" is":"s are"} waiting for an admin to approve. Open the Assessments tab or tap a student.`:"Nothing is waiting for approval.",items:list.map(s=>kidItem(s,`given ${new Date(H().initialOf(s.k.id).given_at).toLocaleDateString()} · need ${H().initialOf(s.k.id).need||"–"}`))}};
  A.noAssess=p=>{const list=kids(p).filter(s=>["none","redo"].includes(H().assessState(s)[0]));
    return {text:list.length?`${list.length} student${list.length===1?" has":"s have"} no initial assessment yet.`:"Every student has had an initial assessment.",items:list.map(s=>kidItem(s,`${H().planOf(s.k.id)?"scheduled "+H().shortDate(H().planOf(s.k.id).due_on):"not scheduled"}${C().people[s.k.tutor_id]?" · tutor "+H().pname(C().people[s.k.tutor_id]):""}`,{plan:s.k.id}))}};
  A.noLessons=p=>{const list=kids(p).filter(s=>!H().lessonsOf(s.k.id).length);const ready=list.filter(s=>{const i=H().initialOf(s.k.id);return i&&i.status==="approved"});
    return {text:list.length?`${list.length} student${list.length===1?" has":"s have"} no weekly lesson. ${ready.length} of them ${ready.length===1?"is":"are"} approved and ready to schedule (shown first).`:"Every student has at least one weekly lesson.",
      items:ready.concat(list.filter(s=>!ready.includes(s))).map(s=>kidItem(s,ready.includes(s)?`ready · need ${H().initialOf(s.k.id).need||"–"}`:H().assessState(s)[1],ready.includes(s)?{match:s.k.id}:null))}};
  A.oneLesson=p=>{const n=/\btwo\b|\b2\b/.test(p.q)&&/fewer|less/.test(p.q)?2:1,list=kids(p).filter(s=>H().lessonsOf(s.k.id).length===1);
    return {text:list.length?`${list.length} student${list.length===1?" has":"s have"} just one lesson a week.`:"No student has just one lesson a week.",items:list.map(s=>{const l=H().lessonsOf(s.k.id)[0];return kidItem(s,`${H().DAYN[l.weekday]}s at ${H().tm(l.start_min)} with ${H().pname(C().people[l.tutor_id])}`,{match:s.k.id})})}};
  A.kidInfo=p=>{const out=p.kids.slice(0,5).map(k=>{const s=C().byId[k.id],ls=H().lessonsOf(k.id),t=C().people[k.tutor_id],a=H().assessOf(k.id)[0],pl=H().planOf(k.id);
      return kidItem(s,[H().morOf(k)?"MOR Level "+H().morOf(k):"",t?"Tutor "+H().pname(t):"No tutor",ls.length?ls.map(l=>`${H().DAYN[l.weekday].slice(0,3)} ${H().tm(l.start_min)}`).join(", "):"no lessons",a?`last assessment ${a.scores&&a.scores.composite!=null?a.scores.composite+"%":""} (${a.need||"–"} need)`:"not assessed",pl?"next assessment "+H().shortDate(pl.due_on):"",`last played ${H().ago(s.lastActive)}`].filter(Boolean).join(" · "))});
    return {text:p.kids.length>5?`I found ${p.kids.length} students with that name. Here are the first five:`:`Here's what I have:`,items:out}};
  A.tutorDay=p=>{const t=p.tutors[0],ds=p.days.length?p.days:[1,2,3,4,5],ls=tl(t.id).filter(l=>ds.includes(l.weekday)).sort((a,b)=>a.weekday-b.weekday||a.start_min-b.start_min);
    const ti=H().tinfo(t.id),hrs=(ti.availability||[]).filter(a=>ds.includes(a.d));
    return {text:`${H().pname(t)} has ${ls.length} lesson${ls.length===1?"":"s"} on ${dayList(ds)}${hrs.length?`, working ${[...new Set(hrs.map(a=>`${H().tm(a.s)}–${H().tm(a.e)}`))].join(", ")}`:""}. ${nStudents(t.id)} students in all.`,
      items:ls.map(l=>{const s=C().byId[l.kid_id];return s?kidItem(s,`${H().DAYN[l.weekday].slice(0,3)} ${H().tm(l.start_min)}–${H().tm(l.start_min+l.minutes)}`):null}).filter(Boolean),
      actions:[{label:`Open ${H().pname(t)}'s calendar`,tutor:t.id}],chips:[`When is ${H().pname(t)} free on ${dayList(ds)}?`]}};
  A.tutorFree=p=>{const t=p.tutors[0];return A.openings(Object.assign({},p,{orgs:null,only:[t]}))};
  A.lessonsAt=p=>{const ds=p.days.length?p.days:[new Date().getDay()],ks=new Set(kids(p).map(s=>s.k.id));
    const ls=(C().lessons||[]).filter(l=>ks.has(l.kid_id)&&ds.includes(l.weekday)&&(p.at==null||ovl(p.at,p.at+1,l.start_min,l.start_min+l.minutes))&&(!p.range||ovl(p.range[0],p.range[1],l.start_min,l.start_min+l.minutes))).sort((a,b)=>a.weekday-b.weekday||a.start_min-b.start_min);
    return {text:`${ls.length} lesson${ls.length===1?"":"s"} on ${dayList(ds)}${p.at!=null?" at "+H().tm(p.at):""}.`,items:ls.slice(0,200).map(l=>{const s=C().byId[l.kid_id];return kidItem(s,`${H().DAYN[l.weekday].slice(0,3)} ${H().tm(l.start_min)} with ${H().pname(C().people[l.tutor_id])}`)})}};
  A.load=p=>{const few=/fewest|least|lightest|most open|room|space|capacity|open places|not full|can take/.test(p.q);
    let ts=tutors(p).map(t=>{const ti=H().tinfo(t.id),n=nStudents(t.id),ls=tl(t.id),hrs=(ti.availability||[]).reduce((a,x)=>a+(x.e-x.s),0)/60,bk=ls.reduce((a,l)=>a+l.minutes,0)/60;return {t,n,max:ti.max_students,ls:ls.length,hrs,bk}});
    if(/full|at (their|the) limit/.test(p.q)&&!few)ts=ts.filter(x=>x.n>=x.max);
    ts.sort((a,b)=>few?(b.max-b.n)-(a.max-a.n)||a.bk/Math.max(1,a.hrs)-b.bk/Math.max(1,b.hrs):b.n-a.n||b.ls-a.ls);
    return {text:few?"Tutors with the most room first (free places, then the share of their hours still open).":"Tutors with the most students first.",
      items:ts.map(x=>tutorItem(x.t,`${x.n} of ${x.max} students · ${x.ls} lessons a week · ${Math.round(x.bk*10)/10} of ${Math.round(x.hrs*10)/10} hours booked${multiOrg(p)?" · "+orgName(x.t.org_id):""}`))}};
  A.teaches=p=>{const ns=p.needs,ts=tutors(p).filter(t=>ns.every(n=>(H().tinfo(t.id).needs||[]).includes(n)));
    return {text:`${ts.length} tutor${ts.length===1?" teaches":"s teach"} ${ns.join(" and ")} need.`,items:ts.map(t=>tutorItem(t,`${nStudents(t.id)} of ${H().tinfo(t.id).max_students} students${multiOrg(p)?" · "+orgName(t.org_id):""}`))}};
  A.needList=p=>{const ns=p.needs,list=kids(p).filter(s=>{const a=H().assessOf(s.k.id)[0];return a&&ns.includes(a.need)});
    return {text:`${list.length} student${list.length===1?" has":"s have"} ${ns.join(" or ")} need on their latest assessment.`,items:list.map(s=>{const a=H().assessOf(s.k.id)[0];return kidItem(s,`${a.scores&&a.scores.composite!=null?a.scores.composite+"% overall · ":""}${C().people[s.k.tutor_id]?"tutor "+H().pname(C().people[s.k.tutor_id]):"no tutor"}`)})}};
  A.inactive=p=>{const n=nDays(p.q,14),list=kids(p).filter(s=>!s.lastActive||(Date.now()-new Date(s.lastActive))/864e5>=n).sort((a,b)=>String(a.lastActive||"").localeCompare(String(b.lastActive||"")));
    return {text:list.length?`${list.length} student${list.length===1?" hasn't":"s haven't"} played in ${n} days or more.`:`Everyone has played in the last ${n} days.`,items:list.map(s=>kidItem(s,`last played ${H().ago(s.lastActive)}${C().people[s.k.tutor_id]?" · tutor "+H().pname(C().people[s.k.tutor_id]):""}`))}};
  A.status=p=>{const want=/attention/.test(p.q)?"attention":/slow/.test(p.q)?"slowing":"ontrack",list=kids(p).filter(s=>s.status===want);
    return {text:`${list.length} student${list.length===1?" is":"s are"} "${H().STATUS[want][0]}".`,items:list.map(s=>kidItem(s,`last played ${H().ago(s.lastActive)} · ${s.last7} games this week`))}};
  A.progress=p=>{const worst=/least|not improv|no progress|declin|worse|drop/.test(p.q),rows=kids(p).map(s=>{const as=H().assessOf(s.k.id).filter((a,i,l)=>a.scores&&a.scores.composite!=null&&!a.scores.incomplete&&a.version===l[0].version);return as.length>1?[s,as[0].scores.composite-as[1].scores.composite,as[0].scores.composite]:null}).filter(Boolean);
    rows.sort((a,b)=>worst?a[1]-b[1]:b[1]-a[1]);
    return {text:rows.length?`${worst?"Smallest":"Biggest"} change in overall reading score between the last two assessments (${rows.length} students have two or more).`:"No student has two assessments yet, so there is no progress to compare.",items:rows.slice(0,25).map(([s,d,c])=>kidItem(s,`${d>=0?"+":""}${d} points · now ${c}%`))}};
  A.morList=p=>{const n=p.mor,list=kids(p).filter(s=>n?+H().morOf(s.k)===n:!H().morOf(s.k));
    return {text:n?`${list.length} student${list.length===1?" is":"s are"} in MOR Level ${n}.`:`${list.length} student${list.length===1?" has":"s have"} no MOR Level set yet.`,items:list.map(s=>kidItem(s,C().people[s.k.tutor_id]?"tutor "+H().pname(C().people[s.k.tutor_id]):"no tutor"))}};
  A.started=p=>{const list=kids(p).filter(s=>H().inProgress(s.k.id));
    return {text:list.length?`${list.length} assessment${list.length===1?" is":"s are"} in progress.`:"No assessment is in progress.",items:list.map(s=>kidItem(s,`started ${new Date(H().inProgress(s.k.id).started_at).toLocaleDateString()}`))}};
  A.count=p=>{const ks=kids(p),ts=tutors(p),fam=new Set(ks.map(s=>s.k.owner)).size,ls=(C().lessons||[]).filter(l=>ks.some(s=>s.k.id===l.kid_id));
    const per=multiOrg(p)?(C().orgs||[]).map(o=>`${o.name}: ${C().stats.filter(s=>s.k.org_id===o.id).length} students, ${Object.values(C().people).filter(t=>t.role==="tutor"&&t.org_id===o.id).length} tutors`):[];
    return {text:`${ks.length} students, ${fam} famil${fam===1?"y":"ies"}, ${ts.length} tutors and ${ls.length} weekly lessons${p.orgs&&p.orgs.length?" in "+p.orgs.map(o=>o.name).join(", "):""}.`,list:per}};
  A.readSign=p=>{const ks=new Set(kids(p).map(s=>s.k.id)),list=(C().readings||[]).filter(r=>ks.has(r.kid_id)&&!r.parent_signed_at);
    return {text:list.length?`${list.length} home reading${list.length===1?" needs":"s need"} a parent's sign-off.`:"Every home reading is signed off.",items:list.map(r=>kidItem(C().byId[r.kid_id],`read ${H().ago(r.created_at)}`))}};
  A.readReview=p=>{const ks=new Set(kids(p).map(s=>s.k.id)),list=(C().readings||[]).filter(r=>ks.has(r.kid_id)&&!r.tutor_reviewed_at);
    return {text:list.length?`${list.length} home reading${list.length===1?" is":"s are"} waiting for tutor feedback.`:"Tutors have given feedback on every home reading.",items:list.map(r=>kidItem(C().byId[r.kid_id],`read ${H().ago(r.created_at)} · ${C().people[C().byId[r.kid_id].k.tutor_id]?"tutor "+H().pname(C().people[C().byId[r.kid_id].k.tutor_id]):"no tutor"}`))}};
  A.noTutor=p=>{const list=kids(p).filter(s=>!s.k.tutor_id);return {text:list.length?`${list.length} student${list.length===1?" has":"s have"} no tutor.`:"Every student has a tutor.",items:list.map(s=>kidItem(s,H().assessState(s)[1],{match:s.k.id}))}};
  A.studentsOf=p=>{const t=p.tutors[0],list=C().stats.filter(s=>s.k.tutor_id===t.id);
    return {text:`${H().pname(t)} has ${list.length} student${list.length===1?"":"s"}.`,items:list.map(s=>kidItem(s,H().lessonsOf(s.k.id).map(l=>`${H().DAYN[l.weekday].slice(0,3)} ${H().tm(l.start_min)}`).join(", ")||"no lessons")),actions:[{label:"Open calendar",tutor:t.id}]}};

  // which answer fits the question
  function route(q){const p={q,days:days(q),len:length(q),orgs:orgsIn(q),tutors:peopleIn(q,"tutor"),kids:kidsIn(q),needs:needsIn(q)};Object.assign(p,times(q));const mm=/\bmor(?: level)? ?([1-5])\b/.exec(q);if(mm)p.mor=+mm[1];
    const has=re=>re.test(q),assess=has(/assess|asses|asess|ases+m|test|screen|quarterl|evaluat/),sched=has(/schedul|plann|booked|on the calendar|set up|date/);
    let i=null;
    if(has(/^(help|hi|hello|hey|what can you)|\bexamples?\b/))i="help";
    else if(p.mor)i="morList";
    else if(has(/(no|without a?|missing a?) ?mor level/))i="morList";
    else if(assess&&has(/in progress|unfinished|not finished|started|incomplete/))i="started";
    else if(assess&&has(/not (been |yet )?schedul|unschedul|no date|isn'?t schedul|aren'?t schedul|hasn'?t been|haven'?t been|without a date|need(s)? (to be )?schedul/))i="dueNotPlanned";
    else if(assess&&has(/waiting|approv|review|pending|submitted/))i="waiting";
    else if(assess&&has(/no (initial )?assess|never|not (been )?assessed|without (an )?assess|need(s)? an initial|initial/))i="noAssess";
    else if(assess&&(sched||rangeOfDays(q)||has(/upcoming|coming up/)))i="planned";
    else if(assess&&has(/due|overdue|late|behind/))i="due";
    else if(has(/sign.?off|signed|unsigned|signature/))i="readSign";
    else if(has(/feedback|review/)&&has(/read/))i="readReview";
    else if(has(/improv|progress|growth|gain|declin|worse|drop/)&&!p.kids.length)i="progress";
    else if(has(/no tutor|without a tutor|unassigned|don'?t have a tutor|doesn'?t have a tutor/))i="noTutor";
    else if(has(/(only|just) (one|1) lesson|once a week|one lesson a week|single lesson/))i="oneLesson";
    else if(has(/no (weekly )?lessons?|without (a )?lessons?|don'?t have (a )?lessons?|not (been )?scheduled|unscheduled|ready to schedul|need(s)? (a )?lessons?|haven'?t been scheduled/))i="noLessons";
    else if(has(/inactive|haven'?t (played|logged)|not playing|no activity|stopped playing|hasn'?t played|not been playing/))i="inactive";
    else if(has(/needs? attention|slowing|on track/))i="status";
    else if(p.tutors.length&&has(/students?|kids|who does|caseload/)&&!has(/open|free|availab/))i="studentsOf";
    else if(p.tutors.length&&has(/open|free|availab|opening|slot|room/))i="tutorFree";
    else if(p.tutors.length&&(p.days.length||has(/schedul|calendar|lessons|day|week|booked/)))i="tutorDay";
    else if(has(/open|opening|availab|free|slot|room for|can take|space/)&&(has(/tutor/)||p.days.length||p.at!=null||p.range))i=has(/most|fewest|least|capacity/)&&!p.days.length&&p.at==null?"load":"openings";
    else if(p.needs.length&&has(/tutor|teach/))i="teaches";
    else if(p.needs.length&&has(/student|kid|who|which/))i="needList";
    else if(has(/most students|fewest|busiest|least busy|workload|caseload|load|capacity|full|how many students does/))i="load";
    else if(has(/how many|count|number of|total/))i="count";
    else if(has(/lessons?/)&&(p.days.length||p.at!=null))i="lessonsAt";
    else if(p.kids.length)i="kidInfo";
    else if(last&&(p.days.length||p.at!=null||p.range||p.orgs.length||p.len)){i=last.intent;
      (p.orgs.length?["days","at","range","len"]:["days","at","range","len","tutors"]).forEach(k=>{const empty=p[k]==null||(Array.isArray(p[k])&&!p[k].length);if(empty&&last.p[k]!=null)p[k]=last.p[k]});if(p.at!=null&&p.range&&!times(q).range)delete p.range;if(times(q).range)delete p.at}
    return {i,p}}
  function answer(q){const {i,p}=route(q.toLowerCase().replace(/[’`]/g,"'"));
    if(!i)return {text:"I'm not sure how to answer that yet. I understand questions about tutor openings, lessons, assessments, students, tutors' workloads and home readings. Try one of these:",chips:SUGGEST.slice(0,6)};
    if(SCHED.includes(i))last={intent:i,p};const r=A[i](p);if(p.orgs.length&&i!=="help")r.text+=` (Only ${p.orgs.map(o=>o.name).join(", ")}.)`;return r}

  // ---------- the chat panel ----------
  function itemHTML(it){if(!it)return "";return `<li>${it.kid?`<button class="askit" data-askkid="${esc(it.kid)}"><b>${esc(it.label)}</b><small>${esc(it.sub||"")}</small></button>`:`<button class="askit" data-asktutor="${esc(it.tutor)}" ${it.iso?`data-iso="${esc(it.iso)}"`:""}><b>${esc(it.label)}</b><small>${esc(it.sub||"")}</small></button>`}
      ${it.extra&&it.extra.plan&&X.view==="admin"?`<button class="linkbtn" data-askplan="${esc(it.extra.plan)}">Schedule</button>`:""}${it.extra&&it.extra.match?`<button class="linkbtn" data-askmatch="${esc(it.extra.match)}">Find a time</button>`:""}${it.tutor?`<button class="linkbtn" data-asktutor="${esc(it.tutor)}">Calendar</button>`:""}</li>`}
  function listHTML(items,cap=12){if(!items||!items.length)return "";const id="l"+Math.random().toString(36).slice(2,7);
    return `<ul class="asklist">${items.slice(0,cap).map(itemHTML).join("")}</ul>${items.length>cap?`<details class="askmore"><summary>Show all ${items.length}</summary><ul class="asklist">${items.slice(cap).map(itemHTML).join("")}</ul></details>`:""}`}
  function replyHTML(r){return `<div class="askmsg bot"><div class="askbub"><p>${esc(r.text)}</p>${r.list&&r.list.length?`<ul class="askplain">${r.list.map(x=>`<li>${esc(x)}</li>`).join("")}</ul>`:""}${listHTML(r.items)}
      ${r.more&&r.more.items.length?`<details class="askmore"><summary>${esc(r.more.title)}</summary>${listHTML(r.more.items,50)}</details>`:""}
      ${r.actions?`<div class="askacts">${r.actions.map(a=>`<button class="btn ghost" data-asktutor="${esc(a.tutor)}">${esc(a.label)}</button>`).join("")}</div>`:""}
      ${r.items&&r.items.length?`<button class="linkbtn askcopy">Copy list</button>`:""}</div>
      ${r.chips?`<div class="askchips">${r.chips.map(c=>`<button class="askchip">${esc(c)}</button>`).join("")}</div>`:""}</div>`}
  function html(ctx){X=ctx;const who=ctx.me.is_super&&!ctx.orgFilter?"all organizations":((ctx.cache.orgs||[]).find(o=>o.id===(ctx.orgFilter||ctx.me.org_id))||{}).name||"your organization";
    return `<div class="askhead"><div><h2>Ask</h2><p class="tag">Ask about tutors, students, lessons, assessments and home readings in ${esc(who)}. Answers come from the portal's data as it is right now; nothing leaves this page.</p></div>${history.length?`<button class="btn ghost" id="askClear">Clear</button>`:""}</div>
      <div class="asklog" id="askLog" aria-live="polite">${history.length?history.map(h=>h.html).join(""):`<div class="askmsg bot"><div class="askbub"><p>Hi! I'm Kyle. Ask me a question, like the ones below.</p></div><div class="askchips">${SUGGEST.map(c=>`<button class="askchip">${esc(c)}</button>`).join("")}</div></div>`}</div>
      <form class="askform" id="askForm" autocomplete="off"><input id="askQ" maxlength="300" placeholder="Ask a question… e.g. Which tutors are open Tuesday at 3pm?" aria-label="Your question"><button class="btn">Ask</button></form>`}
  function wire(el,ctx){X=ctx;if(!el)return;const log=el.querySelector("#askLog"),form=el.querySelector("#askForm"),inp=el.querySelector("#askQ");
    const ask=q=>{q=q.trim();if(!q)return;let r;try{r=answer(q)}catch(e){console.error(e);r={text:"Something went wrong answering that. Try asking another way."}}
      const h=`<div class="askmsg me"><div class="askbub">${esc(q)}</div></div>`+replyHTML(r);history.push({q,html:h,r});if(history.length>40)history.shift();
      if(log.querySelector(".askmsg.bot")&&history.length===1)log.innerHTML="";log.insertAdjacentHTML("beforeend",h);bind(log);
      const msgs=log.querySelectorAll(".askmsg.me");msgs[msgs.length-1].scrollIntoView({behavior:"smooth",block:"start"});
      if(!el.querySelector("#askClear")){el.querySelector(".askhead").insertAdjacentHTML("beforeend",`<button class="btn ghost" id="askClear">Clear</button>`);el.querySelector("#askClear").addEventListener("click",clear)}};
    const clear=()=>{history=[];last=null;el.innerHTML=html(X);wire(el,X)};
    const bind=root=>{root.querySelectorAll(".askchip").forEach(b=>{if(b._w)return;b._w=1;b.addEventListener("click",()=>ask(b.textContent))});
      root.querySelectorAll("[data-askkid]").forEach(b=>{if(b._w)return;b._w=1;b.addEventListener("click",()=>H().detail(b.dataset.askkid))});
      root.querySelectorAll("[data-asktutor]").forEach(b=>{if(b._w)return;b._w=1;b.addEventListener("click",()=>H().openCal(b.dataset.asktutor,b.dataset.iso))});
      root.querySelectorAll("[data-askplan]").forEach(b=>{if(b._w)return;b._w=1;b.addEventListener("click",()=>H().planModal(b.dataset.askplan))});
      root.querySelectorAll("[data-askmatch]").forEach(b=>{if(b._w)return;b._w=1;b.addEventListener("click",()=>H().matchTutors(b.dataset.askmatch))});
      root.querySelectorAll(".askcopy").forEach(b=>{if(b._w)return;b._w=1;b.addEventListener("click",async()=>{const bub=b.closest(".askbub"),txt=[bub.querySelector("p").textContent].concat([...bub.querySelectorAll(".askit")].map(x=>"• "+x.querySelector("b").textContent+" — "+x.querySelector("small").textContent)).join("\n");
        try{await navigator.clipboard.writeText(txt);b.textContent="Copied"}catch(e){b.textContent="Could not copy"}})})};
    bind(el);form.addEventListener("submit",e=>{e.preventDefault();const q=inp.value;inp.value="";ask(q)});
    const c=el.querySelector("#askClear");if(c)c.addEventListener("click",clear);
    if(history.length){const msgs=log.querySelectorAll(".askmsg.me");if(msgs.length)msgs[msgs.length-1].scrollIntoView({block:"start"})}}
  return {html,wire,answer:(q,ctx)=>{if(ctx)X=ctx;return answer(q)},SUGGEST,reset(){history=[];last=null}};
})();
