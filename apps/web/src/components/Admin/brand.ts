import { siteName } from '@/utilities/siteName'

/**
 * Central admin branding configuration.
 * Open-source adopters can edit this single module (and `--p443-*` tokens in
 * `src/app/_payload/custom.css`) to rebrand the CMS chrome without touching layout code.
 */
export const ADMIN_BRAND = {
  /** Workspace / product title shown in the sidebar header and login lockup. */
  name: siteName,
  /** Short monospace pill next to the product title (set empty string to hide). */
  badge: 'CMS',
  /** Subtle secondary attribution line under the product title. */
  attribution: 'by porta443.',
  /** Workspace eyebrow prefix on the dashboard overview banner. */
  workspaceEyebrow: 'SHIPMENTCMS WORKSPACE',
  /** Footer metadata line at the bottom of the admin sidebar. */
  footerMeta: 'MIT Open Source · Payload 4.0',
  /** Storage / stack tag at the bottom-right of the admin sidebar. */
  stackBadge: 'D1+R2',
} as const
