using System.Text.Json;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

// All seed data lives here. Startup runs the seeder after migrations and before serving requests.
// Each step inserts only what is missing, so running it again changes nothing.
static class Seeder
{
    // Fictional officer logins 08000000001–015. Development only, with Demo:OfficerPassword.
    public static readonly (string Phone,string Role)[] Officers=[
        ("+2348000000001",Roles.Officer),("+2348000000002",Roles.Officer),
        ("+2348000000003",Roles.AcademicDirector),("+2348000000004",Roles.Committee),
        ("+2348000000005",Roles.President),("+2348000000006",Roles.Trustee),
        ("+2348000000007",Roles.SecretaryGeneral),("+2348000000008",Roles.FinancialSecretary),
        ("+2348000000009",Roles.AssistantSecretary),("+2348000000010",Roles.WelfareOfficer),
        ("+2348000000011",Roles.SportsDirector),("+2348000000012",Roles.SocialDirector),
        ("+2348000000013",Roles.PublicRelations),("+2348000000014",Roles.Editor),
        ("+2348000000015",Roles.Admin)];

    // Fictional students: a returned case, an active member, an alumnus and a case awaiting review.
    static readonly (string Phone,string State,string Name,string Gender)[] Students=[
        ("+2348000000021","changes","Demo Returned Student","Female"),
        ("+2348000000022","approved","Demo Active Member","Male"),
        ("+2348000000023","alumni","Demo Alumnus","Female"),
        ("+2348000000024","submitted","Demo New Applicant","Male")];

    // Nobody may register a number the seeder owns.
    public static bool IsDemoLogin(string phone)=>Officers.Any(o=>o.Phone==phone)||Students.Any(s=>s.Phone==phone);

    public static async Task RunAsync(IServiceProvider services)
    {
        await using var scope=services.CreateAsyncScope();
        var sp=scope.ServiceProvider;
        var db=sp.GetRequiredService<PortalDb>();
        var config=sp.GetRequiredService<IConfiguration>();
        var development=sp.GetRequiredService<IHostEnvironment>().IsDevelopment();
        var password=config["Demo:OfficerPassword"];
        // One transaction: a failed seed leaves nothing behind. The lock also blocks access changes.
        await using var tx=await db.Database.BeginTransactionAsync();
        await db.Database.ExecuteSqlAsync($"SELECT pg_advisory_xact_lock({Access.ChangeLock})");
        if(development)await Programmes(db);
        if(development&&!string.IsNullOrEmpty(password)){
            var officers=await OfficerAccounts(sp.GetRequiredService<UserManager<Account>>(),
                sp.GetRequiredService<RoleManager<IdentityRole>>(),password);
            await FirstGrants(db,officers);
            await DemoStudents(db,sp.GetRequiredService<UserManager<Account>>(),password,officers[Officers[0].Phone]);
            await DemoProposals(db,config,officers[Officers[2].Phone]);
            await DemoEvent(db,officers[Officers[13].Phone]);
        }else await AccessBootstrap(db,config);
        await db.SaveChangesAsync();
        await tx.CommitAsync();
    }

    static async Task Programmes(PortalDb db)
    {
        foreach(var (slug,rules) in Listings(Student.Today)){
            if(await db.Programmes.AnyAsync(p=>p.Id==slug))continue;
            db.Programmes.Add(new(){Id=slug,State="published",Definition=JsonSerializer.Serialize(rules)});
        }
    }

    // A published event for the stakeholder session in which the Editor corrects an event date.
    static async Task DemoEvent(PortalDb db,string editor)
    {
        if(await db.Publications.AnyAsync(p=>p.Id=="demo-event"))return;
        var copy=JsonSerializer.Serialize(new Copy(Title:"Study skills day",TitleHa:"Ranar dabarun karatu",
            Body:"Sample event. Students share study tips and plans for exams.",
            BodyHa:"Taron gwaji. Ɗalibai za su tattauna dabarun karatu da shirin jarabawa.",
            Date:Kano.Today.AddDays(14),Venue:"Demo hall, Yakasai",Source:"Demo data for the editor session"));
        var now=DateTime.UtcNow;
        var row=new Publication{Id="demo-event",Kind="event",Draft=copy,Live=copy,Updated=now,Published=now,Version=Guid.NewGuid()};
        db.Publications.Add(row);
        db.EditorialLogs.Add(new(Guid.NewGuid(),row.Id,editor,"publish",now,row.Version));
        Access.Record(db,"seed","content.publish",row.Id);
    }

    static async Task<Dictionary<string,string>> OfficerAccounts(UserManager<Account> users,RoleManager<IdentityRole> roles,string password)
    {
        var ids=new Dictionary<string,string>();
        foreach(var (phone,role) in Officers){
            if(!await roles.RoleExistsAsync(role))await roles.CreateAsync(new(role));
            var user=await users.FindByNameAsync(phone);
            if(user!=null){
                if(!await users.IsInRoleAsync(user,role))throw new InvalidOperationException("Demo officer number already taken");
            }else{
                user=new Account{UserName=phone,PhoneNumber=phone};
                if(!(await users.CreateAsync(user,password)).Succeeded || !(await users.AddToRoleAsync(user,role)).Succeeded)
                    throw new InvalidOperationException("Unable to seed demo officers. Check password length.");
            }
            ids[phone]=user.Id;
        }
        return ids;
    }

    // Only a first grant. A revoked or expired grant is never renewed here.
    static async Task FirstGrants(PortalDb db,Dictionary<string,string> officers)
    {
        var now=DateTime.UtcNow;
        foreach(var (phone,role) in Officers){
            var id=officers[phone];
            if(await db.Mandates.AnyAsync(x=>x.AccountId==id&&x.Kind=="grant"))continue;
            db.Add(new Mandate{AccountId=id,Kind="grant",Title=role,Starts=now,Ends=now.AddYears(1),Authority="Development bootstrap"});
            Access.Record(db,"bootstrap","grant."+role,id);
        }
    }

    static async Task DemoStudents(PortalDb db,UserManager<Account> users,string password,string officer)
    {
        var now=DateTime.UtcNow;
        foreach(var (phone,state,name,gender) in Students){
            var user=await users.FindByNameAsync(phone);
            if(user==null){
                user=new Account{UserName=phone,PhoneNumber=phone};
                if(!(await users.CreateAsync(user,password)).Succeeded)throw new InvalidOperationException("Unable to seed demo students.");
            }
            if(await db.Cases.AnyAsync(c=>c.Id==user.Id))continue;
            var alumnus=state=="alumni";
            var profile=new Student(name,new DateOnly(alumnus?2001:2005,3,1),gender,"Demo Street, Yakasai","A",
                alumnus?"Demo University":"Demo Secondary School",alumnus?"tertiary":"secondary",alumnus?"Education":null,
                alumnus?"Graduate":"SS2",alumnus?2021:2022,alumnus?2025:2026,null,true,true,null,null,false,null,null);
            var reason=state=="changes"?"Add your school name exactly as it appears on your school ID.":alumnus?"Graduated in 2025.":null;
            db.Cases.Add(new(){Id=user.Id,Profile=JsonSerializer.Serialize(profile),State=state,Reason=reason,Updated=now.AddDays(-1)});
            db.History.Add(new(Guid.NewGuid(),user.Id,user.Id,"submitted",null,null,now.AddDays(-30)));
            if(state=="changes")db.History.Add(new(Guid.NewGuid(),user.Id,officer,"changes","physical",reason,now.AddDays(-1)));
            else if(state!="submitted"){
                db.History.Add(new(Guid.NewGuid(),user.Id,officer,"approved","physical",null,now.AddDays(-29)));
                db.Members.Add(new(){AccountId=user.Id,Issued=now.AddDays(-29),ReviewDue=Kano.Today.AddYears(1),
                    ApprovedProfile=JsonSerializer.Serialize(profile),Alumni=alumnus});
            }
            if(alumnus){
                db.History.Add(new(Guid.NewGuid(),user.Id,officer,"alumni","physical",reason,now.AddDays(-1)));
                db.Graduates.Add(new(){Id=user.Id,Alias=name,Qualification="BSc Education",Profession="Teacher",
                    Employment="Demo Secondary School",Visible=true,ShowEmployment=true,Mentor=true,Volunteer=true});
            }
            Access.Record(db,"seed","membership."+state,user.Id);
        }
    }

    // A draft proposal and a withdrawn programme by the Academic Director. Neither is public.
    static async Task DemoProposals(PortalDb db,IConfiguration config,string director)
    {
        var threshold=config.GetValue("Governance:BoardThresholdNaira",500000m);
        var today=Kano.Today;
        var now=DateTime.UtcNow;
        if(!await db.Reviews.AnyAsync(r=>r.Subject=="demo-draft")){
            var draft=new ReviewItem{Subject="demo-draft",Author=director,Revision=1,Threshold=threshold,
                Payload=JsonSerializer.Serialize(Proposal("Exam preparation classes","Azuzuwan shirin jarabawa","exams",
                    "Weekend revision classes for secondary students before final exams.",
                    "Darussan bita na ƙarshen mako ga ɗaliban sakandare kafin jarabawar ƙarshe.",
                    "Ten revision sessions and practice papers.","Darussan bita goma da takardun gwaji.",
                    "Secondary students in their final year.","Ɗaliban sakandare a shekarar ƙarshe.",today))};
            db.Reviews.Add(draft);
            db.Steps.Add(new(Guid.NewGuid(),draft.Id,director,Roles.AcademicDirector,"draft","draft","save","Demo draft",now));
        }
        if(!await db.Programmes.AnyAsync(p=>p.Id=="demo-withdrawn")){
            var rules=Proposal("Holiday reading club","Ƙungiyar karatu ta hutu","training",
                "A reading club during the school holiday. This round was withdrawn.",
                "Ƙungiyar karatu a lokacin hutun makaranta. An janye wannan zagaye.",
                "Books to borrow and weekly reading sessions.","Littattafan aro da zaman karatu na mako-mako.",
                "Secondary students in Kano.","Ɗaliban sakandare a Kano.",today);
            db.Programmes.Add(new(){Id="demo-withdrawn",Owner=director,State="withdrawn",Definition=JsonSerializer.Serialize(rules)});
            var item=new ReviewItem{Subject="demo-withdrawn",Author=director,Revision=1,Threshold=threshold,Stage="withdrawn",
                Payload=JsonSerializer.Serialize(rules)};
            db.Reviews.Add(item);
            db.Steps.Add(new(Guid.NewGuid(),item.Id,director,Roles.AcademicDirector,"published","withdrawn","withdraw","Demo withdrawal",now));
        }
    }

    // A complete proposal, so the Academic Director can edit and submit it.
    static Rules Proposal(string title,string titleHa,string type,string description,string descriptionHa,
        string benefit,string benefitHa,string criteria,string criteriaHa,DateOnly today)=>
        new(Title:title,Type:type,Provider:"YAKSA Academic Office",Source:"association",Level:"secondary",Route:"hosted",
            Audience:"public",Ward:"",Gender:"",Description:description,Benefit:benefit,Criteria:criteria,
            Selection:"merit",Repeat:"allow",Months:0,Intake:40,Places:20,Value:5000,Closes:today.AddDays(45),
            Questions:[new("Which subjects do you need? / Waɗanne darussa kake buƙata?","text",true,[])],Destination:null,
            TitleHa:titleHa,DescriptionHa:descriptionHa,BenefitHa:benefitHa,CriteriaHa:criteriaHa,
            Opens:today,Delivery:today.AddDays(90),Objective:"Help secondary students prepare for the next stage of school.");

    // Outside demo mode: one Access Administrator from configuration, only if none was ever granted.
    static async Task AccessBootstrap(PortalDb db,IConfiguration config)
    {
        if(config["Access:BootstrapAccountId"] is not {Length:>0} key ||
            await db.Mandates.AnyAsync(x=>x.Kind=="grant"&&x.Title==Roles.Admin))return;
        var now=DateTime.UtcNow;
        var authority=config["Access:BootstrapReference"];
        var end=config.GetValue<DateTimeOffset?>("Access:BootstrapUntil");
        if(string.IsNullOrWhiteSpace(authority)||end==null||end<=now||!await db.Users.AnyAsync(x=>x.Id==key))
            throw new InvalidOperationException("Check the access bootstrap account, expiry and authority reference.");
        db.Add(new Mandate{AccountId=key,Kind="grant",Title=Roles.Admin,Starts=now,Ends=end.Value.UtcDateTime,Authority=authority});
        Access.Record(db,"bootstrap","grant."+Roles.Admin,key);
    }

    // Fictional demo listings. Closing dates count from the Kano date on the day of seeding.
    static (string Slug,Rules Rules)[] Listings(DateOnly today)=>[
        ("scholarship",Listing("Undergraduate study grant","Tallafin karatun digiri","scholarship","Kano Scholars Fund",
            "undergraduate","external",false,
            "For undergraduate students studying in Kano. Prepare your enrolment letter and a short personal statement.",
            "Ga ɗaliban digiri a Kano. A tanadi takardar shaidar karatu da taƙaitaccen bayani game da kai.",
            "Tuition and textbook support for one academic session.","Tallafin kuɗin makaranta da littattafai na shekara ɗaya.",
            "Current undergraduates at a recognised institution in Kano.","Ɗaliban digiri a makarantar da aka amince da ita a Kano.",
            today.AddDays(60))),
        ("training",Listing("Digital skills for beginners","Koyon amfani da kwamfuta","training","YAKSA Computer Academy",
            "secondary","hosted",false,
            "A hands-on introduction to documents, spreadsheets and email for secondary school leavers.",
            "Horo kan rubutu, lissafi da imel ga waɗanda suka kammala makarantar sakandare.",
            "Six guided computer sessions and access to a practice lab.","Darussan kwamfuta shida da damar yin atisaye.",
            "Secondary school leavers with little or no computer experience.","Waɗanda suka kammala sakandare ba tare da ƙwarewa a kwamfuta ba.",
            today.AddDays(75))),
        ("internship",Listing("Community research internship","Koyon aikin bincike a al’umma","internship","Kano Learning Lab",
            "undergraduate","hosted",true,
            "For students interested in field interviews and education research. Prepare a one-page CV.",
            "Ga ɗaliban da ke son tattaunawa da jama’a da binciken ilimi. A shirya CV mai shafi ɗaya.",
            "Fieldwork supervision and a transport allowance.","Jagoranci a aikin bincike da alawus na sufuri.",
            "Undergraduates available for four weeks of interviews in Kano.","Ɗaliban digiri da za su iya yin hira da jama’a a Kano na makonni huɗu.",
            today.AddDays(120))),
        ("education-fellowship",Listing("Education research fellowship","Tallafin binciken ilimi","fellowship","Kano Learning Lab",
            "postgraduate","external",true,
            "Prepare a research proposal and a letter from your supervisor.",
            "Shirya tsarin bincike da wasiƙa daga mai kula da bincikenka.",
            "Research mentorship and a small project grant.","Jagoranci da ƙaramin tallafin bincike.",
            "Postgraduate students studying access to education.","Ɗaliban digiri na gaba masu bincike kan samun ilimi.",
            today.AddDays(150))),
        ("past-grant",Listing("School supplies grant","Tallafin kayan makaranta","scholarship","Kano Scholars Fund",
            "secondary","external",false,
            "This round has ended. No further submissions are accepted.",
            "An rufe wannan zagaye. Ba a karɓar ƙarin buƙatu.",
            "Books and stationery.","Littattafai da kayan rubutu.",
            "Secondary students in Kano.","Ɗaliban sakandare a Kano.",
            today.AddDays(-30)))];

    static Rules Listing(string title,string titleHa,string type,string provider,string level,string route,bool members,
        string description,string descriptionHa,string benefit,string benefitHa,string criteria,string criteriaHa,DateOnly closes)=>
        new(Title:title,Type:type,Provider:provider,Source:"association",Level:level,Route:route,
            Audience:members?"member":"public",Ward:"",Gender:"",Description:description,Benefit:benefit,Criteria:criteria,
            Selection:"committee",Repeat:"allow",Months:0,Intake:300,Places:50,Value:0,Closes:closes,
            Questions:route=="hosted"?[new("Why are you applying? / Me ya sa kake nema?","text",true,[]),
                new("Supporting image / Takarda","image",false,[])]:[],
            Destination:null,TitleHa:titleHa,DescriptionHa:descriptionHa,BenefitHa:benefitHa,CriteriaHa:criteriaHa);
}
