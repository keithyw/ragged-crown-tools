import { CrudLayout } from '@/components'

const SkillLayout = ({ children }: Readonly<{ children: React.ReactNode }>) => {
	return <CrudLayout title='Skill Dashboard'>{children}</CrudLayout>
}

export default SkillLayout
