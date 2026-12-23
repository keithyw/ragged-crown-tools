import { CrudLayout } from '@/components'

const MerchantDefinitionLayout = ({
	children,
}: Readonly<{ children: React.ReactNode }>) => {
	return (
		<CrudLayout title='Merchant Definition Dashboard'>{children}</CrudLayout>
	)
}

export default MerchantDefinitionLayout
