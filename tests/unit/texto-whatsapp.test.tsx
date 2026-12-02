import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { MessageBubble } from "@/components/inbox/MessageBubble";
import { TextoWhatsapp } from "@/components/inbox/TextoWhatsapp";
import type { Message } from "@/lib/types/messaging";

function msg(over: Partial<Message>): Message {
  return {
    id: "m1",
    conversation_id: "c1",
    contact_id: "ct1",
    channel_session_id: "s1",
    external_id: "x1",
    type: "text",
    direction: "outbound",
    status: "sent",
    ack: null,
    body: null,
    media_url: null,
    media_mime: null,
    media_size_bytes: null,
    media_storage_path: null,
    sent_via: "human",
    sent_at: "2026-07-21T20:00:00.000Z",
    delivered_at: null,
    read_at: null,
    error_code: null,
    error_message: null,
    metadata: {},
    created_at: "2026-07-21T20:00:00.000Z",
    ...over,
  } as Message;
}

describe("TextoWhatsapp na bolha", () => {
  it("mostra negrito, não o asterisco — é assim que o cliente vê no celular", () => {
    const { container } = render(
      <MessageBubble message={msg({ body: "consulta *sem custo* com a doutora" })} />,
    );
    expect(container.querySelector("strong")).toHaveTextContent("sem custo");
    expect(container.textContent).not.toContain("*sem custo*");
    expect(screen.getByText("consulta", { exact: false })).toBeInTheDocument();
  });

  it("itálico, tachado e monoespaçado saem com a marca, sem o marcador", () => {
    const { container } = render(<TextoWhatsapp texto={"_sim_ ~não~ ```ok```"} />);
    expect(container.querySelector("em")).toHaveTextContent("sim");
    expect(container.querySelector("s")).toHaveTextContent("não");
    expect(container.querySelector("code")).toHaveTextContent("ok");
    expect(container.textContent).not.toContain("_sim_");
  });

  it("marcador que o WhatsApp não pintaria continua visível", () => {
    render(<MessageBubble message={msg({ body: "2 * 3" })} />);
    expect(screen.getByText("2 * 3")).toBeInTheDocument();
  });
});
