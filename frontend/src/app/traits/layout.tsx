import { CrudLayout } from '@/components'

const TraitLayout = ({ children }: Readonly<{ children: React.ReactNode }>) => {
	return <CrudLayout title='Trait Dashboard'>{children}</CrudLayout>
}

export default TraitLayout
