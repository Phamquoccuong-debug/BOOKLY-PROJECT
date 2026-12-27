# Build stage
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

COPY backend/BOOKLY.Api/BOOKLY.Api.csproj backend/BOOKLY.Api/
RUN dotnet restore backend/BOOKLY.Api/BOOKLY.Api.csproj

COPY backend/BOOKLY.Api/ backend/BOOKLY.Api/
RUN dotnet publish backend/BOOKLY.Api/BOOKLY.Api.csproj -c Release -o /app/publish --no-restore

# Runtime stage
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS final
WORKDIR /app

ENV ASPNETCORE_URLS=http://+:5000
ENV ASPNETCORE_ENVIRONMENT=Production

RUN mkdir -p /app/wwwroot/uploads && chown -R app:app /app

COPY --from=build --chown=app:app /app/publish ./

USER app
EXPOSE 5000

ENTRYPOINT ["dotnet", "BOOKLY.Api.dll"]
