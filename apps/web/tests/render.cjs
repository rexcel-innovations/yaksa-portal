const ts = require("typescript");
const {readFileSync} = require("node:fs");
const {renderToStaticMarkup} = require("react-dom/server");
const assert = require("node:assert/strict");
const test = require("node:test");

require.extensions[".tsx"] = (module,path) => {
  const {outputText} = ts.transpileModule(readFileSync(path,"utf8"),{
    compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,
      jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}
  });
  module._compile(outputText,path);
};
const {Site} = require("../app/page-content.tsx");
for(const ha of [false,true]){
  for(const directory of [false,true]){
    test(JSON.stringify({ha,directory}),async()=>{
      global.fetch = async url => {
        assert.ok(url.endsWith(ha?"lang=ha":"lang=en"));
        return Response.json([{title:"Example grant",slug:"scholarship",category:"scholarship",type:"scholarship",
          provider:"Example fund",level:"undergraduate",route:"external",members:false,description:"Example",
          benefit:"Example benefit",criteria:"Example criteria",closes:"2099-02-12",closed:false}]);
      };
      const page = renderToStaticMarkup(await Site({ha,directory}));
      assert.ok(page.includes("Example grant"));
      assert.equal(page.includes('class="hero"'),!directory);
      assert.ok(page.includes(ha?"/opportunities?lang=ha":"/opportunities"));
      assert.ok(!page.includes("Zumunta"));
      assert.equal((page.match(/<h1/g)||[]).length,1);
    });
  }
}
test("API unavailable",async()=>{
  global.fetch=async()=>{throw Error("offline")};
  assert.match(renderToStaticMarkup(await Site({ha:false})),/role="alert"/);
});
const {closedOn,filterListings,params} = require("../app/opportunities/catalog.tsx");
test("Closing day lasts through 23:59 in Kano",()=>{
  assert.equal(closedOn("2027-02-12",Date.parse("2027-02-12T22:59:59Z")),false);
  assert.equal(closedOn("2027-02-12",Date.parse("2027-02-12T23:00:00Z")),true);
});
test("Combined filters and archived listings",()=>{
  const first={type:"training",title:"ICT",provider:"Academy",level:"secondary",closed:false};
  const rows=[first,{...first,closed:true},{...first,level:"undergraduate"}];
  const f={q:" ACADEMY ",level:"secondary",type:"training"};
  assert.deepEqual(filterListings(rows,f),[first]);
  assert.equal(filterListings(rows,{...f,status:"all"}).length,2);
  assert.equal(filterListings(rows,{...f,type:"scholarship"}).length,0);
  assert.equal(params(f,true),"?lang=ha&q=ACADEMY&type=training&level=secondary");
});
test("Only an open public external listing offers a provider link",async()=>{
  for(const [members,closed,route] of [[true,false,"external"],[false,true,"external"],[false,false,"hosted"],[false,false,"external"]]){
    global.fetch=async()=>Response.json([{title:"Test",provider:"Academy",slug:"test",level:"secondary",closes:"2099-02-12",members,closed,route}]);
    const html=renderToStaticMarkup(await Site({ha:false,directory:true,slug:"test"}));
    assert.equal(html.includes("/test/provider"),!members&&!closed&&route==="external");
  }
});

require.extensions[".ts"]=require.extensions[".tsx"];
const {Governance}=require("../app/hub/governance.tsx");
const {createElement}=require("react");
function panel(role,stage,changes={}){
  const item={subject:"one",token:"version",revision:1,kind:"programme",stage,threshold:500000,
    rules:{title:"Exam support",value:250000,places:2,costs:0.01,external:100000,inKind:0,questions:[]},
    history:[],...changes};
  return renderToStaticMarkup(createElement(Governance,{h:{role,governance:[item],programmes:[]},t:s=>s}));
}
test("Secretary recommends and finance confirms without direct publication",()=>{
  assert.match(panel("SecretaryGeneral","secretary"),/Recommend rejection/);
  assert.doesNotMatch(panel("SecretaryGeneral","secretary"),/Approve for release/);
  assert.match(panel("FinancialSecretary","finance"),/Confirm budget/);
  assert.match(panel("AcademicDirector","draft",{own:true}),/Submit to Secretary/);
});
test("Board and presidential controls are stage specific",()=>{
  assert.match(panel("President","president"),/datetime-local/);
  assert.match(panel("Trustee","board"),/Physical meeting minutes/);
  assert.match(panel("Trustee","board"),/Board required/);
  assert.doesNotMatch(panel("President","board"),/Record Board approval/);
});
test("Consolidated shortlist offers approval or reconsideration",()=>{
  const batch={kind:"shortlist",rows:[{id:"e",reference:"YA-1",previous:1,state:"shortlisted",score:85}],candidates:["e"]};
  const html=panel("President","president",batch);
  assert.match(html,/Approve entire shortlist/);
  assert.match(html,/Return for reconsideration/);
  assert.match(html,/YA-1/);
  assert.doesNotMatch(panel("SecretaryGeneral","president",batch),/Approve entire shortlist/);
});

const {Overview}=require("../app/admin/dashboard.tsx");
const dashboardExample={now:"2026-12-17T09:00:00Z",active:43,alumni:11,published:6,open:4,applications:63,delivered:21,unread:1,
 notifications:[{action:"reminder",at:"2026-12-17T08:00:00Z",seen:false}],
 history:[{action:"assessed",area:"review",at:"2026-12-16T10:00:00Z"}],
 tasks:[{action:"screened",view:"review",stage:"screened",programme:"demo",title:"Exam sponsorship",count:4},
 {action:"returned",view:"governance",programme:"grant",title:"Community study grant",count:1}]};
test("Dashboard links to the assigned programme and review stage",()=>{
 const html=renderToStaticMarkup(createElement(Overview,{data:{...dashboardExample,role:"AcademicDirector"},ha:false}));
 assert.match(html,/admin\/applications\?offer=demo&amp;stage=screened/);
 assert.match(html,/Propose programme/);
 assert.match(html,/All · 5/);
 assert.match(html,/Notifications · 1/);
});
test("Secretary navigation omits private review tools and keeps Hausa links",()=>{
 const html=renderToStaticMarkup(createElement(Overview,{data:{...dashboardExample,role:"SecretaryGeneral",tasks:[]},ha:true}));
 assert.doesNotMatch(html,/admin\/(applications|beneficiaries|programmes\/new)/);
 assert.match(html,/admin\/approvals\?lang=ha/);
});
const {adminUrl,adminView,officerTarget}=require("../app/admin/routes.ts");
test("Officer login defaults to dashboard and retains authorised destinations",()=>{
 assert.equal(officerTarget("/hub",false),"/admin");
 assert.equal(officerTarget("/hub?view=governance&offer=demo",true),"/admin/approvals?offer=demo&lang=ha");
 assert.equal(officerTarget("/admin/applications?offer=demo&stage=screened",false),"/admin/applications?offer=demo&stage=screened");
 for(const k of ["home","profile","programmes","propose","governance","membership","review","awards","impact","inbox"])assert.equal(adminView(adminUrl(k)),k);
});
test("Secretary cannot mount registration content on a direct route",()=>{
 const html=renderToStaticMarkup(createElement(Overview,{data:{...dashboardExample,role:"SecretaryGeneral"},ha:false,view:"membership"},"sensitive record"));
 assert.doesNotMatch(html,/sensitive record/);
 assert.match(html,/unavailable for your role/);
});
const {Register}=require("../app/admin/table.tsx");
test("Officer register paginates and honours dashboard filters",()=>{
 const rows=Array.from({length:14},(_,i)=>({id:String(i),name:"Row "+i,detail:"Exam",state:i===13?"pending":"done",info:"Test",group:"exam"}));
 const draw=initial=>renderToStaticMarkup(createElement(Register,{rows,t:a=>a,open:()=>{},initial,group:"exam"}));
 assert.match(draw(""),/1–10 \/ 14/);
 assert.doesNotMatch(draw(""),/Row 13/);
 assert.match(draw("pending"),/Row 13/);
 assert.doesNotMatch(draw("pending"),/Row 0/);
});
test("Editor alone receives the content link",()=>{
 for(const role of ["Editor","President","RegistrationOfficer"]){
  const html=renderToStaticMarkup(createElement(Overview,{data:{...dashboardExample,role,tasks:[]},ha:false}));
  assert.equal(html.includes('href="/admin/content"'),role==="Editor");
 }
});
test("Published homepage copy switches language, escapes markup and excludes private and past items",async()=>{
 const item=(kind,title,date)=>({id:kind,kind,title,titleHa:"HA "+title,body:"<b>Example</b>",bodyHa:"Misali",date});
 global.fetch=async url=>Response.json(url.includes("/publications")?[
   item("about","Our history"),item("academy","Skills centre"),item("news","Update"),
   item("trustee","Trustee A"),item("executive","Director A"),item("contact","Office"),
   item("governance","Meeting"),item("event","Old activity","2000-01-01"),item("notice","Hidden")
 ]:[]);
 for(const ha of [false,true]){
   const html=renderToStaticMarkup(await Site({ha}));
   for(const title of ["Skills centre","Update","Trustee A","Director A","Office","Meeting","Our history"])
     assert.ok(html.includes((ha?"HA ":"")+title));
   assert.doesNotMatch(html,/Hidden|Old activity|<b>Example/);
   assert.ok(html.includes(ha?"Misali":"&lt;b&gt;Example&lt;/b&gt;"));
 }
});
const {termStatus}=require("../app/admin/access.tsx");
test("Officer tenure includes start and excludes end, with immediate removal",()=>{
 const term={starts:"2026-12-01T00:00:00Z",ends:"2027-01-01T00:00:00Z"};
 assert.equal(termStatus(term,Date.parse(term.starts)-1),"scheduled");
 assert.equal(termStatus(term,Date.parse(term.starts)),"active");
 assert.equal(termStatus(term,Date.parse(term.ends)),"expired");
 assert.equal(termStatus({...term,revoked:term.starts},Date.parse(term.starts)),"revoked");
});
test("Only the access administrator sees the access and audit menus",()=>{
 for(const role of ["AccessAdministrator","AssignedReviewer","President","Editor"]){
  const html=renderToStaticMarkup(createElement(Overview,{data:{...dashboardExample,role,tasks:[]},ha:false}));
  for(const path of ["appointments","access","audit"])assert.equal(html.includes('href="/admin/'+path+'"'),role==="AccessAdministrator");
  if(role==="AccessAdministrator"||role==="AssignedReviewer")assert.doesNotMatch(html,/admin\/(membership|beneficiaries|approvals)/);
  if(role==="AssignedReviewer")assert.match(html,/admin\/applications/);
 }
});
