export const PLATFORM_FEE_PERCENT = 5;
export const EXAMPLE_TICKET_PRICE_NGN = 5000;

const platformFeeRate = PLATFORM_FEE_PERCENT / 100;
const nairaFormatter = new Intl.NumberFormat("en-NG", {
  style: "currency",
  currency: "NGN",
  maximumFractionDigits: 0,
});

export function getPricingEstimate(ticketPriceNgn: number, ticketCount: number) {
  const grossRevenueNgn = ticketPriceNgn * ticketCount;
  const haduFeeNgn = Math.round(grossRevenueNgn * platformFeeRate);

  return {
    grossRevenueNgn,
    haduFeeNgn,
    estimatedPayoutNgn: grossRevenueNgn - haduFeeNgn,
  };
}

export function calculatePlatformFeeKobo(ticketAmountKobo: number) {
  return Math.round((ticketAmountKobo * PLATFORM_FEE_PERCENT) / 100);
}

export function formatNaira(amountNgn: number) {
  return nairaFormatter.format(amountNgn);
}
