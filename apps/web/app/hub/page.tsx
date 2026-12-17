import {HubPage} from "./workspace";
import "../membership/membership.css";
import "./style.css";
export default async function Page({searchParams}:{searchParams:Promise<{lang?:string;offer?:string;view?:string;stage?:string}>}){
  const f=await searchParams;
  return <HubPage stage={f.stage||""} ha={f.lang==="ha"} offer={f.offer||""} initial={f.view||"programmes"}/>;
}
