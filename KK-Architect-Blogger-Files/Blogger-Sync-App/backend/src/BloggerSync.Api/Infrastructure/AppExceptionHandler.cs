using BloggerSync.Application.Common;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BloggerSync.Api.Infrastructure;

/// <summary>Maps application exceptions to RFC 7807 ProblemDetails responses.</summary>
public class AppExceptionHandler(IProblemDetailsService problems, ILogger<AppExceptionHandler> logger) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(HttpContext http, Exception exception, CancellationToken ct)
    {
        var (status, title) = exception switch
        {
            NotFoundException => (StatusCodes.Status404NotFound, "Not found"),
            ConflictException => (StatusCodes.Status409Conflict, "Conflict"),
            BadRequestException => (StatusCodes.Status400BadRequest, "Bad request"),
            BloggerNotConnectedException => (StatusCodes.Status409Conflict, "Blogger not connected"),
            DbUpdateException => (StatusCodes.Status409Conflict, "Database conflict"),
            Google.GoogleApiException => (StatusCodes.Status502BadGateway, "Blogger API error"),
            _ => (StatusCodes.Status500InternalServerError, "Unexpected error")
        };

        if (status == StatusCodes.Status500InternalServerError) logger.LogError(exception, "Unhandled exception");

        var detail = exception switch
        {
            AppException => exception.Message,
            DbUpdateException => "The change conflicts with existing data (for example a duplicate slug).",
            Google.GoogleApiException g => g.Error?.Message ?? g.Message,
            _ => "Something went wrong. See the API log for details."
        };

        http.Response.StatusCode = status;
        return await problems.TryWriteAsync(new ProblemDetailsContext
        {
            HttpContext = http,
            Exception = exception,
            ProblemDetails = new ProblemDetails { Status = status, Title = title, Detail = detail }
        });
    }
}
