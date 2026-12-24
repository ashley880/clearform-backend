const calculateDocumentTotals = ({
  items,
  discount = 0,
  taxRate = 0
}) => {

  if (!Array.isArray(items) || items.length === 0) {
    throw new Error("At least one item is required");
  }

  let subtotal = 0;

  for (const item of items) {

    const quantity = Number(item.quantity);
    const unitPrice = Number(item.unit_price);

    if (
      !Number.isFinite(quantity) ||
      quantity <= 0
    ) {
      throw new Error(
        `Invalid quantity for ${item.name || "item"}`
      );
    }

    if (
      !Number.isFinite(unitPrice) ||
      unitPrice < 0
    ) {
      throw new Error(
        `Invalid price for ${item.name || "item"}`
      );
    }

    subtotal += quantity * unitPrice;
  }

  const discountAmount = Number(discount);

  if (
    !Number.isFinite(discountAmount) ||
    discountAmount < 0
  ) {
    throw new Error("Invalid discount");
  }

  if (discountAmount > subtotal) {
    throw new Error(
      "Discount cannot exceed subtotal"
    );
  }

  const finalTaxRate = Number(taxRate);

  if (
    !Number.isFinite(finalTaxRate) ||
    finalTaxRate < 0
  ) {
    throw new Error("Invalid tax rate");
  }

  const taxableAmount =
    subtotal - discountAmount;

  const taxAmount =
    taxableAmount * (finalTaxRate / 100);

  const total =
    taxableAmount + taxAmount;

  return {
    subtotal: Number(subtotal.toFixed(2)),
    discount: Number(discountAmount.toFixed(2)),
    taxableAmount: Number(taxableAmount.toFixed(2)),
    taxRate: Number(finalTaxRate.toFixed(2)),
    taxAmount: Number(taxAmount.toFixed(2)),
    total: Number(total.toFixed(2))
  };
};

module.exports = {
  calculateDocumentTotals
};