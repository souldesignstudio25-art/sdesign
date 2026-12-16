import { NextResponse } from 'next/server'
import { getB2SignedReadUrl, isB2Configured } from '@/lib/storage/b2'

export const dynamic = 'force-dynamic'

export async function GET(
  _request: Request,
  context: { params: Promise<{ key: string[] }> }
) {
  if (!isB2Configured()) {
    return NextResponse.json(
      { error: 'Backblaze B2 storage is not configured.' },
      { status: 503 }
    )
  }

  const { key } = await context.params
  if (!Array.isArray(key) || key.length === 0) {
    return NextResponse.json({ error: 'Media key is required.' }, { status: 400 })
  }

  const objectKey = key.map((segment) => decodeURIComponent(segment)).join('/')

  if (
    objectKey.includes('..') ||
    (!objectKey.startsWith('s_designs/images/') && !objectKey.startsWith('s_designs/videos/'))
  ) {
    return NextResponse.json({ error: 'Invalid media key.' }, { status: 400 })
  }

  try {
    const signedUrl = await getB2SignedReadUrl(objectKey, 3600)
    return NextResponse.redirect(signedUrl, {
      status: 307,
      headers: {
        'Cache-Control': 'private, max-age=300',
      },
    })
  } catch (error) {
    console.error('B2 signed URL generation failed:', error)
    return NextResponse.json({ error: 'Failed to resolve media.' }, { status: 500 })
  }
}
