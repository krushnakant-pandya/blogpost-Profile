IF OBJECT_ID(N'[__EFMigrationsHistory]') IS NULL
BEGIN
    CREATE TABLE [__EFMigrationsHistory] (
        [MigrationId] nvarchar(150) NOT NULL,
        [ProductVersion] nvarchar(32) NOT NULL,
        CONSTRAINT [PK___EFMigrationsHistory] PRIMARY KEY ([MigrationId])
    );
END;
GO

BEGIN TRANSACTION;
IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261226070407_InitialCreate'
)
BEGIN
    CREATE TABLE [BloggerTokens] (
        [Key] nvarchar(200) NOT NULL,
        [Value] nvarchar(max) NOT NULL,
        [UpdatedAt] datetime2 NOT NULL,
        CONSTRAINT [PK_BloggerTokens] PRIMARY KEY ([Key])
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261226070407_InitialCreate'
)
BEGIN
    CREATE TABLE [Categories] (
        [Id] int NOT NULL IDENTITY,
        [Name] nvarchar(100) NOT NULL,
        [Slug] nvarchar(120) NOT NULL,
        [Description] nvarchar(1000) NULL,
        [DisplayOrder] int NOT NULL,
        [IsActive] bit NOT NULL,
        [CreatedAt] datetime2 NOT NULL,
        CONSTRAINT [PK_Categories] PRIMARY KEY ([Id])
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261226070407_InitialCreate'
)
BEGIN
    CREATE TABLE [SyncLogs] (
        [Id] bigint NOT NULL IDENTITY,
        [StartedAt] datetime2 NOT NULL,
        [Direction] int NOT NULL,
        [EntityType] nvarchar(20) NOT NULL,
        [EntityId] int NULL,
        [Result] int NOT NULL,
        [Message] nvarchar(2000) NULL,
        CONSTRAINT [PK_SyncLogs] PRIMARY KEY ([Id])
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261226070407_InitialCreate'
)
BEGIN
    CREATE TABLE [SubCategories] (
        [Id] int NOT NULL IDENTITY,
        [CategoryId] int NOT NULL,
        [Name] nvarchar(100) NOT NULL,
        [Slug] nvarchar(120) NOT NULL,
        [Description] nvarchar(1000) NULL,
        [DisplayOrder] int NOT NULL,
        [IsActive] bit NOT NULL,
        [CreatedAt] datetime2 NOT NULL,
        CONSTRAINT [PK_SubCategories] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_SubCategories_Categories_CategoryId] FOREIGN KEY ([CategoryId]) REFERENCES [Categories] ([Id]) ON DELETE NO ACTION
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261226070407_InitialCreate'
)
BEGIN
    CREATE TABLE [Topics] (
        [Id] int NOT NULL IDENTITY,
        [SubCategoryId] int NOT NULL,
        [Name] nvarchar(100) NOT NULL,
        [Slug] nvarchar(120) NOT NULL,
        [Description] nvarchar(1000) NULL,
        [DisplayOrder] int NOT NULL,
        [IsActive] bit NOT NULL,
        [CreatedAt] datetime2 NOT NULL,
        CONSTRAINT [PK_Topics] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_Topics_SubCategories_SubCategoryId] FOREIGN KEY ([SubCategoryId]) REFERENCES [SubCategories] ([Id]) ON DELETE NO ACTION
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261226070407_InitialCreate'
)
BEGIN
    CREATE TABLE [Pages] (
        [Id] int NOT NULL IDENTITY,
        [TopicId] int NOT NULL,
        [Title] nvarchar(250) NOT NULL,
        [Slug] nvarchar(120) NOT NULL,
        [ContentHtml] nvarchar(max) NOT NULL,
        [Summary] nvarchar(1000) NULL,
        [DisplayOrder] int NOT NULL,
        [Status] int NOT NULL,
        [BloggerPageId] nvarchar(64) NULL,
        [BloggerUrl] nvarchar(500) NULL,
        [LastSyncedAt] datetime2 NULL,
        [SyncError] nvarchar(2000) NULL,
        [CreatedAt] datetime2 NOT NULL,
        [UpdatedAt] datetime2 NOT NULL,
        CONSTRAINT [PK_Pages] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_Pages_Topics_TopicId] FOREIGN KEY ([TopicId]) REFERENCES [Topics] ([Id]) ON DELETE NO ACTION
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261226070407_InitialCreate'
)
BEGIN
    CREATE TABLE [Posts] (
        [Id] int NOT NULL IDENTITY,
        [TopicId] int NOT NULL,
        [Title] nvarchar(250) NOT NULL,
        [Slug] nvarchar(120) NOT NULL,
        [ContentHtml] nvarchar(max) NOT NULL,
        [Excerpt] nvarchar(1000) NULL,
        [Tags] nvarchar(500) NULL,
        [Status] int NOT NULL,
        [PublishedAt] datetime2 NULL,
        [BloggerPostId] nvarchar(64) NULL,
        [BloggerUrl] nvarchar(500) NULL,
        [LastSyncedAt] datetime2 NULL,
        [SyncError] nvarchar(2000) NULL,
        [CreatedAt] datetime2 NOT NULL,
        [UpdatedAt] datetime2 NOT NULL,
        CONSTRAINT [PK_Posts] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_Posts_Topics_TopicId] FOREIGN KEY ([TopicId]) REFERENCES [Topics] ([Id]) ON DELETE NO ACTION
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261226070407_InitialCreate'
)
BEGIN
    IF EXISTS (SELECT * FROM [sys].[identity_columns] WHERE [name] IN (N'Id', N'CreatedAt', N'Description', N'DisplayOrder', N'IsActive', N'Name', N'Slug') AND [object_id] = OBJECT_ID(N'[Categories]'))
        SET IDENTITY_INSERT [Categories] ON;
    EXEC(N'INSERT INTO [Categories] ([Id], [CreatedAt], [Description], [DisplayOrder], [IsActive], [Name], [Slug])
    VALUES (1, ''2026-01-01T00:00:00.0000000Z'', N''Solution and enterprise architecture'', 1, CAST(1 AS bit), N''Architecture'', N''architecture''),
    (2, ''2026-01-01T00:00:00.0000000Z'', N''Cloud platforms and cloud-native design'', 2, CAST(1 AS bit), N''Cloud'', N''cloud''),
    (3, ''2026-01-01T00:00:00.0000000Z'', N''AI & Machine learning'', 3, CAST(1 AS bit), N''AI'', N''ai''),
    (4, ''2026-01-01T00:00:00.0000000Z'', N''Enterprise Integration'', 4, CAST(1 AS bit), N''Integration'', N''integration''),
    (5, ''2026-01-01T00:00:00.0000000Z'', N''Business Intelligence'', 5, CAST(1 AS bit), N''BI'', N''bi''),
    (6, ''2026-01-01T00:00:00.0000000Z'', N''Build, release and operations'', 6, CAST(1 AS bit), N''DevOps'', N''devops''),
    (7, ''2026-01-01T00:00:00.0000000Z'', N''Application and cloud security'', 7, CAST(1 AS bit), N''Security'', N''security''),
    (8, ''2026-01-01T00:00:00.0000000Z'', N''Delivery and engineering management'', 8, CAST(1 AS bit), N''Management'', N''management''),
    (9, ''2026-01-01T00:00:00.0000000Z'', N''News and announcements'', 9, CAST(1 AS bit), N''News'', N''news''),
    (10, ''2026-01-01T00:00:00.0000000Z'', N''Content pulled from Blogger waiting to be placed'', 999, CAST(1 AS bit), N''Uncategorized'', N''uncategorized'')');
    IF EXISTS (SELECT * FROM [sys].[identity_columns] WHERE [name] IN (N'Id', N'CreatedAt', N'Description', N'DisplayOrder', N'IsActive', N'Name', N'Slug') AND [object_id] = OBJECT_ID(N'[Categories]'))
        SET IDENTITY_INSERT [Categories] OFF;
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261226070407_InitialCreate'
)
BEGIN
    IF EXISTS (SELECT * FROM [sys].[identity_columns] WHERE [name] IN (N'Id', N'CategoryId', N'CreatedAt', N'Description', N'DisplayOrder', N'IsActive', N'Name', N'Slug') AND [object_id] = OBJECT_ID(N'[SubCategories]'))
        SET IDENTITY_INSERT [SubCategories] ON;
    EXEC(N'INSERT INTO [SubCategories] ([Id], [CategoryId], [CreatedAt], [Description], [DisplayOrder], [IsActive], [Name], [Slug])
    VALUES (1, 1, ''2026-01-01T00:00:00.0000000Z'', NULL, 0, CAST(1 AS bit), N''General'', N''general''),
    (2, 2, ''2026-01-01T00:00:00.0000000Z'', NULL, 0, CAST(1 AS bit), N''General'', N''general''),
    (3, 3, ''2026-01-01T00:00:00.0000000Z'', NULL, 0, CAST(1 AS bit), N''General'', N''general''),
    (4, 4, ''2026-01-01T00:00:00.0000000Z'', NULL, 0, CAST(1 AS bit), N''General'', N''general''),
    (5, 5, ''2026-01-01T00:00:00.0000000Z'', NULL, 0, CAST(1 AS bit), N''General'', N''general''),
    (6, 6, ''2026-01-01T00:00:00.0000000Z'', NULL, 0, CAST(1 AS bit), N''General'', N''general''),
    (7, 7, ''2026-01-01T00:00:00.0000000Z'', NULL, 0, CAST(1 AS bit), N''General'', N''general''),
    (8, 8, ''2026-01-01T00:00:00.0000000Z'', NULL, 0, CAST(1 AS bit), N''General'', N''general''),
    (9, 9, ''2026-01-01T00:00:00.0000000Z'', NULL, 0, CAST(1 AS bit), N''General'', N''general''),
    (10, 10, ''2026-01-01T00:00:00.0000000Z'', NULL, 0, CAST(1 AS bit), N''Uncategorized'', N''uncategorized''),
    (11, 1, ''2026-01-01T00:00:00.0000000Z'', NULL, 1, CAST(1 AS bit), N''.NET'', N''dotnet''),
    (12, 1, ''2026-01-01T00:00:00.0000000Z'', NULL, 2, CAST(1 AS bit), N''TypeScript'', N''typescript''),
    (13, 1, ''2026-01-01T00:00:00.0000000Z'', NULL, 3, CAST(1 AS bit), N''JavaScript'', N''javascript''),
    (14, 1, ''2026-01-01T00:00:00.0000000Z'', NULL, 4, CAST(1 AS bit), N''HTML'', N''html'')');
    IF EXISTS (SELECT * FROM [sys].[identity_columns] WHERE [name] IN (N'Id', N'CategoryId', N'CreatedAt', N'Description', N'DisplayOrder', N'IsActive', N'Name', N'Slug') AND [object_id] = OBJECT_ID(N'[SubCategories]'))
        SET IDENTITY_INSERT [SubCategories] OFF;
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261226070407_InitialCreate'
)
BEGIN
    IF EXISTS (SELECT * FROM [sys].[identity_columns] WHERE [name] IN (N'Id', N'CreatedAt', N'Description', N'DisplayOrder', N'IsActive', N'Name', N'Slug', N'SubCategoryId') AND [object_id] = OBJECT_ID(N'[Topics]'))
        SET IDENTITY_INSERT [Topics] ON;
    EXEC(N'INSERT INTO [Topics] ([Id], [CreatedAt], [Description], [DisplayOrder], [IsActive], [Name], [Slug], [SubCategoryId])
    VALUES (1, ''2026-01-01T00:00:00.0000000Z'', NULL, 0, CAST(1 AS bit), N''General'', N''general'', 1),
    (2, ''2026-01-01T00:00:00.0000000Z'', NULL, 0, CAST(1 AS bit), N''General'', N''general'', 2),
    (3, ''2026-01-01T00:00:00.0000000Z'', NULL, 0, CAST(1 AS bit), N''General'', N''general'', 3),
    (4, ''2026-01-01T00:00:00.0000000Z'', NULL, 0, CAST(1 AS bit), N''General'', N''general'', 4),
    (5, ''2026-01-01T00:00:00.0000000Z'', NULL, 0, CAST(1 AS bit), N''General'', N''general'', 5),
    (6, ''2026-01-01T00:00:00.0000000Z'', NULL, 0, CAST(1 AS bit), N''General'', N''general'', 6),
    (7, ''2026-01-01T00:00:00.0000000Z'', NULL, 0, CAST(1 AS bit), N''General'', N''general'', 7),
    (8, ''2026-01-01T00:00:00.0000000Z'', NULL, 0, CAST(1 AS bit), N''General'', N''general'', 8),
    (9, ''2026-01-01T00:00:00.0000000Z'', NULL, 0, CAST(1 AS bit), N''General'', N''general'', 9),
    (10, ''2026-01-01T00:00:00.0000000Z'', NULL, 0, CAST(1 AS bit), N''Uncategorized'', N''uncategorized'', 10),
    (11, ''2026-01-01T00:00:00.0000000Z'', NULL, 0, CAST(1 AS bit), N''General'', N''general'', 11),
    (12, ''2026-01-01T00:00:00.0000000Z'', NULL, 0, CAST(1 AS bit), N''General'', N''general'', 12),
    (13, ''2026-01-01T00:00:00.0000000Z'', NULL, 0, CAST(1 AS bit), N''General'', N''general'', 13),
    (14, ''2026-01-01T00:00:00.0000000Z'', NULL, 0, CAST(1 AS bit), N''General'', N''general'', 14)');
    IF EXISTS (SELECT * FROM [sys].[identity_columns] WHERE [name] IN (N'Id', N'CreatedAt', N'Description', N'DisplayOrder', N'IsActive', N'Name', N'Slug', N'SubCategoryId') AND [object_id] = OBJECT_ID(N'[Topics]'))
        SET IDENTITY_INSERT [Topics] OFF;
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261226070407_InitialCreate'
)
BEGIN
    IF EXISTS (SELECT * FROM [sys].[identity_columns] WHERE [name] IN (N'Id', N'BloggerPageId', N'BloggerUrl', N'ContentHtml', N'CreatedAt', N'DisplayOrder', N'LastSyncedAt', N'Slug', N'Status', N'Summary', N'SyncError', N'Title', N'TopicId', N'UpdatedAt') AND [object_id] = OBJECT_ID(N'[Pages]'))
        SET IDENTITY_INSERT [Pages] ON;
    EXEC(N'INSERT INTO [Pages] ([Id], [BloggerPageId], [BloggerUrl], [ContentHtml], [CreatedAt], [DisplayOrder], [LastSyncedAt], [Slug], [Status], [Summary], [SyncError], [Title], [TopicId], [UpdatedAt])
    VALUES (1, NULL, NULL, N''<h2>Principles</h2><ol><li>Prefer simple designs</li><li>Make decisions reversible</li></ol>'', ''2026-01-01T00:00:00.0000000Z'', 1, NULL, N''sample-architecture-principles'', 0, N''A sample evergreen page created by the seed data.'', NULL, N''Sample: architecture principles'', 1, ''2026-01-01T00:00:00.0000000Z'')');
    IF EXISTS (SELECT * FROM [sys].[identity_columns] WHERE [name] IN (N'Id', N'BloggerPageId', N'BloggerUrl', N'ContentHtml', N'CreatedAt', N'DisplayOrder', N'LastSyncedAt', N'Slug', N'Status', N'Summary', N'SyncError', N'Title', N'TopicId', N'UpdatedAt') AND [object_id] = OBJECT_ID(N'[Pages]'))
        SET IDENTITY_INSERT [Pages] OFF;
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261226070407_InitialCreate'
)
BEGIN
    IF EXISTS (SELECT * FROM [sys].[identity_columns] WHERE [name] IN (N'Id', N'BloggerPostId', N'BloggerUrl', N'ContentHtml', N'CreatedAt', N'Excerpt', N'LastSyncedAt', N'PublishedAt', N'Slug', N'Status', N'SyncError', N'Tags', N'Title', N'TopicId', N'UpdatedAt') AND [object_id] = OBJECT_ID(N'[Posts]'))
        SET IDENTITY_INSERT [Posts] ON;
    EXEC(N'INSERT INTO [Posts] ([Id], [BloggerPostId], [BloggerUrl], [ContentHtml], [CreatedAt], [Excerpt], [LastSyncedAt], [PublishedAt], [Slug], [Status], [SyncError], [Tags], [Title], [TopicId], [UpdatedAt])
    VALUES (1, NULL, NULL, N''<h2>Why start modular</h2><p>This is <strong>sample</strong> content created by the seed data.</p><ul><li>Clear module boundaries</li><li>One deployment</li></ul>'', ''2026-01-01T00:00:00.0000000Z'', N''A sample draft post created by the seed data. Edit or delete it.'', NULL, NULL, N''sample-choosing-a-modular-monolith'', 0, NULL, N''Sample,Design'', N''Sample: choosing a modular monolith'', 1, ''2026-01-01T00:00:00.0000000Z''),
    (2, NULL, NULL, N''<p>Sample content for review. Replace it with your own.</p><blockquote>Seed data example.</blockquote>'', ''2026-01-01T00:00:00.0000000Z'', N''A sample post waiting for review.'', NULL, NULL, N''sample-landing-zone-checklist'', 1, NULL, N''Sample'', N''Sample: landing zone checklist'', 2, ''2026-01-01T00:00:00.0000000Z'')');
    IF EXISTS (SELECT * FROM [sys].[identity_columns] WHERE [name] IN (N'Id', N'BloggerPostId', N'BloggerUrl', N'ContentHtml', N'CreatedAt', N'Excerpt', N'LastSyncedAt', N'PublishedAt', N'Slug', N'Status', N'SyncError', N'Tags', N'Title', N'TopicId', N'UpdatedAt') AND [object_id] = OBJECT_ID(N'[Posts]'))
        SET IDENTITY_INSERT [Posts] OFF;
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261226070407_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_Categories_DisplayOrder] ON [Categories] ([DisplayOrder]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261226070407_InitialCreate'
)
BEGIN
    CREATE UNIQUE INDEX [IX_Categories_Slug] ON [Categories] ([Slug]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261226070407_InitialCreate'
)
BEGIN
    EXEC(N'CREATE UNIQUE INDEX [IX_Pages_BloggerPageId] ON [Pages] ([BloggerPageId]) WHERE [BloggerPageId] IS NOT NULL');
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261226070407_InitialCreate'
)
BEGIN
    CREATE UNIQUE INDEX [IX_Pages_Slug] ON [Pages] ([Slug]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261226070407_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_Pages_Status] ON [Pages] ([Status]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261226070407_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_Pages_TopicId] ON [Pages] ([TopicId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261226070407_InitialCreate'
)
BEGIN
    EXEC(N'CREATE UNIQUE INDEX [IX_Posts_BloggerPostId] ON [Posts] ([BloggerPostId]) WHERE [BloggerPostId] IS NOT NULL');
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261226070407_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_Posts_PublishedAt] ON [Posts] ([PublishedAt]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261226070407_InitialCreate'
)
BEGIN
    CREATE UNIQUE INDEX [IX_Posts_Slug] ON [Posts] ([Slug]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261226070407_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_Posts_Status] ON [Posts] ([Status]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261226070407_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_Posts_TopicId] ON [Posts] ([TopicId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261226070407_InitialCreate'
)
BEGIN
    CREATE UNIQUE INDEX [IX_SubCategories_CategoryId_Slug] ON [SubCategories] ([CategoryId], [Slug]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261226070407_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_SyncLogs_StartedAt] ON [SyncLogs] ([StartedAt]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261226070407_InitialCreate'
)
BEGIN
    CREATE UNIQUE INDEX [IX_Topics_SubCategoryId_Slug] ON [Topics] ([SubCategoryId], [Slug]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261226070407_InitialCreate'
)
BEGIN
    INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
    VALUES (N'20261226070407_InitialCreate', N'10.0.16');
END;

COMMIT;
GO

BEGIN TRANSACTION;
IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261226125307_BloggerSyncKB-Migration'
)
BEGIN
    INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
    VALUES (N'20261226125307_BloggerSyncKB-Migration', N'10.0.16');
END;

COMMIT;
GO

