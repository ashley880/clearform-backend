const puppeteer = require("puppeteer");


/* =========================================================
   GENERATE PDF FROM HTML
   ========================================================= */

const generatePdf = async (html) => {

  let browser;

  try {

    browser = await puppeteer.launch({
      headless: true,
      args: [
        "--no-sandbox",
        "--disable-setuid-sandbox"
      ]
    });


    const page = await browser.newPage();


    await page.setContent(
      html,
      {
        waitUntil: "networkidle0"
      }
    );


    const pdfBuffer = await page.pdf({

      format: "A4",

      printBackground: true,

      margin: {
        top: "18mm",
        right: "15mm",
        bottom: "18mm",
        left: "15mm"
      }

    });


    return pdfBuffer;

  } finally {

    if (browser) {
      await browser.close();
    }

  }

};


module.exports = {
  generatePdf
};