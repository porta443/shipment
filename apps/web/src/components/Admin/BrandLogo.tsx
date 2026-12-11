import React from 'react'

import { ADMIN_BRAND } from './brand'
import { Porta443DoorMark } from './Porta443DoorMark'

export interface BrandLockupProps {
  compact?: boolean
}

/**
 * Co-brand lockup (`Shipment [CMS] by porta443.`) with the monochrome Porta443 door tile.
 * Registered as Payload's `admin.components.graphics.Logo` for Login / Verify and reused
 * in the sidebar header.
 */
export const BrandLockup: React.FC<BrandLockupProps> = ({ compact = false }) => (
  <span className={`p443-brand-lockup${compact ? ' p443-brand-lockup--compact' : ''}`}>
    <span aria-hidden="true" className="p443-brand-lockup__tile">
      <Porta443DoorMark size={compact ? 15 : 20} />
    </span>
    <span className="p443-brand-lockup__text">
      <span className="p443-brand-lockup__row">
        <span className="p443-brand-lockup__name">{ADMIN_BRAND.name}</span>
        {ADMIN_BRAND.badge ? (
          <span className="p443-brand-lockup__badge">{ADMIN_BRAND.badge}</span>
        ) : null}
      </span>
      {ADMIN_BRAND.attribution ? (
        <span className="p443-brand-lockup__sub">{ADMIN_BRAND.attribution}</span>
      ) : null}
    </span>
  </span>
)

export const BrandLogo: React.FC = () => <BrandLockup />

export default BrandLogo
