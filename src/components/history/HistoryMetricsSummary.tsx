import { motion } from 'framer-motion';
import { Card } from '@/components/ui/card';
import { Zap, TrendingDown, TrendingUp, Minus } from 'lucide-react';
import { historyTrendCopy, type HistoryTrend } from '@/lib/historyTrend';
import { OctopusStaleNotice } from '@/components/OctopusStaleNotice';

interface HistoryMetricsSummaryProps {
  avgIntensity: number;
  timeRange: '24h' | '7d';
  isLinked: boolean;
  totalConsumption: number;
  totalCarbonMass: number;
  trend: HistoryTrend;
  startVal: number;
  endVal: number;
  latestConsumption: string | null | undefined;
}

const itemVariants = {
  hidden: { opacity: 0, y: 8 },
  show: {
    opacity: 1,
    y: 0,
    transition: { type: 'spring' as const, stiffness: 380, damping: 28 },
  },
};

export function HistoryMetricsSummary({
  avgIntensity,
  timeRange,
  isLinked,
  totalConsumption,
  totalCarbonMass,
  trend,
  startVal,
  endVal,
  latestConsumption,
}: HistoryMetricsSummaryProps) {
  return (
    <>
      {isLinked && <OctopusStaleNotice variant="history" latestConsumption={latestConsumption} />}
      <motion.div variants={itemVariants} className="grid grid-cols-2 gap-4">
        <motion.div
          className="h-full"
          whileHover={{ y: -3, scale: 1.01 }}
          transition={{ type: 'spring', stiffness: 450, damping: 22 }}
        >
          <Card className="sheet-surface p-4 border-primary/20 bg-primary/5 h-full min-h-[8.5rem]">
            <div className="text-muted-foreground text-xs uppercase font-bold tracking-wider">
              Average
            </div>
            <div className="text-2xl font-bold mt-1 leading-tight whitespace-nowrap">
              {avgIntensity}
            </div>
            <div className="text-xs text-muted-foreground whitespace-nowrap">gCO₂/kWh</div>
            <div className="text-xs text-muted-foreground mt-1">
              {timeRange === '7d' ? '7 days' : '24h'}
            </div>
          </Card>
        </motion.div>

        {isLinked && totalConsumption > 0 ? (
          <motion.div
            className="h-full"
            whileHover={{ y: -3, scale: 1.01 }}
            transition={{ type: 'spring', stiffness: 450, damping: 22 }}
          >
            <Card className="sheet-surface p-4 border-muted h-full min-h-[8.5rem]">
              <div className="text-muted-foreground text-xs uppercase font-bold tracking-wider">
                Footprint
              </div>
              <div className="flex items-center gap-2 mt-1">
                <Zap className="w-6 h-6 text-yellow-500" />
                <div className="flex flex-col">
                  <span className="text-xl font-bold">{(totalCarbonMass / 1000).toFixed(2)}kg</span>
                  <span className="text-xs text-muted-foreground">
                    {totalConsumption.toFixed(1)} kWh used
                  </span>
                </div>
              </div>
              <div className="text-xs text-muted-foreground mt-1">Total carbon footprint</div>
            </Card>
          </motion.div>
        ) : (
          <motion.div
            className="h-full"
            whileHover={{ y: -3, scale: 1.01 }}
            transition={{ type: 'spring', stiffness: 450, damping: 22 }}
          >
            <Card className="sheet-surface p-4 border-muted h-full min-h-[8.5rem]">
              <div className="text-muted-foreground text-xs uppercase font-bold tracking-wider">
                Trend
              </div>
              <div className="flex items-center gap-2 mt-1">
                {trend === 'improving' ? (
                  <TrendingDown className="w-6 h-6 text-green-500" aria-hidden="true" />
                ) : trend === 'worsening' ? (
                  <TrendingUp className="w-6 h-6 text-red-500" aria-hidden="true" />
                ) : (
                  <Minus className="w-6 h-6 text-muted-foreground" aria-hidden="true" />
                )}
                <span
                  data-testid="history-trend-value"
                  data-trend={trend}
                  className={`text-2xl font-bold leading-tight whitespace-nowrap ${
                    trend === 'improving'
                      ? 'text-green-600'
                      : trend === 'worsening'
                        ? 'text-red-600'
                        : 'text-foreground'
                  }`}
                >
                  {Math.abs(endVal - startVal)}
                </span>
              </div>
              <div className="text-xs text-muted-foreground whitespace-nowrap">gCO₂/kWh</div>
              <div className="text-xs text-muted-foreground mt-1">
                {historyTrendCopy(trend, timeRange)}
              </div>
            </Card>
          </motion.div>
        )}
      </motion.div>
    </>
  );
}
