# Database scripts

The API creates and migrates the database by itself on startup (`Database:MigrateOnStartup`). Use these scripts when you want to create the database by hand, on another server, or without running the API.

| File | What it does |
|---|---|
| `01_create_database.sql` | Creates the `BloggerSyncKb` database if it does not exist. |
| `02_schema_and_seed.sql` | Tables, indexes and seed data (categories matching the Blogger theme labels, sample content). Generated from the EF Core migrations with `--idempotent`, so it is safe to run again. |
| `03_verify.sql` | Row counts to check the result. |

## Run against LocalDB

```powershell
sqlcmd -S "(localdb)\MSSQLLocalDB" -E -C -i 01_create_database.sql
sqlcmd -S "(localdb)\MSSQLLocalDB" -E -C -d BloggerSyncKb -i 02_schema_and_seed.sql
sqlcmd -S "(localdb)\MSSQLLocalDB" -E -C -d BloggerSyncKb -i 03_verify.sql
```

For a full SQL Server, replace the `-S` value (for example `-S .\SQLEXPRESS` or `-S myserver -U user -P ...`) and update `ConnectionStrings:Default` in `backend/src/BloggerSync.Api/appsettings.json`.

## Regenerating after a model change

From `backend/`:

```powershell
dotnet tool restore
dotnet ef migrations add <Name> -p src/BloggerSync.Infrastructure -s src/BloggerSync.Infrastructure -o Data/Migrations
dotnet ef migrations script --idempotent -p src/BloggerSync.Infrastructure -s src/BloggerSync.Infrastructure -o ../database/02_schema_and_seed.sql
```
