// Milestone 6 acceptance checks over HTTP (docs/EVIDENCE.md). Run only against a disposable local
// Development stack. Creates fictional records.
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {base,create,demo,motion,outcome} from "./client.mjs";

const [officer,second,director,president,secretary,finance,editor,admin]=await Promise.all(
  ["01","02","03","05","07","08","14","15"].map(n=>demo("080000000"+n)));
const listing=async(query="")=>(await fetch(base+"/api/v1/opportunities"+query)).json();
const keys=value=>value&&typeof value==="object"?Object.entries(value).flatMap(([k,v])=>[k,...keys(v)]):[];

// Membership helpers. Every profile is fictional.
const profile={name:"Demo applicant",birth:"2001-02-03",gender:"Female",address:"Example",ward:"B",school:"Demo",
  category:"tertiary",level:"1",admission:2023,enrolled:true,indigenous:true};
async function applicant(){
  const user=await create();
  await user("application",{profile});
  const row=(await officer("cases")).filter(x=>x.phoneNumber.endsWith(user.login.slice(1)));
  assert.equal(row.length,1);
  return Object.assign(user,{caseId:row[0].id});
}
const inspect=user=>officer("cases/"+user.caseId);
const verdict=(item,action,reason)=>({version:item.version,method:"physical",action,reason});
const decide=async(user,action,reason)=>officer("cases/"+user.caseId,verdict(await inspect(user),action,reason));

// T05: register, apply, receive a correction request and resubmit. One case, full history, no fee.
const student=await applicant();
await decide(student,"changes","Add your admission year");
let session=await student("session");
assert.equal(session.application.state,"changes");
assert.equal(session.application.reason,"Add your admission year");
await student("application",{profile:{...profile,school:"Corrected school"},version:session.application.version});
const resubmitted=await inspect(student);
assert.equal(resubmitted.state,"submitted");
assert.equal(resubmitted.profile.school,"Corrected school");
assert.deepEqual(resubmitted.history.map(h=>h.action),["submitted","changes","submitted"]);
assert.equal((await officer("cases")).filter(x=>x.id===student.caseId).length,1);
session=await student("session");
assert.ok(![...keys(session),...keys(resubmitted)].some(k=>/fee|pay|bill/i.test(k)));
console.log("PASS T05 one case with its history, correction and resubmission, no fee");

// T06: two signed-in officers approve at once, then decide differently from the same read.
const racer=await applicant();
const raced=await inspect(racer);
const approvals=await Promise.all([officer,second].map(o=>outcome(o("cases/"+racer.caseId,verdict(raced,"approved","Race check")))));
assert.deepEqual(approvals.sort(),[200,409]);
const won=await inspect(racer);
assert.equal(won.state,"approved");
assert.ok(won.number);
assert.equal(won.history.filter(h=>h.action==="approved").length,1);
assert.equal((await racer("session")).card.number,won.number);
const audit=(await admin("access/audit?query="+racer.caseId)).items;
assert.equal(audit.filter(a=>a.action==="membership.approved"&&a.outcome==="success").length,1);
assert.ok(audit.some(a=>a.outcome==="409"));
const split=await applicant();
const read=await inspect(split);
const decisions=await Promise.all([[officer,"approved","Race check"],[second,"changes","Conflicting review"]]
  .map(([o,action,reason])=>outcome(o("cases/"+split.caseId,verdict(read,action,reason)))));
assert.deepEqual([...decisions].sort(),[200,409]);
const settled=await inspect(split);
assert.equal(settled.state,decisions[0]===200?"approved":"changes");
assert.equal(settled.history.length,2);
console.log("PASS T06 concurrent approvals and conflicting decisions over HTTP");

// T07: only the owner and authorised officers read a decline reason. Pending and declined users get no notices.
const declined=await applicant();
const reason="Outside the membership area "+randomUUID().slice(0,8);
await decide(declined,"declined",reason);
session=await declined("session");
assert.equal(session.application.state,"declined");
assert.equal(session.application.reason,reason);
assert.equal((await inspect(declined)).history[0].reason,reason);
const stranger=await create();
await stranger("cases/"+declined.caseId,undefined,403);
await editor("cases/"+declined.caseId,undefined,403);
await admin("cases/"+declined.caseId,undefined,403);
assert.ok(!JSON.stringify(await stranger("session")).includes(reason));
await declined("notices",undefined,403);
const pending=await applicant();
await pending("notices",undefined,403);
await racer("notices");
console.log("PASS T07 decline reason privacy and member-only notices");

// Programme helpers: the Academic Director drafts and the full approval chain publishes.
const proposal={objective:"Acceptance check",opens:"2026-01-01",delivery:"2099-02-01",provider:"Example donor",
  source:"philanthropist",type:"exams",level:"any",route:"hosted",audience:"public",ward:"",gender:"",description:"Example",
  benefit:"Exam fees",criteria:"Exam preparation",selection:"combined",repeat:"allow",months:0,intake:5,places:1,
  value:25000,closes:"2099-01-01",questions:[]};
const rules=extra=>({rules:{...proposal,title:"Demo "+randomUUID().slice(0,8),...extra}});
async function approve(id,token){
  let step=await motion(director,id,"submit",token);
  step=await motion(secretary,id,"recommend",step.token);
  step=await motion(finance,id,"confirm",step.token);
  step=await motion(president,id,"approve",step.token);
  assert.equal(step.stage,"published");
  return {id,token:step.token};
}
async function publish(extra){
  const draft=await motion(director,"new","save",null,rules(extra));
  return approve(draft.id,draft.token);
}
const bio={name:"Demo applicant",school:"Demo school",level:"secondary",ward:"A",gender:"Female"};
const form={bio,answers:[],consent:true};

// T11: invalid drafts are refused. The corrected draft is published and listed.
const draft=await motion(director,"new","save",null,rules({}));
await motion(director,draft.id,"save",draft.token,rules({criteria:" "}),400);
await motion(director,draft.id,"save",draft.token,rules({route:"external",destination:"http://example.org/apply"}),400);
await motion(director,draft.id,"save",draft.token,rules({route:"external",destination:"javascript:alert(1)"}),400);
assert.ok(!(await listing()).some(x=>x.slug===draft.id));
const fixed=await motion(director,draft.id,"save",draft.token,rules({criteria:"Corrected criteria"}));
await approve(draft.id,fixed.token);
assert.equal((await listing()).find(x=>x.slug===draft.id)?.criteria,"Corrected criteria");
console.log("PASS T11 unsafe or incomplete drafts refused, corrected draft listed");

// T04: guests get only unrestricted provider links. Members reach a member-only link. External applications store nothing.
const openLink="https://example.org/open-"+randomUUID().slice(0,8);
const open=await publish({route:"external",destination:openLink});
assert.equal((await listing()).find(x=>x.slug===open.id)?.external,openLink);
const memberLink="https://example.org/member-"+randomUUID().slice(0,8);
const members=await publish({route:"external",audience:"member",destination:memberLink});
assert.ok(!JSON.stringify(await listing("?status=all")).includes(memberLink));
assert.ok(!JSON.stringify(await (await fetch(base+"/api/v1/opportunities/"+members.id)).json()).includes(memberLink));
assert.ok(!JSON.stringify(await stranger("hub")).includes(memberLink));
await stranger("hub/"+members.id+"/apply",form,403);
const link=await racer("hub/"+members.id+"/apply",form);
assert.equal(link.destination,memberLink);
assert.equal(link.reference,undefined);
assert.ok(!(await racer("hub")).entries.some(e=>e.programmeId===members.id));
assert.equal((await director("hub")).programmes.find(p=>p.id===members.id).count,0);
console.log("PASS T04 provider links by audience, no stored external application");

// T08: the member rule alone refuses a non-member and an alumna on a hosted form.
const hosted=await publish({audience:"member"});
await stranger("hub/"+hosted.id+"/apply",form,403);
await (await demo("08000000023"))("hub/"+hosted.id+"/apply",form,403);
assert.match((await racer("hub/"+hosted.id+"/apply",form)).reference,/^YA-/);
console.log("PASS T08 member-only hosted form");

// T09: withdrawal refuses new submissions and keeps earlier receipts.
const closing=await publish({});
const receipt=await stranger("hub/"+closing.id+"/apply",form);
await motion(president,closing.id,"withdraw",closing.token);
assert.ok(!(await listing("?status=all")).some(x=>x.slug===closing.id));
await pending("hub/"+closing.id+"/apply",form,409);
assert.equal((await stranger("hub/"+closing.id+"/apply",form)).reference,receipt.reference);
const kept=await stranger("hub");
assert.ok(kept.entries.some(e=>e.reference===receipt.reference));
assert.ok(kept.notices.some(n=>n.subject===receipt.reference&&n.action==="programme withdrawn"));
console.log("PASS T09 withdrawal keeps earlier receipts");

// T03: drafts and withdrawn items never appear. Filters combine. Open results sort by closing date.
const all=await listing("?status=all");
for(const slug of ["demo-draft","demo-withdrawn"]){
  assert.ok(!all.some(x=>x.slug===slug));
  assert.equal((await fetch(base+"/api/v1/opportunities/"+slug)).status,404);
}
assert.ok(all.some(x=>x.slug==="past-grant"&&x.closed));
const query="?q=kano%20learning&level=undergraduate&type=internship";
const filtered=await listing(query);
assert.deepEqual(filtered.map(x=>x.slug),["internship"]);
assert.deepEqual(await listing(query),filtered);
assert.deepEqual(await listing("?q=no-such-provider-"+randomUUID().slice(0,8)),[]);
const current=await listing();
assert.ok(current.every(x=>!x.closed));
const closes=current.map(x=>x.closes);
assert.deepEqual(closes,[...closes].sort());
console.log("PASS T03 hidden drafts and withdrawals, combined filters, closing order");
