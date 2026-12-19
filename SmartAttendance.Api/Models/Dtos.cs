namespace SmartAttendance.Api.Models;

public record RegisterDto(string FullName, string EmployeeId, string Department, string Email, string Password);
public record LoginDto(string Identifier, string Password);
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