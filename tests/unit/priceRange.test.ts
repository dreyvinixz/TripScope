import { describe, expect, it } from 'vitest'
import { isPriceInRange, parsePriceRange } from '../../src/utils/priceRange'

describe('filtro de faixa de preços', () => {
  it('converte limites em reais para centavos e inclui os extremos', () => {
    const range = parsePriceRange('900,50', '1250,00')
    expect(range).toEqual({ minimumCents: 90050, maximumCents: 125000 })
    expect(isPriceInRange(90050, range)).toBe(true)
    expect(isPriceInRange(125000, range)).toBe(true)
  })

  it('aceita apenas o mínimo ou apenas o máximo', () => {
    expect(isPriceInRange(90000, parsePriceRange('900', ''))).toBe(true)
    expect(isPriceInRange(89999, parsePriceRange('900', ''))).toBe(false)
    expect(isPriceInRange(110000, parsePriceRange('', '1.100,00'))).toBe(true)
    expect(isPriceInRange(110001, parsePriceRange('', '1.100,00'))).toBe(false)
    expect(isPriceInRange(50000, parsePriceRange('', ''))).toBe(true)
  })

  it('rejeita limites invertidos e valores inválidos', () => {
    expect(() => parsePriceRange('1001', '1000')).toThrow('não pode ser maior')
    expect(() => parsePriceRange('-1', '1000')).toThrow('preço mínimo válido')
    expect(() => parsePriceRange('1,234', '1000')).toThrow('preço mínimo válido')
  })
})
