import { ALL_PROJECTS, type UnifiedProject } from '@/data/portfolio'
import { host } from './chamberTransition'

type Row = [label: string, value: string]

export const total = String(ALL_PROJECTS.length).padStart(2, '0')

const scope = (p: UnifiedProject) => (p.kind === 'personal' ? 'Personal' : 'Client work at Sideline Technologies (PVT) LTD')

export const telemetryRows = (p: UnifiedProject): Row[] =>
  [['Index', `${p.number} / ${total}`], ['Year', p.year], ['Role', p.role], ['Scope', scope(p)], ['Live host', host(p)]]

export const specRows = (p: UnifiedProject): Row[] =>
  [['Role', p.role], ['Year', p.year], ['Scope', scope(p)], ['Stack', p.tech.join(', ')], ['Live host', host(p)]]

export function studyRows({ caseStudy: c }: UnifiedProject): [label: string, points: readonly string[]][] {
  return c ? [['Problem', [c.problem]], ['My part', [c.part]], ['Decisions', c.decisions], ['Result', [c.result]]] : []
}
