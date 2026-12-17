import profiles from "../../../api/discovery.json";

export type Filters = {lang?:string;q?:string;type?:string;level?:string;status?:string};
export type Listing = {
  slug:string; title:string; category:string; description:string; closes:string;
  provider:string; type:string; level:string; members:boolean; route:string;
  audience?:string;external?:string;selection?:string;places?:number;intake?:number;verified?:string;repeat?:string;gender?:string;ward?:string;benefit:string; criteria:string; closed:boolean;
};
export const types = {
  sport:["Sport","Wasanni"],social:["Social event","Taron jama’a"],awareness:["Public awareness","Wayar da kai"],welfare:["Welfare","Jin daɗi"],
  assistance:["Financial assistance","Tallafin kuɗi"],exams:["Exam sponsorship","Tallafin jarabawa"],
  admission:["Admission support","Tallafin samun gurbin karatu"],vocational:["Vocational skills","Koyon sana’a"],
  employment:["Employment","Aikin yi"],mentorship:["Mentorship","Jagoranci"],competition:["Competition","Gasa"],
  community:["Community project","Aikin al’umma"],
  scholarship:["Scholarship","Tallafin karatu"], training:["Training","Horo"],
  internship:["Internship","Koyon aiki"], fellowship:["Fellowship","Tallafin bincike"]
};
export const levels = {
  any:["Any level","Duka"],primary:["Primary","Firamare"],islamiyya:["Islamiyya","Islamiyya"],
  vocational:["Vocational","Sana’a"],
  secondary:["Secondary","Sakandare"], undergraduate:["Undergraduate","Digiri na farko"],
  postgraduate:["Postgraduate","Digiri na gaba"]
};
export function params(f:Filters,ha:boolean){
  const values=new URLSearchParams();
  if(ha) values.set("lang","ha");
  for(const k of ["q","type","level","status"] as const){
    if(typeof f[k]==="string" && f[k]) values.set(k,f[k].trim().slice(0,120));
  }
  return values.size ? "?"+values : "";
}
export function closedOn(date:string, now=Date.now()){
  return now >= Date.parse(date+"T00:00:00+01:00")+86400000;
}

// Older running demo APIs return only the original three records until restarted.
function enrichDemo(rows:Listing[],ha:boolean){
  const i=ha?1:0;
  const result:Listing[]=[];
  for(const p of profiles){
    const row=rows.find(r=>r.slug===p.slug);
    if(!row&&!p.title) continue;
    result.push({...p, ...row, title:row?.title??p.title![i],
      category:types[p.type as keyof typeof types][i],
      description:row?.description??p.description![i], closes:row?.closes??p.closes!,
      benefit:p.benefit[i],criteria:p.criteria[i],closed:false});
  }
  return result;
}
export async function catalog(ha:boolean):Promise<Listing[]|null>{
  try{
    const api=process.env.API_URL||"http://127.0.0.1:5157";
    const res=await fetch(api+"/api/v1/opportunities?status=all&lang="+(ha?"ha":"en"),
      {cache:"no-store",signal:AbortSignal.timeout(4000)});
    if(!res.ok) return null;
    const rows:Listing[]=await res.json();
    const data=rows.length&&!rows[0].provider ? enrichDemo(rows,ha) : rows;
    return data.map(item=>({...item,closed:item.closed||closedOn(item.closes)}))
      .sort((a,b)=>Number(a.closed)-Number(b.closed)||a.closes.localeCompare(b.closes));
  }catch{return null}
}
export function filterListings(rows:Listing[],f:Filters){
  const query=typeof f.q==="string"?f.q.trim().toLowerCase():"";
  return rows.filter(x=>(!x.closed||f.status==="all")&&(!f.type||x.type===f.type)
    &&(!f.level||x.level==="any"||x.level===f.level)
    &&[x.title,x.provider].some(s=>s.toLowerCase().includes(query)));
}
