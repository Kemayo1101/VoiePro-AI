import { Router } from "express";
import { Resend } from "resend";
import { logger } from "../lib/logger";

const router = Router();
const resend = new Resend(process.env.RESEND_API_KEY);

router.post("/email/send-report", async (req, res) => {
  const { to, userName, sessionId, planId, pdfUrl } = req.body as {
    to: string;
    userName: string;
    sessionId: string;
    planId: string;
    pdfUrl?: string;
  };

  if (!to || !userName || !sessionId) { res.status(400).json({ error: "to, userName, sessionId required" }); return; }

  const pdfSection = pdfUrl
    ? `<p style="margin:20px 0;"><a href="${pdfUrl}" style="background:#a855f7;color:white;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:bold;">📄 Télécharger votre rapport PDF</a></p>`
    : "";

  try {
    const { data, error } = await resend.emails.send({
      from: "VoiePro AI <noreply@voiepro.ai>",
      to: [to],
      subject: "🎯 Votre rapport d'orientation VoiePro AI est prêt !",
      html: `
        <!DOCTYPE html><html><head><meta charset="utf-8"></head>
        <body style="font-family:sans-serif;background:#f5f5f5;margin:0;padding:0;">
          <div style="max-width:600px;margin:40px auto;background:white;border-radius:16px;overflow:hidden;box-shadow:0 4px 20px rgba(0,0,0,0.1);">
            <div style="background:linear-gradient(135deg,#1a1a2e,#7c3aed);padding:40px;text-align:center;">
              <h1 style="color:white;margin:0;font-size:28px;">VoiePro AI</h1>
              <p style="color:#c4b5fd;margin:8px 0 0;">Votre rapport d'orientation professionnelle</p>
            </div>
            <div style="padding:40px;">
              <h2 style="color:#1a1a2e;">Bonjour ${userName} 👋</h2>
              <p style="color:#555;line-height:1.6;">Votre analyse de profil est terminée ! Nous avons identifié les métiers qui correspondent le mieux à votre personnalité et vos aspirations.</p>
              ${pdfSection}
              <div style="background:#f8f5ff;border-radius:12px;padding:24px;margin:24px 0;">
                <h3 style="color:#7c3aed;margin-top:0;">🎯 Ce que contient votre rapport</h3>
                <ul style="color:#555;line-height:1.8;padding-left:20px;">
                  <li>Vos métiers compatibles avec scores</li>
                  <li>Votre profil de personnalité</li>
                  <li>Formations recommandées</li>
                  <li>Tendances marché</li>
                  ${planId === "premium" || planId === "formations" ? "<li>Simulateur de vie professionnelle</li>" : ""}
                </ul>
              </div>
              <p style="color:#555;">Bonne chance !<br><strong>L'équipe VoiePro AI</strong></p>
            </div>
            <div style="background:#1a1a2e;padding:20px;text-align:center;">
              <p style="color:#888;font-size:12px;margin:0;">VoiePro AI — Orientation professionnelle intelligente</p>
            </div>
          </div>
        </body></html>
      `,
    });

    if (error) { logger.error({ error }, "Resend error"); res.status(500).json({ success: false, messageId: null }); return; }
    res.json({ success: true, messageId: data?.id ?? null });
  } catch (err) {
    logger.error({ err }, "Email send failed");
    res.status(500).json({ success: false, messageId: null });
  }
});

export default router;
