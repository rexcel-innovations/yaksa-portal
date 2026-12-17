import {notFound} from "next/navigation";
import {filterListings,levels,params,types,type Filters,type Listing} from "./catalog";

export function Discovery({data,ha,directory,filters:f,slug}:{
  data:Listing[]|null;ha:boolean;directory:boolean;filters:Filters;slug?:string
}){
  const i=ha?1:0;
  const t=(en:string,hu:string)=>ha?hu:en;
  const heading=t("Opportunities","Dama");
  const reset="/opportunities"+params({},ha);
  const back="/opportunities"+params(f,ha);
  const detail=(x:Listing)=>"/opportunities/"+x.slug;
  const date=(x:Listing)=><time dateTime={x.closes}>{new Intl.DateTimeFormat(
    ha?"ha-NG":"en-GB",{dateStyle:"medium",timeZone:"UTC"}).format(new Date(x.closes))}</time>;
  const level=(x:Listing)=>levels[x.level as keyof typeof levels][i];
  const audience=(x:Listing)=>x.audience==="alumni"?t("Alumni","Tsoffin ɗalibai"):x.audience==="account"?t("Account required","Asusu"):x.members?t("Members only","Mambobi kawai"):t("Public","Kowa");
  const badge=(x:Listing)=><div className="badges"><b>{types[x.type as keyof typeof types]?.[i]??x.category}</b>
    <span>{x.closed?t("Closed","An rufe"):audience(x)}</span></div>;
  const notice=t("Sample listings only. No real applications are being accepted.",
    "Misalan gwaji ne kawai. Ba a karɓar buƙatu.");
  if(!data)return <section className="wrap block"><h1>{heading}</h1>
    <p role="alert">{t("Listings are temporarily unavailable.","Ba a iya nuna jerin yanzu.")} <a href="">{t("Retry","Sake gwadawa")}</a></p></section>;
  if(slug){
    const x=data.find(row=>row.slug===slug);
    if(!x) notFound();
    return <section className="wrap block discovery">
      <a href={back}>← {t("Back to results","Komawa ga sakamako")}</a>
      <div className="record">
        <div>{badge(x)}<h1>{x.title}</h1><p>{x.provider} · {level(x)}</p>
        <h2>{t("Who can apply","Waɗanda za su iya nema")}</h2><p>{x.criteria}</p>
        <h2>{t("What’s included","Abin da tallafin ya ƙunsa")}</h2><p>{x.benefit}</p>
        <h2>{t("Application notes","Bayanin neman dama")}</h2><p>{x.description}</p>
        {x.selection&&<p>{t("Selection","Zaɓi")} · {x.selection} · {x.places} {t("places","gurabe")} · {x.intake} {t("applications maximum","iyakacin buƙatu")}</p>}
        {x.ward&&<p>Yakasai {x.ward}</p>}{x.gender&&<p>{x.gender}</p>}
        {x.verified?<small>{t("Verified","An tantance")} · {x.verified.slice(0,10)}</small>:<small>{t("Source: YAKSA demonstration catalogue · Unverified","Tushe: Misalan YAKSA · Ba a tantance ba")}</small>}</div>
        <aside><div className="tag">{t("Deadline","Ranar ƙarshe")}</div>
          <h3>{date(x)}</h3><span>23:59 WAT · Kano</span>
          <p>{audience(x)} · {x.route==="external"?t("Provider website","Shafin mai bayarwa"):t("Through YAKSA","Ta YAKSA")}</p>
          {x.closed?<strong>{t("Applications closed","An rufe karɓar buƙatu")}</strong>:
            x.external?<a className="btn" rel="noreferrer" href={x.external}>{t("Visit provider","Duba shafin mai bayarwa")} ↗</a>:
            x.route==="external"&&!x.members&&(!x.audience||x.audience==="public")&&!x.verified?<a className="btn" rel="noreferrer" href={detail(x)+"/provider"+params(f,ha)}>{t("Visit demo provider","Duba shafin gwaji")} ↗</a>:
            <a className="btn" href={"/hub?offer="+x.slug+(ha?"&lang=ha":"")}>{t("Check eligibility & continue","Duba cancanta a ci gaba")} →</a>}
          <p><a href={"/hub?offer="+x.slug+(ha?"&lang=ha":"")}>{t("Save or manage application","Ajiye ko duba buƙata")}</a></p>
          <small>{notice}</small>
        </aside>
      </div>
    </section>;
  }
  const results=filterListings(data,f);
  const displayed=directory?results:results.slice(0,3);
  const options=(items:Record<string,string[]>)=>Object.entries(items).map(([key,label])=>
    <option key={key} value={key}>{label[i]}</option>);
  return <section className="wrap block discovery">
    <div className="tag">{t("Student resources","Albarkatun ɗalibai")}</div>
    {directory?<h1>{heading}</h1>:<h2>{heading}</h2>}
    <p>{notice}</p>
    <p><a href={"/hub"+params({},ha)}>{t("My applications & alumni","Buƙatuna da tsoffin ɗalibai")} →</a> · <a href={"/hub?view=impact"+(ha?"&lang=ha":"")}>{t("Impact report","Rahoton tallafi")}</a></p>
    {directory&&<form action="/opportunities" method="get" className="filters">
      {ha&&<input type="hidden" name="lang" value="ha"/>}
      <label>{t("Search","Bincika")}<input type="search" name="q" maxLength={120}
        defaultValue={f.q} placeholder={t("Title or provider","Suna ko mai bayarwa")}/></label>
      <label>{t("Type","Nau’i")}<select name="type" defaultValue={f.type}>
        <option value="">{t("All types","Duka")}</option>{options(types)}</select></label>
      <label>{t("Study level","Matakin karatu")}<select name="level" defaultValue={f.level}>
        <option value="">{t("All levels","Duka")}</option>{options(levels)}</select></label>
      <button className="btn">{t("Search","Bincika")} →</button>
      <label className="closed"><input name="status" type="checkbox" value="all" defaultChecked={f.status==="all"}/>
        {t("Include closed listings","Haɗa waɗanda aka rufe")}</label>
      <a href={reset}>{t("Clear filters","Share zaɓi")}</a>
    </form>}
    {directory&&<p role="status">{t("Results","Sakamako")} · {results.length} — {t("Closing soonest first","Masu saurin rufewa a farko")}</p>}
    {!displayed.length?<p>{t("No matching opportunities. Try another search.","Babu sakamako. Gwada wata kalmar bincike.")}</p>:
    <div className="grid">{displayed.map(x=><article key={x.slug}>
      {badge(x)}<h3>{x.title}</h3><p>{x.provider} · {level(x)}</p>
      <p>{t("Deadline","Ranar ƙarshe")} · {date(x)}</p>
      <a href={detail(x)+params(f,ha)}>{t("View details","Duba bayani")} <span aria-hidden>→</span></a>
    </article>)}</div>}
    {!directory&&<p><a href={reset}>{t("All opportunities","Dukkan damarmaki")} →</a></p>}
  </section>;
}
