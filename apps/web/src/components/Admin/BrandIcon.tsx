import React from 'react'

import { Porta443DoorMark } from './Porta443DoorMark'

/**
 * Compact square icon registered as Payload's `admin.components.graphics.Icon`.
 */
export const BrandIcon: React.FC = () => (
  <span aria-hidden="true" className="p443-brand-lockup__tile p443-brand-lockup__tile--icon">
    <Porta443DoorMark size={15} />
  </span>
)

export default BrandIcon
