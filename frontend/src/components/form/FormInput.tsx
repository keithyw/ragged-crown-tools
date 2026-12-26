'use client'

import {
	UseFormRegister,
	Path,
	Control,
	Controller,
	FieldValues,
} from 'react-hook-form'
import {
	AttacksField,
	AttributeLimitsField,
	CheckboxInput,
	ClassLevelsField,
	ColorPicker,
	CurrencyRollsPicker,
	DefListField,
	GearField,
	InputErrorMessage,
	LootTablePicker,
	MonsterPoolPicker,
	MultiSelectInput,
	QualityWeightsPicker,
	RecordPicker,
	SelectDropdown,
	SkillPointsField,
	SpellDurationField,
	SpellEffectsPicker,
	SpellEffectUsesField,
	SpellPicker,
	SpellEffectTypesPicker,
	SpritePicker,
	SwitchInput,
	TagInput,
	TerrainPicker,
	TextareaInput,
	TextInput,
	type AttackErrors,
	type AttributeLimitErrors,
	type CurrencyRollErrors,
} from '@/components'
import { FormField } from '@/lib/types'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
interface FormInputProps<T extends Record<string, any>> {
	field: FormField<T>
	register: UseFormRegister<T>
	errorMessage?: string
	control?: Control<T>
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	value?: any
	onChange?: (
		e: React.ChangeEvent<
			HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
		>,
	) => void
	onBlur?: (
		e: React.FocusEvent<
			HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
		>,
	) => void
}

export const FormInput = <
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	T extends Record<string, any>,
>({
	field,
	register,
	errorMessage,
	control,
	value,
	onChange,
	onBlur,
}: FormInputProps<T>) => {
	const inputProps = {
		id: field.name as string,
		label: field.label,
		readOnly: field.readOnly,
	}

	const numberOpts = {
		setValueAs: (v: string) => (v === '' || v == null ? undefined : Number(v)),
	}

	const dynamicInputProps = register
		? register(
				field.name as Path<T>,
				field.type === 'number' ? numberOpts : undefined,
			)
		: { value, onChange, onBlur }

	const dynamicCheckboxProps = register
		? register(field.name as Path<T>)
		: { checked: !!value, onChange, onBlur }

	switch (field.type) {
		case 'checkbox':
			return (
				<>
					<CheckboxInput {...inputProps} {...dynamicCheckboxProps} />
					<InputErrorMessage errorMessage={errorMessage as string} />
				</>
			)
		case 'color':
			if (!control) {
				console.error('Control is required')
				return null
			}
			return (
				<Controller
					name={field.name as Path<T>}
					control={control}
					render={({ field: cf }) => (
						<>
							<ColorPicker
								id={inputProps.id}
								label={field.label}
								kind={field.colorKind ?? 'text'}
								value={cf.value as string | undefined}
								onChange={cf.onChange}
								onBlur={cf.onBlur}
							/>
							<InputErrorMessage errorMessage={errorMessage as string} />
						</>
					)}
				/>
			)
		case 'sprite':
			if (!control || !field.spriteCategory) {
				console.error('Control and spriteCategory are required')
				return null
			}
			return (
				<Controller
					name={field.name as Path<T>}
					control={control}
					render={({ field: cf }) => (
						<>
							<SpritePicker
								label={field.label}
								category={field.spriteCategory!}
								value={cf.value as string | undefined}
								onChange={cf.onChange}
							/>
							<InputErrorMessage errorMessage={errorMessage as string} />
						</>
					)}
				/>
			)
		case 'tags':
			if (!control) {
				console.error('Control is required')
				return null
			}
			return (
				<Controller
					name={field.name as Path<T>}
					control={control}
					render={({ field: cf }) => (
						<>
							<TagInput
								id={inputProps.id}
								label={field.label}
								value={(cf.value as string[] | undefined) ?? []}
								onChange={cf.onChange}
							/>
							<InputErrorMessage errorMessage={errorMessage as string} />
						</>
					)}
				/>
			)
		case 'defList':
			if (!control || !field.defCollection || !field.defKinds) {
				console.error('Control, defCollection and defKinds are required')
				return null
			}
			return (
				<Controller
					name={field.name as Path<T>}
					control={control}
					render={({ field: cf }) => (
						<>
							<DefListField
								label={field.label}
								collection={field.defCollection!}
								kinds={field.defKinds!}
								value={(cf.value as string[] | undefined) ?? []}
								onChange={cf.onChange}
							/>
							<InputErrorMessage errorMessage={errorMessage as string} />
						</>
					)}
				/>
			)
		case 'monsters':
			if (!control) {
				console.error('Control is required')
				return null
			}
			return (
				<Controller
					name={field.name as Path<T>}
					control={control}
					render={({ field: cf }) => (
						<>
							<MonsterPoolPicker
								label={field.label}
								control={control as unknown as Control<FieldValues>}
								value={(cf.value as string[] | undefined) ?? []}
								onChange={cf.onChange}
							/>
							<InputErrorMessage errorMessage={errorMessage as string} />
						</>
					)}
				/>
			)
		case 'lootTable':
			if (!control) {
				console.error('Control is required')
				return null
			}
			return (
				<Controller
					name={field.name as Path<T>}
					control={control}
					render={({ field: cf }) => (
						<>
							<LootTablePicker
								id={inputProps.id}
								label={field.label}
								value={cf.value as string | undefined}
								onChange={cf.onChange}
							/>
							<InputErrorMessage errorMessage={errorMessage as string} />
						</>
					)}
				/>
			)
		case 'qualityWeights':
			if (!control) {
				console.error('Control is required')
				return null
			}
			return (
				<Controller
					name={field.name as Path<T>}
					control={control}
					render={({ field: cf, fieldState }) => (
						<>
							<QualityWeightsPicker
								label={field.label}
								value={cf.value ?? {}}
								onChange={cf.onChange}
							/>
							{/* Its errors sit under each quality. */}
							{Object.entries(fieldState.error ?? {}).map(([q, e]) =>
								e && typeof e === 'object' && 'message' in e ? (
									<InputErrorMessage
										key={q}
										errorMessage={`${q}: ${String(e.message)}`}
									/>
								) : null,
							)}
						</>
					)}
				/>
			)
		case 'terrains':
			if (!control) {
				console.error('Control is required')
				return null
			}
			return (
				<Controller
					name={field.name as Path<T>}
					control={control}
					render={({ field: cf }) => (
						<>
							<TerrainPicker
								label={field.label}
								value={(cf.value as string[] | undefined) ?? []}
								onChange={cf.onChange}
							/>
							<InputErrorMessage errorMessage={errorMessage as string} />
						</>
					)}
				/>
			)
		case 'records':
			if (!control || !field.recordCollection) {
				console.error('Control and recordCollection are required')
				return null
			}
			return (
				<Controller
					name={field.name as Path<T>}
					control={control}
					render={({ field: cf }) => (
						<>
							<RecordPicker
								label={field.label}
								collection={field.recordCollection!}
								exclude={field.recordExclude}
								value={(cf.value as string[] | undefined) ?? []}
								onChange={cf.onChange}
							/>
							<InputErrorMessage errorMessage={errorMessage as string} />
						</>
					)}
				/>
			)
		// One record: the same picker, holding a single _id. Picking another
		// replaces it; clicking the picked one clears it.
		case 'record':
			if (!control || !field.recordCollection) {
				console.error('Control and recordCollection are required')
				return null
			}
			return (
				<Controller
					name={field.name as Path<T>}
					control={control}
					render={({ field: cf }) => (
						<>
							<RecordPicker
								label={field.label}
								collection={field.recordCollection!}
								value={cf.value ? [cf.value as string] : []}
								onChange={(next) =>
									cf.onChange(next.find((_id) => _id !== cf.value) ?? null)
								}
							/>
							<InputErrorMessage errorMessage={errorMessage as string} />
						</>
					)}
				/>
			)
		case 'skillPoints':
			if (!control) {
				console.error('Control is required')
				return null
			}
			return (
				<Controller
					name={field.name as Path<T>}
					control={control}
					render={({ field: cf }) => (
						<>
							<SkillPointsField
								label={field.label}
								value={cf.value ?? []}
								onChange={cf.onChange}
							/>
							<InputErrorMessage errorMessage={errorMessage as string} />
						</>
					)}
				/>
			)
		case 'classLevels':
			if (!control) {
				console.error('Control is required')
				return null
			}
			return (
				<Controller
					name={field.name as Path<T>}
					control={control}
					render={({ field: cf }) => (
						<>
							<ClassLevelsField
								label={field.label}
								value={cf.value ?? []}
								onChange={cf.onChange}
							/>
							<InputErrorMessage errorMessage={errorMessage as string} />
						</>
					)}
				/>
			)
		case 'gear':
			if (!control) {
				console.error('Control is required')
				return null
			}
			return (
				<Controller
					name={field.name as Path<T>}
					control={control}
					render={({ field: cf }) => (
						<>
							<GearField
								label={field.label}
								value={cf.value ?? []}
								onChange={cf.onChange}
							/>
							<InputErrorMessage errorMessage={errorMessage as string} />
						</>
					)}
				/>
			)
		case 'spellEffects':
			if (!control) {
				console.error('Control is required')
				return null
			}
			return (
				<Controller
					name={field.name as Path<T>}
					control={control}
					render={({ field: cf }) => (
						<>
							<SpellEffectsPicker
								label={field.label}
								value={(cf.value as string[] | undefined) ?? []}
								onChange={cf.onChange}
							/>
							<InputErrorMessage errorMessage={errorMessage as string} />
						</>
					)}
				/>
			)
		case 'spellEffectUses':
			if (!control) {
				console.error('Control is required')
				return null
			}
			return (
				<Controller
					name={field.name as Path<T>}
					control={control}
					render={({ field: cf }) => (
						<>
							<SpellEffectUsesField
								label={field.label}
								value={cf.value ?? []}
								onChange={cf.onChange}
							/>
							<InputErrorMessage errorMessage={errorMessage as string} />
						</>
					)}
				/>
			)
		// Prayers only: the one caster so far is the cleric (DATA-MODEL.md 22).
		case 'prayers':
			if (!control) {
				console.error('Control is required')
				return null
			}
			return (
				<Controller
					name={field.name as Path<T>}
					control={control}
					render={({ field: cf }) => (
						<>
							<SpellPicker
								label={field.label}
								value={(cf.value as string[] | undefined) ?? []}
								onChange={cf.onChange}
								prayersOnly
							/>
							<InputErrorMessage errorMessage={errorMessage as string} />
						</>
					)}
				/>
			)
		case 'spellDuration':
			if (!control) {
				console.error('Control is required')
				return null
			}
			return (
				<Controller
					name={field.name as Path<T>}
					control={control}
					render={({ field: cf }) => (
						<>
							<SpellDurationField
								label={field.label}
								value={cf.value ?? undefined}
								onChange={cf.onChange}
							/>
							<InputErrorMessage errorMessage={errorMessage as string} />
						</>
					)}
				/>
			)
		case 'spellEffectTypes':
			if (!control) {
				console.error('Control is required')
				return null
			}
			return (
				<Controller
					name={field.name as Path<T>}
					control={control}
					render={({ field: cf }) => (
						<>
							<SpellEffectTypesPicker
								label={field.label}
								value={(cf.value as string[] | undefined) ?? []}
								onChange={cf.onChange}
							/>
							<InputErrorMessage errorMessage={errorMessage as string} />
						</>
					)}
				/>
			)
		case 'multiSelect':
			if (!control) {
				console.error('Control is required')
				return null
			}
			return (
				<Controller
					name={field.name as Path<T>}
					control={control}
					render={({ field: cf }) => (
						<>
							<MultiSelectInput
								label={field.label}
								options={field.options ?? []}
								value={(cf.value as (string | number)[] | undefined) ?? []}
								onChange={cf.onChange}
							/>
							<InputErrorMessage errorMessage={errorMessage as string} />
						</>
					)}
				/>
			)
		// lootCoins: a loot table's coins, each with a chance ([Currency 15]).
		case 'currencyRolls':
		case 'lootCoins':
			if (!control) {
				console.error('Control is required')
				return null
			}
			return (
				<Controller
					name={field.name as Path<T>}
					control={control}
					// Its errors sit under each currency, so they come from
					// fieldState rather than the one errorMessage.
					render={({ field: cf, fieldState }) => (
						<CurrencyRollsPicker
							label={field.label}
							value={cf.value ?? {}}
							onChange={cf.onChange}
							errors={fieldState.error as CurrencyRollErrors | undefined}
							withChance={field.type === 'lootCoins'}
						/>
					)}
				/>
			)
		case 'attacks':
			if (!control) {
				console.error('Control is required')
				return null
			}
			return (
				<Controller
					name={field.name as Path<T>}
					control={control}
					// The errors sit under each attack, so they come from fieldState
					// rather than the one errorMessage.
					render={({ field: cf, fieldState }) => (
						<AttacksField
							label={field.label}
							value={cf.value ?? []}
							onChange={cf.onChange}
							errors={fieldState.error as AttackErrors | undefined}
						/>
					)}
				/>
			)
		case 'attributeLimits':
			if (!control) {
				console.error('Control is required')
				return null
			}
			return (
				<Controller
					name={field.name as Path<T>}
					control={control}
					// The errors sit under each attribute, so they come from
					// fieldState rather than the one errorMessage.
					render={({ field: cf, fieldState }) => (
						<AttributeLimitsField
							label={field.label}
							value={cf.value ?? {}}
							onChange={cf.onChange}
							errors={fieldState.error as AttributeLimitErrors | undefined}
						/>
					)}
				/>
			)
		case 'switch':
			if (!control || !field.switchLabels) {
				console.error('Control and switchLabels are required')
				return null
			}
			return (
				<Controller
					name={field.name as Path<T>}
					control={control}
					render={({ field: cf }) => (
						<>
							<SwitchInput
								id={inputProps.id}
								label={field.label}
								offLabel={field.switchLabels![0]}
								onLabel={field.switchLabels![1]}
								value={!!cf.value}
								onChange={cf.onChange}
							/>
							<InputErrorMessage errorMessage={errorMessage as string} />
						</>
					)}
				/>
			)
		case 'select':
			if (!control) {
				console.error('Control is required')
				return null
			}
			return (
				<Controller
					name={field.name as Path<T>}
					control={control}
					rules={{ required: field.required }}
					render={({ field: controllerField }) => (
						<>
							<SelectDropdown
								{...inputProps}
								name={controllerField.name}
								options={field.options || []}
								selectedValue={controllerField.value as number | string | null}
								onSelect={(v) => {
									controllerField.onChange(v)
								}}
								onBlur={controllerField.onBlur}
								disabled={controllerField.disabled}
								placeholder={field.placeholder}
								clearable={field.clearable}
							/>
							<InputErrorMessage errorMessage={errorMessage as string} />
						</>
					)}
				/>
			)
		// A yes/no that can also be left alone: true, false or unset. Unset is
		// picked as null, which the schema stores as absent.
		case 'optionalBoolean':
			if (!control) {
				console.error('Control is required')
				return null
			}
			return (
				<Controller
					name={field.name as Path<T>}
					control={control}
					render={({ field: cf }) => {
						const current = cf.value as boolean | null | undefined
						return (
							<>
								<SelectDropdown
									{...inputProps}
									name={cf.name}
									options={[
										{ value: 'same', label: 'Same as now' },
										{ value: 'yes', label: 'Yes' },
										{ value: 'no', label: 'No' },
									]}
									selectedValue={
										current === true ? 'yes' : current === false ? 'no' : 'same'
									}
									onSelect={(v) =>
										cf.onChange(v === 'yes' ? true : v === 'no' ? false : null)
									}
									onBlur={cf.onBlur}
								/>
								<InputErrorMessage errorMessage={errorMessage as string} />
							</>
						)
					}}
				/>
			)
		case 'textarea':
			return (
				<>
					<TextareaInput
						{...field.textAreaAttrs}
						{...inputProps}
						{...dynamicInputProps}
					/>
					<InputErrorMessage errorMessage={errorMessage as string} />
				</>
			)
		case 'password':
		case 'email':
		case 'number':
		case 'text':
		default:
			return (
				<>
					<TextInput
						type={field.type}
						placeholder={field.placeholder}
						required={field.required}
						inputWidth={field.inputWidth}
						{...field.inputAttrs}
						{...inputProps}
						{...dynamicInputProps}
					/>
					<InputErrorMessage errorMessage={errorMessage as string} />
				</>
			)
	}
}
