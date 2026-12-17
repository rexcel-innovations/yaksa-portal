import {useEffect,useRef,useState} from "react";
import type {T} from "../hub/model";
export type Row={id:string;name:string;detail:string;state:string;info:string;group?:string;search?:string};

export function Register({rows,t,open,initial="",group="",exportRows}:{rows:Row[];t:T;open:(id:string)=>void;initial?:string;group?:string;exportRows?:(ids:Set<string>)=>void}){
  const [query,search]=useState("");
  const [state,filter]=useState(initial);
  const [scope,limit]=useState(group);
  const [page,move]=useState(0);
  const groups=new Map(rows.filter(x=>x.group).map(x=>[x.group,x.detail]));
  const filtered=rows.filter(x=>(!scope||x.group===scope)&&(!state||x.state===state)&&
    [x.name,x.detail,x.info,x.search].some(s=>s?.toLowerCase().includes(query.trim().toLowerCase())));
  const last=Math.max(0,Math.ceil(filtered.length/10)-1);
  const index=Math.min(page,last);
  return <>
    <div className="listTools">
      <input type="search" aria-label={t("Search","Nema")} placeholder={t("Search records…","Nemo bayanai…")} value={query} onChange={e=>{search(e.target.value);move(0)}}/>
      {(groups.size>0||scope)&&<select aria-label={t("Programme","Shiri")} value={scope} onChange={e=>{limit(e.target.value);move(0)}}>
        <option value="">{t("All programmes","Dukkan shirye-shirye")}</option>
        {scope&&!groups.has(scope)&&<option value={scope}>{t("Selected programme","Shirin da aka zaɓa")}</option>}
        {Array.from(groups,([id,name])=><option value={id} key={id}>{name}</option>)}</select>}
      <select aria-label={t("Status","Matsayi")} value={state} onChange={e=>{filter(e.target.value);move(0)}}>
        <option value="">{t("All statuses","Dukkan matakai")}</option>
        {Array.from(new Set([initial,...rows.map(r=>r.state)])).filter(Boolean).map(s=><option key={s} value={s}>{s}</option>)}</select>
      {exportRows&&<button onClick={()=>exportRows(new Set(filtered.map(x=>x.id)))}>{t("Export CSV","Sauke CSV")}</button>}
    </div>
    <table className="records"><thead><tr><th>{t("Record","Bayani")}</th><th>{t("Status","Matsayi")}</th><th>{t("Details","Ƙarin bayani")}</th><th>{t("Action","Mataki")}</th></tr></thead>
      <tbody>{filtered.slice(index*10,index*10+10).map(r=><tr key={r.id}><td><strong>{r.name}</strong><small>{r.detail}</small></td>
        <td><span className="stateBadge" data-state={r.state}>{r.state}</span></td><td>{r.info}</td>
        <td><button aria-label={t("Open ","Duba ")+r.name} onClick={()=>open(r.id)}>{t("Open","Duba")} →</button></td></tr>)}</tbody>
    </table>
    {!filtered.length&&<p role="status">{t("No matching records.","Babu bayanai.")}</p>}
    <div className="pager"><small>{filtered.length?index*10+1:0}–{Math.min(filtered.length,index*10+10)} / {filtered.length}</small>
      <button disabled={!index} onClick={()=>move(index-1)}>← {t("Previous","Baya")}</button>
      <button disabled={index===last} onClick={()=>move(index+1)}>{t("Next","Gaba")} →</button></div>
  </>
}
export function Drawer({children,t,close}:{children:React.ReactNode;t:T;close:()=>void}){
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{const node=ref.current!;node.showModal();return ()=>node.close()},[]);
  return <dialog className="deskDrawer" aria-label={t("Record details","Bayanai")} ref={ref} onCancel={close}>
    <button className="closeDesk" onClick={close}>{t("Close","Rufe")} ×</button>{children}
  </dialog>
}
