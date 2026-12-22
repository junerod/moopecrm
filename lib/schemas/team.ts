/**
 * EPIC-09 Team & Permissions — Zod schemas for invite, accept, role change, and api token.
 *
 * Roles are stored as `text` with a check constraint (not enum) on
 * `user_organizations.role` per project doctrine — keep this list in sync
 * with the DB constraint when adding/removing roles.
 */
import { z } from "zod";

export const ROLES = ["viewer", "agent", "manager", "admin"] as const;
export type Role = (typeof ROLES)[number];

const textoOpcional = z
  .string()
  .trim()
  .max(240)
  .optional()
  .transform((valor) => (valor ? valor : undefined));

export const inviteMemberSchema = z.object({
  invitations: z
    .array(
      z.object({
        email: z.string().email(),
        role: z.enum(ROLES),
        preset: z.enum(["papel", "atendimento", "campanhas", "atendimento_e_campanhas"]).optional(),
        full_name: z.string().trim().min(2).max(120),
        phone: z.string().trim().min(8).max(32),
        job_title: z.string().trim().min(2).max(80),
        address: textoOpcional,
        funil_escopo: z.enum(["todos", "escolhidos"]).optional(),
        funis: z
          .array(
            z.object({
              pipeline_id: z.string().uuid(),
              pode_ver: z.boolean(),
              pode_atender: z.boolean(),
            }),
          )
          .optional(),
      }),
    )
    .min(1)
    .max(20),
});
export type InviteMemberInput = z.infer<typeof inviteMemberSchema>;

export const acceptInviteSchema = z.object({
  token: z.string().min(20),
});
export type AcceptInviteInput = z.infer<typeof acceptInviteSchema>;

export const fichaDoMembroSchema = z.object({
  full_name: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(8).max(32),
  job_title: z.string().trim().min(2).max(80),
  address: textoOpcional,
});
export type FichaDoMembroInput = z.infer<typeof fichaDoMembroSchema>;

export const changeRoleSchema = z.object({
  role: z.enum(ROLES),
});
export type ChangeRoleInput = z.infer<typeof changeRoleSchema>;

export const createApiTokenSchema = z.object({
  name: z.string().min(2).max(100),
  scopes: z.array(z.string()).min(1),
  expires_in_days: z.coerce.number().int().min(1).max(1825).optional(),
  /** Data civil AAAA-MM-DD. Vale até o fim desse dia em America/Sao_Paulo. */
  expires_on: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
});
export type CreateApiTokenInput = z.infer<typeof createApiTokenSchema>;
