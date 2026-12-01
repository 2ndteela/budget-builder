# Client: build the static bundle that the server serves from wwwroot.
FROM node:24-alpine AS client
WORKDIR /src/client
COPY client/package.json client/package-lock.json ./
RUN npm ci
COPY client/ ./
RUN npm run build

# Server: restore separately so package downloads are cached across code-only changes.
FROM mcr.microsoft.com/dotnet/sdk:11.0 AS server
WORKDIR /src/server
COPY server/budget-server.csproj ./
RUN dotnet restore
COPY server/ ./
RUN dotnet publish -c Release -o /app --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:11.0
WORKDIR /app
COPY --from=server /app ./
COPY --from=client /src/client/dist ./wwwroot

# The database lives on a mounted volume; /data is created here so the non-root
# app user (UID 1654) owns it when nothing is mounted.
RUN mkdir -p /data && chown $APP_UID:$APP_UID /data
USER $APP_UID

ENV ASPNETCORE_ENVIRONMENT=Production \
    ASPNETCORE_HTTP_PORTS=8080 \
    DataDirectory=/data
EXPOSE 8080
ENTRYPOINT ["dotnet", "budget-server.dll"]
