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
    public string? PasswordHash { get; set; }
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

public class PeriodAttendance
{
    public int Id { get; set; }
    public int StudentId { get; set; }
    public Student Student { get; set; } = null!;
    public DateOnly Date { get; set; }
    public int Period { get; set; }
    public string Subject { get; set; } = "";
    public AttendanceStatus Status { get; set; }
    public int MarkedByFacultyId { get; set; }
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}

public class ErpSyncItem
{
    public int Id { get; set; }
    public string Kind { get; set; } = "Regular";
    public string PayloadJson { get; set; } = "";
    public SyncStatus Status { get; set; } = SyncStatus.Pending;
    public int Attempts { get; set; }
    public string? LastError { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? LastTriedAt { get; set; }
}