import { registerOTel } from "@vercel/otel";

export function register() {
  if (
    process.env.NODE_ENV !== "development" ||
    process.env.OTEL_EXPORTER_OTLP_ENDPOINT !== "http://127.0.0.1:4318"
  ) {
    return;
  }

  registerOTel({ serviceName: "rakit-fe" });
}
