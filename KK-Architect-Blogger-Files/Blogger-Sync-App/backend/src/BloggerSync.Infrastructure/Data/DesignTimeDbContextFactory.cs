using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace BloggerSync.Infrastructure.Data;

/// <summary>Used by "dotnet ef" only. Override with the BLOGGERSYNC_CONNECTION environment variable.</summary>
public class DesignTimeDbContextFactory : IDesignTimeDbContextFactory<AppDbContext>
{
    public AppDbContext CreateDbContext(string[] args)
    {
        var cs = Environment.GetEnvironmentVariable("BLOGGERSYNC_CONNECTION")
                 ?? @"Server=(localdb)\MSSQLLocalDB;Database=BloggerSyncKb;Trusted_Connection=True;TrustServerCertificate=True";
        return new AppDbContext(new DbContextOptionsBuilder<AppDbContext>().UseSqlServer(cs).Options);
    }
}
