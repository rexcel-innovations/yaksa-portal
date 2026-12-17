import {useEffect,useState} from "react";
import {request} from "../membership/model";
import {Register,Drawer} from "./table";

type Term={id:string;accountId:string;phoneNumber:string;kind:string;title:string;programmeId?:string;authority:string;
  removalRef?:string;starts:string;ends:string;revoked?:string};
type Directory={me:string;roles:string[];rows:Term[];now:string;programmes:{id:string;title:string}[]};
type Log={id:string;at:string;actor:string;action:string;target:string;outcome:string;requestId:string};
const date=(s:string)=>new Date(s).toLocaleString("en-GB",{timeZone:"Africa/Lagos",dateStyle:"medium",timeStyle:"short"})+" WAT";
const name=(s:string)=>s.replace(/([a-z])([A-Z])/g,"$1 $2");
const rights:Record<string,string>={
 AccessAdministrator:"Manage office terms, permissions and reviewer assignments. Inspect the audit log.",
 AssignedReviewer:"Assess screened applications in the selected programme. No membership or award decisions.",
 RegistrationOfficer:"Verify membership, screen applications, record assisted entries and fulfilment.",
 AcademicDirector:"Propose educational programmes and assess screened applications.",
 Committee:"Shortlist assessed applicants and submit consolidated recommendations.",
 SecretaryGeneral:"Review programmes, recommend approval or rejection and return for changes.",
 AssistantSecretary:"Review a proposal during a presidential delegation.",
 FinancialSecretary:"Review budgets and confirm or return proposals.",
 Trustee:"Record Board decisions and inspect anonymised beneficiary records.",
 President:"Decide on publication, delegate Secretary review and approve consolidated shortlists.",
 Editor:"Draft, publish and withdraw public content and member notices.",
 WelfareOfficer:"Propose welfare and financial assistance programmes.",
 SportsDirector:"Propose sport programmes.",SocialDirector:"Propose social and community programmes.",
 PublicRelations:"Propose awareness campaigns."
};
export function termStatus(x:Term,now:number){
  return x.revoked?"revoked":Date.parse(x.ends)<=now?"expired":Date.parse(x.starts)>now?"scheduled":"active";
}
export function AccessDesk({appointments,ha,stamp,refresh}:{appointments:boolean;ha:boolean;stamp:string;refresh:()=>void}){
  const t=(en:string,h:string)=>ha?h:en;
  const [data,set]=useState<Directory>();
  const [id,open]=useState("");
  const [role,choose]=useState("");
  const [busy,wait]=useState(false);
  const [error,fail]=useState("");
  const [message,notify]=useState("");
  const kind=appointments?"appointment":"grant";
  useEffect(()=>{
    let active=true;
    request<Directory>("access").then(r=>{if(active){set(r);fail("")}}).catch(()=>{if(active){set(undefined);fail(t("Access unavailable. Refresh to retry.","Ba a samu izini ba."))}});
    return ()=>{active=false};
  },[stamp]);
  function close(){open("");choose("");fail("")}
  if(!data)return <p role={error?"alert":"status"}>{error||t("Loading…","Ana jira…")}</p>;
  const now=Date.parse(data.now);
  const rows=data.rows.filter(x=>x.kind===kind);
  const row=rows.find(x=>x.id===id);
  const scope=(x:Term)=>data.programmes.find(p=>p.id===x.programmeId)?.title||x.programmeId;
  const create=appointments?t("Record appointment","Rubuta naɗi"):t("Grant access","Ba da izini");
  const remove=appointments?t("End appointment","Ƙare naɗi"):t("Revoke access","Janye izini");
  const errors:Record<string,string>={
    account:t("No registered account matches that phone.","Ba a sami asusu da wannan lamba ba."),
    overlap:t("This term overlaps an existing record. Check active and scheduled permissions.","Akwai wani wa’adi a wannan lokaci."),
    tenure:t("The end must be in the future and after the start.","A duba ranakun wa’adi."),
    scope:t("Select a hosted programme that this reviewer does not own.","Zaɓi shirin da ba na wannan jami’i ba."),
    reference:t("Enter the authorising reference.","Rubuta lambar izini."),
    stale:t("The record changed. Refresh to continue.","An sabunta bayanai."),
    "403":t("You cannot change your own access or act without permission.","Ba za ka canza izinin kanka ba.")
  };
  async function submit(f:FormData){
    const starts=f.get("starts"),ends=f.get("ends");
    const body=row?{kind:"revoke",id:row.id,reference:f.get("reference")}:
      {kind,phone:f.get("phone"),title:f.get("title"),programmeId:f.get("programme"),reference:f.get("reference"),
        starts:starts?starts+":00+01:00":null,ends:ends+":00+01:00"};
    if(!confirm([row?remove:create,row?.phoneNumber||body.phone,row?.title||body.title].join(" · ")+"?"))return;
    wait(true);fail("");
    try{
      await request("access",body);
      close();notify(t("Record saved.","An ajiye."));refresh();
    }catch(e){fail(errors[e instanceof Error?e.message:""]||t("Check the fields and try again.","A duba bayanai."))}
    finally{wait(false)}
  }
  return <section className="panel desk accessDesk">
    <div className="actions"><p>{appointments?t("Appointments record service dates. Grant software access separately.","Naɗi ba ya ba da izinin amfani da manhaja."):
      t("Permissions apply during the recorded term. Changes take effect on the next request.","Izini yana aiki a cikin wa’adin da aka rubuta.")}</p>
      <button className="btn" onClick={()=>{open("new");notify("")}}>＋ {create}</button></div>
    {message&&<p role="status">{message}</p>}
    <Register t={t} open={key=>{open(key);notify("")}} rows={rows.map(x=>({id:x.id,name:name(x.title),detail:[x.phoneNumber,scope(x)].filter(Boolean).join(" · "),
      state:termStatus(x,now),info:date(x.revoked||x.ends),search:x.authority+" "+x.accountId}))}/>
    {id&&<Drawer t={t} close={close}>
      <h2>{row?name(row.title):create}</h2>
      {row&&<dl>
        <dt>{t("Account","Asusu")}</dt><dd>{row.phoneNumber}<small>{row.accountId}</small></dd>
        <dt>{t("Term","Wa’adi")}</dt><dd>{date(row.starts)} – {date(row.ends)}</dd>
        {scope(row)&&<><dt>{t("Programme","Shiri")}</dt><dd>{scope(row)}</dd></>}
        <dt>{t("Authority","Izini")}</dt><dd>{row.authority}</dd>
        <dt>{t("Record ID","Lambar bayani")}</dt><dd>{row.id}</dd>
        {row.revoked&&<><dt>{remove}</dt><dd>{date(row.revoked)} · {row.removalRef}</dd></>}
      </dl>}
      {row&&!appointments&&<p className="summary">{rights[row.title]}</p>}
      {row?.accountId===data.me?<p>{t("Your own record is read-only.","Ba za ka canza na kanka ba.")}</p>:
      (!row||["active","scheduled"].includes(termStatus(row,now)))&&<form onSubmit={e=>{e.preventDefault();void submit(new FormData(e.currentTarget))}}>
        {!row&&<>
          <label>{t("Registered phone number","Lambar wayar asusu")}<input required name="phone" type="tel" autoComplete="off"/></label>
          {appointments?<label>{t("Office title","Muƙami")}<input required name="title" maxLength={80}/></label>:
            <><label>{t("Permission role","Matsayin izini")}<select name="title" value={role} required onChange={e=>choose(e.target.value)}>
              <option value="">—</option>{data.roles.map(r=><option key={r} value={r}>{name(r)}</option>)}</select></label>
            {role&&<p className="summary">{rights[role]}</p>}
            {role==="AssignedReviewer"&&<label>{t("Hosted programme","Shirin YAKSA")}<select name="programme" required defaultValue="">
              <option value="">—</option>{data.programmes.map(p=><option key={p.id} value={p.id}>{p.title} · {p.id.slice(0,8)}</option>)}</select></label>}</>}
          <label>{t("Start · WAT · Leave blank for now","Fara · WAT")}<input type="datetime-local" name="starts"/></label>
          <label>{t("End · WAT","Ƙarshe · WAT")}<input required type="datetime-local" name="ends"/></label>
        </>}
        <label>{t("Authorising reference","Lambar izini")}<input name="reference" required maxLength={160}/></label>
        {error&&<p role="alert">{error}</p>}
        <button className="btn" disabled={busy}>{row?remove:create}</button>
      </form>}
    </Drawer>}
  </section>
}
export function Audit({ha,stamp}:{ha:boolean;stamp:string}){
  const t=(a:string,b:string)=>ha?b:a;
  const [page,move]=useState(0),[query,search]=useState("");
  const [result,set]=useState<{total:number;items:Log[]}>();
  const [error,fail]=useState(false);
  useEffect(()=>{
    let active=true;set(undefined);fail(false);
    request<{total:number;items:Log[]}>("access/audit?page="+page+"&query="+encodeURIComponent(query))
      .then(r=>{if(active)set(r)}).catch(()=>{if(active)fail(true)});
    return ()=>{active=false};
  },[stamp,page,query]);
  return <section className="panel desk">
    <form className="listTools" onSubmit={e=>{e.preventDefault();move(0);search(String(new FormData(e.currentTarget).get("query")||""))}}>
      <input type="search" name="query" placeholder={t("Actor, target, action, request ID or outcome","Nemo aiki ko sakamako")} aria-label={t("Search audit records","Nemo tarihi")}/>
      <button>{t("Search","Nema")}</button></form>
    {error?<p role="alert">{t("Unable to read audit records.","An kasa karanta tarihi.")}</p>:!result?<p role="status">{t("Loading…","Ana jira…")}</p>:<>
    <div className="pager"><small>{result.total} · {page+1}/{Math.max(1,Math.ceil(result.total/50))}</small>
      <button disabled={!page} onClick={()=>move(page-1)}>← {t("Previous","Baya")}</button>
      <button disabled={(page+1)*50>=result.total} onClick={()=>move(page+1)}>{t("Next","Gaba")} →</button></div>
    {result.items.map(x=><details className="auditLine" key={x.id}><summary>{x.action} · {x.outcome}<small>{date(x.at)}</small></summary>
      <dl><dt>{t("Actor","Mai aiki")}</dt><dd>{x.actor}</dd><dt>{t("Target","Manufa")}</dt><dd>{x.target}</dd>
        <dt>{t("Request ID","Lambar buƙata")}</dt><dd>{x.requestId}</dd></dl></details>)}</>}
  </section>
}
