import { useMemo, useState } from "react"
import { Gesture, GestureDetector } from "react-native-gesture-handler"
import { useSharedValue } from "react-native-reanimated"
import {
  Canvas,
  Circle,
  Line,
  LinearGradient,
  Path,
  vec,
} from "react-native-skia"
import { StyleSheet, useUnistyles } from "react-native-unistyles"
import { scheduleOnRN } from "react-native-worklets"

import { Money } from "~/components/money"
import { Text } from "~/components/ui/text"
import { View } from "~/components/ui/view"
import type { BalanceTimelinePoint, StatsDateRange } from "~/types/stats"
import { buildLineChartPaths } from "~/utils/chart-path"
import { toMajorUnits } from "~/utils/money"
import { formatNumber } from "~/utils/number-format"
import {
  formatDayOfMonth,
  formatMonthKey,
  formatShortMonthDay,
  formatShortMonthName,
} from "~/utils/time-utils"

const CHART_HEIGHT = 200
const LABEL_HEIGHT = 20
const PLOT_HEIGHT = CHART_HEIGHT - LABEL_HEIGHT
const PLOT_PAD = 8
const Y_TICKS = 4
const MAX_X_LABELS = 6

interface NetWorthChartProps {
  timeline: BalanceTimelinePoint[]
  currency: string
  interval: StatsDateRange["interval"]
}

/** Keep the last point of each calendar month when the range spans months */
function bucketTimeline(
  timeline: BalanceTimelinePoint[],
  interval: StatsDateRange["interval"],
) {
  if (interval === "day" || interval === "week") return timeline
  const byMonth = new Map<string, BalanceTimelinePoint>()
  for (const point of timeline) {
    byMonth.set(formatMonthKey(point.date), point)
  }
  return [...byMonth.values()]
}

export function NetWorthChart({
  timeline,
  currency,
  interval,
}: NetWorthChartProps) {
  const points = bucketTimeline(timeline, interval)
  if (points.length < 2) return null

  return <Chart points={points} currency={currency} interval={interval} />
}

// Separate from the guard above: an early return in this body would make React
// Compiler rebuild the paths on every scrubbed point.
function Chart({
  points,
  currency,
  interval,
}: Omit<NetWorthChartProps, "timeline"> & { points: BalanceTimelinePoint[] }) {
  const { theme } = useUnistyles()
  const [width, setWidth] = useState(0)
  const [activeIndex, setActiveIndex] = useState<number | null>(null)
  // The selected point as the UI thread knows it, so JS hears only of changes.
  const scrubbed = useSharedValue<number | null>(null)

  const { linePath, areaPath, min, span, xAt, yAt } = useMemo(
    () =>
      buildLineChartPaths(
        points.map((p) => p.balance),
        width,
        PLOT_HEIGHT,
        PLOT_PAD,
      ),
    [points, width],
  )

  const gridValues = Array.from({ length: Y_TICKS }, (_, i) =>
    Math.round(min + (span * i) / (Y_TICKS - 1)),
  )
  const labelCount = Math.min(MAX_X_LABELS, points.length)
  const labelIndexes = Array.from({ length: labelCount }, (_, i) =>
    Math.round((i / Math.max(labelCount - 1, 1)) * (points.length - 1)),
  )

  const lastIndex = points.length - 1
  const select = (index: number | null) => {
    "worklet"
    if (scrubbed.get() === index) return
    scrubbed.set(index)
    scheduleOnRN(setActiveIndex, index)
  }
  const scrub = (x: number) => {
    "worklet"
    if (width === 0) return
    const ratio = Math.min(Math.max(x / width, 0), 1)
    select(Math.round(ratio * lastIndex))
  }

  const gesture = Gesture.Pan()
    .activeOffsetX([-8, 8])
    .onStart((e) => scrub(e.x))
    .onUpdate((e) => scrub(e.x))
    .onFinalize(() => select(null))

  const active = activeIndex === null ? null : points[activeIndex]
  const activeX = activeIndex === null ? 0 : xAt(activeIndex)
  const tooltipLeft = Math.min(
    Math.max(activeX - 45, 0),
    Math.max(width - 90, 0),
  )

  return (
    <View style={styles.card}>
      <GestureDetector gesture={gesture}>
        <View
          style={styles.chartArea}
          onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        >
          {width > 0 ? (
            <Canvas style={styles.canvas}>
              {gridValues.map((v, i) => (
                <Line
                  // A flat timeline repeats the same value, so key by position.
                  // biome-ignore lint/suspicious/noArrayIndexKey: grid lines have no identity beyond position
                  key={`${i}-${v}`}
                  p1={vec(0, yAt(v))}
                  p2={vec(width, yAt(v))}
                  color={`${theme.colors.semantic.semi}30`}
                  strokeWidth={1}
                />
              ))}
              <Path path={areaPath} style="fill">
                <LinearGradient
                  start={vec(0, 0)}
                  end={vec(0, PLOT_HEIGHT)}
                  colors={[
                    `${theme.colors.primary}40`,
                    `${theme.colors.primary}00`,
                  ]}
                />
              </Path>
              <Path
                path={linePath}
                style="stroke"
                strokeWidth={2.5}
                strokeJoin="round"
                strokeCap="round"
                color={theme.colors.primary}
              />
              {active ? (
                <>
                  <Line
                    p1={vec(activeX, 0)}
                    p2={vec(activeX, PLOT_HEIGHT)}
                    color="rgba(150,150,150,0.5)"
                    strokeWidth={1}
                  />
                  <Circle
                    cx={activeX}
                    cy={yAt(active.balance)}
                    r={5}
                    color={theme.colors.primary}
                  />
                </>
              ) : null}
            </Canvas>
          ) : null}

          <View style={styles.yLabels} pointerEvents="none">
            {[...gridValues].reverse().map((v) => {
              const n = toMajorUnits(v, currency)
              const big = Math.abs(n) >= 1000
              return (
                <Text key={v} style={styles.axisLabel}>
                  {formatNumber(n, {
                    maximumFractionDigits: big ? 1 : 0,
                    notation: big ? "compact" : "standard",
                  })}
                </Text>
              )
            })}
          </View>

          <View style={styles.xLabels} pointerEvents="none">
            {labelIndexes.map((i) => {
              const point = points[i]
              if (!point) return null
              return (
                <Text key={i} style={styles.axisLabel}>
                  {interval === "day"
                    ? formatDayOfMonth(point.date)
                    : formatShortMonthName(point.date)}
                </Text>
              )
            })}
          </View>

          {active ? (
            <View
              style={[styles.tooltip, { left: tooltipLeft }]}
              pointerEvents="none"
            >
              <Text variant="small" style={styles.tooltipLabel}>
                {formatShortMonthDay(active.date)}
              </Text>
              <Money
                value={active.balance}
                currency={currency}
                tone="transfer"
                compact
                variant="small"
                style={styles.tooltipValue}
              />
            </View>
          ) : null}
        </View>
      </GestureDetector>
    </View>
  )
}

const styles = StyleSheet.create((theme) => ({
  card: {
    backgroundColor: theme.colors.secondary,
    borderRadius: theme.radius,
    padding: 16,
  },
  chartArea: {
    height: CHART_HEIGHT,
    // Skia and the pan gesture work in physical x, so keep the whole chart
    // (labels and tooltip too) left-to-right even in an RTL layout.
    direction: "ltr",
  },
  canvas: {
    height: PLOT_HEIGHT,
  },
  yLabels: {
    position: "absolute",
    top: 0,
    left: 0,
    height: PLOT_HEIGHT,
    justifyContent: "space-between",
    paddingVertical: PLOT_PAD - 6,
  },
  xLabels: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: LABEL_HEIGHT,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
  },
  axisLabel: {
    fontSize: theme.typography.labelSmall.fontSize,
    color: theme.colors.semantic.semi,
  },
  tooltip: {
    position: "absolute",
    top: 0,
    width: 90,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius,
    paddingHorizontal: 10,
    paddingVertical: 6,
    alignItems: "center",
  },
  tooltipLabel: {
    fontSize: theme.typography.labelSmall.fontSize,
    color: theme.colors.semantic.semi,
  },
  tooltipValue: {
    fontWeight: "700",
  },
}))
