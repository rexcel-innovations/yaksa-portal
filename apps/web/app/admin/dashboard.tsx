"use client";
import Link from "next/link";
import {usePathname,useSearchParams} from "next/navigation";
import {adminUrl,adminView} from "./routes";
import {createContext,useEffect,useState} from "react";
import {request} from "../membership/model";
import {departments} from "../hub/forms";

type Task={action:string;view:string;count:number;title?:string;programme?:string;due?:string;stage?:string};
type Event={action:string;area?:string;at:string;seen?:boolean};
type Summary={role:string;now:string;active:number;alumni:number;published:number;open:number;applications:number;
  delivered:number;unread:number;tasks:Task[];notifications:Event[];history:Event[]};
const paths={
  appointments:"M4 5h16v16H4z M8 3v5 M16 3v5 M4 11h16 M8 15h4",
  access:"M12 2l8 3v7q0 6-8 10-8-4-8-10V5z M8 12l3 3 5-6",
  audit:"M3 12a9 9 0 1 0 3-7L3 8 M3 3v5h5 M12 7v5l4 2",
  content:"M4 3h12v18H4z M8 8h5 M8 12h5 M8 16h3 M20 5v14",
  home:"M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  membership:"M15 21v-2a6 6 0 0 0-12 0v2 M9 11a4 4 0 1 0 0-8 4 4 0 1 0 0 8 M17 4q6 4 0 7 M18 14q4 1 4 7",
  programmes:"M2 6l10-4 10 4-10 5z M5 8v8q7 6 14 0V8 M22 6v10",
  review:"M5 3h14v18H5z M8 8h8 M8 12h8 M8 16h4",
  governance:"M20 12a9 9 0 1 1-5-8 M8 11l4 4L22 4",
  inbox:"M4 16h16l-2-4V9a6 6 0 0 0-12 0v3z M10 20q2 3 4 0",
  awards:"M16 14l2 8-6-3-6 3 2-8 M19 9a7 7 0 1 1-14 0 7 7 0 1 1 14 0",
  impact:"M3 3v18h18 M8 16v-5 M13 16V5 M18 16V8",
  refresh:"M21 3v6h-6 M3 21v-6h6 M21 9A9 9 0 0 0 4 7 M3 15a9 9 0 0 0 17 2"
};
function Icon({name}:{name:keyof typeof paths}){
  return <svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]}/></svg>
}
export const OfficeContext=createContext({ha:false,view:"home",role:"",stamp:"",refresh:()=>{}});
export function Dashboard({children}:{children:React.ReactNode}){
  const path=usePathname(),params=useSearchParams();
  const ha=params.get("lang")==="ha",view=adminView(path);
  const target=adminUrl(view,false,params.get("offer")||undefined,params.get("stage")||undefined);
  const [data,set]=useState<Summary>();
  const [error,fail]=useState("");
  const [busy,wait]=useState(true);
  async function load(){
    wait(true);fail("");
    try{set(await request<Summary>("admin"))}
    catch(e){set(undefined);fail(e instanceof Error?e.message:"offline")}
    finally{wait(false)}
  }
  useEffect(()=>{void load()},[]);
  if(data)return <OfficeContext.Provider value={{ha,view,role:data.role,stamp:data.now,refresh:load}}>
    <Overview data={data} ha={ha} busy={busy} refresh={load} view={view} target={target}>{children}</Overview>
  </OfficeContext.Provider>;
  const t=(a:string,b:string)=>ha?b:a;
  return <main className="officeGate"><img src="/crest.webp" width="64" alt="YAKSA"/>
    <h1>{t("Officer dashboard","Allon jami’i")}</h1>
    {busy?<p role="status">{t("Loading…","Ana jira…")}</p>:error==="401"?
      <Link className="btn" href={"/membership?return="+encodeURIComponent(target)+(ha?"&lang=ha":"")}>{t("Sign in","Shiga")} →</Link>:
      error==="403"?<><p>{t("This area requires an officer account.","Jami’ai ne kaɗai ke da izini.")}</p><Link href="/membership">{t("My account","Asusuna")}</Link></>:
      <button className="btn" onClick={load}>{t("Unable to load. Try again","An kasa buɗewa. Sake gwadawa")}</button>}
  </main>
}

export function Overview({data:d,ha,busy,refresh,view="home",target="/admin",children}:{view?:string;target?:string;children?:React.ReactNode;data:Summary;ha:boolean;busy:boolean;refresh:()=>void}){
  const t=(a:string,b:string)=>ha?b:a;
  const [late,filter]=useState(false);
  const [more,expand]=useState(false);
  const q=ha?"?lang=ha":"";
  const [menu,toggle]=useState(false);
  useEffect(()=>{toggle(false)},[target]);
  const url=(key:string,x?:Task)=>adminUrl(key,ha,x?.programme,x?.stage);
  const names:Record<string,string>={
    appointments:t("Appointments","Naɗe-naɗe"),access:t("Permissions","Izini"),audit:t("Audit log","Tarihin ayyuka"),
    content:t("Content","Wallafe-wallafe"),profile:t("My profile","Asusuna"),propose:t("New proposal","Sabuwar shawara"),home:t("Overview","Taƙaitawa"),membership:t("Membership","Rajista"),programmes:t("Programmes","Shirye-shirye"),
    governance:t("Approvals","Amincewa"),review:t("Applications","Buƙatu"),awards:t("Beneficiaries","Masu amfana"),
    impact:t("Impact","Tasiri"),inbox:t("Inbox","Saƙonni")
  };
  const actions:Record<string,string>={
    content:t("Review unpublished content","Duba rubuce-rubuce"),membership:t("Review membership requests","Tantance rajista"),submitted:t("Screen applications","Tantance buƙatu"),
    screened:t("Assess and score","Kimanta da ba da maki"),assessed:t("Select shortlist","Zaɓi masu cancanta"),
    delivery:t("Record delivery","Rubuta bayarwa"),batch:t("Submit shortlist","Aika jerin zaɓaɓɓu"),
    shortlist:t("Approve shortlist","Amince da jerin"),reconsider:t("Reconsider applicants","Sake duba buƙatu"),
    draft:t("Complete proposal","Kammala shawara"),returned:t("Revise proposal","Gyara shawara"),
    secretary:t("Review proposal","Duba shawara"),finance:t("Check budget","Duba kasafi"),
    president:t("Decide on publication","Yanke hukuncin wallafawa"),board:t("Record Board decision","Rubuta hukuncin amintattu")
  };
  const role=d.role.replace(/([a-z])([A-Z])/g,"$1 $2");
  const links:(keyof typeof paths)[]=["home"];
  if(d.role==="RegistrationOfficer")links.push("membership");
  if(d.role==="Editor")links.push("content");
  if(d.role==="AccessAdministrator")links.push("appointments","access","audit");
  else if(d.role==="AssignedReviewer")links.push("review");
  else links.push("programmes","governance");
  if(["RegistrationOfficer","AcademicDirector","Committee","President","Trustee"].includes(d.role))links.push("review","awards");
  links.push("impact","inbox");
  const date=(s:string)=>new Date(s).toLocaleString(ha?"ha-NG":"en-GB",{timeZone:"Africa/Lagos",day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"});
  const overdue=(x:Task)=>!!x.due&&Date.parse(x.due)<=Date.parse(d.now);
  const tasks=d.tasks.filter(x=>!late||overdue(x));
  const total=(list:Task[])=>list.reduce((n,x)=>n+x.count,0);
  const allowed=view==="profile"||links.some(k=>k===view)||(view==="propose"&&!!departments[d.role]);
  const metrics=[
    ["membership",t("Active members","Mambobi"),d.active,d.alumni+" "+t("alumni","tsoffin ɗalibai")],
    ["programmes",t("Published programmes","Shirye-shiryen da aka wallafa"),d.published,d.open+" "+t("open for applications","a buɗe")],
    ["review",t("Applications","Buƙatu"),d.applications,d.role==="AssignedReviewer"?t("Assigned programmes","Shirye-shiryen da aka ware"):t("All programmes","Dukkan shirye-shirye")],
    ["awards",t("Awards delivered","Tallafin da aka bayar"),d.delivered,t("Confirmed delivery","An tabbatar")]
  ] as const;
  function event(e:Event,i:number){
    return <div className="eventLine" key={i}><i className={e.seen===false?"fresh":""}/><div>
      <strong>{e.action.replace(/([a-z])([A-Z])/g,"$1 $2").replace(/^./,c=>c.toUpperCase())}</strong>
      <small>{e.area?names[e.area]+" · ":""}{date(e.at)}</small></div></div>
  }
  return <div className="office">
    <aside><Link href={"/"+q} className="officeBrand"><img width="46" src="/crest.webp" alt=""/> YAKSA</Link>
      <button className="officeToggle" aria-controls="officerNav" aria-expanded={menu} onClick={()=>toggle(!menu)}>{menu?"×":"☰"} {t("Menu","Jeri")}</button>
      <nav id="officerNav" data-open={menu} aria-label={t("Officer tools","Kayan aiki")}>{links.map(k=><Link key={k} aria-current={k===(view==="propose"?"programmes":view)?"page":undefined} href={url(k)}><Icon name={k}/>{names[k]}{k==="inbox"&&d.unread>0&&<b>{d.unread}</b>}</Link>)}</nav>
      <Link className="officeAccount" href={url("profile")}>{names.profile}</Link></aside>
    <main>
      <div className="officeTop"><strong>{role}</strong><Link href={ha?target:target+(target.includes("?")?"&":"?")+"lang=ha"}>{t("Hausa","English")}</Link>
        <button onClick={refresh} disabled={busy} aria-label={t("Refresh","Sabunta")}><Icon name="refresh"/></button></div>
      {view!=="home"?<>
        <div className="crumb"><Link href={url("home")}>{names.home}</Link> / {view==="propose"&&<><Link href={url("programmes")}>{names.programmes}</Link> / </>}{names[view]}</div>
        <div className="moduleHead"><h1>{names[view]||"404"}</h1>
        {view==="programmes"&&departments[d.role]&&<Link className="btn" href={url("propose")}>＋ {names.propose}</Link>}</div>
        {allowed?<div key={target}>{children}</div>:<p role="alert">{t("This page is unavailable for your role.","Babu izinin buɗe wannan shafi.")}</p>}
      </>:<><div className="officeHead"><div><div className="tag">{t("Officer dashboard","Allon jami’i")}</div>
        <h1>{names.home}</h1><small>{busy?t("Refreshing…","Ana sabuntawa…"):t("Updated","An sabunta")+" "+date(d.now)+" WAT"} · {t("Demo data","Bayanan gwaji")}</small></div>
        {departments[d.role]&&<Link className="btn" href={url("propose")}>＋ {t("Propose programme","Gabatar da shiri")}</Link>}</div>
      <div className="officeMetrics">{metrics.map(([icon,label,n,caption])=><section key={icon}><Icon name={icon}/><div>{label}</div><strong>{n.toLocaleString("en-NG")}</strong><small>{caption}</small></section>)}</div>
      <div className="officeGrid"><section className="officeTasks">
        <h2>{t("Your tasks","Ayyukanka")}</h2>
        <div className="officeFilters">{[false,true].map(v=><button key={String(v)} onClick={()=>filter(v)} aria-pressed={v===late}>
          {v?t("Overdue","Sun wuce lokaci"):t("All","Duka")} · {total(v?d.tasks.filter(overdue):d.tasks)}</button>)}</div>
        {!tasks.length&&<p>{late?t("No overdue tasks.","Babu aikin da ya makara."):t("No tasks awaiting your action.","Babu aikin da ke jiranka.")}</p>}
        {tasks.map((x,i)=><Link className="taskLine" key={i} href={url(x.view,x)}>
          <div><strong>{actions[x.action]||x.action}</strong>{x.title&&<small>{x.title}</small>}
          {x.due&&<small className={overdue(x)?"late":""}>{overdue(x)?t("Overdue","Ya makara"):t("Due","Wa’adi")} · {date(x.due)} WAT</small>}</div>
          {x.count>1&&<b>{x.count}</b>} →</Link>)}
        {links.includes("governance")&&<Link className="officeFoot" href={url("governance")}>{t("View approvals","Duba amincewa")} →</Link>}
        {links.includes("access")&&<Link className="officeFoot" href={url("access")}>{names.access} →</Link>}
        {d.role==="AssignedReviewer"&&<Link className="officeFoot" href={url("review")}>{names.review} →</Link>}
      </section>
      <div className="officeFeed"><section><h2>{t("Notifications","Sanarwa")} · {d.unread}</h2>
        {d.notifications.slice(0,3).map(event)}{!d.notifications.length&&<p>{t("No notifications yet.","Babu sanarwa tukuna.")}</p>}
        <Link className="officeFoot" href={url("inbox")}>{t("Open inbox","Buɗe saƙonni")} →</Link></section>
      <section><h2>{t("Your activity","Ayyukan da ka yi")}</h2>
        {d.history.slice(0,more?10:3).map(event)}{!d.history.length&&<p>{t("No recent activity.","Babu sabon aiki.")}</p>}
        {d.history.length>3&&<button onClick={()=>expand(!more)}>{more?t("Show less","Rage"):t("Show more","Ƙara gani")}</button>}</section></div>
      </div>
    </>}
    </main>
  </div>
}
