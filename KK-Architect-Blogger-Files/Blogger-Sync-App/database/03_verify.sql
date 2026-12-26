/* Quick check after running 02_schema_and_seed.sql. */
SET NOCOUNT ON;
SELECT 'Categories' AS [Table], COUNT(*) AS [Rows] FROM dbo.Categories
UNION ALL SELECT 'SubCategories', COUNT(*) FROM dbo.SubCategories
UNION ALL SELECT 'Topics', COUNT(*) FROM dbo.Topics
UNION ALL SELECT 'Pages', COUNT(*) FROM dbo.Pages
UNION ALL SELECT 'Posts', COUNT(*) FROM dbo.Posts
UNION ALL SELECT 'Migrations', COUNT(*) FROM dbo.__EFMigrationsHistory;
GO
