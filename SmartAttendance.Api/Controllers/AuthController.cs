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

    private bool IsDemoMode => cfg.GetValue<bool>("DemoMode:Enabled");

    [HttpPost("register")]
    public async Task<IActionResult> Register(RegisterDto d)
    {
        var email = d.Email.Trim().ToLowerInvariant();
        if (!IsDemoMode && !IsCollegeEmail(email))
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
        if (!p.EmailVerified)
            return Unauthorized(new { message = "Google email not verified." });
        if (!IsDemoMode && !IsCollegeEmail(email))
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