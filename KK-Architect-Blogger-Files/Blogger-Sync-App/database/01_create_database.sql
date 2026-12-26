/*
  Blogger Sync KB: create the database.
  Run against the server (master), e.g.:
    sqlcmd -S "(localdb)\MSSQLLocalDB" -E -C -i 01_create_database.sql
*/
IF DB_ID(N'BloggerSyncKb') IS NULL
BEGIN
    CREATE DATABASE [BloggerSyncKb];
END
GO
