import { toast as sonnerToast } from "sonner";

type ToastType = "success" | "error" | "info" | "warning";

export function toast(type: ToastType, message: string) {
  return sonnerToast[type](message);
}
