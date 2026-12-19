import { CrudLayout } from '@/components'

const ClassLayout = ({ children }: Readonly<{ children: React.ReactNode }>) => {
	return <CrudLayout title='Class Dashboard'>{children}</CrudLayout>
}

export default ClassLayout
