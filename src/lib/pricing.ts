import type { DeliveryZone } from './types';

export function computeDeliveryFee(subtotalNgn: number, zone: DeliveryZone | undefined, freeShippingThresholdNgn: number): number {
  if (!zone) return 0;
  if (freeShippingThresholdNgn > 0 && subtotalNgn >= freeShippingThresholdNgn) return 0;
  return Math.max(0, Math.round(Number(zone.feeNgn) || 0));
}
