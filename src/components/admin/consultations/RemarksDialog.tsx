import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { consultationApi } from "@/lib/api/consultation";

const MAX = 2000;

interface RemarksDialogProps {
  /** The consultation being edited; null keeps the dialog closed. */
  consultation: { _id: string; name?: string; remarks?: string } | null;
  onClose: () => void;
  onSaved: (updated: any) => void;
}

/** Add or edit the single internal staff remark on a consultation lead. */
export function RemarksDialog({ consultation, onClose, onSaved }: RemarksDialogProps) {
  const queryClient = useQueryClient();
  const [remarks, setRemarks] = useState("");
  const open = !!consultation;
  // Keep showing the last lead while the dialog animates closed (title/name don't flicker).
  const [shown, setShown] = useState(consultation);
  if (consultation && consultation !== shown) setShown(consultation);
  const existing = shown?.remarks || "";

  useEffect(() => {
    if (open) setRemarks(existing);
  }, [open, existing]);

  const save = useMutation({
    mutationFn: (text: string) => consultationApi.updateRemarks(shown!._id, text),
    onSuccess: (res, text) => {
      toast.success(text ? "Remarks saved." : "Remarks cleared.");
      queryClient.invalidateQueries({ queryKey: ["adminConsultations"] });
      onSaved(res?.data?.data);
      onClose();
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || "Failed to save remarks."),
  });

  const trimmed = remarks.trim();
  const unchanged = trimmed === existing.trim();

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !save.isPending && onClose()}>
      <DialogContent className="sm:max-w-md bg-white">
        <DialogHeader>
          <DialogTitle>{existing ? "Edit Remarks" : "Add Remarks"}</DialogTitle>
          <DialogDescription>
            Internal note{shown?.name ? ` for ${shown.name}` : ""}. Only staff can see this.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-1.5">
          <Label htmlFor="consultation-remarks" className="text-xs font-semibold">
            Remarks
          </Label>
          <Textarea
            id="consultation-remarks"
            rows={5}
            maxLength={MAX}
            autoFocus
            placeholder="e.g. Called on Monday, customer wants a quote for 3 samples…"
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
          />
          <p className="text-[11px] text-muted-foreground text-right">{remarks.length}/{MAX}</p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={save.isPending}>
            Cancel
          </Button>
          <Button disabled={unchanged || save.isPending} onClick={() => save.mutate(trimmed)}>
            {save.isPending && <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />}
            {existing && !trimmed ? "Clear Remarks" : "Save Remarks"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
