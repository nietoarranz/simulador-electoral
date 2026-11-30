<script setup lang="ts">
import { computed, ref } from 'vue'
import Button from 'primevue/button'
import { baseline, referenceSeats, residualVotes, sourceUrl, type Block } from './data'
import { allocate, combine, seatPoints, sum, type Coalition, type Method } from './allocation'

const methods: { id: Method; name: string }[] = [
  { id: 'dhondt', name: 'D’Hondt' },
  { id: 'sainte-lague', name: 'Sainte-Laguë' },
  { id: 'hare', name: 'Cuota Hare' },
]
const blockOrder: Block[] = ['Izquierda', 'Otros', 'Mixto', 'Derecha']
const blockColors: Record<Block, string> = { Izquierda: '#d84659', Otros: '#7c879d', Mixto: '#915baf', Derecha: '#3274c8' }
const fmt = (number: number) => number.toLocaleString('es-ES', { maximumFractionDigits: 2 })
const method = ref<Method>('dhondt')
const seats = ref(350)
const threshold = ref(0)
const parties = ref(baseline.map(party => ({ ...party })))
const coalitions = ref<Coalition[]>([])
const coalitionMembers = ref<string[]>([])
const coalitionName = ref('')
const pact = ref<string[]>([])
const selected = ref('')
const hovered = ref('')
const focused = ref('')
const chartMode = ref<'simulation' | 'reference'>('simulation')
const showVotes = ref(false)
let nextCoalition = 0

const totalVotes = computed(() => sum(parties.value, party => party.votes) + residualVotes)
const candidates = computed(() => combine(parties.value, coalitions.value))
const results = computed(() => allocate(candidates.value, seats.value, threshold.value, method.value, residualVotes)
  .sort((a, b) => b.seats - a.seats || b.votes - a.votes))
const assigned = computed(() => sum(results.value, party => party.seats))
const actualTotal = computed(() => sum(parties.value, party => party.actual))
const majority = computed(() => Math.floor(seats.value / 2) + 1)
const chartMajority = computed(() => chartMode.value === 'reference' ? Math.floor(referenceSeats / 2) + 1 : majority.value)
const chartSize = computed(() => chartMode.value === 'reference' ? referenceSeats : seats.value)
const chartParties = computed(() => results.value.map(party => ({
  ...party, count: chartMode.value === 'reference' ? party.actual : party.seats,
})).filter(party => party.count > 0).sort((a, b) => b.count - a.count))
const chartAssigned = computed(() => sum(chartParties.value, party => party.count))
function seatSector(start: number, end: number) {
  const point = (radius: number, angle: number) =>
    `${220 + radius * Math.cos(angle)} ${212 - radius * Math.sin(angle)}`
  return `M ${point(204, start)} A 204 204 0 0 1 ${point(204, end)}
    L ${point(74, end)} A 74 74 0 0 0 ${point(74, start)} Z`
}
const chartPoints = computed(() => {
  const points = seatPoints(Math.max(chartSize.value, chartAssigned.value))
  let offset = 0
  const chunks = [...chartParties.value].sort((a, b) => blockOrder.indexOf(a.block) - blockOrder.indexOf(b.block))
    .map(party => {
      const start = offset === 0 ? Math.PI : (points[offset - 1]!.angle + points[offset]!.angle) / 2
      const coordinates = points.slice(offset, offset + party.count)
      offset += party.count
      const end = offset === points.length ? 0 : (points[offset - 1]!.angle + points[offset]!.angle) / 2
      return { ...party, coordinates, hitArea: seatSector(start, end) }
    })
  return { chunks, empty: points.slice(offset) }
})
const dotRadius = computed(() => Math.min(5.7, 4.6 * Math.sqrt(350 / Math.max(chartSize.value, chartAssigned.value))))
const blocks = computed(() => blockOrder.map(name => ({
  name, color: blockColors[name],
  count: sum(chartParties.value.filter(party => party.block === name), party => party.count),
})).filter(block => block.count || block.name !== 'Mixto'))
const active = computed(() => hovered.value || focused.value || selected.value)
const chartTip = computed(() => {
  const item = chartParties.value.find(party => party.id === active.value)
  if (item) return { name: item.name, count: item.count, color: item.color }
  return blocks.value.find(block => 'block-' + block.name === active.value)
})
const pactSeats = computed(() => sum(results.value.filter(party => pact.value.includes(party.id)), party => party.seats))
const available = computed(() => parties.value.filter(party => !coalitions.value.some(coalition => coalition.members.includes(party.id))))
const difference = (seats: number) => seats > 0 ? '+' + seats : seats < 0 ? '−' + Math.abs(seats) : '0'
const isHighlighted = (id: string, block: Block) => !active.value || active.value === id || active.value === 'block-' + block
const select = (id: string) => { selected.value = selected.value === id ? '' : id }
function interact(id: string) {
  return {
    onMouseenter: () => { hovered.value = id },
    onMouseleave: () => { if (hovered.value === id) hovered.value = '' },
    onFocus: () => { focused.value = id },
    onBlur: () => { if (focused.value === id) focused.value = '' },
  }
}
function changeChart(mode: 'simulation' | 'reference') {
  chartMode.value = mode
  selected.value = hovered.value = focused.value = ''
}
function togglePact(id: string) {
  pact.value = pact.value.includes(id) ? pact.value.filter(item => item !== id) : [...pact.value, id]
}
function numeric(event: Event, min: number, max: number, digits = 0) {
  const input = event.target as HTMLInputElement
  const multiplier = 10 ** digits
  const value = Math.min(max, Math.max(min, Math.round((input.valueAsNumber || 0) * multiplier) / multiplier))
  input.value = String(value)
  return value
}
function addCoalition() {
  if (coalitionMembers.value.length < 2) return
  const members = [...coalitionMembers.value]
  const name = coalitionName.value.trim() || available.value.filter(party => members.includes(party.id)).map(party => party.name).join(' + ')
  const id = 'coalition-' + nextCoalition++
  coalitions.value.push({ id, members, name })
  if (members.every(member => pact.value.includes(member))) pact.value.push(id)
  pact.value = pact.value.filter(member => !members.includes(member))
  coalitionMembers.value = []
  coalitionName.value = ''
  changeChart(chartMode.value)
}
function removeCoalition(id: string) {
  const coalition = coalitions.value.find(item => item.id === id)
  if (coalition && pact.value.includes(id)) pact.value.push(...coalition.members)
  pact.value = pact.value.filter(member => member !== id)
  coalitions.value = coalitions.value.filter(item => item.id !== id)
  changeChart(chartMode.value)
}
function reset() {
  method.value = 'dhondt'
  seats.value = 350
  threshold.value = 0
  parties.value = baseline.map(party => ({ ...party }))
  coalitions.value = []
  coalitionMembers.value = []
  coalitionName.value = ''
  pact.value = []
  showVotes.value = false
  changeChart('simulation')
}
</script>

<template>
  <header class="top">
    <div class="shell top-inner">
      <div class="brand"><span class="brand-mark" aria-hidden="true">◒</span> Laboratorio electoral</div>
      <span class="edition">CONGRESO DE LOS DIPUTADOS</span>
    </div>
  </header>
  <main class="shell">
    <div class="intro">
      <div><p class="eyebrow">ESPAÑA · GENERALES 29N 2026</p><h1>Simulador electoral</h1>
        <p class="lede">Explora cómo cambiaría el Congreso con una circunscripción única.</p></div>
      <Button class="button secondary" label="Restablecer simulación" @click="reset" />
    </div>

    <aside class="notice">
      <span aria-hidden="true">ⓘ</span>
      <div><strong>Datos provisionales del 29N</strong>
        <p>Las {{ baseline.length }} candidaturas coinciden con el escrutinio provisional publicado por RTVE. El total de referencia es de {{ actualTotal }} escaños.
          <a :href="sourceUrl" target="_blank" rel="noopener">Consultar fuente</a></p>
        <p v-if="actualTotal !== referenceSeats" class="warning" role="alert">Total de referencia incoherente: {{ actualTotal }} de {{ referenceSeats }} escaños esperados.</p>
      </div>
    </aside>

    <div class="workspace">
      <div class="rail">
        <section class="panel settings" aria-labelledby="settings-title">
          <h2 id="settings-title">Reglas del reparto</h2>
          <fieldset><legend>Método de reparto</legend>
            <label v-for="item in methods" :key="item.id" class="method" :class="{ checked: method === item.id }">
              <input v-model="method" type="radio" name="method" :value="item.id">{{ item.name }}
            </label>
          </fieldset>
          <div class="rule">
            <div class="between"><label for="seats">Escaños</label><input id="seats" class="number" type="number" min="1" max="500" :value="seats" @change="seats = numeric($event, 1, 500)"></div>
            <input v-model.number="seats" aria-label="Ajustar escaños" type="range" min="1" max="500">
            <div class="between scale"><span>1</span><span>500</span></div>
          </div>
          <div class="rule">
            <div class="between"><label for="threshold">Barrera electoral (%)</label><input id="threshold" class="number" type="number" min="0" max="100" step="0.01" :value="threshold" @change="threshold = numeric($event, 0, 100, 2)"></div>
            <input :value="Math.min(threshold, 10)" aria-label="Ajustar barrera electoral de 0 a 10 por ciento" type="range" min="0" max="10" step="0.1" @input="threshold = Number(($event.target as HTMLInputElement).value)">
            <div class="between scale"><span>0 %</span><span>10 %</span></div>
          </div>
          <details class="notes"><summary>Criterios del cálculo</summary>
            <p>La barrera se calcula sobre los votos editables más {{ fmt(residualVotes) }} votos residuales fijos, que incluyen votos en blanco y candidaturas omitidas y quedan fuera del reparto. El texto anterior citaba 419.131, una cifra que no cuadraba con el total de votos válidos.</p>
            <p>Hare usa los votos de las candidaturas que superan la barrera. En un empate se prioriza el mayor número de votos y después el orden de entrada.</p>
          </details>
        </section>

        <section class="panel coalitions">
          <h2>Coaliciones electorales</h2>
          <p class="muted">Suma los votos de varias candidaturas antes del reparto.</p>
          <div v-for="coalition in coalitions" :key="coalition.id" class="coalition">
            <div><strong>{{ coalition.name }}</strong><small>{{ parties.filter(party => coalition.members.includes(party.id)).map(party => party.name).join(' · ') }}</small></div>
            <Button class="button secondary small" label="Disolver" @click="removeCoalition(coalition.id)" />
          </div>
          <details class="notes"><summary>Crear una coalición</summary>
            <form @submit.prevent="addCoalition">
              <label for="coalition-name">Nombre (opcional)</label>
              <input id="coalition-name" v-model="coalitionName" class="text-input" maxlength="60">
              <div class="checks">
                <label v-for="party in available" :key="party.id"><input v-model="coalitionMembers" type="checkbox" :value="party.id">{{ party.name }}</label>
              </div>
              <Button class="button primary" label="Unir candidaturas" type="submit" :disabled="coalitionMembers.length < 2" />
            </form>
          </details>
        </section>
      </div>

      <div class="main-column">
        <section class="panel chamber">
          <div class="between chamber-head">
            <div><h2>Hemiciclo</h2><p class="muted">{{ chartMode === 'simulation' ? 'Circunscripción única nacional' : 'Escrutinio provisional del 29N' }}</p></div>
            <div class="toggle" role="group" aria-label="Vista del hemiciclo">
              <Button label="Simulación" :aria-pressed="chartMode === 'simulation'" @click="changeChart('simulation')" />
              <Button label="Referencia" :aria-pressed="chartMode === 'reference'" @click="changeChart('reference')" />
            </div>
          </div>
          <div class="chart">
            <div class="tooltip" v-if="chartTip" role="status"><i :style="{ background: chartTip.color }"></i><strong>{{ chartTip.name }}</strong><span>{{ chartTip.count }} escaños · {{ fmt(chartTip.count / chartSize * 100) }} %</span></div>
            <svg viewBox="0 0 440 223" role="group" aria-label="Hemiciclo por candidatura. Pulsa Intro para fijar un resaltado.">
              <circle v-for="(point, index) in chartPoints.empty" :key="index" :cx="point.x" :cy="point.y" :r="dotRadius" fill="#dbe2ec" />
              <g v-for="party in chartPoints.chunks" :key="party.id" tabindex="0" role="button" :aria-label="party.name + ', ' + party.count + ' escaños'" :aria-pressed="selected === party.id"
                v-bind="interact(party.id)" @click="select(party.id)" @keydown.enter.prevent="select(party.id)" @keydown.space.prevent="select(party.id)"
                :class="{ dim: !isHighlighted(party.id, party.block) }">
                <path :d="party.hitArea" fill="transparent" />
                <circle v-for="(point, index) in party.coordinates" :key="index" :cx="point.x" :cy="point.y" :r="dotRadius" :fill="party.color" />
              </g>
              <text x="220" y="181" class="svg-total">{{ chartAssigned }}</text>
              <text x="220" y="201" class="svg-label">ESCAÑOS ASIGNADOS</text>
            </svg>
            <div class="majority">Mayoría absoluta <strong>{{ chartMajority }}</strong></div>
          </div>
          <p v-if="chartMode === 'simulation' && assigned < seats" class="warning" role="status">{{ seats - assigned }} escaños sin asignar. Ninguna candidatura con votos alcanza la barrera.</p>
          <div class="legend" aria-label="Resaltar candidaturas">
            <button v-for="party in chartParties" :key="party.id" v-bind="interact(party.id)" :aria-pressed="selected === party.id"
              :class="{ dim: !isHighlighted(party.id, party.block) }" @click="select(party.id)">
              <i :style="{ background: party.color }"></i>{{ party.name }} <b>{{ party.count }}</b>
            </button>
          </div>
          <div class="block-section">
            <h3>Escaños por bloque</h3>
            <div class="block-bar" aria-label="Distribución por bloques">
              <button v-for="block in blocks.filter(item => item.count)" :key="block.name" v-bind="interact('block-' + block.name)"
                :style="{ width: block.count / Math.max(chartSize, chartAssigned) * 100 + '%', background: block.color }"
                :aria-label="block.name + ', ' + block.count + ' escaños'" :aria-pressed="selected === 'block-' + block.name"
                @click="select('block-' + block.name)"></button>
              <span class="marker" :style="{ left: chartMajority / Math.max(chartSize, chartAssigned) * 100 + '%' }" aria-hidden="true"></span>
            </div>
            <div class="block-labels">
              <button v-for="block in blocks" :key="block.name" v-bind="interact('block-' + block.name)"
                :aria-pressed="selected === 'block-' + block.name" @click="select('block-' + block.name)">
                <i :style="{ background: block.color }"></i>{{ block.name }} <b>{{ block.count }}</b>
              </button>
            </div>
          </div>
        </section>

        <section class="panel">
          <div class="between pact-head"><div><h2>Pacto de investidura</h2><p class="muted">Elige quién votaría a favor en la primera votación.</p></div>
            <Button class="button secondary small" label="Limpiar" :disabled="!pact.length" @click="pact = []" />
          </div>
          <div class="pact-result" aria-live="polite">
            <div><strong>{{ pactSeats }}</strong><span> / {{ majority }} para la mayoría absoluta</span></div>
            <span :class="{ success: pactSeats >= majority }">{{ pactSeats >= majority ? 'Mayoría alcanzada' : 'Faltan ' + (majority - pactSeats) + ' escaños' }}</span>
          </div>
          <progress :value="pactSeats" :max="seats" aria-label="Escaños a favor"></progress>
          <div class="legend pact-options">
            <button v-for="party in results.filter(item => item.seats || pact.includes(item.id))" :key="party.id"
              :aria-pressed="pact.includes(party.id)" @click="togglePact(party.id)">
              <i :style="{ background: party.color }"></i>{{ party.name }} <b>{{ party.seats }}</b>
            </button>
          </div>
        </section>
      </div>
    </div>

    <section class="panel results">
      <div class="between result-head">
        <div><h2>Resultados por candidatura</h2><p class="muted">Comparación con el reparto provisional del 29N.</p></div>
        <Button class="button secondary" :label="showVotes ? 'Cerrar edición' : 'Editar votos'" :aria-expanded="showVotes" @click="showVotes = !showVotes" />
      </div>
      <div v-if="showVotes" class="vote-editor">
        <label v-for="party in parties" :key="party.id"><span><i :style="{ background: party.color }"></i>{{ party.name }}</span>
          <input class="number" type="number" min="0" max="1000000000" :value="party.votes" @change="party.votes = numeric($event, 0, 1000000000)">
        </label>
      </div>
      <div class="table-scroll" tabindex="0" role="region" aria-label="Comparación de escaños por candidatura">
        <table>
          <thead><tr><th scope="col">Candidatura</th><th scope="col">Votos</th><th scope="col">% válido</th><th scope="col">Referencia</th><th scope="col">Simulación</th><th scope="col">Diferencia</th></tr></thead>
          <tbody>
            <tr v-for="party in results" :key="party.id" :class="{ rowActive: active && isHighlighted(party.id, party.block) }">
              <th scope="row"><button v-bind="interact(party.id)" :aria-pressed="selected === party.id" @click="select(party.id)"><i :style="{ background: party.color }"></i>{{ party.name }}</button></th>
              <td>{{ fmt(party.votes) }}</td><td>{{ fmt(party.votes / totalVotes * 100) }} %</td><td>{{ party.actual }}</td><td><b>{{ party.seats }}</b></td>
              <td :class="{ positive: party.seats > party.actual, negative: party.seats < party.actual }">{{ difference(party.seats - party.actual) }}</td>
            </tr>
          </tbody>
          <tfoot><tr><th scope="row">Total de candidaturas</th><td>{{ fmt(totalVotes - residualVotes) }}</td><td>{{ fmt((totalVotes - residualVotes) / totalVotes * 100) }} %</td><td>{{ actualTotal }}</td><td>{{ assigned }}</td><td>{{ difference(assigned - actualTotal) }}</td></tr></tfoot>
        </table>
      </div>
      <p class="fine">La referencia conserva los escaños del escrutinio provisional. Para una coalición, se muestran sumados los escaños de sus integrantes. La clasificación por bloques sigue el análisis anterior y las coaliciones que cruzan bloques se agrupan como Mixto. El conjunto es parcial y el escrutinio definitivo queda sin verificar.</p>
    </section>
  </main>
</template>
