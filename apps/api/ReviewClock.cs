using System.Text.Json;
using Microsoft.EntityFrameworkCore;

class ReviewClock(IServiceScopeFactory factory,IConfiguration config,ILogger<ReviewClock> logger):BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer=new PeriodicTimer(TimeSpan.FromSeconds(15));
        while(await timer.WaitForNextTickAsync(stoppingToken)){
            try{
                using var scope=factory.CreateScope();
                await Opportunities.Tick(scope.ServiceProvider.GetRequiredService<PortalDb>(),config,DateTime.UtcNow);
            }catch(Exception ex){logger.LogError(ex,"Review timer failed");}
        }
    }
}
static partial class Opportunities
{
    internal static async Task Tick(PortalDb db,IConfiguration config,DateTime now)
    {
        var relational=db.Database.IsRelational();
        if(!relational)await DemoGate.WaitAsync();
        try{
            var soon=now.AddHours(12);
            var ids=await db.Reviews.Where(x=>x.Stage=="scheduled"&&x.Release<=now||
                x.Due<=soon&&x.Alert==0||x.Due<=now&&x.Alert==1).Select(x=>x.Subject).Distinct().ToListAsync();
            foreach(var id in ids){
                await using var tx=relational?await db.Database.BeginTransactionAsync():null;
                if(relational)await db.Database.ExecuteSqlInterpolatedAsync($"SELECT pg_advisory_xact_lock(hashtextextended({id}, 4))");
                foreach(var item in await db.Reviews.Where(x=>x.Subject==id).ToArrayAsync()){
                    if(item.Stage=="scheduled"&&item.Release<=now){
                        var p=await db.Programmes.FindAsync(id);
                        if(JsonSerializer.Deserialize<Rules>(item.Payload)!.Closes<Student.Today){
                            Step(db,config,item,"clock","System","expired","Window ended before release","returned");
                            continue;
                        }
                        if(p==null){p=new(){Id=id,Owner=item.Author};db.Add(p);}
                        Release(p,item);
                        Step(db,config,item,"clock","System","release","Scheduled release","published");
                    }else if(item.Due<=soon&&item.Alert<(item.Due<=now?2:1)){
                        item.Alert=item.Due<=now?2:1;
                        var office=Reviewer(item.Stage);
                        var recipients=await (from link in db.CurrentGrants(now)
                            where link.Title==office||item.Alert==2&&link.Title=="President"||
                                item.DelegateUntil>now&&link.Title=="AssistantSecretary" select link.AccountId).ToListAsync();
                        foreach(var recipient in recipients.Append(item.Author).Distinct())
                            Log(db,"clock",recipient,id,item.Alert==2?"overdue":"reminder",item.Kind+" · "+office);
                    }
                }
                await db.SaveChangesAsync();if(tx!=null)await tx.CommitAsync();
                db.ChangeTracker.Clear();
            }
        }finally{if(!relational)DemoGate.Release();}
    }
}
