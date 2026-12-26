# Blogger Sync KB

A local Knowledge Base and content management app for the **KK Architect** Blogger site. You write and organise content here, in a **Category › Sub-category › Topic › Page/Post** hierarchy. It syncs both ways with Google Blogger through the **Blogger API v3**.

- **Backend:** ASP.NET Core 10 Web API, EF Core 10, SQL Server (LocalDB by default), and `Google.Apis.Blogger.v3`.
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS 4, the TipTap editor, Recharts and dnd-kit.
- **Database:** SQL scripts in [`database/`](database/README.md). The API also creates and migrates the database on startup.

It is a single-user tool that runs on your PC. It has no login, so don't host it on the internet as it is.

---

## Folder structure

```
Blogger-Sync-App/
├─ backend/
│  ├─ BloggerSync.sln
│  ├─ dotnet-tools.json                 local dotnet-ef tool
│  ├─ src/BloggerSync.Domain/           entities, ContentStatus enum, KnownIds
│  ├─ src/BloggerSync.Application/      DTOs, service interfaces, WorkflowRules, LabelMapper,
│  │                                    HierarchyMarker, SyncStateCalculator, IBloggerGateway
│  ├─ src/BloggerSync.Infrastructure/   AppDbContext, EF configurations, seed, migrations,
│  │                                    services (taxonomy, hierarchy, pages, posts, dashboard),
│  │                                    Blogger/ (OAuth, encrypted token store, API gateway, sync)
│  ├─ src/BloggerSync.Api/              controllers, ProblemDetails handler, Program.cs, appsettings
│  └─ tests/BloggerSync.Tests/          xUnit: workflow, labels, marker, slugs, sync (SQLite + fake Blogger)
├─ frontend/
│  └─ src/  types/ api/ hooks/ lib/ components/{Layout,Editor,common,dashboard}/ pages/
└─ database/  01_create_database.sql, 02_schema_and_seed.sql, 03_verify.sql
```

## Prerequisites

| Tool | Version used | Check |
|---|---|---|
| .NET SDK | 10.0.x | `dotnet --list-sdks` |
| Node.js | 20 or newer (built with 26) | `node -v` |
| SQL Server | LocalDB (comes with Visual Studio) or any SQL Server 2016+ | `sqllocaldb info` |

## Quick start

```powershell
# 1. Backend (http://localhost:5180, Swagger at /swagger)
cd backend
dotnet tool restore                      # installs dotnet-ef for this repo only
dotnet run --project src/BloggerSync.Api --launch-profile http
#   first run creates the BloggerSyncKb database and seed data automatically

# 2. Frontend (http://localhost:5173), in a second terminal
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. Everything works without Google: items you publish are saved and show **Local changes** until Blogger is connected.

Other commands:

```powershell
cd backend;  dotnet test                 # 41 tests
cd frontend; npm run build               # type-check + production build
```

## Connect Google Blogger (OAuth 2.0)

1. **Create a project.** Go to [Google Cloud Console](https://console.cloud.google.com/) and create a project, for example *Blogger Sync KB*.
2. **Enable the API.** Open **APIs & Services › Library**, search for **Blogger API v3** and click **Enable**.
3. **Set up the OAuth consent screen** (Google Auth Platform › Branding / Audience):
   - User type: **External**. App name: anything.
   - Your email as support and developer contact.
   - Under **Audience › Test users**, add the Google account that owns the blog.
4. **Create the OAuth client** (Clients › Create client):
   - Application type: **Web application**.
   - **Authorized redirect URI:** `http://localhost:5180/api/blogger-sync/oauth/callback`
   - Copy the **Client ID** and **Client secret**.
5. **Store the secrets outside the code.** They go in user-secrets, never in `appsettings.json`:
   ```powershell
   cd backend
   dotnet user-secrets set "Blogger:ClientId" "<client-id>.apps.googleusercontent.com" --project src/BloggerSync.Api
   dotnet user-secrets set "Blogger:ClientSecret" "<client-secret>" --project src/BloggerSync.Api
   ```
6. **Set the Blog ID.** In the Blogger dashboard, the URL looks like `https://www.blogger.com/blog/posts/1234567890123456789`, and the number is the Blog ID. Put it in `backend/src/BloggerSync.Api/appsettings.json` under `Blogger:BlogId`.
7. **Connect.** Restart the API, open **Blogger settings** in the app and click **Connect Google account**. Sign in with the blog owner's account and allow access. All four checks should turn green.

> **Testing mode limit:** while the consent screen is in **Testing**, Google expires refresh tokens after **7 days**, so you will have to click Connect again each week. To avoid this, set the app's publishing status to **In production**. For your own account, Google shows an "unverified app" warning that you can click through.

### appsettings.json

```jsonc
{
  "ConnectionStrings": {
    "Default": "Server=(localdb)\\MSSQLLocalDB;Database=BloggerSyncKb;Trusted_Connection=True;TrustServerCertificate=True;MultipleActiveResultSets=True"
  },
  "Blogger": {
    "BlogId": "",                     // numeric blog id
    "RedirectUri": "http://localhost:5180/api/blogger-sync/oauth/callback",   // must match the OAuth client
    "FrontendUrl": "http://localhost:5173",                                   // where the callback returns
    "ApplicationName": "Blogger Sync KB"
    // ClientId / ClientSecret: user-secrets (above)
  },
  "Cors": { "Origins": [ "http://localhost:5173" ] },
  "Database": { "MigrateOnStartup": true }
}
```

**Token storage:** Google tokens are kept in the `BloggerTokens` table, encrypted with ASP.NET Core Data Protection. The encryption keys live in `backend/src/BloggerSync.Api/App_Data/keys`, which is git-ignored. If you delete that folder, you only need to connect again. The Google client refreshes access tokens on its own.

## How it works

### Workflow (Pages and Posts)

| Status | Buttons shown | Effect on Blogger |
|---|---|---|
| Draft | Save as draft, Submit for review, Publish | Publish creates the item, or updates it, and makes it live. |
| Submitted | Back to draft, Publish | none |
| Published | Update, Revert to draft, Sync | Update pushes again. Revert turns the Blogger copy back into a draft. |

Any other transition returns **409**. If a push fails, the item stays Published, the error is saved and shown as **Sync failed**, and you can retry from the list, the editor or the dashboard.

### Hierarchy → Blogger labels

- **Post labels:** a post gets `Category`, then `Sub-category` and `Topic` unless they are named **General**, then its tags.
  - Example: *Architecture › .NET › General* with tag `csharp` gives the labels `Architecture, .NET, csharp`.
  - The seeded category names (Architecture, Cloud, AI, Integration, BI, DevOps, Security, Management, News) match the theme's topic links (`/search/label/…`), so published posts appear under those chips.
- **Pages:** Blogger pages have no labels. The app adds a hidden comment at the top of the page HTML, `<!--kb:topic=category/sub/topic-->`, so a later pull can put the page back in the right place. Posts get the same marker as a backup. The marker is removed when content is shown or edited here.

### The app is the master of the hierarchy

- **Pull** (*Blogger settings › Pull all*):
  - Updates title, content, tags and status of items it already knows. It **never changes their topic** and never creates categories.
  - New items are placed by their marker, then by labels (the most specific matching topic), otherwise in **Uncategorized**. You then assign them from **Hierarchy › Needs a place** or the dashboard.
  - If an item changed both here and on Blogger since the last sync, it is skipped and reported as a **conflict**. The local copy wins: use **Push** to overwrite Blogger, or **Pull** to take the Blogger version.
- **Moves and renames:** moving content to another topic, renaming a category, sub-category or topic, or moving a sub-category or topic in the **Hierarchy** explorer (drag and drop) marks the affected synced items **Pending**. **Push all**, or **Push affected now** on the Taxonomy screen, updates their labels and markers on Blogger.
- **Deleting:** deleting an item asks whether to delete the Blogger copy too. If you keep the Blogger copy, the next pull imports it again.

### Sync screen: Synced, Local, Blog only

**Sync** in the sidebar reads your blog and compares it with the app. Every post and page gets one state:

| State | Meaning | Usual action |
|---|---|---|
| **Synced** | Same here and on Blogger | none |
| **Local** | Only in the app, changed here and not pushed, last push failed, or deleted on Blogger | **Push** |
| **Blog only** | On Blogger, not in the app yet | **Pull** |
| **Changed on blog** | Edited on Blogger since the last sync; the copy here is unchanged | **Pull** |
| **Conflict** | Changed on both sides | choose **Push** or **Pull** |

- **Push** (app → Blogger) sends the item in its current status: Published items go live, drafts stay drafts on Blogger.
- **Pull** (Blogger → app) imports a Blog-only item, or replaces the title and content of the copy here. The item keeps its place in the hierarchy.
- Select several rows to push or pull them together. A confirm appears for several items, and whenever the action would replace changes made on the other side.
- Push and Pull are also on each row of **Posts** and **Pages**, and in the editor's top bar. Those lists show **Synced**, **Local only**, **Local changes** or **Push failed** without reading Blogger; only the Sync screen can see Blog-only items and edits made on Blogger.

### Editor

- **Compose view / HTML view**, like Blogger.
- The Compose toolbar has: headings, bold, italic, underline, strike, links, images by URL, alignment, lists, quote, inline code, code block, horizontal line and clear formatting.
- HTML that Compose can't represent (`div`, `iframe`, `table`, `span` and so on) opens in HTML view and is saved exactly as written. Compose only simplifies it if you confirm a switch.
- **Preview** is full screen and uses the theme's article typography, the breadcrumb and labels, with a desktop/phone width toggle.
- **Ctrl+S** saves a draft. It never publishes. You are warned before leaving with unsaved changes.

### Dashboard

The dashboard shows:
- **Tiles:** totals, published, in review, drafts, posts in the last 30 days compared with the previous 30, and sync health. When Blogger is connected, a blog page-views tile replaces sync health.
- **Charts:** posts per month, content by category and stage, the workflow funnel, sync activity, and top tags. Every chart has a **Table** view.
- **Lists:** awaiting review, sync errors (with retry), recently edited, items needing a place, and topics with nothing published yet.

## API

Swagger UI: http://localhost:5180/swagger. Errors are returned as RFC 7807 ProblemDetails.

| Area | Endpoints |
|---|---|
| Categories | `GET/POST /api/categories`, `GET/PUT/DELETE /api/categories/{id}`, `GET /api/categories/{id}/subcategories`, `PUT /api/categories/reorder` |
| Sub-categories | `GET/POST /api/subcategories[?categoryId]`, `GET/PUT/DELETE /api/subcategories/{id}`, `GET /api/subcategories/{id}/topics`, `PUT /api/subcategories/reorder` |
| Topics | `GET/POST /api/topics[?subCategoryId]`, `GET/PUT/DELETE /api/topics/{id}`, `PUT /api/topics/reorder` |
| Hierarchy | `GET /api/hierarchy/tree[?includeItems=true]`, `POST /api/hierarchy/move` |
| Pages | `GET /api/pages?status&categoryId&subCategoryId&topicId&search`, `GET/POST`, `PUT/DELETE /api/pages/{id}[?deleteOnBlogger]`, `PUT /api/pages/reorder`, `POST /api/pages/move`, `POST /api/pages/{id}/save-draft\|submit\|publish\|revert-to-draft`, `POST /api/pages/sync/{id}` |
| Posts | `GET /api/posts?page&pageSize&status&categoryId&subCategoryId&topicId&tag&search`, `GET /api/posts/tags`, plus the same CRUD, move, workflow and sync endpoints as pages |
| Blogger sync | `GET /api/blogger-sync/status`, `GET /api/blogger-sync/connect`, `GET /api/blogger-sync/oauth/callback`, `POST /api/blogger-sync/disconnect`, `POST /api/blogger-sync/pull-all`, `POST /api/blogger-sync/push-all`, `GET /api/blogger-sync/compare`, `POST /api/blogger-sync/pull/post/{bloggerId}`, `POST /api/blogger-sync/pull/page/{bloggerId}`, `GET /api/blogger-sync/log` |
| Dashboard | `GET /api/dashboard` |

The `save-draft`, `submit` and `publish` endpoints accept an optional body (the same shape as `PUT`), so the editor can save and change status in one call.

## Packages

**NuGet**
- `Microsoft.EntityFrameworkCore.SqlServer` 10.0.16 and `Microsoft.EntityFrameworkCore.Design` 10.0.16
- `Google.Apis.Blogger.v3` 1.78 (brings in `Google.Apis.Auth`)
- `Swashbuckle.AspNetCore` 10.3.1
- Tests: `xunit` and `Microsoft.EntityFrameworkCore.Sqlite` 10.0.16
- Local tool: `dotnet-ef` 10.0.16

**npm**
- `react`, `react-dom`, `react-router`
- `@tiptap/react`, `@tiptap/pm`, `@tiptap/starter-kit`, `@tiptap/extension-image`, `@tiptap/extension-text-align`, `@tiptap/extensions`
- `recharts`, `@dnd-kit/core`, `lucide-react`
- Dev: `vite`, `@vitejs/plugin-react`, `typescript`, `tailwindcss`, `@tailwindcss/vite`, `@types/react`, `@types/react-dom`, `@types/node`

## Limits

- **Deleted on Blogger:** a pull does not notice items deleted on Blogger. They stay here, and pushing one creates it again on Blogger.
- **Post URLs:** Blogger sets a post's URL from its title the first time it is published. The local slug is only used inside this app.
- **Blogger pages:** these have no labels and no hierarchy of their own on Blogger. The theme's menus decide where they appear.
- **One user:** the app is single-user and has no authentication.
