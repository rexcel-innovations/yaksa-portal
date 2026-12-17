import {useEffect,useState} from "react";
import {Article,type Copy} from "../publication";
import {request} from "../membership/model";
import {Drawer,Register} from "./table";

type RecordItem={id:string;kind:string;version:string;state:string;updated:string;draft:Copy;live:Copy|null;
 history:{id:string;action:string;at:string}[]};
const sections:Record<string,string[]>={
  about:["Homepage · About YAKSA","Shafin farko · Game da YAKSA"],academy:["Computer Academy","Makarantar Kwamfuta"],
  contact:["Homepage · Contact","Shafin farko · Tuntuɓa"],news:["News","Labarai"],event:["Event","Taro"],
  executive:["Executive leadership","Shugabanni"],trustee:["Board of Trustees","Kwamitin amintattu"],
  governance:["Public governance notice","Sanarwar shugabanci"],notice:["Members only","Mambobi kawai"]
};
const empty:Copy={title:"",titleHa:"",body:"",bodyHa:"",source:""};
export function Content({ha,stamp,refresh}:{ha:boolean;stamp:string;refresh:()=>void}){
  const t=(en:string,hu:string)=>ha?hu:en;
  const name=(key:string)=>sections[key][ha?1:0];
  const [items,list]=useState<RecordItem[]>([]);
  const [kind,choose]=useState("news");
  const [current,select]=useState<RecordItem>();
  const [draft,change]=useState<Copy>(empty);
  const [opened,show]=useState(false);
  const [mode,tab]=useState("edit");
  const [verified,verify]=useState(false);
  const [busy,wait]=useState(false);
  const [error,fail]=useState("");
  const [message,report]=useState("");
  const [ready,loaded]=useState(false);
  const dirty=JSON.stringify(draft)!==JSON.stringify(current?.draft??empty);
  useEffect(()=>{
    let active=true;
    request<RecordItem[]>("content").then(rows=>{if(active){list(rows);loaded(true)}})
      .catch(()=>{if(active)fail(t("Unable to load. Refresh to retry.","Sake buɗe shafin."))});
    return ()=>{active=false};
  },[stamp]);
  function open(row?:RecordItem){
    select(row);change(row?.draft??empty);choose(row?.kind||"news");tab("edit");show(true);fail("");report("");verify(false);
  }
  function close(){
    if(busy||dirty&&!confirm(t("Discard unsaved edits?","A soke gyaran da ba a ajiye ba?")))return;
    show(false);fail("");report("");
  }
  async function commit(action:string){
    if(action==="withdraw"&&!confirm(t("Remove the published version from this audience?","A janye abin da aka wallafa?")))return;
    wait(true);fail("");report("");
    try{
      const result=await request<{id:string}>("content",{id:current?.id,version:current?.version,action,kind,draft:action==="save"?draft:undefined,verified});
      const rows=await request<RecordItem[]>("content");
      list(rows);const row=rows.find(x=>x.id===result.id)!;
      select(row);change(row.draft);verify(false);refresh();
      if(action==="save"){tab("preview");report(t("Draft saved. Review both languages.","An ajiye. Duba harsunan biyu."))}
      else{show(false);report(action==="publish"?t("Published","An wallafa"):t("Withdrawn","An janye"))}
    }catch(e){
      const key=e instanceof Error?e.message:"";
      fail(key==="stale"?t("Another editor changed this record. Close and refresh before editing.","An canza bayanai. Sake buɗewa."):
        key==="verification"?t("Provide both translations and a source. Events need a venue and a current or future date.","Cika harsunan biyu da tushe. Taro yana buƙatar wuri da kwanan wata."):
        t("Unable to save. Check the fields and your connection.","A duba bayanai da haɗin intanet."))
    }finally{wait(false)}
  }
  const feedback=<>{error&&<p role="alert">{error}</p>}{message&&<p role="status">{message}</p>}</>;
  return <section className="panel desk editorial">
    <div className="actions"><p>{t("Manage the homepage, public updates and private member notices.","Sarrafa shafin farko da sanarwar jama’a da mambobi.")}</p>
      <button className="btn" disabled={!ready} onClick={()=>open()}>＋ {t("New content","Sabon rubutu")}</button></div>
    {!opened&&feedback}
    {ready?<Register t={t} open={id=>open(items.find(x=>x.id===id))} rows={items.map(x=>({id:x.id,name:x.draft.title,detail:name(x.kind),
      state:x.state,info:new Date(x.updated).toLocaleDateString("en-GB"),search:x.draft.titleHa}))}/>:!error&&<p role="status">{t("Loading…","Ana jira…")}</p>}
    {opened&&<Drawer t={t} close={close}><fieldset disabled={busy} className="work">
      <h2>{current?name(kind):t("New content","Sabon rubutu")}</h2>
      {!current&&<label>{t("Section","Sashe")}<select value={kind} onChange={e=>{choose(e.target.value);verify(false)}}>
        {Object.keys(sections).map(k=><option key={k} value={k} disabled={items.some(x=>x.id===k)}>{name(k)}</option>)}</select></label>}
      <div className="summary"><strong>{kind==="notice"?t("Private · Active members only","Mambobi kawai"):t("Public · Homepage","Jama’a · Shafin farko")}</strong>
        {current?.live&&<small>{t("The published version remains visible while you edit.","Rubutun da aka wallafa yana nan yayin gyara.")}</small>}
      </div>
      {feedback}
      <div className="editorModes">{["edit","preview",...(current?.live?["live"]:[])].map(k=>
        <button key={k} aria-pressed={mode===k} onClick={()=>tab(k)}>{k==="edit"?t("Edit","Gyara"):k==="preview"?t("Preview","Duba"):t("Published version","Wanda aka wallafa")}</button>)}</div>
      {mode==="edit"?<form onSubmit={e=>{e.preventDefault();void commit("save")}}>
        {(["title","body","titleHa","bodyHa"] as const).map(k=><label key={k}>{k.startsWith("title")?t("Title","Take"):t("Text","Rubutu")} · {k.endsWith("Ha")?"Hausa":"English"}
          {k.startsWith("title")?<input required={k==="title"} maxLength={140} value={draft[k]||""} onChange={e=>change({...draft,[k]:e.target.value})}/>:
            <textarea rows={5} maxLength={4000} value={draft[k]||""} onChange={e=>change({...draft,[k]:e.target.value})}/>}</label>)}
        {kind==="event"&&<div className="pair"><label>{t("Event date · Kano","Ranar taro")}<input type="date" value={draft.date||""} onChange={e=>change({...draft,date:e.target.value||null})}/></label>
          <label>{t("Venue","Wuri")}<input maxLength={160} value={draft.venue||""} onChange={e=>change({...draft,venue:e.target.value})}/></label></div>}
        <label>{t("Source or approval reference · Editors only","Tushe ko lambar amincewa")}<input maxLength={300} value={draft.source||""} onChange={e=>change({...draft,source:e.target.value})}/></label>
        <button className="btn">{t("Save draft","Ajiye daftari")}</button>
      </form>:<>
        {[false,true].map(lang=><div key={String(lang)}><small>{lang?"Hausa":"English"}</small><Article copy={mode==="live"?current!.live!:draft} ha={lang}/></div>)}
        {mode==="preview"&&(dirty||!current?<p>{t("Save this draft before publishing.","A fara ajiye daftari.")}</p>:current.state!=="published"&&<>
          <p>{t("Source","Tushe")} · {draft.source||"—"}</p>
          <label><input type="checkbox" checked={verified} onChange={e=>verify(e.target.checked)}/>{t("I verified the source, translations and audience.","Na tabbatar da tushe, fassara da masu karatu.")}</label>
          <button disabled={!verified} className="btn" onClick={()=>commit("publish")}>{kind==="notice"?t("Publish to members","Wallafa ga mambobi"):t("Publish publicly","Wallafa ga jama’a")}</button>
        </>)}
      </>}
      {current?.live&&<button disabled={dirty} className="withdrawCopy" onClick={()=>commit("withdraw")}>{t("Withdraw publication","Janye wallafa")}</button>}
      {current&&<details><summary>{t("Recent changes","Sauye-sauye")}</summary>{current.history.map(x=><p key={x.id}>{x.action} · {new Date(x.at).toLocaleString("en-GB",{timeZone:"Africa/Lagos"})} WAT</p>)}</details>}
    </fieldset></Drawer>}
  </section>
}
