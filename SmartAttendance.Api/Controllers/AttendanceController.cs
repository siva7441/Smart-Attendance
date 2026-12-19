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

    private async Task<IActionResult?> ValidateStudents(int classId, List<MarkItem> items)
    {
        if (items.Count == 0) return BadRequest(new { message = "No students to save." });
        var ids = items.Select(i => i.StudentId).ToList();
        var count = await db.Students.CountAsync(s => s.ClassSectionId == classId && ids.Contains(s.Id));
        return count == ids.Count ? null : BadRequest(new { message = "Some students are not in this class." });
    }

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