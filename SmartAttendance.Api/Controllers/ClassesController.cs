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