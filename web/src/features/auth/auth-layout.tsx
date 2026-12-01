/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
GNU Affero General Public License for more details.

You should have received a copy of the GNU Affero General Public License
along with this program. If not, see <https://www.gnu.org/licenses/>.

For commercial licensing, please contact support@quantumnous.com
*/
import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import { LanguageSwitcher } from '@/components/language-switcher'
import { ThemeSwitch } from '@/components/theme-switch'
import { Skeleton } from '@/components/ui/skeleton'
import { useSystemConfig } from '@/hooks/use-system-config'

type AuthLayoutProps = {
  children: React.ReactNode
}

export function AuthLayout({ children }: AuthLayoutProps) {
  const { t } = useTranslation()
  const { systemName, logo, loading } = useSystemConfig()

  return (
    <div className='auth-shell bg-background relative grid min-h-svh max-w-none overflow-hidden lg:grid-cols-[minmax(0,1fr)_minmax(420px,560px)]'>
      <div
        aria-hidden='true'
        className='pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_18%_10%,color-mix(in_oklab,var(--primary)_10%,transparent),transparent_36%),radial-gradient(circle_at_82%_90%,color-mix(in_oklab,var(--primary)_8%,transparent),transparent_38%)]'
      />
      <div
        aria-hidden='true'
        className='auth-showcase border-border/60 bg-muted/10 relative hidden overflow-hidden border-r lg:block'
      >
        <div className='absolute inset-0 bg-[linear-gradient(to_right,color-mix(in_oklab,var(--border)_55%,transparent)_1px,transparent_1px),linear-gradient(to_bottom,color-mix(in_oklab,var(--border)_55%,transparent)_1px,transparent_1px)] [mask-image:linear-gradient(to_bottom,black,transparent_85%)] bg-[size:56px_56px] opacity-45 dark:opacity-20' />
        <div className='absolute inset-x-16 top-1/2 -translate-y-1/2'>
          <div className='max-w-md space-y-7'>
            <div className='bg-primary h-1 w-10 rounded-full' />
            <h2 className='max-w-sm text-4xl leading-tight font-semibold tracking-tight'>
              {t('One API for every model you need.')}
            </h2>
            <p className='text-muted-foreground max-w-sm text-base leading-relaxed'>
              {t('Route, observe, and scale AI requests from one calm workspace.')}
            </p>
            <div className='flex items-center gap-3 text-xs font-medium'>
              <span className='border-border/70 bg-card/70 rounded-full border px-3 py-1.5'>
                {t('OpenAI compatible')}
              </span>
              <span className='border-border/70 bg-card/70 rounded-full border px-3 py-1.5'>
                {t('Built for teams')}
              </span>
            </div>
          </div>
        </div>
      </div>
      <Link
        to='/'
        className='absolute top-4 left-4 z-20 flex items-center gap-2 transition-opacity hover:opacity-80 sm:top-8 sm:left-8 lg:right-8 lg:left-auto'
      >
        <div className='relative h-8 w-8'>
          {loading ? (
            <Skeleton className='absolute inset-0 rounded-full' />
          ) : (
            <img
              src={logo}
              alt={t('Logo')}
              className='h-8 w-8 rounded-full object-cover'
            />
          )}
        </div>
        {loading ? (
          <Skeleton className='h-6 w-24' />
        ) : (
          <h1 className='text-xl font-medium'>{systemName}</h1>
        )}
      </Link>
      <div className='absolute top-3 right-3 z-20 flex items-center gap-0.5 sm:top-7 sm:right-7'>
        <LanguageSwitcher />
        <ThemeSwitch />
      </div>
      <div className='relative z-10 flex items-center justify-center px-4 pt-20 pb-8 sm:px-8 sm:pt-24 lg:px-12 lg:pt-16'>
        <div className='border-border/70 bg-card/90 mx-auto flex w-full max-w-[480px] flex-col justify-center rounded-2xl border p-5 shadow-[0_24px_80px_-36px_color-mix(in_oklab,var(--foreground)_30%,transparent)] backdrop-blur-xl sm:p-8 lg:max-w-[520px]'>
          {children}
        </div>
      </div>
    </div>
  )
}
