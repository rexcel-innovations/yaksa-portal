using System.Security.Claims;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;

record Copy(string Title,string Body,string TitleHa,string BodyHa,DateOnly? Date=null,string? Venue=null,string? Source=null);
record Edit(string Action,string? Id=null,Guid? Version=null,string? Kind=null,Copy? Draft=null,bool Verified=false);
class Publication
{
    public string Id {get;set;}=Guid.NewGuid().ToString("N");
    public string Kind {get;set;}="";
    public string Draft {get;set;}="";
    public string? Live {get;set;}
    public DateTime Updated {get;set;}
    public DateTime? Published {get;set;}
    public Guid Version {get;set;}
}
record EditorialLog(Guid Id,string PublicationId,string Actor,string Action,DateTime At,Guid Version);
partial class PortalDb
{
    public DbSet<Publication> Publications=>Set<Publication>();
    public DbSet<EditorialLog> EditorialLogs=>Set<EditorialLog>();
}
static class Editorial
{
    static readonly string[] kinds=["about","academy","news","event","executive","trustee","governance","notice","contact"];
    public static void Map(RouteGroupBuilder api)
    {
        api.MapGet("/publications", (PortalDb db)=>Feed(db,false));
        api.MapGet("/notices",async (PortalDb db,ClaimsPrincipal user)=>{
            var id=user.FindFirstValue(ClaimTypes.NameIdentifier);
            if(!await db.Members.AnyAsync(m=>m.AccountId==id&&!m.Alumni))return Results.Forbid();
            return await Feed(db,true);
        }).RequireAuthorization();
        var editor=api.MapGroup("/content").RequireAuthorization(p=>p.RequireRole("Editor"));
        editor.MapGet("",async (PortalDb db)=>{
            var rows=await db.Publications.AsNoTracking().OrderByDescending(x=>x.Updated).ToListAsync();
            var history=await db.EditorialLogs.OrderByDescending(x=>x.At).ToListAsync();
            return Results.Ok(rows.Select(x=>new{x.Id,x.Kind,x.Version,x.Updated,x.Published,
                draft=JsonSerializer.Deserialize<Copy>(x.Draft),live=x.Live==null?null:JsonSerializer.Deserialize<Copy>(x.Live),
                state=x.Live==null?(history.FirstOrDefault(a=>a.PublicationId==x.Id)?.Action=="withdraw"?"withdrawn":"draft"):
                    x.Live==x.Draft?"published":"revised",
                history=history.Where(a=>a.PublicationId==x.Id).Take(10)}));
        });
        editor.MapPost("",Change);
    }
    static async Task<IResult> Feed(PortalDb db,bool members)
    {
        var rows=await db.Publications.AsNoTracking().Where(x=>x.Live!=null&&(x.Kind=="notice")==members)
            .OrderByDescending(x=>x.Published).Select(x=>new{x.Id,x.Kind,x.Live,x.Published}).ToArrayAsync();
        return Results.Ok(rows.Select(x=>{
            var c=JsonSerializer.Deserialize<Copy>(x.Live!)!;
            return new{x.Id,x.Kind,x.Published,c.Title,c.TitleHa,c.Body,c.BodyHa,c.Date,c.Venue};
        }));
    }
    static bool Missing(string? value)=>string.IsNullOrWhiteSpace(value);
    static readonly SemaphoreSlim DemoGate=new(1);
    static async Task<IResult> Change(Edit input,PortalDb db,ClaimsPrincipal user)
    {
        if(db.Database.IsRelational())return await Save(input,db,user);
        await DemoGate.WaitAsync();
        try{return await Save(input,db,user);}
        finally{DemoGate.Release();}
    }
    static async Task<IResult> Save(Edit input,PortalDb db,ClaimsPrincipal user)
    {
        var row=input.Id==null?null:await db.Publications.FindAsync(input.Id);
        if(row?.Version!=input.Version||input.Id!=null&&row==null)return Results.Conflict(new{error="stale"});
        if(input.Action=="save"&&input.Draft is {} c&&kinds.Contains(input.Kind)){
            if(Missing(c.Title)||c.Title.Length>140||c.TitleHa?.Length>140||c.Body?.Length>4000||
               c.BodyHa?.Length>4000||c.Venue?.Length>160||c.Source?.Length>300||
               row!=null&&row.Kind!=input.Kind)return Results.BadRequest(new{error="fields"});
            if(row==null){
                row=new(){Kind=input.Kind!};
                if(row.Kind is "about" or "academy" or "contact"){
                    row.Id=row.Kind;
                    if(await db.Publications.AnyAsync(x=>x.Id==row.Id))return Results.Conflict(new{error="stale"});
                }
                db.Add(row);
            }
            row.Draft=JsonSerializer.Serialize(c with{Date=row.Kind=="event"?c.Date:null,Venue=row.Kind=="event"?c.Venue:null});
        }else if(input.Action=="publish"&&row!=null){
            var draft=JsonSerializer.Deserialize<Copy>(row.Draft)!;
            if(!input.Verified||Missing(draft.TitleHa)||Missing(draft.Body)||Missing(draft.BodyHa)||Missing(draft.Source)||
               row.Kind=="event"&&(draft.Date==null||draft.Date<Student.Today||Missing(draft.Venue)))
                return Results.BadRequest(new{error="verification"});
            row.Live=row.Draft;
            row.Published=DateTime.UtcNow;
        }else if(input.Action=="withdraw"&&row?.Live!=null){
            row.Live=null;row.Published=null;
        }else return Results.BadRequest(new{error="fields"});
        row.Version=Guid.NewGuid();row.Updated=DateTime.UtcNow;
        Access.Record(db,user.FindFirstValue(ClaimTypes.NameIdentifier)!,"content."+input.Action,row.Id);
        db.EditorialLogs.Add(new(Guid.NewGuid(),row.Id,user.FindFirstValue(ClaimTypes.NameIdentifier)!,input.Action,row.Updated,row.Version));
        try{await db.SaveChangesAsync();}
        catch(DbUpdateConcurrencyException){return Results.Conflict(new{error="stale"});}
        catch(DbUpdateException ex)when(ex.InnerException is Npgsql.PostgresException{SqlState:"23505"}){return Results.Conflict(new{error="stale"});}
        return Results.Ok(new{row.Id,row.Version});
    }
}
