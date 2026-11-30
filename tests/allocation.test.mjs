import test from 'node:test'
import assert from 'node:assert/strict'
import { allocate, combine, seatPoints, sum } from '../src/allocation.ts'
import { baseline, referenceSeats, residualVotes, validVotes } from '../src/data.ts'

const parties = [50, 30, 20].map((votes, index) => ({ id: String(index), name: String(index), votes, actual: index, block: 'Otros', color: '#000' }))
const seatsOf = (parties, seats, threshold, method, residual) => allocate(parties, seats, threshold, method, residual).map(party => party.seats)

test('allocates each method and resolves exact ties by votes then input order', () => {
  const example = parties.map((party, index) => ({ ...party, votes: [60, 25, 15][index] }))

  assert.deepEqual(seatsOf(example, 4, 0, 'dhondt'), [3, 1, 0])
  assert.deepEqual(seatsOf(example, 4, 0, 'sainte-lague'), [2, 1, 1])
  assert.deepEqual(seatsOf(example, 4, 0, 'hare'), [2, 1, 1])
  const tied = parties.map(party => ({ ...party, votes: 100 }))
  for (const method of ['dhondt', 'sainte-lague', 'hare']) assert.deepEqual(seatsOf(tied, 2, 0, method), [1, 1, 0])
})

test('includes parties at the exact threshold and counts residual ballots only in eligibility', () => {
  assert.deepEqual(seatsOf(parties, 4, 25, 'hare', 20), [3, 1, 0])
  assert.deepEqual(seatsOf(parties, 4, 25.01, 'hare', 20), [4, 0, 0])
  assert.deepEqual(seatsOf(parties, 4, 100, 'dhondt'), [0, 0, 0])
  assert.deepEqual(seatsOf(parties.map(party => ({ ...party, votes: 0 })), 4, 0, 'hare'), [0, 0, 0])
})

test('preserves total votes and reference seats through coalitions and prevents overlap', () => {
  const coalition = { id: 'joint', name: 'Coalición', members: ['0', '1'] }
  const combined = combine([{ ...parties[0], block: 'Derecha' }, ...parties.slice(1)], [coalition])
  assert.equal(sum(combined, party => party.votes), 100)
  assert.equal(sum(combined, party => party.actual), 3)
  assert.equal(combined.find(party => party.id === 'joint').block, 'Mixto')
  assert.throws(() => combine(parties, [coalition, { ...coalition, id: 'other', members: ['1', '2'] }]))
})

test('reconciles the imported reference and keeps all assigned-seat totals exact', () => {
  assert.equal(sum(baseline, party => party.actual), referenceSeats)
  assert.equal(sum(baseline, party => party.votes) + residualVotes, validVotes)
  assert.equal(residualVotes, 462178)
  for (const method of ['dhondt', 'sainte-lague', 'hare']) {
    for (const seats of [1, 2, 100, 350, 500]) {
      assert.equal(sum(seatsOf(baseline, seats, 3, method, residualVotes), count => count), seats)
      assert.equal(seatPoints(seats).length, seats)
    }
  }
})
