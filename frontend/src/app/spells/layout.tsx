import { CrudLayout } from '@/components'
import { MAGIC_LINKS } from '@/lib/constants'

const SpellsLayout = ({
	children,
}: Readonly<{ children: React.ReactNode }>) => {
	return (
		<CrudLayout title='Magic' links={MAGIC_LINKS}>
			{children}
		</CrudLayout>
	)
}

export default SpellsLayout
