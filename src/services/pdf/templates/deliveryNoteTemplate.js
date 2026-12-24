const pdfStyles = require("../pdfStyles");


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


const formatDate = (date) => {

  if (!date) {
    return "";
  }

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) {
    return escapeHtml(date);
  }

  return parsed.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  });

};


/* =========================================================
   STATUS
   ========================================================= */

const getStatusInfo = (status) => {

  const normalized =
    String(status || "pending")
      .toLowerCase()
      .trim();


  const statusMap = {

    pending: {
      className: "pending",
      label: "Pending"
    },

    delivered: {
      className: "paid",
      label: "Delivered"
    },

    cancelled: {
      className: "cancelled",
      label: "Cancelled"
    }

  };


  return (
    statusMap[normalized] ||
    statusMap.pending
  );

};


/* =========================================================
   BUSINESS INFORMATION
   ========================================================= */

const renderBusiness = (deliveryNote) => {

  return `

    <div class="business-brand">

      ${
        deliveryNote.business_logo
          ? `
            <img
              src="${escapeHtml(deliveryNote.business_logo)}"
              class="business-logo"
              alt="Business Logo"
            >
          `
          : ""
      }

      <div class="business-name">
        ${escapeHtml(deliveryNote.business_name)}
      </div>

      ${
        deliveryNote.business_address
          ? `
            <div class="business-detail">
              ${escapeHtml(deliveryNote.business_address)}
            </div>
          `
          : ""
      }

      ${
        deliveryNote.business_phone
          ? `
            <div class="business-detail">
              ${escapeHtml(deliveryNote.business_phone)}
            </div>
          `
          : ""
      }

      ${
        deliveryNote.business_email
          ? `
            <div class="business-detail">
              ${escapeHtml(deliveryNote.business_email)}
            </div>
          `
          : ""
      }

      ${
        deliveryNote.business_tax_pin
          ? `
            <div class="business-detail">
              PIN: ${escapeHtml(deliveryNote.business_tax_pin)}
            </div>
          `
          : ""
      }

    </div>

  `;

};


/* =========================================================
   CLIENT INFORMATION
   ========================================================= */

const renderClient = (deliveryNote) => {

  return `

    <div class="party-box">

      <div class="party-label">
        DELIVER TO
      </div>

      <div class="party-name">
        ${escapeHtml(
          deliveryNote.client_name ||
          "Walk-in Customer"
        )}
      </div>

      ${
        deliveryNote.client_address
          ? `
            <div class="party-detail">
              ${escapeHtml(
                deliveryNote.client_address
              )}
            </div>
          `
          : ""
      }

      ${
        deliveryNote.client_phone
          ? `
            <div class="party-detail">
              ${escapeHtml(
                deliveryNote.client_phone
              )}
            </div>
          `
          : ""
      }

      ${
        deliveryNote.client_email
          ? `
            <div class="party-detail">
              ${escapeHtml(
                deliveryNote.client_email
              )}
            </div>
          `
          : ""
      }

      ${
        deliveryNote.client_tax_pin
          ? `
            <div class="party-detail">
              PIN: ${escapeHtml(
                deliveryNote.client_tax_pin
              )}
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

const renderItems = (items = []) => {

  if (!Array.isArray(items) || items.length === 0) {

    return `

      <tr>

        <td
          colspan="4"
          class="empty-items"
        >
          No items recorded
        </td>

      </tr>

    `;

  }


  return items.map((item) => `

    <tr>

      <td>

        <div class="item-name">
          ${escapeHtml(item.name)}
        </div>

        ${
          item.description
            ? `
              <div class="item-description">
                ${escapeHtml(
                  item.description
                )}
              </div>
            `
            : ""
        }

        ${
          item.sku
            ? `
              <div class="item-sku">
                SKU: ${escapeHtml(item.sku)}
              </div>
            `
            : ""
        }

      </td>

      <td>
        ${escapeHtml(item.unit || "-")}
      </td>

      <td class="text-right">
        ${escapeHtml(item.quantity)}
      </td>

    </tr>

  `).join("");

};


/* =========================================================
   DELIVERY NOTE TEMPLATE
   ========================================================= */

const deliveryNoteTemplate = (deliveryNote) => {

  const status =
    getStatusInfo(
      deliveryNote.status
    );


  const items =
    Array.isArray(deliveryNote.items)
      ? deliveryNote.items
      : [];


  return `

<!DOCTYPE html>

<html>

<head>

  <meta charset="UTF-8">

  <title>
    ${escapeHtml(
      deliveryNote.delivery_note_number
    )}
  </title>

  ${pdfStyles("delivery-note")}

  <style>

    /* =====================================================
       DELIVERY NOTE SPECIFIC
       ===================================================== */

    .document-meta {
      text-align: right;
    }


    .document-number {
      margin-top: 6px;
    }


    .party-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
      margin-top: 24px;
      margin-bottom: 22px;
    }


    .party-box {
      padding: 14px;
      background: var(--accent-soft);
      border-radius: 8px;
      border: 1px solid var(--border);
    }


    .party-label {
      font-size: 8px;
      font-weight: 700;
      letter-spacing: 1px;
      color: var(--accent);
      margin-bottom: 7px;
      text-transform: uppercase;
    }


    .party-name {
      font-size: 11px;
      font-weight: 700;
      color: var(--sienna);
      margin-bottom: 5px;
    }


    .party-detail {
      font-size: 8.5px;
      line-height: 1.5;
      color: var(--muted);
    }


    .details-box {
      margin-bottom: 22px;
      padding: 12px 14px;
      border-left: 3px solid var(--accent);
      background: var(--background);
    }


    .details-row {
      display: flex;
      justify-content: space-between;
      gap: 20px;
      font-size: 8.5px;
      margin-bottom: 5px;
    }


    .details-row:last-child {
      margin-bottom: 0;
    }


    .details-label {
      color: var(--muted);
      font-weight: 600;
    }


    .details-value {
      color: var(--text);
      font-weight: 600;
      text-align: right;
    }


    .document-notice {
      margin-bottom: 18px;
      padding: 12px 14px;
      background: var(--accent-soft);
      border-radius: 7px;
      border-left: 3px solid var(--accent);
    }


    .notice-title {
      font-size: 8px;
      font-weight: 700;
      letter-spacing: 0.7px;
      color: var(--accent);
      margin-bottom: 5px;
    }


    .notice-text {
      font-size: 8.5px;
      line-height: 1.5;
      color: var(--text);
    }


    .items-section {
      margin-top: 18px;
    }


    .section-title {
      font-size: 9px;
      font-weight: 700;
      color: var(--sienna);
      letter-spacing: 0.7px;
      margin-bottom: 8px;
      text-transform: uppercase;
    }


    .items-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 8.5px;
    }


    .items-table thead {
      background: var(--accent);
    }


    .items-table th {
      padding: 8px 7px;
      color: var(--white);
      font-size: 7.5px;
      font-weight: 700;
      letter-spacing: 0.6px;
      text-align: left;
      text-transform: uppercase;
    }


    .items-table th.text-right {
      text-align: right;
    }


    .items-table td {
      padding: 9px 7px;
      border-bottom: 1px solid var(--border);
      vertical-align: top;
      color: var(--text);
    }


    .items-table tbody tr:nth-child(even) {
      background: var(--background);
    }


    .item-name {
      font-weight: 600;
      color: var(--text);
    }


    .item-description {
      margin-top: 3px;
      font-size: 7.5px;
      line-height: 1.4;
      color: var(--muted);
    }


    .item-sku {
      margin-top: 3px;
      font-size: 7px;
      color: var(--muted);
    }


    .empty-items {
      text-align: center;
      padding: 20px;
      color: var(--muted);
    }


    .notes-section {
      margin-top: 22px;
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 14px;
    }


    .notes-box {
      padding: 12px;
      border: 1px solid var(--border);
      border-radius: 7px;
      background: var(--background);
    }


    .notes-title {
      font-size: 8px;
      font-weight: 700;
      letter-spacing: 0.7px;
      color: var(--sienna);
      margin-bottom: 6px;
      text-transform: uppercase;
    }


    .notes-text {
      font-size: 8px;
      line-height: 1.5;
      color: var(--muted);
      white-space: pre-line;
    }


    .signature-section {
      margin-top: 30px;
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 35px;
    }


    .signature-box {
      padding-top: 25px;
      border-top: 1px solid var(--text);
    }


    .signature-label {
      margin-top: 6px;
      font-size: 8px;
      color: var(--muted);
    }


    .footer-message {
      margin-top: 28px;
      padding-top: 12px;
      border-top: 1px solid var(--border);
      text-align: center;
      font-size: 8px;
      color: var(--muted);
    }

  </style>

</head>


<body>

  <div class="document">

    <!-- =================================================
         HEADER
         ================================================= -->

    <div class="document-header">

      ${renderBusiness(deliveryNote)}

      <div class="document-meta">

        <h1 class="document-title">
          DELIVERY NOTE
        </h1>

        <div class="document-number">

          ${escapeHtml(
            deliveryNote.delivery_note_number
          )}

          <br>

          ${formatDate(
            deliveryNote.delivery_date ||
            deliveryNote.created_at
          )}

        </div>

        <div class="status-badge ${status.className}">
          ${escapeHtml(status.label)}
        </div>

      </div>

    </div>


    <!-- =================================================
         CLIENT
         ================================================= -->

    <div class="party-grid">

      ${renderClient(deliveryNote)}

      <div class="party-box">

        <div class="party-label">
          DELIVERY DETAILS
        </div>

        <div class="party-detail">

          <strong>Delivery Note:</strong>
          ${escapeHtml(
            deliveryNote.delivery_note_number
          )}

        </div>

        <div class="party-detail">

          <strong>Delivery Date:</strong>
          ${formatDate(
            deliveryNote.delivery_date ||
            deliveryNote.created_at
          )}

        </div>

        ${
          deliveryNote.invoice_id
            ? `
              <div class="party-detail">

                <strong>Invoice Reference:</strong>
                ${escapeHtml(
                  deliveryNote.invoice_id
                )}

              </div>
            `
            : ""
        }

      </div>

    </div>


    <!-- =================================================
         NOTICE
         ================================================= -->

    <div class="document-notice">

      <div class="notice-title">
        DELIVERY NOTE
      </div>

      <div class="notice-text">
        This document confirms the goods supplied to the
        customer as listed below.
      </div>

    </div>


    <!-- =================================================
         ITEMS
         ================================================= -->

    <div class="items-section">

      <div class="section-title">
        Delivered Items
      </div>

      <table class="items-table">

        <thead>

          <tr>

            <th>
              DESCRIPTION
            </th>

            <th>
              UNIT
            </th>

            <th class="text-right">
              QTY
            </th>

          </tr>

        </thead>

        <tbody>

          ${renderItems(items)}

        </tbody>

      </table>

    </div>


    <!-- =================================================
         NOTES / TERMS
         ================================================= -->

    ${
      deliveryNote.notes ||
      deliveryNote.terms
        ? `
          <div class="notes-section">

            ${
              deliveryNote.notes
                ? `
                  <div class="notes-box">

                    <div class="notes-title">
                      Notes
                    </div>

                    <div class="notes-text">
                      ${escapeHtml(
                        deliveryNote.notes
                      )}
                    </div>

                  </div>
                `
                : `
                  <div></div>
                `
            }


            ${
              deliveryNote.terms
                ? `
                  <div class="notes-box">

                    <div class="notes-title">
                      Terms & Conditions
                    </div>

                    <div class="notes-text">
                      ${escapeHtml(
                        deliveryNote.terms
                      )}
                    </div>

                  </div>
                `
                : ""
            }

          </div>
        `
        : ""
    }


    <!-- =================================================
         SIGNATURES
         ================================================= -->

    <div class="signature-section">

      <div class="signature-box">

        <div class="signature-label">
          Prepared By
        </div>

      </div>


      <div class="signature-box">

        <div class="signature-label">
          Received By
        </div>

      </div>

    </div>


<!-- =================================================
     FOOTER
     ================================================= -->

<div class="footer-message">
  Generated by Clearform
</div>

<div class="document-footer">
  ${
    deliveryNote.business_name
      ? escapeHtml(deliveryNote.business_name)
      : ""
  }

  ${
    deliveryNote.business_phone
      ? ` · ${escapeHtml(deliveryNote.business_phone)}`
      : ""
  }

  ${
    deliveryNote.business_email
      ? ` · ${escapeHtml(deliveryNote.business_email)}`
      : ""
  }
</div>

  </div>

</body>

</html>

  `;

};


module.exports = {
  deliveryNoteTemplate
};