'use client'

import { useEffect, useRef } from 'react'
import Script from 'next/script'
import { usePathname } from 'next/navigation'
import {
  UMAMI_SCRIPT_URL,
  UMAMI_WEBSITE_ID,
  trackEvent,
  trackServiceView,
} from '@/lib/analytics/umami'

export function UmamiAnalytics() {
  const pathname = usePathname()
  const isAdmin = pathname?.startsWith('/admin')
  const scroll50Sent = useRef(false)
  const scroll90Sent = useRef(false)

  // Reset scroll depth flags and track service/contact views on route change
  useEffect(() => {
    if (isAdmin || !pathname) return
    scroll50Sent.current = false
    scroll90Sent.current = false

    if (pathname.startsWith('/services/') && pathname !== '/services') {
      const slug = pathname.replace('/services/', '').split('/')[0]
      if (slug) trackServiceView(slug)
    }

    if (typeof window !== 'undefined' && window.location.hash === '#contact') {
      trackEvent('contact_page_view', { path: pathname })
    }
  }, [pathname, isAdmin])

  // Scroll depth (50% and 90%) listener
  useEffect(() => {
    if (isAdmin) return
    const onScroll = () => {
      const doc = document.documentElement
      const scrollable = doc.scrollHeight - window.innerHeight
      if (scrollable <= 0) return
      const pct = (window.scrollY / scrollable) * 100
      if (!scroll50Sent.current && pct >= 50) {
        scroll50Sent.current = true
        trackEvent('scroll_depth_50', { path: pathname || '/' })
      }
      if (!scroll90Sent.current && pct >= 90) {
        scroll90Sent.current = true
        trackEvent('scroll_depth_90', { path: pathname || '/' })
      }
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [pathname, isAdmin])

  // Delegated click listener for whatsapp, phone, email, and external links
  useEffect(() => {
    if (isAdmin) return
    const onClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null
      const anchor = target?.closest?.('a[href]') as HTMLAnchorElement | null
      if (!anchor) return
      const href = anchor.getAttribute('href') || ''
      if (!href) return

      if (href.startsWith('mailto:')) {
        trackEvent('email_click')
        return
      }
      if (href.startsWith('tel:')) {
        trackEvent('phone_click')
        return
      }
      if (href.includes('wa.me/') || href.includes('whatsapp.com')) {
        trackEvent('whatsapp_click')
        return
      }
      if (href.startsWith('http://') || href.startsWith('https://')) {
        try {
          const url = new URL(href)
          if (url.hostname !== window.location.hostname) {
            trackEvent('external_link_click', { host: url.hostname })
          }
        } catch {
          // Ignore invalid URLs
        }
      }
    }
    document.addEventListener('click', onClick, { passive: true })
    return () => document.removeEventListener('click', onClick)
  }, [isAdmin])

  if (isAdmin) return null

  return (
    <Script
      src={UMAMI_SCRIPT_URL}
      data-website-id={UMAMI_WEBSITE_ID}
      strategy="afterInteractive"
    />
  )
}
