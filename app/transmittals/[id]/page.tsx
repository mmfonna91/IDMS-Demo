import { TransmittalScreen } from '@/app/transmittals/_components/Transmittal.tsx'
export default async function Page({ params }: { params: Promise<{ id: string }> }) { return <TransmittalScreen id={(await params).id} /> }
