import { redirect } from "next/navigation";

// The standalone Live Map page was retired; old links land on the business list.
export default function MapPage() {
  redirect("/businesses");
}
