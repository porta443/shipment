import { Gutter } from '@payloadcms/ui'
import { RenderServerComponent } from '@payloadcms/ui/elements/RenderServerComponent'
import type { AdminViewServerProps } from 'payload'
import React from 'react'

import { AdminDashboardClient } from './AdminDashboardClient'
import { getDashboardData } from './dashboardData'

/**
 * Default open-source Porta443-aligned Admin Dashboard (`admin.components.views.dashboard`).
 * Queries real Payload & plugin data server-side (respecting `req.user` access) and preserves
 * any `beforeDashboard` (e.g. `SocialsDashboardWidget`) / `afterDashboard` plugin widgets.
 */
export const AdminDashboard = async (props: AdminViewServerProps) => {
  const { initPageResult, params, searchParams } = props
  const { locale, permissions, req, visibleEntities } = initPageResult
  const { i18n, payload, user } = req

  if (!user) {
    return null
  }

  const { afterDashboard, beforeDashboard } = payload.config.admin?.components ?? {}

  const [data] = await Promise.all([
    getDashboardData({
      payload,
      permissions,
      req,
      user,
      visibleEntities: {
        collections: visibleEntities?.collections,
        globals: visibleEntities?.globals,
      },
    }),
  ])

  const beforeNode = beforeDashboard
    ? RenderServerComponent({
        Component: beforeDashboard,
        importMap: payload.importMap,
        serverProps: {
          i18n,
          locale,
          params,
          payload,
          permissions,
          searchParams,
          server: req.server,
          user,
        },
      })
    : null

  const afterNode = afterDashboard
    ? RenderServerComponent({
        Component: afterDashboard,
        importMap: payload.importMap,
        serverProps: {
          i18n,
          locale,
          params,
          payload,
          permissions,
          searchParams,
          server: req.server,
          user,
        },
      })
    : null

  return (
    <Gutter className="dashboard p443-dashboard-gutter">
      <AdminDashboardClient afterSlot={afterNode} data={data} socialsSlot={beforeNode} />
    </Gutter>
  )
}

export default AdminDashboard
