'use client'

import { useState, useMemo } from 'react'
import Link from 'next/link'
import { ArrowUpRight, Search, X } from 'lucide-react'
import type { Project } from '@/lib/projects'

type WorkGalleryViewProps = {
  projects: Project[]
  initialCategory?: string
  showSearch?: boolean
}

export function WorkGalleryView({ projects, showSearch = true }: WorkGalleryViewProps) {
  const [searchQuery, setSearchQuery] = useState('')

  const filteredProjects = useMemo(() => {
    const query = searchQuery.toLowerCase().trim()
    if (!query) return projects
    return projects.filter((project) => {
      return (
        project.title.toLowerCase().includes(query) ||
        project.location.toLowerCase().includes(query) ||
        project.meta.toLowerCase().includes(query) ||
        project.description.toLowerCase().includes(query) ||
        project.details.some((d) => d.toLowerCase().includes(query))
      )
    })
  }, [projects, searchQuery])

  return (
    <div className="work-gallery-container w-full">
      {/* Control Bar: Clean Archive Status & Search */}
      <div className="work-control-bar">
        <div className="work-status-bar">
          <span className="status-kicker font-mono text-xs uppercase tracking-widest text-[#d9b686]">
            ( ARCHIVE / {filteredProjects.length < 10 ? `0${filteredProjects.length}` : filteredProjects.length} )
          </span>
          <span className="status-note text-xs text-[#a8a195] font-light hidden sm:inline">
            Showing {filteredProjects.length} of {projects.length} architectural commissions
          </span>
        </div>

        {showSearch && (
          <div className="work-tools">
            <div className="work-search-wrapper">
              <Search className="search-icon" size={15} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search projects, locations..."
                className="work-search-input"
                aria-label="Search projects"
                suppressHydrationWarning
              />
              {searchQuery && (
                <button
                  className="search-clear-btn"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  suppressHydrationWarning
                >
                  <X size={14} />
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Projects Display: Editorial List View Exclusively */}
      <div className="work-editorial-list">
        {filteredProjects.map((project, index) => {
          const formattedIndex = index + 1 < 10 ? `0${index + 1}` : String(index + 1)
          return (
            <article key={project.slug} className="editorial-row group">
              <div className="editorial-row-meta">
                <span className="editorial-index font-mono">{formattedIndex}</span>
                <span className="editorial-year">{project.year}</span>
              </div>

              <div className="editorial-main">
                <Link href={`/work/${project.slug}`} className="editorial-title-link">
                  <h2>{project.title}</h2>
                </Link>
                <p className="editorial-desc">{project.description}</p>
                <div className="editorial-tags">
                  <span>{project.category}</span>
                  <span className="dot">·</span>
                  <span>{project.location}</span>
                  <span className="dot">·</span>
                  <span>{project.area}</span>
                </div>
              </div>

              <div className="editorial-image-preview">
                <Link
                  href={`/work/${project.slug}`}
                  tabIndex={-1}
                  aria-hidden="true"
                  className="editorial-thumb-link block overflow-hidden rounded"
                >
                  <div
                    className="editorial-thumb"
                    style={{ backgroundImage: `url(${project.thumbnailImage || project.image})` }}
                  />
                </Link>
              </div>

              <div className="editorial-actions">
                <Link
                  href={`/work/${project.slug}`}
                  className="editorial-arrow-link"
                  aria-label={`Open ${project.title}`}
                >
                  <ArrowUpRight size={22} />
                </Link>
              </div>
            </article>
          )
        })}
      </div>

      {/* Empty State */}
      {filteredProjects.length === 0 && (
        <div className="work-empty-state">
          <h3>No architectural commissions found</h3>
          <p>Try refining your search term to explore available projects.</p>
          <button
            className="text-link text-[#d9b686] underline font-mono text-xs uppercase tracking-wider"
            onClick={() => setSearchQuery('')}
            suppressHydrationWarning
          >
            Clear search
          </button>
        </div>
      )}
    </div>
  )
}
