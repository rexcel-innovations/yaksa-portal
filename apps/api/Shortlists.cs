using System.Security.Claims;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using static Api;

static partial class Opportunities
{
    record Nomination(Guid Id,Guid Version,string Reference,string State,int? Score,int Previous);
    record Slate(string Terms,Nomination[] Rows,Guid[] Candidates);
    static async Task<Slate> Snapshot(PortalDb db,Programme p,Entry[] entries)
    {
        var previous=await (from a in db.Awards join e in db.Entries on a.Id equals e.Id
            where a.State!="cancelled" select e.ApplicantKey).ToListAsync();
        var r=p.Read();
        var ranked=entries.OrderByDescending(e=>r.Selection=="first"?0:e.Score).ThenBy(e=>e.Created).ThenBy(e=>e.Id)
            .Select(e=>new Nomination(e.Id,e.Version,e.Reference,e.State,e.Score,previous.Count(k=>k==e.ApplicantKey))).ToArray();
        var chosen=ranked.Where(e=>e.State=="shortlisted").Select(e=>e.Id).ToArray();
        if(chosen.Length==0)chosen=ranked.Where(e=>e.State=="waitlisted").Take(Math.Max(0,r.Places-entries.Count(e=>e.State=="selected"))).Select(e=>e.Id).ToArray();
        return new(p.Definition,ranked,chosen);
    }
    static async Task<IResult> Batch(PortalDb db,IConfiguration config,Programme p,Motion m,string actor,string role)
    {
        var item=await db.Reviews.Where(x=>x.Subject==p.Id&&x.Kind=="shortlist").OrderByDescending(x=>x.Revision).FirstOrDefaultAsync();
        var rows=await db.Entries.Where(e=>e.ProgrammeId==p.Id).ToArrayAsync();
        var slate=await Snapshot(db,p,rows);
        var payload=JsonSerializer.Serialize(slate);
        var r=p.Read();
        if(m.Action=="batch"){
            if(role!=Roles.Committee||rows.Any(e=>e.UserId==actor))return Results.Forbid();
            if(item?.Stage=="president"||rows.Length<r.Intake&&Student.Today<=r.Closes||
                rows.Any(e=>e.State is "submitted" or "screened" or "assessed"))return Error("pending",409);
            if(slate.Candidates.Length==0||slate.Candidates.Length+rows.Count(e=>e.State=="selected")>r.Places)return Error("capacity",409);
            item=new(){Subject=p.Id,Author=actor,Kind="shortlist",Revision=(item?.Revision??0)+1,Payload=payload};
            db.Add(item);
            Step(db,config,item,actor,role,m.Action,m.Reason,"president");
        }else{
            if(role!=Roles.President||rows.Any(e=>e.UserId==actor))return Results.Forbid();
            if(item?.Stage!="president"||m.Token!=item.Token)return Error("stale",409);
            var original=JsonSerializer.Deserialize<Slate>(item.Payload)!;
            var candidates=rows.Where(e=>original.Candidates.Contains(e.Id)).OrderBy(e=>e.ApplicantKey,StringComparer.Ordinal).ToArray();
            if(m.Action=="reconsider"){
                var ids=m.Candidates is {Length:>0}?m.Candidates:original.Candidates;
                if(ids.Except(original.Candidates).Any())return Error("fields");
                foreach(var e in candidates.Where(e=>ids.Contains(e.Id)&&e.State is "shortlisted" or "waitlisted")){
                    e.State="assessed";e.Version=Guid.NewGuid();
                    Log(db,actor,e.UserId,e.Reference,"reconsider",m.Reason);
                }
                Step(db,config,item,actor,role,m.Action,m.Reason+" · "+string.Join(", ",original.Rows.Where(e=>ids.Contains(e.Id)).Select(e=>e.Reference)),"returned");
            }else{
                if(payload!=item.Payload)return Error("stale",409);
                foreach(var e in candidates){
                    await db.Database.ExecuteSqlInterpolatedAsync($"SELECT pg_advisory_xact_lock(hashtextextended({e.ApplicantKey}, 5))");
                    if(r.Repeat=="allow")continue;
                    var since=r.Repeat=="never"?DateTime.MinValue:DateTime.UtcNow.AddMonths(-r.Months);
                    if(await (from a in db.Awards join prior in db.Entries on a.Id equals prior.Id
                        where prior.ApplicantKey==e.ApplicantKey&&a.State!="cancelled"&&a.Granted>=since select a).AnyAsync())
                        return Error("repeat",409);
                }
                foreach(var e in candidates){
                    db.Awards.Add(new(){Id=e.Id,Sponsor=r.Provider,Value=r.Value});
                    e.State="selected";e.Version=Guid.NewGuid();
                    Log(db,actor,e.UserId,e.Reference,"selected",r.Title);
                }
                Step(db,config,item,actor,role,m.Action,m.Reason,"approved");
            }
        }
        return Results.Ok(new{item.Token,item.Stage});
    }

    static async Task<object[]> GovernanceView(ClaimsPrincipal user,PortalDb db)
    {
        var actor=UserId(user);var role=Role(user);
        var items=await db.Reviews.AsNoTracking().OrderByDescending(x=>x.Revision).ToArrayAsync();
        var history=await db.Steps.AsNoTracking().OrderBy(x=>x.At).ToListAsync();
        var result=new List<object>();
        foreach(var x in items){
            var own=x.Author==actor;
            var rules=x.Kind=="programme"?JsonSerializer.Deserialize<Rules>(x.Payload):null;
            var slate=x.Kind=="shortlist"?JsonSerializer.Deserialize<Slate>(x.Payload):null;
            if(own&&x.Kind=="programme"&&role!=Office(rules!.Type))own=false;
            if(own&&x.Kind=="shortlist"&&role!=Roles.Committee)own=false;
            if(!own&&!(x.Kind switch{
                "programme"=>x.Stage!="draft"&&(role is Roles.President or Roles.SecretaryGeneral or Roles.FinancialSecretary||
                    role==Roles.Trustee&&Total(rules!)>x.Threshold||role==Roles.AssistantSecretary&&x.DelegateUntil>DateTime.UtcNow),
                "shortlist"=>role==Roles.President,
                "interest"=>role is Roles.AcademicDirector or Roles.WelfareOfficer or Roles.SportsDirector or Roles.SocialDirector or Roles.PublicRelations,
                _=>false}))continue;
            if(slate!=null)rules=JsonSerializer.Deserialize<Rules>(slate.Terms);
            result.Add(new{x.Subject,x.Kind,x.Revision,x.Stage,x.Token,x.Due,x.Release,x.DelegateUntil,x.Threshold,x.Alert,own,rules,
                rows=slate?.Rows,candidates=slate?.Candidates,interest=x.Kind=="interest"?x.Payload:null,
                history=history.Where(h=>h.Item==x.Id)});
        }
        return result.ToArray();
    }
}
