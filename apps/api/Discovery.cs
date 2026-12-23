using Microsoft.EntityFrameworkCore;

static class Discovery
{
    public static void Map(RouteGroupBuilder group)
    {
        group.MapGet("",(PortalDb db,HttpRequest request)=>List(db,request.Query));
        group.MapGet("/{slug}",(string slug,PortalDb db,HttpRequest request)=>List(db,request.Query,slug));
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
