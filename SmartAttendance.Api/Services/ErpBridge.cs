using System.Text;

namespace SmartAttendance.Api.Services;

public interface IErpBridge
{
    Task<bool> SendAsync(string kind, string payloadJson, CancellationToken ct);
}

public class ErpBridge(HttpClient http, ILogger<ErpBridge> log) : IErpBridge
{
    public async Task<bool> SendAsync(string kind, string payloadJson, CancellationToken ct)
    {
        if (http.BaseAddress is null) return false;

        var path = kind == "Period" ? "attendance/period" : "attendance/regular";

        using var content = new StringContent(payloadJson, Encoding.UTF8, "application/json");
        var res = await http.PostAsync(path, content, ct);

        if (!res.IsSuccessStatusCode)
            log.LogWarning("ERP bridge {Kind} failed: {Status}", kind, (int)res.StatusCode);

        return res.IsSuccessStatusCode;
    }
}