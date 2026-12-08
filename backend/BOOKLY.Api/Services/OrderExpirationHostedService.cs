namespace BOOKLY.Api.Services;

/// <summary>
/// Background hosted service that periodically sweeps overdue PENDING_PAYMENT orders
/// past their ExpiresAt timestamp, transitioning them to CANCELLED / EXPIRED and releasing
/// reserved inventory via IOrderService.ExpirePendingOrdersAsync.
/// </summary>
public class OrderExpirationHostedService : BackgroundService
{
    private static readonly TimeSpan SweepInterval = TimeSpan.FromSeconds(60);

    private readonly IServiceScopeFactory _scopeFactory;
    private readonly ILogger<OrderExpirationHostedService> _logger;

    public OrderExpirationHostedService(
        IServiceScopeFactory scopeFactory,
        ILogger<OrderExpirationHostedService> logger)
    {
        _scopeFactory = scopeFactory;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(SweepInterval);

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                if (!await timer.WaitForNextTickAsync(stoppingToken))
                {
                    break;
                }

                await using var scope = _scopeFactory.CreateAsyncScope();
                var orderService = scope.ServiceProvider.GetRequiredService<IOrderService>();
                var expiredCount = await orderService.ExpirePendingOrdersAsync(stoppingToken);

                if (expiredCount > 0)
                {
                    _logger.LogInformation(
                        "OrderExpirationHostedService automatically expired {ExpiredCount} overdue pending-payment order(s).",
                        expiredCount);
                }
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                _logger.LogError(
                    ex,
                    "Error occurred while sweeping overdue pending-payment orders. Will retry on next interval.");
            }
        }
    }
}
