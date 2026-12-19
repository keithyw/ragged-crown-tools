import { CrudLayout } from '@/components'

const EthosLayout = ({ children }: Readonly<{ children: React.ReactNode }>) => {
	return <CrudLayout title='Ethos Dashboard'>{children}</CrudLayout>
}

export default EthosLayout
