# Local OpenTelemetry traces

This setup sends local Next.js and Express traces to Jaeger. It uses a local
MongoDB container on port 27018 so the demo never connects to the database in
`.env` or Production. Jaeger stores traces in memory; they disappear when its
container is removed.

## Start the services

From the repository root:

```powershell
docker compose -f observability/docker-compose.yml up -d
```

In separate terminals, start the backend and frontend:

```powershell
Set-Location be/be-inventori
npm run dev:otel
```

```powershell
Set-Location fe/fe-inventori
npm run dev:otel
```

Open the login page at <http://localhost:3001/auth/login> and submit a
non-existent test email such as `trace-demo@example.test` with any password.
The request goes through Next.js, the API proxy, Express, and the local
MongoDB, producing a trace without changing Production data.

## View a trace

Open <http://localhost:16686>, select `rakit-fe` or `rakit-be`, and find a
request. The trace should include spans from Next.js, the API proxy, Express,
and MongoDB under one trace ID. Failed requests are marked `ERROR`; inspect
`app.error.message` for the HTTP/API reason, `app.error.details` for safe
field-level validation messages, and `error.message` or the `exception` event
for a caught server error. Error messages are redacted and truncated; request
bodies, passwords, and tokens are never recorded.

Stop and remove the local containers from the repository root:

```powershell
docker compose -f observability/docker-compose.yml down
```
