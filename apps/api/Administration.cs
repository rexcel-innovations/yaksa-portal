using Microsoft.EntityFrameworkCore;
using System.Security.Claims;
using System.Text.Json;
using static Api;

static partial class Opportunities
{
    record Work(string Action,string View,int Count,string? Title=null,string? Programme=null,DateTime? Due=null,string? Stage=null);
    record EventSummary(string Area,string Action,DateTime At);

    static async Task<IResult> Administration(ClaimsPrincipal user,PortalDb db,HttpResponse response)
    {
        response.Headers.CacheControl="private, no-store";
        var role=Role(user);
        if(role=="")return Results.Forbid();
        var id=UserId(user);
        var now=DateTime.UtcNow;
        var tasks=new List<Work>();
        var scopes=Access.Scopes(user);
        var scoped=role==Roles.Reviewer;
        var published=await db.Programmes.AsNoTracking().Where(p=>p.State=="published"&&(!scoped||scopes.Contains(p.Id))).ToListAsync();
        var counts=await db.Entries.Where(e=>!scoped||scopes.Contains(e.ProgrammeId)).GroupBy(e=>e.ProgrammeId).Select(g=>new{g.Key,N=g.Count()}).ToDictionaryAsync(x=>x.Key,x=>x.N);
        var open=published.Count(p=>{
            var r=p.Read();
            return !p.Paused&&!(r.Opens>Student.Today)&&r.Closes>=Student.Today&&counts.GetValueOrDefault(p.Id)<r.Intake;
        });
        if(role==Roles.Officer){
            var waiting=await db.Cases.CountAsync(c=>c.State=="submitted"&&c.Id!=id);
            if(waiting>0)tasks.Add(new("membership","membership",waiting));
        }
        if(role==Roles.Editor){
            var drafts=await db.Publications.CountAsync(x=>x.Live!=x.Draft&&
                db.EditorialLogs.Any(a=>a.PublicationId==x.Id&&a.Version==x.Version&&a.Action=="save"));
            if(drafts>0)tasks.Add(new("content","content",drafts));
        }
        var stage=role switch{Roles.Reviewer=>"screened",Roles.Officer=>"submitted",Roles.AcademicDirector=>"screened",Roles.Committee=>"assessed",_=>null};
        if(stage!=null){
            var entries=await db.Entries.Where(e=>e.UserId!=id&&(role!=Roles.Reviewer||scopes.Contains(e.ProgrammeId))).Select(e=>new{e.Id,e.State,e.ProgrammeId}).ToListAsync();
            var pending=role==Roles.Officer?await db.Awards.Where(a=>a.State=="pending").Select(a=>a.Id).ToListAsync():new List<Guid>();
            var batches=role==Roles.Committee?await db.Reviews.Where(x=>x.Kind=="shortlist"&&x.Stage=="president").Select(x=>x.Subject).ToListAsync():new List<string>();
            foreach(var p in published){
                var group=entries.Where(e=>e.ProgrammeId==p.Id).ToArray();
                var r=p.Read();
                var n=group.Count(e=>e.State==stage);
                if(n>0)tasks.Add(new(stage,"review",n,r.Title,p.Id,Stage:stage));
                var delivery=group.Count(e=>pending.Contains(e.Id));
                if(delivery>0)tasks.Add(new("delivery","awards",delivery,r.Title,p.Id,Stage:"pending"));
                if(role==Roles.Committee&&!p.Paused&&!batches.Contains(p.Id)&&(r.Closes<Student.Today||group.Length>=r.Intake)&&
                    group.All(e=>e.State is not ("submitted" or "screened" or "assessed"))&&
                    group.Any(e=>e.State is "shortlisted" or "waitlisted")&&group.Count(e=>e.State=="selected")<r.Places)
                    tasks.Add(new("batch","governance",1,r.Title,p.Id));
            }
        }
        var reviews=await db.Reviews.AsNoTracking().Where(x=>x.Kind!="interest"&&
            (x.Author==id||x.Stage=="secretary"&&(role==Roles.SecretaryGeneral||role==Roles.AssistantSecretary&&x.DelegateUntil>now)||
            x.Stage=="finance"&&role==Roles.FinancialSecretary||x.Stage=="president"&&role==Roles.President||x.Stage=="board"&&role==Roles.Trustee))
            .OrderByDescending(x=>x.Revision).ToListAsync();
        foreach(var x in reviews.DistinctBy(x=>(x.Subject,x.Kind))){
            if(x.Author==id&&x.Kind=="programme"&&role!=Office(JsonSerializer.Deserialize<Rules>(x.Payload)!.Type))continue;
            if(x.Author==id&&x.Stage is not ("draft" or "returned"))continue;
            var r=x.Kind=="shortlist"?JsonSerializer.Deserialize<Rules>(JsonSerializer.Deserialize<Slate>(x.Payload)!.Terms):JsonSerializer.Deserialize<Rules>(x.Payload);
            // Returned candidates already appear in the committee assessment queue.
            if(x.Kind=="shortlist"&&x.Stage=="returned")continue;
            var action=x.Kind=="shortlist"?"shortlist":x.Stage;
            tasks.Add(new(action,"governance",1,r!.Title,x.Subject,x.Due));
        }
        // Personal history excludes applicant details, evidence and decision comments.
        var events=await db.Steps.Where(s=>s.Actor==id).OrderByDescending(s=>s.At).Take(10)
            .Select(s=>new EventSummary("governance",s.Action,s.At)).ToListAsync();
        events.AddRange(await db.History.Where(e=>e.ActorId==id).OrderByDescending(e=>e.At).Take(10)
            .Select(e=>new EventSummary("membership",e.Action,e.At)).ToListAsync());
        events.AddRange(await db.Activities.Where(e=>e.Actor==id&&e.Subject.StartsWith("YA-")).OrderByDescending(e=>e.At).Take(10)
            .Select(e=>new EventSummary("review",e.Action,e.At)).ToListAsync());
        events.AddRange(await db.EditorialLogs.Where(e=>e.Actor==id).OrderByDescending(e=>e.At).Take(10)
            .Select(e=>new EventSummary("content",e.Action,e.At)).ToListAsync());
        var inbox=db.Activities.Where(a=>a.Recipient==id);
        return Results.Ok(new{role,now,active=await db.Members.CountAsync(m=>!m.Alumni),alumni=await db.Members.CountAsync(m=>m.Alumni),
            published=published.Count,open,applications=counts.Values.Sum(),delivered=await db.Awards.CountAsync(a=>a.State=="fulfilled"&&(!scoped||db.Entries.Any(e=>e.Id==a.Id&&scopes.Contains(e.ProgrammeId)))),
            unread=await inbox.CountAsync(a=>!a.Seen),notifications=await inbox.OrderBy(a=>a.Seen).ThenByDescending(a=>a.At).Take(5)
                .Select(a=>new{a.Action,a.At,a.Seen}).ToListAsync(),
            tasks=tasks.OrderBy(x=>x.Due??DateTime.MaxValue).ThenBy(x=>x.Title),history=events.OrderByDescending(e=>e.At).Take(10)});
    }
}
