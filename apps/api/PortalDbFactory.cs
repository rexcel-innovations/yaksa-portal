using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

class PortalDbFactory : IDesignTimeDbContextFactory<PortalDb>
{
    public PortalDb CreateDbContext(string[] args) =>
        new(new DbContextOptionsBuilder<PortalDb>()
            .UseNpgsql(Environment.GetEnvironmentVariable("ConnectionStrings__Yaksa"))
            .Options);
}
