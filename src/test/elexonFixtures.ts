// Elexon FUELINST and NESO embedded solar/wind payloads for the GB estimate tests.

export const SNAPSHOT_FUELS: Record<string, number> = {
  CCGT: 10000,
  NUCLEAR: 4000,
  WIND: 6000,
  BIOMASS: 2000,
  INTFR: 1000,
  INTNED: 1000,
  // Exporting to Norway and pumping water uphill: both negative.
  INTNSL: -1000,
  PS: -500,
};

/**
 * Expected for SNAPSHOT_FUELS plus 1,000 MW embedded wind and no solar:
 * grams = 10000x394 + 2000x120 + 1000x53 + 1000x474 = 4,707,000
 * demand = (10000 + 4000 + 6000 + 2000) + 2000 imports + 1000 embedded - 1000 exports = 24,000
 * intensity = 196.125, so 196 gCO2/kWh.
 */
export const SNAPSHOT_EXPECTED_INTENSITY = 196;

export const SETTLEMENT_DATE = '2026-12-20';
export const SETTLEMENT_PERIOD = 25;

export function fuelinstPayload(
  startTime: string,
  fuels: Record<string, number> = SNAPSHOT_FUELS,
  { settlementDate = SETTLEMENT_DATE, settlementPeriod = SETTLEMENT_PERIOD } = {},
) {
  const publishTime = new Date(Date.parse(startTime) + 5 * 60_000).toISOString();
  return {
    data: Object.entries(fuels).map(([fuelType, generation]) => ({
      dataset: 'FUELINST',
      publishTime,
      startTime,
      settlementDate,
      settlementPeriod,
      fuelType,
      generation,
    })),
  };
}

export function embeddedPayload(
  solarMW: number | null,
  windMW: number | null,
  { settlementDate = SETTLEMENT_DATE, settlementPeriod = SETTLEMENT_PERIOD } = {},
) {
  return {
    success: true,
    result: {
      records: [
        {
          _id: 1,
          SETTLEMENT_DATE: settlementDate + 'T00:00:00',
          SETTLEMENT_PERIOD: settlementPeriod,
          EMBEDDED_SOLAR_FORECAST: solarMW,
          EMBEDDED_WIND_FORECAST: windMW,
        },
      ],
    },
  };
}
