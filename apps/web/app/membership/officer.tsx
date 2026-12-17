import {categories,status,type Translate,type Review,type Entry} from "./model";

export function Officer({t,entries,review,inspect,decide}:{
  t:Translate;entries:Entry[];review?:Review;inspect:(id:string)=>void;
  decide:(r:Review,f:FormData)=>void
}){
  if(!review)return <>
    <h2>{t("Registration desk","Ofishin rajista")}</h2>
    {!entries.length&&<p>{t("No applications yet","Babu buƙatu tukuna")}</p>}
    {entries.map(row=><button className="row" key={row.id} onClick={()=>inspect(row.id)}>
      {row.phoneNumber} · {status(row.state,t)} · {row.updated.slice(0,10)} →</button>)}
  </>;
  const p=review.profile;
  const category=categories[p.category as keyof typeof categories];
  const fields=[
    [t("Contact","Tuntuɓa"),[review.phoneNumber,review.email].filter(Boolean).join(" · ")],
    [t("Birth date","Ranar haihuwa"),p.birth],[t("Gender","Jinsi"),p.gender],
    [t("Address","Adireshi"),p.address+" · Yakasai "+p.ward],
    [t("Education","Karatu"),[p.school,t(category[0],category[1]),p.programme,p.level].filter(Boolean).join(" · ")],
    [t("Years","Shekaru"),p.admission+" – "+(p.graduation??"…")],
    [t("Student number","Lambar ɗalibi"),p.studentNumber],
    [t("Guardian","Waliyyi"),p.consent?p.guardian+" · "+p.guardianPhone:undefined]
  ];
  return <>
    <h2>{p.name}</h2><p>{review.number} · {status(review.state,t)}</p>
    <dl>{fields.map(([key,value])=>value&&<div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl>
    <p>{t("Applicant declared Yakasai origin and current enrolment. Check both before approval.",
      "Mai nema ya tabbatar da asalin Yakasai da karatu. A tantance su kafin amincewa.")}</p>
    {p.photo&&<img src={p.photo} width="135" alt={t("Portrait","Hoto")}/>}
    {p.evidence&&<details><summary>{t("Student ID","Katin ɗalibi")}</summary><img src={p.evidence} alt={t("Student ID","Katin ɗalibi")}/></details>}
    {["submitted","approved"].includes(review.state)&&<form onSubmit={e=>{
      e.preventDefault();
      const f=new FormData(e.currentTarget);
      if(confirm(t("Record this decision?","A ajiye wannan hukunci?")))decide(review,f);
    }}>
      <label>{t("Verification method","Hanyar tantancewa")}<select name="method" required defaultValue="">
        <option value="">—</option>
        <option value="physical">{t("In person","Gani da ido")}</option>
        {p.evidence&&<option value="document">{t("Student document","Takardar ɗalibi")}</option>}
        <option value="attestation">{t("Community attestation","Shaidar al’umma")}</option>
        <option value="hybrid">{t("Combined checks","Hanyoyi daban-daban")}</option>
      </select></label>
      <label>{t("Decision","Hukunci")}<select name="action" required defaultValue="">
        <option value="">—</option>
        {review.state==="approved"?<option value="alumni">{t("Confirm graduation","Tabbatar da kammala karatu")}</option>:<>
          <option value="approved">{t("Approve","Amince")}</option>
          <option value="changes">{t("Request corrections","Nemi gyara")}</option>
          {!review.number&&<option value="declined">{t("Decline","Ƙi")}</option>}
        </>}
      </select></label>
      <label>{t("Reason visible to applicant (required except approval)","Dalilin da mai nema zai gani (wajibi sai idan an amince)")}
        <textarea maxLength={500} name="reason"/></label>
      <button className="btn">{t("Record decision","Ajiye hukunci")}</button>
    </form>}
    <h3>{t("Review history","Tarihin tantancewa")}</h3>
    {review.history.map(h=><p key={h.id}>{new Date(h.at).toLocaleString()} · {status(h.action,t)} {h.method} {h.reason}</p>)}
  </>;
}
