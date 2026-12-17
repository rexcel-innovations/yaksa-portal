import {useState,useEffect,useRef} from "react";
import {picture} from "../membership/application";
import {kanoDate} from "../membership/model";
import {types,levels} from "../opportunities/catalog";
import {type Review,type Hub,type Programme,type Submit,type T,title,naira} from "./model";

function options(list:Record<string,string[]>,t:T){
  return Object.entries(list).map(([key,pair])=><option key={key} value={key}>{t(pair[0],pair[1])}</option>);
}
async function documentData(file:FormDataEntryValue|null){
  if(file instanceof File&&file.type==="application/pdf"){
    if(file.size>500000)throw Error("size");
    return new Promise<string>((resolve,reject)=>{
      const reader=new FileReader();
      reader.onload=()=>resolve(String(reader.result));
      reader.onerror=()=>reject(reader.error);
      reader.readAsDataURL(file);
    });
  }
  return (await picture(file,undefined,1100))||"";
}
function simple(values:string[]){
  return values.map(v=><option key={v} value={v}>{v==="image"?"Document (PDF / image)":v||"—"}</option>);
}
export const departments:Record<string,string[]>={
 AcademicDirector:["exams","admission","scholarship","training","vocational","internship","employment","fellowship","mentorship","competition"],
 WelfareOfficer:["welfare","assistance"],SportsDirector:["sport"],SocialDirector:["social","community"],PublicRelations:["awareness"]
};
export function Proposal({send,t,item,role}:{send:Submit;t:T;item?:Review;role:string}){
  const r=item?.rules;
  const ref=useRef<HTMLFormElement>(null);
  const [questions,configure]=useState<string[]>(r?.questions.map(x=>x.kind)??["text"]);
  const [external,route]=useState(r?.route==="external");
  const [repeat,rule]=useState(r?.repeat||"allow");
  useEffect(()=>{
    if(!r||!ref.current)return;
    for(const [key,value] of Object.entries(r)){
      const field=ref.current.elements.namedItem(key);
      if(field&&"value" in field&&value!=null)field.value=String(value);
    }
  },[r]);
  if(!departments[role])return <form onSubmit={e=>{
    e.preventDefault();void send("new/govern",{action:"interest",reason:new FormData(e.currentTarget).get("reason")});
  }}><label>{t("Describe your offer and how the department can contact you","Bayyana tallafi da hanyar tuntuɓarka")}
    <textarea required maxLength={1000} name="reason"/></label>
    <button className="btn">{t("Express interest","Nuna sha’awa")}</button></form>;
  return <form ref={ref} onSubmit={e=>{
    e.preventDefault();
    const f=new FormData(e.currentTarget);
    const body:Record<string,unknown>=Object.fromEntries(f);
    if(!body.titleHa)delete body.titleHa;
    for(const key of ["costs","external","inKind","value","months","intake","places"])body[key]=Number(f.get(key));
    body.questions=external?[]:questions.map((kind,k)=>({
      kind,label:f.get("label"+k),required:f.has("required"+k),
      choices:String(f.get("choices"+k)||"").split("|").map(s=>s.trim()).filter(Boolean)
    }));
    void send((item?.subject||"new")+"/govern",{action:"save",reason:"Draft",rules:body,token:item?.token});
  }}>
    <h2>{t("Propose a programme","Bayar da shawarar shiri")}</h2>
    <p>{t("Include donated goods and sponsor payments in programme costs. Funding shares below reduce YAKSA’s liability.","A haɗa gudummawa cikin jimillar kuɗi sannan a ware tallafi.")}</p>
    <label>{t("Objective","Manufa")}<textarea required name="objective" maxLength={1500}/></label>
    <label>{t("Supporting document references","Manazarta")}<textarea name="documents" maxLength={2000}/></label>
    <div className="pair">
      <label>{t("Applications open","Ranar buɗewa")}<input type="date" required name="opens"/></label>
      <label>{t("Delivery date","Ranar aiwatarwa")}<input type="date" required name="delivery"/></label>
      {Object.entries({costs:t("Other costs including administration","Sauran kuɗaɗe"),external:t("External cash share","Tallafin kuɗi"),inKind:t("In-kind share","Tallafin kayayyaki")}).map(([key,name])=>
        <label key={key}>{name} (₦)<input type="number" min={0} step=".01" defaultValue={0} required name={key}/></label>)}
      <label>{t("Title","Suna")}<input name="title" required maxLength={120}/></label>
      <label>{t("Hausa title","Sunan Hausa")}<input name="titleHa"/></label>
      <label>{t("Category","Nau’i")}<select name="type">{options(Object.fromEntries(Object.entries(types).filter(([key])=>departments[role].includes(key))),t)}</select></label>
      <label>{t("Sponsor / provider","Mai tallafi")}<input name="provider" required/></label>
      <label>{t("Sponsor type","Nau’in mai tallafi")}<select name="source">{simple(["association","organisation","philanthropist","alumni","community"])}</select></label>
      <label>{t("Deadline · Kano","Ranar rufewa")}<input type="date" name="closes" required min={kanoDate()}/></label>
      <label>{t("Audience","Masu cancanta")}<select name="audience">{simple(["public","account","member","alumni"])}</select></label>
      <label>{t("Study level","Mataki")}<select name="level">{options(levels,t)}</select></label>
      <label>{t("Ward restriction","Yanki")}<select name="ward">{simple(["","A","B"])}</select></label>
      <label>{t("Gender only if required by programme","Jinsi idan akwai sharadi")}<select name="gender">{simple(["","Female","Male"])}</select></label>
      <label>{t("Intake limit","Iyakacin buƙatu")}<input name="intake" type="number" defaultValue={300} min={1} required/></label>
      <label>{t("Award places","Guraben tallafi")}<input name="places" type="number" defaultValue={50} min={1} required/></label>
      <label>{t("Value per award (₦)","Darajar tallafi (₦)")}<input name="value" type="number" step=".01" min={0} defaultValue={0} required/></label>
      <label>{t("Selection basis","Ma’aunin zaɓi")}<select name="selection">{simple(["committee","merit","need","first","combined"])}</select></label>
      <label>{t("Application channel","Hanyar nema")}<select name="route" onChange={e=>route(e.target.value==="external")}>
        <option value="hosted">{t("Internal + officer assistance","Cikin YAKSA da taimakon jami’i")}</option><option value="external">{t("External provider","Wani shafi")}</option></select></label>
      {external?<label>{t("Verified HTTPS destination","Adireshin HTTPS")}<input type="url" name="destination" required pattern="https://.+"/><input type="hidden" name="repeat" value="allow"/></label>:
        <label>{t("Prior YAKSA beneficiaries","Waɗanda suka taɓa amfana")}<select value={repeat} onChange={e=>rule(e.target.value)} name="repeat">{simple(["allow","never","cooldown"])}</select></label>}
      {!external&&repeat==="cooldown"&&<label>{t("Waiting period in months","Watannin jira")}<input type="number" name="months" min={1} max={600} required/></label>}
    </div>
    <label>{t("How to apply","Yadda ake nema")}<textarea name="description" required/></label>
    <label>{t("Benefits","Amfani")}<textarea name="benefit" required/></label>
    <label>{t("Eligibility and selection criteria","Sharuɗɗan cancanta da zaɓi")}<textarea name="criteria" required/></label>
    {!external&&<><h3>{t("Application form","Fom ɗin neman dama")}</h3>
      {questions.map((kind,k)=><fieldset key={k}>
        <label>{t("Question","Tambaya")} {k+1}<input defaultValue={r?.questions[k]?.label} name={"label"+k} required maxLength={160}/></label>
        <select aria-label={"Field "+(k+1)} value={kind} onChange={e=>configure(questions.map((v,n)=>n===k?e.target.value:v))}>{simple(["text","number","date","choice","image"])}</select>
        {kind==="choice"&&<label>{t("Separate options with |","Raba amsoshi da |")}<input required defaultValue={r?.questions[k]?.choices.join("|")} name={"choices"+k}/></label>}
        {kind!=="image"&&<label><input type="checkbox" defaultChecked={r?.questions[k]?.required} name={"required"+k}/>{t("Required","Wajibi")}</label>}
      </fieldset>)}
      <div className="actions"><button className="text" type="button" disabled={questions.length>=20} onClick={()=>configure([...questions,"text"])}>+ {t("Add question","Ƙara tambaya")}</button>
        {!!questions.length&&<button className="text" type="button" onClick={()=>configure(questions.slice(0,-1))}>{t("Remove last","Cire ta ƙarshe")}</button>}</div></>}
    <button className="btn">{t("Save draft","Ajiye daftari")}</button>
  </form>
}

export function Apply({p,h,t,send,assisted=false}:{assisted?:boolean;p:Programme;h:Hub;t:T;send:Submit}){
  const r=p.rules;
  const [offline,assist]=useState(assisted);
  const [error,fail]=useState(false);
  const b=offline?null:h.bio;
  const already=h.entries.find(e=>e.own&&e.programmeId===p.id);
  return <section>
    <div className="tag">{r.provider}</div><h2>{title(p,t)}</h2>
    <p>{t(r.criteria,r.criteriaHa||r.criteria)}</p>
    <p>{r.audience} · {r.level} · {r.ward} {r.gender} · {r.closes} WAT</p>
    <small>{t("Selection","Zaɓi")} · {r.selection} · {naira(r.value)} · {t("Repeat awards","Sake amfana")}: {r.repeat} {r.months||""}</small>
    <button className="text line" onClick={()=>send(p.id+"/save",{})}>{h.saved.includes(p.id)?t("Remove bookmark","Cire daga ajiya"):t("Save opportunity","Ajiye dama")}</button>
    {!assisted&&h.role==="RegistrationOfficer"&&r.route==="hosted"&&<label><input type="checkbox" checked={offline} onChange={e=>assist(e.target.checked)}/>{t("Record an offline application","Shigar da buƙatar takarda")}</label>}
    {already&&!offline?<p>{already.reference} · {already.state}</p>:p.paused||r.opens>kanoDate()||p.state!=="published"||p.count>=r.intake||r.closes<kanoDate()?<p>{t("Applications closed","An rufe")}</p>:
    <form key={String(offline)} onSubmit={async e=>{
      e.preventDefault();if(!confirm(t("Confirm the details and continue?","A tabbatar da bayanai?")))return;
      const f=new FormData(e.currentTarget);
      const {name,school,level,ward,gender,offlinePhone}=Object.fromEntries(f);
      try{
        const answers=await Promise.all(r.questions.map(async(q,k)=>q.kind==="image"?
          await documentData(f.get("answer"+k)):String(f.get("answer"+k)||"")));
        fail(false);
        await send(p.id+"/apply",{bio:{name,school,level,ward,gender},offlinePhone,answers,consent:f.has("consent"),attested:f.has("attested")});
      }catch{fail(true)}
    }}>
      {offline&&<><label>{t("Applicant phone","Lambar mai nema")}<input type="tel" name="offlinePhone" required/></label>
        <label><input type="checkbox" name="attested" required/>{t("I verified the applicant and their permission to submit.","Na tabbatar da mai nema da izininsa.")}</label></>}
      {b?<p>{b.name} · {b.school} · {b.level}</p>:<div className="pair">
        <label>{t("Full name","Suna")}<input name="name" required/></label>
        <label>{t("Institution","Makaranta")}<input name="school" required/></label>
        <label>{t("Study level","Mataki")}<select name="level">{options(Object.fromEntries(Object.entries(levels).filter(([k])=>k!=="any")),t)}</select></label>
        <label>{t("Ward","Yanki")}<select name="ward">{simple(["","A","B"])}</select></label>
        <label>{t("Gender","Jinsi")}<select name="gender">{simple(["","Female","Male"])}</select></label>
      </div>}
      {r.questions.map((q,k)=><label key={k}>{q.label}{q.required?" *":""}
        {q.kind==="choice"?<select name={"answer"+k} required={q.required}>{simple(["",...q.choices])}</select>:
        q.kind==="text"?<textarea name={"answer"+k} required={q.required} maxLength={3000}/>:
        <input type={q.kind==="image"?"file":q.kind} accept="image/jpeg,image/png,image/webp,application/pdf" step="any" required={q.required} name={"answer"+k}/>}</label>)}
      {r.route==="hosted"&&<label><input type="checkbox" name="consent"/>{t("Optional: allow my application reference to be published if my award is fulfilled.","Na amince a wallafa lambar buƙata idan an bayar da tallafi. Ba dole ba.")}</label>}
      {error&&<p role="alert">{t("Choose an image under 5 MB or a PDF under 500 KB.","Zaɓi hoto ƙasa da 5 MB ko PDF ƙasa da 500 KB.")}</p>}
      <button className="btn">{r.route==="hosted"?t("Submit application","Aika buƙata"):t("Check eligibility for provider","Duba cancanta")}</button>
    </form>}
  </section>
}
