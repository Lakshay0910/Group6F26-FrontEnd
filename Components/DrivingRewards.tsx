import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import type { ThemeColors } from '../theme/colors';

const DEMO_REWARDS = [
  { id: 1, title: 'Amazon Canada', brand: 'amazon', background: '#202020', foreground: '#FFFFFF', accent: '#FF9900', requiredScore: 70, discount: '5% OFF' },
  { id: 2, title: 'Cineplex Canada', brand: 'CINEPLEX', background: '#00549F', foreground: '#FFFFFF', accent: '#FFD447', requiredScore: 80, discount: '10% OFF' },
  { id: 3, title: 'Sephora', brand: 'S E P H O R A', background: '#FFFFFF', foreground: '#111111', accent: '#111111', requiredScore: 90, discount: '15% OFF' },
];

type DrivingRewardsProps = { drivingScore: number | null };

export default function DrivingRewards({ drivingScore }: DrivingRewardsProps) {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  return (
    <View>
      <Text style={styles.title}>Browse Rewards</Text>
      <Text style={styles.subtitle}>Earn rewards by practising safe driving.</Text>
      <View style={styles.summary}>
        <Text style={styles.subtitle}>Your monthly driving score</Text>
        <Text style={styles.score}>{drivingScore === null ? 'N/A' : `${drivingScore}/100`}</Text>
      </View>
      <Text style={styles.notice}>Demo rewards only. No actual discounts or brand partnerships are available.</Text>
      {DEMO_REWARDS.map(reward => {
        const eligible = drivingScore !== null && drivingScore >= reward.requiredScore;
        return (
          <View key={reward.id} style={styles.card}>
            <View style={[styles.art, { backgroundColor: reward.background }]}>
              <Text style={[styles.brand, { color: reward.foreground }]}>{reward.brand}</Text>
              <View style={{ width: 54, height: 4, borderRadius: 2, backgroundColor: reward.accent, marginTop: 12 }} />
              <Text style={[styles.demo, { color: reward.foreground }]}>DEMO REWARD</Text>
            </View>
            <View style={styles.body}>
              <Text style={styles.rewardTitle}>{reward.title}</Text>
              <Text style={styles.discount}>{reward.discount} · Demo</Text>
              <Text style={styles.subtitle}>Required monthly score: {reward.requiredScore}/100</Text>
              <View style={[styles.pill, { backgroundColor: eligible ? colors.successBackground : colors.surface }]}>
                <Text style={{ color: eligible ? colors.success : colors.secondaryText, fontWeight: '600' }}>{drivingScore === null ? 'Not enough driving data' : eligible ? 'Eligible (Demo)' : 'Locked · Not eligible yet'}</Text>
              </View>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  title: { fontSize: 23, fontWeight: '700', color: colors.text },
  subtitle: { fontSize: 14, color: colors.secondaryText, marginTop: 6 },
  summary: { backgroundColor: colors.surface, borderRadius: 16, padding: 16, marginTop: 16 },
  score: { fontSize: 28, fontWeight: '700', color: colors.text, marginTop: 5 },
  notice: { fontSize: 13, lineHeight: 19, color: colors.warning, marginTop: 14 },
  card: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 18, overflow: 'hidden', marginTop: 18 },
  art: { aspectRatio: 1.9, alignItems: 'center', justifyContent: 'center' },
  brand: { fontSize: 30, fontWeight: '800', textAlign: 'center' },
  demo: { fontSize: 10, letterSpacing: 2, marginTop: 16 },
  body: { padding: 16 },
  rewardTitle: { fontSize: 18, fontWeight: '700', color: colors.text },
  discount: { fontSize: 17, fontWeight: '700', color: colors.success, marginTop: 6 },
  pill: { alignSelf: 'flex-start', borderRadius: 20, paddingHorizontal: 12, paddingVertical: 8, marginTop: 12 },
});
