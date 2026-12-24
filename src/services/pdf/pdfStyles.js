const pdfStyles = (documentType = "invoice") => {

  const themes = {

    invoice: {
      accent: "#E99E1C",
      accentSoft: "#FFF0E8"
    },

    quotation: {
      accent: "#FDCBB4",
      accentSoft: "#FFF4EE"
    },

    proforma: {
      accent: "#61196E",
      accentSoft: "#F4EAF6"
    },

    "credit-note": {
      accent: "#BF6BA1",
      accentSoft: "#F8EDF5"
    },

    "purchase-order": {
      accent: "#61196E",
      accentSoft: "#F4EAF6"
    },

    "delivery-note": {
      accent: "#E99E1C",
      accentSoft: "#FFF0E8"
    }

  };


  const theme =
    themes[documentType] ||
    themes.invoice;


  return `

<style>

@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Manrope:wght@500;600;700&display=swap');


/* =========================================================
   COLOR SYSTEM
   ========================================================= */

:root {

  --sienna: #852501;

  --gamboge: #E99E1C;

  --apricot: #FDCBB4;

  --eminence: #61196E;

  --sky-magenta: #BF6BA1;

  --background: #F8F6F4;

  --text: #24201F;

  --muted: #6F6864;

  --border: #D9D2CD;

  --white: #FFFFFF;


  /* Active document accent */

  --accent: ${theme.accent};

  --accent-soft: ${theme.accentSoft};

}


/* =========================================================
   BASE
   ========================================================= */

* {
  box-sizing: border-box;
}


body {

  margin: 0;

  background: var(--white);

  color: var(--text);

  font-family: "Inter", Arial, sans-serif;

  font-size: 10px;

  line-height: 1.5;

}


/* =========================================================
   HEADINGS
   ========================================================= */

h1,
h2,
h3,
.document-title,
.total-amount {

  font-family: "Manrope", Arial, sans-serif;

}


h1 {
  font-size: 28px;
  font-weight: 700;
}


h2 {
  font-size: 18px;
  font-weight: 600;
}


h3 {
  font-size: 14px;
  font-weight: 600;
}


/* =========================================================
   DOCUMENT
   ========================================================= */

.document {

  width: 100%;

  min-height: 257mm;

  display: flex;

  flex-direction: column;

  background: var(--white);

}


/* =========================================================
   HEADER
   ========================================================= */

.document-header {

  display: flex;

  justify-content: space-between;

  align-items: flex-start;

  gap: 30px;

  padding-bottom: 14px;

  border-bottom: 2px solid var(--accent);

}


.business-section {

  display: flex;

  align-items: flex-start;

}


.business-brand {

  display: flex;

  flex-direction: column;

  align-items: flex-start;

}


.business-logo {

  display: block;

  max-width: 120px;

  max-height: 55px;

  object-fit: contain;

}


.business-name {

  font-family: "Manrope", Arial, sans-serif;

  font-size: 18px;

  line-height: 1.2;

  font-weight: 700;

  color: var(--sienna);

}


.business-details {

  margin-top: 5px;

  color: var(--muted);

  font-size: 9px;

  line-height: 1.45;

}


.document-meta {

  text-align: right;

  padding-top: 1px;

}


.document-title {

  margin: 0;

  font-size: 27px;

  line-height: 1.1;

  font-weight: 700;

  color: var(--sienna);

}


.document-number {

  margin-top: 7px;

  font-size: 10px;

  line-height: 1.5;

  font-weight: 500;

  color: var(--muted);

}

/* =========================================================
   STATUS BADGE
   ========================================================= */

.status-badge {

  display: inline-block;

  margin-top: 7px;

  padding: 4px 9px;

  border-radius: 999px;

  font-size: 8px;

  font-weight: 600;

  letter-spacing: 0.5px;

  text-transform: uppercase;

  line-height: 1;

}


/* =========================================================
   STATUS VARIANTS
   ========================================================= */

.status-badge.pending {
  background: var(--accent-soft);
  color: var(--sienna);
}

.status-badge.issued {
  background: var(--accent-soft);
  color: var(--sienna);
}


.status-badge.partially-paid {

  background: #FFF4EE;

  color: var(--gamboge);

}


.status-badge.paid {

  background: #EAF6F0;

  color: #287A52;

}


.status-badge.cancelled {

  background: #FDECEC;

  color: #A33A3A;

}

.status-badge.accepted {

  background: #EAF6F0;

  color: #287A52;

}

.status-badge.rejected {

  background: #FDECEC;

  color: #A33A3A;

}


.status-badge.converted {

  background: #F4EAF6;

  color: var(--eminence);

}
  
/* =========================================================
   SECTION
   ========================================================= */

.section {

  margin-top: 20px;

}


.section-title {

  margin-bottom: 7px;

  font-family: "Inter", Arial, sans-serif;

  font-size: 9px;

  font-weight: 600;

  letter-spacing: 0.6px;

  text-transform: uppercase;

  color: var(--sienna);

}


/* =========================================================
   PARTY INFORMATION
   ========================================================= */

.party-grid {

  display: grid;

  grid-template-columns: 1fr 1fr;

  gap: 25px;

}


.party-box {

  padding: 11px;

  background: var(--background);

  border-radius: 4px;

}


.party-name {

  font-family: "Manrope", Arial, sans-serif;

  font-size: 11px;

  font-weight: 600;

}


.party-details {

  margin-top: 3px;

  color: var(--muted);

  font-size: 9px;

}


/* =========================================================
   TABLE
   ========================================================= */

.items-table {

  width: 100%;

  border-collapse: collapse;

  margin-top: 8px;

}


.items-table th {

  padding: 8px;

  background: var(--sienna);

  color: var(--white);

  font-family: "Inter", Arial, sans-serif;

  font-size: 8px;

  font-weight: 600;

  text-align: left;

}


.items-table td {

  padding: 8px;

  border-bottom: 1px solid var(--border);

  font-size: 9px;

}


.items-table tbody tr:nth-child(even) {

  background: var(--background);

}


/* =========================================================
   TOTALS
   ========================================================= */

.totals {

  width: 42%;

  margin-left: auto;

  margin-top: 14px;

}


.total-row {

  display: flex;

  justify-content: space-between;

  padding: 4px 0;

  color: var(--muted);

}


.total-row.final {

  margin-top: 5px;

  padding: 10px;

  background: var(--accent-soft);

  color: var(--sienna);

  font-family: "Manrope", Arial, sans-serif;

  font-size: 14px;

  font-weight: 700;

}


/* =========================================================
   NOTES
   ========================================================= */

.notes-box {

  margin-top: 20px;

}


.notes-title {

  font-size: 9px;

  font-weight: 600;

  text-transform: uppercase;

  color: var(--sienna);

}


.notes-content {

  margin-top: 5px;

  color: var(--muted);

  font-size: 9px;

  white-space: pre-line;

}


/* =========================================================
   FOOTER
   ========================================================= */

.document-footer {

  margin-top: auto;

  padding-top: 10px;

  border-top: 1px solid var(--border);

  text-align: center;

  color: var(--muted);

  font-size: 8px;

}


.thank-you {

  margin-bottom: 3px;

  font-family: "Manrope", Arial, sans-serif;

  font-weight: 600;

  color: var(--sienna);

}


</style>

`;

};


module.exports = pdfStyles;