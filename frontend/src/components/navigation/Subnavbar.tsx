'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'

export interface SubnavBarLink {
	href: string
	label: string
	permission?: string
}

interface SubnavbarProps {
	links: SubnavBarLink[]
}

export const Subnavbar = ({ links }: SubnavbarProps) => {
	const pathname = usePathname()
	// The longest matching link wins, so /spell-effects/types lights Effect
	// Types and not Spell Effects.
	const current = links
		.filter((l) => pathname === l.href || pathname.startsWith(`${l.href}/`))
		.sort((a, b) => b.href.length - a.href.length)[0]
	return (
		<nav className='flex items-center space-x-6'>
			{links.map((l, idx) => (
				<Link
					key={idx}
					href={`${l.href}`}
					className={cn(
						'font-medium text-blue-600 transition-colors hover:text-blue-600',
						l === current && 'font-bold underline underline-offset-4',
					)}
				>
					{l.label}
				</Link>
			))}
		</nav>
	)
}
