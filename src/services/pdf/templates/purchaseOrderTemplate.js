const pdfStyles = require("../pdfStyles");


/* =========================================================
   HELPERS
   ========================================================= */

const escapeHtml = (value) => {

  if (
    value === null ||
    value === undefined
  ) {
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

  const amount =
    Number(value || 0);

  return `KSh ${amount.toLocaleString(
    "en-KE",
    {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }
  )}`;
};


const formatDate = (value) => {

  if (!value) {
    return "";
  }

  const date =
    new Date(value);

  if (
    Number.isNaN(
      date.getTime()
    )
  ) {
    return escapeHtml(value);
  }

  return date.toLocaleDateString(
    "en-GB",
    {
      day: "2-digit",
      month: "short",
      year: "numeric"
    }
  );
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

    accepted: {
      className: "accepted",
      label: "Accepted"
    },

    cancelled: {
      className: "cancelled",
      label: "Cancelled"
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

const renderBusiness = (purchaseOrder) => {

  return `

    <div class="business-section">

      <div class="business-brand">

        ${
          purchaseOrder.business_logo

            ? `

              <img
                src="${escapeHtml(
                  purchaseOrder.business_logo
                )}"
                class="business-logo"
                alt="Business logo"
              />

            `

            : `

              <div class="business-name">

                ${escapeHtml(
                  purchaseOrder.business_name
                )}

              </div>

            `
        }


        ${
          purchaseOrder.business_logo

            ? `

              <div class="business-name">

                ${escapeHtml(
                  purchaseOrder.business_name
                )}

              </div>

            `

            : ""
        }


        <div class="business-details">

          ${
            purchaseOrder.business_address

              ? `

                ${escapeHtml(
                  purchaseOrder.business_address
                )}

                <br>

              `

              : ""
          }


          ${
            purchaseOrder.business_phone

              ? `

                Tel:
                ${escapeHtml(
                  purchaseOrder.business_phone
                )}

                <br>

              `

              : ""
          }


          ${
            purchaseOrder.business_email

              ? `

                ${escapeHtml(
                  purchaseOrder.business_email
                )}

                <br>

              `

              : ""
          }


          ${
            purchaseOrder.business_tax_pin

              ? `

                PIN:
                ${escapeHtml(
                  purchaseOrder.business_tax_pin
                )}

              `

              : ""
          }

        </div>

      </div>

    </div>

  `;
};


/* =========================================================
   SUPPLIER
   ========================================================= */

const renderSupplier = (purchaseOrder) => {

  return `

    <div class="party-box">

      <div class="party-name">

        ${escapeHtml(
          purchaseOrder.supplier_name
        )}

      </div>


      <div class="party-details">

        ${
          purchaseOrder.supplier_address

            ? `

              ${escapeHtml(
                purchaseOrder.supplier_address
              )}

              <br>

            `

            : ""
        }


        ${
          purchaseOrder.supplier_phone

            ? `

              Tel:
              ${escapeHtml(
                purchaseOrder.supplier_phone
              )}

              <br>

            `

            : ""
        }


        ${
          purchaseOrder.supplier_email

            ? `

              ${escapeHtml(
                purchaseOrder.supplier_email
              )}

              <br>

            `

            : ""
        }


        ${
          purchaseOrder.supplier_tax_pin

            ? `

              PIN:
              ${escapeHtml(
                purchaseOrder.supplier_tax_pin
              )}

            `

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

  if (
    !Array.isArray(items) ||
    items.length === 0
  ) {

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


  return items
    .map((item) => {

      return `

        <tr>

          <td>

            <strong>

              ${escapeHtml(
                item.name
              )}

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

                    ${escapeHtml(
                      item.description
                    )}

                  </div>

                `

                : ""
            }

          </td>


          <td>

            ${escapeHtml(
              item.unit || ""
            )}

          </td>


          <td>

            ${Number(
              item.quantity || 0
            )}

          </td>


          <td>

            ${formatMoney(
              item.unit_price
            )}

          </td>


          <td
            style="text-align:right;"
          >

            ${formatMoney(
              item.line_total
            )}

          </td>

        </tr>

      `;

    })
    .join("");
};


/* =========================================================
   PURCHASE ORDER TEMPLATE
   ========================================================= */

const purchaseOrderTemplate = (purchaseOrder) => {

  const items =
    Array.isArray(
      purchaseOrder.items
    )
      ? purchaseOrder.items
      : [];


  const status =
    getStatusInfo(
      purchaseOrder.status
    );


  return `

<!DOCTYPE html>

<html>

<head>

  <meta charset="UTF-8">

  <title>

    ${escapeHtml(
      purchaseOrder.purchase_order_number
    )}

  </title>


  ${pdfStyles("purchase-order")}


  <style>

    /* =====================================================
       PURCHASE ORDER BRANDING
       ===================================================== */

    .document-header {

      border-bottom-color:
        var(--eminence);

    }


    .business-name {

      color:
        var(--sienna);

    }


    .document-title {

      color:
        var(--sienna);

    }


    .section-title,
    .notes-title {

      color:
        var(--sienna);

    }


    /* =====================================================
       PURCHASE ORDER INFORMATION
       ===================================================== */

    .party-box {

      background:
        #F4EAF6;

    }


    /* =====================================================
       PURCHASE ORDER NOTICE
       ===================================================== */

    .purchase-order-notice {

      margin-top: 14px;

      padding: 8px 10px;

      background:
        #F4EAF6;

      border-left:
        3px solid var(--eminence);

      color:
        var(--sienna);

      font-size: 8px;

      line-height: 1.45;

    }


    /* =====================================================
       PURCHASE ORDER TABLE
       ===================================================== */

    .items-table th {

      background:
        var(--eminence);

      color:
        var(--white);

    }


    /* =====================================================
       PURCHASE ORDER TOTAL
       ===================================================== */

    .total-row.final {

      background:
        #F4EAF6;

      color:
        var(--sienna);

    }


    /* =====================================================
       FOOTER
       ===================================================== */

    .thank-you {

      color:
        var(--sienna);

    }

  </style>

</head>


<body>


  <div class="document">


    <!-- ===================================================
         HEADER
         =================================================== -->

    <div class="document-header">


      ${renderBusiness(
        purchaseOrder
      )}


      <div class="document-meta">


        <h1 class="document-title">

          PURCHASE ORDER

        </h1>


        <div class="document-number">

          ${escapeHtml(
            purchaseOrder.purchase_order_number
          )}

          <br>

          ${formatDate(
            purchaseOrder.created_at
          )}

        </div>


        <div class="status-badge ${status.className}">

          ${escapeHtml(
            status.label
          )}

        </div>


      </div>


    </div>



    <!-- ===================================================
         SUPPLIER INFORMATION
         =================================================== -->

    <div class="section">


      <div class="party-grid">


        <!-- SUPPLIER -->

        <div>

          <div class="section-title">

            SUPPLIER

          </div>


          ${renderSupplier(
            purchaseOrder
          )}

        </div>



        <!-- PURCHASE ORDER DETAILS -->

        <div>

          <div class="section-title">

            PURCHASE ORDER DETAILS

          </div>


          <div class="party-box">


            <div class="party-details">


              <strong>

                Purchase Order Number

              </strong>

              <br>

              ${escapeHtml(
                purchaseOrder.purchase_order_number
              )}


              <br><br>


              <strong>

                Purchase Order Date

              </strong>

              <br>

              ${formatDate(
                purchaseOrder.created_at
              )}

            </div>


          </div>

        </div>


      </div>

    </div>



    <!-- ===================================================
         PURCHASE ORDER NOTICE
         =================================================== -->

    <div class="purchase-order-notice">


      <strong>

        PURCHASE ORDER

      </strong>


      <br>


      This document authorizes the supplier to provide
      the goods or services listed below according to
      the stated terms.

    </div>



    <!-- ===================================================
         ITEMS
         =================================================== -->

    <div class="section">


      <div class="section-title">

        ORDERED ITEMS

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


            <th
              style="text-align:right;"
            >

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

          ${formatMoney(
            purchaseOrder.subtotal
          )}

        </span>

      </div>



      ${
        Number(
          purchaseOrder.discount || 0
        ) > 0

          ? `

            <div class="total-row">

              <span>

                Discount

              </span>


              <span>

                - ${formatMoney(
                  purchaseOrder.discount
                )}

              </span>

            </div>

          `

          : ""
      }



      <div class="total-row">

        <span>

          Tax (
          ${Number(
            purchaseOrder.tax_rate || 0
          )}%)

        </span>


        <span>

          ${formatMoney(
            purchaseOrder.tax_amount
          )}

        </span>

      </div>



      <div class="total-row final">


        <span>

          TOTAL

        </span>


        <span class="total-amount">

          ${formatMoney(
            purchaseOrder.total
          )}

        </span>


      </div>


    </div>



    <!-- ===================================================
         NOTES
         =================================================== -->

    ${
      purchaseOrder.notes

        ? `

          <div class="notes-box">

            <div class="notes-title">

              NOTES

            </div>


            <div class="notes-content">

              ${escapeHtml(
                purchaseOrder.notes
              )}

            </div>

          </div>

        `

        : ""
    }



    <!-- ===================================================
         TERMS
         =================================================== -->

    ${
      purchaseOrder.terms

        ? `

          <div class="notes-box">

            <div class="notes-title">

              TERMS & CONDITIONS

            </div>


            <div class="notes-content">

              ${escapeHtml(
                purchaseOrder.terms
              )}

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
    purchaseOrder.business_name
      ? escapeHtml(purchaseOrder.business_name)
      : ""
  }

  ${
    purchaseOrder.business_phone
      ? ` · ${escapeHtml(purchaseOrder.business_phone)}`
      : ""
  }

  ${
    purchaseOrder.business_email
      ? ` · ${escapeHtml(purchaseOrder.business_email)}`
      : ""
  }

</div>


  </div>


</body>

</html>

  `;

};


module.exports = {
  purchaseOrderTemplate
};