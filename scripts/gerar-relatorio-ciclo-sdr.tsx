/**
 * Relatório comercial do Ciclo SDR. Sem marca de produto no texto.
 * Uso: pnpm exec tsx scripts/gerar-relatorio-ciclo-sdr.tsx
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

import { Document, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import React from "react";

const styles = StyleSheet.create({
  page: { padding: 40, fontSize: 11, fontFamily: "Helvetica", color: "#1f2937", lineHeight: 1.45 },
  kicker: { fontSize: 9, letterSpacing: 1.2, color: "#4b5563", marginBottom: 6 },
  title: { fontSize: 20, fontFamily: "Helvetica-Bold", marginBottom: 8 },
  subtitle: { fontSize: 11, color: "#374151", marginBottom: 16 },
  h: { fontSize: 13, fontFamily: "Helvetica-Bold", marginTop: 14, marginBottom: 6 },
  p: { marginBottom: 6 },
  li: { marginBottom: 4, paddingLeft: 10 },
  box: { border: "1pt solid #d1d5db", padding: 10, marginTop: 8, marginBottom: 8 },
  foot: { position: "absolute", bottom: 28, left: 40, right: 40, fontSize: 8, color: "#6b7280" },
});

function Item({ children }: { children: string }) {
  return <Text style={styles.li}>• {children}</Text>;
}

function Relatorio() {
  return (
    <Document title="Ciclo SDR — o que mudou e como ligar" language="pt-BR">
      <Page size="A4" style={styles.page}>
        <Text style={styles.kicker}>RELATÓRIO PARA O COMERCIAL</Text>
        <Text style={styles.title}>Ciclo SDR: o próximo passo aparece no card, só quando a empresa ligar</Text>
        <Text style={styles.subtitle}>
          O assistente já conversava, qualificava e propunha o próximo passo. O salto é ligar essa
          proposta ao card do funil, com um comando explícito, sem mudar o que já funciona.
        </Text>

        <Text style={styles.h}>O que é SDR neste produto</Text>
        <Text style={styles.p}>
          SDR é quem abre a conversa, entende necessidade, prazo e condição, e deixa um próximo
          passo combinado. Não fecha a venda sozinho e não substitui o atendimento humano.
        </Text>

        <Text style={styles.h}>O que já existia e continua igual</Text>
        <Item>O assistente propõe o próximo passo. Uma pessoa aprova ou descarta no card.</Item>
        <Item>O modo da IA da organização (desligada, copiloto, controlada ou automática) não muda sozinho.</Item>
        <Item>Funil sem liberação para o assistente continua fechado. Lista vazia segue significando nenhum funil.</Item>
        <Item>O card não vai sozinho para ganho ou perda. Agenda não é criada por este comando.</Item>
        <Item>Passo que uma pessoa já escreveu no card permanece o passo da pessoa.</Item>

        <Text style={styles.h}>O que foi feito</Text>
        <Item>Nasceu o comando Ciclo SDR, desligado em toda organização até alguém ligar.</Item>
        <Item>Ligado, se o assistente combinou um próximo passo e o card ainda está sem passo, esse texto entra no card.</Item>
        <Item>A proposta some do pedido de aprovação só depois que o card recebeu o passo.</Item>
        <Item>A linha do tempo do negócio registra que o passo foi levado ao card.</Item>
        <Item>Desligar o comando devolve o fluxo de aprovação. Nada do histórico é apagado.</Item>
        <Item>O assistente criado pelo caminho simples avisa que a autonomia escolhida só vale se o modo da organização for o mesmo, e que o Ciclo SDR é outro comando.</Item>

        <Text style={styles.foot}>Ciclo SDR · página 1 de 2</Text>
      </Page>

      <Page size="A4" style={styles.page}>
        <Text style={styles.h}>Como ativar</Text>
        <View style={styles.box}>
          <Text style={styles.p}>1. Entre com perfil de gerente ou administrador.</Text>
          <Text style={styles.p}>2. Abra Configurações, depois Distribuição de atendimento.</Text>
          <Text style={styles.p}>3. No cartão Ciclo SDR, confira que está desligado.</Text>
          <Text style={styles.p}>4. Toque em Ligar ciclo SDR.</Text>
          <Text style={styles.p}>5. Para voltar ao fluxo de hoje, toque em Desligar ciclo SDR.</Text>
        </View>
        <Text style={styles.p}>
          Endereço da tela: /app/settings/atendimento. Quem não é gerente não vê o comando.
        </Text>

        <Text style={styles.h}>O que o time comercial faz no dia a dia</Text>
        <Item>Deixe o comando desligado enquanto a equipe ainda quiser aprovar cada próximo passo.</Item>
        <Item>Ligue quando o combinado da conversa puder ir direto para o card vazio.</Item>
        <Item>Continue escrevendo o próximo passo no card quando a pessoa já tiver combinado outra coisa: esse texto não será trocado.</Item>
        <Item>Aprove ou descarte a proposta quando o comando estiver desligado, como hoje.</Item>
        <Item>Não é preciso mudar o modo da IA nem os funis do assistente para usar este comando.</Item>

        <Text style={styles.h}>Ganhos</Text>
        <Item>O card deixa de ficar sem próximo passo depois de uma conversa em que o assistente já combinou o retorno.</Item>
        <Item>O comercial vê no funil o que foi combinado, sem caçar a proposta escondida.</Item>
        <Item>A empresa escolhe o ritmo: aprovação humana, ou passo automático só no card vazio.</Item>
        <Item>O que já estava combinado por uma pessoa não é sobrescrito.</Item>

        <Text style={styles.h}>O que este comando não faz</Text>
        <Item>Não liga a IA. Não publica assistente. Não libera funil.</Item>
        <Item>Não marca reunião. Não move o card para ganho ou perda.</Item>
        <Item>Não cria demanda nova e não troca o dono da demanda.</Item>
        <Item>Não altera conversa, fila, rodízio nem o corte de data da fila.</Item>

        <Text style={styles.foot}>Ciclo SDR · página 2 de 2 · uso interno comercial</Text>
      </Page>
    </Document>
  );
}

async function main() {
  const outDir = path.join(process.cwd(), "docs", "comercial");
  mkdirSync(outDir, { recursive: true });
  const out = path.join(outDir, "ciclo-sdr-relatorio.pdf");
  const buf = await renderToBuffer(<Relatorio />);
  writeFileSync(out, buf);
  process.stdout.write(`${out}\n`);
}

void main();
