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
   BUSINESS HEADER
   ========================================================= */

const renderBusiness = (creditNote) => {

  return `

    <div class="business-section">

      <div class="business-brand">

        ${
          creditNote.business_logo

            ? `

              <img
                src="${escapeHtml(
                  creditNote.business_logo
                )}"
                class="business-logo"
                alt="Business logo"
              />

            `

            : `

              <div class="business-name">

                ${escapeHtml(
                  creditNote.business_name
                )}

              </div>

            `
        }


        ${
          creditNote.business_logo

            ? `

              <div class="business-name">

                ${escapeHtml(
                  creditNote.business_name
                )}

              </div>

            `

            : ""
        }


        <div class="business-details">

          ${
            creditNote.business_address
              ? `
                ${escapeHtml(
                  creditNote.business_address
                )}
                <br>
              `
              : ""
          }


          ${
            creditNote.business_phone
              ? `
                Tel:
                ${escapeHtml(
                  creditNote.business_phone
                )}
                <br>
              `
              : ""
          }


          ${
            creditNote.business_email
              ? `
                ${escapeHtml(
                  creditNote.business_email
                )}
                <br>
              `
              : ""
          }


          ${
            creditNote.business_tax_pin
              ? `
                PIN:
                ${escapeHtml(
                  creditNote.business_tax_pin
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
   CLIENT
   ========================================================= */

const renderClient = (creditNote) => {

  return `

    <div class="party-box">

      <div class="party-name">

        ${escapeHtml(
          creditNote.client_name ||
          "Walk-in Customer"
        )}

      </div>


      <div class="party-details">

        ${
          creditNote.client_address
            ? `
              ${escapeHtml(
                creditNote.client_address
              )}
              <br>
            `
            : ""
        }


        ${
          creditNote.client_phone
            ? `
              Tel:
              ${escapeHtml(
                creditNote.client_phone
              )}
              <br>
            `
            : ""
        }


        ${
          creditNote.client_email
            ? `
              ${escapeHtml(
                creditNote.client_email
              )}
              <br>
            `
            : ""
        }


        ${
          creditNote.client_tax_pin
            ? `
              PIN:
              ${escapeHtml(
                creditNote.client_tax_pin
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
          colspan="4"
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


          <td
            style="text-align:right;"
          >

            ${Number(
              item.quantity || 0
            )}

          </td>


          <td
            style="text-align:right;"
          >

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
   CREDIT NOTE TEMPLATE
   ========================================================= */

const creditNoteTemplate = ({
  creditNote,
  invoice
}) => {

  const items =
    Array.isArray(
      creditNote.items
    )
      ? creditNote.items
      : [];


  return `

<!DOCTYPE html>

<html>

<head>

  <meta charset="UTF-8">


  <title>

    ${escapeHtml(
      creditNote.credit_note_number
    )}

  </title>


  ${pdfStyles("credit-note")}


  <style>


    /* =====================================================
       CREDIT NOTE BRANDING
       ===================================================== */

    .document-header {

      border-bottom-color:
        var(--sky-magenta);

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
       CREDIT NOTE INFORMATION
       ===================================================== */

    .credit-reference {

      display: grid;

      grid-template-columns:
        1fr 1fr;

      gap: 25px;

    }


    .credit-box {

      padding: 11px;

      background:
        var(--accent-soft);

      border-left:
        3px solid var(--sky-magenta);

      border-radius: 3px;

    }


    .credit-box-title {

      margin-bottom: 5px;

      font-size: 8px;

      font-weight: 600;

      letter-spacing: 0.6px;

      text-transform: uppercase;

      color:
        var(--sienna);

    }


    .credit-box-value {

      font-family:
        "Manrope",
        Arial,
        sans-serif;

      font-size: 11px;

      font-weight: 600;

      color:
        var(--text);

    }


    .credit-box-details {

      margin-top: 3px;

      color:
        var(--muted);

      font-size: 8px;

      line-height: 1.5;

    }


    /* =====================================================
       REASON FOR CREDIT
       ===================================================== */

    .credit-reason {

      margin-top: 18px;

      padding: 11px 13px;

      background:
        var(--accent-soft);

      border-left:
        3px solid var(--sky-magenta);

      border-radius: 3px;

    }


    .credit-reason-title {

      margin-bottom: 4px;

      font-size: 8px;

      font-weight: 600;

      letter-spacing: 0.6px;

      text-transform: uppercase;

      color:
        var(--sienna);

    }


    .credit-reason-text {

      color:
        var(--text);

      font-size: 9px;

      line-height: 1.5;

    }


    /* =====================================================
       CREDIT NOTE TABLE
       ===================================================== */

    .items-table {

      margin-top: 8px;

    }


    .items-table th {

      background:
        var(--sky-magenta);

      color:
        var(--white);

    }


    .items-table td {

      padding:
        8px;

    }


    /* =====================================================
       CREDIT TOTAL
       ===================================================== */

    .total-row.final {

      background:
        var(--accent-soft);

      color:
        var(--sienna);

      border-left:
        3px solid var(--sky-magenta);

    }


    /* =====================================================
       NOTES
       ===================================================== */

    .notes-box {

      margin-top: 18px;

      padding-top: 10px;

      border-top:
        1px solid var(--border);

    }


    .notes-title {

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
        creditNote
      )}


      <div class="document-meta">


        <h1 class="document-title">

          CREDIT NOTE

        </h1>


        <div class="document-number">

  ${escapeHtml(
    creditNote.credit_note_number
  )}

  <br>

  ${formatDate(
    creditNote.created_at
  )}

</div>

<div class="status-badge issued">

  ISSUED

</div>


      </div>


    </div>



    <!-- ===================================================
         CREDIT NOTE / CUSTOMER INFORMATION
         =================================================== -->

    <div class="section">


      <div class="credit-reference">


        <!-- ISSUED TO -->

        <div>

          <div class="section-title">

            ISSUED TO

          </div>


          ${renderClient(
            creditNote
          )}

        </div>



        <!-- ORIGINAL INVOICE -->

        <div>

          <div class="section-title">

            ORIGINAL INVOICE

          </div>


          <div class="credit-box">


            <div class="credit-box-title">

              Invoice Number

            </div>


            <div class="credit-box-value">

              ${escapeHtml(
                invoice?.invoice_number ||
                ""
              )}

            </div>


            <div class="credit-box-details">

              Invoice Date:
              ${formatDate(
                invoice?.created_at
              )}

            </div>


          </div>

        </div>


      </div>


    </div>



    <!-- ===================================================
         REASON FOR CREDIT
         =================================================== -->

    <div class="credit-reason">


      <div class="credit-reason-title">

        REASON FOR CREDIT

      </div>


      <div class="credit-reason-text">

        ${escapeHtml(
          creditNote.reason
        )}

      </div>


    </div>



    <!-- ===================================================
         ITEMS
         =================================================== -->

    <div class="section">


      <div class="section-title">

        CREDITED ITEMS

      </div>


      <table class="items-table">


        <thead>

          <tr>

            <th>

              DESCRIPTION

            </th>


            <th
              style="text-align:right;"
            >

              QTY

            </th>


            <th
              style="text-align:right;"
            >

              PRICE

            </th>


            <th
              style="text-align:right;"
            >

              CREDIT

            </th>

          </tr>

        </thead>


        <tbody>

          ${renderItems(
            items
          )}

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
            creditNote.subtotal
          )}

        </span>

      </div>



      ${
        Number(
          creditNote.discount || 0
        ) > 0

          ? `

            <div class="total-row">

              <span>

                Discount

              </span>


              <span>

                - ${formatMoney(
                  creditNote.discount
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
            creditNote.tax_rate || 0
          )}%)

        </span>


        <span>

          ${formatMoney(
            creditNote.tax_amount
          )}

        </span>

      </div>



      <div class="total-row final">


        <span>

          CREDIT TOTAL

        </span>


        <span class="total-amount">

          ${formatMoney(
            creditNote.total
          )}

        </span>


      </div>


    </div>



    <!-- ===================================================
         NOTES
         =================================================== -->

    ${
      creditNote.notes

        ? `

          <div class="notes-box">


            <div class="notes-title">

              NOTES / TERMS

            </div>


            <div class="notes-content">

              ${escapeHtml(
                creditNote.notes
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
    Credit issued against
    ${escapeHtml(invoice?.invoice_number || "")}
  </div>

  <div>
    Generated by Clearform
  </div>

  ${
    creditNote.business_name
      ? escapeHtml(creditNote.business_name)
      : ""
  }

  ${
    creditNote.business_phone
      ? ` · ${escapeHtml(creditNote.business_phone)}`
      : ""
  }

  ${
    creditNote.business_email
      ? ` · ${escapeHtml(creditNote.business_email)}`
      : ""
  }

</div>


  </div>


</body>

</html>

  `;

};


module.exports = creditNoteTemplate;