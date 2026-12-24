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

    accepted: {
      className: "accepted",
      label: "Accepted"
    },

    rejected: {
      className: "rejected",
      label: "Rejected"
    },

    converted: {
      className: "converted",
      label: "Converted"
    }

  };

  return (
    statusMap[normalized] ||
    statusMap.pending
  );

};

/* =========================================================
   BUSINESS HEADER
   ========================================================= */

   const renderBusiness = (quotation) => {

    return `
  
      <div class="business-section">
  
        <div class="business-brand">
  
          ${
            quotation.business_logo
              ? `
                <img
                  src="${escapeHtml(quotation.business_logo)}"
                  class="business-logo"
                  alt="Business logo"
                />
              `
              : `
                <div class="business-name">
                  ${escapeHtml(quotation.business_name)}
                </div>
              `
          }
  
          ${
            quotation.business_logo
              ? `
                <div class="business-name">
                  ${escapeHtml(quotation.business_name)}
                </div>
              `
              : ""
          }
  
          <div class="business-details">
  
            ${
              quotation.business_address
                ? `${escapeHtml(quotation.business_address)}<br>`
                : ""
            }
  
            ${
              quotation.business_phone
                ? `Tel: ${escapeHtml(quotation.business_phone)}<br>`
                : ""
            }
  
            ${
              quotation.business_email
                ? `${escapeHtml(quotation.business_email)}<br>`
                : ""
            }
  
            ${
              quotation.business_tax_pin
                ? `PIN: ${escapeHtml(quotation.business_tax_pin)}`
                : ""
            }
  
          </div>
  
        </div>
  
      </div>
  
    `;
  
  };


/* =========================================================
   CLIENT
   ========================================================= */

const renderClient = (quotation) => {

  return `

    <div class="party-box">

      <div class="party-name">
        ${escapeHtml(quotation.client_name)}
      </div>

      <div class="party-details">

        ${
          quotation.client_address
            ? `${escapeHtml(quotation.client_address)}<br>`
            : ""
        }

        ${
          quotation.client_phone
            ? `Tel: ${escapeHtml(quotation.client_phone)}<br>`
            : ""
        }

        ${
          quotation.client_email
            ? `${escapeHtml(quotation.client_email)}<br>`
            : ""
        }

        ${
          quotation.client_tax_pin
            ? `PIN: ${escapeHtml(quotation.client_tax_pin)}`
            : ""
        }

      </div>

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

        <td
          colspan="5"
          style="text-align:center;"
        >
          No items recorded
        </td>

      </tr>

    `;

  }


  return items.map((item) => {

    return `

      <tr>

        <td>

          <strong>
            ${escapeHtml(item.name)}
          </strong>

          ${
            item.description
              ? `
                <div
                  style="
                    margin-top:2px;
                    color:#6F6864;
                    font-size:8px;
                  "
                >
                  ${escapeHtml(item.description)}
                </div>
              `
              : ""
          }

        </td>

        <td>
          ${escapeHtml(item.unit || "")}
        </td>

        <td>
          ${Number(item.quantity || 0)}
        </td>

        <td>
          ${formatMoney(item.unit_price)}
        </td>

        <td style="text-align:right;">
          ${formatMoney(item.line_total)}
        </td>

      </tr>

    `;

  }).join("");

};


/* =========================================================
   QUOTATION TEMPLATE
   ========================================================= */

const quotationTemplate = (quotation) => {

  const items = Array.isArray(quotation.items)
    ? quotation.items
    : [];


  return `

<!DOCTYPE html>

<html>

<head>

  <meta charset="UTF-8">

  <title>
    ${escapeHtml(quotation.quotation_number)}
  </title>

  ${pdfStyles("quotation")}


  <style>

/* =========================================================
   QUOTATION BRANDING
   ========================================================= */

.document-header {
  border-bottom-color: var(--apricot);
}


.business-brand {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
}


.business-name {
  color: var(--sienna);
}


.document-title {
  color: var(--sienna);
}


/* =========================================================
   QUOTATION SECTIONS
   ========================================================= */

.section-title,
.notes-title {
  color: var(--sienna);
}


/* =========================================================
   QUOTATION INFORMATION BOXES
   ========================================================= */

.party-box {
  background: #FFF5F0;
}


/* =========================================================
   QUOTATION TABLE
   ========================================================= */

.items-table th {
  background: var(--apricot);
  color: var(--sienna);
}


/* =========================================================
   QUOTATION TOTAL
   ========================================================= */

.total-row.final {
  background: #FFF0E8;
  color: var(--sienna);
}


/* =========================================================
   QUOTATION FOOTER
   ========================================================= */

.thank-you {
  color: var(--sienna);
}

</style>

</head>

<body>

  <div class="document">


    <!-- ===================================================
         HEADER
         =================================================== -->

    <div class="document-header">

      ${renderBusiness(quotation)}


      <div class="document-meta">

  <h1 class="document-title">
    QUOTATION
  </h1>


  <div class="document-number">

    ${escapeHtml(quotation.quotation_number)}

    <br>

    ${formatDate(quotation.quotation_date)}

    ${
      quotation.valid_until
        ? `
          <br>
          Valid until ${formatDate(quotation.valid_until)}
        `
        : ""
    }

  </div>


  <div class="status-badge ${getStatusInfo(quotation.status).className}">

    ${escapeHtml(
      getStatusInfo(quotation.status).label
    )}

  </div>

</div>

    </div>



    <!-- ===================================================
         BILLING INFORMATION
         =================================================== -->

    <div class="section">

      <div class="party-grid">


        <div>

          <div class="section-title">
            BILL TO
          </div>

          ${renderClient(quotation)}

        </div>


        <div>

          <div class="section-title">
            QUOTATION DETAILS
          </div>

          <div class="party-box">

            <div class="party-details">

              <strong>
                Quotation Number
              </strong>

              <br>

              ${escapeHtml(quotation.quotation_number)}

              <br><br>


              <strong>
                Quotation Date
              </strong>

              <br>

              ${formatDate(quotation.quotation_date)}

              <br><br>


              <strong>
                Valid Until
              </strong>

              <br>

              ${formatDate(quotation.valid_until)}

            </div>

          </div>

        </div>


      </div>

    </div>

    <!-- ===================================================
         ITEMS
         =================================================== -->

    <div class="section">

      <div class="section-title">
        ITEMS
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

            <th>
              QTY
            </th>

            <th>
              UNIT PRICE
            </th>

            <th style="text-align:right;">
              TOTAL
            </th>

          </tr>

        </thead>


        <tbody>

          ${renderItems(items)}

        </tbody>

      </table>

    </div>



    <!-- ===================================================
         TOTALS
         =================================================== -->

    <div class="totals">


      <div class="total-row">

        <span>
          Subtotal
        </span>

        <span>
          ${formatMoney(quotation.subtotal)}
        </span>

      </div>


      ${
        Number(quotation.discount || 0) > 0
          ? `
            <div class="total-row">

              <span>
                Discount
              </span>

              <span>
                - ${formatMoney(quotation.discount)}
              </span>

            </div>
          `
          : ""
      }


      <div class="total-row">

        <span>
          Tax (${Number(quotation.tax_rate || 0)}%)
        </span>

        <span>
          ${formatMoney(quotation.tax_amount)}
        </span>

      </div>


      <div class="total-row final">

        <span>
          TOTAL
        </span>

        <span class="total-amount">
          ${formatMoney(quotation.total)}
        </span>

      </div>


    </div>

    <!-- ===================================================
         NOTES
         =================================================== -->

    ${
      quotation.notes
        ? `

          <div class="notes-box">

            <div class="notes-title">
              NOTES
            </div>

            <div class="notes-content">
              ${escapeHtml(quotation.notes)}
            </div>

          </div>

        `
        : ""
    }



    <!-- ===================================================
         TERMS
         =================================================== -->

    ${
      quotation.terms
        ? `

          <div class="notes-box">

            <div class="notes-title">
              TERMS & CONDITIONS
            </div>

            <div class="notes-content">
              ${escapeHtml(quotation.terms)}
            </div>

          </div>

        `
        : ""
    }



 <!-- ===================================================
     FOOTER
     =================================================== -->

<div class="document-footer">

  <div class="thank-you">
    Generated by Clearform
  </div>

  ${
    quotation.business_name
      ? escapeHtml(quotation.business_name)
      : ""
  }

  ${
    quotation.business_phone
      ? ` · ${escapeHtml(quotation.business_phone)}`
      : ""
  }

  ${
    quotation.business_email
      ? ` · ${escapeHtml(quotation.business_email)}`
      : ""
  }

</div>

  </div>

</body>

</html>

  `;

};


module.exports = {
  quotationTemplate
};