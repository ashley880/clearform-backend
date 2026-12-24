/* =========================================================
   CALCULATE DOCUMENT TOTALS
   Used by:
   - Invoices
   - Quotations
   - Proformas
========================================================= */

const calculateDocumentTotals = ({
    items,
    discount = 0,
    taxRate = 0
  }) => {
  
    /* =====================================================
       VALIDATE ITEMS
    ===================================================== */
  
    if (!Array.isArray(items) || items.length === 0) {
      throw new Error("At least one item is required");
    }
  
  
    /* =====================================================
       CALCULATE SUBTOTAL
    ===================================================== */
  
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
  
  
      const lineTotal =
        quantity * unitPrice;
  
  
      subtotal += lineTotal;
    }
  
  
    /* =====================================================
       DISCOUNT
    ===================================================== */
  
    const discountAmount =
      Number(discount);
  
  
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
  
  
    /* =====================================================
       TAX RATE
    ===================================================== */
  
    const finalTaxRate =
      Number(taxRate);
  
  
    if (
      !Number.isFinite(finalTaxRate) ||
      finalTaxRate < 0
    ) {
      throw new Error("Invalid tax rate");
    }
  
  
    /* =====================================================
       TAXABLE AMOUNT
    ===================================================== */
  
    const taxableAmount =
      subtotal - discountAmount;
  
  
    /* =====================================================
       TAX
    ===================================================== */
  
    const taxAmount =
      taxableAmount *
      (finalTaxRate / 100);
  
  
    /* =====================================================
       TOTAL
    ===================================================== */
  
    const total =
      taxableAmount + taxAmount;
  
  
    /* =====================================================
       RETURN NORMALIZED VALUES
    ===================================================== */
  
    return {
  
      subtotal:
        Number(subtotal.toFixed(2)),
  
      discount:
        Number(discountAmount.toFixed(2)),
  
      taxableAmount:
        Number(taxableAmount.toFixed(2)),
  
      taxRate:
        Number(finalTaxRate.toFixed(2)),
  
      taxAmount:
        Number(taxAmount.toFixed(2)),
  
      total:
        Number(total.toFixed(2))
  
    };
  
  };
  
  
  module.exports = {
    calculateDocumentTotals
  };