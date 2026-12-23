using System.Security.Claims;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using static Api;

static partial class Opportunities
{
    public static async Task<IResult> Decide(string programme,Guid id,Verdict v,ClaimsPrincipal user,PortalDb db)
    {
        var actor=UserId(user);
        var assigned=Access.Scopes(user).Contains(programme);
        if(user.IsInRole(Roles.Reviewer)&&!assigned&&v.Action is not ("withdrawn" or "revoke"))return Results.Forbid();
        var e=await db.Entries.SingleOrDefaultAsync(x=>x.ProgrammeId==programme&&x.Id==id);
        if(e==null)return Error("missing",404);
        var p=(await db.Programmes.FindAsync(programme))!;
        var r=p.Read();
        var a=await db.Awards.FindAsync(id);
        if(e.UserId!=actor&&Role(user) is not (Roles.Officer or Roles.AcademicDirector or Roles.Committee or Roles.President)&&!assigned)return Results.Forbid();
        if(e.Version!=v.Version)return Error("stale",409);
        if(Blank(v.Reason))return Error("reason");
        var owner=e.UserId==actor;
        var selfService=owner&&v.Action is "withdrawn" or "revoke";
        if(!selfService&&owner)return Results.Forbid();
        var allowed=v.Action switch{
            "withdrawn"=>(owner||user.IsInRole(Roles.Officer))&&e.State is not ("withdrawn" or "unsuccessful")&&a?.State!="fulfilled",
            "screened"=>user.IsInRole(Roles.Officer)&&e.State=="submitted",
            "assessed"=>(user.IsInRole(Roles.AcademicDirector)||assigned)&&e.State=="screened"&&v.Score is >=0 and <=100,
            "shortlisted" or "waitlisted"=>user.IsInRole(Roles.Committee)&&e.State=="assessed",
            "unsuccessful"=>user.IsInRole(Roles.Committee)&&e.State=="assessed"
                ||(user.IsInRole(Roles.AcademicDirector)||assigned)&&e.State=="screened"
                ||user.IsInRole(Roles.Officer)&&e.State=="submitted",
            "fulfilled"=>user.IsInRole(Roles.Officer)&&a?.State=="pending",
            "publish"=>user.IsInRole(Roles.President)&&a?.State=="fulfilled"&&e.Consent,
            "revoke"=>(owner||user.IsInRole(Roles.President)||user.IsInRole(Roles.Officer))&&e.Consent,
            _=>false
        };
        if(!allowed)return Results.Forbid();
        if(p.State!="published"&&v.Action is not ("withdrawn" or "revoke"))return Error("closed",409);
        switch(v.Action){
            case "assessed":e.Score=v.Score;break;
            case "withdrawn":if(a!=null)a.State="cancelled";break;
            case "fulfilled":a!.State="fulfilled";a.Evidence=v.Reason;break;
            case "publish":a!.Published=true;break;
            case "revoke":e.Consent=false;if(a!=null)a.Published=false;break;
        }
        if(v.Action is not ("publish" or "revoke" or "fulfilled"))e.State=v.Action;
        e.Version=Guid.NewGuid();
        Access.Record(db,actor,"entry."+v.Action,e.Id.ToString());
        Log(db,actor,e.UserId,e.Reference,v.Action,v.Action=="fulfilled"?r.Title:v.Reason);
        return Results.Ok(new{e.State});
    }

    static async Task<IResult> Impact(PortalDb db)
    {
        var rows=await (from a in db.Awards join e in db.Entries on a.Id equals e.Id
            join p in db.Programmes on e.ProgrammeId equals p.Id
            where a.State!="cancelled" select new{a,e,p}).AsNoTracking().ToArrayAsync();
        return Results.Ok(new{
            awards=rows.Length,people=rows.Select(x=>x.e.ApplicantKey).Distinct().Count(),
            delivered=rows.Count(x=>x.a.State=="fulfilled"),
            value=rows.Where(x=>x.a.State=="fulfilled").Sum(x=>x.a.Value),
            groups=rows.GroupBy(x=>x.p.Read().Type).Select(g=>new{type=g.Key,count=g.Count(),delivered=g.Count(x=>x.a.State=="fulfilled")}),
            references=rows.Where(x=>x.a.Published&&x.e.Consent&&x.a.State=="fulfilled").Select(x=>x.e.Reference)
        });
    }
    static async Task<IResult> ProfileUpdate(Graduate profile,ClaimsPrincipal user,PortalDb db)
    {
        var id=UserId(user);
        if(!await db.Members.AnyAsync(m=>m.AccountId==id&&m.Alumni))return Results.Forbid();
        if(Blank(profile.Alias,80)||Blank(profile.Qualification,160)||Blank(profile.Profession,160)||
            profile.Employment?.Length>100)return Error("fields");
        var row=await db.Graduates.FindAsync(id);
        if(row==null){row=new(){Id=id};db.Graduates.Add(row);}
        row.Alias=profile.Alias;row.Qualification=profile.Qualification;row.Profession=profile.Profession;
        row.Employment=profile.Employment??"";row.Visible=profile.Visible;row.Mentor=profile.Mentor;
        row.Volunteer=profile.Volunteer;row.ShowEmployment=profile.ShowEmployment;
        return Results.Ok(new{});
    }
    static async Task<IResult> Connect(Connection input,ClaimsPrincipal user,PortalDb db)
    {
        var g=await db.Graduates.SingleOrDefaultAsync(x=>x.PublicId==input.Mentor&&x.Visible&&x.Mentor);
        var me=UserId(user);
        if(g==null||me==g.Id||!await db.Members.AnyAsync(m=>m.AccountId==me&&!m.Alumni))return Results.Forbid();
        if(Blank(input.Topic))return Error("fields");
        if(await db.Introductions.AnyAsync(x=>x.StudentId==me&&x.MentorId==g.Id))return Error("duplicate",409);
        db.Introductions.Add(new(){StudentId=me,MentorId=g.Id,Topic=input.Topic});
        Log(db,me,g.Id,"Mentorship","requested");
        return Results.Ok(new{});
    }
    static async Task<IResult> Respond(Guid id,Reply input,ClaimsPrincipal user,PortalDb db)
    {
        var me=UserId(user);
        var x=await db.Introductions.SingleOrDefaultAsync(x=>x.Id==id&&x.MentorId==me&&x.State=="requested");
        if(x==null||Blank(input.Message))return Error("fields");
        x.State=input.Accept?"accepted":"declined";x.Reply=input.Message;
        Log(db,me,x.StudentId,"Mentorship",x.State,input.Message);
        return Results.Ok(new{});
    }
    static async Task<IResult> Dashboard(ClaimsPrincipal user,PortalDb db)
    {
        var me=UserId(user);var role=Role(user);
        var staff=role is Roles.Officer or Roles.AcademicDirector or Roles.Committee or Roles.President or Roles.Trustee;
        var member=await db.Members.SingleOrDefaultAsync(m=>m.AccountId==me);
        var bio=FromMember(member);
        var scopes=Access.Scopes(user);
        var scoped=role==Roles.Reviewer;
        var programmes=await db.Programmes.AsNoTracking().Where(x=>(x.State=="published"||x.Owner==me)&&(!scoped||scopes.Contains(x.Id))).ToArrayAsync();
        var saved=await db.Bookmarks.Where(b=>b.UserId==me).Select(b=>b.ProgrammeId).ToArrayAsync();
        var rows=await db.Entries.AsNoTracking().Where(e=>staff||e.UserId==me||scopes.Contains(e.ProgrammeId)).OrderBy(e=>e.Created).ToArrayAsync();
        var awards=await (from a in db.Awards join e in db.Entries on a.Id equals e.Id
            where staff||e.UserId==me select a).ToDictionaryAsync(a=>a.Id);
        var funding=await (from a in db.Awards join e in db.Entries on a.Id equals e.Id
            join programme in db.Programmes on e.ProgrammeId equals programme.Id
            where (programme.Owner==me||staff)&&a.State!="cancelled"
            select new{e.ProgrammeId,a.State,a.Value}).ToArrayAsync();
        var counts=await db.Entries.Where(e=>!scoped||scopes.Contains(e.ProgrammeId)).GroupBy(e=>e.ProgrammeId).Select(g=>new{g.Key,N=g.Count()}).ToDictionaryAsync(x=>x.Key,x=>x.N);
        var activity=await db.Activities.Where(a=>a.Recipient==me||staff&&a.Subject.StartsWith("YA-")).OrderByDescending(a=>a.At).ToListAsync();
        var directory=member==null?[]:await db.Graduates.Where(g=>g.Visible).Select(g=>new{g.PublicId,g.Alias,g.Qualification,
            g.Profession,employment=g.ShowEmployment?g.Employment:null,g.Mentor,g.Volunteer}).ToArrayAsync();
        var requests=await db.Introductions.Where(x=>x.MentorId==me||x.StudentId==me)
            .Select(x=>new{x.Id,x.State,x.Topic,x.Reply,incoming=x.MentorId==me}).ToArrayAsync();
        return Results.Ok(new{
            governance=await GovernanceView(user,db),role,bio,alumni=member?.Alumni??false,profile=await db.Graduates.FindAsync(me),directory,requests,saved,
            notices=activity.Where(x=>x.Recipient==me).Select(x=>new{x.Subject,x.Action,x.Detail,x.At,x.Seen}),
            programmes=programmes.Select(p=>{
                var r=p.Read();
                var expose=role==Roles.AcademicDirector||p.Owner==me;
                var funded=funding.Where(x=>x.ProgrammeId==p.Id).ToArray();
                return new{p.Id,p.State,p.Paused,own=p.Owner==me,count=counts.GetValueOrDefault(p.Id),
                    allocated=funded.Length,delivered=funded.Where(x=>x.State=="fulfilled").Sum(x=>x.Value),
                    rules=r with{Documents=null,External=0,InKind=0,Costs=0,Destination=expose?r.Destination:null}};
            }),
            entries=rows.Select(e=>{
                var a=awards.GetValueOrDefault(e.Id);
                return new{e.Id,e.ProgrammeId,e.Reference,e.Version,e.Created,e.State,e.Score,e.Consent,
                    own=e.UserId==me,offline=e.CreatedBy!=e.UserId,
                    person=role==Roles.Trustee?null:JsonSerializer.Deserialize<Bio>(e.Person),
                    answers=role==Roles.Trustee?null:JsonSerializer.Deserialize<string[]>(e.Responses),
                    award=a==null?null:new{a.State,a.Sponsor,a.Granted,a.Value,a.Published,evidence=staff?a.Evidence:null},
                    history=activity.Where(x=>x.Subject==e.Reference).Select(x=>new{x.Action,x.Detail,x.At,actor=staff?x.Actor:null})};
            })
        });
    }
}
