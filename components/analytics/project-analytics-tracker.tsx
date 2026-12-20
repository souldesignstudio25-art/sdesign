'use client'

import { useEffect } from 'react'
import { trackProjectView } from '@/lib/analytics/ga4'
import { trackProjectView as trackUmamiProjectView } from '@/lib/analytics/umami'

interface ProjectAnalyticsTrackerProps {
  slug: string
  name: string
}

export function ProjectAnalyticsTracker({ slug, name }: ProjectAnalyticsTrackerProps) {
  useEffect(() => {
    if (!slug) return
    trackProjectView(slug, name)
    trackUmamiProjectView(slug, name)
  }, [slug, name])

  return null
}
