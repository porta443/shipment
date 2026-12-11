'use client'

import { Link, useAuth, useConfig, useModal, useRootTheme } from '@payloadcms/ui'
import { Moon, Plus, Search, Sun } from 'lucide-react'
import { formatAdminURL } from 'payload/shared'
import React, { useEffect, useState } from 'react'

export const AdminHeaderSearch: React.FC = () => {
  const { openModal } = useModal()

  return (
    <button
      aria-label="Search collections or open command palette"
      className="p443-header-search"
      onClick={() => openModal('command-palette')}
      type="button"
    >
      <span className="p443-header-search__left">
        <Search aria-hidden="true" size={13} strokeWidth={1.75} />
        <span className="p443-header-search__placeholder">Search or ask assistant…</span>
      </span>
      <kbd className="p443-header-search__kbd">⌘K</kbd>
    </button>
  )
}

export const AdminHeaderControls: React.FC = () => {
  const { setTheme, theme } = useRootTheme()
  const { permissions } = useAuth()
  const {
    config: {
      routes: { admin: adminRoute },
    },
  } = useConfig()

  const [mounted, setMounted] = useState(false)
  useEffect(() => {
    setMounted(true)
  }, [])

  const currentTheme = mounted ? theme : 'light'
  const canCreatePage = Boolean(permissions?.collections?.pages?.create)

  return (
    <div className="p443-header-controls">
      <div aria-label="Color theme" className="p443-theme-toggle" role="group">
        <button
          aria-label="Light mode"
          aria-pressed={currentTheme === 'light'}
          className={`p443-theme-toggle__btn${currentTheme === 'light' ? ' p443-theme-toggle__btn--active' : ''}`}
          onClick={() => setTheme('light')}
          type="button"
        >
          <Sun aria-hidden="true" size={13} strokeWidth={1.75} />
        </button>
        <button
          aria-label="Dark mode"
          aria-pressed={currentTheme === 'dark'}
          className={`p443-theme-toggle__btn${currentTheme === 'dark' ? ' p443-theme-toggle__btn--active' : ''}`}
          onClick={() => setTheme('dark')}
          type="button"
        >
          <Moon aria-hidden="true" size={13} strokeWidth={1.75} />
        </button>
      </div>
      {canCreatePage && (
        <Link
          className="btn btn--style-primary btn--size-medium p443-header-cta"
          href={formatAdminURL({ adminRoute, path: '/collections/pages/create' })}
          prefetch={false}
        >
          <Plus aria-hidden="true" size={13} strokeWidth={2} />
          <span>New Page</span>
        </Link>
      )}
    </div>
  )
}
