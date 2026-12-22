export const instant = false;
import BuyerInvoiceClient from "./BuyerInvoiceClient";

export default async function BuyerInvoicePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <BuyerInvoiceClient invoiceId={id} />;
}