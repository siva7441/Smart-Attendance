using Microsoft.EntityFrameworkCore;
using SmartAttendance.Api.Data;
using SmartAttendance.Api.Models;

namespace SmartAttendance.Api.Services;

public class ErpSyncWorker(IServiceScopeFactory scopes, IConfiguration cfg, ILogger<ErpSyncWorker> log)
    : BackgroundService
{
    private const int MaxAttempts = 8;

    protected override async Task ExecuteAsync(CancellationToken ct)
    {
        while (!ct.IsCancellationRequested)
        {
            try
            {
                if (cfg.GetValue<bool>("Erp:Enabled")) await RunOnce(ct);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                log.LogError(ex, "ERP sync loop error");
            }
            await Task.Delay(TimeSpan.FromSeconds(15), ct);
        }
    }

    private async Task RunOnce(CancellationToken ct)
    {
        using var scope = scopes.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var bridge = scope.ServiceProvider.GetRequiredService<IErpBridge>();

        var batch = await db.ErpSyncQueue
            .Where(x => x.Status == SyncStatus.Pending)
            .OrderBy(x => x.Id).Take(50).ToListAsync(ct);

        foreach (var item in batch)
        {
            item.Attempts++;
            item.LastTriedAt = DateTime.UtcNow;
            try
            {
                var ok = await bridge.SendAsync(item.Kind, item.PayloadJson, ct);
                if (ok) item.Status = SyncStatus.Sent;
                else if (item.Attempts >= MaxAttempts) item.Status = SyncStatus.Failed;
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                item.LastError = ex.Message;
                if (item.Attempts >= MaxAttempts) item.Status = SyncStatus.Failed;
            }
        }
        await db.SaveChangesAsync(ct);
    }
}