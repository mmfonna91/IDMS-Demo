'use client'
import { PENDING } from '@/components/Shell.tsx'
import { A } from '@/lib/store.tsx'
export const Pending = ({ name }: { name: string }) => <div className="pending"><div className="head"><h1>{PENDING[name] || 'Page not found'}</h1></div>
  {PENDING[name] && <p>This screen is not designed yet. It will be designed together with the login.</p>}<p><A to="/home">Back to the dashboard</A></p></div>
