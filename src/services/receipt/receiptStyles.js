const receiptStyles = () => {
    return `
      <style>
  
        @page {
          size: 80mm auto;
          margin: 0;
        }
  
        * {
          box-sizing: border-box;
        }
  
        html,
        body {
          margin: 0;
          padding: 0;
          width: 80mm;
          background: #ffffff;
          color: #111111;
          font-family: Arial, Helvetica, sans-serif;
          font-size: 10px;
        }
  
        body {
          padding: 5mm 4mm;
        }
  
        .receipt {
          width: 100%;
          margin: 0 auto;
        }
  
  
        /* =====================================================
           BUSINESS HEADER
           ===================================================== */
  
        .business-section {
          text-align: center;
          margin-bottom: 10px;
        }
  
        .business-logo {
          display: block;
          max-width: 42mm;
          max-height: 20mm;
          width: auto;
          height: auto;
          margin: 0 auto 5px auto;
          object-fit: contain;
        }
  
        .business-name {
          font-size: 16px;
          font-weight: 700;
          line-height: 1.2;
          margin-bottom: 5px;
          text-transform: uppercase;
        }
  
        .business-details {
          font-size: 9px;
          line-height: 1.45;
        }
  
  
        /* =====================================================
           RECEIPT TITLE
           ===================================================== */
  
        .receipt-heading {
          text-align: center;
          margin: 8px 0;
        }
  
        .receipt-title {
          font-size: 15px;
          font-weight: 700;
          letter-spacing: 1px;
        }
  
        .receipt-number {
          font-size: 9px;
          margin-top: 3px;
        }
  
  
        /* =====================================================
           DIVIDERS
           ===================================================== */
  
        .divider {
          border-top: 1px dashed #222222;
          margin: 7px 0;
          height: 0;
        }
  
        .divider-solid {
          border-top: 1px solid #111111;
          margin: 7px 0;
          height: 0;
        }
  
  
        /* =====================================================
           CUSTOMER / INVOICE INFORMATION
           ===================================================== */
  
        .info-section {
          font-size: 9px;
          line-height: 1.45;
        }
  
        .info-row {
          display: flex;
          justify-content: space-between;
          gap: 8px;
          margin-bottom: 2px;
        }
  
        .info-label {
          font-weight: 700;
        }
  
        .info-value {
          text-align: right;
          word-break: break-word;
        }
  
  
        /* =====================================================
           ITEMS
           ===================================================== */
  
        .items-table {
          width: 100%;
          border-collapse: collapse;
          table-layout: fixed;
          font-size: 9px;
        }
  
        .items-table th {
          padding: 3px 0;
          font-size: 8px;
          font-weight: 700;
          text-align: left;
          border-bottom: 1px solid #111111;
        }
  
        .items-table td {
          padding: 4px 0;
          vertical-align: top;
          line-height: 1.3;
        }
  
        .items-table .item-name {
          font-weight: 600;
          word-break: break-word;
        }
  
        .items-table .item-description {
          margin-top: 1px;
          font-size: 7.5px;
          line-height: 1.2;
        }
  
        .items-table .qty {
          text-align: center;
        }
  
        .items-table .amount {
          text-align: right;
          white-space: nowrap;
        }
  
        .item-name-column {
          width: 50%;
        }
  
        .item-qty-column {
          width: 14%;
        }
  
        .item-amount-column {
          width: 36%;
        }
  
  
        /* =====================================================
           TOTALS
           ===================================================== */
  
        .totals {
          margin-top: 5px;
          font-size: 9px;
        }
  
        .total-row {
          display: flex;
          justify-content: space-between;
          gap: 8px;
          margin: 3px 0;
        }
  
        .total-row.discount {
          font-size: 8.5px;
        }
  
        .total-row.final {
          font-size: 12px;
          font-weight: 700;
          margin-top: 6px;
          padding-top: 5px;
          border-top: 1px solid #111111;
        }
  
  
        /* =====================================================
           PAYMENT SUMMARY
           ===================================================== */
  
        .payment-summary {
          margin-top: 7px;
          font-size: 9px;
        }
  
        .payment-summary-title {
          font-weight: 700;
          font-size: 9px;
          margin-bottom: 4px;
          text-transform: uppercase;
        }
  
        .payment-row {
          display: flex;
          justify-content: space-between;
          gap: 8px;
          margin: 3px 0;
        }
  
        .payment-method {
          text-transform: capitalize;
        }
  
        .payment-reference {
          font-size: 7.5px;
          margin-top: 1px;
        }
  
        .balance-row {
          font-weight: 700;
        }
  
  
        /* =====================================================
           NOTES
           ===================================================== */
  
        .notes-section {
          margin-top: 8px;
          font-size: 8px;
          line-height: 1.4;
        }
  
        .notes-title {
          font-weight: 700;
          text-transform: uppercase;
          margin-bottom: 2px;
        }
  
  
        /* =====================================================
           QR CODE
           ===================================================== */
  
        .qr-section {
          text-align: center;
          margin-top: 12px;
        }
  
        .qr-code {
          display: block;
          width: 30mm;
          height: 30mm;
          margin: 0 auto 4px auto;
        }
  
        .qr-text {
          font-size: 7.5px;
          line-height: 1.3;
        }
  
  
        /* =====================================================
           FOOTER
           ===================================================== */
  
        .receipt-footer {
          text-align: center;
          margin-top: 10px;
          padding-top: 7px;
          border-top: 1px dashed #222222;
          font-size: 8px;
          line-height: 1.45;
        }
  
        .thank-you {
          font-size: 10px;
          font-weight: 700;
          margin-bottom: 3px;
        }
  
        .powered-by {
          margin-top: 4px;
          font-size: 7px;
        }
  
  
        /* =====================================================
           EMPTY / FALLBACK
           ===================================================== */
  
        .empty-message {
          text-align: center;
          padding: 5px 0;
          font-size: 8px;
        }
  
      </style>
    `;
  };
  
  
  module.exports = {
    receiptStyles
  };