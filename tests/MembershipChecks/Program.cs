using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;
using System.Text.Json;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;

static void Check(bool ok,string label)
{
    if(!ok)throw new Exception(label);
    Console.WriteLine("OK "+label);
}
static int Status(IResult r)=>((IStatusCodeHttpResult)r).StatusCode??200;
static ClaimsPrincipal Actor(string id)=>new(new ClaimsIdentity([new Claim(ClaimTypes.NameIdentifier,id)],"demo"));
var options=new DbContextOptionsBuilder<PortalDb>().UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
using var db=new PortalDb(options);
var applicant=Actor("student");
var student=new Student("Test Student",new(2000,2,1),"Female","Sample","A","Demo","secondary",null,
    "1",2024,null,null,true,true,null,null,false,null,null);
Check(Accounts.Phone("0801 234 5678")=="+2348012345678","phone normalisation");
Check((student with{Birth=Student.Today.AddYears(-15)}).Validate()=="guardian","minor needs guardian");
Check((student with{Enrolled=false}).Validate()=="eligibility","enrolment declaration");
Check(Status(await Reviews.Submit(new(student,null),applicant,db))==200,"no uploads or fee needed");
var item=await db.Cases.SingleAsync();
var officer=Actor("officer");
Decision Decide(string action)=>new(item.Version,action,"physical","Demo review");
Check(await Reviews.Decide(item.Id,Decide("approved"),applicant,db) is Microsoft.AspNetCore.Http.HttpResults.ForbidHttpResult,"no self-review");
await Reviews.Decide(item.Id,Decide("changes"),officer,db);
Check(item.State=="changes","correction");
await Reviews.Submit(new(student,item.Version),applicant,db);
var approval=Decide("approved");
var results=await Task.WhenAll(new[]{"one","two"}.Select(actor=>Task.Run(async ()=>{
    using var other=new PortalDb(options);
    return Status(await Reviews.Decide("student",approval,Actor(actor),other));
})));
Check(results.Order().SequenceEqual(new[]{200,409}) && await db.Members.CountAsync()==1 &&
    await db.History.CountAsync(h=>h.Action=="approved")==1,"concurrent approvals yield one ID and one audit entry");
await db.Entry(item).ReloadAsync();
var member=await db.Members.SingleAsync();
var number=member.Number;
var token=member.Token;
var json=JsonSerializer.Serialize(((IValueHttpResult)await Reviews.Verify(token,db)).Value);
Check(!json.Contains(number)&&!json.Contains(student.Name)&&!json.Contains(student.School)&&json.Contains("suffix"),"minimal QR response");
await Reviews.Submit(new(student with{School="Updated"},item.Version),applicant,db);
await Reviews.Decide(item.Id,Decide("approved"),officer,db);
Check(member.Number==number && member.Token!=token && Status(await Reviews.Verify(token,db))==404,"permanent number and replaced QR");
await Reviews.Decide(item.Id,Decide("alumni"),officer,db);
Check(member.Alumni && member.Number==number,"officer-confirmed graduation");
await HttpChecks.Run();
