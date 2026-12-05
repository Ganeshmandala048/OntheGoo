// Pricing, distance, and route-matching utilities for "On the Goo"

export const VEHICLE_RATES = {
  bike: {
    label: 'Bike Pool',
    competitorName: 'Rapido / Uber Moto',
    baseFare: 20,
    perKm: 8,
    minFare: 30,
    defaultSeats: 1,
    speedKmh: 28,
  },
  car: {
    label: 'Car Pool',
    competitorName: 'Ola Mini / Uber Go',
    baseFare: 48,
    perKm: 16,
    minFare: 70,
    defaultSeats: 3,
    speedKmh: 30,
  },
  cab: {
    label: 'Cab Split',
    competitorName: 'Uber Premier / Ola Prime',
    baseFare: 55,
    perKm: 19,
    minFare: 85,
    defaultSeats: 3,
    speedKmh: 32,
  },
};

export function toRad(deg) {
  return (deg * Math.PI) / 180;
}

/**
 * Computes road-adjusted distance in km using Haversine * urban road factor (1.28).
 */
export function calculateDistanceKm(lat1, lng1, lat2, lng2) {
  if (
    [lat1, lng1, lat2, lng2].some(
      (v) => typeof v !== 'number' || Number.isNaN(v)
    )
  ) {
    return 6.5;
  }
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const straightKm = R * c;
  const factor = straightKm > 35 ? 1.18 : 1.28;
  const roadKm = Math.max(1.2, straightKm * factor);
  return Math.round(roadKm * 10) / 10;
}

export function calculateStraightKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Estimates competitor fare (Ola/Uber/Rapido) and guarantees On the Go is strictly >= 15% cheaper.
 */
export function estimateFares(distanceKm, vehicleType = 'car', customFare = null) {
  const config = VEHICLE_RATES[vehicleType] || VEHICLE_RATES.car;
  const isIntercity = distanceKm > 40;
  // Intercity / District-to-District per-km drops slightly for long highway runs vs city surge
  const effectivePerKm = isIntercity ? config.perKm * 0.78 : config.perKm;
  const rawCompetitor = Math.max(
    config.minFare,
    config.baseFare + distanceKm * effectivePerKm
  );
  const competitorFare = Math.round(rawCompetitor);
  const guaranteedMaxFare = Math.floor(competitorFare * 0.85);

  let onTheGoFare = guaranteedMaxFare;
  if (typeof customFare === 'number' && customFare > 0) {
    onTheGoFare = Math.min(guaranteedMaxFare, Math.round(customFare));
  }
  onTheGoFare = Math.max(15, onTheGoFare);

  const savingsAmount = Math.max(1, competitorFare - onTheGoFare);
  const discountPercent = Math.max(
    15,
    Math.round((savingsAmount / competitorFare) * 100)
  );
  const effectiveSpeed = isIntercity
    ? vehicleType === 'car' || vehicleType === 'cab'
      ? 56
      : 42
    : config.speedKmh;
  const etaMinutes = Math.max(
    6,
    Math.round((distanceKm / effectiveSpeed) * 60)
  );

  return {
    distanceKm,
    isIntercity,
    vehicleType,
    vehicleLabel: config.label,
    competitorName: isIntercity ? 'Ola Outstation / Uber Intercity' : config.competitorName,
    competitorFare,
    onTheGoFare,
    savingsAmount,
    discountPercent,
    etaMinutes,
  };
}

/**
 * Scores how well an existing shared ride matches a seeker's pickup & destination.
 * Scales tolerance smoothly for both intra-city and district-to-district / city-to-city corridors.
 */
export function computeRouteMatch(seeker, ride) {
  const pickupOffsetKm = calculateStraightKm(
    seeker.pickupLat,
    seeker.pickupLng,
    ride.pickup_lat,
    ride.pickup_lng
  );
  const dropOffsetKm = calculateStraightKm(
    seeker.dropLat,
    seeker.dropLng,
    ride.drop_lat,
    ride.drop_lng
  );
  const tripSpanKm = Math.max(
    5,
    calculateStraightKm(seeker.pickupLat, seeker.pickupLng, seeker.dropLat, seeker.dropLng)
  );

  // Direction cosine similarity between seeker vector and ride vector
  const sDx = seeker.dropLng - seeker.pickupLng;
  const sDy = seeker.dropLat - seeker.pickupLat;
  const rDx = ride.drop_lng - ride.pickup_lng;
  const rDy = ride.drop_lat - ride.pickup_lat;
  const sMag = Math.hypot(sDx, sDy) || 1e-6;
  const rMag = Math.hypot(rDx, rDy) || 1e-6;
  const cosSim = (sDx * rDx + sDy * rDy) / (sMag * rMag); // -1 to 1

  const isIntercity = tripSpanKm > 35;
  const dropPenalty = isIntercity
    ? Math.min(50, (dropOffsetKm / tripSpanKm) * 55)
    : Math.min(45, dropOffsetKm * 7.5);
  const pickupPenalty = isIntercity
    ? Math.min(40, (pickupOffsetKm / tripSpanKm) * 45)
    : Math.min(35, pickupOffsetKm * 5.5);
  const dirBonus = Math.max(-25, cosSim * 20);

  let score = Math.round(82 + dirBonus - dropPenalty - pickupPenalty);
  score = Math.max(10, Math.min(99, score));

  return {
    matchScore: score,
    pickupOffsetKm: Math.round(pickupOffsetKm * 10) / 10,
    dropOffsetKm: Math.round(dropOffsetKm * 10) / 10,
    sameDestination: dropOffsetKm <= (isIntercity ? 12 : 2.5),
  };
}
