// Run only against a disposable local Development database. Creates fictional records.
import assert from "node:assert/strict";
import {randomUUID,randomInt} from "node:crypto";
const base=process.env.YAKSA_TEST_URL;
assert.ok(/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(base||"")&&process.env.DEMO_OFFICER_PASSWORD);
function client(){
  const jar=new Map();
  return async function call(path,data,expected=200){
    const headers={};
    if(data){
      headers["X-Yaksa-CSRF"]=(await call("csrf")).token;
      headers["Content-Type"]="application/json";
    }
    headers.Cookie=Array.from(jar,([k,v])=>k+"="+v).join("; ");
    const res=await fetch(base+"/api/v1/member/"+path,{headers,method:data?"POST":"GET",
      body:data?JSON.stringify(data):undefined,signal:AbortSignal.timeout(10000)});
    for(const cookie of res.headers.getSetCookie()){
      const [name,value]=cookie.split(";")[0].split("=");jar.set(name,value);
    }
    const result=await res.json().catch(()=>({}));
    assert.equal(res.status,expected,path+" returned "+res.status+" "+(result.error||""));
    return result;
  };
}
const phone=()=>"0800"+randomInt(1000000,9999999);
async function create(){
 const c=client(),login=phone();
 await c("register",{login,password:randomUUID()});
 return Object.assign(c,{login});
}
const [officer,second,director,committee,president,trustee,secretary,finance,assistant]=await Promise.all([1,2,3,4,5,6,7,8,9].map(async n=>{
 const c=client();await c("login",{login:"0800000000"+n,password:process.env.DEMO_OFFICER_PASSWORD});return c;
}));
const [student,other,third,sponsor]=await Promise.all([1,2,3,4].map(create));
await client()("admin",undefined,401);
await student("admin",undefined,403);
const hasTask=async(user,id,action)=>(await user("admin")).tasks.some(x=>x.programme===id&&x.action===action);
const proposal={objective:"Exam access",opens:"2026-01-01",delivery:"2099-02-01",title:"Demo "+randomUUID().slice(0,8),provider:"Example donor",source:"philanthropist",type:"exams",
 level:"secondary",route:"hosted",audience:"public",ward:"",gender:"",description:"Example",benefit:"Exam fees",
 criteria:"Exam preparation",selection:"combined",repeat:"allow",months:0,intake:2,places:1,value:25000,closes:"2099-01-01",
 questions:[{label:"Exam",kind:"choice",required:true,choices:["JAMB","NECO"]}]};
async function motion(client,id,action,token,extra={},status=200){
 return client("hub/"+id+"/govern",{action,token,reason:"Example record",...extra},status);
}
const save=rules=>motion(director,"new","save",null,{rules:{...proposal,...rules}});
async function approve(d,positive=true){
 let v=await motion(director,d.id,"submit",d.token);
 v=await motion(secretary,d.id,"recommend",v.token);
 if(positive)v=await motion(finance,d.id,"confirm",v.token);
 return motion(president,d.id,"approve",v.token);
}
await motion(sponsor,"new","interest");
await motion(sponsor,"new","save",null,{rules:proposal},403);
await motion(director,"new","save",null,{rules:{...proposal,type:"sport"}},403);
const d=await save({}),id=d.id,root="hub/"+id+"/";
assert.equal((await student("hub")).programmes.some(x=>x.id===id),false);
assert.ok(await hasTask(director,id,"draft"));
assert.ok(!await hasTask(secretary,id,"draft"));
await motion(president,id,"approve",d.token,{},403);
const pub=await approve(d);
assert.equal(pub.stage,"published");
await motion(director,id,"submit",d.token,{},409);
const edge=await save({value:500000});
assert.equal((await approve(edge)).stage,"published");
const high=await save({value:500000,costs:0.01,inKind:500000});
const board=await approve(high);
assert.equal(board.stage,"board");
assert.ok(await hasTask(trustee,high.id,"board"));
assert.ok(!await hasTask(president,high.id,"board"));
assert.ok(!(await student("hub")).programmes.some(x=>x.id===high.id));
await motion(trustee,high.id,"resolve",board.token,{},400);
assert.equal((await motion(trustee,high.id,"resolve",board.token,{minutes:"Meeting 07"})).stage,"published");
const free=await save({value:0});
let step=await motion(director,free.id,"submit",free.token);
await motion(assistant,free.id,"recommend",step.token,{},403);
step=await motion(president,free.id,"delegate",step.token,{until:new Date(Date.now()+3600000)});
assert.ok(await hasTask(assistant,free.id,"secretary"));
step=await motion(president,free.id,"endDelegation",step.token);
await motion(assistant,free.id,"recommend",step.token,{},403);
step=await motion(president,free.id,"delegate",step.token,{until:new Date(Date.now()+3600000)});
step=await motion(assistant,free.id,"adviseReject",step.token);
assert.ok(!await hasTask(assistant,free.id,"secretary"));
assert.equal(step.stage,"president");
step=await motion(president,free.id,"return",step.token);
step=await motion(director,free.id,"save",step.token,{rules:{...proposal,value:0}});
step=await motion(director,free.id,"submit",step.token);
step=await motion(secretary,free.id,"recommend",step.token);
step=await motion(president,free.id,"approve",step.token,{until:new Date(Date.now()+3000)});
assert.equal(step.stage,"scheduled");
const revised=await motion(director,id,"save",pub.token,{rules:{...proposal,criteria:"Revised"}});
step=await motion(director,id,"submit",revised.token);
assert.equal((await student("hub")).programmes.find(x=>x.id===id).paused,true);
await motion(director,id,"withdraw",step.token);
assert.equal((await student("hub")).programmes.find(x=>x.id===id).paused,false);
console.log("PASS departments, delegation, returns, zero cost, threshold boundary, minutes and amendment pause");
await student(root+"save",{});
assert.ok((await student("hub")).saved.includes(id));
const apply={bio:{name:"Fictional",school:"Example school",level:"secondary",ward:"A",gender:"Female"},answers:["JAMB"],consent:true};
await student(root+"apply",{...apply,answers:["invalid"]},400);
await student(root+"apply",{...apply,bio:{...apply.bio,level:"primary"}},403);
await student("hub/internship/apply",apply,403);
const [a,b]=await Promise.all([student(root+"apply",apply),student(root+"apply",apply)]);
assert.equal(a.reference,b.reference);
const c=await officer(root+"apply",{...apply,offlinePhone:other.login,attested:true});
assert.equal((await other(root+"apply",apply)).reference,c.reference);
await third(root+"apply",apply,409);
console.log("PASS publication, eligibility, duplicate race, assisted entry, intake cap");
const entry=async(ref)=>(await officer("hub")).entries.find(x=>x.reference===ref);
async function decide(user,ref,action,status=200,previous){
 const e=previous||await entry(ref);
 await user(root+"decision/"+e.id,{action,version:e.version,reason:"Test evidence",score:83},status);
}
const admin=client(),reviewer=await create(),temp=await create();
await admin("login",{login:"08000000015",password:process.env.DEMO_OFFICER_PASSWORD});
const reference="Demo minutes 53",ends=new Date(Date.now()+3600000);
const grant=(who,title,extra={},status=200)=>admin("access",{kind:"grant",title,phone:who.login,reference,ends,...extra},status);
const revoke=(row,status=200)=>admin("access",{kind:"revoke",id:row.id,reference},status);
await admin("cases",undefined,403);
await officer("access",undefined,403);
await officer("access/audit",undefined,403);
await grant({login:"08000000015"},"Editor",{},403);
await grant(temp,"Editor",{reference:" "},400);
await grant(temp,"Editor",{ends:new Date(Date.now()-1000)},400);
const appointment=await grant(temp,"Welfare Officer",{kind:"appointment"});
await temp("admin",undefined,403);
const editorRole=await grant(temp,"Editor");
await temp("content");
await grant(temp,"President",{},409);
await revoke(editorRole);
await temp("content",{action:"save",kind:"news",draft:{title:"Denied"}},403);
await temp("admin",undefined,403);
await revoke(editorRole,409);
await revoke(appointment);
const future=await grant(temp,"Editor",{starts:new Date(Date.now()+120000)});
await temp("content",undefined,403);
await revoke(future);
await grant(temp,"Editor",{ends:new Date(Date.now()+2200)});
await temp("content");
await new Promise(resolve=>setTimeout(resolve,2400));
await temp("content",undefined,403);
await grant(reviewer,"AssignedReviewer",{},400);
const wrong=await grant(reviewer,"AssignedReviewer",{programmeId:edge.id});
assert.ok(!(await reviewer("hub")).entries.some(x=>x.programmeId===id));
assert.equal((await reviewer("admin")).published,1);
await decide(reviewer,a.reference,"assessed",403);
const assignment=await grant(reviewer,"AssignedReviewer",{programmeId:id});
await reviewer("cases",undefined,403);
assert.ok(!(await admin("hub")).entries.some(x=>x.programmeId===id));
for(const [n,x] of [a,c].entries()){
 const e=await entry(x.reference);
 await decide(trustee,x.reference,"screened",403);
 await decide(officer,x.reference,"screened");
 await decide(second,x.reference,"screened",409,e);
 if(n===0){
   assert.ok(await hasTask(reviewer,id,"screened"));
   const before=await entry(x.reference);
   const self=await grant(student,"AssignedReviewer",{programmeId:id});
   await decide(student,x.reference,"assessed",403);
   await revoke(self);
   await decide(reviewer,x.reference,"assessed");
   await decide(reviewer,x.reference,"assessed",409,before);
   await revoke(assignment);
   assert.ok(!(await reviewer("hub")).entries.some(x=>x.programmeId===id));
   await decide(reviewer,x.reference,"assessed",403);
   await revoke(wrong);
 }else await decide(director,x.reference,"assessed");
 await decide(committee,x.reference,n?"waitlisted":"shortlisted");
}
await decide(president,a.reference,"selected",403);
assert.ok(await hasTask(committee,id,"batch"));
let batch=await motion(committee,id,"batch");
assert.ok(await hasTask(president,id,"shortlist"));
assert.ok(!await hasTask(secretary,id,"shortlist"));
await motion(secretary,id,"accept",batch.token,{},403);
await motion(president,id,"reconsider",batch.token,{candidates:[(await entry(a.reference)).id]});
await decide(committee,a.reference,"shortlisted");
batch=await motion(committee,id,"batch");
await motion(president,id,"accept",batch.token);
await motion(committee,id,"batch",null,{},409);
await decide(student,a.reference,"withdrawn");
batch=await motion(committee,id,"batch");
await motion(president,id,"accept",batch.token);
assert.ok(await hasTask(officer,id,"delivery"));
await decide(officer,c.reference,"fulfilled");
assert.ok(!await hasTask(officer,id,"delivery"));
assert.ok(!(await student("impact")).references.includes(c.reference));
await decide(president,c.reference,"publish");
assert.ok((await student("impact")).references.includes(c.reference));
await decide(other,c.reference,"revoke");
assert.ok(!(await student("impact")).references.includes(c.reference));
assert.ok(!(await third("hub")).entries.some(e=>e.reference===c.reference));
assert.ok((await other("hub")).notices.some(n=>n.action==="fulfilled"));
console.log("PASS stage permissions, stale review, capacity, withdrawal, replacement, fulfilment and consent");
const profile={name:"Demo student",birth:"2001-02-03",gender:"Female",address:"Example",ward:"B",school:"Demo",category:"tertiary",level:"1",admission:2023,enrolled:true,indigenous:true};
for(const user of [student,other]){
 await user("application",{profile});
 assert.ok((await officer("admin")).tasks.some(x=>x.action==="membership"));
 const row=(await officer("cases")).find(x=>x.phoneNumber.endsWith(user.login.slice(1)));
 for(const action of user===student?["approved","alumni"]:["approved"]){
  const item=await officer("cases/"+row.id);
  await officer("cases/"+row.id,{version:item.version,method:"physical",action,reason:"Demo"});
 }
}
const grad={alias:"Test "+randomUUID(),profession:"Teaching",qualification:"BEd",employment:"Private",mentor:true};
await student("hub/profile",grad);
assert.ok(!(await other("hub")).directory.some(g=>g.alias===grad.alias));
await student("hub/profile",{...grad,visible:true});
const mentor=(await other("hub")).directory.find(g=>g.alias===grad.alias);
assert.equal(mentor.employment,null);
await other("hub/connect",{mentor:mentor.publicId,topic:"Career advice"});
const req=(await student("hub")).requests[0];
await student("hub/respond/"+req.id,{accept:true,message:"Meet through YAKSA"});
assert.equal((await other("hub")).requests[0].state,"accepted");
assert.ok((await student("hub")).entries.some(x=>x.reference===a.reference));
await student("hub/profile",grad);
assert.ok(!(await other("hub")).directory.some(g=>g.alias===grad.alias));
console.log("PASS alumni history, directory opt-in, privacy, mentoring and opt-out");
const createPublished=async rules=>{
 const draft=await save(rules),id=draft.id;
 await approve(draft);
 return "hub/"+id+"/";
};
const restricted=await createPublished({route:"external",audience:"alumni",level:"any",questions:[],destination:"https://example.org/fictional"});
await other(restricted+"apply",apply,403);
assert.equal((await student(restricted+"apply",apply)).destination,"https://example.org/fictional");
assert.ok(!JSON.stringify(await third("hub")).includes("example.org/fictional"));
assert.ok(!JSON.stringify(await (await fetch(base+"/api/v1/opportunities")).json()).includes("example.org/fictional"));
const repeat=await createPublished({repeat:"cooldown",months:6,level:"any"});
await other(repeat+"apply",apply,403);
await motion(president,repeat.split("/")[1],"withdraw",(await president("hub")).governance.find(x=>x.subject===repeat.split("/")[1]).token);
await third(repeat+"apply",apply,409);
const finalSlot=await createPublished({level:"any",intake:1,places:1});
const outcomes=await Promise.all([student,third].map(async u=>{
  try{await u(finalSlot+"apply",apply);return "created"}catch(e){
    if(!e.message.includes("409 full"))throw e;
    return "full";
  }
}));
assert.deepEqual(outcomes.sort(),["created","full"]);
console.log("PASS protected destination, alumni route, repeat policy, withdrawal, concurrent last slot");
const attachment=await createPublished({level:"any",questions:[
 {label:"Mark",kind:"number",required:true,choices:[]},
 {label:"Exam date",kind:"date",required:true,choices:[]},
 {label:"Reason",kind:"text",required:true,choices:[]},
 {label:"Document",kind:"image",required:false,choices:[]}
]});
const pdf="data:application/pdf;base64,"+Buffer.from("%PDF-1.4\n%%EOF").toString("base64");
await third(attachment+"apply",{...apply,answers:["91","2026-02-31","Example",pdf]},400);
await third(attachment+"apply",{...apply,answers:["91","2026-02-28","Example","bad"]},400);
await third(attachment+"apply",{...apply,answers:["91","2026-02-28","Example",pdf]});
const stats=(await director("hub")).programmes.find(p=>p.id===id);
assert.equal(stats.allocated,1);
assert.equal(stats.delivered,25000);
console.log("PASS sponsor totals, dynamic answers and optional document validation");

for(let n=0;n<24&&!(await student("hub")).programmes.some(x=>x.id===free.id);n++)await new Promise(resolve=>setTimeout(resolve,1000));
assert.ok((await student("hub")).programmes.some(x=>x.id===free.id));
console.log("PASS scheduled publication");

for(const account of [officer,director,president,trustee,secretary,finance,assistant,committee]){
 const admin=await account("admin");
 assert.equal(admin.role,(await account("session")).role);
 assert.ok(admin.active>0&&admin.alumni>0&&admin.delivered>0);
 assert.ok(!JSON.stringify(admin).includes(other.login)&&!JSON.stringify(admin).includes("Test evidence"));
}
console.log("PASS officer overview permissions, queue routing, statistics and privacy");

// Milestone 5.2. Run only on an isolated demo database.
const editor=client(),guest=client();
await editor("login",{login:"08000000014",password:process.env.DEMO_OFFICER_PASSWORD});
await guest("content",undefined,401);
await president("content",undefined,403);
await editor("cases",undefined,403);
await motion(editor,"new","save",null,{rules:proposal},403);
const copy={title:"Demo workshop",titleHa:"Taron gwaji",body:"Training in Kano",bodyHa:"Horo a Kano",source:"Editorial-only reference"};
const saveCopy=(kind,draft,prior={})=>editor("content",{action:"save",kind,draft,...prior});
const publishCopy=prior=>editor("content",{action:"publish",verified:true,...prior});
await third("content",{action:"save",kind:"news",draft:copy},403);
const current=(await editor("content")).find(x=>x.kind==="academy");
let academy=await saveCopy("academy",{title:"Draft only"},current?{id:current.id,version:current.version}:{});
await editor("content",{action:"publish",verified:true,...academy},400);
academy=await saveCopy("academy",copy,academy);
await editor("content",{action:"publish",...academy},400);
const previous=academy;
await editor("content",{action:"save",kind:"academy",draft:copy},409);
academy=await publishCopy(academy);
await editor("content",{action:"withdraw",...previous},409);
const published=async key=>(await guest("publications")).find(x=>x.id===key);
assert.equal((await published(academy.id)).titleHa,copy.titleHa);
assert.ok(!JSON.stringify(await guest("publications")).includes(copy.source));
academy=await saveCopy("academy",{...copy,title:"Pending edit"},academy);
assert.equal((await published(academy.id)).title,copy.title);
await editor("content",{action:"withdraw",...academy});
assert.equal(await published(academy.id),undefined);
let event=await saveCopy("event",copy);
await editor("content",{...event,action:"publish",verified:true},400);
event=await publishCopy(await saveCopy("event",{...copy,date:"2099-01-01",venue:"Demo hall"},event));
assert.equal((await published(event.id)).venue,"Demo hall");
const secret="Members "+randomUUID();
const notice=await publishCopy(await saveCopy("notice",{...copy,body:secret}));
assert.ok(!JSON.stringify(await guest("publications")).includes(secret));
await guest("notices",undefined,401);
await third("notices",undefined,403);
await student("notices",undefined,403);
assert.ok((await other("notices")).some(n=>n.body===secret));
await editor("content",{action:"withdraw",...notice});
assert.ok(!(await other("notices")).some(n=>n.body===secret));
console.log("PASS editorial access, verification, revisions, withdrawal, event dates and member-only notices");

const audit=await admin("access/audit?query=entry.assessed");
assert.ok(audit.items.some(x=>x.outcome==="success"&&x.actor&&x.requestId));
assert.ok((await admin("access/audit?query=403")).total>0);
const ledger=await admin("access/audit");
assert.ok(!JSON.stringify(ledger).includes("Test evidence")&&!JSON.stringify(ledger).includes(temp.login));
console.log("PASS appointment separation, scopes, self-review, live revocation, stale writes and audit privacy");
