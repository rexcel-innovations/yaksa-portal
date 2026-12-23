using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Primitives;
using System.Text.Json;
using System.Text;

static class HttpChecks
{
    public static async Task Run(string connection)
    {
        Environment.SetEnvironmentVariable("DOTNET_HOSTBUILDER__RELOADCONFIGONCHANGE","false");
        var builder=WebApplication.CreateBuilder(new WebApplicationOptions{EnvironmentName="Development"});
        builder.Logging.ClearProviders();
        builder.Configuration["Demo:OfficerPassword"]=Guid.NewGuid().ToString("N");
        builder.Services.AddDataProtection().UseEphemeralDataProtectionProvider();
        builder.Services.AddDbContext<PortalDb>(o=>o.UseNpgsql(connection));
        builder.Services.AddAccounts();
        await using var app=builder.Build();
        await Seeder.RunAsync(app.Services);
        app.UseRouting();
        app.UsePortal();
        app.UseEndpoints(_=>{});
        var pipeline=((IApplicationBuilder)app).Build();
        var cookies=new Dictionary<string,string>();
        async Task<JsonElement> Call(string path,int expected,object? body=null,bool csrf=true)
        {
            var token=body!=null && csrf?(await Call("csrf",200)).GetProperty("token").GetString():null;
            await using var scope=app.Services.CreateAsyncScope();
            var context=new DefaultHttpContext{RequestServices=scope.ServiceProvider};
            context.Request.Scheme="https";
            context.Request.Host=new HostString("localhost");
            context.Request.Path="/api/v1/member/"+path;
            context.Request.Method=body==null?"GET":"POST";
            context.Request.Headers.Cookie=string.Join("; ",cookies.Select(c=>c.Key+"="+c.Value));
            if(body!=null){
                if(token!=null)context.Request.Headers["X-Yaksa-CSRF"]=token;
                context.Request.ContentType="application/json";
                context.Request.Body=new MemoryStream(JsonSerializer.SerializeToUtf8Bytes(body));
                context.Request.ContentLength=context.Request.Body.Length;
                context.Features.Set<Microsoft.AspNetCore.Http.Features.IHttpRequestBodyDetectionFeature>(new Body());
            }
            context.Response.Body=new MemoryStream();
            scope.ServiceProvider.GetRequiredService<IHttpContextAccessor>().HttpContext=context;
            await pipeline(context);
            if(expected!=context.Response.StatusCode)throw new Exception(path+" expected "+expected+" got "+context.Response.StatusCode);
            foreach(var header in context.Response.Headers.SetCookie){
                var pair=header!.Split(';')[0].Split('=',2);
                cookies[pair[0]]=pair[1];
            }
            var raw=Encoding.UTF8.GetString(((MemoryStream)context.Response.Body).ToArray());
            if(path!="csrf")Console.WriteLine("OK HTTP "+path+" "+expected);
            return JsonDocument.Parse(raw.Length==0?"{}":raw).RootElement;
        }
        var password=Guid.NewGuid().ToString("N");
        var signup=new{login="08012223333",email="student@example.test",password};
        await Call("register",400,signup,false);
        var code=(await Call("register",200,signup)).GetProperty("code").GetString();
        var session=await Call("session",200);
        if(!session.GetProperty("signedIn").GetBoolean())throw new Exception("session");
        await Call("cases",403);
        await Call("notices",403);
        await Call("logout",200,new{});
        await Call("cases",401);
        await Call("login",200,new{login=signup.email,password});
        await Call("logout",200,new{});
        var reset=new{signup.login,code,password=Guid.NewGuid().ToString("N")};
        await Call("recover",200,reset);
        await Call("recover",400,reset);
        await Call("login",400,signup);
        await Call("login",200,new{login="+2348012223333",reset.password});
        await Call("logout",200,new{});
        await Call("login",200,new{login="08000000001",password=builder.Configuration["Demo:OfficerPassword"]});
        await Call("cases",200);
        // A legacy Identity role must not revive a revoked grant, even after seeding again.
        var officerCookies=cookies;
        cookies=new Dictionary<string,string>();
        await Call("login",200,new{login="08000000015",password=builder.Configuration["Demo:OfficerPassword"]});
        var registry=await Call("access",200);
        var grant=registry.GetProperty("rows").EnumerateArray().Single(x=>x.GetProperty("phoneNumber").GetString()=="+2348000000001");
        await Call("access",200,new{kind="revoke",id=grant.GetProperty("id").GetGuid(),reference="Demo handover"});
        cookies=officerCookies;
        await Call("cases",403);
        async Task<string> Counts()
        {
            await using var scope=app.Services.CreateAsyncScope();
            var db=scope.ServiceProvider.GetRequiredService<PortalDb>();
            return string.Join("/",await db.Programmes.CountAsync(),await db.Users.CountAsync(),await db.Mandates.CountAsync(),
                await db.Cases.CountAsync(),await db.Members.CountAsync(),await db.Reviews.CountAsync(),await db.AuditRecords.CountAsync(),
                await db.Publications.CountAsync());
        }
        var before=await Counts();
        await Seeder.RunAsync(app.Services);
        if(await Counts()!=before)throw new Exception("Seeding again must add nothing");
        Console.WriteLine("OK seeding again adds nothing");
        await Call("cases",403);
        await Call("admin",403);
        if(!(await Call("session",200)).GetProperty("signedIn").GetBoolean())throw new Exception("Personal access should survive revocation");
        // Demo fixture: students sign in with the demo password in their seeded states.
        var demo=builder.Configuration["Demo:OfficerPassword"];
        async Task<JsonElement> SignIn(string login)
        {
            cookies=new Dictionary<string,string>();
            await Call("login",200,new{login,password=demo});
            return await Call("session",200);
        }
        var returned=(await SignIn("08000000021")).GetProperty("application");
        if(returned.GetProperty("state").GetString()!="changes"||returned.GetProperty("reason").GetString() is not {Length:>0})
            throw new Exception("Seeded returned case");
        var active=await SignIn("08000000022");
        if(active.GetProperty("card").GetProperty("alumni").GetBoolean())throw new Exception("Seeded active member");
        await Call("notices",200);
        var alumnus=await SignIn("08000000023");
        if(!alumnus.GetProperty("card").GetProperty("alumni").GetBoolean())throw new Exception("Seeded alumnus");
        await Call("notices",403);
        var waiting=await SignIn("08000000024");
        if(waiting.GetProperty("application").GetProperty("state").GetString()!="submitted"||waiting.GetProperty("card").ValueKind!=JsonValueKind.Null)
            throw new Exception("Seeded applicant awaiting review");
        await Call("register",400,new{login="08000000021",password=Guid.NewGuid().ToString("N")});
        await using(var scope=app.Services.CreateAsyncScope()){
            var db=scope.ServiceProvider.GetRequiredService<PortalDb>();
            if((await db.Cases.ToListAsync()).Any(c=>c.Read().Validate()!=null))throw new Exception("Seeded profile fails validation");
            var query=new QueryCollection(new Dictionary<string,StringValues>{["status"]="all"});
            var listed=JsonSerializer.Serialize(((IValueHttpResult)await Discovery.List(db,query)).Value);
            if(listed.Contains("demo-draft")||listed.Contains("demo-withdrawn")||!listed.Contains("past-grant"))
                throw new Exception("Public listing must exclude draft and withdrawn programmes");
        }
        var demoEvent=(await Call("publications",200)).EnumerateArray().SingleOrDefault(x=>x.GetProperty("id").GetString()=="demo-event");
        if(demoEvent.ValueKind!=JsonValueKind.Object||demoEvent.GetProperty("date").GetString() is not {Length:10})
            throw new Exception("Seeded event must be public with a date");
        Console.WriteLine("OK demo fixture: returned case, member, alumnus, valid profiles, case awaiting review, no draft or withdrawn listing, dated event");
    }
    class Body:Microsoft.AspNetCore.Http.Features.IHttpRequestBodyDetectionFeature{public bool CanHaveBody=>true;}
}
