import {useState} from "react";
import {categories,minor,kanoDate,type Case,type Translate} from "./model";

export async function picture(file:FormDataEntryValue|null,existing:string|undefined,limit:number){
  if(!(file instanceof File)||!file.size)return existing;
  if(file.size>5000000||!["image/png","image/jpeg","image/webp"].includes(file.type))throw Error("image");
  const img=await createImageBitmap(file);
  const ratio=Math.min(1,limit/Math.max(img.width,img.height));
  const canvas=document.createElement("canvas");
  canvas.width=Math.round(img.width*ratio);
  canvas.height=Math.round(img.height*ratio);
  const ctx=canvas.getContext("2d")!;
  ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.drawImage(img,0,0,canvas.width,canvas.height);
  img.close();
  const uri=canvas.toDataURL("image/jpeg",0.78);
  if(uri.length>700000)throw Error("image");
  return uri;
}
export async function submission(form:FormData,previous?:Case){
  const data=Object.fromEntries(form.entries());
  return {version:previous?.version,profile:{...data,
    admission:Number(data.admission),graduation:data.graduation?Number(data.graduation):null,
    consent:form.has("consent"),indigenous:form.has("indigenous"),enrolled:form.has("enrolled"),
    photo:await picture(data.photo,previous?.profile.photo,440),
    evidence:await picture(data.evidence,previous?.profile.evidence,1100)
  }};
}
export function Application({previous,t,submit}:{previous?:Case;t:Translate;submit:(f:FormData)=>void}){
  const p=previous?.profile;
  const [birth,setBirth]=useState(p?.birth||"");
  const optional=t(" (optional)"," (ba dole ba)");
  return <form onSubmit={e=>{e.preventDefault();submit(new FormData(e.currentTarget))}}>
    <h2>{t("Student information","Bayanan ɗalibi")}</h2>
    <div className="pair">
      <label>{t("Full name","Cikakken suna")}<input name="name" required maxLength={160} defaultValue={p?.name}/></label>
      <label>{t("Date of birth","Ranar haihuwa")}<input type="date" required name="birth" max={kanoDate()} value={birth} onChange={e=>setBirth(e.target.value)}/></label>
      <label>{t("Gender","Jinsi")}<select required name="gender" defaultValue={p?.gender||""}><option value="">—</option>
        <option value="Male">{t("Male","Namiji")}</option><option value="Female">{t("Female","Mace")}</option></select></label>
      <label>{t("Yakasai ward","Unguwar Yakasai")}<select name="ward" required defaultValue={p?.ward||""}><option value="">—</option><option>A</option><option>B</option></select></label>
      <label>{t("Residential address","Adireshin zama")}<input name="address" required maxLength={160} defaultValue={p?.address}/></label>
    </div>
    {minor(birth)&&<fieldset><legend>{t("Guardian assistance","Taimakon waliyyi")}</legend>
      <label>{t("Guardian’s name","Sunan waliyyi")}<input name="guardian" required defaultValue={p?.guardian}/></label>
      <label>{t("Guardian’s phone","Lambar waliyyi")}<input type="tel" name="guardianPhone" required defaultValue={p?.guardianPhone}/></label>
      <label><input type="checkbox" name="consent" required/>{t("As guardian, I approve this application.","A matsayina na waliyyi, na amince da wannan buƙata.")}</label>
    </fieldset>}
    <h2>{t("Education","Karatu")}</h2>
    <div className="pair">
      <label>{t("Institution","Makaranta")}<input name="school" required defaultValue={p?.school}/></label>
      <label>{t("Institution type","Nau’in makaranta")}<select name="category" required defaultValue={p?.category||""}>
        <option value="">—</option>{Object.entries(categories).map(([id,n])=><option key={id} value={id}>{t(n[0],n[1])}</option>)}</select></label>
      <label>{t("Programme","Fannin karatu")}{optional}<input name="programme" defaultValue={p?.programme}/></label>
      <label>{t("Current level","Matakin karatu")}<input name="level" required defaultValue={p?.level}/></label>
      <label>{t("Admission year","Shekarar shiga")}<input name="admission" type="number" required min="1900" max={kanoDate().slice(0,4)} defaultValue={p?.admission}/></label>
      <label>{t("Expected graduation year","Shekarar kammalawa")}{optional}<input type="number" name="graduation" defaultValue={p?.graduation}/></label>
      <label>{t("Student number","Lambar ɗalibi")}{optional}<input name="studentNumber" defaultValue={p?.studentNumber}/></label>
    </div>
    <h2>{t("Supporting images","Hotuna")}</h2>
    <p>{t("Optional JPG, PNG or WebP up to 5 MB. Use sample images only.","Ba dole ba. Hotunan gwaji kawai, JPG, PNG ko WebP har zuwa 5 MB.")}</p>
    <label>{t("Passport photograph","Hoton fasfo")}<input type="file" name="photo" accept="image/png,image/jpeg,image/webp"/></label>
    <label>{t("Student ID","Katin ɗalibi")}<input type="file" name="evidence" accept="image/png,image/jpeg,image/webp"/></label>
    <label><input name="indigenous" type="checkbox" required/>{t("I am a Yakasai indigene.","Ni ɗan asalin Yakasai ne.")}</label>
    <label><input name="enrolled" type="checkbox" required/>{t("I currently study at a recognised institution.","Ina karatu a makarantar da aka amince da ita.")}</label>
    <button className="btn">{t("Submit for review","Aika don tantancewa")} →</button>
  </form>;
}
