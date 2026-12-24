const { receiptStyles } = require("./receiptStyles");


/* =========================================================
   HELPERS
   ========================================================= */

const escapeHtml = (value) => {

  if (value === null || value === undefined) {
    return "";
  }

  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
};


const formatMoney = (value) => {

  const amount = Number(value || 0);

  return `KSh ${amount.toLocaleString("en-KE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
};


const formatDate = (value) => {

  if (!value) {
    return "";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return escapeHtml(value);
  }

  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  });
};


const formatPaymentMethod = (value) => {

  if (!value) {
    return "Cash";
  }

  return String(value)
    .replace(/_/g, " ")
    .replace(/\b\w/g, char => char.toUpperCase());
};


/* =========================================================
   BUSINESS HEADER
   ========================================================= */

const renderBusiness = (invoice) => {

  const brand = invoice.business_logo

    ? `
      <img
        src="${escapeHtml(invoice.business_logo)}"
        class="business-logo"
        alt="Business logo"
      />
    `

    : `

      <div class="business-name">
        ${escapeHtml(invoice.business_name)}
      </div>

    `;


  return `

    <div class="business-section">

      ${brand}

      <div class="business-details">

        ${
          invoice.business_address
            ? `${escapeHtml(invoice.business_address)}<br>`
            : ""
        }

        ${
          invoice.business_phone
            ? `Tel: ${escapeHtml(invoice.business_phone)}<br>`
            : ""
        }

        ${
          invoice.business_email
            ? `${escapeHtml(invoice.business_email)}<br>`
            : ""
        }

        ${
          invoice.business_tax_pin
            ? `PIN: ${escapeHtml(invoice.business_tax_pin)}`
            : ""
        }

      </div>

    </div>

  `;
};


/* =========================================================
   RECEIPT HEADER
   ========================================================= */

const renderReceiptHeader = (invoice) => {

  return `

    <div class="receipt-heading">

      <div class="receipt-title">
        RECEIPT
      </div>

      <div class="receipt-number">
        Invoice: ${escapeHtml(invoice.invoice_number)}
      </div>

    </div>

  `;
};


/* =========================================================
   CUSTOMER / INVOICE INFORMATION
   ========================================================= */

const renderInformation = (invoice) => {

  return `

    <div class="info-section">

      <div class="info-row">

        <span class="info-label">
          Date
        </span>

        <span class="info-value">
          ${formatDate(invoice.invoice_date)}
        </span>

      </div>


      ${
        invoice.client_name
          ? `

            <div class="info-row">

              <span class="info-label">
                Customer
              </span>

              <span class="info-value">
                ${escapeHtml(invoice.client_name)}
              </span>

            </div>

          `
          : ""
      }


      ${
        invoice.client_phone
          ? `

            <div class="info-row">

              <span class="info-label">
                Phone
              </span>

              <span class="info-value">
                ${escapeHtml(invoice.client_phone)}
              </span>

            </div>

          `
          : ""
      }


      ${
        invoice.client_tax_pin
          ? `

            <div class="info-row">

              <span class="info-label">
                PIN
              </span>

              <span class="info-value">
                ${escapeHtml(invoice.client_tax_pin)}
              </span>

            </div>

          `
          : ""
      }

    </div>

  `;
};


/* =========================================================
   ITEMS
   ========================================================= */

const renderItems = (items) => {

  if (!Array.isArray(items) || items.length === 0) {

    return `

      <tr>

        <td colspan="3" class="empty-message">
          No items recorded
        </td>

      </tr>

    `;
  }


  return items.map(item => {

    return `

      <tr>

        <td>

          <div class="item-name">
            ${escapeHtml(item.name)}
          </div>

          ${
            item.description
              ? `
                <div class="item-description">
                  ${escapeHtml(item.description)}
                </div>
              `
              : ""
          }

        </td>


        <td class="qty">

          ${Number(item.quantity || 0)}

        </td>


        <td class="amount">

          ${formatMoney(item.line_total)}

        </td>

      </tr>

    `;

  }).join("");

};


/* =========================================================
   TOTALS
   ========================================================= */

const renderTotals = (invoice) => {

  return `

    <div class="totals">

      <div class="total-row">

        <span>
          Subtotal
        </span>

        <span>
          ${formatMoney(invoice.subtotal)}
        </span>

      </div>


      ${
        Number(invoice.discount || 0) > 0

          ? `

            <div class="total-row discount">

              <span>
                Discount
              </span>

              <span>
                - ${formatMoney(invoice.discount)}
              </span>

            </div>

          `

          : ""
      }


      <div class="total-row">

        <span>
          Tax (${Number(invoice.tax_rate || 0)}%)
        </span>

        <span>
          ${formatMoney(invoice.tax_amount)}
        </span>

      </div>


      <div class="total-row final">

        <span>
          TOTAL
        </span>

        <span>
          ${formatMoney(invoice.total)}
        </span>

      </div>

    </div>

  `;
};


/* =========================================================
   PAYMENT SUMMARY
   ========================================================= */

const renderPayments = (invoice, payments) => {

  const paymentList = Array.isArray(payments)
    ? payments
    : [];


  const totalPaid = paymentList.reduce(
    (sum, payment) =>
      sum + Number(payment.amount || 0),
    0
  );


  const totalCredits = Number(
    invoice.total_credits || 0
  );


  const balance = Math.max(
    0,
    Number(invoice.total || 0)
      - totalPaid
      - totalCredits
  );


  return `

    <div class="payment-summary">

      <div class="payment-summary-title">
        PAYMENT SUMMARY
      </div>


      <div class="payment-row">

        <span>
          Total
        </span>

        <span>
          ${formatMoney(invoice.total)}
        </span>

      </div>


      <div class="payment-row">

        <span>
          Paid
        </span>

        <span>
          ${formatMoney(totalPaid)}
        </span>

      </div>


      ${
        totalCredits > 0

          ? `

            <div class="payment-row">

              <span>
                Credits
              </span>

              <span>
                - ${formatMoney(totalCredits)}
              </span>

            </div>

          `

          : ""
      }


      <div class="payment-row balance-row">

        <span>
          Balance
        </span>

        <span>
          ${formatMoney(balance)}
        </span>

      </div>


      ${
        paymentList.length > 0

          ? `

            <div class="divider"></div>

            ${paymentList.map(payment => `

              <div class="payment-row">

                <span>

                  ${formatPaymentMethod(
                    payment.payment_method
                  )}

                  ${
                    payment.payment_date
                      ? `
                        <div class="payment-reference">
                          ${formatDate(payment.payment_date)}
                        </div>
                      `
                      : ""
                  }

                  ${
                    payment.reference
                      ? `
                        <div class="payment-reference">
                          Ref: ${escapeHtml(payment.reference)}
                        </div>
                      `
                      : ""
                  }

                </span>


                <span>
                  ${formatMoney(payment.amount)}
                </span>

              </div>

            `).join("")}

          `

          : `

            <div class="payment-reference">
              No payments recorded
            </div>

          `
      }

    </div>

  `;
};


/* =========================================================
   NOTES
   ========================================================= */

const renderNotes = (invoice) => {

  if (!invoice.notes) {
    return "";
  }


  return `

    <div class="notes-section">

      <div class="notes-title">
        Notes
      </div>

      <div>
        ${escapeHtml(invoice.notes)}
      </div>

    </div>

  `;
};


/* =========================================================
   QR CODE
   ========================================================= */

const renderQrCode = (qrDataUrl) => {

  if (!qrDataUrl) {
    return "";
  }


  return `

    <div class="qr-section">

      <img
        src="${qrDataUrl}"
        class="qr-code"
        alt="Invoice verification QR code"
      />

      <div class="qr-text">
        Scan to verify this invoice
      </div>

    </div>

  `;
};

/* =========================================================
   FOOTER
   ========================================================= */

   const renderFooter = (invoice) => {

    return `
  
      <div class="receipt-footer">
  
        <div class="thank-you">
          Generated by Clearform
        </div>
  
        ${
          invoice.business_name
            ? escapeHtml(invoice.business_name)
            : ""
        }
  
        ${
          invoice.business_phone
            ? ` · ${escapeHtml(invoice.business_phone)}`
            : ""
        }
  
        ${
          invoice.business_email
            ? ` · ${escapeHtml(invoice.business_email)}`
            : ""
        }
  
      </div>
  
    `;
  };

/* =========================================================
   RECEIPT TEMPLATE
   ========================================================= */

const receiptTemplate = (
  invoice,
  payments = [],
  qrDataUrl = null
) => {

  const items = Array.isArray(invoice.items)
    ? invoice.items
    : [];


  return `

<!DOCTYPE html>

<html>

<head>

  <meta charset="UTF-8">

  <title>
    Receipt - ${escapeHtml(invoice.invoice_number)}
  </title>

  ${receiptStyles()}

</head>


<body>

  <div class="receipt">


    <!-- ===================================================
         BUSINESS
         =================================================== -->

    ${renderBusiness(invoice)}


    <!-- ===================================================
         RECEIPT HEADER
         =================================================== -->

    ${renderReceiptHeader(invoice)}


    <div class="divider-solid"></div>


    <!-- ===================================================
         CUSTOMER / INVOICE INFORMATION
         =================================================== -->

    ${renderInformation(invoice)}


    <div class="divider"></div>


    <!-- ===================================================
         ITEMS
         =================================================== -->

    <table class="items-table">

      <colgroup>

        <col class="item-name-column">

        <col class="item-qty-column">

        <col class="item-amount-column">

      </colgroup>


      <thead>

        <tr>

          <th>
            ITEM
          </th>

          <th class="qty">
            QTY
          </th>

          <th class="amount">
            TOTAL
          </th>

        </tr>

      </thead>


      <tbody>

        ${renderItems(items)}

      </tbody>

    </table>


    <div class="divider"></div>


    <!-- ===================================================
         TOTALS
         =================================================== -->

    ${renderTotals(invoice)}


    <!-- ===================================================
         PAYMENTS
         =================================================== -->

    ${renderPayments(invoice, payments)}


    <!-- ===================================================
         NOTES
         =================================================== -->

    ${renderNotes(invoice)}


    <!-- ===================================================
         QR CODE
         =================================================== -->

    ${renderQrCode(qrDataUrl)}


    <!-- ===================================================
         FOOTER
         =================================================== -->

    ${renderFooter(invoice)}


  </div>

</body>

</html>

  `;

};


module.exports = {
  receiptTemplate
};