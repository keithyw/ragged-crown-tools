import { CrudLayout } from '@/components'

const DeityLayout = ({ children }: Readonly<{ children: React.ReactNode }>) => {
	return <CrudLayout title='Deity Dashboard'>{children}</CrudLayout>
}

export default DeityLayout
