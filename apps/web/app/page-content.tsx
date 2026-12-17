import {Article,publicCopy} from "./publication";
import Image from "next/image";
import {Nav} from "./nav";

import {catalog,params,type Filters} from "./opportunities/catalog";
import {Discovery} from "./opportunities/discovery";

export async function Site({ha,directory=false,filters={},slug}:{
 ha:boolean;directory?:boolean;filters?:Filters;slug?:string
}){
 const t=(en:string,hu:string)=>ha?hu:en;
 const q=ha?"?lang=ha":"";
 const home="/"+q, browse="/opportunities"+q;
 const join=t("Join / Sign in","Shiga YAKSA");
 const opp=t("Opportunities","Dama");
 const [data,copy]=await Promise.all([catalog(ha),directory?[]:publicCopy()]);
 const section=(kind:string)=>copy.find(x=>x.kind===kind);
 const about=section("about"),academy=section("academy"),contact=section("contact");
 const today=new Date(Date.now()+3600000).toISOString().slice(0,10);
 const groups=[
   ["news",t("Announcements","Sanarwa"),t("No announcements yet.","Babu sanarwa yanzu.")],
   ["event",t("Upcoming events","Taruka masu zuwa"),t("No dates confirmed.","Ba a tabbatar da kwanan wata ba.")],
   ["executive",t("Executive leadership","Shugabanni"),""],
   ["trustee",t("Board of Trustees","Kwamitin amintattu"),""],
   ["governance",t("Governance notices","Sanarwar shugabanci"),""],
   ["gallery",t("Gallery","Hotuna"),t("Approved photos from YAKSA activities will appear here.","Za a nuna hotunan ayyukan YAKSA da aka amince da su a nan.")]
 ];
 const links=[[t("Home","Farko"),home],[t("About us","Game da mu"),home+"#about"],[t("Programmes","Shirye-shirye"),home+"#programmes"],[opp,browse],[t("News & events","Labarai"),home+"#news"],[join,"/membership"+q]];
 const brand=<a className="brand" href={home}><Image src="/crest.webp" width={60} height={60} alt="" priority unoptimized/>YAKSA</a>;
 const arrow=<span aria-hidden>→</span>;
 return <>
 <header><div className="wrap bar">{brand}<Nav items={links} ha={ha} current={directory ? browse : home}/>
 <a className="lang" href={params(filters,!ha)||"?lang=en"} lang={ha?"en":"ha"}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><circle cx="12" cy="12" r="10"/><ellipse cx="12" cy="12" rx="4" ry="10"/><path d="M2 12h20"/></svg>{ha?"English":"Hausa"}</a>
 <a className="btn small" href={"/membership"+q}>{join} {arrow}</a></div></header>
 <main>
 {!directory&&<>
 <section className="hero"><div className="wrap"><div className="intro">
 <div className="tag">{t("Kano State, Nigeria","Jihar Kano, Najeriya")}</div>
 <h1>{ha?<>Ƙungiyar Ɗaliban<br/><em>Yakasai</em></>:<>Yakasai Students’<br/><em>Association</em></>}</h1>
 <p>{t("Assisting Students to Achieve Their Aims","Taimaka wa ɗalibai su cim ma burinsu")}</p>
 <a href={browse} className="btn">{t("Discover educational opportunities","Duba damarmakin ilimi")} {arrow}</a>
 </div></div></section>
 <section id="about" className="wrap split"><div><div className="tag">{t("About YAKSA","Game da YAKSA")}</div>
 <h2>{about?t(about.title,about.titleHa):<>{t("Rooted in Yakasai.","Tushenmu Yakasai.")}<br/><em>{t("United by education.","Ilimi ya haɗa mu.")}</em></>}</h2></div>
 <div><p className="copyBody">{about?t(about.body,about.bodyHa):t("Yakasai Students’ Association brings students across all levels of education together in Kano. We help students find scholarships, build practical skills and learn from one another.","Ƙungiyar Ɗaliban Yakasai ta haɗa ɗalibai daga kowane matakin ilimi a Kano. Muna taimaka musu su sami tallafin karatu, su koyi sana’o’i kuma su amfana da juna.")}</p>
 <a href="#programmes">{t("Explore our programmes","Duba shirye-shiryenmu")} {arrow}</a></div></section>
 <section className="wash" id="programmes"><div className="wrap block"><div className="tag">{t("Our programmes","Shirye-shiryenmu")}</div>
 <h2>{t("Learning beyond the classroom","Koyo a wajen aji")}</h2>
 <div className="grid">{[
 [t("Academic support","Tallafin ilimi"),t("Find funding opportunities and check what you need before applying.","Nemo tallafi ka kuma duba sharuɗɗan neman sa.")],
 academy?[t(academy.title,academy.titleHa),t(academy.body,academy.bodyHa)]:[t("Computer Academy","Makarantar Kwamfuta"),t("Explore practical digital skills at YAKSA. Enrolment dates will be announced here.","Koyi amfani da kwamfuta a YAKSA. Za mu sanar da ranakun rajista a nan.")],
 [t("Student gatherings","Taron ɗalibai"),t("Meet other students at educational talks and community events.","Haɗu da sauran ɗalibai a tarukan ilimi da na al’umma.")]
 ].map(([title,body],i)=><article key={i} id={i===1?"academy":undefined}><b>0{i+1}</b><h3>{title}</h3><p>{body}</p></article>)}</div></div></section>
 </>}
 <Discovery data={data} ha={ha} directory={directory} filters={filters} slug={slug}/>
 {!directory&&<>
 <section id="news" className="wash"><div className="wrap block"><h2>{t("News & events","Labarai da taruka")}</h2>
 {groups.map(([kind,name,empty])=>{
   const items=copy.filter(x=>x.kind===kind&&(kind!=="event"||x.date&&x.date>=today));
   if(kind==="event")items.sort((a,b)=>a.date!.localeCompare(b.date!));
   if(!items.length&&!empty)return null;
   return <details key={kind}><summary>{name}{items.length?" · "+items.length:""}</summary>
     {items.length?items.map(x=><Article key={x.id} copy={x} ha={ha}/>):<p>{empty}</p>}
   </details>
 })}</div></section>
 <section className="wrap block" id="join"><div className="tag">{t("Membership","Mambobin ƙungiya")}</div><h2>{join}</h2>
 <p>{t("Yakasai students can apply for membership and track their verification here. Use fictional details in this prototype.","Ɗaliban Yakasai za su iya neman zama mamba da bibiyar tantancewa. A yi amfani da bayanan gwaji kawai.")}</p>
 <a className="btn" href={"/membership"+q}>{join} →</a></section></>}
 </main>
 <footer><div className="wrap bar">{brand}<address className="copyBody">{contact?<><strong>{t(contact.title,contact.titleHa)}</strong><br/>{t(contact.body,contact.bodyHa)}</>:t("Yakasai Quarters, Kano State, Nigeria","Unguwar Yakasai, Jihar Kano, Najeriya")}</address></div></footer></>
}
