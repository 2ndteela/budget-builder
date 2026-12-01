using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using budget_server.Data;
using budget_server.Models;

namespace budget_server.Controllers;

[ApiController]
[Route("api/account-balances")]
public class AccountBalancesController : ControllerBase
{
    private readonly BudgetContext _context;

    public AccountBalancesController(BudgetContext context)
    {
        _context = context;
    }

    // startDate/endDate are YYYY-MM, matching the other range endpoints; endDate covers its whole month
    [HttpGet]
    public async Task<ActionResult<IEnumerable<AccountBalance>>> GetBalances([FromQuery] string? startDate, [FromQuery] string? endDate)
    {
        var query = _context.AccountBalances.AsQueryable();

        if (!string.IsNullOrEmpty(startDate))
        {
            if (!DateOnly.TryParse(startDate + "-01", out var start))
                return BadRequest("Invalid startDate format. Expected YYYY-MM");

            var end = start;
            if (!string.IsNullOrEmpty(endDate) && !DateOnly.TryParse(endDate + "-01", out end))
                return BadRequest("Invalid endDate format. Expected YYYY-MM");

            var endExclusive = end.AddMonths(1);
            query = query.Where(b => b.Date >= start && b.Date < endExclusive);
        }

        return await query.OrderBy(b => b.Date).ToListAsync();
    }

    // Upserts on (AccountId, Date) so re-importing the same day's export replaces its snapshot
    [HttpPost("bulk")]
    public async Task<ActionResult<IEnumerable<AccountBalance>>> UpsertBalances(List<AccountBalance> balances)
    {
        var saved = new List<AccountBalance>();

        // Unsaved adds are invisible to the lookup below, so collapse same-key rows first
        var latestPerKey = balances
            .GroupBy(b => new { b.AccountId, b.Date })
            .Select(g => g.Last());

        foreach (var balance in latestPerKey)
        {
            var existing = await _context.AccountBalances
                .FirstOrDefaultAsync(b => b.AccountId == balance.AccountId && b.Date == balance.Date);

            if (existing == null)
            {
                balance.Id = 0;
                _context.AccountBalances.Add(balance);
                saved.Add(balance);
            }
            else
            {
                existing.Amount = balance.Amount;
                saved.Add(existing);
            }
        }

        await _context.SaveChangesAsync();
        return saved;
    }

    // Date and amount are editable; the account is fixed. An account holds one balance per day.
    [HttpPut("{id:int}")]
    public async Task<ActionResult<AccountBalance>> UpdateBalance(int id, AccountBalance update)
    {
        var balance = await _context.AccountBalances.FindAsync(id);
        if (balance == null) return NotFound();

        var dateTaken = await _context.AccountBalances
            .AnyAsync(b => b.Id != id && b.AccountId == balance.AccountId && b.Date == update.Date);
        if (dateTaken) return Conflict("This account already has a balance on that date.");

        balance.Date = update.Date;
        balance.Amount = update.Amount;
        await _context.SaveChangesAsync();

        return balance;
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> DeleteBalance(int id)
    {
        var balance = await _context.AccountBalances.FindAsync(id);
        if (balance == null) return NotFound();

        _context.AccountBalances.Remove(balance);
        await _context.SaveChangesAsync();

        return NoContent();
    }
}
