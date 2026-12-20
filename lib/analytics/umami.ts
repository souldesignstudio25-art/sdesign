'use client'

export const UMAMI_WEBSITE_ID = 'd465dae2-c72c-4b6a-8807-4906ea32b3d9'
export const UMAMI_SCRIPT_URL = 'https://cloud.umami.is/script.js'

type UmamiEventData = Record<string, string | number | boolean | undefined>

declare global {
  interface Window {
    umami?: {
      track: (
        eventOrPayload?: string | ((props: Record<string, unknown>) => Record<string, unknown>),
        data?: Record<string, string | number | boolean>
      ) => void
    }
  }
}

const BLOCKED_PII_KEYS = new Set([
  'name',
  'email',
  'phone',
  'mobile',
  'message',
  'address',
  'token',
  'password',
])

function sanitizeEventData(data?: UmamiEventData): Record<string, string | number | boolean> | undefined {
  if (!data) return undefined
  const clean: Record<string, string | number | boolean> = {}
  for (const [key, value] of Object.entries(data)) {
    if (value === undefined) continue
    if (BLOCKED_PII_KEYS.has(key.toLowerCase())) continue
    clean[key] = value
  }
  return Object.keys(clean).length > 0 ? clean : undefined
}

export function trackEvent(eventName: string, data?: UmamiEventData): void {
  if (typeof window === 'undefined') return
  try {
    const umami = window.umami
    if (!umami || typeof umami.track !== 'function') return
    const cleanData = sanitizeEventData(data)
    if (cleanData) {
      umami.track(eventName, cleanData)
    } else {
      umami.track(eventName)
    }
  } catch {
    // Analytics must never break website functionality
  }
}

export function trackPageView(url?: string): void {
  if (typeof window === 'undefined') return
  try {
    const umami = window.umami
    if (!umami || typeof umami.track !== 'function') return
    umami.track((props) => ({
      ...props,
      ...(url ? { url } : {}),
    }))
  } catch {
    // Ignore analytics failures
  }
}

export function trackServiceView(serviceSlug: string, serviceTitle?: string): void {
  trackEvent('service_page_view', {
    serviceSlug,
    ...(serviceTitle ? { serviceTitle } : {}),
  })
}

export function trackProjectView(projectSlug: string, projectTitle?: string): void {
  trackEvent('project_view', {
    projectSlug,
    ...(projectTitle ? { projectTitle } : {}),
  })
}

export function trackEnquirySuccess(context?: string): void {
  trackEvent('enquiry_form_success', context ? { context } : undefined)
}
