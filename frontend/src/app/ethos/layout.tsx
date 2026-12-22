import { CrudLayout } from '@/components'
import { CHARACTER_LINKS } from '@/lib/constants'

const EthosLayout = ({ children }: Readonly<{ children: React.ReactNode }>) => {
	return (
		<CrudLayout title='Characters' links={CHARACTER_LINKS}>
			{children}
		</CrudLayout>
	)
}

export default EthosLayout
