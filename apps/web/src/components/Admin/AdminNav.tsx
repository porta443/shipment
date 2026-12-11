import {
  Link,
  NavSidebarToggle,
  NavWrapper,
  SettingsMenuButton,
  SidebarTabsClient,
  type TabMetadata,
  UserMenu,
} from '@payloadcms/ui'
import { RenderServerComponent } from '@payloadcms/ui/elements/RenderServerComponent'
import { getNavPrefs, type NavProps } from '@payloadcms/ui/rsc'
import { LayoutGrid } from 'lucide-react'
import { formatAdminURL } from 'payload/shared'
import React, { Fragment } from 'react'

import { hasRole } from '@/access/roles'
import { ADMIN_BRAND } from './brand'
import { BrandLockup } from './BrandLogo'
import { AdminNavClient, type NavExtraEntity } from './AdminNavClient'
import { getAdminNavCounts } from './dashboardData'

const baseClass = 'nav'

const resolveLabel = (label: unknown, lang: string): string => {
  if (typeof label === 'string') return label
  if (label && typeof label === 'object') {
    const rec = label as Record<string, unknown>
    if (typeof rec[lang] === 'string') return rec[lang] as string
    if (typeof rec.en === 'string') return rec.en
    const first = Object.values(rec).find((v) => typeof v === 'string')
    if (typeof first === 'string') return first
  }
  return ''
}

/**
 * Built-in Shipment plugin nav links that `AdminNavClient` already renders natively
 * with Lucide icons and live counts. Third-party `beforeNavLinks`/`afterNavLinks` still render.
 */
const INTEGRATED_NAV_PATHS = [
  'FormsNavLink',
  'SeoNavLink',
  'AssistantNavLink',
  'SocialsNavLink',
]

const isIntegratedNavComponent = (component: unknown): boolean => {
  if (!component) return false
  const raw =
    typeof component === 'string'
      ? component
      : typeof component === 'object' && 'path' in component
        ? String((component as { path?: unknown }).path ?? '')
        : ''
  const exportName =
    typeof component === 'object' && component !== null && 'exportName' in component
      ? String((component as { exportName?: unknown }).exportName ?? '')
      : ''
  return INTEGRATED_NAV_PATHS.some((name) => raw.includes(name) || exportName === name)
}

const KNOWN_HANDLED_COLLECTIONS = new Set([
  'pages',
  'posts',
  'sections',
  'media',
  'authors',
  'categories',
  'users',
  'folders',
  'tags',
  'social-posts',
  'social-templates',
  'seo-redirects',
  'ab-experiments',
  'ab-manifest',
  'seo-settings',
])

const KNOWN_HANDLED_GLOBALS = new Set(['header', 'footer', 'socials-connections'])

const userInitials = (name: string): string => {
  const parts = name.trim().split(/[\s.@_-]+/).filter(Boolean)
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
  return (parts[0]?.slice(0, 2) || 'AD').toUpperCase()
}

export const AdminNav = async (props: NavProps) => {
  const {
    CustomAvatar,
    CustomLogoutButton,
    documentSubViewType,
    i18n,
    locale,
    params,
    payload,
    permissions,
    req,
    searchParams,
    settingsItemGroups,
    user,
    viewType,
    visibleEntities,
  } = props

  if (!payload?.config || !req) {
    return null
  }
  const authUser = req.user ?? null

  const {
    admin: {
      components: { afterNav, afterNavLinks, beforeNav, beforeNavLinks, settingsMenu } = {},
    },
    collections,
    globals,
    routes: { admin: adminRoute },
  } = payload.config

  const [navPreferences, counts] = await Promise.all([
    getNavPrefs(req),
    getAdminNavCounts({ payload, req, user: authUser }),
  ])

  const extraBeforeLinks = (
    Array.isArray(beforeNavLinks) ? beforeNavLinks : beforeNavLinks ? [beforeNavLinks] : []
  )
    .filter((item) => !isIntegratedNavComponent(item))
    .map((item, index) =>
      RenderServerComponent({
        clientProps: { documentSubViewType, viewType },
        Component: item,
        importMap: payload.importMap,
        key: `extra-before-nav-${index}`,
        serverProps: { i18n, locale, params, payload, permissions, searchParams, user },
      }),
    )

  const extraAfterLinks = (
    Array.isArray(afterNavLinks) ? afterNavLinks : afterNavLinks ? [afterNavLinks] : []
  )
    .filter((item) => !isIntegratedNavComponent(item))
    .map((item, index) =>
      RenderServerComponent({
        clientProps: { documentSubViewType, viewType },
        Component: item,
        importMap: payload.importMap,
        key: `extra-after-nav-${index}`,
        serverProps: { i18n, locale, params, payload, permissions, searchParams, user },
      }),
    )

  const RenderedSettingsMenu =
    settingsMenu && Array.isArray(settingsMenu)
      ? settingsMenu.map((item, index) =>
          RenderServerComponent({
            clientProps: { documentSubViewType, viewType },
            Component: item,
            importMap: payload.importMap,
            key: `settings-menu-item-${index}`,
            serverProps: { i18n, locale, params, payload, permissions, searchParams, user },
          }),
        )
      : []

  const RenderedBeforeNav = RenderServerComponent({
    clientProps: { documentSubViewType, viewType },
    Component: beforeNav,
    importMap: payload.importMap,
    serverProps: { i18n, locale, params, payload, permissions, searchParams, user },
  })

  const RenderedAfterNav = RenderServerComponent({
    clientProps: { documentSubViewType, viewType },
    Component: afterNav,
    importMap: payload.importMap,
    serverProps: { i18n, locale, params, payload, permissions, searchParams, user },
  })

  const visibleCols = visibleEntities?.collections ?? []
  const visibleGlobs = visibleEntities?.globals ?? []

  const evalLabel = (raw: unknown, fallback: string): string => {
    const val = typeof raw === 'function' ? raw({ i18n, t: i18n.t }) : raw
    return resolveLabel(val, i18n.language) || fallback
  }

  const extraEntities: NavExtraEntity[] = [
    ...collections
      .filter(
        (c) =>
          visibleCols.includes(c.slug) &&
          !KNOWN_HANDLED_COLLECTIONS.has(c.slug) &&
          c.admin?.group !== false &&
          Boolean(permissions?.collections?.[c.slug]?.read),
      )
      .map((c) => ({
        slug: c.slug,
        kind: 'collection' as const,
        label: evalLabel(c.labels?.plural, c.slug),
        href: formatAdminURL({ adminRoute, path: `/collections/${c.slug}` }),
      })),
    ...globals
      .filter(
        (g) =>
          visibleGlobs.includes(g.slug) &&
          !KNOWN_HANDLED_GLOBALS.has(g.slug) &&
          g.admin?.group !== false &&
          Boolean(permissions?.globals?.[g.slug]?.read),
      )
      .map((g) => ({
        slug: g.slug,
        kind: 'global' as const,
        label: evalLabel(g.label, g.slug),
        href: formatAdminURL({ adminRoute, path: `/globals/${g.slug}` }),
      })),
  ]

  const adminCustom = payload.config.admin?.custom as
    | {
        socials?: { disabled?: boolean }
        seoAnalyzer?: { features?: Record<string, boolean> }
      }
    | undefined

  const navContent = (
    <Fragment>
      {extraBeforeLinks}
      <AdminNavClient
        canAccessForms={hasRole(authUser, 'editor')}
        canAccessSeo={hasRole(authUser, 'admin')}
        canAccessSocials={hasRole(authUser, 'editor')}
        counts={counts}
        extraEntities={extraEntities}
        seoFeatures={adminCustom?.seoAnalyzer?.features ?? {}}
        socialsEnabled={!adminCustom?.socials?.disabled}
        visibleCollections={visibleCols}
        visibleGlobals={visibleGlobs}
      />
      {extraAfterLinks}
    </Fragment>
  )

  const sidebarTabs = payload.config.admin?.components?.sidebar?.tabs?.filter((tab) => !tab.disabled) ?? []
  const preferredTabSlug = navPreferences?.activeTab || 'nav'
  const activeTab =
    sidebarTabs.find((t) => t.slug === preferredTabSlug) ||
    (preferredTabSlug === 'nav' ? null : sidebarTabs.find((t) => t.isDefaultActive))

  const initialTabContents: Record<string, React.ReactNode> = {
    nav: navContent,
  }
  if (activeTab && activeTab.components?.Content) {
    initialTabContents[activeTab.slug] = React.isValidElement(activeTab.components.Content)
      ? activeTab.components.Content
      : RenderServerComponent({
          clientProps: { documentSubViewType, viewType },
          Component: activeTab.components.Content,
          importMap: payload.importMap,
          serverProps: { i18n, locale, params, payload, permissions, req, searchParams, user },
        })
  }

  const tabsMeta: TabMetadata[] = [
    {
      slug: 'nav',
      icon: <LayoutGrid size={13} />,
      isDefaultActive: true,
      label: i18n.t('general:collections'),
      lazyLoadable: false,
    },
    ...sidebarTabs.map((tab) => ({
      slug: tab.slug,
      icon: React.isValidElement(tab.components?.Icon)
        ? tab.components.Icon
        : RenderServerComponent({
            clientProps: { documentSubViewType, viewType },
            Component: tab.components?.Icon,
            importMap: payload.importMap,
            serverProps: { i18n, locale, params, payload, permissions, req, searchParams, user },
          }),
      isDefaultActive: tab.isDefaultActive,
      label: tab.label ? resolveLabel(tab.label, i18n.language) : tab.slug,
      lazyLoadable: !React.isValidElement(tab.components?.Content),
    })),
  ]

  const email = typeof user?.email === 'string' ? user.email : 'editor'
  const rawName = (user as { name?: unknown } | null)?.name
  const displayName =
    typeof rawName === 'string' && rawName.trim()
      ? rawName.trim()
      : email.split('@')[0]?.replace(/[._-]+/g, ' ') || email
  const roleRaw = (user as { role?: unknown } | null)?.role
  const roleLabel =
    typeof roleRaw === 'string' && roleRaw
      ? roleRaw.charAt(0).toUpperCase() + roleRaw.slice(1)
      : 'User'

  return (
    <NavWrapper
      baseClass={baseClass}
      header={
        <div className={`${baseClass}__header p443-nav__header`}>
          <Link className="p443-nav__brand-link" href={formatAdminURL({ adminRoute })} prefetch={false}>
            <BrandLockup compact />
          </Link>
          <NavSidebarToggle baseClass={baseClass} />
        </div>
      }
    >
      {RenderedBeforeNav}
      <nav className={`${baseClass}__wrap p443-nav__wrap`}>
        <div className="p443-nav__tabs-area">
          <SidebarTabsClient
            baseClass="sidebar-tabs"
            initialActiveTabID={activeTab?.slug ?? 'nav'}
            initialTabContents={initialTabContents}
            tabs={tabsMeta}
          />
        </div>
        {RenderedSettingsMenu.length > 0 && (
          <div className={`${baseClass}__controls`}>
            <SettingsMenuButton settingsMenu={RenderedSettingsMenu} />
          </div>
        )}
        <footer className="p443-nav__footer">
          <div className="p443-nav__account-row">
            <span aria-hidden="true" className="p443-nav__avatar">
              {userInitials(displayName)}
            </span>
            <div className="p443-nav__account-meta">
              <span className="p443-nav__account-name">{displayName}</span>
              <span className="p443-nav__account-sub">
                {roleLabel} · {email}
              </span>
            </div>
            <UserMenu
              CustomAvatar={CustomAvatar}
              CustomLogoutButton={CustomLogoutButton}
              settingsItemGroups={settingsItemGroups}
              showTitle={false}
            />
          </div>
          <div className="p443-nav__oss-strip">
            <span>{ADMIN_BRAND.footerMeta}</span>
            <span className="p443-nav__stack-badge">{ADMIN_BRAND.stackBadge}</span>
          </div>
        </footer>
      </nav>
      {RenderedAfterNav}
    </NavWrapper>
  )
}

export default AdminNav
