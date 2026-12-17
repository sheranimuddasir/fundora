import { Share2 } from "lucide-react";
import { useToast } from "../context/ToastContext";

export function ShareButton({ title, text, className = "btn btn--ghost btn--sm" }) {
  const toast = useToast();

  async function share() {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: title || "Fundora", text: text || "Take a look at this campaign on Fundora", url });
        return;
      }
      await navigator.clipboard.writeText(url);
      toast.success("Campaign link copied to your clipboard.");
    } catch (error) {
      if (error?.name !== "AbortError") toast.error("Could not share the link. Copy it from the address bar instead.");
    }
  }

  return (
    <button type="button" className={className} onClick={share}>
      <Share2 size={15} /> Share
    </button>
  );
}
