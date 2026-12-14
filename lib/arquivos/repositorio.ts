/**
 * Repositório dos arquivos do CRM. Bucket próprio (moope-crm),
 * as mesmas chaves do R2 que a instalação já tem. Nada disto vai para o disco.
 */
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";

import { chavePertenceAOrg } from "@/lib/ai/knowledge/storage/caminho";
import { env } from "@/lib/env";

export function repositorioConfigurado(): boolean {
  return Boolean(
    (env.R2_ENDPOINT || env.R2_ACCOUNT_ID) &&
      env.R2_ACCESS_KEY_ID &&
      env.R2_SECRET_ACCESS_KEY &&
      env.R2_BUCKET_CRM,
  );
}

function cliente(): S3Client {
  const account = env.R2_ACCOUNT_ID;
  const endpoint =
    env.R2_ENDPOINT || (account ? `https://${account}.r2.cloudflarestorage.com` : "");
  return new S3Client({
    region: "auto",
    endpoint,
    forcePathStyle: true,
    credentials: {
      accessKeyId: env.R2_ACCESS_KEY_ID,
      secretAccessKey: env.R2_SECRET_ACCESS_KEY,
    },
  });
}

function bucket(): string {
  return env.R2_BUCKET_CRM;
}

export function chaveDoCrm(organizationId: string, pasta: string, nome: string): string {
  const seguro = nome.replace(/\.\./g, "_").replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
  return `${organizationId}/crm/${pasta}/${seguro}`;
}

export async function guardarNoRepositorio(input: {
  organizationId: string;
  key: string;
  body: Uint8Array;
  contentType: string;
}): Promise<{ ok: true } | { ok: false; motivo: "ausente" | "fora" | "erro" }> {
  if (!repositorioConfigurado()) return { ok: false, motivo: "ausente" };
  if (!chavePertenceAOrg(input.key, input.organizationId)) return { ok: false, motivo: "fora" };
  try {
    await cliente().send(
      new PutObjectCommand({
        Bucket: bucket(),
        Key: input.key,
        Body: input.body,
        ContentType: input.contentType,
      }),
    );
    return { ok: true };
  } catch {
    return { ok: false, motivo: "erro" };
  }
}

export async function lerDoRepositorio(
  organizationId: string,
  key: string,
): Promise<{ ok: true; bytes: Uint8Array } | { ok: false; motivo: "ausente" | "fora" | "erro" }> {
  if (!repositorioConfigurado()) return { ok: false, motivo: "ausente" };
  if (!chavePertenceAOrg(key, organizationId)) return { ok: false, motivo: "fora" };
  try {
    const out = await cliente().send(new GetObjectCommand({ Bucket: bucket(), Key: key }));
    const bytes = await out.Body?.transformToByteArray();
    if (!bytes) return { ok: false, motivo: "erro" };
    return { ok: true, bytes };
  } catch {
    return { ok: false, motivo: "erro" };
  }
}

export async function apagarDoRepositorio(organizationId: string, key: string): Promise<boolean> {
  if (!repositorioConfigurado()) return false;
  if (!chavePertenceAOrg(key, organizationId)) return false;
  try {
    await cliente().send(new DeleteObjectCommand({ Bucket: bucket(), Key: key }));
    return true;
  } catch {
    return false;
  }
}
