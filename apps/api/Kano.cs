// Kano local dates. Nigeria keeps UTC+1 all year. The backend checks may replace the clock.
static class Kano
{
    internal static TimeProvider Clock {get;set;}=TimeProvider.System;
    public static DateOnly Today=>Date(Clock.GetUtcNow().UtcDateTime);
    public static DateOnly Date(DateTime utc)=>DateOnly.FromDateTime(utc.AddHours(1));
}
