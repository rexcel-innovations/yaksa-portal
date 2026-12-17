using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);
var database = builder.Configuration.GetConnectionString("Yaksa");
var samples = builder.Environment.IsDevelopment() && database is null;
builder.Services.AddDbContext<PortalDb>(options =>
{
    if (samples) options.UseInMemoryDatabase("yaksa-demo");
    else options.UseNpgsql(database);
});
builder.Services.AddAccounts();
builder.Services.AddHostedService<ReviewClock>();
if(builder.Configuration.GetValue<decimal?>("Governance:BoardThresholdNaira") is <0)throw new InvalidOperationException("Invalid Board threshold");
if (builder.Configuration.GetValue<decimal?>("Membership:RegistrationFeeNaira") is < 0)
    throw new InvalidOperationException("Registration fee cannot be negative.");
var app = builder.Build();
var seed = new Listing[] {
    new("scholarship","Scholarship","Tallafin karatu","Undergraduate study grant","Tallafin karatun digiri","For undergraduate students studying in Kano. Prepare your enrolment letter and a short personal statement.","Ga ɗaliban digiri a Kano. A tanadi takardar shaidar karatu da taƙaitaccen bayani game da kai.",new(2027,2,12)),
    new("training","Training","Horo","Digital skills for beginners","Koyon amfani da kwamfuta","A hands-on introduction to documents, spreadsheets and email for secondary school leavers.","Horo kan rubutu, lissafi da imel ga waɗanda suka kammala makarantar sakandare.",new(2027,3,5)),
    new("internship","Internship","Koyon aiki","Community research internship","Koyon aikin bincike a al’umma","For students interested in field interviews and education research. Prepare a one-page CV.","Ga ɗaliban da ke son tattaunawa da jama’a da binciken ilimi. A shirya CV mai shafi ɗaya.",new(2027,4,18))
};
if (!EF.IsDesignTime)
{
    if (!samples && string.IsNullOrWhiteSpace(database)) throw new InvalidOperationException("Set ConnectionStrings__Yaksa.");
    using var scope = app.Services.CreateScope();
    var db = scope.ServiceProvider.GetRequiredService<PortalDb>();
    if(!samples) await db.Database.MigrateAsync();
    if (app.Environment.IsDevelopment() && !await db.Listings.AnyAsync())
    {
        db.Listings.AddRange(seed);
        await db.SaveChangesAsync();
    }
    if(app.Environment.IsDevelopment()) await Discovery.Seed(db);
}
if (!EF.IsDesignTime) await app.MapAccounts();
var opportunities = app.MapGroup("/api/v1/opportunities");
opportunities.MapGet("", (PortalDb db,HttpRequest request)=>Discovery.List(db,request.Query));
opportunities.MapGet("/{slug}", (string slug,PortalDb db,HttpRequest request)=>Discovery.List(db,request.Query,slug));
app.Run();

record Listing([property:System.ComponentModel.DataAnnotations.Key] string Slug,
    string Category, string CategoryHa, string Title, string TitleHa,
    string Description, string DescriptionHa, DateOnly Closes);

