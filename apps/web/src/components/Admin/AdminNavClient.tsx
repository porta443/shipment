'use client'

import { Link, useConfig, usePathname } from '@payloadcms/ui'
import {
  Blocks,
  ChevronRight,
  FileText,
  FlaskConical,
  FolderOpen,
  Globe,
  Image,
  Inbox,
  LayoutGrid,
  MessageSquareCode,
  Newspaper,
  PanelBottom,
  PanelTop,
  SearchCheck,
  Share2,
  ShieldCheck,
  Tags,
} from 'lucide-react'
import { formatAdminURL } from 'payload/shared'
import React, { useState } from 'react'

import type { AdminNavCounts } from './dashboardData'

export interface NavExtraEntity {
  slug: string
  kind: 'collection' | 'global'
  label: string
  href: string
}

export interface SeoSubNavItem {
  path: `/${string}`
  label: string
  feature: string
}

export interface AdminNavClientProps {
  counts: AdminNavCounts
  visibleCollections: string[]
  visibleGlobals: string[]
  canAccessForms: boolean
  canAccessSeo: boolean
  canAccessSocials: boolean
  socialsEnabled: boolean
  seoFeatures: Record<string, boolean>
  extraEntities: NavExtraEntity[]
}

const SEO_SUB_ITEMS: SeoSubNavItem[] = [
  { path: '/seo', label: 'Overview', feature: 'dashboard' },
  { path: '/sitemap-audit', label: 'Sitemap Audit', feature: 'sitemapAudit' },
  { path: '/redirects', label: 'Redirects', feature: 'redirects' },
  { path: '/performance', label: 'Performance', feature: 'performance' },
  { path: '/schema-builder', label: 'Schema.org', feature: 'schemaBuilder' },
  { path: '/seo-config', label: 'Settings', feature: 'settings' },
]

const scoreToneClass = (score: number | null): string => {
  if (score === null) return ''
  if (score >= 80) return 'p443-nav__badge--success'
  if (score >= 50) return 'p443-nav__badge--warning'
  return 'p443-nav__badge--danger'
}

export const AdminNavClient: React.FC<AdminNavClientProps> = ({
  counts,
  visibleCollections,
  visibleGlobals,
  canAccessForms,
  canAccessSeo,
  canAccessSocials,
  socialsEnabled,
  seoFeatures,
  extraEntities,
}) => {
  const pathname = usePathname() ?? ''
  const {
    config: {
      routes: { admin: adminRoute },
    },
  } = useConfig()

  const colSet = new Set(visibleCollections)
  const globalSet = new Set(visibleGlobals)

  const enabledSeoItems = SEO_SUB_ITEMS.filter((item) => seoFeatures[item.feature] !== false)
  const isOnSeoRoute = enabledSeoItems.some((item) => {
    const href = formatAdminURL({ adminRoute, path: item.path })
    return pathname === href || pathname.startsWith(`${href}/`)
  })
  const [seoExpanded, setSeoExpanded] = useState(isOnSeoRoute)

  const isExactOrChild = (href: string): boolean =>
    pathname === href || (pathname.startsWith(`${href}/`) && !pathname.includes('_abVariantOf'))

  const dashboardHref = formatAdminURL({ adminRoute })
  const isDashboard = pathname === dashboardHref || pathname === `${dashboardHref}/`

  const renderLink = ({
    key,
    href,
    id,
    label,
    srSuffix,
    icon,
    badge,
    badgeClass,
    active,
  }: {
    key?: string
    href: string
    id?: string
    label: string
    srSuffix?: string
    icon: React.ReactNode
    badge?: number | string | null
    badgeClass?: string
    active: boolean
  }) => (
    <Link
      key={key}
      aria-current={active ? 'page' : undefined}
      className={`nav__link p443-nav__link${active ? ' nav__link--selected p443-nav__link--active' : ''}`}
      href={href}
      id={id}
      prefetch={false}
    >
      <span aria-hidden="true" className="p443-nav__icon">
        {icon}
      </span>
      <span className="nav__link-label p443-nav__label">
        {label}
        {srSuffix ? <span className="sr-only">{srSuffix}</span> : null}
      </span>
      {badge !== null && badge !== undefined ? (
        <span className={`p443-nav__badge${badgeClass ? ` ${badgeClass}` : ''}`}>{badge}</span>
      ) : null}
    </Link>
  )

  return (
    <div className="p443-nav__groups">
      <div className="p443-nav__group">
        {renderLink({
          href: dashboardHref,
          id: 'nav-dashboard',
          label: 'Dashboard',
          icon: <LayoutGrid size={14} strokeWidth={1.75} />,
          active: isDashboard,
        })}
      </div>

      {(colSet.has('pages') || colSet.has('posts') || colSet.has('sections') || colSet.has('media')) && (
        <div className="p443-nav__group">
          <div className="p443-nav__heading">CONTENT</div>
          {colSet.has('pages') &&
            renderLink({
              href: formatAdminURL({ adminRoute, path: '/collections/pages' }),
              id: 'nav-pages',
              label: 'Pages',
              icon: <FileText size={14} strokeWidth={1.75} />,
              badge: counts.pages,
              active: isExactOrChild(formatAdminURL({ adminRoute, path: '/collections/pages' })),
            })}
          {colSet.has('posts') &&
            renderLink({
              href: formatAdminURL({ adminRoute, path: '/collections/posts' }),
              id: 'nav-posts',
              label: 'Posts',
              icon: <Newspaper size={14} strokeWidth={1.75} />,
              badge: counts.posts,
              active: isExactOrChild(formatAdminURL({ adminRoute, path: '/collections/posts' })),
            })}
          {colSet.has('sections') &&
            renderLink({
              href: formatAdminURL({ adminRoute, path: '/collections/sections' }),
              id: 'nav-sections',
              label: 'Reusable sections',
              icon: <Blocks size={14} strokeWidth={1.75} />,
              badge: counts.sections,
              active: isExactOrChild(formatAdminURL({ adminRoute, path: '/collections/sections' })),
            })}
          {colSet.has('media') &&
            renderLink({
              href: formatAdminURL({ adminRoute, path: '/collections/media' }),
              id: 'nav-media',
              label: 'Media',
              icon: <Image size={14} strokeWidth={1.75} />,
              badge: counts.media,
              active: isExactOrChild(formatAdminURL({ adminRoute, path: '/collections/media' })),
            })}
        </div>
      )}

      {(globalSet.has('header') || globalSet.has('footer') || canAccessForms) && (
        <div className="p443-nav__group">
          <div className="p443-nav__heading">SITE &amp; FORMS</div>
          {globalSet.has('header') &&
            renderLink({
              href: formatAdminURL({ adminRoute, path: '/globals/header' }),
              id: 'nav-global-header',
              label: 'Header',
              icon: <PanelTop size={14} strokeWidth={1.75} />,
              active: isExactOrChild(formatAdminURL({ adminRoute, path: '/globals/header' })),
            })}
          {globalSet.has('footer') &&
            renderLink({
              href: formatAdminURL({ adminRoute, path: '/globals/footer' }),
              id: 'nav-global-footer',
              label: 'Footer',
              icon: <PanelBottom size={14} strokeWidth={1.75} />,
              active: isExactOrChild(formatAdminURL({ adminRoute, path: '/globals/footer' })),
            })}
          {canAccessForms &&
            renderLink({
              href: formatAdminURL({ adminRoute, path: '/forms' }),
              id: 'nav-forms',
              label: 'Submissions',
              icon: <Inbox size={14} strokeWidth={1.75} />,
              badge: counts.formsSubmissions,
              active: isExactOrChild(formatAdminURL({ adminRoute, path: '/forms' })),
            })}
        </div>
      )}

      <div className="p443-nav__group">
        <div className="p443-nav__heading">GROWTH &amp; PLUGINS</div>
        {canAccessSeo && enabledSeoItems.length > 0 && (
          <div className="p443-nav__tree">
            <div className="p443-nav__tree-row">
              {renderLink({
                href: formatAdminURL({ adminRoute, path: enabledSeoItems[0].path }),
                id: 'nav-seo',
                label: 'SEO Analyzer',
                icon: <SearchCheck size={14} strokeWidth={1.75} />,
                badge: counts.seoScore,
                badgeClass: scoreToneClass(counts.seoScore),
                active: isOnSeoRoute,
              })}
              {enabledSeoItems.length > 1 && (
                <button
                  aria-expanded={seoExpanded}
                  aria-label="Toggle SEO tools"
                  className={`p443-nav__tree-toggle${seoExpanded ? ' p443-nav__tree-toggle--open' : ''}`}
                  onClick={() => setSeoExpanded((prev) => !prev)}
                  type="button"
                >
                  <ChevronRight size={12} />
                </button>
              )}
            </div>
            {seoExpanded && enabledSeoItems.length > 1 && (
              <div className="p443-nav__sublist">
                {enabledSeoItems.map((sub) => {
                  const subHref = formatAdminURL({ adminRoute, path: sub.path })
                  const subActive = pathname === subHref || pathname.startsWith(`${subHref}/`)
                  return (
                    <Link
                      aria-current={subActive ? 'page' : undefined}
                      className={`p443-nav__sublink${subActive ? ' p443-nav__sublink--active' : ''}`}
                      href={subHref}
                      key={sub.path}
                      prefetch={false}
                    >
                      {sub.label}
                    </Link>
                  )
                })}
              </div>
            )}
          </div>
        )}
        {colSet.has('pages') &&
          renderLink({
            href: `${formatAdminURL({ adminRoute, path: '/collections/pages' })}?where[_abVariantOf][exists]=true`,
            id: 'nav-ab-variants',
            label: 'A/B Variants',
            icon: <FlaskConical size={14} strokeWidth={1.75} />,
            badge: counts.abVariants && counts.abVariants > 0 ? counts.abVariants : null,
            active: false,
          })}
        {canAccessSocials &&
          renderLink({
            href: formatAdminURL({ adminRoute, path: '/socials' }),
            id: 'nav-socials',
            label: 'Socials Queue',
            icon: <Share2 size={14} strokeWidth={1.75} />,
            badge:
              socialsEnabled && counts.socialsQueued && counts.socialsQueued > 0
                ? counts.socialsQueued
                : null,
            active: isExactOrChild(formatAdminURL({ adminRoute, path: '/socials' })),
          })}
        {renderLink({
          href: formatAdminURL({ adminRoute, path: '/assistant' }),
          id: 'nav-assistant',
          label: 'Admin Assistant',
          srSuffix: ' (Chat)',
          icon: <MessageSquareCode size={14} strokeWidth={1.75} />,
          active: isExactOrChild(formatAdminURL({ adminRoute, path: '/assistant' })),
        })}
      </div>

      {(colSet.has('authors') || colSet.has('categories') || colSet.has('users')) && (
        <div className="p443-nav__group">
          <div className="p443-nav__heading">SYSTEM</div>
          {colSet.has('authors') &&
            renderLink({
              href: formatAdminURL({ adminRoute, path: '/collections/authors' }),
              id: 'nav-authors',
              label: 'Authors',
              icon: <FolderOpen size={14} strokeWidth={1.75} />,
              active: isExactOrChild(formatAdminURL({ adminRoute, path: '/collections/authors' })),
            })}
          {colSet.has('categories') &&
            renderLink({
              href: formatAdminURL({ adminRoute, path: '/collections/categories' }),
              id: 'nav-categories',
              label: 'Categories',
              icon: <Tags size={14} strokeWidth={1.75} />,
              active: isExactOrChild(
                formatAdminURL({ adminRoute, path: '/collections/categories' }),
              ),
            })}
          {colSet.has('users') &&
            renderLink({
              href: formatAdminURL({ adminRoute, path: '/collections/users' }),
              id: 'nav-users',
              label: 'Admin Users',
              icon: <ShieldCheck size={14} strokeWidth={1.75} />,
              active: isExactOrChild(formatAdminURL({ adminRoute, path: '/collections/users' })),
            })}
        </div>
      )}

      {extraEntities.length > 0 && (
        <div className="p443-nav__group">
          <div className="p443-nav__heading">WORKSPACE</div>
          {extraEntities.map((entity) =>
            renderLink({
              key: `extra-${entity.kind}-${entity.slug}`,
              href: entity.href,
              id: `nav-${entity.kind === 'global' ? 'global-' : ''}${entity.slug}`,
              label: entity.label,
              icon: <Globe size={14} strokeWidth={1.75} />,
              active: isExactOrChild(entity.href),
            }),
          )}
        </div>
      )}
    </div>
  )
}
