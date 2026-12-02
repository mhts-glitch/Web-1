import { NextResponse } from "next/server";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { z } from "zod";
import { getOrderByReference } from "@/lib/repository/orders";
import { getCountry, COMPANY } from "@/lib/constants";
import { formatMoney } from "@/lib/currency";

export const runtime = "nodejs";

const refSchema = z.string().regex(/^MTS-ORD-\d{4}-[A-HJ-NP-Z2-9]{8}$/);

/**
 * Branded pro-forma invoice. This is deliberately not a tax invoice: no payment
 * has been received when an order intent is created.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ reference: string }> }) {
  const { reference } = await params;
  if (!refSchema.safeParse(reference.toUpperCase()).success) {
    return NextResponse.json({ error: "Invalid reference" }, { status: 400 });
  }

  const found = await getOrderByReference(reference.toUpperCase());
  if (!found) return NextResponse.json({ error: "Order not found" }, { status: 404 });

  const { order, items } = found;
  const country = getCountry(order.countryCode);

  const pdf = await PDFDocument.create();
  const page = pdf.addPage([595.28, 841.89]); // A4
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const gold = rgb(0.72, 0.62, 0.4);
  const ink = rgb(0.09, 0.09, 0.11);
  const muted = rgb(0.42, 0.42, 0.45);

  let y = 792;
  const left = 56;

  page.drawText(COMPANY.name, { x: left, y, size: 17, font: bold, color: ink });
  y -= 16;
  page.drawText(`${COMPANY.location} · ${COMPANY.phoneDisplay} · ${COMPANY.email}`, {
    x: left,
    y,
    size: 8.5,
    font: regular,
    color: muted
  });

  y -= 34;
  page.drawText("PRO-FORMA INVOICE", { x: left, y, size: 20, font: bold, color: gold });
  y -= 18;
  page.drawText("This document is a reservation summary. It is not a receipt and not a tax invoice.", {
    x: left,
    y,
    size: 8.5,
    font: regular,
    color: muted
  });

  y -= 30;
  page.drawRectangle({ x: left, y: y - 74, width: 483, height: 74, color: rgb(0.96, 0.95, 0.92) });

  const meta: Array<[string, string]> = [
    ["Reference", order.reference],
    ["Issued", new Date(order.createdAt).toISOString().slice(0, 10)],
    ["Status", order.status],
    ["Customer", order.customerName],
    ["Phone", order.phone],
    ["Destination", `${order.city}, ${country.name}`],
    ["Payment method", order.paymentMethod]
  ];

  meta.forEach(([label, value], index) => {
    const column = index % 2;
    const row = Math.floor(index / 2);
    const x = left + 14 + column * 240;
    const rowY = y - 16 - row * 22;
    page.drawText(label.toUpperCase(), { x, y: rowY, size: 6.5, font: bold, color: muted });
    page.drawText(String(value).slice(0, 46), { x, y: rowY - 9, size: 9, font: regular, color: ink });
  });

  y -= 96;
  page.drawText("CONFIGURATION", { x: left, y, size: 7, font: bold, color: muted });
  y -= 14;

  for (const item of items) {
    const line = `${item.productSnapshot.name} · ${item.variantSnapshot.storage} · ${item.variantSnapshot.color} · ${
      item.variantSnapshot.condition === "brand-new" ? "Brand new" : "Certified pre-owned"
    } × ${item.quantity}`;
    page.drawText(line.slice(0, 78), { x: left, y, size: 9.5, font: regular, color: ink });
    page.drawText(formatMoney(item.unitPriceLocal * item.quantity, order.currency), {
      x: 430,
      y,
      size: 9.5,
      font: regular,
      color: ink
    });
    y -= 12;
    page.drawText(`SKU ${item.variantSnapshot.sku}`, { x: left, y, size: 7, font: regular, color: muted });
    y -= 18;
  }

  y -= 6;
  page.drawLine({ start: { x: left, y }, end: { x: 539, y }, thickness: 0.7, color: rgb(0.85, 0.85, 0.86) });
  y -= 18;

  const totals: Array<[string, string, boolean]> = [
    ["Devices", formatMoney(order.subtotalUsdCents / 100, "USD"), false],
    ["Delivery", order.shippingUsdCents === 0 ? "Included" : formatMoney(order.shippingUsdCents / 100, "USD"), false],
    [`Total (${order.currency})`, formatMoney(order.totalLocal, order.currency), true],
    ["USD equivalent", formatMoney(order.totalUsdCents / 100, "USD"), false],
    ["Exchange rate", `1 USD = ${order.unitsPerUsd} ${order.currency}`, false]
  ];

  for (const [label, value, strong] of totals) {
    page.drawText(label, { x: left + 260, y, size: strong ? 10.5 : 9, font: strong ? bold : regular, color: strong ? ink : muted });
    page.drawText(value, { x: 430, y, size: strong ? 10.5 : 9, font: strong ? bold : regular, color: strong ? ink : ink });
    y -= strong ? 20 : 15;
  }

  y -= 14;
  page.drawRectangle({ x: left, y: y - 96, width: 483, height: 96, color: rgb(0.98, 0.97, 0.94) });
  page.drawText("PAYMENT & VERIFICATION", { x: left + 14, y: y - 18, size: 7, font: bold, color: muted });
  const notes = [
    `1. Confirm the recipient name and amount with ${COMPANY.phoneDisplay} before any transfer.`,
    `2. Accepted methods for ${country.name}: ${country.paymentMethods.map((method) => method.name).join(", ")}.`,
    "3. We never ask for card numbers, mobile-money PINs, or one-time passwords.",
    `4. Delivery estimate: ${country.deliveryEta}. ${country.customsNote}`
  ];
  notes.forEach((note, index) => {
    page.drawText(note.slice(0, 96), { x: left + 14, y: y - 34 - index * 13, size: 8, font: regular, color: ink });
  });

  y -= 120;
  page.drawText(
    "Warranty: 12 months on brand-new devices and 6 months on certified pre-owned, per the accompanying warranty certificate.",
    { x: left, y, size: 7.5, font: regular, color: muted }
  );
  y -= 11;
  page.drawText(
    "Apple, iPhone, Samsung and Galaxy are trademarks of their respective owners. MAHANDI TECH SUPPLIERS is an independent retailer.",
    { x: left, y, size: 7.5, font: regular, color: muted }
  );

  const bytes = await pdf.save();
  return new NextResponse(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${order.reference}-proforma.pdf"`,
      "Cache-Control": "private, no-store"
    }
  });
}
