import { requireUser } from "@/lib/auth";
import { WishlistGrid } from "@/components/account/wishlist-grid";

export default async function WishlistPage() {
  await requireUser("/account/wishlist");
  return (
    <div>
      <h2 className="text-[17px] font-medium text-ivory">Wishlist</h2>
      <p className="mt-1 text-[13px] text-ivory/40">Saved devices, ready when you are. Stored on this device and synced when signed in.</p>
      <WishlistGrid />
    </div>
  );
}