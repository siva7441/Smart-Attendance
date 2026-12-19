using Microsoft.EntityFrameworkCore;
using SmartAttendance.Api.Data;
using SmartAttendance.Api.Models;

namespace SmartAttendance.Api.Services;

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