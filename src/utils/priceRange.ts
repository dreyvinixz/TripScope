export interface PriceRange {
  minimumCents: number | null
  maximumCents: number | null
}

export function parsePriceRange(minimum: string, maximum: string): PriceRange {
  const parseLimit = (value: string, label: string): number | null => {
    const raw = value.trim().replace(/\s/g, '')
    if (!raw) return null
    const normalized = raw.includes(',') ? raw.replaceAll('.', '').replace(',', '.') : raw
    if (!/^\d+(?:\.\d{1,2})?$/.test(normalized)) throw new Error(`Informe um ${label} válido, com até duas casas decimais.`)
    const cents = Math.round(Number(normalized) * 100)
    if (!Number.isSafeInteger(cents)) throw new Error(`Informe um ${label} válido.`)
    return cents
  }

  const minimumCents = parseLimit(minimum, 'preço mínimo')
  const maximumCents = parseLimit(maximum, 'preço máximo')
  if (minimumCents !== null && maximumCents !== null && minimumCents > maximumCents) {
    throw new Error('O preço mínimo não pode ser maior que o preço máximo.')
  }
  return { minimumCents, maximumCents }
}

export function isPriceInRange(priceCents: number, range: PriceRange): boolean {
  return (range.minimumCents === null || priceCents >= range.minimumCents) &&
    (range.maximumCents === null || priceCents <= range.maximumCents)
}
