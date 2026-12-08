import { useTheme } from '../theme/ThemeContext';
import type { ThemeColors } from '../theme/colors';
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { calculateInsuranceBenefit } from '../services/insuranceService';

type InsuranceBenefitsProps = {
  drivingScore: number | null;
};

// Demonstration insurance discount tiers.
const INSURANCE_TIERS = [
  { level: 'Excellent', score: '90–100', discount: 20 },
  { level: 'Very Good', score: '80–89', discount: 15 },
  { level: 'Good', score: '70–79', discount: 10 },
  { level: 'Fair', score: '60–69', discount: 5 },
  { level: 'Needs Improvement', score: 'Below 60', discount: 0 },
];

export default function InsuranceBenefits({
  drivingScore,
}: InsuranceBenefitsProps) {
  const { colors } = useTheme();
  const styles = React.useMemo(() => createStyles(colors), [colors]);

  // Calculate benefits based on the driver's monthly score.
  const benefit = calculateInsuranceBenefit(drivingScore);

  const statusColor = benefit.eligible
    ? colors.success
    : colors.warning;

  return (
    <View style={styles.container}>

      <Text style={styles.title}>Insurance Benefits</Text>

      <Text style={styles.subtitle}>
        Drive safely and unlock potential insurance savings.
      </Text>

      {/* Monthly driving score */}
      <View style={styles.card}>
        <Text style={styles.label}>
          Your Monthly Driving Score
        </Text>

        <Text style={[styles.score, { color: statusColor }]}>
          {benefit.hasEnoughData
            ? `${drivingScore}/100`
            : 'N/A'}
        </Text>

        <Text style={[styles.level, { color: statusColor }]}>
          {benefit.level}
        </Text>

        {/* Visual representation of the driving score */}
        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              {
                width: `${benefit.hasEnoughData
                  ? drivingScore
                  : 0}%`,
                backgroundColor: statusColor,
              },
            ]}
          />
        </View>
      </View>

      {/* Potential insurance discount */}
      <View style={styles.card}>
        <Text style={styles.label}>
          Potential Insurance Discount
        </Text>

        <Text style={[styles.discount, { color: statusColor }]}>
          {!benefit.hasEnoughData
            ? 'Pending'
            : benefit.eligible
              ? `Up to ${benefit.discount}%`
              : '0%'}
        </Text>

        <Text style={[styles.level, { color: statusColor }]}>
          {!benefit.hasEnoughData
            ? 'Insufficient driving data'
            : benefit.eligible
              ? 'Eligible (Demo)'
              : 'Not eligible yet'}
        </Text>

        <Text style={styles.description}>
          {!benefit.hasEnoughData
            ? 'Complete trips with sufficient GPS data to receive a driving score.'
            : benefit.eligible
              ? 'Maintain safe driving habits to retain your potential insurance benefits.'
              : 'Improve your monthly driving score to unlock potential insurance benefits.'}
        </Text>
      </View>

      {/* Display all available discount tiers */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>
          Insurance Discount Tiers
        </Text>

        {INSURANCE_TIERS.map((tier) => {

          // Highlight the driver's current tier.
          const isCurrentTier =
            benefit.hasEnoughData &&
            benefit.level === tier.level;

          return (
            <View
              key={tier.level}
              style={[
                styles.tierRow,
                isCurrentTier && styles.currentTier,
              ]}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.tierTitle}>
                  {tier.level}
                </Text>

                <Text style={styles.description}>
                  Score: {tier.score}
                </Text>

                {isCurrentTier && (
                  <Text style={styles.currentTierLabel}>
                    Your current tier
                  </Text>
                )}
              </View>

              <Text style={styles.tierDiscount}>
                {tier.discount}%
              </Text>
            </View>
          );
        })}
      </View>

      {/* Clarify that insurance benefits are simulated. */}
      <Text style={styles.notice}>
        Demonstration only. These discounts are simulated
        and are not actual insurance offers. DriveWise
        does not provide insurance coverage or share
        driving data with insurance companies.
      </Text>

    </View>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  container: {
    padding: 20,
    backgroundColor: colors.background,
    borderRadius: 12,
    marginTop: 20,
  },

  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.text,
  },

  subtitle: {
    fontSize: 15,
    color: colors.secondaryText,
    marginTop: 8,
  },

  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: 16,
    marginTop: 16,
  },

  label: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
  },

  score: {
    fontSize: 36,
    fontWeight: 'bold',
    marginTop: 8,
  },

  level: {
    fontSize: 15,
    fontWeight: 'bold',
    marginTop: 6,
  },

  progressTrack: {
    height: 8,
    backgroundColor: colors.border,
    borderRadius: 8,
    marginTop: 16,
    overflow: 'hidden',
  },

  progressFill: {
    height: '100%',
    borderRadius: 8,
  },

  discount: {
    fontSize: 32,
    fontWeight: 'bold',
    marginTop: 8,
  },

  description: {
    fontSize: 14,
    color: colors.secondaryText,
    marginTop: 6,
    lineHeight: 20,
  },

  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.text,
    marginBottom: 10,
  },

  tierRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },

  currentTier: {
    backgroundColor: colors.successBackground,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.success,
  },

  tierTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.text,
  },

  tierDiscount: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.success,
  },

  currentTierLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.success,
    marginTop: 5,
  },

  notice: {
    fontSize: 13,
    color: colors.warning,
    marginTop: 16,
    lineHeight: 19,
  },
});