import type { InputHTMLAttributes, TextareaHTMLAttributes } from 'react'
import type { Path } from 'react-hook-form'
import type { InputWidth } from '@/components'
import type { ColorKind, Kind, SpriteCategory } from '@/lib/types'

export interface OptionType {
	value: number | string
	label: string
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export interface FormField<T extends Record<string, any>> {
	inputWidth?: InputWidth
	name: Path<T> // a top-level key or a dotted path such as 'glyph.symbol'
	label: string
	type?: string
	required?: boolean
	placeholder?: string
	readOnly?: boolean
	options?: OptionType[]
	defaultValue?: string | number | boolean | null
	inputAttrs?: Omit<
		InputHTMLAttributes<HTMLInputElement>,
		'id' | 'name' | 'type' | 'value' | 'defaultValue' | 'onChange' | 'onBlur'
	>
	textAreaAttrs?: Omit<
		TextareaHTMLAttributes<HTMLTextAreaElement>,
		'id' | 'name' | 'type' | 'value' | 'defaultValue' | 'onChange' | 'onBlur'
	>
	colorKind?: ColorKind
	spriteCategory?: SpriteCategory // for type 'sprite': which sprites to offer
	defCollection?: string // for type 'defList': where the listed _ids live
	defKinds?: Kind[] // for type 'defList': which defs there belong in the list
	recordCollection?: string // for types 'records' and 'record': where the picked _ids live
	recordExclude?: string // for type 'records': an _id not to offer
	clearable?: boolean // for type 'select': it can be set back to nothing
	switchLabels?: [off: string, on: string] // for type 'switch': a boolean as two buttons
}
