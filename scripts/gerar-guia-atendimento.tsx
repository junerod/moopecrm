/**
 * Guia de atendimento: o que cada porta faz, com as telas.
 * Sem marca de produto no texto.
 * Uso: pnpm exec tsx scripts/gerar-guia-atendimento.tsx
 */
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

import { Document, Image, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import React from "react";

import {
  SECOES_DA_AJUDA,
  TELAS_DA_AJUDA,
  VISUAL_DA_SECAO,
} from "../lib/ajuda/atendimento";

const NAVY = "#1e3a5f";
const INK = "#172033";
const MUTED = "#4b5563";

const styles = StyleSheet.create({
  page: {
    paddingTop: 0,
    paddingBottom: 36,
    paddingHorizontal: 0,
    fontSize: 11,
    fontFamily: "Helvetica",
    color: INK,
    backgroundColor: "#f4f7fb",
  },
  pageLand: {
    paddingTop: 0,
    paddingBottom: 22,
    paddingHorizontal: 0,
    fontSize: 11,
    fontFamily: "Helvetica",
    color: INK,
    backgroundColor: "#f4f7fb",
  },
  coverHero: {
    backgroundColor: NAVY,
    paddingTop: 42,
    paddingBottom: 36,
    paddingHorizontal: 40,
  },
  kicker: {
    fontSize: 9,
    letterSpacing: 1.6,
    color: "#bfdbfe",
    marginBottom: 10,
    fontFamily: "Helvetica-Bold",
  },
  coverTitle: {
    fontSize: 28,
    fontFamily: "Helvetica-Bold",
    color: "#ffffff",
    marginBottom: 10,
    lineHeight: 1.2,
  },
  coverLead: { fontSize: 12, color: "#dbeafe", lineHeight: 1.45, maxWidth: 460 },
  body: { paddingHorizontal: 36, paddingTop: 22 },
  doorRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 8 },
  doorChip: {
    width: "48%",
    backgroundColor: "#ffffff",
    borderRadius: 8,
    padding: 10,
    borderLeftWidth: 4,
    marginBottom: 8,
    flexDirection: "row",
    gap: 8,
  },
  doorTitle: { fontSize: 11, fontFamily: "Helvetica-Bold", marginBottom: 3 },
  doorText: { fontSize: 9, color: MUTED, lineHeight: 1.35 },
  doorIcon: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  doorIconText: { color: "#ffffff", fontSize: 10, fontFamily: "Helvetica-Bold" },
  sectionHead: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
    gap: 10,
  },
  icon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  iconText: { color: "#ffffff", fontSize: 12, fontFamily: "Helvetica-Bold" },
  h: { fontSize: 16, fontFamily: "Helvetica-Bold", color: INK },
  resumo: {
    fontSize: 11,
    lineHeight: 1.45,
    padding: 12,
    borderRadius: 8,
    marginBottom: 12,
  },
  step: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 8,
    backgroundColor: "#ffffff",
    borderRadius: 8,
    padding: 8,
  },
  stepNum: {
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 8,
    marginTop: 1,
  },
  stepNumText: { color: "#ffffff", fontSize: 9, fontFamily: "Helvetica-Bold" },
  stepText: { flex: 1, fontSize: 10.5, lineHeight: 1.4, color: INK },
  note: {
    marginTop: 8,
    padding: 10,
    borderRadius: 8,
    backgroundColor: "#fff7ed",
    borderLeftWidth: 4,
    borderLeftColor: "#b45309",
  },
  noteText: { fontSize: 10, color: "#9a3412", lineHeight: 1.4 },
  shotHead: {
    paddingHorizontal: 28,
    paddingTop: 14,
    paddingBottom: 10,
  },
  shotKicker: { fontSize: 9, letterSpacing: 1.4, color: "#ffffff", fontFamily: "Helvetica-Bold" },
  shotTitle: { fontSize: 16, fontFamily: "Helvetica-Bold", color: "#ffffff", marginTop: 4 },
  shotBody: { paddingHorizontal: 24, paddingTop: 10 },
  imgFrame: {
    backgroundColor: "#ffffff",
    borderRadius: 8,
    padding: 8,
    borderWidth: 1,
    borderColor: "#d7e0ea",
  },
  img: { width: "100%", height: 455, objectFit: "contain" },
  caption: { fontSize: 9, color: MUTED, marginTop: 8 },
  foot: {
    position: "absolute",
    bottom: 16,
    left: 36,
    right: 36,
    fontSize: 8,
    color: "#6b7280",
  },
  closeBox: {
    backgroundColor: "#ffffff",
    borderRadius: 10,
    padding: 16,
    marginTop: 8,
  },
  link: { fontSize: 11, color: NAVY, fontFamily: "Helvetica-Bold", marginBottom: 6 },
});

function figura(arquivo: string): string | null {
  const candidatos = [
    path.join(process.cwd(), "public", "ajuda", "atendimento", arquivo),
    path.join(process.cwd(), "docs", "comercial", "atendimento-telas", arquivo),
  ];
  return candidatos.find((c) => existsSync(c)) ?? null;
}

function Icone({ letra, cor }: { letra: string; cor: string }) {
  return (
    <View style={[styles.icon, { backgroundColor: cor }]}>
      <Text style={styles.iconText}>{letra}</Text>
    </View>
  );
}

function Guia() {
  return (
    <Document title="Como funciona o atendimento" language="pt-BR">
      <Page size="A4" style={styles.page}>
        <View style={styles.coverHero}>
          <Text style={styles.kicker}>GUIA PARA QUEM OPERA</Text>
          <Text style={styles.coverTitle}>Como funciona o atendimento</Text>
          <Text style={styles.coverLead}>
            A área de atendimento tem uma entrada e várias portas. Cada porta abre uma tela de um
            assunto. Este guia explica o que cada uma faz, o que não mexe, e mostra as telas.
          </Text>
        </View>
        <View style={styles.body}>
          <Text style={[styles.h, { marginBottom: 8 }]}>As portas</Text>
          <View style={styles.doorRow}>
            {SECOES_DA_AJUDA.filter((s) => s.id !== "entrada").map((secao) => {
              const visual = VISUAL_DA_SECAO[secao.id]!;
              return (
                <View
                  key={secao.id}
                  style={[styles.doorChip, { borderLeftColor: visual.cor, backgroundColor: visual.fundo }]}
                >
                  <View style={[styles.doorIcon, { backgroundColor: visual.cor }]}>
                    <Text style={styles.doorIconText}>{visual.icone}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.doorTitle, { color: visual.cor }]}>{secao.titulo}</Text>
                    <Text style={styles.doorText}>{secao.resumo}</Text>
                  </View>
                </View>
              );
            })}
          </View>
          <View style={styles.note}>
            <Text style={styles.noteText}>
              No sistema: Configurações, depois Distribuição de atendimento. Sem login, a ajuda
              pública fica em /ajuda/atendimento. O ponto de interrogação ao lado do título explica
              aquela tela.
            </Text>
          </View>
        </View>
        <Text style={styles.foot}>Atendimento · capa · uso interno e comercial</Text>
      </Page>

      {SECOES_DA_AJUDA.map((secao) => {
        const visual = VISUAL_DA_SECAO[secao.id]!;
        return (
          <Page key={secao.id} size="A4" style={styles.page}>
            <View style={[styles.coverHero, { backgroundColor: visual.faixa, paddingTop: 28, paddingBottom: 22 }]}>
              <Text style={styles.kicker}>SEÇÃO {visual.icone === "?" ? "AJUDA" : visual.icone}</Text>
              <Text style={[styles.coverTitle, { fontSize: 22 }]}>{secao.titulo}</Text>
            </View>
            <View style={styles.body}>
              <View style={styles.sectionHead}>
                <Icone letra={visual.icone} cor={visual.cor} />
                <Text style={styles.h}>{secao.titulo}</Text>
              </View>
              <View style={[styles.resumo, { backgroundColor: visual.fundo }]}>
                <Text>{secao.resumo}</Text>
              </View>
              {secao.passos.map((passo, i) => (
                <View key={passo} style={styles.step}>
                  <View style={[styles.stepNum, { backgroundColor: visual.cor }]}>
                    <Text style={styles.stepNumText}>{String(i + 1)}</Text>
                  </View>
                  <Text style={styles.stepText}>{passo}</Text>
                </View>
              ))}
              {secao.id === "sdr" ? (
                <View style={styles.note}>
                  <Text style={styles.noteText}>
                    O comando começa desligado. Ligado, o passo entra só se o card ainda estiver
                    vazio. Passo escrito por uma pessoa não é trocado. O card não vai sozinho para
                    ganho ou perda. O modo da IA não muda.
                  </Text>
                </View>
              ) : null}
            </View>
            <Text style={styles.foot}>Atendimento · {secao.titulo}</Text>
          </Page>
        );
      })}

      {TELAS_DA_AJUDA.map((tela) => {
        const src = figura(tela.arquivo);
        return (
          <Page key={tela.arquivo} size="A4" orientation="landscape" style={styles.pageLand} wrap={false}>
            <View style={[styles.shotHead, { backgroundColor: tela.cor }]}>
              <Text style={styles.shotKicker}>TELA · PRINT DA TELA DE VERDADE</Text>
              <Text style={styles.shotTitle}>{tela.titulo}</Text>
            </View>
            <View style={styles.shotBody} wrap={false}>
              <View style={styles.imgFrame}>
                {src ? (
                  <Image src={src} style={styles.img} />
                ) : (
                  <Text>A figura desta tela ainda não foi capturada.</Text>
                )}
              </View>
            </View>
            <Text style={[styles.foot, { bottom: 8 }]}>Atendimento · {tela.titulo}</Text>
          </Page>
        );
      })}

      <Page size="A4" style={styles.page}>
        <View style={styles.coverHero}>
          <Text style={styles.kicker}>PARA LEVAR COM VOCÊ</Text>
          <Text style={styles.coverTitle}>Os dois links</Text>
          <Text style={styles.coverLead}>
            A ajuda pública abre sem entrar no sistema. O PDF é este guia, para mandar à equipe.
          </Text>
        </View>
        <View style={styles.body}>
          <View style={styles.closeBox}>
            <Text style={styles.link}>Ajuda na internet</Text>
            <Text style={{ marginBottom: 12 }}>https://crm.facejus.com.br/ajuda/atendimento</Text>
            <Text style={styles.link}>PDF deste guia</Text>
            <Text>https://crm.facejus.com.br/ajuda/atendimento.pdf</Text>
          </View>
          <View style={[styles.note, { marginTop: 16 }]}>
            <Text style={styles.noteText}>
              Dentro do sistema, a entrada continua em Configurações, Distribuição de atendimento.
              Cada porta abre uma tela. O que já estava salvo continua valendo.
            </Text>
          </View>
        </View>
        <Text style={styles.foot}>Atendimento · links</Text>
      </Page>
    </Document>
  );
}

async function main() {
  const docsDir = path.join(process.cwd(), "docs", "comercial");
  const publicDir = path.join(process.cwd(), "public", "ajuda");
  mkdirSync(docsDir, { recursive: true });
  mkdirSync(publicDir, { recursive: true });
  const buf = await renderToBuffer(<Guia />);
  const docsOut = path.join(docsDir, "atendimento-guia.pdf");
  const publicOut = path.join(publicDir, "atendimento.pdf");
  writeFileSync(docsOut, buf);
  writeFileSync(publicOut, buf);
  process.stdout.write(`${docsOut}\n${publicOut}\n`);
}

void main();
