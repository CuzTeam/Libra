"use client";

import * as React from "react";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { XIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * The one modal surface in the app.
 *
 * Both the search palette and the about card open through it, so focus is
 * trapped, Escape closes, the page behind stops scrolling and focus returns to
 * whatever opened the dialog. Bring your own panel layout through `className`.
 */
const Modal = ({
  open,
  onOpenChange,
  title,
  description,
  placement = "center",
  initialFocus,
  showClose = false,
  className,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Accessible name; rendered as the dialog title, visually hidden by default. */
  title: string;
  description?: string;
  placement?: "center" | "top";
  initialFocus?: React.RefObject<HTMLElement | null>;
  showClose?: boolean;
  className?: string;
  children: React.ReactNode;
}) => {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange} modal>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop
          data-slot="modal-backdrop"
          className="fixed inset-0 z-[80] overflow-hidden overscroll-contain bg-black/45 backdrop-blur-md transition-opacity duration-150 ease-craft-out data-ending-style:opacity-0 data-starting-style:opacity-0"
        />
        <DialogPrimitive.Popup
          data-slot="modal-popup"
          aria-modal="true"
          initialFocus={initialFocus}
          className={cn(
            "fixed z-[80] flex flex-col overscroll-contain outline-none",
            "transition-[opacity,scale] duration-200 ease-craft-out data-starting-style:scale-[0.98] data-starting-style:opacity-0 data-ending-style:scale-[0.99] data-ending-style:opacity-0 data-ending-style:duration-150 data-ending-style:ease-craft-in",
            placement === "center"
              ? "left-1/2 top-1/2 w-[calc(100%-1.5rem)] -translate-x-1/2 -translate-y-1/2"
              : "left-1/2 top-3 w-[calc(100%-1.5rem)] -translate-x-1/2 sm:top-[14vh]",
            className
          )}
        >
          <DialogPrimitive.Title className="sr-only">{title}</DialogPrimitive.Title>
          {description ? (
            <DialogPrimitive.Description className="sr-only">
              {description}
            </DialogPrimitive.Description>
          ) : null}
          {children}
          {showClose ? (
            <DialogPrimitive.Close
              render={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="absolute top-3 right-3"
                />
              }
            >
              <XIcon />
              <span className="sr-only">关闭</span>
            </DialogPrimitive.Close>
          ) : null}
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
};

export { Modal };
