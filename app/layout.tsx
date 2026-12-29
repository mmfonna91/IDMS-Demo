import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import './globals.css'
import { Providers } from './providers.tsx'
export const metadata: Metadata = { title: 'IDMS', description: 'Engineering document and transmittal register' }
export default function Layout({ children }: { children: ReactNode }) { return <html lang="en"><body><Providers>{children}</Providers></body></html> }
