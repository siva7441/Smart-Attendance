using System.Text;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using SmartAttendance.Api.Data;
using SmartAttendance.Api.Services;

var builder = WebApplication.CreateBuilder(args);
var cfg = builder.Configuration;

var port = Environment.GetEnvironmentVariable("PORT");
if (string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable("ASPNETCORE_URLS")))
{
    if (int.TryParse(port, out var portNumber))
    {
        builder.WebHost.UseUrls($"http://0.0.0.0:{portNumber}");
    }
    else
    {
        var host = builder.Environment.IsDevelopment() ? "localhost" : "0.0.0.0";
        builder.WebHost.UseUrls($"http://{host}:5080");
    }
}

builder.Services.AddDbContext<AppDbContext>(o => o.UseSqlite(cfg.GetConnectionString("Default")));
builder.Services.AddControllers().AddJsonOptions(o =>
    o.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter()));
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

builder.Services.AddScoped<TokenService>();
builder.Services.AddScoped<AttendanceCalculator>();

builder.Services.AddHttpClient<IErpBridge, ErpBridge>(c =>
{
    var baseUrl = cfg["Erp:BaseUrl"];
    if (!string.IsNullOrWhiteSpace(baseUrl)) c.BaseAddress = new Uri(baseUrl);
    c.DefaultRequestHeaders.Add("X-Api-Key", cfg["Erp:ApiKey"] ?? "");
    c.Timeout = TimeSpan.FromSeconds(20);
});
builder.Services.AddHostedService<ErpSyncWorker>();

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer(o =>
{
    o.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuer = true, ValidateAudience = true,
        ValidateLifetime = true, ValidateIssuerSigningKey = true,
        ValidIssuer = cfg["Jwt:Issuer"],
        ValidAudience = cfg["Jwt:Audience"],
        IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(cfg["Jwt:Key"]!))
    };
});
builder.Services.AddAuthorization();

var configuredOrigins = (cfg.GetSection("Cors:Origins").Get<string[]>() ?? Array.Empty<string>())
    .Concat((Environment.GetEnvironmentVariable("CORS_ORIGINS") ?? "")
        .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
    .Select(origin => origin.Trim().TrimEnd('/'))
    .Where(origin => !string.IsNullOrWhiteSpace(origin))
    .ToHashSet(StringComparer.OrdinalIgnoreCase);

builder.Services.AddCors(o => o.AddPolicy("web", p => p
    .SetIsOriginAllowed(origin =>
    {
        var normalized = origin.TrimEnd('/');
        if (configuredOrigins.Contains(normalized)) return true;
        if (!Uri.TryCreate(normalized, UriKind.Absolute, out var uri)) return false;
        return uri.Scheme.Equals("https", StringComparison.OrdinalIgnoreCase)
            && uri.Host.StartsWith("smart-attendance", StringComparison.OrdinalIgnoreCase)
            && uri.Host.EndsWith(".vercel.app", StringComparison.OrdinalIgnoreCase);
    })
    .AllowAnyHeader()
    .AllowAnyMethod()));

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    db.Database.EnsureCreated();
    // Force table creation
    db.Database.ExecuteSqlRaw("CREATE TABLE IF NOT EXISTS ClassSections (Id INTEGER PRIMARY KEY AUTOINCREMENT, Department TEXT NOT NULL, Year INTEGER NOT NULL, Section TEXT NOT NULL)");
    db.Database.ExecuteSqlRaw("CREATE TABLE IF NOT EXISTS Students (Id INTEGER PRIMARY KEY AUTOINCREMENT, RegisterNumber TEXT NOT NULL UNIQUE, FullName TEXT NOT NULL, ParentPhone TEXT, ClassSectionId INTEGER NOT NULL, FOREIGN KEY(ClassSectionId) REFERENCES ClassSections(Id))");
    db.Database.ExecuteSqlRaw("CREATE TABLE IF NOT EXISTS Faculties (Id INTEGER PRIMARY KEY AUTOINCREMENT, FullName TEXT NOT NULL, EmployeeId TEXT UNIQUE, Department TEXT, Email TEXT NOT NULL UNIQUE, PasswordHash TEXT, GoogleSubject TEXT, CreatedAt TEXT NOT NULL)");
    db.Database.ExecuteSqlRaw("CREATE TABLE IF NOT EXISTS RegularAttendance (Id INTEGER PRIMARY KEY AUTOINCREMENT, StudentId INTEGER NOT NULL, Date TEXT NOT NULL, Session INTEGER NOT NULL, Status INTEGER NOT NULL, MarkedByFacultyId INTEGER NOT NULL, UpdatedAt TEXT NOT NULL, FOREIGN KEY(StudentId) REFERENCES Students(Id), UNIQUE(StudentId, Date, Session))");
    db.Database.ExecuteSqlRaw("CREATE TABLE IF NOT EXISTS PeriodAttendance (Id INTEGER PRIMARY KEY AUTOINCREMENT, StudentId INTEGER NOT NULL, Date TEXT NOT NULL, Period INTEGER NOT NULL, Subject TEXT NOT NULL, Status INTEGER NOT NULL, MarkedByFacultyId INTEGER NOT NULL, UpdatedAt TEXT NOT NULL, FOREIGN KEY(StudentId) REFERENCES Students(Id), UNIQUE(StudentId, Date, Period))");
    db.Database.ExecuteSqlRaw("CREATE TABLE IF NOT EXISTS ErpSyncQueue (Id INTEGER PRIMARY KEY AUTOINCREMENT, Kind TEXT NOT NULL, PayloadJson TEXT NOT NULL, Status INTEGER NOT NULL, Attempts INTEGER NOT NULL, LastError TEXT, CreatedAt TEXT NOT NULL, LastTriedAt TEXT)");
    
    DbSeeder.Seed(db);
}

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseForwardedHeaders(new ForwardedHeadersOptions
{
    ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto
});

app.UseCors("web");

if (!app.Environment.IsDevelopment())
{
    app.UseHttpsRedirection();
}

app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();
app.Run();