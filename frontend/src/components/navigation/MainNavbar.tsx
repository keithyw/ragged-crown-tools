'use client'

import { Navbar, NavLinkItem, NavbarLink } from '@/components'
import { CHARACTER_LINKS, MAGIC_LINKS, URLS } from '@/lib/constants'

const NAV_LINKS: NavLinkItem[] = [
	{ label: 'Dashboard', href: URLS.DASHBOARD },
	{ label: 'Tile Definitions', href: URLS.TILE_DEFINITIONS },
	{ label: 'Object Definitions', href: URLS.OBJECT_DEFINITIONS },
	{ label: 'Item Definitions', href: URLS.ITEM_DEFINITIONS },
	{ label: 'Weapon Definitions', href: URLS.WEAPON_DEFINITIONS },
	{ label: 'Armor Definitions', href: URLS.ARMOR_DEFINITIONS },
	{ label: 'Portal Definitions', href: URLS.PORTAL_DEFINITIONS },
	{ label: 'Monster Definitions', href: URLS.MONSTER_DEFINITIONS },
	{ label: 'Merchants', href: URLS.MERCHANT_DEFINITIONS },
	{
		label: 'Characters',
		href: URLS.RACES,
		activeFor: CHARACTER_LINKS.map((l) => l.href),
	},
	{
		label: 'Magic',
		href: URLS.SPELLS,
		activeFor: MAGIC_LINKS.map((l) => l.href),
	},
	{ label: 'Sprites', href: URLS.SPRITES },
	{ label: 'Loot', href: URLS.LOOT_TABLES },
	{ label: 'Test', href: URLS.TEST },
	{ label: 'Zone', href: URLS.ZONE },
]

export const MainNavbar = () => {
	return (
		<Navbar
			links={NAV_LINKS}
			renderLink={(l) => (
				<NavbarLink key={l.href} href={l.href} activeFor={l.activeFor}>
					{l.label}
				</NavbarLink>
			)}
		/>
	)
}
