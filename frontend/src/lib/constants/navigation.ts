import { URLS } from './urls'

// The sub-navigation of the sections that group several tools. Each of their
// route folders passes its section's list to CrudLayout.
export const CHARACTER_LINKS = [
	{ href: URLS.RACES, label: 'Races' },
	{ href: URLS.CLASSES, label: 'Classes' },
	{ href: URLS.SKILLS, label: 'Skills' },
	{ href: URLS.TRAITS, label: 'Traits' },
	{ href: URLS.ETHOS, label: 'Ethos' },
	{ href: URLS.DEITIES, label: 'Deities' },
	{ href: URLS.NPCS, label: 'NPCs' },
]

export const MAGIC_LINKS = [
	{ href: URLS.SPELLS, label: 'Spells' },
	{ href: URLS.SPELL_EFFECTS, label: 'Spell Effects' },
	{ href: URLS.SPELL_EFFECT_TYPES, label: 'Effect Types' },
]
