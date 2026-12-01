using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using budget_server.Data;
using budget_server;

var builder = WebApplication.CreateBuilder(args);

// Add services to the container.
// Learn more about configuring OpenAPI at https://aka.ms/aspnet/openapi
builder.Services.AddOpenApi();
builder.Services.AddControllers();

// Add SQLite database. The file and its -wal/-shm sidecars live in db/ to keep them
// out of the project root; the whole directory is gitignored. Deployments set DataDirectory
// to a mounted volume so the database survives the container being rebuilt.
var databaseDirectory = builder.Configuration["DataDirectory"]
    ?? Path.Combine(builder.Environment.ContentRootPath, "db");
Directory.CreateDirectory(databaseDirectory);
builder.Services.AddDbContext<BudgetContext>(options =>
    options.UseSqlite($"Data Source={Path.Combine(databaseDirectory, "budget.db")}"));

var app = builder.Build();

// SQLite only removes budget.db-wal and budget.db-shm once the last connection closes,
// and pooled connections outlive the request that opened them. Fold the write-ahead log
// back into the database on shutdown so a Ctrl-C leaves nothing behind.
app.Lifetime.ApplicationStopping.Register(() =>
{
    using var scope = app.Services.CreateScope();
    var context = scope.ServiceProvider.GetRequiredService<BudgetContext>();
    context.Database.ExecuteSqlRaw("PRAGMA wal_checkpoint(TRUNCATE);");
    SqliteConnection.ClearAllPools();
});

using (var scope = app.Services.CreateScope())
{
    var context = scope.ServiceProvider.GetRequiredService<BudgetContext>();

    // Bring the schema up to date before anything reads it, so a fresh clone or a database
    // left behind by an older build boots instead of failing on a missing column.
    context.Database.Migrate();

    if (args.Contains("--seed"))
    {
        Console.WriteLine("Seeding database with demo data...");
        SeedData.Initialize(context);
        Console.WriteLine("Database seeded successfully!");
    }

    // Everything without a category falls back to this row, so it has to exist before the
    // first request. Creating it here covers databases the migration's insert did not touch.
    await BudgetDefaults.GetUnassignedCategoryAsync(context);
}

// The API lives under /api and the built client is served from wwwroot, so the browser
// only ever talks to one origin. Unknown /api paths get a 404 instead of falling through
// to index.html, which the client would otherwise try to parse as JSON.
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.UseDefaultFiles();
app.UseStaticFiles();

app.MapControllers();
app.Map("api/{**rest}", () => Results.NotFound());
app.MapFallbackToFile("index.html");

app.Run();
