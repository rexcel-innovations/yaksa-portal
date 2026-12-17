import {Portal} from "./portal";
import "./membership.css";
export default async function Membership({searchParams}:{searchParams:Promise<{lang?:string;return?:string}>}){
  const f=await searchParams;
  const target=typeof f.return==="string"&&/^\/admin(?:\/[a-z]+){0,2}(?:\?(?:offer|stage)=[a-z0-9-]+(?:&stage=[a-z]+)?)?$/.test(f.return)?f.return:typeof f.return==="string"&&/^\/hub\?view=[a-z]+(&offer=[a-z0-9-]+)?$/.test(f.return)?f.return:"/hub";
  return <Portal initialHausa={f.lang==="ha"} target={target}/>;
}
