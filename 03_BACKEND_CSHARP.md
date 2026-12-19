# 03 · Backend — C# (ASP.NET Core 8 Web API)

Faculty-only API: login, Google login, regular (Morning/Afternoon) attendance, period-wise attendance, percentage calculation, and a **hidden ERP bridge** (no ERP endpoint is exposed to the UI).

## 1. Create the project
```bash
dotnet new webapi -n SmartAttendance.Api --use-controllers
cd SmartAttendance.Api
dotnet add package Microsoft.EntityFrameworkCore.SqlServer --version 8.*
dotnet add package Microsoft.EntityFrameworkCore.Design --version 8.*
dotnet add package Microsoft.AspNetCore.Authentication.JwtBearer --version 8.*
dotnet add package BCrypt.Net-Next
dotnet add package Google.Apis.Auth
dotnet add package Swashbuckle.AspNetCore
dotnet tool install --global dotnet-ef
```
(For quick testing without SQL Server, swap to `Microsoft.EntityFrameworkCore.Sqlite` and `UseSqlite("Data Source=attendance.db")`.)

## 2. Folder structure
```
SmartAttendance.Api/
├─ Program.cs
├─ appsettings.json
├─ Models/Entities.cs
├─ Models/Dtos.cs
├─ Data/AppDbContext.cs
├─ Data/DbSeeder.cs
├─ Services/TokenService.cs
├─ Services/AttendanceCalculator.cs
├─ Services/ErpBridge.cs          ← hidden ERP bridge (code only)
├─ Services/ErpSyncWorker.cs      ← background sender
└─ Controllers/
   ├─ AuthController.cs
   ├─ ClassesController.cs
   ├─ AttendanceController.cs
   └─ ConfigController.cs
```

## 3. appsettings.json
> Never commit real secrets. Use `dotnet user-secrets` or environment variables for `Jwt:Key`, `Google:ClientId`, `Erp:ApiKey`.
```json
{
  "ConnectionStrings": {
    "Default": "Server=(localdb)\\MSSQLLocalDB;Database=SmartAttendance;Trusted_Connection=True;TrustServerCertificate=True"
  },
  "Jwt": {
    "Key": "CHANGE_ME_TO_A_LONG_RANDOM_SECRET_AT_LEAST_32_CHARS",
    "Issuer": "SmartAttendance",
    "Audience": "SmartAttendanceFaculty"
  },
  "College": {
    "Name": "Your College Name",
    "EmailDomain": "yourcollege.ac.in",
    "WebsiteUrl": "https://www.yourcollege.ac.in"
  },
  "Google": { "ClientId": "YOUR_GOOGLE_CLIENT_ID.apps.googleusercontent.com" },
  "Erp": {
    "Enabled": false,
    "BaseUrl": "https://erp.yourcollege.ac.in/api/",
    "ApiKey": ""
  },
  "Cors": { "Origins": [ "http://localhost:5173" ] },
  "Logging": { "LogLevel": { "Default": "Information" } },
  "AllowedHosts": "*"
}
```

## 4. Models/Entities.cs
```csharp
namespace SmartAttendance.Api.Models;

public enum AttendanceStatus { Present = 1, Absent = 2, OD = 3 }
public enum SessionType { Morning = 1, Afternoon = 2 }
public enum SyncStatus { Pending = 0, Sent = 1, Failed = 2 }

public class Faculty
{
    public int Id { get; set; }
    public string FullName { get; set; } = "";
    public string? EmployeeId { get; set; }
    public string? Department { get; set; }
    public string Email { get; set; } = "";
    public string? PasswordHash { get; set; }      // null when the account is Google-only
    public string? GoogleSubject { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class ClassSection
{
    public int Id { get; set; }
    public string Department { get; set; } = "";
    public int Year { get; set; }
    public string Section { get; set; } = "";
    public string Name => $"{Department} - Year {Year} - {Section}";
    public List<Student> Students { get; set; } = new();
}

public class Student
{
    public int Id { get; set; }
    public string RegisterNumber { get; set; } = "";
    public string FullName { get; set; } = "";
    public string? ParentPhone { get; set; }
    public int ClassSectionId { get; set; }
    public ClassSection ClassSection { get; set; } = null!;
}

// Regular attendance: Morning / Afternoon
public class RegularAttendance
{
    public int Id { get; set; }
    public int StudentId { get; set; }
    public Student Student { get; set; } = null!;
    public DateOnly Date { get; set; }
    public SessionType Session { get; set; }
    public AttendanceStatus Status { get; set; }
    public int MarkedByFacultyId { get; set; }
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}

// Period-wise attendance (added feature, separate table so regular data is never touched)
public class PeriodAttendance
{
    public int Id { get; set; }
    public int StudentId { get; set; }
    public Student Student { get; set; } = null!;
    public DateOnly Date { get; set; }
    public int Period { get; set; }                // 1..8
    public string Subject { get; set; } = "";
    public AttendanceStatus Status { get; set; }
    public int MarkedByFacultyId { get; set; }
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}

// Outbox for the hidden ERP bridge
public class ErpSyncItem
{
    public int Id { get; set; }
    public string Kind { get; set; } = "Regular";  // Regular | Period
    public string PayloadJson { get; set; } = "";
    public SyncStatus Status { get; set; } = SyncStatus.Pending;
    public int Attempts { get; set; }
    public string? LastError { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? LastTriedAt { get; set; }
}
```

## 5. Models/Dtos.cs
```csharp
namespace SmartAttendance.Api.Models;

public record RegisterDto(string FullName, string EmployeeId, string Department, string Email, string Password);
public record LoginDto(string Identifier, string Password);   // college email OR employee id
public record GoogleLoginDto(string IdToken);
public record AuthResult(string Token, string FullName, string Email);

public record MarkItem(int StudentId, AttendanceStatus Status);
public record SaveRegularDto(int ClassSectionId, DateOnly Date, SessionType Session, List<MarkItem> Items);
public record SavePeriodDto(int ClassSectionId, DateOnly Date, int Period, string Subject, List<MarkItem> Items);

public record StudentSummary(
    int StudentId,
    int RegularTotal, int RegularAttended, double RegularPercent,
    int PeriodTotal, int PeriodAttended, double PeriodPercent,
    bool BelowLimit);
```

## 6. Data/AppDbContext.cs
```csharp
using Microsoft.EntityFrameworkCore;
using SmartAttendance.Api.Models;

namespace SmartAttendance.Api.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<Faculty> Faculties => Set<Faculty>();
    public DbSet<ClassSection> ClassSections => Set<ClassSection>();
    public DbSet<Student> Students => Set<Student>();
    public DbSet<RegularAttendance> RegularAttendance => Set<RegularAttendance>();
    public DbSet<PeriodAttendance> PeriodAttendance => Set<PeriodAttendance>();
    public DbSet<ErpSyncItem> ErpSyncQueue => Set<ErpSyncItem>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        b.Entity<Faculty>().HasIndex(x => x.Email).IsUnique();
        b.Entity<Faculty>().HasIndex(x => x.EmployeeId).IsUnique();
        b.Entity<Student>().HasIndex(x => x.RegisterNumber).IsUnique();
        b.Entity<ClassSection>().Ignore(x => x.Name);

        b.Entity<RegularAttendance>()
            .HasIndex(x => new { x.StudentId, x.Date, x.Session }).IsUnique();
        b.Entity<PeriodAttendance>()
            .HasIndex(x => new { x.StudentId, x.Date, x.Period }).IsUnique();

        b.Entity<RegularAttendance>().Property(x => x.Status).HasConversion<int>();
        b.Entity<PeriodAttendance>().Property(x => x.Status).HasConversion<int>();
    }
}
```

## 7. Data/DbSeeder.cs (sample data for testing)
```csharp
using SmartAttendance.Api.Models;

namespace SmartAttendance.Api.Data;

public static class DbSeeder
{
    public static void Seed(AppDbContext db)
    {
        if (db.ClassSections.Any()) return;
        var cls = new ClassSection { Department = "AI & DS", Year = 2, Section = "A" };
        cls.Students.AddRange(new[]
        {
            new Student { RegisterNumber = "TEST0001", FullName = "Student One" },
            new Student { RegisterNumber = "TEST0002", FullName = "Student Two" },
            new Student { RegisterNumber = "TEST0003", FullName = "Student Three" },
            new Student { RegisterNumber = "TEST0004", FullName = "Student Four" },
            new Student { RegisterNumber = "TEST0005", FullName = "Student Five" },
        });
        db.ClassSections.Add(cls);
        db.SaveChanges();
    }
}
```
> Replace with your real class list later (import from CSV/Excel or from the college data you are allowed to use).

## 8. Services/TokenService.cs
```csharp
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.IdentityModel.Tokens;
using SmartAttendance.Api.Models;

namespace SmartAttendance.Api.Services;

public class TokenService(IConfiguration cfg)
{
    public string Create(Faculty f)
    {
        var claims = new[]
        {
            new Claim(ClaimTypes.NameIdentifier, f.Id.ToString()),
            new Claim(ClaimTypes.Name, f.FullName),
            new Claim(ClaimTypes.Email, f.Email),
            new Claim(ClaimTypes.Role, "Faculty")
        };
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(cfg["Jwt:Key"]!));
        var token = new JwtSecurityToken(
            cfg["Jwt:Issuer"], cfg["Jwt:Audience"], claims,
            expires: DateTime.UtcNow.AddDays(7),
            signingCredentials: new SigningCredentials(key, SecurityAlgorithms.HmacSha256));
        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}
```

## 9. Services/AttendanceCalculator.cs
```csharp
using Microsoft.EntityFrameworkCore;
using SmartAttendance.Api.Data;
using SmartAttendance.Api.Models;

namespace SmartAttendance.Api.Services;

// OD counts as attended. Change the rule here only, if your college differs.
public class AttendanceCalculator(AppDbContext db)
{
    public const double Limit = 75.0;

    public static double Pct(int attended, int total) =>
        total == 0 ? 100.0 : Math.Round(attended * 100.0 / total, 2);

    public async Task<List<StudentSummary>> SummariesAsync(List<int> studentIds)
    {
        var reg = await db.RegularAttendance
            .Where(a => studentIds.Contains(a.StudentId))
            .GroupBy(a => a.StudentId)
            .Select(g => new
            {
                StudentId = g.Key,
                Total = g.Count(),
                Attended = g.Count(a => a.Status != AttendanceStatus.Absent)
            }).ToDictionaryAsync(x => x.StudentId);

        var per = await db.PeriodAttendance
            .Where(a => studentIds.Contains(a.StudentId))
            .GroupBy(a => a.StudentId)
            .Select(g => new
            {
                StudentId = g.Key,
                Total = g.Count(),
                Attended = g.Count(a => a.Status != AttendanceStatus.Absent)
            }).ToDictionaryAsync(x => x.StudentId);

        return studentIds.Distinct().Select(id =>
        {
            reg.TryGetValue(id, out var r);
            per.TryGetValue(id, out var p);
            var rp = Pct(r?.Attended ?? 0, r?.Total ?? 0);
            var pp = Pct(p?.Attended ?? 0, p?.Total ?? 0);
            return new StudentSummary(id,
                r?.Total ?? 0, r?.Attended ?? 0, rp,
                p?.Total ?? 0, p?.Attended ?? 0, pp,
                (r?.Total > 0 && rp < Limit) || (p?.Total > 0 && pp < Limit));
        }).ToList();
    }
}
```

## 10. Services/ErpBridge.cs — hidden ERP bridge (code only)
```csharp
using System.Text;

namespace SmartAttendance.Api.Services;

public interface IErpBridge
{
    Task<bool> SendAsync(string kind, string payloadJson, CancellationToken ct);
}

// Talks to the college ERP through the college domain (Erp:BaseUrl).
// There is NO controller, route, or UI for this class. Only ErpSyncWorker uses it.
public class ErpBridge(HttpClient http, ILogger<ErpBridge> log) : IErpBridge
{
    public async Task<bool> SendAsync(string kind, string payloadJson, CancellationToken ct)
    {
        if (http.BaseAddress is null) return false;

        // Replace these two paths with the real ones given by your ERP team.
        var path = kind == "Period" ? "attendance/period" : "attendance/regular";

        using var content = new StringContent(payloadJson, Encoding.UTF8, "application/json");
        var res = await http.PostAsync(path, content, ct);

        if (!res.IsSuccessStatusCode)
            log.LogWarning("ERP bridge {Kind} failed: {Status}", kind, (int)res.StatusCode);

        return res.IsSuccessStatusCode;
    }
}
```

## 11. Services/ErpSyncWorker.cs
```csharp
using Microsoft.EntityFrameworkCore;
using SmartAttendance.Api.Data;
using SmartAttendance.Api.Models;

namespace SmartAttendance.Api.Services;

// Every saved attendance is queued in ErpSyncQueue. This worker pushes queued items
// to the ERP in the background and retries on failure. Faculty never see any of it.
public class ErpSyncWorker(IServiceScopeFactory scopes, IConfiguration cfg, ILogger<ErpSyncWorker> log)
    : BackgroundService
{
    private const int MaxAttempts = 8;

    protected override async Task ExecuteAsync(CancellationToken ct)
    {
        while (!ct.IsCancellationRequested)
        {
            try
            {
                if (cfg.GetValue<bool>("Erp:Enabled")) await RunOnce(ct);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                log.LogError(ex, "ERP sync loop error");
            }
            await Task.Delay(TimeSpan.FromSeconds(15), ct);
        }
    }

    private async Task RunOnce(CancellationToken ct)
    {
        using var scope = scopes.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var bridge = scope.ServiceProvider.GetRequiredService<IErpBridge>();

        var batch = await db.ErpSyncQueue
            .Where(x => x.Status == SyncStatus.Pending)
            .OrderBy(x => x.Id).Take(50).ToListAsync(ct);

        foreach (var item in batch)
        {
            item.Attempts++;
            item.LastTriedAt = DateTime.UtcNow;
            try
            {
                var ok = await bridge.SendAsync(item.Kind, item.PayloadJson, ct);
                if (ok) item.Status = SyncStatus.Sent;
                else if (item.Attempts >= MaxAttempts) item.Status = SyncStatus.Failed;
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                item.LastError = ex.Message;
                if (item.Attempts >= MaxAttempts) item.Status = SyncStatus.Failed;
            }
        }
        await db.SaveChangesAsync(ct);
    }
}
```

## 12. Controllers/AuthController.cs
```csharp
using Google.Apis.Auth;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SmartAttendance.Api.Data;
using SmartAttendance.Api.Models;
using SmartAttendance.Api.Services;

namespace SmartAttendance.Api.Controllers;

[ApiController, Route("api/auth")]
public class AuthController(AppDbContext db, TokenService tokens, IConfiguration cfg) : ControllerBase
{
    private bool IsCollegeEmail(string email) =>
        email.EndsWith("@" + cfg["College:EmailDomain"], StringComparison.OrdinalIgnoreCase);

    [HttpPost("register")]
    public async Task<IActionResult> Register(RegisterDto d)
    {
        var email = d.Email.Trim().ToLowerInvariant();
        if (!IsCollegeEmail(email))
            return BadRequest(new { message = "Please use your college email." });
        if (d.Password.Length < 8)
            return BadRequest(new { message = "Password must be at least 8 characters." });
        if (await db.Faculties.AnyAsync(f => f.Email == email || f.EmployeeId == d.EmployeeId))
            return Conflict(new { message = "Account already exists." });

        var f = new Faculty
        {
            FullName = d.FullName.Trim(),
            EmployeeId = d.EmployeeId.Trim(),
            Department = d.Department.Trim(),
            Email = email,
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(d.Password)
        };
        db.Faculties.Add(f);
        await db.SaveChangesAsync();
        return Ok(new AuthResult(tokens.Create(f), f.FullName, f.Email));
    }

    [HttpPost("login")]
    public async Task<IActionResult> Login(LoginDto d)
    {
        var id = d.Identifier.Trim();
        var email = id.ToLowerInvariant();
        var f = await db.Faculties.FirstOrDefaultAsync(x => x.Email == email || x.EmployeeId == id);

        if (f?.PasswordHash is null || !BCrypt.Net.BCrypt.Verify(d.Password, f.PasswordHash))
            return Unauthorized(new { message = "Invalid email/ID or password." });

        return Ok(new AuthResult(tokens.Create(f), f.FullName, f.Email));
    }

    [HttpPost("google")]
    public async Task<IActionResult> Google(GoogleLoginDto d)
    {
        GoogleJsonWebSignature.Payload p;
        try
        {
            p = await GoogleJsonWebSignature.ValidateAsync(d.IdToken,
                new GoogleJsonWebSignature.ValidationSettings { Audience = new[] { cfg["Google:ClientId"]! } });
        }
        catch (InvalidJwtException)
        {
            return Unauthorized(new { message = "Google sign-in failed." });
        }

        var email = p.Email.ToLowerInvariant();
        if (!p.EmailVerified || !IsCollegeEmail(email))
            return Unauthorized(new { message = "Only college Google accounts are allowed." });

        var f = await db.Faculties.FirstOrDefaultAsync(x => x.Email == email);
        if (f is null)
        {
            f = new Faculty { FullName = p.Name ?? email, Email = email, GoogleSubject = p.Subject };
            db.Faculties.Add(f);
            await db.SaveChangesAsync();
        }
        return Ok(new AuthResult(tokens.Create(f), f.FullName, f.Email));
    }
}
```

## 13. Controllers/ConfigController.cs (public, non-sensitive)
```csharp
using Microsoft.AspNetCore.Mvc;

namespace SmartAttendance.Api.Controllers;

[ApiController, Route("api/config")]
public class ConfigController(IConfiguration cfg) : ControllerBase
{
    // Only what the login page needs. Nothing about the ERP.
    [HttpGet("public")]
    public IActionResult Get() => Ok(new
    {
        collegeName = cfg["College:Name"],
        websiteUrl = cfg["College:WebsiteUrl"],
        emailDomain = cfg["College:EmailDomain"],
        googleClientId = cfg["Google:ClientId"]
    });
}
```

## 14. Controllers/ClassesController.cs
```csharp
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SmartAttendance.Api.Data;
using SmartAttendance.Api.Services;

namespace SmartAttendance.Api.Controllers;

[ApiController, Authorize(Roles = "Faculty"), Route("api/classes")]
public class ClassesController(AppDbContext db, AttendanceCalculator calc) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> List() =>
        Ok(await db.ClassSections.OrderBy(c => c.Department).ThenBy(c => c.Year).ThenBy(c => c.Section)
            .Select(c => new { c.Id, c.Department, c.Year, c.Section }).ToListAsync());

    [HttpGet("{id:int}/students")]
    public async Task<IActionResult> Students(int id)
    {
        var students = await db.Students.Where(s => s.ClassSectionId == id)
            .OrderBy(s => s.RegisterNumber)
            .Select(s => new { s.Id, s.RegisterNumber, s.FullName, s.ParentPhone }).ToListAsync();

        var summaries = (await calc.SummariesAsync(students.Select(s => s.Id).ToList()))
            .ToDictionary(x => x.StudentId);

        return Ok(students.Select(s => new { s.Id, s.RegisterNumber, s.FullName, s.ParentPhone, summary = summaries[s.Id] }));
    }

    [HttpGet("student/{studentId:int}/history")]
    public async Task<IActionResult> History(int studentId)
    {
        var regular = await db.RegularAttendance.Where(a => a.StudentId == studentId)
            .OrderByDescending(a => a.Date).Take(20)
            .Select(a => new { a.Date, session = a.Session.ToString(), status = a.Status.ToString() }).ToListAsync();
        var period = await db.PeriodAttendance.Where(a => a.StudentId == studentId)
            .OrderByDescending(a => a.Date).ThenBy(a => a.Period).Take(40)
            .Select(a => new { a.Date, a.Period, a.Subject, status = a.Status.ToString() }).ToListAsync();
        return Ok(new { regular, period });
    }
}
```

## 15. Controllers/AttendanceController.cs
```csharp
using System.Security.Claims;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SmartAttendance.Api.Data;
using SmartAttendance.Api.Models;
using SmartAttendance.Api.Services;

namespace SmartAttendance.Api.Controllers;

[ApiController, Authorize(Roles = "Faculty"), Route("api/attendance")]
public class AttendanceController(AppDbContext db, AttendanceCalculator calc) : ControllerBase
{
    private int FacultyId => int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
    private static DateOnly Today => DateOnly.FromDateTime(DateTime.Now);

    // ---------- REGULAR (Morning / Afternoon) ----------
    [HttpGet("regular")]
    public async Task<IActionResult> GetRegular(int classId, DateOnly date, SessionType session) =>
        Ok(await db.RegularAttendance
            .Where(a => a.Student.ClassSectionId == classId && a.Date == date && a.Session == session)
            .Select(a => new MarkItem(a.StudentId, a.Status)).ToListAsync());

    [HttpPost("regular")]
    public async Task<IActionResult> SaveRegular(SaveRegularDto d)
    {
        if (d.Date > Today) return BadRequest(new { message = "Future dates are not allowed." });
        var items = d.Items.GroupBy(i => i.StudentId).Select(g => g.Last()).ToList();
        var bad = await ValidateStudents(d.ClassSectionId, items);
        if (bad is not null) return bad;

        var ids = items.Select(i => i.StudentId).ToList();
        var existing = await db.RegularAttendance
            .Where(a => ids.Contains(a.StudentId) && a.Date == d.Date && a.Session == d.Session)
            .ToDictionaryAsync(a => a.StudentId);

        foreach (var i in items)
        {
            if (existing.TryGetValue(i.StudentId, out var row))
            {
                row.Status = i.Status; row.MarkedByFacultyId = FacultyId; row.UpdatedAt = DateTime.UtcNow;
            }
            else
            {
                db.RegularAttendance.Add(new RegularAttendance
                {
                    StudentId = i.StudentId, Date = d.Date, Session = d.Session,
                    Status = i.Status, MarkedByFacultyId = FacultyId
                });
            }
        }
        await db.SaveChangesAsync();
        await QueueForErp("Regular", d.ClassSectionId, d.Date, d.Session.ToString(), null, null, items);
        return Ok(new { saved = items.Count });
    }

    // ---------- PERIOD-WISE (added feature) ----------
    [HttpGet("period")]
    public async Task<IActionResult> GetPeriod(int classId, DateOnly date, int period) =>
        Ok(await db.PeriodAttendance
            .Where(a => a.Student.ClassSectionId == classId && a.Date == date && a.Period == period)
            .Select(a => new MarkItem(a.StudentId, a.Status)).ToListAsync());

    [HttpPost("period")]
    public async Task<IActionResult> SavePeriod(SavePeriodDto d)
    {
        if (d.Date > Today) return BadRequest(new { message = "Future dates are not allowed." });
        if (d.Period is < 1 or > 8) return BadRequest(new { message = "Period must be 1 to 8." });
        if (string.IsNullOrWhiteSpace(d.Subject)) return BadRequest(new { message = "Enter the subject." });

        var items = d.Items.GroupBy(i => i.StudentId).Select(g => g.Last()).ToList();
        var bad = await ValidateStudents(d.ClassSectionId, items);
        if (bad is not null) return bad;

        var ids = items.Select(i => i.StudentId).ToList();
        var existing = await db.PeriodAttendance
            .Where(a => ids.Contains(a.StudentId) && a.Date == d.Date && a.Period == d.Period)
            .ToDictionaryAsync(a => a.StudentId);

        foreach (var i in items)
        {
            if (existing.TryGetValue(i.StudentId, out var row))
            {
                row.Status = i.Status; row.Subject = d.Subject.Trim();
                row.MarkedByFacultyId = FacultyId; row.UpdatedAt = DateTime.UtcNow;
            }
            else
            {
                db.PeriodAttendance.Add(new PeriodAttendance
                {
                    StudentId = i.StudentId, Date = d.Date, Period = d.Period,
                    Subject = d.Subject.Trim(), Status = i.Status, MarkedByFacultyId = FacultyId
                });
            }
        }
        await db.SaveChangesAsync();
        await QueueForErp("Period", d.ClassSectionId, d.Date, null, d.Period, d.Subject.Trim(), items);
        return Ok(new { saved = items.Count });
    }

    // ---------- helpers ----------
    private async Task<IActionResult?> ValidateStudents(int classId, List<MarkItem> items)
    {
        if (items.Count == 0) return BadRequest(new { message = "No students to save." });
        var ids = items.Select(i => i.StudentId).ToList();
        var count = await db.Students.CountAsync(s => s.ClassSectionId == classId && ids.Contains(s.Id));
        return count == ids.Count ? null : BadRequest(new { message = "Some students are not in this class." });
    }

    // Puts the saved attendance (+ calculated %) in the outbox. The background worker sends it to the ERP.
    private async Task QueueForErp(string kind, int classId, DateOnly date, string? session,
        int? period, string? subject, List<MarkItem> items)
    {
        var ids = items.Select(i => i.StudentId).ToList();
        var students = await db.Students.Where(s => ids.Contains(s.Id)).ToDictionaryAsync(s => s.Id);
        var sums = (await calc.SummariesAsync(ids)).ToDictionary(s => s.StudentId);

        var payload = new
        {
            kind, classId,
            date = date.ToString("yyyy-MM-dd"),
            session, period, subject,
            markedBy = User.FindFirstValue(ClaimTypes.Email),
            records = items.Select(i => new
            {
                registerNumber = students[i.StudentId].RegisterNumber,
                status = i.Status.ToString(),
                regularPercent = sums[i.StudentId].RegularPercent,
                periodPercent = sums[i.StudentId].PeriodPercent
            })
        };
        db.ErpSyncQueue.Add(new ErpSyncItem { Kind = kind, PayloadJson = JsonSerializer.Serialize(payload) });
        await db.SaveChangesAsync();
    }
}
```

## 16. Program.cs
```csharp
using System.Text;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using SmartAttendance.Api.Data;
using SmartAttendance.Api.Services;

var builder = WebApplication.CreateBuilder(args);
var cfg = builder.Configuration;

builder.Services.AddDbContext<AppDbContext>(o => o.UseSqlServer(cfg.GetConnectionString("Default")));
builder.Services.AddControllers().AddJsonOptions(o =>
    o.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter()));
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

builder.Services.AddScoped<TokenService>();
builder.Services.AddScoped<AttendanceCalculator>();

// Hidden ERP bridge: typed HttpClient to the college-domain ERP API + background sender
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

builder.Services.AddCors(o => o.AddPolicy("web", p => p
    .WithOrigins(cfg.GetSection("Cors:Origins").Get<string[]>() ?? Array.Empty<string>())
    .AllowAnyHeader().AllowAnyMethod()));

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    db.Database.Migrate();
    DbSeeder.Seed(db);
}

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseHttpsRedirection();
app.UseCors("web");
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();
app.Run();
```

## 17. Create the database and run
```bash
dotnet ef migrations add Init
dotnet ef database update
dotnet run
```
Swagger: `https://localhost:xxxx/swagger` (the port is printed in the console).

## 18. API summary
| Method | URL | Purpose |
|--------|-----|---------|
| GET | `/api/config/public` | College name, website link, email domain, Google client id |
| POST | `/api/auth/register` | Create faculty account (college email only) |
| POST | `/api/auth/login` | Login with college email or employee ID |
| POST | `/api/auth/google` | Google sign-in (college Google account only) |
| GET | `/api/classes` | Faculty's class list |
| GET | `/api/classes/{id}/students` | Students + regular % + period % |
| GET | `/api/classes/student/{id}/history` | Student details history |
| GET/POST | `/api/attendance/regular` | Morning/Afternoon attendance |
| GET/POST | `/api/attendance/period` | Period-wise attendance |

There is **no** `/erp` endpoint. The ERP is reached only by `ErpSyncWorker`.
