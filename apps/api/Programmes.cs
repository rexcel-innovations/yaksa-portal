using Microsoft.EntityFrameworkCore;
using System.Text.Json;
using System.Text.Json.Serialization;

record Question(string Label,string Kind,bool Required,string[] Choices);
record Rules(string Title,string Type,string Provider,string Source,string Level,string Route,
    string Audience,string Ward,string Gender,string Description,string Benefit,string Criteria,
    string Selection,string Repeat,int Months,int Intake,int Places,decimal Value,
    DateOnly Closes,Question[] Questions,string? Destination,string? TitleHa=null,
    string? DescriptionHa=null,string? BenefitHa=null,string? CriteriaHa=null, decimal Costs=0,decimal External=0,decimal InKind=0,
    DateOnly? Opens=null,DateOnly? Delivery=null,string? Objective=null,string? Documents=null);
class Programme
{
    public string Id {get;set;} = Guid.NewGuid().ToString("N");
    public string Owner {get;set;} = "";
    public string State {get;set;} = "proposed";
    public string Definition {get;set;} = "";
    public bool Paused {get;set;}
    public DateTime? Verified {get;set;}
    public Rules Read()=>JsonSerializer.Deserialize<Rules>(Definition)!;
}
record Bio(string Name,string School,string Level,string Ward,string Gender);
class Entry
{
    public Guid Id {get;set;}=Guid.NewGuid();
    public string ProgrammeId {get;set;}="";
    public string? UserId {get;set;}
    public string ApplicantKey {get;set;}="";
    public string CreatedBy {get;set;}="";
    public string Person {get;set;}="";
    public string Responses {get;set;}="";
    public DateTime Created {get;set;}=DateTime.UtcNow;
    public bool Consent {get;set;}
    public string State {get;set;}="submitted";
    public int? Score {get;set;}
    public Guid Version {get;set;}=Guid.NewGuid();
    public string Reference=>"YA-"+Id.ToString("N")[..16].ToUpperInvariant();
}
class Award
{
    public Guid Id {get;set;}
    public DateTime Granted {get;set;}=DateTime.UtcNow;
    public decimal Value {get;set;}
    public string Sponsor {get;set;}="";
    public string State {get;set;}="pending";
    public string? Evidence {get;set;}
    public bool Published {get;set;}
}
record Activity(Guid Id,string Actor,string? Recipient,string Subject,string Action,string Detail,DateTime At)
{
    public bool Seen {get;set;}
    public bool Private {get;set;}
}
record Bookmark(string UserId,string ProgrammeId);
class Graduate
{
    public string Id {get;set;}="";
    public Guid PublicId {get;set;}=Guid.NewGuid();
    public string Alias {get;set;}="";
    public string Qualification {get;set;}="";
    public string Profession {get;set;}="";
    public string Employment {get;set;}="";
    public bool Visible {get;set;}
    public bool ShowEmployment {get;set;}
    public bool Mentor {get;set;}
    public bool Volunteer {get;set;}
}
class Introduction
{
    public Guid Id {get;set;}=Guid.NewGuid();
    public string StudentId {get;set;}="";
    public string MentorId {get;set;}="";
    public string Topic {get;set;}="";
    public string State {get;set;}="requested";
    public string? Reply {get;set;}
}

partial class PortalDb
{
    public DbSet<Programme> Programmes=>Set<Programme>();
    public DbSet<Entry> Entries=>Set<Entry>();
    public DbSet<Award> Awards=>Set<Award>();
    public DbSet<Activity> Activities=>Set<Activity>();
    public DbSet<Bookmark> Bookmarks=>Set<Bookmark>();
    public DbSet<Graduate> Graduates=>Set<Graduate>();
    public DbSet<Introduction> Introductions=>Set<Introduction>();
    static void ConfigureProgrammes(ModelBuilder b)
    {
        b.Entity<ReviewItem>().HasIndex(x=>new{x.Subject,x.Kind,x.Revision}).IsUnique();
        b.Entity<ReviewItem>().Property(x=>x.Token).IsConcurrencyToken();
        b.Entity<ReviewStep>().HasIndex(x=>x.Item);
        b.Entity<Entry>().HasIndex(e=>new{e.ProgrammeId,e.ApplicantKey}).IsUnique();
        b.Entity<Entry>().HasOne<Programme>().WithMany().HasForeignKey(e=>e.ProgrammeId);
        b.Entity<Entry>().Property(e=>e.Version).IsConcurrencyToken();
        b.Entity<Award>().HasOne<Entry>().WithOne().HasForeignKey<Award>(a=>a.Id);
        b.Entity<Programme>().Property(p=>p.State).IsConcurrencyToken();
        b.Entity<Activity>().HasIndex(e=>new{e.Recipient,e.At});
        b.Entity<Bookmark>().HasKey(x=>new{x.UserId,x.ProgrammeId});
        b.Entity<Graduate>().HasIndex(x=>x.PublicId).IsUnique();
        b.Entity<Introduction>().HasIndex(x=>new{x.StudentId,x.MentorId}).IsUnique();
        b.Entity<Introduction>().Property(x=>x.State).IsConcurrencyToken();
    }
}

class ReviewItem
{
    public Guid Id {get;set;}=Guid.NewGuid();
    public string Subject {get;set;}="";
    public string Author {get;set;}="";
    public string Kind {get;set;}="programme";
    public int Revision {get;set;}
    public string Payload {get;set;}="";
    public string Stage {get;set;}="draft";
    public Guid Token {get;set;}=Guid.NewGuid();
    public decimal Threshold {get;set;}
    public DateTime? Due {get;set;}
    public DateTime? Release {get;set;}
    public DateTime? DelegateUntil {get;set;}
    public int Alert {get;set;}
}
record ReviewStep(Guid Id,Guid Item,string Actor,string Office,string Before,string After,string Action,string Reason,DateTime At);
partial class PortalDb
{
    public DbSet<ReviewItem> Reviews=>Set<ReviewItem>();
    public DbSet<ReviewStep> Steps=>Set<ReviewStep>();
}
