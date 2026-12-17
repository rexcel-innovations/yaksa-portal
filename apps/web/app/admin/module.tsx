"use client";
import {useContext,useEffect,useState} from "react";
import {useRouter,useSearchParams} from "next/navigation";
import {AccessDesk,Audit} from "./access";
import {Content} from "./content";
import {OfficeContext} from "./dashboard";
import {adminUrl} from "./routes";
import {Register,Drawer,type Row} from "./table";
import {request,type Session,type Entry as Case,type Review} from "../membership/model";
import {Officer} from "../membership/officer";
import {type Hub,type Submit,title,naira} from "../hub/model";
import {Governance} from "../hub/governance";
import {Proposal,Apply} from "../hub/forms";
import {Reviews,download} from "../hub/review";
import {Report,type Impact} from "../hub/workspace";

export function Module(){
  const {view,ha,role,refresh,stamp}=useContext(OfficeContext);
  const router=useRouter(),params=useSearchParams();
  const offer=params.get("offer")||"",stage=params.get("stage")||"";
  const t=(a:string,b:string)=>ha?b:a;
  const [hub,setHub]=useState<Hub>();
  const [cases,setCases]=useState<Case[]>();
  const [review,inspect]=useState<Review>();
  const [profile,account]=useState<Session>();
  const [report,stats]=useState<Impact>();
  const [id,select]=useState(["governance","programmes"].includes(view)?offer:"");
  const [error,fail]=useState("");
  const [message,notify]=useState("");
  const [busy,wait]=useState(false);
  useEffect(()=>{
    let active=true;
    async function load(){
      if(["access","audit","appointments","content"].includes(view))return;
      if(view==="membership"){const data=await request<Case[]>("cases");if(active)setCases(data)}
      else if(view==="profile"){const data=await request<Session>("session");if(active)account(data)}
      else if(view==="impact"){const data=await request<Impact>("impact");if(active)stats(data)}
      else {const data=await request<Hub>("hub");if(active)setHub(data)}
    }
    load().catch(()=>{if(active)fail(t("Unable to load. Refresh to retry.","An kasa buɗewa. Sake gwadawa."))});
    return ()=>{active=false};
  },[view,stamp]);
  function close(){select("");inspect(undefined);fail("")}
  async function run(work:()=>Promise<void>){
    wait(true);fail("");notify("");
    try{await work()}catch(e){
      const code=e instanceof Error?e.message:"";
      const errors:Record<string,string>={stale:t("Record changed. Refresh before deciding.","An sabunta bayanai. Sake buɗewa."),
        fields:t("Check required fields, dates and totals.","Duba bayanai da jimilla."),pending:t("Complete assessments and close intake first.","Kammala tantancewa tukuna."),
        capacity:t("Check remaining places.","Duba gurabe."),reason:t("Enter a reason.","Rubuta dalili."),"403":t("Access denied.","Babu izini.")};
      fail(errors[code]||t("Unable to complete this action. ","An kasa kammalawa. ")+code);
    }finally{wait(false)}
  }
  function done(){close();notify(t("Saved","An ajiye"));refresh()}
  const send:Submit=(path,body)=>run(async()=>{
    await request("hub/"+path,body);done();
    if(view==="propose")router.push(adminUrl("governance",ha));
  });
  const alert=error&&<p role="alert">{error}</p>;
  const loading=<p role="status">{t("Loading…","Ana jira…")}</p>;
  if(view==="audit")return <Audit ha={ha} stamp={stamp}/>;
  if(view==="access"||view==="appointments")return <AccessDesk appointments={view==="appointments"} ha={ha} stamp={stamp} refresh={refresh}/>;
  if(view==="content")return <Content ha={ha} stamp={stamp} refresh={refresh}/>;
  function content(){
    if(view==="membership")return cases?<><Register t={t} rows={cases.map(c=>({id:c.id,name:c.phoneNumber,detail:t("Membership","Rajista"),state:c.state,info:c.updated.slice(0,10)}))}
      open={key=>run(async()=>inspect(await request<Review>("cases/"+key)))}/>
      {review&&<Drawer t={t} close={close}>{alert}<Officer t={t} entries={cases} review={review} inspect={()=>{}} decide={(r,f)=>run(async()=>{
        await request("cases/"+r.id,{version:r.version,...Object.fromEntries(f)});done()
      })}/></Drawer>}</>:loading;
    if(view==="profile")return profile?<><dl><dt>{t("Office","Muƙami")}</dt><dd>{role}</dd><dt>{t("Phone","Lamba")}</dt><dd>{profile.phoneNumber}</dd>
      <dt>{t("Email","Imel")}</dt><dd>{profile.email||"—"}</dd></dl>
      <button className="btn" onClick={()=>run(async()=>{await request("logout",{});location.replace(ha?"/membership?lang=ha":"/membership")})}>{t("Sign out","Fita")}</button></>:loading;
    if(view==="impact")return report?<Report data={report} t={t}/>:loading;
    if(!hub)return loading;
    const h=hub;
    const edit=(token:string)=>router.push(adminUrl("propose",ha,token));
    if(view==="propose"){
      const item=h.governance.find(x=>x.own&&x.kind==="programme"&&x.token===offer);
      if(offer&&!item)return <p role="alert">{t("Draft unavailable. Reopen Approvals.","Sake buɗe shafin amincewa.")}</p>;
      return <Proposal key={offer} role={role} item={item} send={send} t={t}/>;
    }
    let rows:Row[]=[],detail:React.ReactNode=null;
    const reviewing=view==="review"||view==="awards";
    const entries=h.entries.filter(e=>(view!=="awards"||e.award)&&(role!=="AssignedReviewer"||!e.own));
    if(reviewing){
      const programme=h.programmes.find(p=>p.id===offer);
      entries.sort((a,b)=>programme?.rules.selection==="first"?a.created.localeCompare(b.created):(b.score??-1)-(a.score??-1)||a.created.localeCompare(b.created));
      rows=entries.map(e=>({id:e.id,name:[e.reference,e.person?.name].filter(Boolean).join(" · "),detail:h.programmes.find(p=>p.id===e.programmeId)?.rules.title||e.programmeId,
        group:e.programmeId,state:view==="awards"?e.award!.state:e.state,info:view==="awards"?naira(e.award!.value):e.score!=null?e.score+"/100":e.created.slice(0,10),search:e.person?.school+" "+e.person?.level}));
      const entry=entries.find(e=>e.id===id);
      if(entry)detail=<Reviews detail h={{...h,entries:[entry]}} t={t} send={send} view={view} programme={entry.programmeId} initialStage=""/>;
    }else if(view==="programmes"){
      rows=h.programmes.map(p=>({id:p.id,name:title(p,t),detail:p.rules.provider,state:p.paused?"paused":p.state,info:p.count+"/"+p.rules.intake+" · "+p.rules.closes}));
      const p=h.programmes.find(p=>p.id===id);
      if(p)detail=<><h2>{title(p,t)}</h2><p>{p.rules.description}</p><p>{p.rules.benefit}</p><p>{p.rules.criteria}</p>
        <p>{p.rules.places} × {naira(p.rules.value)} · {p.allocated} {t("awarded","an bayar")} · {naira(p.delivered)} {t("delivered","an bayar")}</p>
        {role==="RegistrationOfficer"&&p.rules.route==="hosted"&&<Apply assisted h={h} p={p} send={send} t={t}/>}</>;
    }else if(view==="inbox"){
      rows=h.notices.map((n,i)=>({id:String(i),name:n.action,detail:n.subject,state:n.seen?"read":"unread",info:n.at.slice(0,10),search:n.detail}));
      const notice=id?h.notices[Number(id)]:null;
      if(notice)detail=<><h2>{notice.action}</h2><p>{notice.subject}</p><p>{notice.detail}</p></>;
    }else if(view==="governance"){
      const latest=h.governance.filter((x,i,all)=>i===all.findIndex(y=>x.subject===y.subject&&x.kind===y.kind));
      rows=latest.map(x=>({id:x.token,name:x.rules?.title||t("Support offer","Tallafi"),detail:x.kind+" · v"+x.revision,state:x.stage,
        info:x.due?new Date(x.due).toLocaleString("en-GB",{timeZone:"Africa/Lagos"})+" WAT":x.history.at(-1)?.at.slice(0,10)||"—"}));
      if(role==="Committee")for(const p of h.programmes){
        const group=h.entries.filter(e=>e.programmeId===p.id);
        if(!p.paused&&p.state==="published"&&p.allocated<p.rules.places&&group.some(e=>["shortlisted","waitlisted"].includes(e.state))&&
          (p.count>=p.rules.intake||p.rules.closes<new Date(Date.now()+3600000).toISOString().slice(0,10))&&!latest.some(x=>x.subject===p.id&&x.stage==="president"&&x.kind==="shortlist"))
          rows.unshift({id:p.id,name:title(p,t),detail:t("Submit shortlist","Aika jerin"),state:"committee",info:p.allocated+"/"+p.rules.places});
      }
      const subject=latest.find(x=>x.token===id)?.subject||id;
      if(id)detail=<Governance programme={subject} h={h} t={t} send={send} edit={edit}/>;
    }
    return <>
      {view==="inbox"&&<button onClick={()=>send("read",{})}>{t("Mark all read","An karanta duka")}</button>}
      <Register t={t} rows={rows} open={key=>{fail("");notify("");select(key)}} group={reviewing?offer:""} initial={stage}
        exportRows={reviewing?ids=>download(entries.filter(e=>ids.has(e.id))):undefined}/>
      {detail&&<Drawer t={t} close={close}>{alert}{detail}</Drawer>}
    </>;
  }
  return <section className="panel hub desk"><fieldset className="work" disabled={busy}>
    {!id&&!review&&alert}{message&&<p role="status">{message}</p>}{content()}
  </fieldset></section>
}
