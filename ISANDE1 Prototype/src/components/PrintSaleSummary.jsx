import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

const money = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" });

export default function PrintSaleSummary({ sale }) {
  const [printing, setPrinting] = useState(false);
  useEffect(() => {
    if (!printing) return;
    const finish = () => setPrinting(false);
    document.body.classList.add("printing-sale-summary");
    window.addEventListener("afterprint", finish);
    const frame = requestAnimationFrame(() => window.print());
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("afterprint", finish);
      document.body.classList.remove("printing-sale-summary");
    };
  }, [printing]);
  return <>
    <button type="button" className="mt-3 min-h-11 rounded-card border border-gray-700 px-4 text-amber print:hidden" onClick={() => setPrinting(true)}>Print or save sales summary</button>
    {printing && createPortal(<section id="sale-summary-document">
      <h1>Justin’s Hobby Depot</h1><h2>Purchase summary</h2>
      <p>{sale.reference}</p>
      {sale.voidedAt && <p><strong>VOIDED — excluded from sales totals.</strong> {sale.voidReason}</p>}
      <p>{new Date(sale.createdAt).toLocaleString("en-PH", { timeZone: "Asia/Manila" })} · Philippine time</p>
      <table><thead><tr><th>Item</th><th>Qty</th><th>Unit price</th><th>Amount</th></tr></thead>
        <tbody>{sale.items.map((item) => <tr key={item.id}><td>{item.name}<br /><small>{item.sku}</small></td><td>{item.quantity}</td><td>{money.format(item.price)}</td><td>{money.format(Number(item.price) * item.quantity)}</td></tr>)}</tbody>
      </table>
      <p className="sale-summary-total">Total {money.format(sale.items.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0))}</p>
      <p>OneDepot transaction summary. Please retain the store-issued sales invoice.</p>
    </section>, document.body)}
  </>;
}
