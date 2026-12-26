using BloggerSync.Application.Common;
using BloggerSync.Application.Sync;
using BloggerSync.Application.Workflow;
using BloggerSync.Domain;
using BloggerSync.Domain.Enums;

namespace BloggerSync.Tests;

public class WorkflowRulesTests
{
    [Theory]
    [InlineData(ContentStatus.Draft, WorkflowAction.SaveDraft, ContentStatus.Draft)]
    [InlineData(ContentStatus.Draft, WorkflowAction.Submit, ContentStatus.Submitted)]
    [InlineData(ContentStatus.Draft, WorkflowAction.Publish, ContentStatus.Published)]
    [InlineData(ContentStatus.Submitted, WorkflowAction.SaveDraft, ContentStatus.Draft)]
    [InlineData(ContentStatus.Submitted, WorkflowAction.Publish, ContentStatus.Published)]
    [InlineData(ContentStatus.Published, WorkflowAction.Update, ContentStatus.Published)]
    [InlineData(ContentStatus.Published, WorkflowAction.RevertToDraft, ContentStatus.Draft)]
    public void Allowed_transitions(ContentStatus from, WorkflowAction action, ContentStatus expected) =>
        Assert.Equal(expected, WorkflowRules.Apply(from, action));

    [Theory]
    [InlineData(ContentStatus.Draft, WorkflowAction.RevertToDraft)]
    [InlineData(ContentStatus.Draft, WorkflowAction.Update)]
    [InlineData(ContentStatus.Submitted, WorkflowAction.Submit)]
    [InlineData(ContentStatus.Published, WorkflowAction.Submit)]
    [InlineData(ContentStatus.Published, WorkflowAction.SaveDraft)]
    [InlineData(ContentStatus.Published, WorkflowAction.Publish)]
    public void Disallowed_transitions_throw_conflict(ContentStatus from, WorkflowAction action) =>
        Assert.Throws<ConflictException>(() => WorkflowRules.Apply(from, action));
}

public class SlugTests
{
    [Theory]
    [InlineData("Hello, .NET World!", "hello-net-world")]
    [InlineData("  Café   Déjà vu ", "cafe-deja-vu")]
    [InlineData("!!!", "item")]
    public void Slugify(string input, string expected) => Assert.Equal(expected, SlugHelper.Slugify(input));

    [Fact]
    public async Task MakeUnique_appends_counter()
    {
        var taken = new HashSet<string> { "a", "a-2" };
        Assert.Equal("a-3", await SlugHelper.MakeUniqueAsync("a", s => Task.FromResult(taken.Contains(s))));
    }
}

public class LabelMapperTests
{
    private static readonly TopicPath ArchGeneral = new(1, "Architecture", "architecture", "General", "general", "General", "general");
    private static readonly TopicPath ArchDotnet = new(11, "Architecture", "architecture", ".NET", "dotnet", "General", "general");
    private static readonly TopicPath CloudAzure = new(20, "Cloud", "cloud", "Azure", "azure", "Landing zones", "landing-zones");
    private static readonly TopicPath Uncat = new(KnownIds.UncategorizedTopicId, "Uncategorized", "uncategorized", "Uncategorized", "uncategorized", "Uncategorized", "uncategorized");
    private static readonly TopicPath[] All = [ArchGeneral, ArchDotnet, CloudAzure, Uncat];

    [Fact]
    public void Build_skips_general_and_dedupes() =>
        Assert.Equal(["Architecture", ".NET", "csharp"], LabelMapper.BuildLabels(ArchDotnet, ["csharp", "architecture"]));

    [Fact]
    public void Build_full_path() =>
        Assert.Equal(["Cloud", "Azure", "Landing zones", "x"], LabelMapper.BuildLabels(CloudAzure, ["x"]));

    [Fact]
    public void Build_uncategorized_emits_only_tags() =>
        Assert.Equal(["x"], LabelMapper.BuildLabels(Uncat, ["x"]));

    [Fact]
    public void Resolve_picks_most_specific_and_keeps_other_labels_as_tags()
    {
        var r = LabelMapper.Resolve(["architecture", ".NET", "csharp"], All);
        Assert.Equal(11, r.TopicId);
        Assert.Equal(["csharp"], r.Tags);
    }

    [Fact]
    public void Resolve_falls_back_to_general()
    {
        var r = LabelMapper.Resolve(["Cloud", "AWS"], [.. All, new TopicPath(2, "Cloud", "cloud", "General", "general", "General", "general")]);
        Assert.Equal(2, r.TopicId);
        Assert.Equal(["AWS"], r.Tags);
    }

    [Fact]
    public void Resolve_without_match_goes_to_uncategorized()
    {
        var r = LabelMapper.Resolve(["Cooking"], All);
        Assert.Equal(KnownIds.UncategorizedTopicId, r.TopicId);
        Assert.False(r.Matched);
        Assert.Equal(["Cooking"], r.Tags);
    }

    [Fact]
    public void Round_trip_labels_resolve_to_same_topic()
    {
        var labels = LabelMapper.BuildLabels(CloudAzure, ["tips"]);
        Assert.Equal(CloudAzure.TopicId, LabelMapper.Resolve(labels, All).TopicId);
    }
}

public class HierarchyMarkerTests
{
    private static readonly TopicPath Path = new(20, "Cloud", "cloud", "Azure", "azure", "Landing zones", "landing-zones");

    [Fact]
    public void Add_then_find()
    {
        var html = HierarchyMarker.Add("<p>x</p>", Path);
        Assert.StartsWith("<!--kb:topic=cloud/azure/landing-zones-->", html);
        Assert.Equal(20, HierarchyMarker.Find(html, [Path])!.TopicId);
    }

    [Fact]
    public void Add_replaces_existing_marker_and_strip_removes_it()
    {
        var html = HierarchyMarker.Add(HierarchyMarker.Add("<p>x</p>", Path), Path);
        Assert.Single(System.Text.RegularExpressions.Regex.Matches(html, "kb:topic"));
        Assert.Equal("<p>x</p>", HierarchyMarker.Strip(html));
    }

    [Fact]
    public void Missing_marker_returns_null() => Assert.Null(HierarchyMarker.Find("<p>x</p>", [Path]));
}

public class SyncStateTests
{
    private static readonly DateTime T = new(2026, 1, 1, 0, 0, 0, DateTimeKind.Utc);

    [Fact] public void Draft_never_synced() => Assert.Equal(SyncState.NotSynced, SyncStateCalculator.Calculate(null, ContentStatus.Draft, null, T, null));
    [Fact] public void Published_never_synced_is_pending() => Assert.Equal(SyncState.Pending, SyncStateCalculator.Calculate(null, ContentStatus.Published, null, T, null));
    [Fact] public void Edited_after_sync_is_pending() => Assert.Equal(SyncState.Pending, SyncStateCalculator.Calculate("1", ContentStatus.Published, T, T.AddMinutes(1), null));
    [Fact] public void Synced() => Assert.Equal(SyncState.Synced, SyncStateCalculator.Calculate("1", ContentStatus.Published, T, T, null));
    [Fact] public void Error_wins() => Assert.Equal(SyncState.Error, SyncStateCalculator.Calculate("1", ContentStatus.Published, T, T, "boom"));
}
