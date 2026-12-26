using BloggerSync.Domain.Entities;
using BloggerSync.Infrastructure.Data;
using Google.Apis.Json;
using Google.Apis.Util.Store;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace BloggerSync.Infrastructure.Blogger;

/// <summary>
/// Google token store backed by the BloggerTokens table. Values are encrypted with
/// ASP.NET Core Data Protection, so the database never holds a readable refresh token.
/// Uses its own scope because the OAuth flow outlives a request.
/// </summary>
public class EfTokenDataStore(IServiceScopeFactory scopes, IDataProtectionProvider protection) : IDataStore
{
    private readonly IDataProtector _protector = protection.CreateProtector("BloggerSync.GoogleTokens.v1");

    private static string KeyFor<T>(string key) => $"{typeof(T).FullName}-{key}";

    public async Task StoreAsync<T>(string key, T value)
    {
        using var scope = scopes.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var k = KeyFor<T>(key);
        var encrypted = _protector.Protect(NewtonsoftJsonSerializer.Instance.Serialize(value));
        var row = await db.BloggerTokens.FindAsync(k);
        if (row is null) db.BloggerTokens.Add(new BloggerToken { Key = k, Value = encrypted, UpdatedAt = DateTime.UtcNow });
        else { row.Value = encrypted; row.UpdatedAt = DateTime.UtcNow; }
        await db.SaveChangesAsync();
    }

    public async Task DeleteAsync<T>(string key)
    {
        using var scope = scopes.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        await db.BloggerTokens.Where(t => t.Key == KeyFor<T>(key)).ExecuteDeleteAsync();
    }

    public async Task<T> GetAsync<T>(string key)
    {
        using var scope = scopes.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var row = await db.BloggerTokens.AsNoTracking().FirstOrDefaultAsync(t => t.Key == KeyFor<T>(key));
        if (row is null) return default!;
        try
        {
            return NewtonsoftJsonSerializer.Instance.Deserialize<T>(_protector.Unprotect(row.Value));
        }
        catch (System.Security.Cryptography.CryptographicException)
        {
            // Keys were lost (e.g. keys folder deleted): treat as not connected.
            return default!;
        }
    }

    public async Task ClearAsync()
    {
        using var scope = scopes.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        await db.BloggerTokens.ExecuteDeleteAsync();
    }
}
