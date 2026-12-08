namespace BOOKLY.Api.Services;

/// <summary>
/// Thrown when a required system setting key is missing from SystemSettings.
/// </summary>
public class SettingsNotFoundException : Exception
{
    public SettingsNotFoundException(string message) : base(message)
    {
    }
}

/// <summary>
/// Thrown when a caller submits an invalid setting update value.
/// </summary>
public class SettingsValidationException : Exception
{
    public SettingsValidationException(string message) : base(message)
    {
    }
}

/// <summary>
/// Thrown when an existing SystemSettings record contains an invalid or unparseable value.
/// </summary>
public class SettingsConfigurationException : Exception
{
    public SettingsConfigurationException(string message) : base(message)
    {
    }
}
