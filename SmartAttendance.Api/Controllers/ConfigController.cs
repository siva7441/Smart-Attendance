using Microsoft.AspNetCore.Mvc;

namespace SmartAttendance.Api.Controllers;

[ApiController, Route("api/config")]
public class ConfigController(IConfiguration cfg) : ControllerBase
{
    [HttpGet("public")]
    public IActionResult Get() => Ok(new
    {
        collegeName = cfg["College:Name"],
        websiteUrl = cfg["College:WebsiteUrl"],
        emailDomain = cfg["College:EmailDomain"],
        googleClientId = cfg["Google:ClientId"]
    });
}