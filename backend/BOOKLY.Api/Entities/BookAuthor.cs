namespace BOOKLY.Api.Entities;

public class BookAuthor
{
    public int BookId { get; set; }
    public int AuthorId { get; set; }

    // Navigation properties
    public virtual Book Book { get; set; } = null!;
    public virtual Author Author { get; set; } = null!;
}
