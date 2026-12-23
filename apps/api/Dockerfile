FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY Yaksa.csproj .
RUN dotnet restore Yaksa.csproj
COPY . .
RUN dotnet publish Yaksa.csproj --no-restore -c Release -o /out
FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=build /out .
# Sign-in keys live on a Compose volume so sessions survive a rebuild.
RUN mkdir -p /home/app/.aspnet/DataProtection-Keys && chown -R app:app /home/app/.aspnet
USER app
ENTRYPOINT ["dotnet","Yaksa.dll"]
