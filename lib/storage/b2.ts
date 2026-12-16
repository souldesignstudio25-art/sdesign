import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { ALLOWED_IMAGE_MIMES, ALLOWED_VIDEO_MIMES } from './cloudinary'

export const B2_MAX_IMAGE_BYTES = 25 * 1024 * 1024 // 25 MB
export const B2_MAX_VIDEO_BYTES = 250 * 1024 * 1024 // 250 MB

export function getB2Config() {
  return {
    endpoint: process.env.B2_ENDPOINT?.trim() || '',
    region: process.env.B2_REGION?.trim() || 'us-east-005',
    bucket: process.env.B2_BUCKET_NAME?.trim() || '',
    keyId: process.env.B2_KEY_ID?.trim() || '',
    applicationKey: process.env.B2_APPLICATION_KEY?.trim() || '',
    publicUrl: process.env.B2_PUBLIC_URL?.trim().replace(/\/+$/, '') || '',
  }
}

export function isB2Configured(): boolean {
  const cfg = getB2Config()
  return Boolean(cfg.endpoint && cfg.region && cfg.bucket && cfg.keyId && cfg.applicationKey)
}

let cachedClient: S3Client | null = null
let cachedClientKey = ''

export function getB2Client(): S3Client {
  const cfg = getB2Config()
  if (!cfg.endpoint || !cfg.bucket || !cfg.keyId || !cfg.applicationKey) {
    throw new Error('Backblaze B2 is not configured in environment variables.')
  }

  const fingerprint = `${cfg.endpoint}|${cfg.region}|${cfg.keyId}`
  if (!cachedClient || cachedClientKey !== fingerprint) {
    cachedClient = new S3Client({
      endpoint: cfg.endpoint,
      region: cfg.region,
      credentials: {
        accessKeyId: cfg.keyId,
        secretAccessKey: cfg.applicationKey,
      },
      forcePathStyle: true,
    })
    cachedClientKey = fingerprint
  }

  return cachedClient
}

export function validateB2MediaFile({
  mimeType,
  fileSize,
  isVideo,
}: {
  mimeType: string
  fileSize?: number
  isVideo: boolean
}): { valid: boolean; error?: string } {
  const normalizedMime = mimeType.toLowerCase().trim()
  const allowed = isVideo ? ALLOWED_VIDEO_MIMES : ALLOWED_IMAGE_MIMES

  if (!normalizedMime || !allowed.has(normalizedMime)) {
    return {
      valid: false,
      error: `Unsupported ${isVideo ? 'video' : 'image'} MIME type: ${mimeType || 'unknown'}`,
    }
  }

  if (typeof fileSize === 'number' && fileSize > 0) {
    const maxBytes = isVideo ? B2_MAX_VIDEO_BYTES : B2_MAX_IMAGE_BYTES
    if (fileSize > maxBytes) {
      const maxMb = Math.round(maxBytes / (1024 * 1024))
      return {
        valid: false,
        error: `File size exceeds the ${maxMb} MB limit for ${isVideo ? 'videos' : 'images'}.`,
      }
    }
  }

  return { valid: true }
}

export function sanitizeFileName(fileName: string): string {
  const base = fileName
    .replace(/\.[^.]+$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
  const extMatch = fileName.match(/\.([a-zA-Z0-9]+)$/)
  const ext = extMatch ? extMatch[1].toLowerCase() : 'bin'
  return `${base || 'asset'}.${ext}`
}

export function buildB2ObjectKey(type: 'image' | 'video', fileName: string): string {
  const folder = type === 'video' ? 's_designs/videos' : 's_designs/images'
  const safeName = sanitizeFileName(fileName)
  const rand = Math.random().toString(36).slice(2, 7)
  return `${folder}/${Date.now()}-${rand}-${safeName}`
}

export async function uploadB2Buffer({
  buffer,
  key,
  contentType,
}: {
  buffer: Buffer
  key: string
  contentType: string
}): Promise<{ key: string; publicUrl: string }> {
  const cfg = getB2Config()
  const client = getB2Client()

  await client.send(
    new PutObjectCommand({
      Bucket: cfg.bucket,
      Key: key,
      Body: buffer,
      ContentType: contentType,
      CacheControl: 'public, max-age=31536000, immutable',
    })
  )

  return {
    key,
    publicUrl: getStableMediaUrl(key),
  }
}

export async function createB2PresignedUploadUrl({
  key,
  contentType,
  expiresIn = 900,
}: {
  key: string
  contentType: string
  expiresIn?: number
}): Promise<{ uploadUrl: string; key: string; publicUrl: string; expiresIn: number }> {
  const cfg = getB2Config()
  const client = getB2Client()

  const command = new PutObjectCommand({
    Bucket: cfg.bucket,
    Key: key,
    ContentType: contentType,
    CacheControl: 'public, max-age=31536000, immutable',
  })

  const uploadUrl = await getSignedUrl(client, command, { expiresIn })

  return {
    uploadUrl,
    key,
    publicUrl: getStableMediaUrl(key),
    expiresIn,
  }
}

export async function getB2SignedReadUrl(key: string, expiresIn = 3600): Promise<string> {
  const cfg = getB2Config()
  const client = getB2Client()

  const command = new GetObjectCommand({
    Bucket: cfg.bucket,
    Key: key,
  })

  return getSignedUrl(client, command, { expiresIn })
}

export async function deleteB2Object(key: string): Promise<void> {
  const cfg = getB2Config()
  const client = getB2Client()

  await client.send(
    new DeleteObjectCommand({
      Bucket: cfg.bucket,
      Key: key,
    })
  )
}

/**
 * Returns a stable, non-expiring URL for storing in MongoDB or rendering in components.
 * When B2_PUBLIC_URL is set, returns the direct public URL.
 * Otherwise, returns the internal `/api/media/<key>` delivery route.
 */
export function getStableMediaUrl(key: string): string {
  const cleanKey = key.replace(/^\/+/, '')
  const cfg = getB2Config()
  if (cfg.publicUrl) {
    return `${cfg.publicUrl}/${cleanKey}`
  }
  return `/api/media/${cleanKey}`
}

/**
 * Extracts a B2 object key from a stored URL or key string, or returns null if not a B2 reference.
 */
export function extractB2Key(urlOrKey?: string | null): string | null {
  if (!urlOrKey || typeof urlOrKey !== 'string') return null
  const trimmed = urlOrKey.trim()
  if (!trimmed) return null

  if (trimmed.startsWith('/api/media/')) {
    return trimmed.slice('/api/media/'.length).split('?')[0]
  }
  if (trimmed.startsWith('b2://')) {
    return trimmed.slice('b2://'.length).split('?')[0]
  }

  const cfg = getB2Config()
  if (cfg.publicUrl && trimmed.startsWith(cfg.publicUrl + '/')) {
    return trimmed.slice(cfg.publicUrl.length + 1).split('?')[0]
  }

  if (trimmed.startsWith('s_designs/images/') || trimmed.startsWith('s_designs/videos/')) {
    return trimmed.split('?')[0]
  }

  return null
}

/**
 * Resolves a stored media reference (B2 key, /api/media/... path, or external Cloudinary/Unsplash URL)
 * into a deliverable URL without mutating external URLs.
 */
export function resolveMediaUrl(urlOrKey?: string | null): string {
  if (!urlOrKey || typeof urlOrKey !== 'string') return ''
  const trimmed = urlOrKey.trim()
  if (!trimmed) return ''

  const b2Key = extractB2Key(trimmed)
  if (b2Key) {
    return getStableMediaUrl(b2Key)
  }

  return trimmed
}
