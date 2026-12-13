export interface AppConfig {
  brandName: string;
  nodeEnv: string;
  port: number;
  host: string;
  apiPrefix: string;
  corsOrigins: string[];
  maxFileSizeBytes: number;
  maxFilesPerRequest: number;
  maxImagePixels: number;
  maxPdfPages: number;
  maxConcurrentJobs: number;
  requestTimeoutMs: number;
  rateLimitTtlMs: number;
  rateLimitMax: number;
  tempDir: string;
  tempFileTtlMs: number;
  cleanupIntervalMs: number;
  logLevel: string;
}

export function loadAppConfig(): AppConfig {
  const maxFileSizeMb = Number(process.env['MAX_FILE_SIZE_MB'] ?? 50);
  return {
    brandName: process.env['BRAND_NAME'] ?? 'FileZyro',
    nodeEnv: process.env['NODE_ENV'] ?? 'development',
    port: Number(process.env['API_PORT'] ?? 3001),
    host: process.env['API_HOST'] ?? '0.0.0.0',
    apiPrefix: process.env['API_PREFIX'] ?? 'api/v1',
    corsOrigins: (process.env['CORS_ORIGINS'] ?? 'http://localhost:4200,http://localhost:8080')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    maxFileSizeBytes: Math.max(1, maxFileSizeMb) * 1024 * 1024,
    maxFilesPerRequest: Number(process.env['MAX_FILES_PER_REQUEST'] ?? 20),
    maxImagePixels: Number(process.env['MAX_IMAGE_PIXELS'] ?? 100_000_000),
    maxPdfPages: Number(process.env['MAX_PDF_PAGES'] ?? 300),
    maxConcurrentJobs: Number(process.env['MAX_CONCURRENT_JOBS'] ?? 4),
    requestTimeoutMs: Number(process.env['REQUEST_TIMEOUT_MS'] ?? 60_000),
    rateLimitTtlMs: Number(process.env['RATE_LIMIT_TTL_MS'] ?? 60_000),
    rateLimitMax: Number(process.env['RATE_LIMIT_MAX'] ?? 60),
    tempDir: process.env['TEMP_DIR'] ?? './tmp/filezyro',
    tempFileTtlMs: Number(process.env['TEMP_FILE_TTL_MS'] ?? 300_000),
    cleanupIntervalMs: Number(process.env['CLEANUP_INTERVAL_MS'] ?? 60_000),
    logLevel: process.env['LOG_LEVEL'] ?? 'info',
  };
}
