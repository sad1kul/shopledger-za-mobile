/** All amounts are integer South African cents. */
export const formatCurrency = (cents: number, currency = "ZAR"): string => {
  if (currency !== "ZAR") throw new Error("Only ZAR is supported");
  if (!Number.isSafeInteger(cents)) throw new Error("Invalid monetary amount");
  const abs = Math.abs(cents);
  const whole = Math.floor(abs / 100).toLocaleString("en-US");
  return `${cents < 0 ? "-" : ""}R${whole}.${String(abs % 100).padStart(2, "0")}`;
};
