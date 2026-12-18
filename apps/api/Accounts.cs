using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using System.Net.Mail;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;

record Credentials(string Login, string Password, string? Email, string? Code);
static class Accounts
{
    public static string? Phone(string? value)
    {
        var s = Regex.Replace(value ?? "", @"[\s()-]", "");
        if (s.StartsWith('0')) s = "+234" + s[1..];
        if (s.StartsWith("234")) s = "+" + s;
        return Regex.IsMatch(s, @"^\+234[789][0-9]{9}$") ? s : null;
    }
    static string Digest(string code) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(code)));
    static string Rotate(Account user)
    {
        var code = Convert.ToHexString(RandomNumberGenerator.GetBytes(16));
        user.RecoveryHash = Digest(code);
        return code;
    }
    public static void AddAccounts(this IServiceCollection services)
    {
        services.AddAuthorization();
        services.AddIdentity<Account,IdentityRole>(o=>{
            o.Password.RequiredLength = 12;
            o.Password.RequireDigit = o.Password.RequireUppercase = o.Password.RequireLowercase =
                o.Password.RequireNonAlphanumeric = false;
            o.Lockout.MaxFailedAccessAttempts = 5;
        }).AddEntityFrameworkStores<PortalDb>().AddDefaultTokenProviders();
        services.Configure<SecurityStampValidatorOptions>(o=>o.ValidationInterval=TimeSpan.Zero);
        services.ConfigureApplicationCookie(o=>{
            o.Cookie.Name="yaksa.session";
            o.Cookie.HttpOnly=true;
            o.Cookie.SameSite=SameSiteMode.Lax;
            o.ExpireTimeSpan=TimeSpan.FromHours(4);
            o.Events.OnRedirectToLogin=c=>{c.Response.StatusCode=401;return Task.CompletedTask;};
            o.Events.OnRedirectToAccessDenied=c=>{c.Response.StatusCode=403;return Task.CompletedTask;};
        });
        services.AddAntiforgery(o=>{o.HeaderName="X-Yaksa-CSRF";o.Cookie.Name="yaksa.csrf";});
        services.AddRateLimiter(o=>{
            o.RejectionStatusCode=429;
            o.AddFixedWindowLimiter("auth",l=>{l.PermitLimit=40;l.Window=TimeSpan.FromMinutes(1);});
        });
    }
    public static void Map(RouteGroupBuilder api)
    {
        api.MapGet("/csrf",(HttpContext ctx,IAntiforgery csrf)=>new{token=csrf.GetAndStoreTokens(ctx).RequestToken});
        api.MapPost("/register",Register).RequireRateLimiting("auth");
        api.MapPost("/login",Login).RequireRateLimiting("auth");
        api.MapPost("/recover",Recover).RequireRateLimiting("auth");
        api.MapPost("/logout",async (SignInManager<Account> sign)=>{
            await sign.SignOutAsync();return Results.Ok(new{});
        }).RequireAuthorization();
    }
    public static async Task<IResult> Register(Credentials input,UserManager<Account> users,SignInManager<Account> sign)
    {
        var phone=Phone(input.Login);
        var email=string.IsNullOrWhiteSpace(input.Email)?null:input.Email.Trim();
        if(phone==null || Seeder.IsOfficerLogin(phone) ||
           (email!=null && (!MailAddress.TryCreate(email,out var address)||address.Address!=email)) ||
           string.IsNullOrEmpty(input.Password)||input.Password.Length<12) return Results.BadRequest(new{error="registration"});
        var user=new Account{UserName=phone,PhoneNumber=phone,Email=email};
        var code=Rotate(user);
        try{
            if(email!=null && await users.FindByEmailAsync(email)!=null || !(await users.CreateAsync(user,input.Password)).Succeeded)
                return Results.BadRequest(new{error="registration"});
        }catch(DbUpdateException){return Results.Conflict(new{error="registration"});}
        await sign.SignInAsync(user,false);
        return Results.Ok(new{code});
    }
    static Task<Account?> Find(UserManager<Account> users,string? login) =>
        login?.Contains('@')==true ? users.FindByEmailAsync(login.Trim()) : users.FindByNameAsync(Phone(login)??"invalid");
    public static async Task<IResult> Login(Credentials input,UserManager<Account> users,SignInManager<Account> sign)
    {
        var user=await Find(users,input.Login);
        if(user==null || string.IsNullOrEmpty(input.Password) ||
           !(await sign.PasswordSignInAsync(user,input.Password,false,true)).Succeeded)
            return Results.BadRequest(new{error="login"});
        return Results.Ok(new{});
    }
    public static async Task<IResult> Recover(Credentials input,UserManager<Account> users)
    {
        var user=await Find(users,input.Login);
        if(user?.RecoveryHash==null || string.IsNullOrEmpty(input.Password) ||
            !CryptographicOperations.FixedTimeEquals(Convert.FromHexString(user.RecoveryHash),
            Convert.FromHexString(Digest(input.Code?.Trim()??"")))) return Results.BadRequest(new{error="recover"});
        var code=Rotate(user);
        var result=await users.ResetPasswordAsync(user,await users.GeneratePasswordResetTokenAsync(user),input.Password);
        return result.Succeeded?Results.Ok(new{code}):Results.BadRequest(new{error="recover"});
    }
}
