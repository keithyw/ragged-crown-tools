'use client'

import { useRef } from 'react'
import { TileGlyph } from '@/components'
import { type StoredDoc } from '@/lib/services'
import { type Glyph, type Position, type TileDef, type Zone } from '@/lib/types'
import { cellKey, cn, defKey, type ZoneGrid } from '@/lib/utils'

const CELL_REM = 2.75

const cellAt = (e: React.PointerEvent<HTMLElement>) => {
	const el = document
		.elementFromPoint(e.clientX, e.clientY)
		?.closest<HTMLElement>('[data-x]')
	if (!el || !e.currentTarget.contains(el)) return null
	return { x: Number(el.dataset.x), y: Number(el.dataset.y) }
}

interface ZoneMapGridProps {
	grid: ZoneGrid
	tilesById: ReadonlyMap<string, StoredDoc<TileDef>>
	// Things placed on the terrain, and the defs to draw them with (keyed by defKey).
	placements?: Zone['placements']
	placedDefs?: ReadonlyMap<string, { glyph: Glyph; isInvisible?: boolean }>
	// Monster defs by _id: a set encounter's barrier is drawn as the monster
	// its "show as" group names ([Combat 7]).
	monsters?: ReadonlyMap<string, { glyph: Glyph }>
	startingPosition?: Position
	// The cell whose stack is open, outlined.
	selectedCell?: Position | null
	// isStrokeStart is true for the cell where the pointer went down (a click),
	// false for cells a drag crosses afterwards.
	onCellAction?: (x: number, y: number, isStrokeStart: boolean) => void
	// Dragging applies the action to each cell crossed. When false, only the
	// cell that was clicked gets it.
	dragToApply?: boolean
}

export const ZoneMapGrid = ({
	grid,
	tilesById,
	placements,
	placedDefs,
	monsters,
	startingPosition,
	selectedCell,
	onCellAction,
	dragToApply = true,
}: ZoneMapGridProps) => {
	const width = grid[0]?.length ?? 0
	// this is cool. huh huh. shutup beavis!
	const isStroking = useRef(false)
	const lastCell = useRef<string | null>(null)

	const paintAt = (e: React.PointerEvent<HTMLElement>) => {
		const cell = cellAt(e)
		if (!cell || !onCellAction) return
		const key = cellKey(cell.x, cell.y)
		if (key === lastCell.current) return
		const isStrokeStart = lastCell.current === null
		lastCell.current = key
		onCellAction(cell.x, cell.y, isStrokeStart)
	}

	// Only the top placement is drawn; a cell with none shows its terrain. An
	// invisible top shows the terrain, not what is below it (so a hidden
	// encounter space gives away nothing), and the cell is marked so the designer
	// can still find it. A placement whose def is missing gives undefined, which
	// TileGlyph draws as "?".
	const drawnAt = (x: number, y: number, tileId: string) => {
		const stack = placements?.[cellKey(x, y)] ?? []
		const placement = stack[stack.length - 1]
		if (!placement) return { tile: tilesById.get(tileId), hasInvisible: false }
		for (const v of Object.values(placement.customValues ?? {})) {
			if (v.type !== 'SPAWN_MONSTER' || v.hideSprite) continue
			const group = v.showAs === undefined ? undefined : v.groups?.[v.showAs]
			const monster = group && monsters?.get(group.defId)
			if (monster) return { tile: monster, hasInvisible: false }
		}
		const def = placedDefs?.get(defKey(placement.defKind, placement.defId))
		if (def?.isInvisible) {
			return { tile: tilesById.get(tileId), hasInvisible: true }
		}
		return { tile: def, hasInvisible: false }
	}

	const endStroke = () => {
		isStroking.current = false
		lastCell.current = null
	}

	return (
		<div className='w-fit max-w-full overflow-auto rounded border border-slate-700'>
			<div
				role='img'
				aria-label={`Zone map, ${width} by ${grid.length} tiles`}
				className={cn(
					'grid w-max',
					onCellAction && 'cursor-crosshair touch-none select-none',
				)}
				style={{ gridTemplateColumns: `repeat(${width}, ${CELL_REM}rem)` }}
				onPointerDown={(e) => {
					if (!onCellAction || e.button !== 0) return
					isStroking.current = true
					paintAt(e)
				}}
				onPointerMove={(e) => {
					if (isStroking.current && dragToApply) paintAt(e)
				}}
				onPointerUp={endStroke}
				onPointerLeave={endStroke}
				onPointerCancel={endStroke}
			>
				{grid.flatMap((row, y) =>
					row.map((tileId, x) => {
						const { tile, hasInvisible } = drawnAt(x, y, tileId)
						return (
							<TileGlyph
								variant='cell'
								key={cellKey(x, y)}
								data-x={x}
								data-y={y}
								tile={tile}
								className={cn(
									hasInvisible &&
										'outline-1 -outline-offset-2 outline-white/70 outline-dashed',
									startingPosition?.x === x &&
										startingPosition?.y === y &&
										'outline-2 -outline-offset-2 outline-sky-400',
									selectedCell?.x === x &&
										selectedCell?.y === y &&
										'outline-2 -outline-offset-2 outline-fuchsia-400',
									onCellAction &&
										'hover:outline-2 hover:-outline-offset-2 hover:outline-amber-300',
								)}
							/>
						)
					}),
				)}
			</div>
		</div>
	)
}
