import { CrudLayout } from '@/components'

const NpcLayout = ({ children }: Readonly<{ children: React.ReactNode }>) => {
	return <CrudLayout title='NPC Dashboard'>{children}</CrudLayout>
}

export default NpcLayout
