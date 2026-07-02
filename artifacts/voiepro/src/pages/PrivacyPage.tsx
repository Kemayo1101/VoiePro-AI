export default function PrivacyPage() {
  return (
    <div style={{ maxWidth: 800, margin: "0 auto", padding: "3rem 1.5rem" }}>
      <h1 style={{ fontSize: "2rem", fontWeight: 800, marginBottom: "0.5rem" }}>POLITIQUE DE CONFIDENTIALITÉ</h1>
      <p style={{ color: "var(--text-secondary)", marginBottom: "3rem" }}>Dernière mise à jour : 2 juillet 2026</p>

      <Section title="1. Objet">
        <p>La présente Politique de confidentialité explique comment VoiePro collecte, utilise, protège et conserve les données personnelles des utilisateurs.</p>
        <p>Notre objectif est de garantir la confidentialité et la sécurité des informations confiées par nos utilisateurs.</p>
      </Section>

      <Section title="2. Données collectées">
        <p>Selon les fonctionnalités utilisées, VoiePro peut collecter :</p>
        <ul style={{ paddingLeft: "1.5rem", display: "flex", flexDirection: "column", gap: "0.3rem" }}>
          <li>Nom</li>
          <li>Adresse e-mail</li>
          <li>Âge</li>
          <li>Nationalité et pays</li>
          <li>Réponses au questionnaire</li>
          <li>Description libre du profil</li>
          <li>Résultats des analyses</li>
          <li>Historique des achats</li>
          <li>Informations techniques (adresse IP, navigateur, appareil, système d'exploitation)</li>
          <li>Données de navigation nécessaires au fonctionnement du service</li>
        </ul>
        <p>VoiePro ne collecte jamais les numéros complets de cartes bancaires.</p>
      </Section>

      <Section title="3. Finalités de la collecte">
        <p>Les données sont utilisées afin de :</p>
        <ul style={{ paddingLeft: "1.5rem", display: "flex", flexDirection: "column", gap: "0.3rem" }}>
          <li>Créer et gérer les comptes utilisateurs</li>
          <li>Générer des analyses personnalisées</li>
          <li>Proposer des recommandations adaptées</li>
          <li>Générer les rapports PDF</li>
          <li>Améliorer les services</li>
          <li>Assurer la sécurité de la plateforme</li>
          <li>Prévenir la fraude</li>
          <li>Respecter nos obligations légales</li>
        </ul>
      </Section>

      <Section title="4. Paiements">
        <p>Les paiements sont traités par PayPal, prestataire de paiement spécialisé et sécurisé.</p>
        <p>VoiePro n'a jamais accès aux informations complètes de paiement.</p>
      </Section>

      <Section title="5. Conservation des données">
        <p>Les données sont conservées uniquement pendant la durée nécessaire à la fourniture des services ou au respect des obligations légales.</p>
        <p>L'utilisateur peut demander la suppression de son compte, sous réserve des obligations légales de conservation.</p>
      </Section>

      <Section title="6. Partage des données">
        <p>VoiePro ne vend pas les données personnelles de ses utilisateurs.</p>
        <p>Certaines informations peuvent être partagées uniquement avec des prestataires techniques nécessaires au fonctionnement du service (hébergement, traitement des paiements, envoi d'e-mails), dans le respect de la confidentialité.</p>
      </Section>

      <Section title="7. Sécurité">
        <p>VoiePro met en œuvre des mesures techniques et organisationnelles destinées à protéger les données contre tout accès non autorisé, perte, divulgation ou modification.</p>
        <p>Aucun système n'étant totalement infaillible, une sécurité absolue ne peut toutefois être garantie.</p>
      </Section>

      <Section title="8. Cookies">
        <p>VoiePro peut utiliser des cookies et technologies similaires afin :</p>
        <ul style={{ paddingLeft: "1.5rem", display: "flex", flexDirection: "column", gap: "0.3rem" }}>
          <li>D'assurer le bon fonctionnement du site</li>
          <li>D'améliorer l'expérience utilisateur</li>
          <li>De mesurer l'utilisation de la plateforme</li>
        </ul>
        <p>L'utilisateur peut gérer les cookies via les paramètres de son navigateur lorsque cela est applicable.</p>
      </Section>

      <Section title="9. Droits des utilisateurs">
        <p>Selon la législation applicable, l'utilisateur peut notamment :</p>
        <ul style={{ paddingLeft: "1.5rem", display: "flex", flexDirection: "column", gap: "0.3rem" }}>
          <li>Accéder à ses données</li>
          <li>Demander leur rectification</li>
          <li>Demander leur suppression</li>
          <li>Demander une limitation du traitement</li>
          <li>S'opposer à certains traitements</li>
          <li>Demander une copie de ses données lorsque ce droit est prévu</li>
        </ul>
        <p>Les demandes peuvent être adressées à l'adresse de contact ci-dessous.</p>
      </Section>

      <Section title="10. Modifications">
        <p>Cette Politique de confidentialité peut être modifiée afin de refléter l'évolution des services ou des obligations légales. La version la plus récente est toujours disponible sur la plateforme.</p>
      </Section>

      <Section title="11. Contact">
        <p>Pour toute question relative à la confidentialité ou à l'exercice de vos droits :</p>
        <p><strong>Email :</strong> <a href="mailto:genesissaas1@gmail.com" style={{ color: "var(--blue)" }}>genesissaas1@gmail.com</a></p>
      </Section>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section style={{ marginBottom: "2.5rem" }}>
      <h2 style={{ fontSize: "1.25rem", fontWeight: 700, marginBottom: "1rem", paddingBottom: "0.5rem", borderBottom: "1px solid var(--border)" }}>{title}</h2>
      <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem", color: "var(--text-secondary)", lineHeight: 1.7 }}>
        {children}
      </div>
    </section>
  );
}
