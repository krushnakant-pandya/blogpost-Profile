using BloggerSync.Application.Common;
using BloggerSync.Domain.Enums;

namespace BloggerSync.Application.Workflow;

public enum WorkflowAction { SaveDraft, Submit, Publish, Update, RevertToDraft }

/// <summary>
/// Editorial workflow shared by Pages and Posts (mirrors Blogger's editor buttons):
///   Draft     -> save-draft, submit, publish
///   Submitted -> save-draft (back to Draft), publish
///   Published -> update (re-push), revert-to-draft
/// </summary>
public static class WorkflowRules
{
    private static readonly Dictionary<ContentStatus, WorkflowAction[]> Allowed = new()
    {
        [ContentStatus.Draft] = [WorkflowAction.SaveDraft, WorkflowAction.Submit, WorkflowAction.Publish],
        [ContentStatus.Submitted] = [WorkflowAction.SaveDraft, WorkflowAction.Publish],
        [ContentStatus.Published] = [WorkflowAction.Update, WorkflowAction.RevertToDraft],
    };

    public static IReadOnlyList<WorkflowAction> AllowedActions(ContentStatus status) => Allowed[status];

    public static bool IsAllowed(ContentStatus status, WorkflowAction action) => Allowed[status].Contains(action);

    /// <summary>Returns the status after <paramref name="action"/>, or throws ConflictException.</summary>
    public static ContentStatus Apply(ContentStatus status, WorkflowAction action)
    {
        if (!IsAllowed(status, action))
            throw new ConflictException($"'{ToApiName(action)}' is not allowed while the item is {status}.");

        return action switch
        {
            WorkflowAction.SaveDraft => ContentStatus.Draft,
            WorkflowAction.Submit => ContentStatus.Submitted,
            WorkflowAction.Publish => ContentStatus.Published,
            WorkflowAction.Update => ContentStatus.Published,
            WorkflowAction.RevertToDraft => ContentStatus.Draft,
            _ => throw new ArgumentOutOfRangeException(nameof(action))
        };
    }

    public static string ToApiName(WorkflowAction action) => action switch
    {
        WorkflowAction.SaveDraft => "save-draft",
        WorkflowAction.Submit => "submit",
        WorkflowAction.Publish => "publish",
        WorkflowAction.Update => "update",
        WorkflowAction.RevertToDraft => "revert-to-draft",
        _ => action.ToString()
    };
}
