import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Svg, { Line, Rect } from 'react-native-svg';
import { WeeklyEarningPoint } from '../../types';
import { COLORS, RADIUS } from '../../theme/tokens';
import { formatCurrency } from '../../utils/formatters';

interface EarningsBarChartProps {
  data: WeeklyEarningPoint[];
}

export const EarningsBarChart: React.FC<EarningsBarChartProps> = ({ data }) => {
  const [selectedIndex, setSelectedIndex] = React.useState<number>(data.length - 2);
  const maxVal = Math.max(...data.map((d) => d.earnings), 1);

  const chartHeight = 140;
  const barWidth = 24;
  const gap = 18;
  const totalWidth = data.length * (barWidth + gap) - gap + 16;

  const selected = data[selectedIndex];

  return (
    <View style={styles.container}>
      {selected && (
        <View style={styles.tooltip}>
          <Text style={styles.tooltipDay}>{selected.day} Earnings</Text>
          <Text style={styles.tooltipValue}>{formatCurrency(selected.earnings)}</Text>
        </View>
      )}

      <View style={styles.chartWrap}>
        <Svg width="100%" height={chartHeight} viewBox={`0 0 ${totalWidth} ${chartHeight}`}>
          <Line
            x1={0}
            y1={chartHeight - 1}
            x2={totalWidth}
            y2={chartHeight - 1}
            stroke={COLORS.slate[800]}
            strokeWidth={1}
          />
          {data.map((item, idx) => {
            const barH = Math.max(12, Math.round((item.earnings / maxVal) * (chartHeight - 16)));
            const x = 8 + idx * (barWidth + gap);
            const y = chartHeight - barH - 2;
            const isSelected = idx === selectedIndex;
            return (
              <Rect
                key={item.day}
                x={x}
                y={y}
                width={barWidth}
                height={barH}
                rx={6}
                fill={isSelected ? COLORS.brand.yellow : 'rgba(214,181,109,0.55)'}
                onPress={() => setSelectedIndex(idx)}
              />
            );
          })}
        </Svg>
      </View>

      <View style={styles.labelsRow}>
        {data.map((item, idx) => (
          <TouchableOpacity
            key={item.day}
            onPress={() => setSelectedIndex(idx)}
            style={styles.labelBtn}
          >
            <Text
              style={[
                styles.labelText,
                idx === selectedIndex && styles.labelTextActive,
              ]}
            >
              {item.day}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: 10,
  },
  tooltip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.slate[900],
    borderWidth: 1,
    borderColor: COLORS.slate[700],
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  tooltipDay: {
    color: COLORS.slate[400],
    fontSize: 12,
    fontWeight: '600',
  },
  tooltipValue: {
    color: COLORS.brand.yellow,
    fontSize: 15,
    fontWeight: '800',
  },
  chartWrap: {
    alignItems: 'center',
    paddingTop: 6,
  },
  labelsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
  },
  labelBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 4,
  },
  labelText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.slate[400],
  },
  labelTextActive: {
    color: COLORS.brand.yellow,
    fontWeight: '800',
  },
});
