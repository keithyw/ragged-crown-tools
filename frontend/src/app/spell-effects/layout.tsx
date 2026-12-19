import { CrudLayout } from '@/components'
import { URLS } from '@/lib/constants'

const LINKS = [
	{ href: URLS.SPELL_EFFECTS, label: 'Spell Effects' },
	{ href: URLS.SPELL_EFFECT_TYPES, label: 'Effect Types' },
]

const SpellEffectsLayout = ({
	children,
}: Readonly<{ children: React.ReactNode }>) => {
	return (
		<CrudLayout title='Spell Effects' links={LINKS}>
			{children}
		</CrudLayout>
	)
}

export default SpellEffectsLayout
