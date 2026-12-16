import { NextResponse } from 'next/server'
import { withAdminDb } from '@/lib/cms/api-helpers'
import { isCloudinaryConfigured } from '@/lib/storage/cloudinary'
import {
  isB2Configured,
  validateB2MediaFile,
  buildB2ObjectKey,
  createB2PresignedUploadUrl,
} from '@/lib/storage/b2'
import { v2 as cloudinary } from 'cloudinary'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const { actor, errorResponse } = await withAdminDb()
  if (errorResponse || !actor) return errorResponse!

  const { searchParams } = new URL(request.url)
  const type = searchParams.get('type') === 'video' ? 'video' : 'image'

  if (isB2Configured()) {
    const fileName = searchParams.get('fileName') || `asset.${type === 'video' ? 'mp4' : 'jpg'}`
    const mimeType =
      searchParams.get('mimeType') || (type === 'video' ? 'video/mp4' : 'image/jpeg')
    const fileSizeRaw = searchParams.get('fileSize')
    const fileSize = fileSizeRaw ? Number(fileSizeRaw) : undefined

    const validation = validateB2MediaFile({
      mimeType,
      fileSize: Number.isFinite(fileSize) ? fileSize : undefined,
      isVideo: type === 'video',
    })

    if (!validation.valid) {
      return NextResponse.json({ error: validation.error }, { status: 400 })
    }

    const key = buildB2ObjectKey(type, fileName)
    const presigned = await createB2PresignedUploadUrl({
      key,
      contentType: mimeType,
      expiresIn: 900,
    })

    return NextResponse.json({
      configured: true,
      provider: 'b2',
      uploadUrl: presigned.uploadUrl,
      key: presigned.key,
      publicUrl: presigned.publicUrl,
      contentType: mimeType,
      expiresIn: presigned.expiresIn,
      resourceType: type,
    })
  }

  if (!isCloudinaryConfigured()) {
    return NextResponse.json({
      configured: false,
      message: 'Neither Backblaze B2 nor Cloudinary is configured in environment variables.',
    })
  }

  const folder = `s_designs/${type}s`
  const timestamp = Math.floor(Date.now() / 1000)

  const signature = cloudinary.utils.api_sign_request(
    { timestamp, folder },
    process.env.CLOUDINARY_API_SECRET!
  )

  return NextResponse.json({
    configured: true,
    provider: 'cloudinary',
    cloudName: process.env.CLOUDINARY_CLOUD_NAME,
    apiKey: process.env.CLOUDINARY_API_KEY,
    timestamp,
    folder,
    signature,
    resourceType: type === 'video' ? 'video' : 'auto',
  })
}
