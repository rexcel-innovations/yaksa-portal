using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using System.Text.Json;

class Account : IdentityUser
{
    public string? RecoveryHash { get; set; }
}

record Student(string Name, DateOnly Birth, string Gender, string Address, string Ward,
    string School, string Category, string? Programme, string Level, int Admission, int? Graduation,
    string? StudentNumber, bool Indigenous, bool Enrolled, string? Guardian, string? GuardianPhone,
    bool Consent, string? Photo, string? Evidence)
{
    public static readonly string[] Categories =
        ["primary","secondary","islamiyya","tertiary","postgraduate","vocational"];
    public static DateOnly Today => DateOnly.FromDateTime(DateTime.UtcNow.AddHours(1));
    static bool Missing(string? s) => string.IsNullOrWhiteSpace(s) || s.Length > 160;
    public static bool InvalidImage(string? s) => !string.IsNullOrEmpty(s) &&
        (s.Length > 700000 || !s.StartsWith("data:image/jpeg;base64,/9j/", StringComparison.Ordinal) ||
        !Convert.TryFromBase64Chars(s.AsSpan(23), new byte[s.Length], out _));

    public string? Validate()
    {
        if (new[]{Name, Gender, Address, School, Level}.Any(Missing) ||
            Ward is not ("A" or "B") || !Categories.Contains(Category) ||
            Programme?.Length > 160 || StudentNumber?.Length > 160 ||
            Birth >= Today || Birth.Year < 1900 || Admission < Birth.Year || Admission > Today.Year ||
            Graduation < Admission || Graduation > Today.Year + 30) return "fields";
        if (!Indigenous || !Enrolled) return "eligibility";
        if (Birth.AddYears(18) > Today && (!Consent || Missing(Guardian) ||
            Accounts.Phone(GuardianPhone) is null)) return "guardian";
        if (InvalidImage(Photo) || InvalidImage(Evidence)) return "image";
        return null;
    }
}

class MembershipCase
{
    public string Id { get; set; } = null!;
    public string Profile { get; set; } = null!;
    public string State { get; set; } = "submitted";
    public string? Reason { get; set; }
    public DateTime Updated { get; set; }
    public Guid Version { get; set; } = Guid.NewGuid();
    public Student Read() => JsonSerializer.Deserialize<Student>(Profile)!;
}
class Member
{
    public int Id { get; set; }
    public string AccountId { get; set; } = null!;
    public DateTime Issued { get; set; }
    public DateOnly ReviewDue { get; set; }
    public string ApprovedProfile { get; set; } = null!;
    public bool Alumni { get; set; }
    public Guid Token { get; set; } = Guid.NewGuid();
    public string Number => $"YAKSA-{Issued.AddHours(1).Year}-{Id:D5}";
}
record CaseEvent(Guid Id, string CaseId, string ActorId, string Action, string? Method,
    string? Reason, DateTime At);
partial class PortalDb(DbContextOptions<PortalDb> options) : IdentityDbContext<Account>(options)
{
    public DbSet<Listing> Listings => Set<Listing>();
    public DbSet<MembershipCase> Cases => Set<MembershipCase>();
    public DbSet<Member> Members => Set<Member>();
    public DbSet<CaseEvent> History => Set<CaseEvent>();
    protected override void OnModelCreating(ModelBuilder b)
    {
        base.OnModelCreating(b);
        ConfigureProgrammes(b);
        ConfigureAccess(b);
        b.Entity<Publication>().Property(x=>x.Version).IsConcurrencyToken();
        b.Entity<EditorialLog>().HasIndex(x=>new{x.PublicationId,x.At});
        b.Entity<Account>().HasIndex(x=>x.NormalizedEmail).IsUnique();
        b.Entity<MembershipCase>().Property(x=>x.Version).IsConcurrencyToken();
        b.Entity<MembershipCase>().HasOne<Account>().WithOne().HasForeignKey<MembershipCase>(x=>x.Id);
        b.Entity<Member>().HasOne<MembershipCase>().WithOne().HasForeignKey<Member>(x=>x.AccountId);
        b.Entity<Member>().HasIndex(x=>x.Token).IsUnique();
        b.Entity<CaseEvent>().HasIndex(x=>new{x.CaseId,x.At});
    }
}
