import { Pending } from '@/app/pending/_components/Pending.tsx'
export default async function Page({ params }: { params: Promise<{ name: string }> }) { return <Pending name={(await params).name} /> }
