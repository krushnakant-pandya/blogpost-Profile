using BloggerSync.Application.Interfaces;
using BloggerSync.Application.Sync;
using BloggerSync.Infrastructure.Blogger;
using BloggerSync.Infrastructure.Data;
using BloggerSync.Infrastructure.Services;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace BloggerSync.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration config, string contentRoot)
    {
        services.AddDbContext<AppDbContext>(o => o.UseSqlServer(
            config.GetConnectionString("Default") ?? throw new InvalidOperationException("ConnectionStrings:Default is missing."),
            sql => sql.EnableRetryOnFailure(3)));

        services.Configure<BloggerOptions>(config.GetSection(BloggerOptions.Section));

        // Keys that encrypt the stored Google tokens. Losing this folder means reconnecting Blogger.
        var keysFolder = config["DataProtection:KeysFolder"] ?? Path.Combine(contentRoot, "App_Data", "keys");
        services.AddDataProtection()
            .SetApplicationName("BloggerSync")
            .PersistKeysToFileSystem(new DirectoryInfo(keysFolder));

        services.AddSingleton<EfTokenDataStore>();
        services.AddSingleton<BloggerAuthService>();
        services.AddSingleton<IBloggerAuthService>(sp => sp.GetRequiredService<BloggerAuthService>());
        services.AddScoped<IBloggerGateway, BloggerGateway>();
        services.AddScoped<IBloggerSyncService, BloggerSyncService>();
        services.AddScoped<IBloggerStatusService, BloggerStatusService>();

        services.AddScoped<ITaxonomyService, TaxonomyService>();
        services.AddScoped<IHierarchyService, HierarchyService>();
        services.AddScoped<IPageService, PageService>();
        services.AddScoped<IPostService, PostService>();
        services.AddScoped<IDashboardService, DashboardService>();
        return services;
    }
}
