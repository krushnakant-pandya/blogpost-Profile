using BloggerSync.Application.Dtos;
using BloggerSync.Application.Sync;
using BloggerSync.Application.Workflow;
using BloggerSync.Domain;
using BloggerSync.Domain.Enums;
using BloggerSync.Infrastructure.Services;
using Microsoft.EntityFrameworkCore;

namespace BloggerSync.Tests;

public class SyncServiceTests
{
    // Seed: topic 11 = Architecture > .NET > General; topic 2 = Cloud > General > General.

    private static async Task<int> NewPostAsync(PostService posts, int topicId = 11, string title = "Hello")
    {
        var dto = await posts.CreateAsync(new PostUpsertDto { TopicId = topicId, Title = title, ContentHtml = "<p>Body</p>", Tags = ["csharp"] }, default);
        return dto.Id;
    }

    [Fact]
    public async Task Publish_pushes_labels_and_marker_and_becomes_synced()
    {
        using var t = new TestDb();
        var gw = new FakeGateway();
        var posts = new PostService(t.Db, Factory.Sync(t.Db, gw));
        var id = await NewPostAsync(posts);

        var result = await posts.TransitionAsync(id, WorkflowAction.Publish, null, default);

        Assert.Equal(ContentStatus.Published, result.Status);
        Assert.Equal(SyncState.Synced, result.SyncState);
        var remote = Assert.Single(gw.Posts.Values);
        Assert.Equal(["Architecture", ".NET", "csharp"], remote.Labels);
        Assert.StartsWith("<!--kb:topic=architecture/dotnet/general-->", remote.Content);
        Assert.False(remote.IsDraft);
        Assert.Equal(remote.Id, result.BloggerPostId);
        Assert.DoesNotContain("kb:topic", result.ContentHtml);
    }

    [Fact]
    public async Task Revert_to_draft_reverts_on_blogger()
    {
        using var t = new TestDb();
        var gw = new FakeGateway();
        var posts = new PostService(t.Db, Factory.Sync(t.Db, gw));
        var id = await NewPostAsync(posts);
        await posts.TransitionAsync(id, WorkflowAction.Publish, null, default);

        var result = await posts.TransitionAsync(id, WorkflowAction.RevertToDraft, null, default);

        Assert.Equal(ContentStatus.Draft, result.Status);
        Assert.True(gw.Posts[result.BloggerPostId!].IsDraft);
    }

    [Fact]
    public async Task Failed_push_keeps_published_and_records_error()
    {
        using var t = new TestDb();
        var gw = new FakeGateway { Fail = true };
        var posts = new PostService(t.Db, Factory.Sync(t.Db, gw));
        var id = await NewPostAsync(posts);

        var result = await posts.TransitionAsync(id, WorkflowAction.Publish, null, default);

        Assert.Equal(ContentStatus.Published, result.Status);
        Assert.Equal(SyncState.Error, result.SyncState);
        Assert.Contains("outage", result.SyncError);
    }

    [Fact]
    public async Task Not_connected_publish_stays_pending_without_error()
    {
        using var t = new TestDb();
        var posts = new PostService(t.Db, Factory.Sync(t.Db, new FakeGateway(), connected: false));
        var id = await NewPostAsync(posts);

        var result = await posts.TransitionAsync(id, WorkflowAction.Publish, null, default);

        Assert.Equal(SyncState.Pending, result.SyncState);
        Assert.Null(result.SyncError);
    }

    [Fact]
    public async Task Pull_keeps_local_topic_for_known_post()
    {
        using var t = new TestDb();
        var gw = new FakeGateway();
        var sync = Factory.Sync(t.Db, gw);
        var posts = new PostService(t.Db, sync);
        var id = await NewPostAsync(posts, topicId: 11);
        var published = await posts.TransitionAsync(id, WorkflowAction.Publish, null, default);

        // Someone edits the post on Blogger and changes its labels to Cloud.
        await Task.Delay(1100);
        var remote = gw.Posts[published.BloggerPostId!];
        gw.Posts[remote.Id] = remote with { Title = "Edited on Blogger", Labels = ["Cloud", "news-tag"], Updated = DateTime.UtcNow.AddSeconds(5) };

        var summary = await sync.PullAllAsync(default);

        Assert.Equal(1, summary.Updated);
        t.Db.ChangeTracker.Clear();
        var local = await t.Db.Posts.SingleAsync(p => p.Id == id);
        Assert.Equal(11, local.TopicId);                       // hierarchy unchanged
        Assert.Equal("Edited on Blogger", local.Title);
        Assert.Equal("Cloud,news-tag", local.Tags);             // non-hierarchy labels become tags
    }

    [Fact]
    public async Task Pull_detects_conflict_when_both_sides_changed()
    {
        using var t = new TestDb();
        var gw = new FakeGateway();
        var sync = Factory.Sync(t.Db, gw);
        var posts = new PostService(t.Db, sync);
        var id = await NewPostAsync(posts);
        var published = await posts.TransitionAsync(id, WorkflowAction.Publish, null, default);

        await Task.Delay(1100);
        var local = await t.Db.Posts.SingleAsync(p => p.Id == id);
        local.Title = "Local edit";
        await t.Db.SaveChangesAsync();
        var remote = gw.Posts[published.BloggerPostId!];
        gw.Posts[remote.Id] = remote with { Title = "Remote edit", Updated = DateTime.UtcNow.AddSeconds(5) };

        var summary = await sync.PullAllAsync(default);

        Assert.Equal(1, summary.Conflicts);
        t.Db.ChangeTracker.Clear();
        Assert.Equal("Local edit", (await t.Db.Posts.SingleAsync(p => p.Id == id)).Title);
    }

    [Fact]
    public async Task Pull_new_items_are_placed_by_labels_marker_or_uncategorized()
    {
        using var t = new TestDb();
        var gw = new FakeGateway();
        gw.Posts["p1"] = new RemoteItem("p1", "Labelled", "<p>a</p>", ["Cloud", "aws"], "https://blog.test/p1", false, DateTime.UtcNow, DateTime.UtcNow);
        gw.Posts["p2"] = new RemoteItem("p2", "Unknown", "<p>b</p>", ["Cooking"], "https://blog.test/p2", true, null, DateTime.UtcNow);
        gw.Pages["g1"] = new RemoteItem("g1", "Marked page", "<!--kb:topic=architecture/dotnet/general--><p>c</p>", [], "https://blog.test/g1", false, null, DateTime.UtcNow);
        gw.Pages["g2"] = new RemoteItem("g2", "Plain page", "<p>d</p>", [], "https://blog.test/g2", false, null, DateTime.UtcNow);

        var summary = await Factory.Sync(t.Db, gw).PullAllAsync(default);

        Assert.Equal(4, summary.Created);
        var p1 = await t.Db.Posts.SingleAsync(p => p.BloggerPostId == "p1");
        Assert.Equal(2, p1.TopicId);
        Assert.Equal("aws", p1.Tags);
        Assert.Equal(ContentStatus.Published, p1.Status);
        var p2 = await t.Db.Posts.SingleAsync(p => p.BloggerPostId == "p2");
        Assert.Equal(KnownIds.UncategorizedTopicId, p2.TopicId);
        Assert.Equal(ContentStatus.Draft, p2.Status);
        var g1 = await t.Db.Pages.SingleAsync(p => p.BloggerPageId == "g1");
        Assert.Equal(11, g1.TopicId);
        Assert.Equal("<p>c</p>", g1.ContentHtml);
        Assert.Equal(KnownIds.UncategorizedTopicId, (await t.Db.Pages.SingleAsync(p => p.BloggerPageId == "g2")).TopicId);

        // Imported items read as Synced, and a second pull changes nothing.
        Assert.Equal(SyncState.Synced, SyncStateCalculator.Calculate(p1));
        var again = await Factory.Sync(t.Db, gw).PullAllAsync(default);
        Assert.Equal(0, again.Created + again.Updated);
        Assert.Equal(4, again.Unchanged);
    }

    [Fact]
    public async Task Renaming_a_subcategory_marks_synced_items_pending_and_push_all_fixes_labels()
    {
        using var t = new TestDb();
        var gw = new FakeGateway();
        var sync = Factory.Sync(t.Db, gw);
        var posts = new PostService(t.Db, sync);
        var id = await NewPostAsync(posts, topicId: 11);
        await NewPostAsync(posts, topicId: 2, title: "Other");       // never synced: not affected
        await posts.TransitionAsync(id, WorkflowAction.Publish, null, default);
        await Task.Delay(1100);

        var taxonomy = new TaxonomyService(t.Db);
        var change = await taxonomy.UpdateSubCategoryAsync(11,
            new SubCategoryUpsertDto { CategoryId = 1, Name = "dotnet", IsActive = true }, default);

        Assert.Equal(1, change.ResyncNeeded);
        t.Db.ChangeTracker.Clear();
        Assert.Equal(SyncState.Pending, (await posts.GetAsync(id, default)).SyncState);

        var summary = await sync.PushAllAsync(default);
        Assert.Equal(1, summary.Pushed);
        Assert.Contains("dotnet", Assert.Single(gw.Posts.Values).Labels);
        t.Db.ChangeTracker.Clear();
        Assert.Equal(SyncState.Synced, (await posts.GetAsync(id, default)).SyncState);
    }

    [Fact]
    public async Task Moving_a_synced_post_makes_it_pending()
    {
        using var t = new TestDb();
        var posts = new PostService(t.Db, Factory.Sync(t.Db, new FakeGateway()));
        var id = await NewPostAsync(posts);
        await posts.TransitionAsync(id, WorkflowAction.Publish, null, default);
        await Task.Delay(1100);

        var result = await posts.MoveAsync(new MoveContentDto { Ids = [id], TopicId = 2 }, default);

        Assert.Equal(1, result.ResyncNeeded);
        t.Db.ChangeTracker.Clear();
        Assert.Equal(SyncState.Pending, (await posts.GetAsync(id, default)).SyncState);
    }
}
