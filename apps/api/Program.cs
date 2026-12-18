using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);
var database = builder.Configuration.GetConnectionString("Yaksa");
builder.Services.AddDbContext<PortalDb>(options => options.UseNpgsql(database));
builder.Services.AddAccounts();
builder.Services.AddHostedService<ReviewClock>();
if (builder.Configuration.GetValue<decimal?>("Governance:BoardThresholdNaira") is < 0)
    throw new InvalidOperationException("Invalid Board threshold");
if (builder.Configuration.GetValue<decimal?>("Membership:RegistrationFeeNaira") is < 0)
    throw new InvalidOperationException("Registration fee cannot be negative.");
var app = builder.Build();
if (!EF.IsDesignTime)
{
    // Startup order: apply migrations, seed what is missing, then serve.
    if (string.IsNullOrWhiteSpace(database)) throw new InvalidOperationException("Set ConnectionStrings__Yaksa.");
    await using (var scope = app.Services.CreateAsyncScope())
        await scope.ServiceProvider.GetRequiredService<PortalDb>().Database.MigrateAsync();
    await Seeder.RunAsync(app.Services);
}
app.UsePortal();
app.Run();
