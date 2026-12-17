"use client";
import {useEffect,useState} from "react";
import {types} from "../opportunities/catalog";
import {request} from "../membership/model";
import {adminUrl} from "../admin/routes";
import {Governance} from "./governance";
import {Apply,Proposal,departments} from "./forms";
import {Reviews} from "./review";
import {Alumni} from "./alumni";
import {type Hub,type Submit,type T,label,title,naira} from "./model";

export type Impact={awards:number;people:number;delivered:number;value:number;groups:{type:string;count:number;delivered:number}[];references:string[]};
export function Report({data,t}:{data:Impact;t:T}){
  return <>
    <div className="metrics">{[[data.people,t("Recipients","Masu amfana")],[data.awards,t("Awards","Tallafi")],
      [data.delivered,t("Fulfilled","An bayar")],[naira(data.value),t("Delivered value","Jimillar da aka bayar")]].map(([n,name])=>
      <article key={name}><strong>{n}</strong><small>{name}</small></article>)}</div>
    <h3>{t("Fulfilment by category","Tallafi bisa nau’i")}</h3>
    {!data.groups.length&&<p>{t("No awards recorded yet.","Babu tallafi tukuna.")}</p>}
    {data.groups.map(g=><div key={g.type} className="summary">{types[g.type as keyof typeof types]?.[t("en","ha")==="ha"?1:0]||g.type} · {g.delivered} / {g.count}
      <progress max={g.count} value={g.delivered}/></div>)}
    {!!data.references.length&&<p>{t("Approved references","Lambobin da aka amince da su")} · {data.references.join(", ")}</p>}
  </>;
}

export function HubPage({ha,offer,initial,stage}:{stage:string;ha:boolean;offer:string;initial:string}){
  const t:T=(a,b)=>ha?b:a;
  const [hub,set]=useState<Hub>();
  const [impact,report]=useState<Impact>();
  const [busy,wait]=useState(true);
  const [error,fail]=useState("");
  const [message,notify]=useState("");
  const [view,tab]=useState(initial);
  const [selected,select]=useState(offer);
  const [destination,link]=useState("");
  const q=ha?"?lang=ha":"";
  async function refresh(){
    report(await request<Impact>("impact"));
    const session=await request<{signedIn:boolean;role?:string}>("session");
    if(session.role&&["programmes","review","governance","awards","inbox","propose","impact"].includes(view)){
      location.replace(adminUrl(view,ha,selected,stage));return;
    }
    if(session.signedIn)set(await request<Hub>("hub"));
    else set(undefined);
  }
  useEffect(()=>{refresh().catch(()=>fail("offline")).finally(()=>wait(false))},[]);
  const send:Submit=async(path,data)=>{
    wait(true);fail("");notify("");link("");
    try{
      const result=await request<{reference?:string;destination?:string;simulation?:boolean}>("hub/"+path,data);
      if(result.destination||result.simulation)link(result.destination||"demo");
      else notify(result.reference?t("Application received","An karɓi buƙata")+" · "+result.reference:t("Saved","An ajiye"));
      if(path.endsWith("/govern")){select("");tab("governance")}
      if(result.reference){select("");tab(hub?.role?"review":"mine")}
      await refresh();
    }catch(e){fail(e instanceof Error?e.message:"offline")}
    finally{wait(false);window.scrollTo(0,0)}
  };
  const errors:Record<string,string>={
    "403":t("This action is not authorised.","Ba ka da izini."),eligibility:t("Check the required membership and study profile.","Duba sharuɗɗan zama mamba da karatu."),
    minutes:t("Record the Board minutes reference.","Rubuta lambar rahoton taro."),pending:t("Close intake and finish assessments first.","A kammala tantancewa tukuna."),
    reason:t("Enter a reason.","Rubuta dalili."),stale:t("A reviewer changed this record. Reload before deciding.","An sabunta bayanai. Sake buɗe shafin."),
    capacity:t("All awards have been allocated. A place must be released first.","Gurabe sun cika."),
    fields:t("Check the required values, questions and limits.","Duba amsoshi da iyakoki."),
    duplicate:t("This request already exists.","An riga an aika wannan buƙata."),repeat:t("Previous award restrictions apply.","Akwai ƙa’ida ga wanda ya taɓa amfana."),
    full:t("The application limit has been reached.","An cika adadin buƙatu."),closed:t("Applications have closed.","An rufe buƙatu.")
  };
  const sections:Record<string,string>={programmes:t("Programmes","Shirye-shirye"),impact:t("Impact","Tasiri")};
  if(hub){
    sections.mine=t("My applications","Buƙatuna");sections.saved=t("Saved","Ajiya");
    sections.sponsor=t("Sponsorship","Tallafi");sections.propose=departments[hub.role]?t("Propose","Ba da shawara"):t("Offer support","Bayar da tallafi");
    if(hub.bio)sections.alumni=t("Alumni & mentoring","Tsoffin ɗalibai");
    sections.governance=t("Approvals","Amincewa");
    if(["RegistrationOfficer","President","AcademicDirector","Trustee","Committee"].includes(hub.role)){sections.review=t("Review","Tantancewa");sections.awards=t("Beneficiaries","Masu amfana")}
    sections.inbox=t("Inbox","Saƙonni")+" · "+hub.notices.filter(n=>!n.seen).length;
  }
  const p=hub?.programmes.find(p=>p.id===selected);
  const login="/membership"+q;
  const target="/hub?view="+encodeURIComponent(view)+(selected?"&offer="+encodeURIComponent(selected):"");
  return <main className="membership hub">
    <div className="wrap bar"><a className="brand" href={"/"+q}><img width="48" src="/crest.webp" alt=""/>YAKSA</a>
      <a href={target+(ha?"":"&lang=ha")}>{t("Hausa","English")}</a>
      {hub?.role&&<a href={"/admin"+q}>{t("Dashboard","Allon jami’i")}</a>}
      <a href={login}>{hub?t("Account","Asusu"):t("Sign in","Shiga")}</a></div>
    <section className="panel">
      <div className="tag">{hub?.role||t("Student services","Hidimar ɗalibai")}</div>
      <h1>{sections[view]||sections.programmes}</h1>
      <p>{t("Prototype · Use fictional data only.","Gwaji · A yi amfani da bayanan gwaji kawai.")}</p>
      <div className="tabs">{Object.entries(sections).map(([id,name])=><button disabled={busy} key={id} aria-pressed={id===view} onClick={()=>{
        if(hub?.role&&["programmes","review","governance","awards","inbox","propose","impact"].includes(id)){location.assign(adminUrl(id,ha));return;}
        tab(id);select("");fail("");notify("");link("");history.replaceState(null,"","/hub?view="+id+(ha?"&lang=ha":""));
      }}>{name}</button>)}</div>
      {error&&<p role="alert">{errors[error]||t("Unable to continue. Check the API and reload.","An kasa ci gaba. Sake buɗe shafin.")}</p>}
      {message&&<p role="status" className="summary">{message}</p>}
      {destination&&(destination==="demo"?<p role="status">{t("Demo provider reached. Nothing was submitted.","An isa shafin gwaji. Ba a aika kome ba.")}</p>:<a className="btn" rel="noreferrer" href={destination}>{t("Continue to provider","Ci gaba")} ↗</a>)}
      {busy&&<p>{t("Loading…","Ana jira…")}</p>}
      {view==="impact"&&impact?<Report data={impact} t={t}/>:!hub?!busy&&<p><a href={login+(q?"&":"?")+"return="+encodeURIComponent(target)}>{t("Sign in or create an account to continue","Shiga ko buɗe asusu")} →</a></p>:
      <fieldset disabled={busy} className="work">
        {["programmes","sponsor","saved"].includes(view)&&(p?<Apply key={p.id} h={hub} p={p} send={send} t={t}/>:<>
          {view==="sponsor"&&<div className="summary">
            <strong>{t("My proposed commitments","Tallafin da na gabatar")}</strong>
            <p>{naira(hub.programmes.filter(x=>x.own&&x.state!=="withdrawn"&&x.rules.route==="hosted")
              .reduce((total,x)=>total+x.rules.value*x.rules.places,0))} · {t("estimated, no funds collected","ƙiyasin kuɗi kawai")}</p>
            <button className="text" onClick={()=>tab("propose")}>{t("Offer a sponsorship or placement","Gabatar da tallafi ko aiki")} →</button>
          </div>}
          {hub.programmes.filter(x=>view==="saved"?hub.saved.includes(x.id):view==="sponsor"?x.own||hub.role==="AcademicDirector":x.state==="published").map(x=>
            <article key={x.id}>
              <div className="tag">{x.rules.provider}</div>
              <h3>{title(x,t)}</h3>
              <p>{label(x.state,t)} · {x.rules.closes} WAT · {x.count}/{x.rules.intake}</p>
              {x.state==="published"&&<button className="text" onClick={()=>{select(x.id);link("");notify("");window.scrollTo(0,0)}}>{t("Open","Duba")} →</button>}
              {view==="sponsor"&&<>
                <p>{x.rules.source} · {x.rules.places} × {naira(x.rules.value)} · {x.rules.selection}</p>
                <p>{x.allocated} {t("places awarded","guraben da aka bayar")} · {naira(x.delivered)} {t("delivered","an bayar")}</p>
                <p>{x.rules.description} · {x.rules.benefit} · {x.rules.criteria}</p>
                <p>{x.rules.route} · {x.rules.destination} · {x.rules.audience} · {x.rules.level} · {x.rules.repeat} · {x.rules.gender} {x.rules.ward}</p>
                {x.rules.questions.map((question,n)=><p key={n}>{question.label} · {question.kind} {question.choices.join(", ")}</p>)}
              </>}
            </article>)}
          {view==="saved"&&!hub.saved.length&&<p>{t("No bookmarks yet.","Babu ajiya tukuna.")}</p>}
          <a href={"/opportunities"+q}>{t("Search opportunities","Nemi dama")} →</a>
        </>)}
        {["review","mine","awards"].includes(view)&&<Reviews programme={selected} initialStage={selected?stage:""} key={view} view={view} h={hub} t={t} send={send}/>}
        {view==="propose"&&<Proposal key={selected} role={hub.role} item={hub.governance.find(x=>x.token===selected)} t={t} send={send}/>}
        {view==="governance"&&<Governance programme={selected} h={hub} t={t} send={send} edit={token=>{select(token);tab("propose");window.scrollTo(0,0)}}/>}
        {view==="alumni"&&hub.bio&&<Alumni h={hub} t={t} send={send}/>}
        {view==="inbox"&&<><button className="text" onClick={()=>send("read",{})}>{t("Mark all read","An karanta duka")}</button>
          {hub.notices.map((n,k)=><article key={k}><strong>{n.seen?"":"● "}{label(n.action,t)} · {n.subject}</strong><p>{n.detail}</p><small>{new Date(n.at).toLocaleString()}</small></article>)}</>}
      </fieldset>}
    </section>
  </main>
}
