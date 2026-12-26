using BloggerSync.Application.Common;
using BloggerSync.Application.Dtos;
using BloggerSync.Application.Sync;
using BloggerSync.Application.Workflow;
using BloggerSync.Domain.Enums;
using BloggerSync.Infrastructure.Services;
using Microsoft.EntityFrameworkCore;

namespace BloggerSync.Tests;

public class CompareTests
{
    private static async Task<int> PublishedPostAsync(PostService posts, string title)
    {
        var dto = await posts.CreateAsync(new PostUpsertDto { TopicId = 11, Title = title, ContentHtml = "<p>Body</p>" }, default);
        await posts.TransitionAsync(dto.Id, WorkflowAction.Publish, null, default);
        return dto.Id;
    }

    [Fact]
    public async Task Compare_sorts_items_into_synced_local_blog_only_blog_changed_and_conflict()
    {
        using var t = new TestDb();
        var gw = new FakeGateway();
        var sync = Factory.Sync(t.Db, gw);
        var posts = new PostService(t.Db, sync);

        var synced = await PublishedPostAsync(posts, "Synced one");
        var blogChanged = await PublishedPostAsync(posts, "Edited on Blogger");
        var localChanged = await PublishedPostAsync(posts, "Edited here");
        var both = await PublishedPostAsync(posts, "Edited on both");

        string RemoteId(int id) => t.Db.Posts.AsNoTracking().Single(p => p.Id == id).BloggerPostId!;
        var later = DateTime.UtcNow.AddMinutes(5);
        foreach (var id in new[] { blogChanged, both })
            gw.Posts[RemoteId(id)] = gw.Posts[RemoteId(id)] with { Title = "Changed remotely", Updated = later };
        await t.Db.Posts.Where(p => p.Id == localChanged || p.Id == both)
            .ExecuteUpdateAsync(s => s.SetProperty(p => p.UpdatedAt, later), default);
        gw.Posts["remote-only"] = new RemoteItem("remote-only", "Written on Blogger", "<p>x</p>", [], "https://blog.test/r", false,
            DateTime.UtcNow, DateTime.UtcNow);

        var result = await sync.CompareAsync(default);

        CompareState StateOf(int id) => result.Items.Single(i => i.Kind == "post" && i.LocalId == id).State;
        Assert.Equal(CompareState.Synced, StateOf(synced));
        Assert.Equal(CompareState.BlogChanged, StateOf(blogChanged));
        Assert.Equal(CompareState.Local, StateOf(localChanged));
        Assert.Equal(CompareState.Conflict, StateOf(both));
        Assert.Equal(CompareState.Local, StateOf(1)); // seed draft, never pushed
        var blogOnly = Assert.Single(result.Items, i => i.State == CompareState.BlogOnly);
        Assert.Equal("remote-only", blogOnly.BloggerId);
        Assert.Null(blogOnly.LocalId);
        Assert.Equal(1, result.Counts.BlogOnly);
        Assert.Equal(1, result.Counts.Conflict);
    }

    [Fact]
    public async Task Item_missing_on_blogger_is_local()
    {
        using var t = new TestDb();
        var gw = new FakeGateway();
        var sync = Factory.Sync(t.Db, gw);
        var posts = new PostService(t.Db, sync);
        var id = await PublishedPostAsync(posts, "Deleted there");
        gw.Posts.Clear();

        var row = (await sync.CompareAsync(default)).Items.Single(i => i.LocalId == id && i.Kind == "post");

        Assert.Equal(CompareState.Local, row.State);
        Assert.Contains("Not found on Blogger", row.Detail);
    }

    [Fact]
    public async Task Manual_pull_imports_a_blog_only_post_and_then_it_is_synced()
    {
        using var t = new TestDb();
        var gw = new FakeGateway();
        var sync = Factory.Sync(t.Db, gw);
        gw.Posts["77"] = new RemoteItem("77", "From Blogger", "<p>Hi</p>", ["Cloud", "aws"], "https://blog.test/77", false,
            DateTime.UtcNow, DateTime.UtcNow);

        var pulled = await sync.PullPostAsync("77", default);

        Assert.Equal("Created", pulled.Result);
        var post = await t.Db.Posts.AsNoTracking().SingleAsync(p => p.Id == pulled.LocalId);
        Assert.Equal("From Blogger", post.Title);
        Assert.Equal(2, post.TopicId); // Cloud > General > General, from the label
        var row = (await sync.CompareAsync(default)).Items.Single(i => i.BloggerId == "77");
        Assert.Equal(CompareState.Synced, row.State);
    }

    [Fact]
    public async Task Manual_pull_overwrites_local_changes_but_keeps_the_topic()
    {
        using var t = new TestDb();
        var gw = new FakeGateway();
        var sync = Factory.Sync(t.Db, gw);
        var posts = new PostService(t.Db, sync);
        var id = await PublishedPostAsync(posts, "Original");
        var remoteId = t.Db.Posts.AsNoTracking().Single(p => p.Id == id).BloggerPostId!;
        var later = DateTime.UtcNow.AddMinutes(5);
        gw.Posts[remoteId] = gw.Posts[remoteId] with { Title = "Blogger title", Content = "<p>Blogger body</p>", Updated = later };
        await t.Db.Posts.Where(p => p.Id == id).ExecuteUpdateAsync(s => s
            .SetProperty(p => p.Title, "Local title").SetProperty(p => p.UpdatedAt, later), default);

        var pulled = await sync.PullPostAsync(remoteId, default);

        Assert.Equal("Updated", pulled.Result);
        Assert.Equal(id, pulled.LocalId);
        var post = await t.Db.Posts.AsNoTracking().SingleAsync(p => p.Id == id);
        Assert.Equal("Blogger title", post.Title);
        Assert.Equal("<p>Blogger body</p>", post.ContentHtml);
        Assert.Equal(11, post.TopicId);
    }

    [Fact]
    public async Task Manual_pull_of_unknown_id_is_not_found_and_needs_connection()
    {
        using var t = new TestDb();
        await Assert.ThrowsAsync<NotFoundException>(() => Factory.Sync(t.Db, new FakeGateway()).PullPageAsync("nope", default));
        await Assert.ThrowsAsync<BloggerNotConnectedException>(() =>
            Factory.Sync(t.Db, new FakeGateway(), connected: false).CompareAsync(default));
    }
}
