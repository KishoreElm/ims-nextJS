import EditPurchaseForm from "./EditPurchaseForm";

export default function EditPurchasePage({
  params,
}: {
  params: { id: string };
}) {
  return <EditPurchaseForm id={params.id} />;
}
