function redact(value: unknown): unknown {
  if (typeof value === "string") {
    return value.replace(/croo_sk_[A-Za-z0-9_-]+/g, "croo_sk_[REDACTED]");
  }
  if (Array.isArray(value)) {
    return value.map(redact);
  }
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, redact(entry)]));
  }
  return value;
}

export const safeLogger = {
  info: (message: string, ...details: unknown[]) => console.info(message, ...details.map(redact)),
  warn: (message: string, ...details: unknown[]) => console.warn(message, ...details.map(redact)),
  error: (message: string, ...details: unknown[]) => console.error(message, ...details.map(redact)),
  debug: (message: string, ...details: unknown[]) => console.debug(message, ...details.map(redact)),
};
