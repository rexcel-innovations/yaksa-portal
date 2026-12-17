import {useState} from "react";
import {type Hub,type Review,type Submit,type T,naira} from "./model";
import {kanoDate} from "../membership/model";

const time=(s:string)=>new Date(s).toLocaleString("en-NG",{timeZone:"Africa/Lagos"})+" WAT";
function options(x:Review,role:string){
  if(x.kind==="shortlist")return role==="President"&&x.stage==="president"?["accept","reconsider"]:[];
  if(x.kind==="interest")return [];
  if(x.own){
    if(x.stage==="draft")return ["submit","withdraw"];
    return ["returned","secretary","finance","president","board"].includes(x.stage)?["withdraw"]:[];
  }
  if(x.stage==="secretary"&&["SecretaryGeneral","AssistantSecretary"].includes(role))return ["recommend","adviseReject","return"];
  if(x.stage==="finance"&&role==="FinancialSecretary")return ["confirm","return"];
  if(x.stage==="board"&&role==="Trustee")return ["resolve","return"];
  if(role==="President"){
    if(x.stage==="secretary")return x.delegateUntil&&Date.parse(x.delegateUntil)>Date.now()?["endDelegation","delegate"]:["delegate"];
    if(x.stage==="president")return ["approve","reject","return"];
    if(["published","scheduled"].includes(x.stage))return ["withdraw"];
  }
  return [];
}
function Decision({item,actions,t,send}:{item:Review;actions:string[];t:T;send:Submit}){
  const [action,choose]=useState(actions[0]);
  const names:Record<string,string>={
    submit:t("Submit to Secretary","Aika wa Sakatare"),withdraw:t("Withdraw","Janye"),
    recommend:t("Recommend approval","Ba da shawarar amincewa"),adviseReject:t("Recommend rejection","Ba da shawarar ƙin amincewa"),
    return:t("Return for corrections","Mayar don gyara"),approve:t("Approve for release","Amince da wallafawa"),
    reject:t("Reject","Ƙi amincewa"),confirm:t("Confirm budget","Tabbatar da kasafi"),resolve:t("Record Board approval","Rubuta amincewar kwamitin amintattu"),
    endDelegation:t("End delegation","Dakatar da wakilci"),delegate:t("Delegate this review to Assistant Secretary","Miƙa wa mataimakin sakatare"),
    accept:t("Approve entire shortlist","Amince da jerin duka"),reconsider:t("Return for reconsideration","Mayar don sake dubawa")
  };
  if(!actions.length)return null;
  return <form onSubmit={e=>{
    e.preventDefault();const f=new FormData(e.currentTarget);
    if(!confirm(names[action]+"?"))return;
    void send(item.subject+"/govern",{action,reason:f.get("reason"),minutes:f.get("minutes"),token:item.token,
      candidates:f.getAll("candidate"),until:f.get("until")?f.get("until")+":00+01:00":null});
  }}>
    <label>{t("Decision","Shawara")}<select value={action} onChange={e=>choose(e.target.value)}>{actions.map(a=><option key={a} value={a}>{names[a]}</option>)}</select></label>
    {action==="resolve"&&<label>{t("Physical meeting minutes reference","Lambar rahoton taro")}<input required name="minutes" maxLength={300}/></label>}
    {action==="reconsider"&&<fieldset><legend>{t("Choose applicants or leave empty to return all","Zaɓi wasu ko bar duk don mayarwa")}</legend>
      {item.rows?.filter(e=>item.candidates?.includes(e.id)).map(e=><label key={e.id}><input name="candidate" type="checkbox" value={e.id}/>{e.reference}</label>)}</fieldset>}
    {["approve","delegate"].includes(action)&&<label>{action==="delegate"?t("Delegation ends within 30 days","Ƙarshen wa’adi cikin kwana 30"):t("Release after all approvals or schedule below","Wallafa bayan amincewa ko sa lokaci")} · WAT
      <input type="datetime-local" name="until" required={action==="delegate"}/></label>}
    <label>{t("Reason or recommendation","Dalili ko shawara")}<textarea required name="reason" maxLength={1000}/></label>
    <button className="btn">{names[action]}</button>
  </form>
}

export function Governance({h,send,t,edit,programme}:{programme?:string;h:Hub;send:Submit;t:T;edit:(token:string)=>void}){
  const allItems=h.governance.filter(x=>!programme||x.subject===programme);
  const current=allItems.filter((x,i,all)=>all.findIndex(y=>y.subject===x.subject&&y.kind===x.kind)===i);
  const queue=current.filter(x=>options(x,h.role).some(a=>a!=="withdraw"&&a!=="delegate"&&a!=="endDelegation")||x.own&&x.stage==="returned");
  const [past,show]=useState(false);
  return <div className="governance">
    <div className="summary">{t("Awaiting your action","Ana jiran matakinka")} · {queue.length} <button className="text" onClick={()=>location.reload()}>{t("Refresh","Sabunta")}</button></div>
    {h.role==="Committee"&&h.programmes.filter(p=>(!programme||programme===p.id)&&p.state==="published"&&!p.paused&&p.rules.route==="hosted"&&(p.count>=p.rules.intake||p.rules.closes<kanoDate())&&
      !current.some(x=>x.subject===p.id&&x.kind==="shortlist"&&x.stage==="president")).map(p=>{
      const rows=h.entries.filter(e=>e.programmeId===p.id);
      const chosen=rows.filter(e=>e.state==="shortlisted").length;
      const waiting=rows.filter(e=>e.state==="waitlisted").length;
      if(!(chosen||waiting)||p.allocated>=p.rules.places)return null;
      return <article key={p.id}><h3>{p.rules.title}</h3>
        <p>{chosen} {t("shortlisted","zaɓaɓɓu")} · {waiting} {t("waiting","jira")} · {p.rules.places-p.allocated} {t("vacancies","gurabe")}</p>
        {!chosen&&<p>{t("The highest-ranked waiting applicants will fill vacancies.","Za a cike gurabe daga jerin jira.")}</p>}
        <form onSubmit={e=>{e.preventDefault();void send(p.id+"/govern",{action:"batch",reason:new FormData(e.currentTarget).get("reason")})}}>
          <label>{t("Committee recommendation","Shawarar kwamiti")}<textarea name="reason" required maxLength={1000}/></label>
          <button className="btn">{t("Send consolidated shortlist","Aika jerin zaɓaɓɓu")}</button></form></article>
    })}
    <label><input type="checkbox" checked={past} onChange={e=>show(e.target.checked)}/>{t("Include earlier versions","Nuna na baya")}</label>
    {[...queue,...(past?allItems:current).filter(x=>!queue.includes(x))].map(x=>{
      if(x.kind==="interest")return <article key={x.token}><strong>{t("Sponsorship interest","Sha’awar tallafi")}</strong><p>{x.interest}</p></article>;
      const r=x.rules,total=r.places*r.value+r.costs,latest=current.includes(x);
      const declined=x.rows?.filter(e=>e.state==="unsuccessful").length||0;
      const withdrawn=x.rows?.filter(e=>e.state==="withdrawn").length||0;
      return <article key={x.token}>
        <div className="tag">{x.kind} · v{x.revision} · {x.stage}</div><h3>{r.title}</h3>
        {x.due&&<p>{Date.parse(x.due)<Date.now()?t("Overdue","Ya wuce lokaci"):t("Due","Wa’adi")} · {time(x.due)}</p>}
        {x.release&&<p>{t("Release","Wallafawa")} · {time(x.release)}</p>}
        {x.delegateUntil&&<p>Assistant Secretary · {time(x.delegateUntil)}</p>}
        {x.rows?<><p>{x.rows.length} {t("total","duka")} · {x.rows.length-declined-withdrawn} {t("eligible","sun cancanta")} · {declined} {t("unsuccessful","ba su samu ba")} · {withdrawn} {t("withdrawn","sun janye")}</p>
          <strong>{x.candidates?.length} × {naira(r.value)} · {naira((x.candidates?.length||0)*r.value)}</strong>
          {x.rows.map((e,i)=><p key={e.id}>#{i+1} · {e.reference} · {e.state} {x.candidates?.includes(e.id)?"✓":""} · {t("Score","Maki")} {e.score??"—"} · {t("Prior awards","Tallafin baya")} {e.previous}</p>)}</>:
        <><p>{r.objective} · {r.provider} · {r.source}</p>
          <strong>{naira(total)} · YAKSA {naira(total-r.external-r.inKind)}</strong>
          <p>{r.places} × {naira(r.value)} + {naira(r.costs)} · {t("External","Tallafi")} {naira(r.external)} · {t("In kind","Kaya")} {naira(r.inKind)}</p>
          <p>{t("Board threshold","Iyakar kuɗi")} {naira(x.threshold)} {total>x.threshold?t("· Board required","· Sai amincewar amintattu"):""}</p>
          <p>{r.opens} – {r.closes} · {t("Delivery","Bayarwa")} {r.delivery}</p>
          <details><summary>{t("Terms and documents","Sharuɗɗa da takardu")}</summary>
            <p>{r.type} · {r.description} · {r.benefit} · {r.criteria}</p>
            <p>{r.titleHa} {r.criteriaHa}</p><p>{r.route} {r.destination} · {r.audience} · {r.level} {r.ward} {r.gender}</p>
            <p>{r.intake} · {r.selection} · {r.repeat} {r.months}</p>
            {r.questions.map((q,i)=><p key={i}>{q.label} {q.required?"*":""} · {q.kind} {q.choices.join(", ")}</p>)}
            <p>{r.documents}</p></details></>}
        {x.history.map(s=><small key={s.at}>{time(s.at)} · {s.office} · {s.action} · {s.before} → {s.after} · {s.reason}</small>)}
        {latest&&x.own&&x.kind==="programme"&&["draft","returned","published","rejected","withdrawn"].includes(x.stage)&&<button className="text" onClick={()=>edit(x.token)}>{t("Edit proposal","Gyara shiri")} →</button>}
        {latest&&<Decision item={x} actions={options(x,h.role)} send={send} t={t}/>}
      </article>
    })}
  </div>
}
