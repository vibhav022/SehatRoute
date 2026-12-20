export interface RoomRentSimInput {
  sumInsuredInr: number;
  roomCapMode: 'percent' | 'rupee' | 'no_limit';
  roomCapValue: number;
  actualRoomTariffPerDay: number;
  stayDays: number;
  associatedChargesInr: number;
  exemptChargesInr: number;
  nonPayablesInr: number;
  copayPct: number;
  hospitalUsesFlatPricing: boolean;
}

export interface RoomRentSimResult {
  allowedRoomPerDayInr: number;
  ratio: number;
  totalRoomBillInr: number;
  roomExcessInr: number;
  associatedProportionateCutInr: number;
  exemptProtectedAmountInr: number;
  exemptCutInr: number;
  copayDeductionInr: number;
  nonPayablesInr: number;
  totalBillInr: number;
  insurerPaysInr: number;
  patientOutOfPocketInr: number;
  caveat: string;
}

export function simulateRoomRentDeduction(input: RoomRentSimInput): RoomRentSimResult {
  const days = Math.max(1, input.stayDays);
  const totalRoomBillInr = Math.round(input.actualRoomTariffPerDay * days);

  let allowedRoomPerDayInr = input.actualRoomTariffPerDay;
  if (input.roomCapMode === 'percent') {
    allowedRoomPerDayInr = Math.round((input.sumInsuredInr * input.roomCapValue) / 100);
  } else if (input.roomCapMode === 'rupee') {
    allowedRoomPerDayInr = Math.max(0, input.roomCapValue);
  }

  const ratio =
    input.roomCapMode === 'no_limit' || input.actualRoomTariffPerDay <= 0
      ? 1
      : Math.min(1, allowedRoomPerDayInr / input.actualRoomTariffPerDay);

  const roomExcessInr = Math.max(0, totalRoomBillInr - Math.round(allowedRoomPerDayInr * days));

  // If hospital uses flat pricing (uniform associated charges across room categories), associated cut is 0
  const associatedProportionateCutInr =
    input.hospitalUsesFlatPricing || ratio >= 1
      ? 0
      : Math.round(input.associatedChargesInr * (1 - ratio));

  // Medicines, consumables, implants, diagnostics stay outside the proportionate ratio
  const exemptProtectedAmountInr = Math.round(input.exemptChargesInr);
  const exemptCutInr = 0;

  const totalBillInr = Math.round(
    totalRoomBillInr + input.associatedChargesInr + input.exemptChargesInr + input.nonPayablesInr
  );

  const payableBeforeCopay = Math.max(
    0,
    totalBillInr - roomExcessInr - associatedProportionateCutInr - input.nonPayablesInr
  );

  const cappedPayable = Math.min(input.sumInsuredInr, payableBeforeCopay);
  const copayDeductionInr = Math.round((cappedPayable * Math.max(0, Math.min(100, input.copayPct))) / 100);
  const insurerPaysInr = Math.max(0, cappedPayable - copayDeductionInr);
  const patientOutOfPocketInr = Math.max(0, totalBillInr - insurerPaysInr);

  return {
    allowedRoomPerDayInr,
    ratio: Math.round(ratio * 1000) / 1000,
    totalRoomBillInr,
    roomExcessInr,
    associatedProportionateCutInr,
    exemptProtectedAmountInr,
    exemptCutInr,
    copayDeductionInr,
    nonPayablesInr: Math.round(input.nonPayablesInr),
    totalBillInr,
    insurerPaysInr,
    patientOutOfPocketInr,
    caveat:
      'Illustrative calculation based on standard associated-expense definitions. Verify your exact policy wording (the 2020 IRDAI circular has been superseded).',
  };
}
