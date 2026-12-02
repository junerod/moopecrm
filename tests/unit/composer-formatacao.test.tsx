import { fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

const sendMock = vi.fn();

vi.mock("@/hooks/inbox/useSendMessage", () => ({
  useSendMessage: () => ({ mutate: sendMock, isPending: false }),
}));
vi.mock("@/hooks/inbox/useCreateNote", () => ({
  useCreateNote: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock("@/hooks/inbox/useUploadMedia", () => ({
  useUploadMedia: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));
vi.mock("@/hooks/inbox/useMessageTemplates", () => ({
  useMessageTemplates: () => ({ data: [], isLoading: false }),
}));
vi.mock("@/hooks/inbox/useDraftReply", () => ({
  useDraftReply: () => ({ mutate: vi.fn(), isPending: false }),
}));

import { Composer } from "@/components/inbox/Composer";

function renderComposer() {
  const qc = new QueryClient();
  return render(
    <QueryClientProvider client={qc}>
      <Composer conversationId="conv-1" />
    </QueryClientProvider>,
  );
}

describe("Composer — formatação do WhatsApp", () => {
  beforeEach(() => {
    sendMock.mockClear();
  });

  it("negrito envolve a seleção, a prévia pinta, e o envio leva o asterisco", () => {
    renderComposer();
    const ta = screen.getByTestId("inbox-composer") as HTMLTextAreaElement;
    fireEvent.change(ta, { target: { value: "ola mundo" } });
    ta.setSelectionRange(4, 9);
    fireEvent.select(ta);
    fireEvent.click(screen.getByRole("button", { name: "Negrito" }));

    expect(screen.getByTestId("inbox-composer")).toHaveValue("ola *mundo*");
    const previa = screen.getByTestId("inbox-previa-whatsapp");
    expect(previa.querySelector("strong")).toHaveTextContent("mundo");
    expect(previa.textContent).not.toContain("*mundo*");

    fireEvent.click(screen.getByTestId("inbox-enviar"));
    expect(sendMock).toHaveBeenCalledWith(
      expect.objectContaining({ conversation_id: "conv-1", body: "ola *mundo*", type: "text" }),
      expect.anything(),
    );
  });

  it("Ctrl+B faz o mesmo que o botão", () => {
    renderComposer();
    const ta = screen.getByTestId("inbox-composer") as HTMLTextAreaElement;
    fireEvent.change(ta, { target: { value: "mundo" } });
    ta.setSelectionRange(0, 5);
    fireEvent.keyDown(ta, { key: "b", ctrlKey: true });
    expect(screen.getByTestId("inbox-composer")).toHaveValue("*mundo*");
  });

  it("emoji continua na barra, ao lado da formatação", () => {
    renderComposer();
    expect(screen.getByRole("button", { name: "Emoji" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Itálico" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Tachado" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Monoespaçado" })).toBeEnabled();
  });
});
