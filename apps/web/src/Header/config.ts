import type { GlobalConfig } from 'payload'

import { authenticatedOrLocal } from '@/access/authenticated'
import { editors } from '@/access/roles'

import { link } from '@/fields/link'

export const Header: GlobalConfig = {
  slug: 'header',
  access: {
    read: authenticatedOrLocal,
    update: editors,
  },
  fields: [
    {
      name: 'navItems',
      type: 'array',
      fields: [
        link({
          appearances: false,
        }),
      ],
      maxRows: 6,
      admin: {
        initCollapsed: true,
        components: {
          RowLabel: '@/Header/RowLabel#RowLabel',
        },
      },
    },
  ],
  versions: false,
}
