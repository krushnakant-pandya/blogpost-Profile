namespace BloggerSync.Domain.Entities;

public interface IHasCreatedAt { DateTime CreatedAt { get; set; } }

public interface IHasUpdatedAt { DateTime UpdatedAt { get; set; } }
