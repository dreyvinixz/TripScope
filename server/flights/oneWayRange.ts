/** Datas inclusivas de embarque, sem interpretar o fim como data de volta. */
export function oneWayDates(start: string, end: string, today: string): string[] {
  const parse = (value: string): number => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error('Data inválida.')
    const time = Date.parse(`${value}T00:00:00Z`)
    if (!Number.isFinite(time) || new Date(time).toISOString().slice(0, 10) !== value) throw new Error('Data inválida.')
    return time
  }
  const first = parse(start)
  const last = parse(end)
  const current = parse(today)
  if (first < current || last < first) throw new Error('Selecione um intervalo válido a partir de hoje.')
  const count = (last - first) / 86400000 + 1
  if (count > 31) throw new Error(`O intervalo selecionado tem ${count} dias. O máximo é 31 dias, incluindo o primeiro e o último dia.`)
  return Array.from({ length: count }, (_, index) => new Date(first + index * 86400000).toISOString().slice(0, 10))
}
