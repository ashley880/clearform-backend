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

    partially_paid: {
      className: "partially-paid",
      label: "Partially Paid"
    },

    paid: {
      className: "paid",
      label: "Paid"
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
  
        <div class="business-brand">
  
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
  
      </div>
  
    `;
  
  };


/* =========================================================
   CLIENT
   ========================================================= */

const renderClient = (invoice) => {

  return `

    <div class="party-box">

      <div class="party-name">
        ${escapeHtml(invoice.client_name)}
      </div>

      <div class="party-details">

        ${
          invoice.client_address
            ? `${escapeHtml(invoice.client_address)}<br>`
            : ""
        }

        ${
          invoice.client_phone
            ? `Tel: ${escapeHtml(invoice.client_phone)}<br>`
            : ""
        }

        ${
          invoice.client_email
            ? `${escapeHtml(invoice.client_email)}<br>`
            : ""
        }

        ${
          invoice.client_tax_pin
            ? `PIN: ${escapeHtml(invoice.client_tax_pin)}`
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
   INVOICE TEMPLATE
   ========================================================= */

const invoiceTemplate = (invoice) => {

  const items = Array.isArray(invoice.items)
    ? invoice.items
    : [];


  return `

<!DOCTYPE html>

<html>

<head>

  <meta charset="UTF-8">

  <title>
    ${escapeHtml(invoice.invoice_number)}
  </title>

  ${pdfStyles("invoice")}

</head>


<body>

  <div class="document">


    <!-- ===================================================
         HEADER
         =================================================== -->

    <div class="document-header">

      ${renderBusiness(invoice)}


      <div class="document-meta">

  <h1 class="document-title">
    INVOICE
  </h1>


  <div class="document-number">

    ${escapeHtml(invoice.invoice_number)}

    <br>

    ${formatDate(invoice.invoice_date)}

  </div>


  <div class="status-badge ${getStatusInfo(invoice.payment_status).className}">

    ${escapeHtml(
      getStatusInfo(invoice.payment_status).label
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

          ${renderClient(invoice)}

        </div>


        <div>

          <div class="section-title">
            INVOICE DETAILS
          </div>

         <div class="party-box">

  <div class="party-details">

    <strong>
      Invoice Number
    </strong>

    <br>

    ${escapeHtml(invoice.invoice_number)}

    <br><br>


    <strong>
      Invoice Date
    </strong>

    <br>

    ${formatDate(invoice.invoice_date)}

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
          ${formatMoney(invoice.subtotal)}
        </span>

      </div>


      ${
        Number(invoice.discount || 0) > 0
          ? `
            <div class="total-row">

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

        <span class="total-amount">
          ${formatMoney(invoice.total)}
        </span>

      </div>


    </div>



    <!-- ===================================================
         NOTES
         =================================================== -->

    ${
      invoice.notes
        ? `

          <div class="notes-box">

            <div class="notes-title">
              NOTES
            </div>

            <div class="notes-content">
              ${escapeHtml(invoice.notes)}
            </div>

          </div>

        `
        : ""
    }



    <!-- ===================================================
         TERMS
         =================================================== -->

    ${
      invoice.terms
        ? `

          <div class="notes-box">

            <div class="notes-title">
              TERMS & CONDITIONS
            </div>

            <div class="notes-content">
              ${escapeHtml(invoice.terms)}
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

  </div>

</body>

</html>

  `;

};


module.exports = {
  invoiceTemplate
};