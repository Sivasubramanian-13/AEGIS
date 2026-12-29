import dotenv from 'dotenv'

dotenv.config()

function normalizeUrl(value: string) {
  return value.trim().replace(/\/+$/, '')
}

const clientUrl = normalizeUrl(
  process.env.CLIENT_URL || 'http://localhost:5173'
)

const extraCorsOrigins = (process.env.CORS_ORIGINS || '')
  .split(',')
  .map(origin => normalizeUrl(origin))
  .filter(Boolean)

export const config = {
  port: Number(process.env.PORT) || 5000,
  clientUrl,
  corsOrigins: Array.from(new Set([clientUrl, ...extraCorsOrigins])),
  nodeEnv: process.env.NODE_ENV || 'development',
}
