using System.Runtime.CompilerServices;
using BloggerSync.Application.Interfaces;
using BloggerSync.Application.Sync;
using BloggerSync.Infrastructure.Blogger;
using BloggerSync.Infrastructure.Data;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;

namespace BloggerSync.Tests;

/// <summary>SQLite in-memory database with the real model and seed data.</summary>
public sealed class TestDb : IDisposable
{
    private readonly SqliteConnection _connection = new("DataSource=:memory:");
    public AppDbContext Db { get; }

    public TestDb()
    {
        _connection.Open();
        Db = new AppDbContext(new DbContextOptionsBuilder<AppDbContext>().UseSqlite(_connection).Options);
        Db.Database.EnsureCreated();
    }

    public void Dispose()
    {
        Db.Dispose();
        _connection.Dispose();
    }
}

public sealed class FakeAuth(bool connected = true) : IBloggerAuthService
{
    public bool IsConfigured => true;
    public Task<bool> IsConnectedAsync(CancellationToken ct) => Task.FromResult(connected);
    public string GetConnectUrl(string state) => "https://example.test/auth?state=" + state;
    public Task ExchangeCodeAsync(string code, CancellationToken ct) => Task.CompletedTask;
    public Task DisconnectAsync(CancellationToken ct) => Task.CompletedTask;
}

/// <summary>In-memory Blogger.</summary>
public sealed class FakeGateway : IBloggerGateway
{
    public Dictionary<string, RemoteItem> Posts { get; } = new();
    public Dictionary<string, RemoteItem> Pages { get; } = new();
    public bool Fail { get; set; }
    private int _next = 1000;

    private void ThrowIfFailing()
    {
        if (Fail) throw new Google.GoogleApiException("blogger", "Simulated Blogger outage");
    }

    private RemoteItem Save(Dictionary<string, RemoteItem> store, string? id, RemoteItemInput input, bool? draft = null)
    {
        ThrowIfFailing();
        id ??= (_next++).ToString();
        var existing = store.GetValueOrDefault(id);
        var item = new RemoteItem(id, input.Title, input.Content, input.Labels, $"https://blog.test/{id}",
            draft ?? existing?.IsDraft ?? input.AsDraft, existing?.Published ?? DateTime.UtcNow, DateTime.UtcNow);
        store[id] = item;
        return item;
    }

    private RemoteItem SetDraft(Dictionary<string, RemoteItem> store, string id, bool draft)
    {
        ThrowIfFailing();
        var item = store[id] with { IsDraft = draft, Updated = DateTime.UtcNow };
        store[id] = item;
        return item;
    }

    public Task<RemoteBlog> GetBlogAsync(CancellationToken ct) => Task.FromResult(new RemoteBlog("1", "Test blog", "https://blog.test", 10, 2));
    public Task<RemoteItem> InsertPostAsync(RemoteItemInput i, CancellationToken ct) => Task.FromResult(Save(Posts, null, i));
    public Task<RemoteItem> UpdatePostAsync(string id, RemoteItemInput i, CancellationToken ct) => Task.FromResult(Save(Posts, id, i));
    public Task<RemoteItem> PublishPostAsync(string id, CancellationToken ct) => Task.FromResult(SetDraft(Posts, id, false));
    public Task<RemoteItem> RevertPostAsync(string id, CancellationToken ct) => Task.FromResult(SetDraft(Posts, id, true));
    public Task DeletePostAsync(string id, CancellationToken ct) { Posts.Remove(id); return Task.CompletedTask; }
    public Task<RemoteItem?> GetPostAsync(string id, CancellationToken ct) { ThrowIfFailing(); return Task.FromResult(Posts.GetValueOrDefault(id)); }
    public async IAsyncEnumerable<RemoteItem> ListPostsAsync(bool fetchBodies, [EnumeratorCancellation] CancellationToken ct)
    {
        foreach (var p in Posts.Values.ToList()) { await Task.Yield(); yield return p; }
    }
    public Task<RemoteItem> InsertPageAsync(RemoteItemInput i, CancellationToken ct) => Task.FromResult(Save(Pages, null, i));
    public Task<RemoteItem> UpdatePageAsync(string id, RemoteItemInput i, CancellationToken ct) => Task.FromResult(Save(Pages, id, i));
    public Task<RemoteItem> PublishPageAsync(string id, CancellationToken ct) => Task.FromResult(SetDraft(Pages, id, false));
    public Task<RemoteItem> RevertPageAsync(string id, CancellationToken ct) => Task.FromResult(SetDraft(Pages, id, true));
    public Task DeletePageAsync(string id, CancellationToken ct) { Pages.Remove(id); return Task.CompletedTask; }
    public Task<RemoteItem?> GetPageAsync(string id, CancellationToken ct) { ThrowIfFailing(); return Task.FromResult(Pages.GetValueOrDefault(id)); }
    public async IAsyncEnumerable<RemoteItem> ListPagesAsync(bool fetchBodies, [EnumeratorCancellation] CancellationToken ct)
    {
        foreach (var p in Pages.Values.ToList()) { await Task.Yield(); yield return p; }
    }
}

public static class Factory
{
    public static BloggerSyncService Sync(AppDbContext db, IBloggerGateway gateway, bool connected = true) =>
        new(db, gateway, new FakeAuth(connected), Options.Create(new BloggerOptions { BlogId = "1", ClientId = "x", ClientSecret = "y" }),
            NullLogger<BloggerSyncService>.Instance);
}
