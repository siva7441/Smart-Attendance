using Microsoft.EntityFrameworkCore;
using SmartAttendance.Api.Models;

namespace SmartAttendance.Api.Data;

public static class DbSeeder
{
    public static void Seed(AppDbContext db)
    {
        // Ensure database and tables are created
        db.Database.EnsureCreated();
        
        // Check if tables exist and have data
        var hasData = false;
        try {
            hasData = db.ClassSections.Any();
        } catch {
            // Tables don't exist yet
        }
        
        if (!hasData)
        {
            var cls = new ClassSection { Department = "AI & DS", Year = 2, Section = "A" };
            cls.Students.AddRange(new[]
            {
                new Student { RegisterNumber = "25ad055", FullName = "Siva" },
                new Student { RegisterNumber = "25ad056", FullName = "santa" },
                new Student { RegisterNumber = "25ad057", FullName = "kavin" },
                new Student { RegisterNumber = "25ad058", FullName = "Jeya" },
                new Student { RegisterNumber = "25ad059", FullName = "logesh" },
            });
            db.ClassSections.Add(cls);
            db.SaveChanges();
        }

        if (!db.Faculties.Any())
        {
            db.Faculties.Add(new Faculty
            {
                FullName = "Demo Faculty",
                EmployeeId = "FAC001",
                Department = "AI & DS",
                Email = "demo@college.ac.in",
                PasswordHash = BCrypt.Net.BCrypt.HashPassword("demo1234")
            });
            db.SaveChanges();
        }
    }
}
