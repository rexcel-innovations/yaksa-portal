"use client";
import {useEffect,useState} from "react";
import {Article,type Published} from "../publication";
import {Application,submission} from "./application";
import {request,status,type Session} from "./model";
import {officerTarget} from "../admin/routes";
import {MemberCard} from "./card";

export function Portal({initialHausa,target}:{initialHausa:boolean;target:string}){
  const [ha,language]=useState(initialHausa);
  const t=(a:string,b:string)=>ha?b:a;
  const [session,setSession]=useState<Session>();
  const [mode,setMode]=useState("login");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [code,setCode]=useState("");
  const [edit,setEdit]=useState(false);
  const [notice,setNotice]=useState<Published[]>();
  const messages:Record<string,string>={
    login:t("Check your login and password, or retry after a few minutes.","Duba lamba da kalmar sirri ko a jira na mintuna."),
    registration:t("Check your Nigerian mobile number, optional email and password. If already registered, sign in.","Duba lamba, imel da kalmar sirri. Idan an yi rajista, a shiga."),
    recover:t("Check your login, recovery code and new password.","Duba lamba, lambar dawo da asusu da sabuwar kalmar sirri."),
    stale:t("This record changed. Refresh to see the latest decision.","An sabunta bayanai. Sake buɗe shafin."),
    reason:t("Enter a reason for the applicant.","Rubuta dalili ga mai nema."),
    fields:t("Check your dates, school and personal details.","Duba ranaku da bayanan karatu."),
    guardian:t("Guardian name, Nigerian phone and consent are required.","Ana buƙatar suna, lamba da amincewar waliyyi."),
    image:t("Use a smaller JPG, PNG or WebP under 5 MB.","A zaɓi ƙaramin hoto ƙasa da 5 MB."),
    "429":t("Too many attempts. Try again in a minute.","An yi ƙoƙari da yawa. A jira minti ɗaya."),
    "403":t("You cannot perform this action.","Ba ka da izinin yin haka.")
  };
  async function run(work:()=>Promise<void>){
    setBusy(true);setError("");
    try{await work()}catch(e){setError(e instanceof Error?e.message:"unknown")}
    finally{setBusy(false)}
  }
  async function refresh(afterLogin=false){
    const current=await request<Session>("session");
    if(current.role){location.replace(officerTarget(target,ha));return;}
    if(afterLogin&&target.startsWith("/hub?")){location.assign(target+(ha?"&lang=ha":""));return;}
    setSession(current);setEdit(false);setNotice(undefined);
    if(current.card&&!current.card.alumni)setNotice(await request("notices"));
  }
  useEffect(()=>{void run(refresh)},[]);
  const a=session?.application;
  const labels:Record<string,string>={login:t("Sign in","Shiga"),register:t("Create account","Buɗe asusu"),recover:t("Reset password","Sabunta kalmar sirri")};
  const home=ha?"/?lang=ha":"/";
  return <main className="membership">
    <div className="wrap bar"><a className="brand" href={home}><img src="/crest.webp" width="54" alt=""/>YAKSA</a>
      <button className="text" onClick={()=>{
        language(!ha);document.documentElement.lang=ha?"en":"ha";
        // Keep the other query parameters, such as the sign-in return path.
        const url=new URL(location.href);
        if(ha)url.searchParams.delete("lang");else url.searchParams.set("lang","ha");
        history.replaceState(null,"",url);
      }}>{t("Hausa","English")}</button>
    </div>
    <section className="panel">
      <div className="tag">{t("Membership · Prototype","Rajista · Gwaji")}</div>
      <h1>{session?.signedIn?t("My account","Asusuna"):labels[mode]}</h1>
      <p>{t("Use fictional details and sample images only. No payment is required for this demo.","A yi amfani da bayanan gwaji kawai. Ba a buƙatar biyan kuɗi a gwajin nan.")}</p>
      {session?.signedIn&&<div className="actions"><span>{session.phoneNumber} {session.email}</span>
        <button className="text" disabled={busy} onClick={()=>run(async()=>{
          await request("logout",{});setCode("");setSession(undefined);setMode("login");await refresh();
        })}>{t("Sign out","Fita")}</button></div>}
      {session?.role&&<p><a className="btn" href={ha?"/admin?lang=ha":"/admin"}>{t("Officer dashboard","Allon jami’i")} →</a></p>}
      {session?.signedIn&&<p><a className="btn" href={target+(ha?(target.includes("?")?"&lang=ha":"?lang=ha"):"")}>{t("Applications, sponsorship & alumni","Buƙatu, tallafi da tsoffin ɗalibai")} →</a></p>}
      {code&&<div className="secret"><strong>{t("Save this one-time recovery code privately. It will not be shown again.","A adana lambar dawo da asusu a ɓoye. Ba za a sake nuna ta ba.")}</strong>
        <p><code>{code}</code></p><button className="text" onClick={()=>setCode("")}>{t("I saved it","Na adana")}</button></div>}
      <fieldset disabled={busy} className="work">
      {!session?busy?<p>{t("Loading…","Ana jira…")}</p>:<button className="btn" onClick={()=>run(refresh)}>{t("Retry","Sake gwadawa")}</button>:
        !session.signedIn?<form key={mode} onSubmit={e=>{
          e.preventDefault();const form=Object.fromEntries(new FormData(e.currentTarget));
          run(async()=>{
            const result=await request<{code?:string}>(mode,form);
            setCode(result.code||"");setMode("login");
            await refresh(mode==="login");
          });
        }}>
          <label>{mode==="register"?t("Nigerian mobile number","Lambar waya"):t("Phone number or email","Lambar waya ko imel")}
            <input autoComplete="username" name="login" required type={mode==="register"?"tel":"text"}/></label>
          {mode==="register"&&<label>{t("Email (optional)","Imel (ba dole ba)")}<input type="email" name="email" autoComplete="email"/></label>}
          {mode==="recover"&&<label>{t("Recovery code","Lambar dawo da asusu")}<input name="code" required autoComplete="off"/></label>}
          <label>{mode==="recover"?t("New password","Sabuwar kalmar sirri"):t("Password","Kalmar sirri")}
            <input name="password" type="password" required minLength={12} autoComplete={mode==="login"?"current-password":"new-password"}/></label>
          <small>{t("At least 12 characters.","Aƙalla haruffa 12.")}</small>
          <button className="btn">{labels[mode]} →</button>
          <div className="actions">{Object.keys(labels).filter(k=>k!==mode).map(k=>
            <button className="text" type="button" key={k} onClick={()=>{setError("");setMode(k)}}>{labels[k]}</button>)}</div>
        </form>:<>
          {a&&<section className="summary"><h2>{status(a.state,t)}</h2>
            <p>{a.profile.name} · {a.profile.school} · {a.profile.level}</p>
            {a.reason&&<p>{a.reason}</p>}
            <button className="text" onClick={()=>run(refresh)}>{t("Refresh status","Sabunta matsayin buƙata")}</button>
          </section>}
          {session.card&&<MemberCard card={session.card} t={t}/>}
          {!!notice?.length&&<section className="summary"><h2>{t("Member notices","Sanarwar mambobi")}</h2>{notice.map(n=><Article key={n.id} copy={n} ha={ha}/>)}</section>}
          {a?.state==="approved"&&<button className="text" onClick={()=>setEdit(!edit)}>{edit?t("Cancel","Soke"):t("Update details / reverify","Sabunta bayanai")}</button>}
          {(!a||a.state==="changes"||edit)&&<Application t={t} previous={a} submit={f=>run(async()=>{
            await request("application",await submission(f,a));await refresh();window.scrollTo(0,0);
          })}/>}
        </>}
      </fieldset>
      {error&&<p role="alert">{messages[error]||t("Unable to complete this request. Check the updated API is running and retry.","Ba a kammala ba. A duba sabar sannan a sake.")}</p>}
    </section>
  </main>
}
