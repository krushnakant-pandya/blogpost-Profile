namespace BloggerSync.Domain.Enums;

public enum SyncDirection { Push = 0, Pull = 1, Revert = 2 }

public enum SyncResult { Success = 0, Failed = 1, Skipped = 2, Conflict = 3 }

/// <summary>Derived (not stored) sync state of a Page or Post.</summary>
public enum SyncState { NotSynced = 0, Synced = 1, Pending = 2, Error = 3 }

/// <summary>Result of comparing a local item with Blogger (needs a live Blogger read).</summary>
public enum CompareState
{
    /// <summary>Same on both sides.</summary>
    Synced = 0,
    /// <summary>Only here, or changed here and not pushed yet.</summary>
    Local = 1,
    /// <summary>On Blogger but not in the app.</summary>
    BlogOnly = 2,
    /// <summary>Changed on Blogger since the last sync; local copy unchanged.</summary>
    BlogChanged = 3,
    /// <summary>Changed on both sides since the last sync.</summary>
    Conflict = 4
}
