import { Router } from "express";
import path from "path";
import fs from "fs";
import { v4 as uuidv4 } from "uuid";
import PDFDocument from "pdfkit";
import { db } from "@workspace/db";
import { resultsTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";

const router = Router();

const workspaceRoot = process.cwd().endsWith(path.join("artifacts", "api-server"))
  ? path.resolve(process.cwd(), "../..")
  : process.cwd();

const pdfDir = path.resolve(workspaceRoot, "artifacts/api-server/pdfs");
if (!fs.existsSync(pdfDir)) fs.mkdirSync(pdfDir, { recursive: true });

router.post("/pdf/generate", async (req, res) => {
  const { sessionId, uid, planId, userName, country } = req.body as {
    sessionId: string;
    uid: string;
    planId: string;
    userName?: string;
    country?: string;
  };

  if (!sessionId || !uid) { res.status(400).json({ error: "sessionId and uid required" }); return; }

  const [result] = await db.select().from(resultsTable).where(eq(resultsTable.sessionId, sessionId)).limit(1);
  if (!result) { res.status(404).json({ error: "Results not found" }); return; }

  const fileName = `voiepro-rapport-${uuidv4()}.pdf`;
  const filePath = path.join(pdfDir, fileName);

  const doc = new PDFDocument({ margin: 50, size: "A4" });
  const stream = fs.createWriteStream(filePath);
  doc.pipe(stream);

  const topCareers = (result.topCareers as Array<{
    metier: string;
    secteur: string;
    score: number;
    compatibilite: string;
    tendance?: string;
    salaireMoyen?: string;
  }>) ?? [];
  const traits = (result.personalityTraits as string[]) ?? [];
  const formations = (result.recommendedFormations as string[]) ?? [];

  doc.fillColor("#1a1a2e").rect(0, 0, 595, 120).fill();
  doc.fillColor("#ffffff").fontSize(28).font("Helvetica-Bold").text("VoiePro AI", 50, 35);
  doc.fontSize(13).font("Helvetica").text("Rapport d'Orientation Professionnelle", 50, 70);
  doc.fillColor("#a855f7").fontSize(10).text(`Généré le ${new Date().toLocaleDateString("fr-FR")}`, 50, 90);

  doc.fillColor("#1a1a2e").fontSize(18).font("Helvetica-Bold").text("Votre Profil", 50, 145);
  doc.moveTo(50, 168).lineTo(545, 168).strokeColor("#a855f7").lineWidth(2).stroke();

  let yPos = 180;
  if (userName) { doc.fillColor("#333").fontSize(12).font("Helvetica").text(`Nom : ${userName}`, 50, yPos); yPos += 18; }
  if (country) { doc.fillColor("#333").fontSize(12).text(`Pays : ${country}`, 50, yPos); yPos += 18; }
  doc.fillColor("#333").fontSize(12).text(`Score de confiance : ${result.confidenceScore}% — ${result.confidenceLabel}`, 50, yPos);

  if (result.profileSummary) {
    doc.fillColor("#1a1a2e").fontSize(16).font("Helvetica-Bold").text("Résumé de Profil", 50, 260);
    doc.moveTo(50, 280).lineTo(545, 280).strokeColor("#a855f7").lineWidth(1).stroke();
    doc.fillColor("#444").fontSize(11).font("Helvetica").text(result.profileSummary, 50, 292, { width: 495, align: "justify" });
  }

  yPos = 370;
  doc.fillColor("#1a1a2e").fontSize(16).font("Helvetica-Bold").text("Vos Métiers Compatibles", 50, yPos);
  doc.moveTo(50, yPos + 20).lineTo(545, yPos + 20).strokeColor("#a855f7").lineWidth(1).stroke();
  yPos += 35;

  const maxCareers = planId === "premium" || planId === "formations" || planId === "metiers" ? 10 : 3;
  for (const [i, career] of topCareers.slice(0, maxCareers).entries()) {
    if (yPos > 720) { doc.addPage(); yPos = 50; }
    doc.fillColor("#a855f7").fontSize(13).font("Helvetica-Bold").text(`${i + 1}. ${career.metier}`, 50, yPos);
    doc.fillColor("#666").fontSize(10).font("Helvetica").text(`${career.secteur} • Score: ${career.score}% • ${career.compatibilite}`, 50, yPos + 16);
    if (career.tendance) doc.text(`Tendance: ${career.tendance}`, 50, yPos + 30);
    yPos += 55;
  }

  if (traits.length > 0) {
    if (yPos > 680) { doc.addPage(); yPos = 50; }
    doc.fillColor("#1a1a2e").fontSize(16).font("Helvetica-Bold").text("Traits de Personnalité", 50, yPos);
    doc.moveTo(50, yPos + 20).lineTo(545, yPos + 20).strokeColor("#a855f7").lineWidth(1).stroke();
    yPos += 35;
    for (const trait of traits) {
      doc.fillColor("#444").fontSize(11).font("Helvetica").text(`• ${trait}`, 60, yPos);
      yPos += 18;
    }
  }

  if (formations.length > 0 && (planId === "formations" || planId === "premium")) {
    if (yPos > 650) { doc.addPage(); yPos = 50; }
    yPos += 15;
    doc.fillColor("#1a1a2e").fontSize(16).font("Helvetica-Bold").text("Formations Recommandées", 50, yPos);
    doc.moveTo(50, yPos + 20).lineTo(545, yPos + 20).strokeColor("#a855f7").lineWidth(1).stroke();
    yPos += 35;
    for (const f of formations) {
      if (yPos > 720) { doc.addPage(); yPos = 50; }
      doc.fillColor("#444").fontSize(11).font("Helvetica").text(`• ${f}`, 60, yPos);
      yPos += 18;
    }
  }

  doc.addPage();
  doc.fillColor("#1a1a2e").rect(0, 750, 595, 92).fill();
  doc.fillColor("#ffffff").fontSize(10).font("Helvetica").text("VoiePro AI — Rapport généré automatiquement. Données à titre indicatif.", 50, 765, { align: "center", width: 495 });

  doc.end();

  await new Promise<void>((resolve, reject) => {
    stream.on("finish", resolve);
    stream.on("error", reject);
  });

  res.json({ url: `/api/pdf/download/${fileName}`, fileName });
});

router.get("/pdf/download/:fileName", (req, res) => {
  const { fileName } = req.params;
  const filePath = path.join(pdfDir, fileName);
  if (!fs.existsSync(filePath)) { res.status(404).json({ error: "File not found" }); return; }
  res.download(filePath, fileName);
});

export default router;
