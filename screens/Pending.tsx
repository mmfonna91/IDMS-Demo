'use client'
import { PENDING } from '@/components/Shell.tsx'
import { A } from '@/lib/store.tsx'
export const Pending = ({ name }: { name: string }) => <div className="pending"><h1>{PENDING[name] || 'Page not found'}</h1>
  {PENDING[name] && <p>This screen is not designed yet. The reference folder shows it in the menu but has no saved page for it.</p>}<p><A to="/home">Back to My task</A></p></div>
