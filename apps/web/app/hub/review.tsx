import {useState} from "react";
import {type Hub,type Entry,type Submit,type T,title,naira,label} from "./model";

function actions(h:Hub,e:Entry){
  const list:string[]=[];
  if((e.own||h.role==="RegistrationOfficer")&&e.award?.state!=="fulfilled"&&!["withdrawn","unsuccessful"].includes(e.state))list.push("withdrawn");
  if(e.consent&&(e.own||["President","RegistrationOfficer"].includes(h.role)))list.push("revoke");
  if(e.own)return list.filter(x=>e.own);
  if(h.role==="RegistrationOfficer"&&e.state==="submitted")list.push("screened","unsuccessful");
  if(["AcademicDirector","AssignedReviewer"].includes(h.role)&&e.state==="screened")list.push("assessed","unsuccessful");
  if(h.role==="Committee"&&e.state==="assessed")list.push("shortlisted","waitlisted","unsuccessful");
  if(h.role==="RegistrationOfficer"&&e.award?.state==="pending")list.push("fulfilled");
  if(h.role==="President"&&e.consent&&e.award?.state==="fulfilled"&&!e.award.published)list.push("publish");
  return list;
}
export function download(rows:Entry[]){
  const quote=(s:string)=>'"'+(/^[\s]*[=+@-]/.test(s)?"'":"")+s.replaceAll('"','""')+'"';
  const csv=["Reference,Institution,Level,Status,Score,Sponsor,Award date,Value,Fulfilment",...rows.map(e=>
    [e.reference,e.person?.school,e.person?.level,e.state,e.score,e.award?.sponsor,e.award?.granted,e.award?.value,e.award?.state]
      .map(v=>quote(String(v??""))).join(","))].join("\r\n");
  const a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));a.download="yaksa-register.csv";a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
export function Reviews({h,t,send,view,programme,initialStage,detail=false}:{detail?:boolean;programme:string;initialStage:string;h:Hub;t:T;send:Submit;view:string}){
  const [filter,set]=useState("");
  const [pid,choose]=useState(programme);
  const [stage,change]=useState(initialStage);
  const programmes=h.programmes.filter(p=>p.rules.route==="hosted");
  const selected=programmes.find(p=>p.id===pid);
  const entries=h.entries.filter(e=>view==="mine"?e.own:view==="awards"?e.award:true);
  const rows=entries.filter(e=>(!pid||e.programmeId===pid)&&(!stage||stage===e.state||stage===e.award?.state)&&
    [e.person?.school,e.person?.level,e.reference,e.person?.name].some(v=>v?.toLowerCase().includes(filter.toLowerCase())))
    .sort((a,b)=>selected?.rules.selection==="first"?a.created.localeCompare(b.created):(b.score??-1)-(a.score??-1)||a.created.localeCompare(b.created));
  return <>
    {!detail&&<><div className="pair">
      <label>{t("Programme","Shiri")}<select value={pid} onChange={e=>choose(e.target.value)}><option value="">{t("All","Duka")}</option>
        {programmes.map(p=><option key={p.id} value={p.id}>{title(p,t)}</option>)}</select></label>
      <label>{t("Stage","Matsayi")}<select value={stage} onChange={e=>change(e.target.value)}><option value="">{t("All","Duka")}</option>
        {Array.from(new Set(entries.flatMap(e=>[e.state,e.award?.state||""]))).filter(Boolean).map(s=><option value={s} key={s}>{label(s,t)}</option>)}</select></label>
    </div>
    <label>{t("Institution, study level, name or reference","Makaranta, mataki, suna ko lamba")}<input type="search" value={filter} onChange={e=>set(e.target.value)}/></label>
    <div className="actions"><strong>{rows.length} · {selected?.rules.selection==="first"?t("Earliest first","Na farko"):t("Highest score first","Mafi maki a farko")}</strong>
      {h.role&&view!=="mine"&&<button className="text" onClick={()=>download(rows)}>{t("Export filtered CSV","Sauke CSV")}</button>}</div>
    {selected&&<p>{selected.rules.criteria} · {entries.filter(e=>e.programmeId===pid&&e.state==="selected").length}/{selected.rules.places} {t("awarded","an bayar")}</p>}
    </>}
    {rows.map((e,index)=>{
      const p=programmes.find(x=>x.id===e.programmeId);
      const choices=actions(h,e);
      return <details open={detail||undefined} key={e.version}><summary>{index+1}. {e.reference} · {label(e.state,t)} {e.score!=null?" · "+e.score+"/100":""}
        <small>{p?title(p,t):e.programmeId} · {e.person?.name} · {new Date(e.created).toLocaleDateString("en-GB")} {e.offline?" · Offline":""}</small></summary>
        {e.person&&<p>{e.person.school} · {e.person.level} · {e.person.ward}</p>}
        {p&&<p>{p.rules.selection} · {p.rules.criteria}</p>}
        {e.answers?.map((answer,k)=><div key={k}><strong>{p?.rules.questions[k]?.label}</strong>
          {p?.rules.questions[k]?.kind==="image"&&answer?answer.startsWith("data:application/pdf;")?<a download="evidence.pdf" href={answer}>{t("Download PDF","Sauke PDF")}</a>:<img alt="Evidence" src={answer}/>:<p>{answer||"—"}</p>}</div>)}
        {e.award&&<div className="summary"><b>{e.award.sponsor} · {naira(e.award.value)}</b>
          <p>{label(e.award.state,t)} · {e.award.granted.slice(0,10)} {e.award.published?" · "+t("Reference published","An wallafa lamba"):""}</p>
          {e.award.evidence&&<p>{e.award.evidence}</p>}</div>}
        {e.history.map((event,k)=><p key={k}><small>{event.at.slice(0,10)} · {label(event.action,t)} · {event.detail}</small></p>)}
        {!!choices.length&&<form onSubmit={ev=>{
          ev.preventDefault();const f=new FormData(ev.currentTarget);
          if(confirm(t("Record this decision?","A ajiye wannan hukunci?")))void send(e.programmeId+"/decision/"+e.id,
            {version:e.version,action:f.get("action"),reason:f.get("reason"),score:f.get("score")?Number(f.get("score")):null});
        }}>
          <label>{t("Action","Mataki")}<select name="action" required defaultValue=""><option value="">—</option>
            {choices.map(x=><option value={x} key={x}>{label(x,t)}</option>)}</select></label>
          {choices.includes("assessed")&&<label>{t("Assessment score · 0–100","Maki · 0–100")}<input type="number" name="score" min={0} max={100} required/></label>}
          <label>{t("Reason visible to applicant, or private fulfilment evidence reference","Dalili ko shaidar bayarwa")}<textarea name="reason" maxLength={300} required/></label>
          <button className="btn">{t("Confirm","Tabbatar")}</button>
        </form>}
      </details>;
    })}
  </>
}
