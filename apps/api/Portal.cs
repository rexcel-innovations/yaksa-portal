using Microsoft.AspNetCore.Antiforgery;

// The HTTP pipeline, in order. Program.cs and the backend checks both use it.
static class Portal
{
    public static void UsePortal(this WebApplication app)
    {
        app.UseRateLimiter();
        app.UseAuthentication();
        app.Use(Access.Authorize); // officer roles come only from current grants
        app.UseAuthorization();

        var member=app.MapGroup("/api/v1/member");
        member.AddEndpointFilter(async (ctx,next)=>{
            var http=ctx.HttpContext;
            http.Response.Headers.CacheControl="private, no-store";
            if(HttpMethods.IsPost(http.Request.Method) &&
                !await http.RequestServices.GetRequiredService<IAntiforgery>().IsRequestValidAsync(http))
                return Results.BadRequest(new{error="csrf"});
            return await next(ctx);
        });
        Accounts.Map(member);
        Access.Map(member);
        Reviews.Map(member);
        Editorial.Map(member);
        Opportunities.Map(member);
        Discovery.Map(app.MapGroup("/api/v1/opportunities"));
    }
}
