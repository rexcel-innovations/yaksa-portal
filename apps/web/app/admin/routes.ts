const paths:Record<string,string>={
 home:"",access:"/access",appointments:"/appointments",audit:"/audit",content:"/content",membership:"/membership",programmes:"/programmes",propose:"/programmes/new",governance:"/approvals",
 review:"/applications",awards:"/beneficiaries",impact:"/reports",inbox:"/notifications",profile:"/profile"
};
export function adminUrl(view:string,ha=false,offer?:string,stage?:string){
  const params=new URLSearchParams();
  if(offer)params.set("offer",offer);
  if(stage)params.set("stage",stage);
  if(ha)params.set("lang","ha");
  return "/admin"+(paths[view]??"")+(params.size?"?"+params:"");
}
export function adminView(path:string){
  return Object.keys(paths).find(k=>"/admin"+paths[k]===path)??"missing";
}
export function officerTarget(target:string,ha:boolean){
  const u=new URL(target,"http://localhost");
  const view=u.searchParams.get("view")||"home";
  if(u.pathname==="/admin"||u.pathname.startsWith("/admin/"))return adminUrl(adminView(u.pathname),ha,u.searchParams.get("offer")||undefined,u.searchParams.get("stage")||undefined);
  if(["mine","saved","alumni","sponsor"].includes(view))return target+(ha?"&lang=ha":"");
  return adminUrl(view,ha,u.searchParams.get("offer")||undefined,u.searchParams.get("stage")||undefined);
}
