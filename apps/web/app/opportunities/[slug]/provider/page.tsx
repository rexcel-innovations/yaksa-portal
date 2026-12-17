import {notFound} from "next/navigation";
import {catalog,params as query, type Filters} from "../../catalog";

export default async function Provider({params,searchParams}:{
  params:Promise<{slug:string}>;searchParams:Promise<Filters>
}){
  const {slug}=await params;
  const filters=await searchParams;
  const ha=filters.lang==="ha";
  const rows=await catalog(ha);
  const item=rows?.find(x=>x.slug===slug);
  if(rows && (!item || item.members || item.route!=="external" || item.closed)) notFound();
  return <main className="wrap block">
    <div className="tag">{ha?"Shafin gwaji":"Provider simulation"}</div>
    <h1>{item?.provider}</h1>
    <h2>{item?.title}</h2>
    <p>{!rows ? (ha?"Ba a samu bayanai ba.":"Unable to load this listing.") :
      ha?"Wannan shafin gwaji ne. Ba a aika buƙata ko bayananka ba.":
      "This is a simulated provider website. No application or personal information has been sent."}</p>
    <a href={"/opportunities/"+encodeURIComponent(slug)+query(filters,ha)}>← {ha?"Koma zuwa bayani":"Back to opportunity"}</a>
  </main>;
}
