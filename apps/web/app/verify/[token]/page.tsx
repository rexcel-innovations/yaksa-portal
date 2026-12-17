import type { Metadata } from "next";
export const metadata:Metadata={robots:{index:false,follow:false},referrer:"no-referrer"};
export default async function Verify({params,searchParams}:{
  params:Promise<{token:string}>;searchParams:Promise<{lang?:string}>
}){
  const {token}=await params;
  const ha=(await searchParams).lang==="ha";
  const t=(a:string,b:string)=>ha?b:a;
  const api=process.env.API_URL||"http://127.0.0.1:5157";
  const response=/^[0-9a-f-]{36}$/i.test(token)?await fetch(api+"/api/v1/member/verify/"+token,
    {cache:"no-store",signal:AbortSignal.timeout(4000)}).catch(()=>null):undefined;
  const result=response?.ok?await response.json():null;
  return <main className="wrap block">
    <a href={ha?"?lang=en":"?lang=ha"}>{t("Hausa","English")}</a>
    <p>YAKSA · {t("Demo verification","Tabbatarwar gwaji")}</p>
    <h1>{result?(result.active?t("Active membership","Mamba mai aiki"):t("Alumni · Student access ended","Tsohon ɗalibi")):
      response===undefined||response?.status===404?t("Card not recognised","Ba a gane katin ba"):t("Verification unavailable","Ba a samu damar tabbatarwa ba")}</h1>
    {result&&<p>{t("Compare the last four digits on the card","Kwatanta lambobi huɗu na ƙarshe a katin")} · ••••{result.suffix}</p>}
    <p>{t("This check confirms the record only. It does not identify the bearer.","Wannan yana tabbatar da rajista kawai, ba ya tabbatar da mai riƙe da kati.")}</p>
  </main>
}
