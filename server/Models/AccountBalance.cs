using System.Text.Json.Serialization;

namespace budget_server.Models;

// An account's balance on a given day, from an OFX/QBO import or entered by hand. One per account per day.
public class AccountBalance
{
    public int Id { get; set; }
    public int AccountId { get; set; }
    public DateOnly Date { get; set; }
    public decimal Amount { get; set; }

    [JsonIgnore]
    public Account? Account { get; set; }
}
