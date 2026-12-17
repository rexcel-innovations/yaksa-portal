using System.Security.Claims;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;

record Note(string Reason);
record Intake(Bio? Bio,string[] Answers,bool Consent,string? OfflinePhone,bool Attested);
record Verdict(string Action,Guid Version,string Reason,int? Score);
record Connection(Guid Mentor,string Topic);
record Reply(bool Accept,string Message);
static partial class Opportunities
{
    public static readonly Dictionary<string,string> Staff=new(){
        ["+2348000000001"]=Accounts.Officer,["+2348000000002"]=Accounts.Officer,
        ["+2348000000003"]="AcademicDirector",["+2348000000004"]="Committee",
        ["+2348000000005"]="President",["+2348000000006"]="Trustee",
        ["+2348000000007"]="SecretaryGeneral",["+2348000000008"]="FinancialSecretary",
        ["+2348000000009"]="AssistantSecretary",["+2348000000010"]="WelfareOfficer",
        ["+2348000000011"]="SportsDirector",["+2348000000012"]="SocialDirector",
        ["+2348000000013"]="PublicRelations",["+2348000000014"]="Editor",["+2348000000015"]=Access.Admin};
    static string Id(ClaimsPrincipal u)=>u.FindFirstValue(ClaimTypes.NameIdentifier)!;
    internal static string Role(ClaimsPrincipal u)=>Staff.Values.Append(Access.Reviewer).FirstOrDefault(u.IsInRole)??"";
    static IResult Error(string error,int status=400)=>Results.Json(new{error},statusCode:status);
    static bool Blank(string? s,int max=300)=>string.IsNullOrWhiteSpace(s)||s.Length>max;
    static readonly SemaphoreSlim DemoGate=new(1);
    static void Log(PortalDb db,string actor,string? recipient,string subject,string action,string detail="",bool hidden=false)
        =>db.Activities.Add(new(Guid.NewGuid(),actor,recipient,subject,action,detail,DateTime.UtcNow){Private=hidden});

    public static void Map(RouteGroupBuilder api)
    {
        api.MapGet("/impact",Impact);
        api.MapGet("/admin",Administration).RequireAuthorization();
        var g=api.MapGroup("/hub").RequireAuthorization();
        g.AddEndpointFilter(async (ctx,next)=>{
            var http=ctx.HttpContext;
            if(!HttpMethods.IsPost(http.Request.Method))return await next(ctx);
            var db=http.RequestServices.GetRequiredService<PortalDb>();
            var relational=db.Database.IsRelational();
            if(!relational)await DemoGate.WaitAsync();
            try{
                await using var tx=relational?await db.Database.BeginTransactionAsync():null;
                // Programme writes share a lock so intake and award counts are current.
                if(relational){
                    var key=http.Request.RouteValues["programme"]?.ToString()??Id(http.User);
                    await db.Database.ExecuteSqlInterpolatedAsync($"SELECT pg_advisory_xact_lock(hashtextextended({key}, 4))");
                }
                var result=await next(ctx);
                if(result is IStatusCodeHttpResult{StatusCode:>=400})return result;
                await db.SaveChangesAsync();
                if(tx!=null)await tx.CommitAsync();
                return result;
            }catch(DbUpdateConcurrencyException){return Error("stale",409);}
            catch(DbUpdateException ex)when(ex.InnerException is Npgsql.PostgresException{SqlState:"23505"}){return Error("duplicate",409);}
            finally{if(!relational)DemoGate.Release();}
        });
        g.MapGet("",Dashboard);
        g.MapPost("/{programme}/govern",Govern);
        g.MapPost("/{programme}/apply",Apply);
        g.MapPost("/{programme}/decision/{id:guid}",Decide);
        g.MapPost("/{programme}/save",Save);
        g.MapPost("/profile",ProfileUpdate);
        g.MapPost("/connect",Connect);
        g.MapPost("/respond/{id:guid}",Respond);
        g.MapPost("/read",Read);
    }
    static async Task<IResult> Read(ClaimsPrincipal user,PortalDb db)
    {
        var me=Id(user);
        foreach(var a in await db.Activities.Where(a=>a.Recipient==me&&!a.Seen).ToListAsync())a.Seen=true;
        return Results.Ok(new{});
    }
    static async Task<IResult> Save(string programme,ClaimsPrincipal user,PortalDb db)
    {
        var me=Id(user);
        if(await db.Bookmarks.FindAsync(me,programme) is {} bookmark)db.Remove(bookmark);
        else if(await db.Programmes.AnyAsync(p=>p.Id==programme&&p.State=="published"))db.Bookmarks.Add(new(me,programme));
        else return Error("missing",404);
        return Results.Ok(new{});
    }
    static bool Invalid(Rules r)=>
        Blank(r.Title,120)||Blank(r.Provider,120)||Blank(r.Description,2000)||Blank(r.Criteria,1000)||Blank(r.Benefit,1000)||
            r.Type is not ("scholarship" or "assistance" or "exams" or "admission" or "training" or "vocational" or "internship" or "fellowship" or "employment" or "mentorship" or "competition" or "community" or "sport" or "awareness" or "welfare" or "social")||
            r.Level is not ("any" or "primary" or "secondary" or "islamiyya" or "undergraduate" or "vocational" or "postgraduate")||
            r.Audience is not ("public" or "account" or "member" or "alumni")||
            r.Source is not ("association" or "organisation" or "philanthropist" or "alumni" or "community")||
            r.Gender is not ("" or "Male" or "Female")||r.Ward is not ("" or "A" or "B")||
            r.Selection is not ("first" or "merit" or "need" or "committee" or "combined")||
            r.Repeat is not ("allow" or "never" or "cooldown")||r.Months is <0 or >600||r.Repeat=="cooldown"&&r.Months==0||
            r.Intake<1||r.Places<1||r.Places>r.Intake||r.Value<0||r.Value>1000000000000||r.Closes<Student.Today||
            r.Route is not ("external" or "hosted")||r.Route=="external"&&
            (!Uri.TryCreate(r.Destination,UriKind.Absolute,out var url)||url.Scheme!="https"||url.UserInfo!=""||r.Repeat!="allow"||r.Questions?.Length>0)||
            r.Questions==null||r.Questions.Length>20||r.Questions.Any(q=>q==null||Blank(q.Label,160)||
            q.Kind is not ("text" or "number" or "date" or "choice" or "image")||q.Choices==null||
            q.Kind=="image"&&q.Required||q.Kind=="choice"&&(q.Choices.Length<2||q.Choices.Any(x=>Blank(x,100))));
    static Bio? FromMember(Member? m)
    {
        if(m==null)return null;
        var p=JsonSerializer.Deserialize<Student>(m.ApprovedProfile)!;
        return new(p.Name,p.School,p.Category=="tertiary"?"undergraduate":p.Category,p.Ward,p.Gender);
    }
    static bool InvalidDocument(string value)
    {
        if(!value.StartsWith("data:application/pdf;base64,",StringComparison.Ordinal))return Student.InvalidImage(value);
        if(value.Length>700000)return true;
        var bytes=new byte[value.Length];
        return !Convert.TryFromBase64Chars(value.AsSpan(28),bytes,out var length) ||
            !bytes.AsSpan(0,length).StartsWith("%PDF-"u8);
    }
    static bool ValidAnswers(Question[] questions,string[] answers)
    {
        if(answers==null||answers.Length!=questions.Length)return false;
        for(int i=0;i<answers.Length;i++){
            var q=questions[i];var a=answers[i];
            if(string.IsNullOrWhiteSpace(a)){if(q.Required)return false;continue;}
            if(q.Kind switch{
                "number"=>!decimal.TryParse(a,System.Globalization.NumberStyles.Float,System.Globalization.CultureInfo.InvariantCulture,out _),
                "date"=>!DateOnly.TryParseExact(a,"yyyy-MM-dd",out _),
                "choice"=>!q.Choices.Contains(a),
                "image"=>InvalidDocument(a),
                _=>a.Length>3000
            })return false;
        }
        return true;
    }
    public static async Task<IResult> Apply(string programme,Intake input,ClaimsPrincipal user,PortalDb db)
    {
        var p=await db.Programmes.FindAsync(programme);
        if(p==null)return Error("missing",404);
        var r=p.Read();
        var actor=Id(user);
        var offline=input.OfflinePhone!=null;
        if(offline&&(!user.IsInRole(Accounts.Officer)||!input.Attested))return Results.Forbid();
        var phone=offline?Accounts.Phone(input.OfflinePhone):user.Identity?.Name;
        if(phone==null)return Error("phone");
        var account=await db.Users.SingleOrDefaultAsync(a=>a.UserName==phone);
        var key=Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(System.Text.Encoding.UTF8.GetBytes(phone)));
        var old=await db.Entries.SingleOrDefaultAsync(e=>e.ProgrammeId==programme&&e.ApplicantKey==key);
        if(old!=null)return !offline&&old.UserId==actor?Results.Ok(new{old.Reference}):Error("duplicate",409);
        if(p.State!="published"||p.Paused||r.Opens>Student.Today||r.Closes<Student.Today)return Error("closed",409);
        if(offline&&r.Route!="hosted")return Error("external");
        if(r.Audience!="public"&&account==null)return Error("eligibility",403);
        var uid=account?.Id;
        if(uid!=null&&db.Database.IsRelational())
            await db.Database.ExecuteSqlInterpolatedAsync($"SELECT 1 FROM \"Members\" WHERE \"AccountId\"={uid} FOR SHARE");
        var member=uid==null?null:await db.Members.SingleOrDefaultAsync(m=>m.AccountId==uid);
        var bio=FromMember(member)??input.Bio;
        if(r.Audience=="member"&&member?.Alumni!=false||r.Audience=="alumni"&&member?.Alumni!=true||
          r.Level!="any"&&bio?.Level!=r.Level||r.Ward!=""&&bio?.Ward!=r.Ward||r.Gender!=""&&bio?.Gender!=r.Gender)
            return Error("eligibility",403);
        if(r.Route=="external")return Results.Ok(new{destination=r.Destination,simulation=r.Destination==null});
        if(bio==null||Blank(bio.Name)||Blank(bio.School)||
            bio.Level is not ("primary" or "secondary" or "islamiyya" or "undergraduate" or "vocational" or "postgraduate")||
            bio.Ward is not ("" or "A" or "B")||bio.Gender is not ("" or "Male" or "Female")||!ValidAnswers(r.Questions,input.Answers))return Error("fields");
        if(await db.Entries.CountAsync(e=>e.ProgrammeId==programme)>=r.Intake)return Error("full",409);
        if(r.Repeat!="allow"){
            var since=r.Repeat=="never"?DateTime.MinValue:DateTime.UtcNow.AddMonths(-r.Months);
            if(await (from a in db.Awards join e in db.Entries on a.Id equals e.Id
                where e.ApplicantKey==key&&a.State!="cancelled"&&a.Granted>=since select a).AnyAsync())return Error("repeat",403);
        }
        if(r.Closes<Student.Today)return Error("closed",409);
        var entry=new Entry{ProgrammeId=programme,UserId=uid,ApplicantKey=key,CreatedBy=actor,
            Person=JsonSerializer.Serialize(bio),Responses=JsonSerializer.Serialize(input.Answers),Consent=input.Consent};
        db.Entries.Add(entry);
        Access.Record(db,actor,offline?"entry.assisted":"entry.submitted",entry.Id.ToString());
        Log(db,actor,uid,entry.Reference,offline?"assisted submission":"submitted",r.Title);
        return Results.Ok(new{entry.Reference});
    }
}
