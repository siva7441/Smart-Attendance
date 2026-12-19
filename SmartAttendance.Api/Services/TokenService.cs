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