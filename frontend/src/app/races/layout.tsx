import { CrudLayout } from '@/components'

const RaceLayout = ({ children }: Readonly<{ children: React.ReactNode }>) => {
	return <CrudLayout title='Race Dashboard'>{children}</CrudLayout>
}

export default RaceLayout
