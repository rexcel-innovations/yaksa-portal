using System.Security.Claims;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;

record Motion(string Action,string Reason,Guid? Token=null,Rules? Rules=null,DateTimeOffset? Until=null,
    string? Minutes=null,Guid[]? Candidates=null);
static partial class Opportunities
{
    static string Office(string type)=>type switch{
        "assistance" or "welfare"=>Roles.WelfareOfficer,"sport"=>Roles.SportsDirector,
        "social" or "community"=>Roles.SocialDirector,"awareness"=>Roles.PublicRelations,_=>Roles.AcademicDirector};
    static string Reviewer(string stage)=>stage switch{
        "secretary"=>Roles.SecretaryGeneral,"finance"=>Roles.FinancialSecretary,"president"=>Roles.President,
        "board"=>Roles.Trustee,_=>""};
    static decimal Total(Rules r)=>r.Value*r.Places+r.Costs;
    static bool Money(decimal n)=>n is >=0 and <=1000000000000 && decimal.Round(n,2)==n;
    static bool Incomplete(Rules r)=>Invalid(r)||Blank(r.Objective,1500)||r.Documents?.Length>2000||
        r.Opens==null||r.Delivery==null||r.Opens>r.Closes||r.Delivery<r.Closes||
        !Money(r.Value)||!Money(r.Costs)||!Money(r.External)||!Money(r.InKind)||r.External+r.InKind>Total(r);
    static string Fairness(Rules r)=>JsonSerializer.Serialize(new{r.Type,r.Level,r.Audience,r.Ward,r.Gender,
        r.Benefit,r.Criteria,r.CriteriaHa,r.BenefitHa,r.Selection,r.Repeat,r.Months,r.Intake,r.Places,r.Value,r.Questions,r.Route,r.Destination,r.Opens});
    static string Format(Rules r){
        string? Clean(string? s)=>s==null?null:string.Join(" ",s.Split((char[]?)null,StringSplitOptions.RemoveEmptyEntries));
        return JsonSerializer.Serialize(r with{Description=Clean(r.Description)!,Title=Clean(r.Title)!,Objective=Clean(r.Objective)});
    }
    static void Step(PortalDb db,IConfiguration config,ReviewItem item,string actor,string role,string action,string reason,string next)
    {
        var now=DateTime.UtcNow;
        Access.Record(db,actor,item.Kind+"."+action,item.Subject);
        db.Steps.Add(new(Guid.NewGuid(),item.Id,actor,role,item.Stage,next,action,reason,now));
        if(next!=item.Stage){
            item.Alert=0;
            item.DelegateUntil=null;
            item.Due=Reviewer(next)==""?null:now.AddHours(config.GetValue("Governance:"+next+"Hours",
                next switch{"board"=>168,"president"=>72,_=>48}));
        }
        item.Stage=next;
        item.Token=Guid.NewGuid();
        Log(db,actor,item.Author,item.Subject,next,reason);
    }
    static void Release(Programme p,ReviewItem item)
    {
        p.Definition=item.Payload;p.State="published";p.Paused=false;p.Verified=DateTime.UtcNow;
    }
    static async Task<IResult> Govern(string programme,Motion m,ClaimsPrincipal user,PortalDb db,IConfiguration config)
    {
        var actor=Id(user);var role=Role(user);var now=DateTime.UtcNow;
        if(Blank(m.Reason,1000))return Error("reason");
        var creating=programme=="new";if(creating)programme=Guid.NewGuid().ToString("N");
        var p=await db.Programmes.FindAsync(programme);
        var item=await db.Reviews.Where(x=>x.Subject==programme&&x.Kind=="programme").OrderByDescending(x=>x.Revision).FirstOrDefaultAsync();
        if(m.Action=="interest"){
            var interest=new ReviewItem{Subject=Guid.NewGuid().ToString("N"),Author=actor,Kind="interest",Payload=m.Reason};
            db.Add(interest);Step(db,config,interest,actor,role,"interest",m.Reason,"received");
            return Results.Ok(new{});
        }
        if(m.Action is "batch" or "accept" or "reconsider"){
            if(p?.State!="published"||p.Paused)return Error("closed",409);
            return await Batch(db,config,p,m,actor,role);
        }
        if(item?.Token!=m.Token)return Error("stale",409);
        var threshold=config.GetValue("Governance:BoardThresholdNaira",500000m);
        if(m.Action=="save"){
            if(item==null&&!creating)return Error("missing",404);
            if(m.Rules is not {} draft||Incomplete(draft))return Error("fields");
            if(role!=Office(draft.Type)||item!=null&&item.Author!=actor||p!=null&&p.Owner!=actor)return Results.Forbid();
            if(item!=null&&item.Stage is not ("draft" or "returned" or "rejected" or "withdrawn" or "published"))return Error("stale",409);
            if(item==null||item.Stage!="draft"){
                item=new(){Subject=programme,Author=actor,Revision=(item?.Revision??0)+1,Threshold=threshold};
                db.Add(item);
            }
            item.Payload=JsonSerializer.Serialize(draft);
            Step(db,config,item,actor,role,"save",m.Reason,"draft");
            return Results.Ok(new{id=programme,item.Token});
        }
        if(item==null)return Error("missing",404);
        var r=JsonSerializer.Deserialize<Rules>(item.Payload)!;
        var stage=item.Stage;
        string next;
        var reason=m.Reason;
        if(m.Action=="submit"&&stage=="draft"&&actor==item.Author&&role==Office(r.Type)){
            if(Incomplete(r))return Error("fields");
            item.Threshold=threshold;
            next="secretary";
            if(p!=null){
                if(r.Intake<await db.Entries.CountAsync(e=>e.ProgrammeId==programme)||
                    r.Places<await db.Entries.CountAsync(e=>e.ProgrammeId==programme&&e.State=="selected"))return Error("capacity",409);
                if(Format(p.Read())==Format(r))next="published";
                else p.Paused=Fairness(p.Read())!=Fairness(r);
            }
        }else if(m.Action=="withdraw"&&((actor==item.Author&&role==Office(r.Type)&&stage is "draft" or "returned" or "secretary" or "finance" or "president" or "board")||
            role==Roles.President&&stage is "published" or "scheduled")){
            next="withdrawn";
            if(p!=null){
                p.Paused=false;
                if(stage=="published"){
                    p.State="withdrawn";
                    foreach(var e in await db.Entries.Where(e=>e.ProgrammeId==programme).ToListAsync())
                        Log(db,actor,e.UserId,e.Reference,"programme withdrawn",reason);
                }
            }
        }else if(m.Action=="endDelegation"&&stage=="secretary"&&role==Roles.President&&item.DelegateUntil>now){
            item.DelegateUntil=null;
            next=stage;
        }else if(m.Action=="delegate"&&stage=="secretary"&&role==Roles.President&&m.Until>now&&m.Until<=now.AddDays(30)){
            item.DelegateUntil=m.Until.Value.UtcDateTime;
            reason+=" · AssistantSecretary until "+item.DelegateUntil.Value.ToString("O");
            next=stage;
        }else{
            if(actor==item.Author||Reviewer(stage)==""||role!=Reviewer(stage)&&
                !(stage=="secretary"&&role==Roles.AssistantSecretary&&item.DelegateUntil>now))return Results.Forbid();
            if(m.Action=="return")next="returned";
            else if(stage=="secretary"&&m.Action is "recommend" or "adviseReject")next=Total(r)>0?"finance":"president";
            else if(stage=="finance"&&m.Action=="confirm")next="president";
            else if(stage=="president"&&m.Action=="reject"){
                next="rejected";if(p!=null)p.Paused=false;
            }else if(stage=="president"&&m.Action=="approve"){
                if(m.Until is {} at&&(at<=now||DateOnly.FromDateTime(at.UtcDateTime.AddHours(1))>r.Closes))return Error("fields");
                item.Release=m.Until?.UtcDateTime;
                next=Total(r)>item.Threshold?"board":item.Release>now?"scheduled":"published";
            }else if(stage=="board"&&m.Action=="resolve"){
                if(Blank(m.Minutes))return Error("minutes");
                reason+=" · "+m.Minutes;
                next=item.Release>now?"scheduled":"published";
            }else return Results.Forbid();
        }
        if(next=="published"){
            if(r.Closes<Student.Today)return Error("closed",409);
            if(p==null){p=new(){Id=programme,Owner=item.Author};db.Add(p);}
            Release(p,item);
        }
        Step(db,config,item,actor,role,m.Action,reason,next);
        return Results.Ok(new{item.Stage,item.Token});
    }
}
