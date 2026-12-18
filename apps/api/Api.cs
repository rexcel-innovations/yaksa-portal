using System.Security.Claims;
using Microsoft.EntityFrameworkCore;
using Npgsql;

// Helpers shared by the endpoint files. Every error body is {error:"code"}.
static class Api
{
    public static string UserId(ClaimsPrincipal user)=>user.FindFirstValue(ClaimTypes.NameIdentifier)!;
    public static IResult Error(string error,int status=400)=>Results.Json(new{error},statusCode:status);
    public static IResult Stale()=>Error("stale",409);
    public static bool IsUniqueViolation(DbUpdateException ex)=>
        ex.InnerException is PostgresException{SqlState:PostgresErrorCodes.UniqueViolation};
}
