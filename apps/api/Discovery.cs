using Microsoft.EntityFrameworkCore;
using System.Text.Json;
using System.Text.Json.Serialization;

record Profile(string Slug, string Type, string Provider, string Level, string Route,
    bool Members, string[] Benefit, string[] Criteria, string[]? Title,
    string[]? Description, DateOnly? Closes);

static class Discovery
{
    static readonly Profile[] Profiles = JsonSerializer.Deserialize<Profile[]>(
        File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "discovery.json")),
        JsonSerializerOptions.Web)!;

    public static async Task Seed(PortalDb db)
    {
        var rows=await db.Listings.ToDictionaryAsync(x=>x.Slug);
        foreach(var p in Profiles)
        {
            if(await db.Programmes.FindAsync(p.Slug)!=null)continue;
            var row=rows.GetValueOrDefault(p.Slug);
            if(row==null && p.Title==null)continue;
            var rules=new Rules(p.Title?[0]??row!.Title,p.Type,p.Provider,"association",p.Level,p.Route,
                p.Members?"member":"public","","",p.Description?[0]??row!.Description,p.Benefit[0],p.Criteria[0],
                "committee","allow",0,300,50,0,p.Closes??row!.Closes,
                p.Route=="hosted"?[new("Why are you applying? / Me ya sa kake nema?","text",true,[]),
                    new("Supporting image / Takarda","image",false,[])]:[],null,
                p.Title?[1]??row!.TitleHa,p.Description?[1]??row!.DescriptionHa,p.Benefit[1],p.Criteria[1]);
            db.Programmes.Add(new(){Id=p.Slug,State="published",Definition=JsonSerializer.Serialize(rules)});
        }
        await db.SaveChangesAsync();
    }

    public static async Task<IResult> List(PortalDb db,IQueryCollection q,string? slug=null)
    {
        var ha=q["lang"]=="ha";
        var counts=await db.Entries.GroupBy(x=>x.ProgrammeId).Select(g=>new{g.Key,N=g.Count()}).ToDictionaryAsync(x=>x.Key,x=>x.N);
        var rows=await db.Programmes.AsNoTracking().Where(p=>p.State=="published"&&(slug==null||p.Id==slug)).ToListAsync();
        var search=q["q"].ToString().Trim();
        var items=rows.Select(p=>{
            var r=p.Read();
            return new{slug=p.Id,r.Type,r.Provider,r.Level,r.Route,r.Audience,members=r.Audience=="member",
                title=ha?r.TitleHa??r.Title:r.Title,description=ha?r.DescriptionHa??r.Description:r.Description,
                benefit=ha?r.BenefitHa??r.Benefit:r.Benefit,criteria=ha?r.CriteriaHa??r.Criteria:r.Criteria,
                category=r.Type,r.Closes,closed=p.Paused||r.Opens>Student.Today||Student.Today>r.Closes||counts.GetValueOrDefault(p.Id)>=r.Intake,
                r.Selection,r.Places,r.Intake,r.Repeat,r.Ward,r.Gender,r.Source,p.Verified,demo=true,
                external=r.Route=="external"&&r.Audience=="public"&&r.Level=="any"&&string.IsNullOrEmpty(r.Ward)&&string.IsNullOrEmpty(r.Gender)?r.Destination:null};
        }).OrderBy(x=>x.closed).ThenBy(x=>x.Closes);
        if(slug!=null)return items.FirstOrDefault() is {} item?Results.Ok(item):Results.NotFound();
        return Results.Ok(items.Where(x=>(!x.closed||q["status"]=="all")&&
            (string.IsNullOrEmpty(q["level"])||q["level"]==x.Level||x.Level=="any")&&
            (string.IsNullOrEmpty(q["type"])||q["type"]==x.Type)&&
            (x.title.Contains(search,StringComparison.OrdinalIgnoreCase)||x.Provider.Contains(search,StringComparison.OrdinalIgnoreCase))));
    }
}
