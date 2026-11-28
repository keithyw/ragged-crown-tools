import { CrudLayout } from '@/components'
import { URLS } from '@/lib/constants'

const LINKS = [
	{ href: URLS.LOOT_TABLES, label: 'Loot Tables' },
	{ href: URLS.LOOT_POOLS, label: 'Item Pools' },
]

const LootLayout = ({ children }: Readonly<{ children: React.ReactNode }>) => {
	return (
		<CrudLayout title='Loot' links={LINKS}>
			{children}
		</CrudLayout>
	)
}

export default LootLayout
