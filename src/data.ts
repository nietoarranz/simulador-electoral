export type Block = 'Izquierda' | 'Otros' | 'Derecha' | 'Mixto'
export interface Party {
  id: string
  name: string
  votes: number
  actual: number
  block: Block
  color: string
}
const votes: [string, number, number, string, string][] = [["PP",9203551,132,"D","#1976d2"],["PSOE",8168941,116,"I","#e53935"],["Vox",4555225,52,"D","#65a52b"],["Frente Amplio",1434767,10,"I","#a33d99"],["ERC",849520,11,"I","#e9b429"],["Adelante Andalucía",541427,4,"I","#238b65"],["EH Bildu",514281,7,"I","#83b745"],["SALF",462618,0,"D","#805548"],["Junts",428895,5,"O","#39a7ad"],["Compromís",395727,3,"I","#ee892d"],["BNG",287072,3,"I","#75b9dd"],["PNV",257067,3,"O","#34835b"],["CC",129066,2,"O","#d5b63e"],["UPN y PP",118540,2,"D","#144a88"],["Podemos",91891,0,"I","#753497"],["Frente Obrero",89676,0,"O","#a52b35"],["PACMA",83764,0,"O","#6cae90"],["Nueva Canarias",77357,0,"I","#419c80"],["Alhora",54128,0,"O","#aa8899"],["D21",53262,0,"O","#888888"],["PCTE",31586,0,"O","#b34b4b"]]
const blocks: Record<string, Block> = { I: 'Izquierda', O: 'Otros', D: 'Derecha' }
export const baseline: Party[] = votes.map(([name, count, actual, block, color], index) => ({
  id: `party-${index}`, name, votes: count, actual, block: blocks[block]!, color,
}))
export const referenceSeats = 350
export const validVotes = 28_290_539
export const residualVotes = validVotes - baseline.reduce((sum, party) => sum + party.votes, 0)
export const sourceUrl = 'https://resultados-elecciones.rtve.es/generales/2026/congreso'
