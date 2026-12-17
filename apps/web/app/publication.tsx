export type Copy={title:string;body:string;titleHa:string;bodyHa:string;date?:string|null;venue?:string|null;source?:string};
export type Published=Copy&{id:string;kind:string;published:string};
export function Article({copy,ha}:{copy:Copy;ha:boolean}){
  return <article className="publishedCopy" lang={ha?"ha":"en"}>
    <h3>{ha?copy.titleHa:copy.title}</h3>
    {copy.date&&<strong><time dateTime={copy.date}>{copy.date}</time> · {copy.venue}</strong>}
    <p>{ha?copy.bodyHa:copy.body}</p>
  </article>
}
export async function publicCopy():Promise<Published[]>{
  try{
    const api=process.env.API_URL||"http://127.0.0.1:5157";
    const result=await fetch(api+"/api/v1/member/publications",{cache:"no-store",signal:AbortSignal.timeout(4000)});
    if(!result.ok)return [];
    const rows:Published[]=await result.json();
    return rows.filter(r=>r.kind!=="notice"&&r.id);
  }catch{return []}
}
