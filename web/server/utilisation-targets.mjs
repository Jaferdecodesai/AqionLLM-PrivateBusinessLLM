// Single source for Businessbots utilisation targets.
// PENDING JAFER'S CONFIRMATION. These defaults are not approved KPIs.
// Delivery-type teams default to 80%. Every other department defaults to 70%.
// Delivery-type means client delivery: Consulting Delivery, Technology & AI, and Client Success.

export const UTILISATION_TARGETS = {
  pendingConfirmation: true,
  confirmedBy: null,
  deliveryPercent: 80,
  otherPercent: 70,
  deliveryDepartmentIds: ["delivery", "technology", "client-success"],
  note: "Pending Jafer's confirmation. Delivery-type teams default to 80%. Other departments default to 70%. These are not live KPI targets."
};

export function utilisationTargetFor(departmentId) {
  const delivery = UTILISATION_TARGETS.deliveryDepartmentIds.includes(departmentId);
  return {
    percent: delivery ? UTILISATION_TARGETS.deliveryPercent : UTILISATION_TARGETS.otherPercent,
    group: delivery ? "delivery" : "other",
    pendingConfirmation: true,
    note: UTILISATION_TARGETS.note
  };
}
