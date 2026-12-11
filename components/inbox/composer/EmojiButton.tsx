"use client";
import { lazy, Suspense, useState } from "react";

import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Smiley } from "@/lib/ui/icons";

// Lazy: o picker (+dados) só carrega quando o usuário abre — zero peso no bundle do inbox.
const Picker = lazy(() => import("@emoji-mart/react"));

interface Props {
  disabled?: boolean;
  onPick: (emoji: string) => void;
}

export function EmojiButton({ disabled, onPick }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          size="icon"
          variant="ghost"
          className="h-9 w-9 shrink-0"
          aria-label="Emoji"
          disabled={disabled}
        >
          <Smiley size={18} weight="regular" aria-hidden />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" side="top" className="w-auto overflow-hidden border-none bg-white p-0 text-[#0b1f3a] shadow-lg">
        <div className="flex items-center justify-between border-b border-[#d5deea] px-3 py-2">
          <span className="text-sm font-medium">Emoji</span>
          <button
            type="button"
            className="rounded-lg px-2 py-1 text-sm font-semibold text-[#0b1f3a] hover:bg-[#f4f7fb]"
            onClick={() => setOpen(false)}
          >
            Fechar
          </button>
        </div>
        {open && (
          <Suspense fallback={<p className="w-[280px] px-4 py-6 text-sm">Abrindo os emojis…</p>}>
            <EmojiPickerLazy
              onPick={(emoji) => {
                onPick(emoji);
                setOpen(false);
              }}
            />
          </Suspense>
        )}
      </PopoverContent>
    </Popover>
  );
}

function EmojiPickerLazy({ onPick }: { onPick: (emoji: string) => void }) {
  return (
    <Picker
      data={async () => (await import("@emoji-mart/data")).default}
      locale="pt"
      theme="light"
      previewPosition="none"
      onEmojiSelect={(e: { native: string }) => onPick(e.native)}
    />
  );
}
