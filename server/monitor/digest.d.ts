export function validateMonitorConfig(raw: unknown): {
  origin: string
  destination: string
  startDate: string
  endDate: string
  maxPriceCents: number | null
}
