export type Translate=(en:string,ha:string)=>string;
export type Profile={
  name:string;birth:string;gender:string;address:string;ward:string;school:string;
  category:string;programme?:string;level:string;admission:number;graduation?:number;
  studentNumber?:string;indigenous:boolean;enrolled:boolean;guardian?:string;
  guardianPhone?:string;consent:boolean;photo?:string;evidence?:string
};
export type Case={profile:Profile;state:string;version:string;reason?:string};
export type Card={name:string;number:string;issued:string;token:string;school:string;
  reviewDue:string;alumni:boolean;photo?:string};
export type Session={role?:string;signedIn:boolean;officer:boolean;phoneNumber:string;email?:string;application?:Case;card?:Card};
export type Entry={id:string;phoneNumber:string;state:string;updated:string};
export type Review=Case&Entry&{email?:string;number?:string;history:{
  id:string;at:string;action:string;method?:string;reason?:string;actorId:string
}[]};
export const categories={
  primary:["Primary","Firamare"],secondary:["Secondary","Sakandare"],
  islamiyya:["Islamiyya / Qur’anic","Islamiyya / Alƙur’ani"],tertiary:["Tertiary","Babbar makaranta"],
  postgraduate:["Postgraduate","Digiri na gaba"],vocational:["Technical / vocational","Fasaha / sana’a"]
};
export function status(state:string,t:Translate){
  const labels:Record<string,string>={
    approved:t("Approved","An amince"),submitted:t("Under review","Ana dubawa"),
    declined:t("Declined","An ƙi"),changes:t("Corrections requested","Ana buƙatar gyara"),
    alumni:t("Alumni","Tsoffin ɗalibai")
  };
  return labels[state]||state;
}
export async function request<T>(path:string,body?:unknown):Promise<T>{
  const headers:Record<string,string>={};
  if(body){
    const {token}=await request<{token:string}>("csrf");
    headers["X-Yaksa-CSRF"]=token;
    headers["Content-Type"]="application/json";
  }
  const response=await fetch("/api/v1/member/"+path,{
    method:body?"POST":"GET",cache:"no-store",headers,body:body?JSON.stringify(body):undefined
  });
  const result=await response.json().catch(()=>null);
  if(!response.ok||result===null)throw Error(result?.error||String(response.status));
  return result;
}
export function kanoDate(){return new Date(Date.now()+3600000).toISOString().slice(0,10)}
export function minor(birth:string){
  const today=kanoDate();
  return !!birth&&birth>String(Number(today.slice(0,4))-18)+today.slice(4);
}
