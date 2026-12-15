import { computed, onMounted, onUnmounted, ref } from 'vue'
import { PROFILE } from '@/data/portfolio'

export type PresencePhase = 'work' | 'university' | 'late'

const LABELS: Record<PresencePhase, string> = {
  work: 'Sideline Technologies, daytime engineering',
  university: 'Air University, evening BS CS',
  late: 'Off-hours',
}

const displayTime = new Intl.DateTimeFormat('en-US', { timeZone: PROFILE.timeZone, hour: 'numeric', minute: '2-digit', second: '2-digit', hour12: true })
const localHours = new Intl.DateTimeFormat('en-GB', { timeZone: PROFILE.timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })

export const phaseForHour = (hour: number): PresencePhase => (hour >= 9 && hour < 18 ? 'work' : hour >= 18 && hour < 22 ? 'university' : 'late')

export function useLivePresence() {
  const now = ref(new Date())
  const time = computed(() => displayTime.format(now.value))
  const hours = computed(() => {
    const [h, m] = localHours.format(now.value).split(':').map(Number)
    return h + m / 60
  })
  const phase = computed(() => phaseForHour(Math.floor(hours.value)))
  const label = computed(() => LABELS[phase.value])
  /** 0 at PKT noon, 1 at PKT midnight */
  const warmthBias = computed(() => 0.5 - 0.5 * Math.cos(((hours.value - 12) / 24) * Math.PI * 2))

  let clock = 0
  onMounted(() => {
    now.value = new Date()
    clock = window.setInterval(() => (now.value = new Date()), 1000)
  })
  onUnmounted(() => window.clearInterval(clock))

  return { time, phase, label, warmthBias }
}
