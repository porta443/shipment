import React from 'react'

import { isWorkersRuntime } from '#cloudflare-runtime'

/**
 * Runtime status pill rendered next to the breadcrumb on the admin dashboard.
 */
export const AdminHeaderStatus: React.FC<{ viewType?: string }> = ({ viewType }) => {
  if (viewType !== 'dashboard') return null

  return (
    <div className="p443-header-status" data-testid="admin-runtime-pill">
      <span aria-hidden="true" className="p443-header-status__dot" />
      <span className="p443-header-status__text">
        {isWorkersRuntime ? 'Cloudflare Edge · Live' : 'Local Runtime · D1+R2'}
      </span>
    </div>
  )
}
