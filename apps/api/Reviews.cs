using Microsoft.EntityFrameworkCore;
using System.Security.Claims;
using System.Text.Json;

record Submission(Student Profile, Guid? Version);
record Decision(Guid Version, string Action, string? Method, string? Reason);
static class Reviews
{
    static string Id(ClaimsPrincipal user) => user.FindFirstValue(ClaimTypes.NameIdentifier)!;
    static IResult Stale()=>Results.Conflict(new{error="stale"});
    static readonly SemaphoreSlim DemoGate=new(1);
    public static void Map(RouteGroupBuilder api)
    {
        api.MapGet("/session",Session);
        api.MapGet("/verify/{token:guid}",Verify);
        api.MapPost("/application",Submit).RequireAuthorization();
        Editorial.Map(api);
        var staff=api.MapGroup("/cases").RequireAuthorization(p=>p.RequireRole(Accounts.Officer));
        staff.MapGet("",Queue);
        staff.MapGet("/{id}",Inspect);
        staff.MapPost("/{id}",Decide);
    }
    static async Task<IResult> Session(ClaimsPrincipal user,PortalDb db)
    {
        if(user.Identity?.IsAuthenticated!=true) return Results.Ok(new{signedIn=false});
        var id=Id(user);
        var account=await db.Users.SingleAsync(u=>u.Id==id);
        var item=await db.Cases.FindAsync(id);
        var member=await db.Members.SingleOrDefaultAsync(m=>m.AccountId==id);
        var approved=member==null?null:JsonSerializer.Deserialize<Student>(member.ApprovedProfile);
        return Results.Ok(new{signedIn=true,role=Opportunities.Role(user),account.PhoneNumber,account.Email,officer=user.IsInRole(Accounts.Officer),
            application=item==null?null:new{item.State,item.Version,item.Reason,profile=item.Read()},
            card=member==null?null:new{member.Number,member.Issued,member.Token,member.Alumni,
                member.ReviewDue,approved!.Name,approved.School,approved.Photo}});
    }
    public static async Task<IResult> Verify(Guid token,PortalDb db)
    {
        var m=await db.Members.SingleOrDefaultAsync(x=>x.Token==token);
        return m==null?Results.NotFound():Results.Ok(new{suffix=m.Number[^4..],active=!m.Alumni});
    }
    public static async Task<IResult> Submit(Submission request,ClaimsPrincipal user,PortalDb db)
    {
        if(request.Profile==null) return Results.BadRequest(new{error="fields"});
        var error=request.Profile.Validate();
        if(error!=null) return Results.BadRequest(new{error});
        var id=Id(user);
        var item=await db.Cases.FindAsync(id);
        if(item?.Version!=request.Version || item?.State is "submitted" or "declined" or "alumni") return Stale();
        if(item==null){
            item=new(){Id=id};
            db.Cases.Add(item);
        }
        var profile=request.Profile;
        if(profile.Birth.AddYears(18)<=Student.Today) profile=profile with{Guardian=null,GuardianPhone=null,Consent=false};
        item.Profile=JsonSerializer.Serialize(profile);
        return await Save(db,item,id,"submitted",null,null);
    }
    static async Task<IResult> Queue(PortalDb db)
    {
        var rows=await (from c in db.Cases.AsNoTracking()
                        join u in db.Users on c.Id equals u.Id
                        orderby c.State=="submitted" descending,c.Updated descending
                        select new{c.Id,c.State,c.Updated,u.PhoneNumber}).ToArrayAsync();
        return Results.Ok(rows);
    }
    static async Task<IResult> Inspect(string id,PortalDb db)
    {
        var item=await db.Cases.FindAsync(id);
        if(item==null)return Results.NotFound();
        var account=await db.Users.SingleAsync(u=>u.Id==id);
        var m=await db.Members.SingleOrDefaultAsync(x=>x.AccountId==id);
        var history=await db.History.Where(h=>h.CaseId==id).OrderByDescending(h=>h.At).ToArrayAsync();
        return Results.Ok(new{item.Id,item.State,item.Version,profile=item.Read(),history,number=m?.Number,
            account.PhoneNumber,account.Email});
    }
    public static async Task<IResult> Decide(string id,Decision request,ClaimsPrincipal user,PortalDb db)
    {
        // The development store has no transaction support. PostgreSQL uses a
        // conditional version update and an atomic SaveChanges transaction.
        var demo=!db.Database.IsRelational();
        if(demo)await DemoGate.WaitAsync();
        try{
            var actor=Id(user);
            if(actor==id)return Results.Forbid();
            var item=await db.Cases.SingleOrDefaultAsync(c=>c.Id==id);
            if(item==null)return Results.NotFound();
            if(item.Version!=request.Version)return Stale();
            var action=request.Action;
            if(action is not ("approved" or "changes" or "declined" or "alumni") ||
               request.Reason?.Length>500 || action!="approved" && string.IsNullOrWhiteSpace(request.Reason))
                return Results.BadRequest(new{error="reason"});
            if(request.Method is not ("physical" or "document" or "attestation" or "hybrid"))
                return Results.BadRequest(new{error="method"});
            var m=await db.Members.SingleOrDefaultAsync(x=>x.AccountId==id);
            if(action=="alumni"){
                if(m==null || m.Alumni || item.State!="approved")return Stale();
                m.Alumni=true;
            }else{
                if(item.State!="submitted")return Stale();
                var student=item.Read();
                if(request.Method=="document" && string.IsNullOrEmpty(student.Evidence))
                    return Results.BadRequest(new{error="method"});
                if(action=="approved"){
                    if(m==null){
                        m=new(){AccountId=id,Issued=DateTime.UtcNow};
                        db.Members.Add(m);
                    }
                    m.ApprovedProfile=JsonSerializer.Serialize(student with{Evidence=null});
                    m.ReviewDue=Student.Today.AddYears(1);
                    m.Token=Guid.NewGuid();
                }
                if(m!=null && action=="declined")action="changes";
            }
            return await Save(db,item,actor,action,request.Method,request.Reason);
        }finally{if(demo)DemoGate.Release();}
    }
    static async Task<IResult> Save(PortalDb db,MembershipCase item,string actor,string action,string? method,string? reason)
    {
        item.State=action;
        item.Reason=reason?.Trim();
        item.Version=Guid.NewGuid();
        item.Updated=DateTime.UtcNow;
        Access.Record(db,actor,"membership."+action,item.Id);
        db.History.Add(new(Guid.NewGuid(),item.Id,actor,action,method,item.Reason,item.Updated));
        try{await db.SaveChangesAsync();}
        catch(DbUpdateConcurrencyException){return Stale();}
        catch(DbUpdateException ex) when(ex.InnerException is Npgsql.PostgresException{SqlState:"23505"}){return Stale();}
        return Results.Ok(new{state=action});
    }
}
