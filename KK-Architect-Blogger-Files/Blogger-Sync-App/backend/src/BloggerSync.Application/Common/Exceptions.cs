namespace BloggerSync.Application.Common;

/// <summary>Base for errors the API maps to ProblemDetails.</summary>
public abstract class AppException(string message) : Exception(message);

/// <summary>404.</summary>
public sealed class NotFoundException(string entity, object id) : AppException($"{entity} {id} was not found.");

/// <summary>409: the request conflicts with the current state (workflow rule, delete with children, duplicate slug).</summary>
public sealed class ConflictException(string message) : AppException(message);

/// <summary>400: invalid input not caught by model validation.</summary>
public sealed class BadRequestException(string message) : AppException(message);

/// <summary>Blogger is not configured or not connected.</summary>
public sealed class BloggerNotConnectedException(string message) : AppException(message);
