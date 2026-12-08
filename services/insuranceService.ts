// Represents the driver's potential insurance benefits.
export type InsuranceBenefit = {
  discount: number;
  level: string;
  eligible: boolean;
  hasEnoughData: boolean;
};

// Calculate insurance eligibility using the monthly driving score.
export function calculateInsuranceBenefit(
  drivingScore: number | null
): InsuranceBenefit {

  // Check whether a valid driving score is available.
  if (
    drivingScore === null ||
    !Number.isFinite(drivingScore) ||
    drivingScore < 0 ||
    drivingScore > 100
  ) {
    return {
      discount: 0,
      level: 'Insufficient driving data',
      eligible: false,
      hasEnoughData: false,
    };
  }

  // Excellent driving performance.
  if (drivingScore >= 90) {
    return {
      discount: 20,
      level: 'Excellent',
      eligible: true,
      hasEnoughData: true,
    };
  }

  // Very good driving performance.
  if (drivingScore >= 80) {
    return {
      discount: 15,
      level: 'Very Good',
      eligible: true,
      hasEnoughData: true,
    };
  }

  // Good driving performance.
  if (drivingScore >= 70) {
    return {
      discount: 10,
      level: 'Good',
      eligible: true,
      hasEnoughData: true,
    };
  }

  // Fair driving performance.
  if (drivingScore >= 60) {
    return {
      discount: 5,
      level: 'Fair',
      eligible: true,
      hasEnoughData: true,
    };
  }

  // Drivers scoring below 60 are not eligible.
  return {
    discount: 0,
    level: 'Needs Improvement',
    eligible: false,
    hasEnoughData: true,
  };
}