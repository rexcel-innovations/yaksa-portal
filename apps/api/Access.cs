using System.Security.Claims;
using Microsoft.EntityFrameworkCore;

class Mandate
{
    public Guid Id {get;set;}=Guid.NewGuid();
    public string AccountId {get;set;}="";
    public string Kind {get;set;}="";
    public string Title {get;set;}="";
    public string? ProgrammeId {get;set;}
    public string Authority {get;set;}="";
    public DateTime Starts {get;set;}
    public DateTime Ends {get;set;}
    public DateTime? Revoked {get;set;}
    public string? RemovalRef {get;set;}
}
record AuditRecord(Guid Id,string Actor,string Action,string Target,string Outcome,DateTime At,string RequestId);
partial class PortalDb
{
    internal string RequestKey {get;set;}=Guid.NewGuid().ToString("N");
    public DbSet<Mandate> Mandates=>Set<Mandate>();
    public DbSet<AuditRecord> AuditRecords=>Set<AuditRecord>();
    static void ConfigureAccess(ModelBuilder b)
    {
        b.Entity<Mandate>().HasIndex(x=>new{x.AccountId,x.Kind,x.Ends});
        b.Entity<Mandate>().HasOne<Account>().WithMany().HasForeignKey(x=>x.AccountId).OnDelete(DeleteBehavior.Restrict);
        b.Entity<Mandate>().Property(x=>x.Revoked).IsConcurrencyToken();
        b.Entity<AuditRecord>().HasIndex(x=>x.At);
    }
    public IQueryable<Mandate> CurrentGrants(DateTime at)=>Mandates.Where(x=>x.Kind=="grant"&&x.Revoked==null&&x.Starts<=at&&at<x.Ends);
}

record AccessChange(string Kind,string Reference,string? Phone=null,string? Title=null,
    DateTimeOffset? Starts=null,DateTimeOffset? Ends=null,string? ProgrammeId=null,Guid? Id=null);

static class Access
{
    internal const string Admin="AccessAdministrator",Reviewer="AssignedReviewer";
    static readonly SemaphoreSlim Gate=new(1);
    static readonly string[] Roles=Opportunities.Staff.Values.Append(Reviewer).Distinct().Order().ToArray();
    static string Actor(ClaimsPrincipal user)=>user.FindFirstValue(ClaimTypes.NameIdentifier)??"anonymous";
    public static string[] Scopes(ClaimsPrincipal user)=>user.FindAll("yaksa:programme").Select(c=>c.Value).ToArray();
    public static void Record(PortalDb db,string actor,string action,string target,string outcome="success")=>
        db.AuditRecords.Add(new(Guid.NewGuid(),actor,action,target,outcome,DateTime.UtcNow,db.RequestKey));

    public static async Task Bootstrap(WebApplication app)
    {
        using var scope=app.Services.CreateScope();
        var db=scope.ServiceProvider.GetRequiredService<PortalDb>();
        var now=DateTime.UtcNow;
        if(app.Environment.IsDevelopment()&&!string.IsNullOrEmpty(app.Configuration["Demo:OfficerPassword"])){
            foreach(var (phone,role) in Opportunities.Staff){
                var id=await db.Users.Where(x=>x.UserName==phone).Select(x=>x.Id).SingleAsync();
                if(await db.Mandates.AnyAsync(x=>x.AccountId==id&&x.Kind=="grant"))continue;
                db.Add(new Mandate{AccountId=id,Kind="grant",Title=role,Starts=now,Ends=now.AddYears(1),Authority="Development bootstrap"});
                Record(db,"bootstrap","grant."+role,id);
            }
        }else if(app.Configuration["Access:BootstrapAccountId"] is {Length:>0} key&&
            !await db.Mandates.AnyAsync(x=>x.Kind=="grant"&&x.Title==Admin)){
            var authority=app.Configuration["Access:BootstrapReference"];
            var end=app.Configuration.GetValue<DateTimeOffset?>("Access:BootstrapUntil");
            if(string.IsNullOrWhiteSpace(authority)||end==null||end<=now||!await db.Users.AnyAsync(x=>x.Id==key))
                throw new InvalidOperationException("Check the access bootstrap account, expiry and authority reference.");
            db.Add(new Mandate{AccountId=key,Kind="grant",Title=Admin,Starts=now,Ends=end.Value.UtcDateTime,Authority=authority});
            Record(db,"bootstrap","grant."+Admin,key);
        }
        await db.SaveChangesAsync();
    }

    // Identity authenticates the account. Only current grants confer officer permissions.
    public static async Task Authorize(HttpContext ctx,RequestDelegate next)
    {
        if(!ctx.Request.Path.StartsWithSegments("/api/v1/member")){await next(ctx);return;}
        var db=ctx.RequestServices.GetRequiredService<PortalDb>();
        db.RequestKey=ctx.TraceIdentifier;
        var actor=Actor(ctx.User);
        if(ctx.User.Identity?.IsAuthenticated==true){
            var grants=await db.CurrentGrants(DateTime.UtcNow).AsNoTracking().Where(x=>x.AccountId==actor).ToArrayAsync();
            var identity=new ClaimsIdentity(ctx.User.Claims.Where(c=>c.Type!=ClaimTypes.Role&&c.Type!="yaksa:programme"),
                ctx.User.Identity.AuthenticationType,ClaimTypes.Name,ClaimTypes.Role);
            foreach(var grant in grants){
                identity.AddClaim(new(ClaimTypes.Role,grant.Title));
                if(grant.Title==Reviewer&&grant.ProgrammeId!=null)identity.AddClaim(new("yaksa:programme",grant.ProgrammeId));
            }
            ctx.User=new ClaimsPrincipal(identity);
        }
        await next(ctx);
        var code=ctx.Response.StatusCode;
        if(code is 400 or 401 or 403 or 404 or 409){
            // Never flush tracked mutations left by a rejected command.
            db.ChangeTracker.Clear();
            var template=(ctx.GetEndpoint() as RouteEndpoint)?.RoutePattern.RawText??"unknown";
            var target=ctx.Request.RouteValues["id"]?.ToString();
            Record(db,actor,ctx.Request.Method+" "+template,Guid.TryParse(target,out var id)?id.ToString():"request",code.ToString());
            await db.SaveChangesAsync();
        }
    }
    public static void Map(RouteGroupBuilder api)
    {
        var group=api.MapGroup("/access").RequireAuthorization(p=>p.RequireRole(Admin));
        group.MapGet("",async (PortalDb db,ClaimsPrincipal user)=>{
            var rows=await (from m in db.Mandates.AsNoTracking() join u in db.Users on m.AccountId equals u.Id
                orderby m.Starts descending select new{m.Id,m.Kind,m.Title,m.Starts,m.Ends,m.Revoked,m.Authority,m.RemovalRef,
                    m.AccountId,m.ProgrammeId,u.PhoneNumber}).ToArrayAsync();
            var programmes=await db.Programmes.Where(p=>p.State=="published").AsNoTracking().ToListAsync();
            return Results.Ok(new{me=Actor(user),roles=Roles,rows,now=DateTime.UtcNow,
                programmes=programmes.Where(p=>p.Read().Route=="hosted").Select(p=>new{p.Id,p.Read().Title})});
        });
        group.MapGet("/audit",async (PortalDb db,int? page,string? query)=>{
            var rows=db.AuditRecords.AsNoTracking();
            if(!string.IsNullOrWhiteSpace(query)){
                var q=query.Trim().ToLowerInvariant();
                rows=rows.Where(a=>a.Actor.ToLower().Contains(q)||a.Target.ToLower().Contains(q)||
                    a.Action.ToLower().Contains(q)||a.Outcome.ToLower().Contains(q)||a.RequestId.ToLower().Contains(q));
            }
            var offset=Math.Clamp(page??0,0,1000000)*50;
            return Results.Ok(new{total=await rows.CountAsync(),items=await rows.OrderByDescending(a=>a.At)
                .ThenByDescending(a=>a.Id).Skip(offset).Take(50).ToArrayAsync()});
        });
        group.MapPost("",Change);
    }
    static async Task<IResult> Change(AccessChange cmd,PortalDb db,ClaimsPrincipal user)
    {
        var actor=Actor(user);
        if(string.IsNullOrWhiteSpace(cmd.Reference)||cmd.Reference.Length>160)return Results.BadRequest(new{error="reference"});
        var relational=db.Database.IsRelational();
        if(!relational)await Gate.WaitAsync();
        try{
            await using var tx=relational?await db.Database.BeginTransactionAsync():null;
            if(relational)await db.Database.ExecuteSqlRawAsync("SELECT pg_advisory_xact_lock(71651053)");
            var now=DateTime.UtcNow;
            if(!await db.CurrentGrants(now).AnyAsync(g=>g.AccountId==actor&&g.Title==Admin))return Results.Forbid();
            Mandate row;
            if(cmd.Kind=="revoke"&&cmd.Id!=null){
                var prior=await db.Mandates.FindAsync(cmd.Id.Value);
                if(prior==null||prior.Revoked!=null||prior.Ends<=now)return Results.Conflict(new{error="stale"});
                if(prior.AccountId==actor)return Results.Forbid();
                row=prior;row.Revoked=now;row.RemovalRef=cmd.Reference.Trim();
            }else if(cmd.Kind is "grant" or "appointment"){
                var phone=Accounts.Phone(cmd.Phone);
                if(phone==null||string.IsNullOrWhiteSpace(cmd.Title)||cmd.Title.Length>80)return Results.BadRequest(new{error="fields"});
                var id=await db.Users.Where(x=>x.UserName==phone).Select(x=>x.Id).SingleOrDefaultAsync();
                if(id==null)return Results.NotFound(new{error="account"});
                if(id==actor)return Results.Forbid();
                var start=cmd.Starts?.UtcDateTime??now;
                if(cmd.Ends==null||cmd.Ends<=now||cmd.Ends<=start)return Results.BadRequest(new{error="tenure"});
                var end=cmd.Ends.Value.UtcDateTime;
                var overlap=db.Mandates.Where(x=>x.AccountId==id&&x.Revoked==null&&x.Kind==cmd.Kind&&x.Starts<end&&x.Ends>start);
                if(cmd.Kind=="grant"){
                    if(!Roles.Contains(cmd.Title))return Results.BadRequest(new{error="role"});
                    if(cmd.Title==Reviewer){
                        var p=await db.Programmes.SingleOrDefaultAsync(p=>p.Id==cmd.ProgrammeId&&p.State=="published");
                        if(p==null||p.Read().Route!="hosted"||p.Owner==id)return Results.BadRequest(new{error="scope"});
                        overlap=overlap.Where(x=>x.Title!=Reviewer||x.ProgrammeId==cmd.ProgrammeId);
                    }else if(cmd.ProgrammeId!=null)return Results.BadRequest(new{error="scope"});
                }else overlap=overlap.Where(x=>x.Title==cmd.Title.Trim());
                if(await overlap.AnyAsync())return Results.Conflict(new{error="overlap"});
                row=new(){AccountId=id,Kind=cmd.Kind,Title=cmd.Title.Trim(),Starts=start,Ends=end,
                    Authority=cmd.Reference.Trim(),ProgrammeId=cmd.Kind=="grant"?cmd.ProgrammeId:null};
                db.Add(row);
            }else return Results.BadRequest(new{error="fields"});
            Record(db,actor,cmd.Kind+"."+row.Kind+(row.Kind=="grant"?"."+row.Title:""),row.AccountId+"/"+row.Id);
            await db.SaveChangesAsync();
            if(tx!=null)await tx.CommitAsync();
            return Results.Ok(new{row.Id});
        }finally{if(!relational)Gate.Release();}
    }
}
