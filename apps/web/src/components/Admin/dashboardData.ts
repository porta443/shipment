import { createSqlSeoDataStore } from '@shipment/payload-seo-analyzer'
import type { Payload, PayloadRequest, SanitizedPermissions } from 'payload'
import { PREFERENCE_KEYS } from 'payload/shared'

import { cloudflareEnv, isWorkersRuntime } from '#cloudflare-runtime'
import { hasRole } from '@/access/roles'
import { defaultLocale, isMultilingual, locales } from '@/i18n/locales'
import { formsStore } from '@/plugins/forms'
import { pagePath } from '@/utilities/pagePath'
import { postPath } from '@/utilities/postPath'

export interface AdminNavCounts {
  pages: number | null
  posts: number | null
  sections: number | null
  media: number | null
  formsSubmissions: number | null
  seoScore: number | null
  abVariants: number | null
  socialsQueued: number | null
}

export interface DashboardDocRow {
  id: string
  collection: 'pages' | 'posts'
  title: string
  path: string
  href: string
  status: 'published' | 'draft' | 'changed'
  locales: string[]
  seoScore: number | null
  variantCount: number
  updatedAt: string
  updatedLabel: string
}

export interface DashboardCollectionCard {
  slug: string
  kind: 'collection' | 'global'
  label: string
  countLabel: string
  metaLabel: string
  href: string
  createHref?: string
}

export interface DashboardApprovalItem {
  id: string
  source: string
  title: string
  subtitle: string
  href: string
  actionLabel: string
}

export interface DashboardAbBucket {
  label: string
  share: number
  ctrLabel: string | null
  isLeader: boolean
}

export interface DashboardData {
  userName: string
  userFirstName: string
  userRoleLabel: string
  siteHost: string
  locales: readonly string[]
  isMultilingual: boolean
  runtimeLabel: string
  homePageId: string | null
  canCreatePage: boolean
  canAccessSeo: boolean
  canAccessAssistant: boolean
  canAccessSocials: boolean
  socialsEnabled: boolean
  kpis: {
    seoScore: number | null
    seoDelta: number | null
    seoPassedChecks: number | null
    seoTotalChecks: number | null
    seoDocsScored: number
    publishedTotal: number
    publishedPages: number
    publishedPosts: number
    draftTotal: number
    abActiveRuns: number
    abVariantCount: number
    abLeadSummary: string | null
    reviewPendingTotal: number
    socialsPendingCount: number
    draftsPendingCount: number
  }
  recentDocs: DashboardDocRow[]
  pinnedDocs: DashboardDocRow[]
  collectionCards: DashboardCollectionCard[]
  seoVisibility: {
    score: number | null
    levelLabel: string | null
    tone: 'success' | 'warning' | 'danger' | 'neutral'
    passedChecks: number | null
    totalChecks: number | null
    alerts: Array<{ tone: 'success' | 'warning' | 'danger'; text: string }>
  }
  approvalQueue: {
    totalPending: number
    items: DashboardApprovalItem[]
  }
  abExperiment: {
    pageTitle: string
    pageHref: string
    liftLabel: string | null
    buckets: DashboardAbBucket[]
  } | null
}

const isSocialsPluginDisabled = (payload: Payload): boolean => {
  const custom = payload.config.admin?.custom as { socials?: { disabled?: boolean } } | undefined
  return Boolean(custom?.socials?.disabled)
}

const formatRelativeTime = (iso: string | undefined): string => {
  if (!iso) return '—'
  const ts = Date.parse(iso)
  if (!Number.isFinite(ts)) return '—'
  const diffMs = Math.max(0, Date.now() - ts)
  const mins = Math.floor(diffMs / 60_000)
  if (mins < 1) return 'Just now'
  if (mins < 60) return `${mins}m ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days === 1) return 'Yesterday'
  if (days < 30) return `${days}d ago`
  return iso.slice(0, 10)
}

const resolveLocalizedString = (value: unknown): string => {
  if (typeof value === 'string') return value
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>
    if (typeof record[defaultLocale] === 'string' && record[defaultLocale]) {
      return record[defaultLocale] as string
    }
    for (const loc of locales) {
      if (typeof record[loc] === 'string' && record[loc]) return record[loc] as string
    }
  }
  return ''
}

const extractPopulatedLocales = (titleValue: unknown): string[] => {
  if (!isMultilingual) return [defaultLocale]
  if (titleValue && typeof titleValue === 'object') {
    const record = titleValue as Record<string, unknown>
    const present = locales.filter(
      (code) => typeof record[code] === 'string' && (record[code] as string).trim().length > 0,
    )
    return present.length > 0 ? present : [defaultLocale]
  }
  return [defaultLocale]
}

const readSeoSummary = async (): Promise<{
  averageScore: number | null
  delta: number | null
  passedChecks: number | null
  totalChecks: number | null
  docsScored: number
  scoreByDoc: Map<string, number>
}> => {
  const scoreByDoc = new Map<string, number>()
  const prevByDoc = new Map<string, number>()
  let latestPass = 0
  let latestTotal = 0

  if (!cloudflareEnv.SEO_D1) {
    return {
      averageScore: null,
      delta: null,
      passedChecks: null,
      totalChecks: null,
      docsScored: 0,
      scoreByDoc,
    }
  }

  try {
    const store = createSqlSeoDataStore(cloudflareEnv.SEO_D1)
    const snapshots = await store.scoreHistory.list({ limit: 300 })

    for (const snap of snapshots) {
      const key = `${snap.collection}:${snap.documentId}`
      if (!scoreByDoc.has(key)) {
        scoreByDoc.set(key, Math.round(snap.score))
        if (snap.checksSummary) {
          latestPass += snap.checksSummary.pass ?? 0
          latestTotal +=
            (snap.checksSummary.pass ?? 0) +
            (snap.checksSummary.warning ?? 0) +
            (snap.checksSummary.fail ?? 0)
        }
      } else if (!prevByDoc.has(key)) {
        prevByDoc.set(key, Math.round(snap.score))
      }
    }

    if (scoreByDoc.size === 0) {
      return {
        averageScore: null,
        delta: null,
        passedChecks: null,
        totalChecks: null,
        docsScored: 0,
        scoreByDoc,
      }
    }

    const scores = [...scoreByDoc.values()]
    const averageScore = Math.round(scores.reduce((sum, val) => sum + val, 0) / scores.length)

    let delta: number | null = null
    if (prevByDoc.size > 0) {
      const diffs: number[] = []
      for (const [key, prev] of prevByDoc.entries()) {
        const curr = scoreByDoc.get(key)
        if (curr !== undefined) diffs.push(curr - prev)
      }
      if (diffs.length > 0) {
        delta = Math.round(diffs.reduce((sum, val) => sum + val, 0) / diffs.length)
      }
    }

    return {
      averageScore,
      delta,
      passedChecks: latestTotal > 0 ? latestPass : null,
      totalChecks: latestTotal > 0 ? latestTotal : null,
      docsScored: scoreByDoc.size,
      scoreByDoc,
    }
  } catch {
    return {
      averageScore: null,
      delta: null,
      passedChecks: null,
      totalChecks: null,
      docsScored: 0,
      scoreByDoc,
    }
  }
}

export const getAdminNavCounts = async ({
  payload,
  req,
  user,
}: {
  payload: Payload
  req: PayloadRequest
  user: PayloadRequest['user']
}): Promise<AdminNavCounts> => {
  if (!user) {
    return {
      pages: null,
      posts: null,
      sections: null,
      media: null,
      formsSubmissions: null,
      seoScore: null,
      abVariants: null,
      socialsQueued: null,
    }
  }

  const safeCount = async (
    collection: string,
    where?: Record<string, unknown>,
    overrideAccess = false,
  ): Promise<number | null> => {
    try {
      const res = await payload.count({
        collection: collection as 'pages',
        where: where as never,
        overrideAccess,
        req,
        user,
      })
      return res.totalDocs
    } catch {
      return null
    }
  }

  const isEditor = hasRole(user, 'editor')
  const isAdmin = hasRole(user, 'admin')
  const socialsEnabled = !isSocialsPluginDisabled(payload)

  const [pages, posts, sections, media, abVariants, formsSubmissions, socialsQueued, seoSummary] =
    await Promise.all([
      safeCount('pages', { _abVariantOf: { exists: false } }),
      safeCount('posts'),
      safeCount('sections'),
      safeCount('media'),
      safeCount('pages', { _abVariantOf: { exists: true } }),
      isEditor && cloudflareEnv.FORMS_D1
        ? formsStore(cloudflareEnv)
            .counts()
            .then((c) => c.submissions)
            .catch(() => null)
        : Promise.resolve(null),
      isEditor && socialsEnabled
        ? safeCount('social-posts', { status: { in: ['draft', 'queued', 'scheduled'] } }, true)
        : Promise.resolve(null),
      isAdmin ? readSeoSummary() : Promise.resolve(null),
    ])

  return {
    pages,
    posts,
    sections,
    media,
    formsSubmissions,
    seoScore: seoSummary?.averageScore ?? null,
    abVariants,
    socialsQueued,
  }
}

const getSiteHost = (): string => {
  const raw = process.env.SITE_URL || cloudflareEnv.SITE_URL || ''
  if (raw) {
    try {
      return new URL(raw).host.toUpperCase()
    } catch {
      return raw.replace(/^https?:\/\//, '').replace(/\/.*$/, '').toUpperCase()
    }
  }
  return 'SHIPMENTCMS'
}

const userDisplayNames = (
  user: NonNullable<PayloadRequest['user']>,
): { fullName: string; firstName: string; roleLabel: string } => {
  const email = typeof user.email === 'string' ? user.email : 'editor'
  const rawName = (user as { name?: unknown }).name
  const fullName =
    typeof rawName === 'string' && rawName.trim()
      ? rawName.trim()
      : email.split('@')[0]?.replace(/[._-]+/g, ' ') || email
  const titled = fullName
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
  const firstName = titled.split(/\s+/)[0] || titled
  const rawRole = (user as { role?: unknown }).role
  const roleLabel =
    typeof rawRole === 'string' && rawRole
      ? rawRole.charAt(0).toUpperCase() + rawRole.slice(1)
      : 'User'
  return { fullName: titled, firstName, roleLabel }
}

const scoreLevel = (
  score: number | null,
): { label: string | null; tone: 'success' | 'warning' | 'danger' | 'neutral' } => {
  if (score === null) return { label: null, tone: 'neutral' }
  if (score >= 80) return { label: 'Excellent', tone: 'success' }
  if (score >= 50) return { label: 'Needs work', tone: 'warning' }
  return { label: 'Critical', tone: 'danger' }
}

export const getDashboardData = async ({
  payload,
  permissions,
  req,
  user,
  visibleEntities,
}: {
  payload: Payload
  permissions: SanitizedPermissions
  req: PayloadRequest
  user: NonNullable<PayloadRequest['user']>
  visibleEntities: { collections?: string[]; globals?: string[] }
}): Promise<DashboardData> => {
  const adminRoute = payload.config.routes.admin || '/admin'
  const isEditor = hasRole(user, 'editor')
  const isAdmin = hasRole(user, 'admin')
  const socialsEnabled = !isSocialsPluginDisabled(payload)
  const { fullName, firstName, roleLabel } = userDisplayNames(user)

  const safeFind = async (
    collection: string,
    opts: Record<string, unknown>,
  ): Promise<Array<Record<string, unknown>>> => {
    try {
      const res = await payload.find({
        collection: collection as 'pages',
        depth: 0,
        overrideAccess: false,
        req,
        user,
        ...opts,
      })
      return res.docs as unknown as Array<Record<string, unknown>>
    } catch {
      return []
    }
  }

  const safeCount = async (
    collection: string,
    where?: Record<string, unknown>,
    overrideAccess = false,
  ): Promise<number> => {
    try {
      const res = await payload.count({
        collection: collection as 'pages',
        where: where as never,
        overrideAccess,
        req,
        user,
      })
      return res.totalDocs
    } catch {
      return 0
    }
  }

  const [
    publishedPages,
    draftPages,
    publishedPosts,
    draftPosts,
    totalSections,
    totalMedia,
    variantPages,
    recentPagesDocs,
    recentPostsDocs,
    homePageRes,
    seoSummary,
    openExperiments,
    queuedSocials,
    pinnedPref,
  ] = await Promise.all([
    safeCount('pages', {
      and: [{ _status: { equals: 'published' } }, { _abVariantOf: { exists: false } }],
    }),
    safeCount('pages', {
      and: [{ _status: { equals: 'draft' } }, { _abVariantOf: { exists: false } }],
    }),
    safeCount('posts', { _status: { equals: 'published' } }),
    safeCount('posts', { _status: { equals: 'draft' } }),
    safeCount('sections'),
    safeCount('media'),
    safeFind('pages', {
      limit: 50,
      where: { _abVariantOf: { exists: true } },
    }),
    safeFind('pages', {
      draft: true,
      limit: 6,
      locale: 'all',
      sort: '-updatedAt',
      where: { _abVariantOf: { exists: false } },
    }),
    safeFind('posts', {
      draft: true,
      limit: 6,
      locale: 'all',
      sort: '-updatedAt',
    }),
    safeFind('pages', {
      draft: true,
      limit: 1,
      where: { slug: { equals: 'home' } },
    }),
    readSeoSummary(),
    safeFind('ab-experiments', {
      limit: 5,
      overrideAccess: true,
      sort: '-startedAt',
      where: { endedAt: { exists: false } },
    }),
    isEditor && socialsEnabled
      ? safeFind('social-posts', {
          limit: 5,
          overrideAccess: true,
          sort: '-updatedAt',
          where: { status: { in: ['draft', 'queued', 'scheduled'] } },
        })
      : Promise.resolve([]),
    payload
      .findOne({
        collection: 'payload-preferences',
        depth: 0,
        overrideAccess: false,
        req,
        user,
        where: {
          and: [
            { 'user.relationTo': { equals: user.collection } },
            { 'user.value': { equals: user.id } },
            { key: { equals: PREFERENCE_KEYS.PINNED_DOCUMENTS } },
          ],
        },
      })
      .catch(() => null),
  ])

  const variantsByParent = new Map<string, Array<Record<string, unknown>>>()
  for (const v of variantPages) {
    const parentRef = v._abVariantOf
    const parentId =
      typeof parentRef === 'object' && parentRef !== null && 'id' in parentRef
        ? String((parentRef as { id: unknown }).id)
        : parentRef != null
          ? String(parentRef)
          : ''
    if (!parentId) continue
    const list = variantsByParent.get(parentId) ?? []
    list.push(v)
    variantsByParent.set(parentId, list)
  }

  const toDocRow = (
    doc: Record<string, unknown>,
    collection: 'pages' | 'posts',
  ): DashboardDocRow => {
    const id = String(doc.id ?? '')
    const title = resolveLocalizedString(doc.title) || `Untitled ${collection === 'pages' ? 'page' : 'post'}`
    const slug = typeof doc.slug === 'string' ? doc.slug : ''
    const path =
      collection === 'pages'
        ? slug
          ? pagePath(slug)
          : '/'
        : slug
          ? postPath(slug)
          : '/blog'
    const rawStatus = doc._status === 'draft' ? 'draft' : 'published'
    const updatedAt = typeof doc.updatedAt === 'string' ? doc.updatedAt : ''
    return {
      id,
      collection,
      title,
      path,
      href: `${adminRoute}/collections/${collection}/${encodeURIComponent(id)}`,
      status: rawStatus,
      locales: extractPopulatedLocales(doc.title),
      seoScore: seoSummary.scoreByDoc.get(`${collection}:${id}`) ?? null,
      variantCount: collection === 'pages' ? (variantsByParent.get(id)?.length ?? 0) : 0,
      updatedAt,
      updatedLabel: formatRelativeTime(updatedAt),
    }
  }

  const recentDocs = [
    ...recentPagesDocs.map((d) => toDocRow(d, 'pages')),
    ...recentPostsDocs.map((d) => toDocRow(d, 'posts')),
  ]
    .sort((a, b) => Date.parse(b.updatedAt || '0') - Date.parse(a.updatedAt || '0'))
    .slice(0, 5)

  // Parse pinned docs from Payload preferences
  const pinnedRefs: Array<{ collectionSlug: 'pages' | 'posts'; id: string }> = []
  const rawPinned = (pinnedPref as { value?: unknown } | null)?.value
  const candidatePins = Array.isArray(rawPinned)
    ? rawPinned
    : rawPinned && typeof rawPinned === 'object' && Array.isArray((rawPinned as { documents?: unknown }).documents)
      ? ((rawPinned as { documents: unknown[] }).documents)
      : []
  for (const item of candidatePins) {
    if (item && typeof item === 'object') {
      const rec = item as { relationTo?: unknown; value?: unknown; collectionSlug?: unknown; id?: unknown }
      const slug = (rec.relationTo ?? rec.collectionSlug) as string | undefined
      const id = rec.value ?? rec.id
      if ((slug === 'pages' || slug === 'posts') && id != null) {
        pinnedRefs.push({ collectionSlug: slug, id: String(id) })
      }
    }
  }

  const pinnedDocs: DashboardDocRow[] = []
  if (pinnedRefs.length > 0) {
    const pinIdsByCol = new Map<'pages' | 'posts', string[]>()
    for (const ref of pinnedRefs.slice(0, 5)) {
      const arr = pinIdsByCol.get(ref.collectionSlug) ?? []
      arr.push(ref.id)
      pinIdsByCol.set(ref.collectionSlug, arr)
    }
    const fetchedPins = await Promise.all(
      [...pinIdsByCol.entries()].map(async ([col, ids]) => {
        const docs = await safeFind(col, {
          draft: true,
          limit: ids.length,
          locale: 'all',
          where: { id: { in: ids } },
        })
        return docs.map((d) => toDocRow(d, col))
      }),
    )
    pinnedDocs.push(...fetchedPins.flat().slice(0, 5))
  }

  // Missing meta descriptions check across recent pages/posts for SEO alerts
  let missingMetaCount = 0
  for (const doc of [...recentPagesDocs, ...recentPostsDocs]) {
    if (doc._status === 'draft') continue
    const meta = doc.meta as { description?: unknown } | undefined
    const desc = resolveLocalizedString(meta?.description)
    if (!desc.trim()) missingMetaCount++
  }

  const seoAlerts: Array<{ tone: 'success' | 'warning' | 'danger'; text: string }> = []
  if (missingMetaCount > 0) {
    seoAlerts.push({
      tone: 'warning',
      text: `${missingMetaCount} published ${missingMetaCount === 1 ? 'document' : 'documents'} missing meta description`,
    })
  } else if (publishedPages + publishedPosts > 0) {
    seoAlerts.push({
      tone: 'success',
      text: 'Meta descriptions present across recent published content',
    })
  }
  seoAlerts.push({
    tone: 'success',
    text: isMultilingual
      ? `Hreflang alternates (${locales.map((l) => l.toUpperCase()).join(' ↔ ')}) & JSON-LD active`
      : 'Sitemap, llms.txt & JSON-LD structured data live',
  })

  // Collections & Globals quick strip (only visible entities)
  const visibleCols = new Set(visibleEntities.collections ?? [])
  const visibleGlobals = new Set(visibleEntities.globals ?? [])
  const collectionCards: DashboardCollectionCard[] = []

  if (visibleCols.has('pages')) {
    collectionCards.push({
      slug: 'pages',
      kind: 'collection',
      label: 'Pages',
      countLabel: `${publishedPages + draftPages} ${publishedPages + draftPages === 1 ? 'doc' : 'docs'}`,
      metaLabel: isMultilingual ? `${locales.length} locales` : 'Layout blocks',
      href: `${adminRoute}/collections/pages`,
      createHref: permissions?.collections?.pages?.create
        ? `${adminRoute}/collections/pages/create`
        : undefined,
    })
  }
  if (visibleCols.has('posts')) {
    collectionCards.push({
      slug: 'posts',
      kind: 'collection',
      label: 'Posts',
      countLabel: `${publishedPosts + draftPosts} ${publishedPosts + draftPosts === 1 ? 'article' : 'articles'}`,
      metaLabel: 'RSS live',
      href: `${adminRoute}/collections/posts`,
      createHref: permissions?.collections?.posts?.create
        ? `${adminRoute}/collections/posts/create`
        : undefined,
    })
  }
  if (visibleCols.has('sections')) {
    collectionCards.push({
      slug: 'sections',
      kind: 'collection',
      label: 'Reusable sections',
      countLabel: `${totalSections} ${totalSections === 1 ? 'section' : 'sections'}`,
      metaLabel: 'Modular blocks',
      href: `${adminRoute}/collections/sections`,
      createHref: permissions?.collections?.sections?.create
        ? `${adminRoute}/collections/sections/create`
        : undefined,
    })
  }
  if (visibleCols.has('media')) {
    collectionCards.push({
      slug: 'media',
      kind: 'collection',
      label: 'Media',
      countLabel: `${totalMedia} ${totalMedia === 1 ? 'asset' : 'assets'}`,
      metaLabel: isWorkersRuntime ? 'R2 bucket' : 'Media library',
      href: `${adminRoute}/collections/media`,
      createHref: permissions?.collections?.media?.create
        ? `${adminRoute}/collections/media/create`
        : undefined,
    })
  }
  if (visibleGlobals.has('header')) {
    collectionCards.push({
      slug: 'header',
      kind: 'global',
      label: 'Header',
      countLabel: 'Global',
      metaLabel: 'Navigation links',
      href: `${adminRoute}/globals/header`,
    })
  }
  if (visibleGlobals.has('footer')) {
    collectionCards.push({
      slug: 'footer',
      kind: 'global',
      label: 'Footer',
      countLabel: 'Global',
      metaLabel: isMultilingual ? locales.map((l) => l.toUpperCase()).join(' + ') : 'Links & consent',
      href: `${adminRoute}/globals/footer`,
    })
  }

  // Human review queue: real queued/draft social posts + unpublished draft pages/posts
  const approvalItems: DashboardApprovalItem[] = []
  for (const sp of queuedSocials.slice(0, 2)) {
    const id = String(sp.id ?? '')
    const platform = typeof sp.platform === 'string' ? sp.platform : 'Social'
    const title = typeof sp.title === 'string' && sp.title ? sp.title : `${platform} post`
    const status = typeof sp.status === 'string' ? sp.status : 'queued'
    approvalItems.push({
      id: `social-${id}`,
      source: 'payload-plugin-socials',
      title,
      subtitle: `${platform} · ${status} · Requires review`,
      href: `${adminRoute}/socials`,
      actionLabel: 'Review',
    })
  }
  const draftDocsList = [...recentPagesDocs, ...recentPostsDocs]
    .filter((d) => d._status === 'draft')
    .sort((a, b) => Date.parse(String(b.updatedAt ?? '0')) - Date.parse(String(a.updatedAt ?? '0')))

  for (const draftDoc of draftDocsList.slice(0, Math.max(0, 3 - approvalItems.length))) {
    const isPost = 'content' in draftDoc && !('layout' in draftDoc)
    const col = isPost ? 'posts' : 'pages'
    const id = String(draftDoc.id ?? '')
    const title = resolveLocalizedString(draftDoc.title) || 'Untitled draft'
    approvalItems.push({
      id: `draft-${col}-${id}`,
      source: col === 'pages' ? 'Pages · Draft' : 'Posts · Draft',
      title,
      subtitle: `Saved as draft · ${formatRelativeTime(typeof draftDoc.updatedAt === 'string' ? draftDoc.updatedAt : undefined)}`,
      href: `${adminRoute}/collections/${col}/${encodeURIComponent(id)}`,
      actionLabel: 'Inspect draft',
    })
  }

  // Active A/B experiment card (first open run + its variants)
  let abExperiment: DashboardData['abExperiment'] = null
  if (openExperiments.length > 0) {
    const run = openExperiments[0]
    const parentId = String(run.parentDocId ?? '')
    const parentCollection = typeof run.parentCollection === 'string' ? run.parentCollection : 'pages'
    const parentVariants = variantsByParent.get(parentId) ?? []
    const parentDoc = recentPagesDocs.find((d) => String(d.id) === parentId)
    const parentTitle =
      resolveLocalizedString(parentDoc?.title) ||
      (typeof run.manifestKey === 'string' ? run.manifestKey : 'Active experiment')
    const variantPctSum = parentVariants.reduce(
      (sum, v) => sum + (typeof v._abPassPercentage === 'number' ? v._abPassPercentage : 0),
      0,
    )
    const originalShare = Math.max(1, 100 - variantPctSum)
    const buckets: DashboardAbBucket[] = [
      {
        label: `Original ${originalShare}%`,
        share: originalShare,
        ctrLabel: null,
        isLeader: false,
      },
      ...parentVariants.map((v, idx) => {
        const share = typeof v._abPassPercentage === 'number' ? v._abPassPercentage : 50
        return {
          label: `Variant ${String.fromCharCode(66 + idx)} ${share}%`,
          share,
          ctrLabel: null,
          isLeader: idx === 0,
        }
      }),
    ]
    abExperiment = {
      pageTitle: parentTitle,
      pageHref: `${adminRoute}/collections/${parentCollection}/${encodeURIComponent(parentId)}`,
      liftLabel: `${parentVariants.length} ${parentVariants.length === 1 ? 'variant' : 'variants'} live`,
      buckets,
    }
  }

  const draftsPendingCount = draftPages + draftPosts
  const socialsPendingCount = queuedSocials.length
  const reviewPendingTotal = draftsPendingCount + socialsPendingCount
  const { label: levelLabel, tone } = scoreLevel(seoSummary.averageScore)

  return {
    userName: fullName,
    userFirstName: firstName,
    userRoleLabel: roleLabel,
    siteHost: getSiteHost(),
    locales,
    isMultilingual,
    runtimeLabel: isWorkersRuntime ? 'Cloudflare Edge · Live' : 'Local Runtime · D1+R2',
    homePageId: homePageRes[0]?.id != null ? String(homePageRes[0].id) : recentPagesDocs[0]?.id != null ? String(recentPagesDocs[0].id) : null,
    canCreatePage: Boolean(permissions?.collections?.pages?.create),
    canAccessSeo: isAdmin,
    canAccessAssistant: true,
    canAccessSocials: isEditor,
    socialsEnabled,
    kpis: {
      seoScore: seoSummary.averageScore,
      seoDelta: seoSummary.delta,
      seoPassedChecks: seoSummary.passedChecks,
      seoTotalChecks: seoSummary.totalChecks,
      seoDocsScored: seoSummary.docsScored,
      publishedTotal: publishedPages + publishedPosts,
      publishedPages,
      publishedPosts,
      draftTotal: draftsPendingCount,
      abActiveRuns: openExperiments.length,
      abVariantCount: variantPages.length,
      abLeadSummary:
        openExperiments.length > 0 && abExperiment
          ? `${abExperiment.pageTitle} · ${abExperiment.liftLabel}`
          : null,
      reviewPendingTotal,
      socialsPendingCount,
      draftsPendingCount,
    },
    recentDocs,
    pinnedDocs,
    collectionCards,
    seoVisibility: {
      score: seoSummary.averageScore,
      levelLabel,
      tone,
      passedChecks: seoSummary.passedChecks,
      totalChecks: seoSummary.totalChecks,
      alerts: seoAlerts,
    },
    approvalQueue: {
      totalPending: reviewPendingTotal,
      items: approvalItems,
    },
    abExperiment,
  }
}
