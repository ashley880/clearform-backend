const {
  calculateDocumentTotals
} = require("./calculateDocumentTotals");

const items = [
  {
    name: "Bamburi Cement",
    quantity: 2,
    unit_price: 850
  },
  {
    name: "Sand",
    quantity: 1,
    unit_price: 1200
  }
];

const totals = calculateDocumentTotals({
  items,
  discount: 100,
  taxRate: 16
});

console.log(totals);