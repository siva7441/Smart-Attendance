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