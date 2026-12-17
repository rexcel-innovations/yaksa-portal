import {useState} from "react";
import type {Hub,T,Submit} from "./model";

export function Alumni({h,t,send}:{h:Hub;t:T;send:Submit}){
  const [term,search]=useState("");
  const g=h.profile;
  return <>
    {h.alumni&&<form onSubmit={e=>{
      e.preventDefault();const f=new FormData(e.currentTarget);
      void send("profile",{...Object.fromEntries(f),visible:f.has("visible"),showEmployment:f.has("showEmployment"),
        mentor:f.has("mentor"),volunteer:f.has("volunteer")});
    }}>
      <h2>{t("Professional profile","Bayanan sana’a")}</h2>
      <div className="pair">
        <label>{t("Directory name","Sunan da za a nuna")}<input name="alias" required defaultValue={g?.alias} maxLength={80}/></label>
        <label>{t("Qualification","Takardar karatu")}<input name="qualification" required defaultValue={g?.qualification}/></label>
        <label>{t("Profession","Sana’a")}<input name="profession" required defaultValue={g?.profession}/></label>
        <label>{t("Employment status","Matsayin aiki")}<input name="employment" defaultValue={g?.employment}/></label>
      </div>
      <label><input type="checkbox" name="visible" defaultChecked={g?.visible}/>{t("Share my directory name, qualifications, profession and volunteering choices with members and alumni.","Nuna suna, karatu, sana’a da ayyukan sa kai ga mambobi da tsoffin ɗalibai.")}</label>
      <label><input type="checkbox" name="showEmployment" defaultChecked={g?.showEmployment}/>{t("Also show employment status","Nuna matsayin aiki")}</label>
      <label><input type="checkbox" name="mentor" defaultChecked={g?.mentor}/>{t("Accept mentorship requests","Karɓi buƙatun jagoranci")}</label>
      <label><input type="checkbox" name="volunteer" defaultChecked={g?.volunteer}/>{t("Volunteer for community projects","Aikin sa kai ga al’umma")}</label>
      <button className="btn">{t("Save profile","Ajiye bayanai")}</button>
    </form>}
    {h.requests.map(r=><article key={r.id}><b>{r.topic} · {r.state}</b><p>{r.reply}</p>
      {r.incoming&&r.state==="requested"&&<form onSubmit={e=>{
        e.preventDefault();const f=new FormData(e.currentTarget);
        void send("respond/"+r.id,{message:f.get("message"),accept:f.get("accept")==="yes"});
      }}>
        <label>{t("Reply with safe next steps","Amsa da matakan da za a bi")}<input name="message" required maxLength={300}/></label>
        <select name="accept" aria-label="Decision"><option value="yes">{t("Accept","Amince")}</option><option value="no">{t("Decline","Ƙi")}</option></select>
        <button className="btn">{t("Reply","Amsa")}</button>
      </form>}
    </article>)}
    <h2>{t("Alumni directory","Jerin tsoffin ɗalibai")}</h2>
    <label>{t("Find a name, qualification or profession","Nemi suna, karatu ko sana’a")}<input type="search" onChange={e=>search(e.target.value)}/></label>
    {!h.directory.length&&<p>{t("No alumni have opted in yet.","Babu wanda ya amince a nuna bayanansa tukuna.")}</p>}
    {h.directory.filter(row=>[row.alias,row.profession,row.qualification].join(" ").toLowerCase().includes(term.toLowerCase())).map(row=>
      <article key={row.publicId}><h3>{row.alias}</h3><p>{row.profession} · {row.qualification} {row.employment} {row.volunteer?" · "+t("Volunteer","Sa kai"):""}</p>
        {row.mentor&&!h.alumni&&<form onSubmit={e=>{
          e.preventDefault();void send("connect",{mentor:row.publicId,topic:new FormData(e.currentTarget).get("topic")});
        }}>
          <label>{t("Mentoring topic · omit contact details","Batun jagoranci ba tare da lambar waya ba")}<input required name="topic" maxLength={300}/></label>
          <button className="btn">{t("Request mentorship","Nemi jagoranci")}</button>
        </form>}
      </article>)}
  </>;
}
