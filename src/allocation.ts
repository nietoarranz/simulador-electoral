import type { Block, Party } from './data'

export type Method = 'dhondt' | 'sainte-lague' | 'hare'
export interface Coalition { id: string; name: string; members: string[] }
export interface Result extends Party { seats: number }
export const sum = <T>(items: T[], value: (item: T) => number) =>
  items.reduce((total, item) => total + value(item), 0)

export function combine(parties: Party[], coalitions: Coalition[]): Party[] {
  const consumed = new Set<string>()
  const combined = coalitions.map(coalition => {
    const members = parties.filter(party => coalition.members.includes(party.id))
    if (members.length < 2 || members.some(party => consumed.has(party.id))) {
      throw new Error('Cada coalición requiere al menos dos candidaturas distintas y sin solapamientos.')
    }
    members.forEach(party => consumed.add(party.id))
    const first = members[0]!
    const block: Block = members.every(party => party.block === first.block) ? first.block : 'Mixto'
    return {
      id: coalition.id, name: coalition.name, block, color: block === 'Mixto' ? '#915baf' : first.color,
      votes: sum(members, party => party.votes), actual: sum(members, party => party.actual),
    }
  })
  return [...parties.filter(party => !consumed.has(party.id)), ...combined]
}

export function allocate(parties: Party[], seats: number, threshold: number, method: Method, residual = 0): Result[] {
  const results = parties.map(party => ({ ...party, seats: 0 }))
  const total = BigInt(sum(parties, party => party.votes) + residual)
  const thresholdUnits = BigInt(Math.round(threshold * 100))
  const eligible = results.filter(party => party.votes > 0 && BigInt(party.votes) * 10_000n >= total * thresholdUnits)
  if (eligible.length === 0 || seats < 1) return results

  // Stable ties favor the candidature with more votes, then the input order.
  const ordered = [...eligible].sort((a, b) => b.votes - a.votes)
  if (method === 'hare') {
    const valid = BigInt(sum(ordered, party => party.votes))
    const remainders = ordered.map(party => {
      const numerator = BigInt(party.votes) * BigInt(seats)
      party.seats = Number(numerator / valid)
      return { party, remainder: numerator % valid }
    })
    remainders.sort((a, b) => a.remainder > b.remainder ? -1 : a.remainder < b.remainder ? 1 : 0)
    const missing = seats - sum(ordered, party => party.seats)
    remainders.slice(0, missing).forEach(({ party }) => party.seats++)
    return results
  }

  const multiplier = method === 'sainte-lague' ? 2 : 1
  const divisor = (party: Result) => BigInt(party.seats * multiplier + 1)
  for (let index = 0; index < seats; index++) {
    const winner = ordered.reduce((best, candidate) =>
      BigInt(candidate.votes) * divisor(best) > BigInt(best.votes) * divisor(candidate) ? candidate : best,
    )
    winner.seats++
  }
  return results
}

export function seatPoints(seats: number) {
  const rings = Math.min(seats, Math.max(3, Math.round(Math.sqrt(seats) / 2.2)))
  const radii = Array.from({ length: rings }, (_, index) => 83 + 112 * index / Math.max(1, rings - 1))
  const weight = sum(radii, radius => radius)
  const counts = radii.map(radius => Math.floor(radius * seats / weight))
  const missing = seats - sum(counts, count => count)
  for (let index = 1; index <= missing; index++) counts[rings - index]!++
  return radii.flatMap((radius, ring) => Array.from({ length: counts[ring]! }, (_, index) => {
    const angle = Math.PI * (1 - (index + 0.5) / counts[ring]!)
    return { x: 220 + radius * Math.cos(angle), y: 212 - radius * Math.sin(angle), angle }
  })).sort((a, b) => b.angle - a.angle)
}
