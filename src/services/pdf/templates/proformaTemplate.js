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

    issued: {
      className: "issued",
      label: "Issued"
    },

    converted: {
      className: "converted",
      label: "Converted"
    },

    cancelled: {
      className: "cancelled",
      label: "Cancelled"
    },

    accepted: {
      className: "accepted",
      label: "Accepted"
    },

    rejected: {
      className: "rejected",
      label: "Rejected"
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

const renderBusiness = (proforma) => {

  return `
    <div class="business-section">

      <div class="business-brand">

        ${
          proforma.business_logo
            ? `
              <img
                src="${escapeHtml(proforma.business_logo)}"
                class="business-logo"
                alt="Business logo"
              />
            `
            : `
              <div class="business-name">
                ${escapeHtml(proforma.business_name)}
              </div>
            `
        }

        ${
          proforma.business_logo
            ? `
              <div class="business-name">
                ${escapeHtml(proforma.business_name)}
              </div>
            `
            : ""
        }

        <div class="business-details">

          ${
            proforma.business_address
              ? `${escapeHtml(proforma.business_address)}<br>`
              : ""
          }

          ${
            proforma.business_phone
              ? `Tel: ${escapeHtml(proforma.business_phone)}<br>`
              : ""
          }

          ${
            proforma.business_email
              ? `${escapeHtml(proforma.business_email)}<br>`
              : ""
          }

          ${
            proforma.business_tax_pin
              ? `PIN: ${escapeHtml(proforma.business_tax_pin)}`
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

const renderClient = (proforma) => {

  return `
    <div class="party-box">

      <div class="party-name">
        ${escapeHtml(proforma.client_name)}
      </div>

      <div class="party-details">

        ${
          proforma.client_address
            ? `${escapeHtml(proforma.client_address)}<br>`
            : ""
        }

        ${
          proforma.client_phone
            ? `Tel: ${escapeHtml(proforma.client_phone)}<br>`
            : ""
        }

        ${
          proforma.client_email
            ? `${escapeHtml(proforma.client_email)}<br>`
            : ""
        }

        ${
          proforma.client_tax_pin
            ? `PIN: ${escapeHtml(proforma.client_tax_pin)}`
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
   PROFORMA TEMPLATE
   ========================================================= */

const proformaTemplate = (proforma) => {

  const items = Array.isArray(proforma.items)
    ? proforma.items
    : [];


  return `

<!DOCTYPE html>

<html>

<head>

  <meta charset="UTF-8">

  <title>
    ${escapeHtml(proforma.proforma_number)}
  </title>


  ${pdfStyles("proforma")}


  <style>

    /* =====================================================
   PROFORMA BRANDING
   ===================================================== */

.document-header {
  border-bottom-color: var(--eminence);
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

/* =====================================================
   PROFORMA SECTIONS
   ===================================================== */

.section-title,
.notes-title {
  color: var(--sienna);
}


/* =====================================================
   PROFORMA INFORMATION BOXES
   ===================================================== */

.party-box {
  background: #F4EAF6;
}


/* =====================================================
   PROFORMA TABLE
   ===================================================== */

.items-table th {
  background: var(--eminence);
  color: var(--white);
}


/* =====================================================
   PROFORMA TOTAL
   ===================================================== */

.total-row.final {
  background: #F4EAF6;
  color: var(--sienna);
}


/* =====================================================
   PROFORMA FOOTER
   ===================================================== */

.thank-you {
  color: var(--sienna);
}


/* =====================================================
   PROFORMA NOTICE
   ===================================================== */

.proforma-notice {

  margin-top: 14px;

  padding: 8px 10px;

  background: #F4EAF6;

  border-left: 3px solid var(--eminence);

  color: var(--sienna);

  font-size: 8px;

  line-height: 1.45;
}


  </style>

</head>


<body>

  <div class="document">


    <!-- ===================================================
         HEADER
         =================================================== -->

    <div class="document-header">

      ${renderBusiness(proforma)}


      <div class="document-meta">

        <h1 class="document-title">
          PROFORMA INVOICE
        </h1>


         <div class="document-number">

          ${escapeHtml(proforma.proforma_number)}

          <br>

          ${formatDate(proforma.created_at)}

          <br>

         <div class="status-badge ${getStatusInfo(proforma.status).className}">
  ${escapeHtml(
    getStatusInfo(proforma.status).label
  )}
</div>

         </div>

      </div>

    </div>



    <!-- ===================================================
         BILLING INFORMATION
         =================================================== -->

    <div class="section">

      <div class="party-grid">


        <!-- BILL TO -->

        <div>

          <div class="section-title">
            BILL TO
          </div>

          ${renderClient(proforma)}

        </div>



        <!-- PROFORMA DETAILS -->

        <div>

          <div class="section-title">
            PROFORMA DETAILS
          </div>


          <div class="party-box">

            <div class="party-details">

              <strong>
                Proforma Number
              </strong>

              <br>

              ${escapeHtml(proforma.proforma_number)}

              <br><br>


              <strong>
                Proforma Date
              </strong>

              <br>

              ${formatDate(proforma.created_at)}

            </div>

          </div>

        </div>


      </div>

    </div>



    <!-- ===================================================
         PROFORMA NOTICE
         =================================================== -->

    <div class="proforma-notice">

      <strong>
        PROFORMA INVOICE
      </strong>

      <br>

      This document is a preliminary invoice and is not a
      final tax invoice.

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
          ${formatMoney(proforma.subtotal)}
        </span>

      </div>


      ${
        Number(proforma.discount || 0) > 0
          ? `

            <div class="total-row">

              <span>
                Discount
              </span>

              <span>
                - ${formatMoney(proforma.discount)}
              </span>

            </div>

          `
          : ""
      }


      <div class="total-row">

        <span>
          Tax (${Number(proforma.tax_rate || 0)}%)
        </span>

        <span>
          ${formatMoney(proforma.tax_amount)}
        </span>

      </div>


      <div class="total-row final">

        <span>
          TOTAL
        </span>

        <span class="total-amount">
          ${formatMoney(proforma.total)}
        </span>

      </div>


    </div>



    <!-- ===================================================
         NOTES
         =================================================== -->

    ${
      proforma.notes
        ? `

          <div class="notes-box">

            <div class="notes-title">
              NOTES
            </div>

            <div class="notes-content">
              ${escapeHtml(proforma.notes)}
            </div>

          </div>

        `
        : ""
    }



    <!-- ===================================================
         TERMS
         =================================================== -->

    ${
      proforma.terms
        ? `

          <div class="notes-box">

            <div class="notes-title">
              TERMS & CONDITIONS
            </div>

            <div class="notes-content">
              ${escapeHtml(proforma.terms)}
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
    proforma.business_name
      ? escapeHtml(proforma.business_name)
      : ""
  }

  ${
    proforma.business_phone
      ? ` · ${escapeHtml(proforma.business_phone)}`
      : ""
  }

  ${
    proforma.business_email
      ? ` · ${escapeHtml(proforma.business_email)}`
      : ""
  }

</div>


  </div>

</body>

</html>

  `;

};


module.exports = {
  proformaTemplate
};