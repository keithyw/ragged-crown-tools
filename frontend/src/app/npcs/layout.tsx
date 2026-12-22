import { CrudLayout } from '@/components'
import { CHARACTER_LINKS } from '@/lib/constants'

const NpcLayout = ({ children }: Readonly<{ children: React.ReactNode }>) => {
	return (
		<CrudLayout title='Characters' links={CHARACTER_LINKS}>
			{children}
		</CrudLayout>
	)
}

export default NpcLayout
