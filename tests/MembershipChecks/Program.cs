using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using System.Security.Claims;
using System.Text.Json;

static void Check(bool ok,string label)
{
    if(!ok)throw new Exception(label);
    Console.WriteLine("OK "+label);
}
static int Status(IResult r)=>((IStatusCodeHttpResult)r).StatusCode??200;
static ClaimsPrincipal Actor(string id)=>new(new ClaimsIdentity([new Claim(ClaimTypes.NameIdentifier,id)],"demo"));

// Each run creates its own database on a local, disposable PostgreSQL server and drops it at the end.
var server=new NpgsqlConnectionStringBuilder(Environment.GetEnvironmentVariable("YAKSA_TEST_DB")
    ??throw new InvalidOperationException("Set YAKSA_TEST_DB to a local disposable PostgreSQL server."));
if(server.Host is not ("127.0.0.1" or "localhost"))throw new InvalidOperationException("YAKSA_TEST_DB must use 127.0.0.1 or localhost.");
server.Database="yaksa_checks_"+Guid.NewGuid().ToString("N")[..12];
var options=new DbContextOptionsBuilder<PortalDb>().UseNpgsql(server.ConnectionString).Options;
await using var db=new PortalDb(options);
await db.Database.MigrateAsync();
try
{
    db.Users.AddRange(new[]{"student","officer","one","two"}.Select(id=>new Account{Id=id,UserName=id}));
    await db.SaveChangesAsync();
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
    // Two officers decide at once, each in its own PostgreSQL session.
    var approval=Decide("approved");
    var results=await Task.WhenAll(new[]{"one","two"}.Select(actor=>Task.Run(async ()=>{
        await using var other=new PortalDb(options);
        return Status(await Reviews.Decide("student",approval,Actor(actor),other));
    })));
    Check(results.Order().SequenceEqual(new[]{200,409}) && await db.Members.CountAsync()==1 &&
        await db.History.CountAsync(h=>h.Action=="approved")==1 &&
        await db.AuditRecords.CountAsync(a=>a.Action=="membership.approved"&&a.Outcome=="success")==1,
        "concurrent approvals yield one ID and one audit entry");
    await db.Entry(item).ReloadAsync();
    var member=await db.Members.SingleAsync();
    var number=member.Number;
    var token=member.Token;
    var json=JsonSerializer.Serialize(((IValueHttpResult)await Reviews.Verify(token,db)).Value);
    Check(!json.Contains(number)&&!json.Contains(student.Name)&&!json.Contains(student.School)&&json.Contains("suffix"),"minimal QR response");
    await Reviews.Submit(new(student with{School="Updated"},item.Version),applicant,db);
    // Both officers read the same version before either writes, so the database guard decides.
    await using(var first=new PortalDb(options))
    await using(var second=new PortalDb(options)){
        await first.Cases.FindAsync("student");
        await second.Cases.FindAsync("student");
        var version=item.Version;
        Check(Status(await Reviews.Decide("student",new(version,"approved","physical","Demo review"),Actor("one"),first))==200 &&
            Status(await Reviews.Decide("student",new(version,"changes","physical","Conflicting review"),Actor("two"),second))==409,
            "database rejects a conflicting decision made on a stale read");
    }
    await db.Entry(item).ReloadAsync();
    await db.Entry(member).ReloadAsync();
    Check(item.State=="approved" && await db.History.CountAsync(h=>h.Action=="changes")==1,"conflicting decision leaves no trace");
    Check(member.Number==number && member.Token!=token && Status(await Reviews.Verify(token,db))==404,"permanent number and replaced QR");
    await Reviews.Decide(item.Id,Decide("alumni"),officer,db);
    Check(member.Alumni && member.Number==number,"officer-confirmed graduation");
    // Programme rules: hosted forms carry no provider link; external links must be HTTPS.
    var hosted=new Rules(Title:"Closing check",Type:"training",Provider:"Demo provider",Source:"association",Level:"any",
        Route:"hosted",Audience:"public",Ward:"",Gender:"",Description:"Demo",Benefit:"Demo",Criteria:"Demo",Selection:"first",
        Repeat:"allow",Months:0,Intake:10,Places:1,Value:0,Closes:Kano.Today.AddDays(30),Questions:[],Destination:null);
    var external=hosted with{Route="external",Destination="https://example.org/apply"};
    Check(!Opportunities.Invalid(hosted) && !Opportunities.Invalid(external),"valid hosted and external rules");
    Check(Opportunities.Invalid(hosted with{Destination="https://example.org/apply"}),"hosted form rejects a provider link");
    Check(Opportunities.Invalid(external with{Destination="http://example.org/apply"}) &&
        Opportunities.Invalid(external with{Destination="javascript:alert(1)"}),"external link must be HTTPS");
    // T09: a programme closes at the end of its closing day in Kano, 23:00 UTC.
    db.Programmes.Add(new(){Id="closing-check",State="published",
        Definition=JsonSerializer.Serialize(hosted with{Closes=new DateOnly(2027,1,10)})});
    db.Users.AddRange(new[]{"+2348011110001","+2348011110002","+2348011110003"}
        .Select(phone=>new Account{Id="t09-"+phone,UserName=phone,PhoneNumber=phone}));
    await db.SaveChangesAsync();
    async Task<IResult> ApplyAt(string utc,string phone)
    {
        Kano.Clock=new TestClock(DateTimeOffset.Parse(utc));
        var user=new ClaimsPrincipal(new ClaimsIdentity([new Claim(ClaimTypes.NameIdentifier,"t09-"+phone),
            new Claim(ClaimTypes.Name,phone)],"demo"));
        await using var request=new PortalDb(options);
        var result=await Opportunities.Apply("closing-check",new(new("Demo Applicant","Demo School","secondary","A","Female"),
            [],false,null,false),user,request);
        if(Status(result)==200)await request.SaveChangesAsync();
        return result;
    }
    static string Body(IResult r)=>JsonSerializer.Serialize(((IValueHttpResult)r).Value);
    try{
        var before=await ApplyAt("2027-01-10T22:59:59Z","+2348011110001");
        var at=await ApplyAt("2027-01-10T23:00:00Z","+2348011110002");
        var after=await ApplyAt("2027-01-10T23:00:01Z","+2348011110003");
        Check(Status(before)==200 && Status(at)==409 && Body(at).Contains("closed") && Status(after)==409,
            "applications close at Kano midnight on the closing day");
        var replay=await ApplyAt("2027-01-10T23:00:01Z","+2348011110001");
        Check(Status(replay)==200 && Body(replay)==Body(before),"receipt still returned after closing");
    }finally{Kano.Clock=TimeProvider.System;}
    await HttpChecks.Run(server.ConnectionString);
}
finally
{
    await db.Database.EnsureDeletedAsync();
}

class TestClock(DateTimeOffset now):TimeProvider
{
    public override DateTimeOffset GetUtcNow()=>now;
}
