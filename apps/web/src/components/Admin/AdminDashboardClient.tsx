'use client'

import { Link, useConfig, useLocale, useRootTheme } from '@payloadcms/ui'
import {
  AlertTriangle,
  ArrowRight,
  Blocks,
  CheckCircle2,
  ExternalLink,
  FileText,
  Image,
  MessageSquareCode,
  Newspaper,
  PanelBottom,
  PanelTop,
  Plus,
} from 'lucide-react'
import { formatAdminURL } from 'payload/shared'
import React, { useState } from 'react'

import { ADMIN_BRAND } from './brand'
import type { DashboardCollectionCard, DashboardData, DashboardDocRow } from './dashboardData'

export interface AdminDashboardClientProps {
  data: DashboardData
  socialsSlot?: React.ReactNode
  afterSlot?: React.ReactNode
}

const scoreTone = (score: number | null): 'success' | 'warning' | 'danger' | 'neutral' => {
  if (score === null) return 'neutral'
  if (score >= 80) return 'success'
  if (score >= 50) return 'warning'
  return 'danger'
}

const collectionIcon = (slug: string): React.ReactNode => {
  switch (slug) {
    case 'pages':
      return <FileText size={15} strokeWidth={1.75} />
    case 'posts':
      return <Newspaper size={15} strokeWidth={1.75} />
    case 'sections':
      return <Blocks size={15} strokeWidth={1.75} />
    case 'media':
      return <Image size={15} strokeWidth={1.75} />
    case 'header':
      return <PanelTop size={15} strokeWidth={1.75} />
    case 'footer':
      return <PanelBottom size={15} strokeWidth={1.75} />
    default:
      return <FileText size={15} strokeWidth={1.75} />
  }
}

const postOnPageEdit = (action: string) => {
  const form = document.createElement('form')
  form.method = 'post'
  form.action = action
  form.target = '_blank'
  form.rel = 'noopener'
  document.body.appendChild(form)
  form.submit()
  form.remove()
}

export const AdminDashboardClient: React.FC<AdminDashboardClientProps> = ({
  data,
  socialsSlot,
  afterSlot,
}) => {
  const { theme } = useRootTheme()
  const locale = useLocale()
  const {
    config: {
      routes: { admin: adminRoute, api: apiRoute },
      serverURL,
    },
  } = useConfig()

  const [docTab, setDocTab] = useState<'recent' | 'pinned'>(
    data.pinnedDocs.length > 0 ? 'pinned' : 'recent',
  )

  const activeRows: DashboardDocRow[] = docTab === 'pinned' ? data.pinnedDocs : data.recentDocs

  const greetingHeading =
    theme === 'dark'
      ? `Evening workspace, ${data.userFirstName}`
      : `Good morning, ${data.userFirstName}`

  const localeSummary = data.locales.map((l) => l.toUpperCase()).join(' / ')
  const apiBase = formatAdminURL({ apiRoute, serverURL })

  const handleEditOnPage = () => {
    if (!data.homePageId) return
    const params = new URLSearchParams({
      kind: 'collection',
      slug: 'pages',
      mode: 'edit',
      id: data.homePageId,
    })
    if (locale?.code) params.set('locale', locale.code)
    postOnPageEdit(`${apiBase}/onpage/enter?${params.toString()}`)
  }

  const ringScore = data.seoVisibility.score ?? 0
  const ringRadius = 26
  const ringCircumference = 2 * Math.PI * ringRadius
  const ringOffset =
    data.seoVisibility.score !== null
      ? ringCircumference * (1 - Math.min(100, Math.max(0, ringScore)) / 100)
      : ringCircumference

  return (
    <div className="p443-dash">
      {/* Sky Horizon Overview Card */}
      <section aria-label="Workspace overview" className="p443-hero-card">
        <div className="p443-hero-card__top">
          <div className="p443-hero-card__intro">
            <div className="p443-hero-card__eyebrow">
              <span>{data.siteHost}</span>
              <span aria-hidden="true">·</span>
              <span>{ADMIN_BRAND.workspaceEyebrow}</span>
              <span aria-hidden="true">·</span>
              <span>{localeSummary}</span>
            </div>
            <h1 className="p443-hero-card__title">{greetingHeading}</h1>
            <p className="p443-hero-card__subtitle">
              {data.kpis.publishedTotal} published{' '}
              {data.kpis.publishedTotal === 1 ? 'document' : 'documents'}
              {data.isMultilingual ? ` across ${data.locales.length} locales` : ''}
              {' · '}
              {data.kpis.reviewPendingTotal > 0
                ? `${data.kpis.reviewPendingTotal} ${data.kpis.reviewPendingTotal === 1 ? 'item' : 'items'} waiting for review before publish.`
                : 'No items waiting for review.'}
            </p>
          </div>

          <div className="p443-hero-card__actions">
            {data.canAccessAssistant && (
              <Link
                className="p443-hero-btn"
                href={formatAdminURL({ adminRoute, path: '/assistant' })}
                prefetch={false}
              >
                <MessageSquareCode aria-hidden="true" size={14} strokeWidth={1.75} />
                <span>Ask Assistant</span>
              </Link>
            )}
            {data.homePageId ? (
              <button className="p443-hero-btn" onClick={handleEditOnPage} type="button">
                <ExternalLink aria-hidden="true" size={14} strokeWidth={1.75} />
                <span>Edit on page</span>
              </button>
            ) : (
              <Link
                className="p443-hero-btn"
                href={formatAdminURL({ adminRoute, path: '/collections/pages' })}
                prefetch={false}
              >
                <ExternalLink aria-hidden="true" size={14} strokeWidth={1.75} />
                <span>Browse Pages</span>
              </Link>
            )}
          </div>
        </div>

        <div className="p443-kpi-ledger">
          <div className="p443-kpi-cell">
            <span className="p443-kpi-cell__label">SITE SEO &amp; AI SCORE</span>
            <div className="p443-kpi-cell__value-row">
              <strong className="p443-kpi-cell__value">
                {data.kpis.seoScore !== null ? data.kpis.seoScore : '—'}
              </strong>
              <span className="p443-kpi-cell__unit">/ 100</span>
            </div>
            <span
              className={`p443-kpi-cell__meta ${
                data.kpis.seoScore !== null ? `p443-tone-${scoreTone(data.kpis.seoScore)}` : ''
              }`}
            >
              {data.kpis.seoScore !== null ? (
                <>
                  {data.kpis.seoDelta !== null && data.kpis.seoDelta !== 0
                    ? `${data.kpis.seoDelta > 0 ? '+' : ''}${data.kpis.seoDelta} pts · `
                    : ''}
                  {data.kpis.seoPassedChecks !== null && data.kpis.seoTotalChecks !== null
                    ? `${data.kpis.seoPassedChecks}/${data.kpis.seoTotalChecks} checks passed`
                    : `${data.kpis.seoDocsScored} ${data.kpis.seoDocsScored === 1 ? 'doc' : 'docs'} scored`}
                </>
              ) : (
                'Open SEO audit to score content'
              )}
            </span>
          </div>

          <div className="p443-kpi-cell">
            <span className="p443-kpi-cell__label">PUBLISHED CONTENT</span>
            <div className="p443-kpi-cell__value-row">
              <strong className="p443-kpi-cell__value">{data.kpis.publishedTotal}</strong>
              <span className="p443-kpi-cell__unit">live</span>
            </div>
            <span className="p443-kpi-cell__meta">
              {data.kpis.publishedPages} pages · {data.kpis.publishedPosts} posts ·{' '}
              {data.kpis.draftTotal} drafts
            </span>
          </div>

          <div className="p443-kpi-cell">
            <span className="p443-kpi-cell__label">ACTIVE A/B TESTS</span>
            <div className="p443-kpi-cell__value-row">
              <strong className="p443-kpi-cell__value">{data.kpis.abActiveRuns}</strong>
              <span className="p443-kpi-cell__unit">running</span>
            </div>
            <span
              className={`p443-kpi-cell__meta ${
                data.kpis.abActiveRuns > 0 ? 'p443-tone-success' : ''
              }`}
            >
              {data.kpis.abLeadSummary
                ? data.kpis.abLeadSummary
                : `${data.kpis.abVariantCount} ${data.kpis.abVariantCount === 1 ? 'variant' : 'variants'} saved`}
            </span>
          </div>

          <div className="p443-kpi-cell">
            <span className="p443-kpi-cell__label">HUMAN REVIEW GATE</span>
            <div className="p443-kpi-cell__value-row">
              <strong className="p443-kpi-cell__value">{data.kpis.reviewPendingTotal}</strong>
              <span className="p443-kpi-cell__unit">pending</span>
            </div>
            <span
              className={`p443-kpi-cell__meta ${
                data.kpis.reviewPendingTotal > 0 ? 'p443-tone-warning' : 'p443-tone-success'
              }`}
            >
              {data.kpis.reviewPendingTotal > 0
                ? `${data.kpis.socialsPendingCount} socials · ${data.kpis.draftsPendingCount} drafts`
                : 'Queue clear'}
            </span>
          </div>
        </div>
      </section>

      {/* Two-Column Workspace Split */}
      <div className="p443-split">
        {/* Dominant Left Column */}
        <div className="p443-main-col">
          {/* Recent & Pinned Documents */}
          <section className="p443-card p443-docs-card">
            <div className="p443-docs-card__header">
              <div className="p443-docs-card__title-group">
                <h2 className="p443-card__title">Recent &amp; pinned documents</h2>
                <div className="p443-segmented" role="tablist">
                  <button
                    aria-selected={docTab === 'recent'}
                    className={`p443-segmented__btn${docTab === 'recent' ? ' p443-segmented__btn--active' : ''}`}
                    onClick={() => setDocTab('recent')}
                    role="tab"
                    type="button"
                  >
                    Recently edited
                  </button>
                  <button
                    aria-selected={docTab === 'pinned'}
                    className={`p443-segmented__btn${docTab === 'pinned' ? ' p443-segmented__btn--active' : ''}`}
                    onClick={() => setDocTab('pinned')}
                    role="tab"
                    type="button"
                  >
                    Pinned ({data.pinnedDocs.length})
                  </button>
                </div>
              </div>
              <Link
                className="p443-text-link"
                href={formatAdminURL({ adminRoute, path: '/collections/pages' })}
                prefetch={false}
              >
                <span>View all pages</span>
                <ArrowRight aria-hidden="true" size={12} />
              </Link>
            </div>

            {activeRows.length === 0 ? (
              <div className="p443-empty-state">
                <p className="p443-empty-state__title">
                  {docTab === 'pinned' ? 'No pinned documents yet' : 'No pages or posts yet'}
                </p>
                <p className="p443-empty-state__desc">
                  {docTab === 'pinned'
                    ? 'Pin key pages or posts from Payload to keep them one click away.'
                    : 'Create your first page or blog post to start building.'}
                </p>
                {docTab === 'recent' && data.canCreatePage && (
                  <Link
                    className="btn btn--style-primary btn--size-medium p443-empty-state__cta"
                    href={formatAdminURL({ adminRoute, path: '/collections/pages/create' })}
                    prefetch={false}
                  >
                    <Plus aria-hidden="true" size={13} />
                    <span>New Page</span>
                  </Link>
                )}
              </div>
            ) : (
              <div className="p443-docs-table-wrap">
                <table className="p443-docs-table">
                  <thead>
                    <tr>
                      <th>DOCUMENT</th>
                      <th>LOCALES</th>
                      <th>STATUS</th>
                      <th>SEO</th>
                      <th className="p443-docs-table__right">UPDATED</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeRows.map((row) => {
                      const sTone = scoreTone(row.seoScore)
                      return (
                        <tr key={`${row.collection}-${row.id}`}>
                          <td>
                            <Link className="p443-doc-cell" href={row.href} prefetch={false}>
                              <span className="p443-doc-cell__title">{row.title}</span>
                              <span className="p443-doc-cell__meta">
                                {row.path} · {row.collection === 'pages' ? 'Pages' : 'Posts'}
                                {row.variantCount > 0
                                  ? ` · ${row.variantCount} A/B ${row.variantCount === 1 ? 'variant' : 'variants'}`
                                  : ''}
                              </span>
                            </Link>
                          </td>
                          <td>
                            <span className="p443-pill p443-pill--neutral">
                              {row.locales.map((l) => l.toUpperCase()).join(' · ')}
                            </span>
                          </td>
                          <td>
                            <span
                              className={`p443-pill p443-pill--${row.status === 'published' ? 'success' : 'warning'}`}
                            >
                              <span aria-hidden="true" className="p443-pill__dot" />
                              {row.status === 'published' ? 'Published' : 'Draft'}
                            </span>
                          </td>
                          <td>
                            {row.seoScore !== null ? (
                              <span className={`p443-pill p443-pill--${sTone}`}>
                                {row.seoScore}/100
                              </span>
                            ) : (
                              <span className="p443-muted-dash">—</span>
                            )}
                          </td>
                          <td className="p443-docs-table__right p443-docs-table__updated">
                            {row.updatedLabel}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Collections & Globals Strip */}
          {data.collectionCards.length > 0 && (
            <section className="p443-collections-strip">
              <div className="p443-collections-strip__header">
                <h2 className="p443-section-eyebrow">COLLECTIONS &amp; GLOBALS</h2>
                <span className="p443-section-meta">
                  Payload 4.0 · {data.isMultilingual ? 'Localized D1 Schema' : 'D1 + R2 Schema'}
                </span>
              </div>
              <div className="p443-collections-grid">
                {data.collectionCards.map((card: DashboardCollectionCard) => (
                  <div className="p443-collection-card" key={`${card.kind}-${card.slug}`}>
                    <Link className="p443-collection-card__main" href={card.href} prefetch={false}>
                      <span aria-hidden="true" className="p443-collection-card__icon">
                        {collectionIcon(card.slug)}
                      </span>
                      <span className="p443-collection-card__text">
                        <span className="p443-collection-card__title">{card.label}</span>
                        <span className="p443-collection-card__sub">
                          {card.countLabel} · {card.metaLabel}
                        </span>
                      </span>
                    </Link>
                    {card.createHref && (
                      <Link
                        aria-label={`Create ${card.label}`}
                        className="p443-collection-card__plus"
                        href={card.createHref}
                        prefetch={false}
                      >
                        <Plus aria-hidden="true" size={14} strokeWidth={1.75} />
                      </Link>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Right Plugin Activity Rail */}
        <aside aria-label="Plugin activity" className="p443-rail">
          {/* SEO & AI Visibility */}
          <section className="p443-card p443-rail-card">
            <div className="p443-rail-card__top">
              <h2 className="p443-card__title">SEO &amp; AI Visibility</h2>
              {data.canAccessSeo && (
                <Link
                  className="p443-text-link"
                  href={formatAdminURL({ adminRoute, path: '/seo' })}
                  prefetch={false}
                >
                  <span>Open audit</span>
                  <ArrowRight aria-hidden="true" size={12} />
                </Link>
              )}
            </div>

            <div className="p443-seo-ring-row">
              <div className="p443-score-ring">
                <svg aria-hidden="true" height="64" viewBox="0 0 64 64" width="64">
                  <circle
                    className="p443-score-ring__track"
                    cx="32"
                    cy="32"
                    fill="none"
                    r={ringRadius}
                    strokeWidth="6"
                  />
                  <circle
                    className={`p443-score-ring__arc p443-score-ring__arc--${data.seoVisibility.tone}`}
                    cx="32"
                    cy="32"
                    fill="none"
                    r={ringRadius}
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                    strokeLinecap="round"
                    strokeWidth="6"
                    transform="rotate(-90 32 32)"
                  />
                </svg>
                <div className="p443-score-ring__center">
                  <span className="p443-score-ring__value">
                    {data.seoVisibility.score !== null ? data.seoVisibility.score : '—'}
                  </span>
                  <span className="p443-score-ring__den">/100</span>
                </div>
              </div>

              <div className="p443-seo-ring-meta">
                <div className="p443-seo-badges">
                  {data.seoVisibility.levelLabel ? (
                    <span className={`p443-pill p443-pill--${data.seoVisibility.tone}`}>
                      {data.seoVisibility.levelLabel}
                    </span>
                  ) : (
                    <span className="p443-pill p443-pill--neutral">No snapshots yet</span>
                  )}
                  <span className="p443-pill p443-pill--neutral">llms.txt live</span>
                </div>
                <p className="p443-seo-checks-text">
                  {data.seoVisibility.passedChecks !== null &&
                  data.seoVisibility.totalChecks !== null
                    ? `${data.seoVisibility.passedChecks} / ${data.seoVisibility.totalChecks} checks passed · JSON-LD active`
                    : 'Save a page or open the audit to record score snapshots.'}
                </p>
              </div>
            </div>

            {data.seoVisibility.alerts.length > 0 && (
              <ul className="p443-seo-alerts">
                {data.seoVisibility.alerts.map((alert, idx) => (
                  <li className="p443-seo-alerts__item" key={idx}>
                    {alert.tone === 'warning' ? (
                      <AlertTriangle
                        aria-hidden="true"
                        className="p443-tone-warning"
                        size={13}
                        strokeWidth={2}
                      />
                    ) : (
                      <CheckCircle2
                        aria-hidden="true"
                        className="p443-tone-success"
                        size={13}
                        strokeWidth={2}
                      />
                    )}
                    <span>{alert.text}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Awaiting Human Approval */}
          <section className="p443-card p443-rail-card">
            <div className="p443-rail-card__top">
              <h2 className="p443-card__title">Awaiting human approval</h2>
              <span
                className={`p443-pill p443-pill--${
                  data.approvalQueue.totalPending > 0 ? 'warning' : 'success'
                }`}
              >
                {data.approvalQueue.totalPending} pending
              </span>
            </div>

            {data.approvalQueue.items.length === 0 ? (
              <p className="p443-rail-empty">
                No queued social posts or unpublished drafts waiting for review.
              </p>
            ) : (
              <div className="p443-queue-list">
                {data.approvalQueue.items.map((item) => (
                  <div className="p443-queue-item" key={item.id}>
                    <div className="p443-queue-item__top">
                      <span className="p443-queue-item__src">{item.source}</span>
                      <Link className="p443-queue-item__btn" href={item.href} prefetch={false}>
                        {item.actionLabel}
                      </Link>
                    </div>
                    <div className="p443-queue-item__title">{item.title}</div>
                    <div className="p443-queue-item__sub">{item.subtitle}</div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Active A/B Experiment */}
          <section className="p443-card p443-rail-card">
            <div className="p443-rail-card__top">
              <h2 className="p443-card__title">
                {data.abExperiment
                  ? `A/B Experiment · ${data.abExperiment.pageTitle}`
                  : 'A/B Experiments'}
              </h2>
              {data.abExperiment ? (
                <span className="p443-pill p443-pill--success">
                  <span aria-hidden="true" className="p443-pill__dot" />
                  {data.abExperiment.liftLabel}
                </span>
              ) : (
                <span className="p443-pill p443-pill--neutral">Idle</span>
              )}
            </div>

            {data.abExperiment ? (
              <>
                <div className="p443-ab-meter">
                  {data.abExperiment.buckets.map((bucket, idx) => (
                    <div
                      className={`p443-ab-meter__seg${
                        bucket.isLeader ? ' p443-ab-meter__seg--primary' : ''
                      }`}
                      key={idx}
                      style={{ flexGrow: bucket.share }}
                    />
                  ))}
                </div>
                <div className="p443-ab-meta">
                  {data.abExperiment.buckets.map((bucket, idx) => (
                    <span
                      className={bucket.isLeader ? 'p443-ab-meta__leader' : undefined}
                      key={idx}
                    >
                      {bucket.label}
                    </span>
                  ))}
                </div>
                <Link className="p443-text-link" href={data.abExperiment.pageHref} prefetch={false}>
                  <span>Manage variants</span>
                  <ArrowRight aria-hidden="true" size={12} />
                </Link>
              </>
            ) : (
              <p className="p443-rail-empty">
                No active A/B tests running. Open any page&apos;s Variants panel to launch one.
              </p>
            )}
          </section>

          {/* Preserved Plugin Dashboard Widgets (e.g. SocialsDashboardWidget) */}
          {socialsSlot ? <div className="p443-rail-plugin-slot">{socialsSlot}</div> : null}
        </aside>
      </div>

      {afterSlot ? <div className="p443-after-dashboard">{afterSlot}</div> : null}
    </div>
  )
}
